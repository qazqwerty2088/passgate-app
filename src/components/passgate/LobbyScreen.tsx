import { type CSSProperties, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GraduationCap,
  HelpCircle,
  History,
  LineChart as LineChartIcon,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  School,
  Search,
} from "lucide-react";
import type { PaymentPlanType } from "@/config/paymentConfig";
import type {
  InterviewerId,
  InterviewHistoryEntry,
  InterviewLevel,
  PlayerSelfState,
  PreselectedSchool,
} from "@/lib/passgate/types";
import { INTERVIEWER_CATALOG, isDevAccount } from "@/lib/passgate/cosmetics";
import {
  getSchoolRegion,
  SCHOOL_REGIONS,
  searchSchoolDirectory,
  type SchoolDirectoryItem,
  type SchoolRegion,
} from "@/lib/passgate/schoolKnowledge";
import { searchSchoolsOnline } from "@/lib/passgate/ai";
import { INQUIRY_EMAIL } from "@/lib/passgate/settings";
import {
  deleteInterviewHistoryApi,
  fetchInterviewHistoryApi,
  fetchSelfState,
  getCachedSelfState,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";
import {
  deleteLocalHistoryEntry,
  loadLocalHistory,
  mergeHistoryLists,
  writeLocalHistory,
} from "@/lib/passgate/historyStore";
import {
  HIGH_SCHOOL_TYPES,
  UNIVERSITY_TYPES,
} from "@/lib/passgate/schoolTypesGuide";
import { SettingsHeaderButton } from "@/components/passgate/SettingsModal";
import CreditStatusBadge from "@/components/passgate/CreditStatusBadge";
import PassgateLogo from "@/components/passgate/PassgateLogo";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";
import SchoolTypesPanel from "@/components/passgate/SchoolTypesPanel";
import InterviewHistoryView from "@/components/passgate/InterviewHistoryView";
import GrowthChartView from "@/components/passgate/GrowthChartView";
import ScrollTutorialDock, {
  type TutorialStepId,
} from "@/components/passgate/ScrollTutorialDock";
import { useScrollTutorial } from "@/hooks/useScrollTutorial";
import {
  normalizeSchoolText,
  scoreSchoolMatch,
} from "@/lib/passgate/schoolAbbrev";

const OVERVIEW_TUTORIAL_STEPS: readonly TutorialStepId[] = [
  "criteria",
  "compare",
  "schools",
  "flow",
  "faq",
];

export type DashboardSection =
  "overview" | "types" | "schools" | "history" | "growth" | "guide";

type Props = {
  isGuest: boolean;
  username: string | null;
  credits?: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number | null;
  dailyPassLimit?: number | null;
  dailyPassRemaining?: number | null;
  creditsLoading?: boolean;
  isAdminUser?: boolean;
  onOpenAdmin?: () => void;
  onOpenPaymentModal?: ((plan?: PaymentPlanType) => void) | undefined;
  selectedInterviewer: InterviewerId;
  initialSection?: DashboardSection;
  onSelectInterviewer: (id: InterviewerId) => void;
  onGoSetup: (preselectedSchool?: PreselectedSchool) => void;
  onSignOut: () => void;
};

const EVALUATION_CRITERIA = [
  {
    index: "01",
    title: "결론부터 말하기",
    summary:
      "질문의 의도에 맞춰 첫 문장에서 핵심 판단이나 결론을 먼저 분명히 말합니다.",
    example:
      "“제가 가장 공들인 탐구는 교내 급식 잔반 데이터를 분석해 식단별 선호도를 모델링한 활동입니다.”",
  },
  {
    index: "02",
    title: "내가 한 일 구분하기",
    summary:
      "모둠이나 동아리 전체의 성과보다 본인이 직접 맡아 고민하고 처리한 지점을 꺼냅니다.",
    example:
      "“조원 세 명이 설문을 돌리는 동안, 저는 4주 치 잔반 무게 기록을 표로 정리해 오차 항목을 걸러냈습니다.”",
  },
  {
    index: "03",
    title: "막혔던 지점 설명하기",
    summary:
      "잘 풀린 결과보다 중간에 틀어졌던 원인, 포기하지 않고 바꾼 방법을 솔직히 짚습니다.",
    example:
      "“초반에는 일자별 편차가 커서 의미가 없었는데, 시험 기간과 우천 여부를 변수로 분리하니 규칙이 보였습니다.”",
  },
  {
    index: "04",
    title: "지원 학교와의 연결고리",
    summary:
      "학교의 실제 교육과정·전공 트랙이 왜 내 관심사 다음 단계와 맞는지 구체적으로 잇습니다.",
    example:
      "“이 학교의 데이터과학 심화 과목과 공동 실험실을 활용해 시계열 예측까지 확장해 보고 싶습니다.”",
  },
];

type FaqCategory = "interview" | "account";

type FaqItem = {
  id: string;
  category: FaqCategory;
  categoryLabel: string;
  question: string;
  answer: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-tip-structure",
    category: "interview",
    categoryLabel: "면접 팁",
    question:
      "압박 꼬리질문에 흔들리지 않고 좋은 평가를 받으려면 어떻게 답해야 하나요?",
    answer:
      "질문을 듣자마자 핵심 결론을 첫 문장에 먼저 말한 뒤(두괄식), 모둠 전체 성과가 아니라 내가 직접 고민하고 해결한 행동과 막혔던 지점을 구체적으로 설명해 주세요. 추상적인 표현이나 활동 나열만 이어가면 면접관이 즉시 짧은 꼬리질문으로 검증합니다.",
  },
  {
    id: "faq-tip-timer",
    category: "interview",
    categoryLabel: "면접 팁",
    question: "답변 시간 무제한 규칙과 5초 무응답 경고는 어떻게 작동하나요?",
    answer:
      "마이크로 조리 있게 말을 이어가거나 키보드로 유의미한 내용을 입력하는 동안에는 제한 시간 없이 충분히 답변할 수 있습니다. 반면 5초 이상 침묵하거나 ‘음…’, ‘어…’ 같은 망설임, 글자를 적었다 지우며 시간을 끄는 패턴이 감지되면 화면 테두리가 붉어지며 다음 질문으로 넘어갑니다.",
  },
  {
    id: "faq-tip-records",
    category: "interview",
    categoryLabel: "면접 팁",
    question:
      "원서 작성 단계의 1학년 1학기~3학년 2학기 성적표와 생기부는 어떻게 활용되나요?",
    answer:
      "자율 입력란에서 반영 과목·학기의 성취도와 세특·창체 활동을 입력하면 면접관이 성적 변화 흐름(상승·하락 폭)과 탐구 일관성을 함께 살펴 맥락 있는 질문을 던집니다. 미반영 과목이나 학기는 ✕로 비워 두면 질문 생성에서 제외됩니다.",
  },
  {
    id: "faq-tip-device",
    category: "interview",
    categoryLabel: "면접 팁",
    question:
      "스피커나 마이크가 없는 컴퓨터에서도 동일하게 면접 연습이 가능한가요?",
    answer:
      "네, 가능합니다. 화면의 음성 파형 원과 함께 면접관 질문이 실시간 단어 단위로 표시되며, 원서 작성 단계나 면접 화면 설정에서 마이크 대신 키보드 입력 모드를 선택해 동일하게 실전 연습과 피드백 리포트를 받을 수 있습니다.",
  },
  {
    id: "faq-acc-signup",
    category: "account",
    categoryLabel: "계정 · 이용권",
    question: "Google 계정 로그인 시 최초 무료 1회는 어떻게 지급되나요?",
    answer:
      "Google 계정으로 처음 로그인하면 사용자 계정이 생성되면서 무료 면접 이용권 1회가 자동 지급됩니다. 지급된 잔여 횟수는 화면 상단의 ‘잔여 횟수: N회’ 배지에서 언제든 확인할 수 있습니다.",
  },
  {
    id: "faq-acc-deduct",
    category: "account",
    categoryLabel: "계정 · 이용권",
    question:
      "이용권은 어느 시점에 차감되며, 꼬리질문이 나올 때마다 추가로 줄어드나요?",
    answer:
      "아니요. 이용권 1회는 모의면접을 시작해 맞춤형 질문 세트가 정상 생성될 때 한 번만 차감됩니다. 해당 면접 세션 안에서 이어지는 꼬리질문과 종료 후 문항별 리포트·모범답안 생성까지는 추가 차감 없이 진행됩니다.",
  },
  {
    id: "faq-acc-charge",
    category: "account",
    categoryLabel: "계정 · 이용권",
    question: "잔여 횟수가 0회가 되었을 때는 어떻게 추가 이용할 수 있나요?",
    answer:
      "잔여 횟수가 0회이고 유효한 7일 사용권도 없을 때 상단 배지 또는 ‘면접 시작’ 버튼을 누르면 ‘825원 결제하고 3회 추가 이용하기(3회 이용권)’ 또는 ‘2,500원 7일 사용권(자유 심층 무제한 모드 해금 · 하루 최대 10회)’ 안내창이 열립니다. 또한 ‘200원 프리미엄 기능’을 추가하면 고급 면접관, 시간 제한 면접 시간 선택(미가입 시 최대 5분), AI 웹검색 재학습, 영역별 성장 그래프, 문항별 직접 고쳐 쓰기 진단도 이용할 수 있습니다.",
  },
  {
    id: "faq-acc-privacy",
    category: "account",
    categoryLabel: "계정 · 이용권",
    question:
      "제출한 자기소개서, 이전 면접 기록 및 계정 문의는 어떻게 관리되나요?",
    answer:
      "입력하신 자기소개서 원문은 질문 생성 직후 메모리에서 즉시 파기되며 서버에 저장되지 않습니다. 이전 면접 점수와 성장 그래프는 상단 ‘면접 기록’ · ‘성장 그래프’ 메뉴에서 열람·삭제할 수 있고, 계정 및 오류 문의는 하단 문의 이메일(qazqwerty2088@gmail.com)로 보내실 수 있습니다.",
  },
];

function directoryToPreselected(item: SchoolDirectoryItem): PreselectedSchool {
  return {
    canonical: item.canonical,
    level: item.level,
    category: item.category,
    location: item.location,
    shortLocation: item.shortLocation,
    summary: item.summary,
    ...(item.talentProfile ? { talentProfile: item.talentProfile } : {}),
    ...(item.departments ? { departments: item.departments } : {}),
    ...(item.signaturePrograms
      ? { signaturePrograms: item.signaturePrograms }
      : {}),
    ...(item.keyFacts ? { keyFacts: item.keyFacts } : {}),
  };
}

export default function LobbyScreen({
  isGuest,
  username,
  credits = null,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassCount = null,
  dailyPassLimit = null,
  dailyPassRemaining = null,
  creditsLoading = false,
  isAdminUser = false,
  onOpenAdmin,
  onOpenPaymentModal,
  selectedInterviewer,
  initialSection = "overview",
  onSelectInterviewer,
  onGoSetup,
  onSignOut,
}: Props) {
  const [section, setSection] = useState<DashboardSection>(initialSection);
  const [self, setSelf] = useState<PlayerSelfState | null>(() =>
    getCachedSelfState(),
  );
  const [historyEntries, setHistoryEntries] = useState<InterviewHistoryEntry[]>(
    () => loadLocalHistory(username, isGuest),
  );
  const [typeFilter, setTypeFilter] = useState<"all" | InterviewLevel>("all");
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolFilter, setSchoolFilter] = useState<InterviewLevel | "all">(
    "all",
  );
  const [regionFilter, setRegionFilter] = useState<SchoolRegion>("all");
  const [schoolPage, setSchoolPage] = useState(1);
  const [onlineSchools, setOnlineSchools] = useState<PreselectedSchool[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [expandedSchool, setExpandedSchool] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [faqCategory, setFaqCategory] = useState<"all" | FaqCategory>("all");
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    "faq-tip-structure",
  );
  const {
    activeStep: tutorialStep,
    scrollProgress: tutorialProgress,
    isScrolled: tutorialVisible,
    dismissed: tutorialDismissed,
    setDismissed: setTutorialDismissed,
    scrollToStep: scrollToTutorialStep,
    getRevealState,
  } = useScrollTutorial(section === "overview", OVERVIEW_TUTORIAL_STEPS);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setSchoolPage(1);
  }, [schoolQuery, schoolFilter, regionFilter]);

  useEffect(() => {
    const localList = loadLocalHistory(username, isGuest);
    setHistoryEntries(localList);

    if (!isGuest) {
      void fetchSelfState();
      void fetchInterviewHistoryApi().then((serverList) => {
        if (serverList.length > 0) {
          const merged = mergeHistoryLists(serverList, localList);
          setHistoryEntries(merged);
          writeLocalHistory(username, false, merged);
        }
      });
    }
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update") {
        setSelf(ev.state);
      }
    });
  }, [isGuest, username]);

  useEffect(() => {
    const clean = schoolQuery.trim();
    if (section !== "schools" || clean.length === 1) {
      if (clean.length === 1) {
        setOnlineSchools([]);
        setSearchingOnline(false);
      }
      return;
    }

    let cancelled = false;
    setSearchingOnline(true);
    const delayMs = clean.length === 0 ? 60 : 280;
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchSchoolsOnline(
          clean,
          schoolFilter,
          regionFilter,
          schoolPage,
        );
        if (!cancelled) {
          setOnlineSchools((prev) => {
            if (schoolPage <= 1) return res;
            const merged = new Map<string, PreselectedSchool>();
            for (const s of prev) merged.set(s.canonical, s);
            for (const s of res) merged.set(s.canonical, s);
            return Array.from(merged.values());
          });
        }
      } finally {
        if (!cancelled) {
          setSearchingOnline(false);
        }
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [section, schoolQuery, schoolFilter, regionFilter, schoolPage]);

  const effectiveUsername = self?.profile.username ?? username ?? "사용자";
  const isDev = isDevAccount(effectiveUsername);

  const localMatchedSchools = useMemo(
    () => searchSchoolDirectory(schoolQuery, schoolFilter, regionFilter),
    [schoolQuery, schoolFilter, regionFilter],
  );

  const combinedSchools = useMemo(() => {
    const map = new Map<string, PreselectedSchool>();
    for (const item of localMatchedSchools) {
      const key = normalizeSchoolText(item.canonical);
      if (!map.has(key)) map.set(key, directoryToPreselected(item));
    }
    for (const online of onlineSchools) {
      if (schoolFilter !== "all" && online.level !== schoolFilter) continue;
      if (
        regionFilter !== "all" &&
        getSchoolRegion(online.location || "") !== regionFilter
      ) {
        continue;
      }
      const key = normalizeSchoolText(online.canonical);
      if (!map.has(key)) {
        map.set(key, online);
      }
    }
    const list = Array.from(map.values());
    const cleanQ = schoolQuery.trim();
    if (!cleanQ) return list;
    return list.sort(
      (a, b) =>
        scoreSchoolMatch(cleanQ, b.canonical) -
          scoreSchoolMatch(cleanQ, a.canonical) ||
        a.canonical.localeCompare(b.canonical, "ko"),
    );
  }, [
    localMatchedSchools,
    onlineSchools,
    schoolFilter,
    regionFilter,
    schoolQuery,
  ]);

  const localQuestionCount = useMemo(
    () => historyEntries.reduce((sum, item) => sum + item.answeredCount, 0),
    [historyEntries],
  );
  const localBestScore = useMemo(
    () =>
      historyEntries.reduce((mx, item) => Math.max(mx, item.overallScore), 0),
    [historyEntries],
  );

  const interviewsCompleted = Math.max(
    self?.profile.interviewsCompleted ?? 0,
    historyEntries.length,
  );
  const totalQuestions = Math.max(
    self?.profile.totalQuestions ?? 0,
    localQuestionCount,
  );
  const bestOverallScore = Math.max(
    self?.bestOverallScore ?? 0,
    localBestScore,
  );
  const interviewMilestone =
    [5, 10, 20, 30, 50].find((step) => interviewsCompleted < step) ??
    Math.ceil((interviewsCompleted + 1) / 10) * 10;
  const interviewProgressPct = Math.min(
    100,
    Math.round((interviewsCompleted / interviewMilestone) * 100),
  );

  const handleDeleteHistory = (entryId: string) => {
    const nextLocal = deleteLocalHistoryEntry(username, isGuest, entryId);
    setHistoryEntries(nextLocal);
    if (!isGuest) {
      void deleteInterviewHistoryApi(entryId).then((serverNext) => {
        if (serverNext) {
          const merged = mergeHistoryLists(serverNext, nextLocal);
          setHistoryEntries(merged);
          writeLocalHistory(username, false, merged);
        }
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {/* Top Bar */}
      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-5">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setSection("overview");
            }}
            className="whitespace-nowrap shrink-0"
          >
            <PassgateLogo />
          </a>

          <nav
            className="hidden lg:flex items-center gap-5 text-sm font-kr font-medium text-ink-muted"
            aria-label="주 메뉴"
          >
            {(
              [
                ["overview", "홈"],
                ["types", "학교 종류"],
                ["schools", "전국 학교"],
                ["history", "면접 기록"],
                ["growth", "성장 그래프"],
              ] as [DashboardSection, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  section === id
                    ? "border-accent text-ink font-semibold"
                    : "border-transparent hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <CreditStatusBadge
              credits={credits}
              passExpiresAt={passExpiresAt}
              hasActivePass={hasActivePass}
              hasPremium={hasPremium}
              dailyPassCount={dailyPassCount}
              dailyPassLimit={dailyPassLimit}
              dailyPassRemaining={dailyPassRemaining}
              loading={creditsLoading}
              onClick={() => onOpenPaymentModal?.()}
            />
            {isAdminUser && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="pg-btn px-2 sm:px-2.5 py-1.5 text-xs font-kr text-accent-ink border-accent-border bg-accent-soft whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0"
              >
                <span className="hidden sm:inline">관리자 (/admin)</span>
                <span className="sm:hidden">관리자</span>
              </button>
            )}
            <ThemeToggleButton compact />
            <SettingsHeaderButton compact />
            <span className="hidden xl:inline text-xs font-kr text-ink-subtle whitespace-nowrap">
              {isGuest ? "게스트" : effectiveUsername}
              {isDev ? " · 관리자" : ""}
            </span>
            <button
              type="button"
              onClick={() => {
                const activePass = Boolean(
                  hasActivePass ||
                  (passExpiresAt && passExpiresAt > Date.now()),
                );
                const passBlocked =
                  activePass && (dailyPassRemaining ?? 1) <= 0;
                const creditBlocked =
                  !activePass && credits !== null && credits <= 0;
                if ((passBlocked || creditBlocked) && onOpenPaymentModal) {
                  onOpenPaymentModal();
                  return;
                }
                onGoSetup();
              }}
              className="pg-btn-primary px-3 sm:px-4 py-2 text-xs whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0"
            >
              면접 시작
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="pg-btn p-2 text-ink-subtle hover:text-ink shrink-0 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0"
              title={isGuest ? "나가기" : "로그아웃"}
              aria-label={isGuest ? "나가기" : "로그아웃"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile & Tablet sub-navigation */}
        <div className="lg:hidden border-t border-border px-3.5 sm:px-6 py-1 flex items-center gap-2 sm:gap-4 text-xs font-kr overflow-x-auto scrollbar-none">
          {(
            [
              ["overview", "홈"],
              ["types", "학교 종류"],
              ["schools", "전국 학교"],
              ["history", "면접 기록"],
              ["growth", "성장 그래프"],
              ["guide", "답변 원칙"],
            ] as [DashboardSection, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`whitespace-nowrap shrink-0 px-2 py-1.5 min-h-[36px] flex items-center font-medium border-b-2 transition-colors ${
                section === id
                  ? "border-accent text-accent-ink font-semibold"
                  : "border-transparent text-ink-subtle hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-12 pb-24 sm:pb-14 space-y-10 sm:space-y-14">
        {section === "overview" && (
          <>
            {/* Editorial Split Hero */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-7 space-y-6 sm:space-y-7 pt-1">
                <div className="space-y-3 sm:space-y-4">
                  <p className="font-kr text-xs font-semibold tracking-wide text-accent-ink">
                    고입 · 대입 실전 면접 연습
                  </p>
                  <h1 className="font-display text-2xl sm:text-[2.5rem] font-bold tracking-tight text-ink leading-[1.24] text-balance">
                    목표 학교 기준에 맞춘
                    <br />
                    고입·대입 모의면접
                  </h1>
                  <p className="font-kr text-sm sm:text-[15px] text-ink-muted leading-relaxed max-w-lg">
                    전국 고등학교·대학교의 교육과정과 내 학생부, 자기소개서를
                    바탕으로 질문합니다. 뻔한 표현을 쓰거나 활동만 나열하면 실제
                    면접처럼 짧은 꼬리질문이 바로 이어집니다.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const activePass = Boolean(
                          hasActivePass ||
                          (passExpiresAt && passExpiresAt > Date.now()),
                        );
                        const passBlocked =
                          activePass && (dailyPassRemaining ?? 1) <= 0;
                        const creditBlocked =
                          !activePass && credits !== null && credits <= 0;
                        if (
                          (passBlocked || creditBlocked) &&
                          onOpenPaymentModal
                        ) {
                          onOpenPaymentModal();
                          return;
                        }
                        onGoSetup();
                      }}
                      className="pg-btn-primary w-full sm:w-auto px-6 py-3 text-sm min-h-[48px] sm:min-h-0"
                    >
                      면접 시작하기
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection("types")}
                      className="pg-btn flex-1 sm:flex-initial px-4 py-3 text-xs sm:text-sm min-h-[44px] sm:min-h-0 whitespace-nowrap"
                    >
                      <School className="w-4 h-4 text-accent-ink shrink-0" />
                      학교 종류 보기
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection("schools")}
                      className="pg-btn flex-1 sm:flex-initial px-4 py-3 text-xs sm:text-sm min-h-[44px] sm:min-h-0 whitespace-nowrap"
                    >
                      <Search className="w-4 h-4 text-ink-muted shrink-0" />
                      전국 학교 검색
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSection("history")}
                      className="pg-btn flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 text-xs font-kr min-h-[40px] sm:min-h-0 whitespace-nowrap"
                    >
                      <History className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                      이전 면접 기록
                      {historyEntries.length > 0 && (
                        <span className="font-mono-num text-accent-ink font-bold">
                          ({historyEntries.length})
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection("growth")}
                      className="pg-btn flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 text-xs font-kr min-h-[40px] sm:min-h-0 whitespace-nowrap"
                    >
                      <LineChartIcon className="w-3.5 h-3.5 text-accent-ink shrink-0" />
                      내 성장 그래프 보기
                    </button>
                  </div>
                </div>

                {/* Inline numeric summary without boxed cards */}
                <dl className="pt-5 sm:pt-6 border-t border-border grid grid-cols-3 gap-3 sm:gap-6 max-w-md">
                  <div>
                    <dt className="font-kr text-xs text-ink-subtle">
                      완료 면접
                    </dt>
                    <dd className="font-mono-num text-lg sm:text-xl font-bold text-ink mt-1">
                      {interviewsCompleted > 0
                        ? `${interviewsCompleted}회`
                        : "0회"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-kr text-xs text-ink-subtle">
                      누적 문항
                    </dt>
                    <dd className="font-mono-num text-lg sm:text-xl font-bold text-ink mt-1">
                      {totalQuestions > 0 ? `${totalQuestions}개` : "0개"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-kr text-xs text-ink-subtle">
                      최고 점수
                    </dt>
                    <dd className="font-mono-num text-lg sm:text-xl font-bold text-ink mt-1">
                      {bestOverallScore > 0 ? `${bestOverallScore}점` : "—"}
                    </dd>
                  </div>
                </dl>

                {/* Completed mock interview progress bar */}
                <div className="max-w-md space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-kr">
                    <span className="font-medium text-ink-muted">
                      모의면접 완료 진행률
                    </span>
                    <span className="font-mono-num tabular-nums text-ink font-semibold">
                      {interviewsCompleted} / {interviewMilestone}회
                      <span className="text-ink-subtle font-normal ml-1.5">
                        ({interviewProgressPct}%)
                      </span>
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="완료한 모의면접 진행률"
                    aria-valuenow={interviewsCompleted}
                    aria-valuemin={0}
                    aria-valuemax={interviewMilestone}
                    aria-valuetext={`총 ${interviewsCompleted}회 완료 (목표 ${interviewMilestone}회 중 ${interviewProgressPct}%)`}
                    className="h-2 w-full rounded-full bg-surface-muted border border-border overflow-hidden"
                  >
                    <div
                      data-testid="completed-interviews-progress-fill"
                      className="h-full rounded-full bg-accent transition-all duration-700 ease-out animate-pulse motion-reduce:animate-none motion-reduce:transition-none"
                      style={{ width: `${interviewProgressPct}%` }}
                    />
                  </div>
                  <p className="font-kr text-[11px] text-ink-subtle">
                    {interviewsCompleted === 0
                      ? `첫 모의면접을 완료해 ${interviewMilestone}회 연습 목표를 시작해 보세요.`
                      : `총 ${interviewsCompleted}회 완료 · 다음 목표 ${interviewMilestone}회까지 ${Math.max(0, interviewMilestone - interviewsCompleted)}회 남음`}
                  </p>
                </div>
              </div>

              {/* Clean Interviewer Style List */}
              <div className="lg:col-span-5 rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                <div className="px-5 py-4 bg-surface-muted/60">
                  <h2 className="font-kr text-sm font-bold text-ink">
                    면접관 분위기 고르기
                  </h2>
                  <p className="font-kr text-xs text-ink-subtle mt-0.5">
                    원하는 난이도와 질문 톤을 먼저 정해 두세요.
                  </p>
                </div>

                {INTERVIEWER_CATALOG.map((iv) => {
                  const requiresPremium =
                    iv.id !== "warm_mentor" && !hasPremium;
                  const active =
                    selectedInterviewer === iv.id && !requiresPremium;
                  return (
                    <button
                      key={iv.id}
                      type="button"
                      onClick={() => {
                        if (requiresPremium) {
                          onOpenPaymentModal?.("premium");
                          return;
                        }
                        onSelectInterviewer(iv.id);
                      }}
                      className={`w-full text-left px-4 sm:px-5 py-3.5 sm:py-4 transition-colors flex items-start justify-between gap-3 sm:gap-4 min-h-[56px] ${
                        active
                          ? "bg-accent-soft"
                          : requiresPremium
                            ? "bg-surface/80 hover:bg-surface-hover"
                            : "bg-surface hover:bg-surface-hover"
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-kr">
                          <span className="text-sm font-bold text-ink">
                            {iv.roleTitle}
                          </span>
                          <span className="text-xs text-ink-subtle">
                            · {iv.badge}
                          </span>
                          {requiresPremium && (
                            <span className="inline-flex items-center gap-1 rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent-ink">
                              프리미엄 · 200원
                            </span>
                          )}
                        </div>
                        <p className="font-kr text-xs text-ink-muted leading-relaxed">
                          {iv.description}
                        </p>
                      </div>
                      {requiresPremium ? (
                        <Lock
                          aria-hidden="true"
                          className="w-4 h-4 text-ink-placeholder shrink-0 mt-1"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded-full border shrink-0 mt-1 flex items-center justify-center ${
                            active
                              ? "border-accent bg-accent"
                              : "border-border-strong"
                          }`}
                        >
                          {active && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Editorial Hairline Evaluation Criteria Section */}
            <section
              id="tut-section-criteria"
              data-tutorial-step="criteria"
              data-reveal={getRevealState("criteria")}
              className="pg-scroll-section pt-10 border-t border-border space-y-6 scroll-mt-20"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    면접에서 보는 네 가지 기준
                  </h2>
                  <p className="font-kr text-xs text-ink-subtle mt-1">
                    연습 중 실시간 코칭과 종료 후 평가 모두 아래 네 기준을
                    살핍니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("guide")}
                  className="font-kr text-xs font-semibold text-accent-ink hover:underline self-start sm:self-auto"
                >
                  답변 예시 보기 →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-2">
                {EVALUATION_CRITERIA.map((item, idx) => (
                  <div
                    key={item.index}
                    style={{ "--pg-stagger": idx } as CSSProperties}
                    className="pg-scroll-item space-y-2"
                  >
                    <span className="font-mono-num text-xs font-semibold text-accent-ink">
                      {item.index}
                    </span>
                    <h3 className="font-kr text-sm font-bold text-ink">
                      {item.title}
                    </h3>
                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Stage Comparison: High School vs University */}
            <section
              id="tut-section-compare"
              data-tutorial-step="compare"
              data-reveal={getRevealState("compare")}
              className="pg-scroll-section pt-10 border-t border-border space-y-6 scroll-mt-20"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  고입과 대입, 질문의 초점이 다릅니다
                </h2>
                <p className="font-kr text-xs text-ink-subtle mt-1">
                  지원 단계에 따라 면접관이 확인하려는 핵심 기준을 나누어
                  질문합니다.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <div
                  style={{ "--pg-stagger": 0 } as CSSProperties}
                  className="pg-scroll-item rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border">
                    <h3 className="font-kr text-base font-bold text-ink">
                      고등학교 입학 면접
                    </h3>
                    <span className="font-kr text-xs text-accent-ink font-medium">
                      특목고 · 자사고 · 일반고
                    </span>
                  </div>
                  <ul className="space-y-2.5 font-kr text-xs text-ink-muted leading-relaxed">
                    <li>
                      <strong className="text-ink">자기주도학습 과정:</strong>{" "}
                      교과 공부나 탐구에서 막혔을 때 스스로 찾아보고 해결한
                      방법을 묻습니다.
                    </li>
                    <li>
                      <strong className="text-ink">공동체 인성:</strong>{" "}
                      친구·모둠 활동 중 갈등이나 역할 분담 상황에서 내린 선택과
                      태도를 봅니다.
                    </li>
                    <li>
                      <strong className="text-ink">지원 동기 진정성:</strong>{" "}
                      지원 학교의 교육과정·프로그램을 실제로 살펴보고 왔는지
                      확인합니다.
                    </li>
                  </ul>
                </div>

                <div
                  style={{ "--pg-stagger": 1 } as CSSProperties}
                  className="pg-scroll-item rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border">
                    <h3 className="font-kr text-base font-bold text-ink">
                      대학교 입학 면접
                    </h3>
                    <span className="font-kr text-xs text-accent-ink font-medium">
                      학생부종합 · 전공 구술
                    </span>
                  </div>
                  <ul className="space-y-2.5 font-kr text-xs text-ink-muted leading-relaxed">
                    <li>
                      <strong className="text-ink">전공(진로) 적합성:</strong>{" "}
                      고등학교 내내 이어진 교과 선택과 탐구 주제의 일관성을
                      점검합니다.
                    </li>
                    <li>
                      <strong className="text-ink">학업 역량:</strong> 성취도
                      표와 세특에 적힌 개념을 자기 언어로 설명할 수 있는지
                      확인합니다.
                    </li>
                    <li>
                      <strong className="text-ink">탐구 논리와 깊이:</strong> 왜
                      그 가설·변수를 택했고 반례나 오차는 어떻게 다뤘는지
                      집요하게 묻습니다.
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* School Types Guide Section (Scrollable Home) */}
            <section
              id="tut-section-schools"
              data-tutorial-step="schools"
              data-reveal={getRevealState("schools")}
              className="pg-scroll-section pt-10 border-t border-border space-y-4 scroll-mt-20"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  고등학교 · 대학교 종류가 헷갈린다면 먼저 살펴보세요
                </h2>
                <p className="font-kr text-xs text-ink-subtle mt-1">
                  일반고·특목고(과학고·외고·국제고·마이스터고)·자사고·특성화고부터
                  4년제 종합대·과기원·교대·전문대까지 학교 유형별 특징과 면접
                  포인트를 정리했습니다.
                </p>
              </div>

              <SchoolTypesPanel
                defaultOpen
                onQuickSearch={(kw, lv) => {
                  setSchoolFilter(lv);
                  setSchoolQuery(kw);
                  setSection("schools");
                }}
              />
            </section>

            {/* Practice Flow Guide */}
            <section
              id="tut-section-flow"
              data-tutorial-step="flow"
              data-reveal={getRevealState("flow")}
              className="pg-scroll-section pt-10 border-t border-border space-y-6 scroll-mt-20"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    연습 진행 순서와 실전 규칙
                  </h2>
                  <p className="font-kr text-xs text-ink-subtle mt-1">
                    스피커나 마이크가 없는 환경에서도 키보드 입력과 화면 문장
                    표시로 동일하게 연습할 수 있습니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGoSetup()}
                  className="font-kr text-xs font-semibold text-accent-ink hover:underline self-start sm:self-auto"
                >
                  바로 원서 작성하기 →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div
                  style={{ "--pg-stagger": 0 } as CSSProperties}
                  className="pg-scroll-item rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="font-mono-num text-xs font-semibold text-accent-ink">
                      STEP 01
                    </span>
                    <h3 className="font-kr text-sm font-bold text-ink">
                      실존 학교 선택 및 원서 입력
                    </h3>
                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                      교육부 등록 고등학교와 전국 대학교 중 지원 학교를 고르고,
                      학업 성취도 표·생활기록부·자기소개서를 적습니다. 자소서는
                      질문 생성 직후 바로 지워집니다.
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-kr text-[11px] font-medium text-ink-muted whitespace-nowrap">
                      전남외고 검색
                    </span>
                    <span className="rounded border border-accent-border bg-accent-soft px-2 py-0.5 font-kr text-[11px] font-semibold text-accent-ink whitespace-nowrap animate-pg-tut-float">
                      특목고 자동 매칭
                    </span>
                  </div>
                </div>

                <div
                  style={{ "--pg-stagger": 1 } as CSSProperties}
                  className="pg-scroll-item rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="font-mono-num text-xs font-semibold text-accent-ink">
                      STEP 02
                    </span>
                    <h3 className="font-kr text-sm font-bold text-ink">
                      시간 무제한 답변과 5초 멈춤 감지
                    </h3>
                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                      말하거나 타자를 이어가는 동안은 답변 시간을 제한하지
                      않습니다. 반면 5초 동안 침묵하거나 의미 없는 말만 반복하면
                      화면 가장자리가 붉어지며 다음 질문으로 넘어갑니다.
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-kr text-[11px] font-semibold text-ink">
                        <span className="flex items-end gap-0.5 h-3">
                          <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-1" />
                          <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-2" />
                          <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-3" />
                        </span>
                        음성 파형 반응 중
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-danger-ink">
                        멈춤 5s
                      </span>
                    </div>
                    <div className="h-1.5 rounded-sm bg-border overflow-hidden">
                      <div className="h-full w-full bg-danger/70 animate-pg-tut-sweep" />
                    </div>
                  </div>
                </div>

                <div
                  style={{ "--pg-stagger": 2 } as CSSProperties}
                  className="pg-scroll-item rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="font-mono-num text-xs font-semibold text-accent-ink">
                      STEP 03
                    </span>
                    <h3 className="font-kr text-sm font-bold text-ink">
                      꼬리질문과 문항별 재작성 리포트
                    </h3>
                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                      뻔한 미사여구나 단순 활동 나열에는 짧은 꼬리질문이 바로
                      이어집니다. 연습이 끝나면 출제 의도와 고쳐 말하기 예시를
                      문항별로 정리해 줍니다.
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-kr text-ink-muted">
                      <span className="font-semibold text-accent-ink">
                        꼬리질문 검증
                      </span>
                      <span>모범 재작성</span>
                    </div>
                    <div className="grid grid-cols-12 gap-1.5 items-center">
                      <div className="col-span-5 h-1.5 rounded-sm bg-accent/25 overflow-hidden">
                        <div className="h-full w-full bg-accent animate-pg-tut-sweep" />
                      </div>
                      <div className="col-span-7 h-1.5 rounded-sm bg-border overflow-hidden">
                        <div className="h-full w-full bg-ink-muted/70 animate-pg-tut-sweep-delay" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Frequently Asked Questions: Interview Tips & Account Management */}
            <section
              id="tut-section-faq"
              data-tutorial-step="faq"
              data-reveal={getRevealState("faq")}
              className="pg-scroll-section pt-10 border-t border-border space-y-5 scroll-mt-20"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <HelpCircle className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-lg font-bold text-ink">
                      자주 묻는 질문 (FAQ)
                    </h2>
                    <p className="font-kr text-xs text-ink-subtle mt-1">
                      실전 면접 팁부터 계정 로그인, 무료 이용권 및 충전·개인정보
                      관리까지 자주 궁금해하시는 내용을 모았습니다.
                    </p>
                  </div>
                </div>

                <div className="flex sm:inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg shrink-0 w-full sm:w-auto overflow-x-auto scrollbar-none">
                  {(
                    [
                      { id: "all", label: "전체" },
                      { id: "interview", label: "면접 팁" },
                      { id: "account", label: "계정 · 이용권" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFaqCategory(tab.id)}
                      className={`flex-1 sm:flex-initial px-3 py-1.5 sm:py-1 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[36px] sm:min-h-0 ${
                        faqCategory === tab.id
                          ? "bg-surface text-ink shadow-sm font-semibold"
                          : "text-ink-subtle hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{ "--pg-stagger": 0 } as CSSProperties}
                className="pg-scroll-item divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden"
              >
                {FAQ_ITEMS.filter(
                  (item) =>
                    faqCategory === "all" || item.category === faqCategory,
                ).map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                        className="w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-3 sm:gap-4 hover:bg-surface-hover transition-colors min-h-[52px]"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 min-w-0">
                          <span className="font-kr text-[11px] font-semibold text-accent-ink shrink-0">
                            [{item.categoryLabel}]
                          </span>
                          <span className="font-kr text-sm font-semibold text-ink">
                            {item.question}
                          </span>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-ink-subtle shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-ink-subtle shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-4 sm:px-5 pb-4 pt-0.5 font-kr text-xs text-ink-muted leading-relaxed border-t border-border/50 bg-surface-muted/35">
                          <p className="pt-3">{item.answer}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {section === "types" && (
          <section className="space-y-8 animate-pg-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  고등학교 · 대학교 종류별 특징 안내
                </h1>
                <p className="font-kr text-sm text-ink-muted mt-1">
                  일반고, 특목고(과학고·영재고·외고·국제고·마이스터고), 자사고,
                  특성화고부터 4년제 종합대·과기원·교대·전문대까지 각 학교
                  유형의 특징과 면접 포인트를 구분해 정리했습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoSetup()}
                className="pg-btn-primary px-4 py-2.5 sm:py-2 text-xs font-kr shrink-0 self-start sm:self-auto min-h-[40px] sm:min-h-0"
              >
                학교 고르고 면접 시작
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex sm:inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 ${
                  typeFilter === "all"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                전체 보기 ({HIGH_SCHOOL_TYPES.length + UNIVERSITY_TYPES.length})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("high")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 ${
                  typeFilter === "high"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                <School className="w-3.5 h-3.5" />
                고등학교 종류 ({HIGH_SCHOOL_TYPES.length})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("univ")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 ${
                  typeFilter === "univ"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                대학교 종류 ({UNIVERSITY_TYPES.length})
              </button>
            </div>

            {(typeFilter === "all" || typeFilter === "high") && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                  <School className="w-4 h-4 text-accent-ink" />
                  <h2 className="font-kr text-lg font-bold text-ink">
                    고등학교 종류 ({HIGH_SCHOOL_TYPES.length}개 유형)
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {HIGH_SCHOOL_TYPES.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="pb-2.5 border-b border-border">
                          <h3 className="font-kr text-base font-bold text-ink">
                            {item.title}
                          </h3>
                          <p className="font-kr text-xs text-ink-subtle mt-0.5">
                            대표 예: {item.examples.join(" / ")}
                          </p>
                        </div>
                        <p className="font-kr text-xs sm:text-sm text-ink-secondary leading-relaxed">
                          {item.summary}
                        </p>
                        <dl className="space-y-1.5 font-kr text-xs leading-relaxed">
                          <div>
                            <dt className="inline font-semibold text-ink">
                              교육과정 · 운영:{" "}
                            </dt>
                            <dd className="inline text-ink-muted">
                              {item.curriculumFocus}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-ink">
                              선발 · 진학 경로:{" "}
                            </dt>
                            <dd className="inline text-ink-muted">
                              {item.admissionRoute}
                            </dd>
                          </div>
                          <div className="rounded-lg bg-accent-soft border border-accent-border px-3 py-2 text-ink-secondary">
                            <dt className="inline font-semibold text-accent-ink">
                              면접 평가 포인트:{" "}
                            </dt>
                            <dd className="inline">{item.interviewFocus}</dd>
                          </div>
                        </dl>
                      </div>
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setSchoolFilter(item.level);
                            setSchoolQuery(item.searchHintKeyword);
                            setSection("schools");
                          }}
                          className="font-kr text-xs font-semibold text-accent-ink hover:underline"
                        >
                          해당 유형 학교 찾아보기 →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {(typeFilter === "all" || typeFilter === "univ") && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                  <GraduationCap className="w-4 h-4 text-accent-ink" />
                  <h2 className="font-kr text-lg font-bold text-ink">
                    대학교 종류 ({UNIVERSITY_TYPES.length}개 유형)
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {UNIVERSITY_TYPES.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="pb-2.5 border-b border-border">
                          <h3 className="font-kr text-base font-bold text-ink">
                            {item.title}
                          </h3>
                          <p className="font-kr text-xs text-ink-subtle mt-0.5">
                            대표 예: {item.examples.join(" / ")}
                          </p>
                        </div>
                        <p className="font-kr text-xs sm:text-sm text-ink-secondary leading-relaxed">
                          {item.summary}
                        </p>
                        <dl className="space-y-1.5 font-kr text-xs leading-relaxed">
                          <div>
                            <dt className="inline font-semibold text-ink">
                              교육과정 · 운영:{" "}
                            </dt>
                            <dd className="inline text-ink-muted">
                              {item.curriculumFocus}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-ink">
                              선발 · 진학 경로:{" "}
                            </dt>
                            <dd className="inline text-ink-muted">
                              {item.admissionRoute}
                            </dd>
                          </div>
                          <div className="rounded-lg bg-accent-soft border border-accent-border px-3 py-2 text-ink-secondary">
                            <dt className="inline font-semibold text-accent-ink">
                              면접 평가 포인트:{" "}
                            </dt>
                            <dd className="inline">{item.interviewFocus}</dd>
                          </div>
                        </dl>
                      </div>
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setSchoolFilter(item.level);
                            setSchoolQuery(item.searchHintKeyword);
                            setSection("schools");
                          }}
                          className="font-kr text-xs font-semibold text-accent-ink hover:underline"
                        >
                          해당 유형 학교 찾아보기 →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {section === "schools" && (
          <section className="space-y-6 animate-pg-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  전국 고등학교 · 대학교 탐색
                </h1>
                <p className="font-kr text-sm text-ink-muted mt-1">
                  전국 교육기관의 위치, 인재상, 대표 프로그램과 주요 학과·계열을
                  살펴보고 바로 모의면접을 시작할 수 있습니다.
                </p>
              </div>
              <span className="font-mono-num text-xs text-ink-subtle shrink-0">
                검색 결과 {combinedSchools.length}개교
              </span>
            </div>

            {/* Expandable School Types Reference */}
            <SchoolTypesPanel
              initialLevel={schoolFilter === "univ" ? "univ" : "high"}
              onQuickSearch={(kw, lv) => {
                setSchoolFilter(lv);
                setSchoolQuery(kw);
              }}
            />

            {/* Search & Filters */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={schoolQuery}
                    onChange={(e) => setSchoolQuery(e.target.value)}
                    placeholder="학교명 또는 줄임말 검색 (예: 전남외고, 외대부고, 가락고, 고대, 충남대)…"
                    className="pg-input w-full pl-10 pr-4 py-2.5 font-kr text-base sm:text-sm min-h-[44px] sm:min-h-0"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg shrink-0 w-full sm:w-auto">
                  {(
                    [
                      { id: "all", label: "전체" },
                      { id: "high", label: "고등학교" },
                      { id: "univ", label: "대학교" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSchoolFilter(tab.id)}
                      className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[38px] sm:min-h-0 ${
                        schoolFilter === tab.id
                          ? "bg-surface text-ink shadow-sm font-semibold"
                          : "text-ink-subtle hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0 sm:flex-wrap">
                {SCHOOL_REGIONS.map((reg) => {
                  const active = regionFilter === reg.id;
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => setRegionFilter(reg.id)}
                      className={`px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs font-kr rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
                        active
                          ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                          : "border-border bg-surface text-ink-muted hover:text-ink"
                      }`}
                    >
                      {reg.label}
                    </button>
                  );
                })}
                {searchingOnline && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-kr text-accent-ink ml-2 shrink-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    전국 교육부 등록 학교 검색 중…
                  </span>
                )}
              </div>
            </div>

            {/* Results List */}
            {combinedSchools.length === 0 ? (
              <div className="py-12 text-center space-y-3 border border-dashed border-border-strong rounded-xl bg-surface">
                <p className="font-kr text-sm text-ink-muted">
                  {searchingOnline
                    ? `“${schoolQuery}”에 해당하는 전국 학교를 찾고 있습니다…`
                    : `“${schoolQuery}”에 해당하는 학교가 검색되지 않았습니다.`}
                </p>
                {!searchingOnline && (
                  <p className="font-kr text-xs text-ink-subtle">
                    정식 교명 두 글자 이상(예: 가락고, 경북대)을 입력하거나 지역
                    필터를 ‘전체 지역’으로 맞춰 보세요.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden">
                  {combinedSchools.slice(0, 80).map((school) => {
                    const isOpen = expandedSchool === school.canonical;
                    return (
                      <div
                        key={school.canonical}
                        className="p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <h2 className="font-kr text-base font-bold text-ink">
                                {school.canonical}
                              </h2>
                              <span className="font-kr text-xs text-ink-subtle">
                                {school.level === "high"
                                  ? "고등학교"
                                  : "대학교"}
                                {school.category ? ` · ${school.category}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-kr text-ink-muted">
                                <MapPin className="w-3.5 h-3.5 text-accent-ink" />
                                {school.shortLocation || school.location}
                              </span>
                            </div>
                            {school.summary && (
                              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                                {school.summary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSchool(
                                  isOpen ? null : school.canonical,
                                )
                              }
                              className="pg-btn flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-kr min-h-[40px] sm:min-h-0"
                            >
                              특징 {isOpen ? "접기" : "자세히"}
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onGoSetup(school)}
                              className="pg-btn-primary flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-kr min-h-[40px] sm:min-h-0"
                            >
                              면접 시작
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="pt-3 border-t border-border grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-kr">
                            <div className="space-y-2">
                              {school.talentProfile && (
                                <div>
                                  <p className="font-semibold text-ink">
                                    인재상
                                  </p>
                                  <p className="text-ink-muted leading-relaxed mt-0.5">
                                    {school.talentProfile}
                                  </p>
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-ink">소재지</p>
                                <p className="text-ink-muted mt-0.5">
                                  {school.location}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2">
                              {school.signaturePrograms &&
                                school.signaturePrograms.length > 0 && (
                                  <div>
                                    <p className="font-semibold text-ink">
                                      대표 교육·특색 프로그램
                                    </p>
                                    <p className="text-ink-muted leading-relaxed mt-0.5">
                                      {school.signaturePrograms.join(" · ")}
                                    </p>
                                  </div>
                                )}
                              {school.departments &&
                                school.departments.length > 0 && (
                                  <div>
                                    <p className="font-semibold text-ink">
                                      {school.level === "high"
                                        ? "중점 계열 · 트랙"
                                        : "주요 모집 단위 · 학과"}
                                    </p>
                                    <p className="text-ink-muted leading-relaxed mt-0.5">
                                      {school.departments.join(", ")}
                                    </p>
                                  </div>
                                )}
                              {school.keyFacts &&
                                school.keyFacts.length > 0 && (
                                  <div>
                                    <p className="font-semibold text-ink">
                                      주요 특징
                                    </p>
                                    <ul className="list-disc pl-4 space-y-0.5 text-ink-muted mt-0.5">
                                      {school.keyFacts.map((fact, idx) => (
                                        <li key={idx}>{fact}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {schoolQuery.trim().length === 0 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      disabled={searchingOnline}
                      onClick={() => setSchoolPage((p) => p + 1)}
                      className="pg-btn px-4 py-2 text-xs font-kr min-h-[42px] sm:min-h-0"
                    >
                      {searchingOnline ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          학교 더 불러오는 중…
                        </>
                      ) : (
                        `전국 등록 학교 더 불러오기 (현재 ${combinedSchools.length}개교 표시)`
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {section === "history" && (
          <InterviewHistoryView
            entries={historyEntries}
            onDeleteEntry={handleDeleteHistory}
            onStartInterview={() => onGoSetup()}
            onOpenGrowth={() => setSection("growth")}
          />
        )}

        {section === "growth" && (
          <GrowthChartView
            entries={historyEntries}
            hasPremium={hasPremium}
            onRequirePremium={() => onOpenPaymentModal?.("premium")}
            onStartInterview={() => onGoSetup()}
            onOpenHistory={() => setSection("history")}
          />
        )}

        {section === "guide" && (
          <section className="space-y-8 animate-pg-fade-up">
            <div className="border-b border-border pb-5">
              <h1 className="font-display text-2xl font-bold text-ink">
                답변 원칙과 예시
              </h1>
              <p className="font-kr text-sm text-ink-muted mt-1">
                외워 둔 모범 답안보다 자기 경험을 조리 있게 풀어내는 연습이 실제
                면접에서 가장 효과적입니다.
              </p>
            </div>

            <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
              {EVALUATION_CRITERIA.map((item) => (
                <div
                  key={item.index}
                  className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
                >
                  <div className="md:col-span-5 space-y-1.5">
                    <span className="font-mono-num text-xs font-semibold text-accent-ink">
                      {item.index}
                    </span>
                    <h2 className="font-kr text-base font-bold text-ink">
                      {item.title}
                    </h2>
                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                  <div className="md:col-span-7 rounded-lg bg-surface-muted border border-border p-4">
                    <p className="font-kr text-[11px] font-medium text-ink-subtle mb-1">
                      답변 예시
                    </p>
                    <p className="font-kr text-xs text-ink leading-relaxed">
                      {item.example}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <p className="font-kr text-xs text-ink-muted">
                입력하신 자기소개서는 질문 생성 직후 파기되며 서버에 저장되지
                않습니다.
              </p>
              <button
                type="button"
                onClick={() => onGoSetup()}
                className="pg-btn-primary w-full sm:w-auto px-5 py-2.5 text-xs shrink-0 min-h-[44px] sm:min-h-0"
              >
                면접 시작하기
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Editorial Footer with Inquiry Contact */}
      <footer className="border-t border-border bg-surface/60 mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <PassgateLogo size={20} />
            <p className="font-kr text-xs text-ink-subtle">
              입력하신 자기소개서는 질문 생성 직후 파기되며 서버에 저장되지
              않습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-left sm:text-right">
              <p className="font-kr text-[11px] font-semibold text-ink-secondary">
                문의하기 (오류 제보 · 학교 등록 요청)
              </p>
              <a
                href={`mailto:${INQUIRY_EMAIL}?subject=${encodeURIComponent("[passgate] 문의사항")}`}
                className="inline-flex items-center gap-1.5 font-mono-num text-xs text-accent-ink hover:underline mt-0.5"
              >
                <Mail className="w-3.5 h-3.5" />
                {INQUIRY_EMAIL}
              </a>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(INQUIRY_EMAIL);
                  setCopiedEmail(true);
                  window.setTimeout(() => setCopiedEmail(false), 2000);
                } catch {
                  /* ignore */
                }
              }}
              className="pg-btn px-3 py-1.5 text-xs font-kr shrink-0 min-h-[40px] sm:min-h-0"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-success" />
                  복사됨
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-ink-muted" />
                  이메일 복사
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {section === "overview" && (
        <ScrollTutorialDock
          activeStep={tutorialStep}
          scrollProgress={tutorialProgress}
          isScrolled={tutorialVisible}
          dismissed={tutorialDismissed}
          onDismiss={() => setTutorialDismissed(true)}
          onReopen={() => setTutorialDismissed(false)}
          onSelectStep={scrollToTutorialStep}
          onStartSetup={() => onGoSetup()}
        />
      )}
    </div>
  );
}
