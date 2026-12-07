import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Mic,
  MicOff,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  LogOut,
  Lock,
  ListChecks,
  Clock,
  Infinity as InfinityIcon,
  School,
  Search,
  MapPin,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Scale,
} from "lucide-react";
import {
  LEVELS,
  type AcademicGradeRow,
  type AcademicRecords,
  type InterviewerId,
  type InterviewLevel,
  type InterviewMode,
  type InterviewTone,
  type PreselectedSchool,
  type SchoolBriefing,
} from "@/lib/passgate/types";
import { createDefaultGradeRows } from "@/lib/passgate/academicRecords";
import { INTERVIEWER_CATALOG, isDevAccount } from "@/lib/passgate/cosmetics";
import { extractPdfText } from "@/lib/passgate/pdf";
import { sttSupported, ttsSupported } from "@/lib/passgate/speech";
import { analyzeTextQuality } from "@/lib/passgate/textQuality";
import { autoCorrectKoreanInput } from "@/lib/passgate/koreanSpell";
import {
  prepareSchoolBriefing,
  searchSchoolsOnline,
  verifyRealSchool,
} from "@/lib/passgate/ai";
import {
  ensureServerAiStatus,
  isServerAiConfigured,
} from "@/lib/passgate/apiKeyStore";
import {
  buildLocalSchoolBriefing,
  findKnownSchool,
  searchSchoolDirectory,
  upsertRuntimeSchools,
} from "@/lib/passgate/schoolKnowledge";
import { SettingsHeaderButton } from "@/components/passgate/SettingsModal";
import AcademicAchievementPanel from "@/components/passgate/AcademicAchievementPanel";
import CreditStatusBadge from "@/components/passgate/CreditStatusBadge";
import PassgateLogo from "@/components/passgate/PassgateLogo";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";
import SchoolTypesPanel from "@/components/passgate/SchoolTypesPanel";
import {
  normalizeSchoolText,
  scoreSchoolMatch,
} from "@/lib/passgate/schoolAbbrev";
import type { PaymentPlanType } from "@/config/paymentConfig";
import {
  getCachedSelfState,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";

type VerifiedSchoolState = PreselectedSchool;

type Props = {
  onStart: (
    level: InterviewLevel,
    resume: string,
    useMic: boolean,
    mode: InterviewMode,
    targetSchool: string,
    schoolLocation?: string,
    preloadedBriefing?: SchoolBriefing | null,
    academicRecords?: AcademicRecords | null,
    interviewTone?: InterviewTone,
  ) => Promise<boolean> | boolean;
  selectedInterviewer: InterviewerId;
  onChangeInterviewer: (id: InterviewerId) => void;
  selectedTone?: InterviewTone;
  onChangeTone?: (tone: InterviewTone) => void;
  onBackToLobby: () => void;
  isGuest: boolean;
  userEmail: string | null;
  isGoogleSignedIn?: boolean;
  firebaseEmail?: string | null;
  credits?: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number | null;
  dailyPassLimit?: number | null;
  dailyPassRemaining?: number | null;
  creditsLoading?: boolean;
  onGoogleSignIn?: () => Promise<void>;
  onOpenPaymentModal?: ((plan?: PaymentPlanType) => void) | undefined;
  onSignOut: () => void;
  initialSchool?: PreselectedSchool | null;
  initialAcademicRecords?: AcademicRecords | null;
  onAcademicRecordsChange?: (records: AcademicRecords) => void;
};

const COUNT_OPTIONS = [3, 5, 7, 10] as const;
const MINUTE_OPTIONS = [3, 5, 10, 15] as const;
const FREE_TIMED_MAX_MINUTES = 5;

export default function SetupScreen({
  onStart,
  selectedInterviewer,
  onChangeInterviewer,
  selectedTone,
  onChangeTone,
  onBackToLobby,
  isGuest,
  userEmail,
  isGoogleSignedIn = false,
  firebaseEmail = null,
  credits = null,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassCount = null,
  dailyPassLimit = null,
  dailyPassRemaining = null,
  creditsLoading = false,
  onGoogleSignIn,
  onOpenPaymentModal,
  onSignOut,
  initialSchool = null,
  initialAcademicRecords = null,
  onAcademicRecordsChange,
}: Props) {
  const [verifiedSchool, setVerifiedSchool] =
    useState<VerifiedSchoolState | null>(() => {
      if (!initialSchool) return null;
      const known = findKnownSchool(initialSchool.canonical);
      if (known) {
        return {
          canonical: known.canonical,
          level: known.level,
          category: known.category,
          location: known.location,
          shortLocation: known.shortLocation,
          summary: known.summary,
          ...(known.talentProfile
            ? { talentProfile: known.talentProfile }
            : {}),
          ...(known.departments ? { departments: known.departments } : {}),
          ...(known.signaturePrograms
            ? { signaturePrograms: known.signaturePrograms }
            : {}),
          ...(known.keyFacts ? { keyFacts: known.keyFacts } : {}),
        };
      }
      upsertRuntimeSchools([initialSchool]);
      return {
        canonical: initialSchool.canonical,
        level: initialSchool.level,
        category:
          initialSchool.category ||
          (initialSchool.level === "high" ? "고등학교" : "대학교"),
        location: initialSchool.location || "대한민국",
        shortLocation:
          initialSchool.shortLocation || initialSchool.location || "대한민국",
        ...(initialSchool.summary ? { summary: initialSchool.summary } : {}),
        ...(initialSchool.talentProfile
          ? { talentProfile: initialSchool.talentProfile }
          : {}),
        ...(initialSchool.departments
          ? { departments: initialSchool.departments }
          : {}),
        ...(initialSchool.signaturePrograms
          ? { signaturePrograms: initialSchool.signaturePrograms }
          : {}),
        ...(initialSchool.keyFacts ? { keyFacts: initialSchool.keyFacts } : {}),
      };
    });
  const [level, setLevel] = useState<InterviewLevel>(
    initialSchool?.level ?? "univ",
  );
  const [majorName, setMajorName] = useState("");
  const [schoolSearchQuery, setSchoolSearchQuery] = useState("");
  const [schoolFilterLevel, setSchoolFilterLevel] = useState<
    InterviewLevel | "all"
  >(initialSchool?.level ?? "all");
  const [onlineSchools, setOnlineSchools] = useState<PreselectedSchool[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [verifyingSchool, setVerifyingSchool] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [learnedBriefing, setLearnedBriefing] = useState<SchoolBriefing | null>(
    null,
  );
  const [learningSchool, setLearningSchool] = useState(false);
  const [gradeRows, setGradeRows] = useState<AcademicGradeRow[]>(() =>
    initialAcademicRecords?.gradeRows?.length
      ? initialAcademicRecords.gradeRows
      : createDefaultGradeRows(initialSchool?.level ?? "univ"),
  );
  const [recordExpanded, setRecordExpanded] = useState(true);
  const [recordSubjects, setRecordSubjects] = useState(
    () => initialAcademicRecords?.subjectNotes ?? "",
  );
  const [recordActivities, setRecordActivities] = useState(
    () => initialAcademicRecords?.creativeActivities ?? "",
  );
  const [recordBehaviorReading, setRecordBehaviorReading] = useState(
    () => initialAcademicRecords?.behaviorReading ?? "",
  );
  const [resume, setResume] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useMic, setUseMic] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedMarketing, setAgreedMarketing] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const [modeKind, setModeKind] = useState<InterviewMode["kind"]>("count");
  const [questionCount, setQuestionCount] = useState<number>(7);
  const [durationMinutes, setDurationMinutes] = useState<number>(5);
  const [guestModeNotice, setGuestModeNotice] = useState(false);
  const [localTone, setLocalTone] = useState<InterviewTone>(
    selectedTone ?? "formal",
  );
  const interviewTone: InterviewTone = selectedTone ?? localTone;
  const handleSelectTone = (tone: InterviewTone) => {
    setLocalTone(tone);
    onChangeTone?.(tone);
  };

  const inputRef = useRef<HTMLInputElement>(null);
  const [cachedUsername, setCachedUsername] = useState(
    () => getCachedSelfState()?.profile.username ?? null,
  );

  useEffect(() => {
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update" && ev.state) {
        setCachedUsername(ev.state.profile.username);
      }
    });
  }, []);

  const isDev = isDevAccount(cachedUsername ?? userEmail);
  const micOk = sttSupported();
  const ttsOk = ttsSupported();

  const handleRealGoogleSignIn = async () => {
    if (!onGoogleSignIn || googleConnecting) return;
    setLinkError(null);
    setGoogleConnecting(true);
    try {
      await onGoogleSignIn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("popup-closed-by-user")) {
        setLinkError("Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.");
      } else {
        setLinkError("Google 계정 연동 중 오류가 발생했습니다.");
      }
    } finally {
      setGoogleConnecting(false);
    }
  };

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("PDF 형식의 파일만 업로드할 수 있습니다.");
      return;
    }
    setParsing(true);
    setFileName(file.name);
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) {
        setError(
          "PDF에서 텍스트를 추출하지 못했습니다. 스캔본 이미지 PDF는 직접 입력해 주세요.",
        );
        setResume("");
      } else {
        setResume(text);
      }
    } catch {
      setError("PDF 파일을 읽는 중 오류가 발생했습니다.");
      setResume("");
    } finally {
      setParsing(false);
    }
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) handleFile(f);
    },
    [handleFile],
  );

  const matchedDirectory = useMemo(() => {
    const localHits = searchSchoolDirectory(
      schoolSearchQuery,
      schoolFilterLevel,
    );
    const map = new Map<string, PreselectedSchool>();
    for (const item of localHits) {
      const key = normalizeSchoolText(item.canonical);
      if (!map.has(key)) {
        map.set(key, {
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
        });
      }
    }
    for (const online of onlineSchools) {
      if (schoolFilterLevel !== "all" && online.level !== schoolFilterLevel) {
        continue;
      }
      const key = normalizeSchoolText(online.canonical);
      if (!map.has(key)) {
        map.set(key, online);
      }
    }
    const list = Array.from(map.values());
    const cleanQ = schoolSearchQuery.trim();
    if (!cleanQ) return list;
    return list.sort(
      (a, b) =>
        scoreSchoolMatch(
          cleanQ,
          b.canonical,
          findKnownSchool(b.canonical)?.aliases ?? [],
        ) -
          scoreSchoolMatch(
            cleanQ,
            a.canonical,
            findKnownSchool(a.canonical)?.aliases ?? [],
          ) || a.canonical.localeCompare(b.canonical, "ko"),
    );
  }, [schoolSearchQuery, schoolFilterLevel, onlineSchools]);

  // Live online search across all real Korean high schools & universities (also loads nationwide browse batch when empty)
  useEffect(() => {
    const clean = schoolSearchQuery.trim();
    if (clean.length === 1) {
      setOnlineSchools([]);
      setSearchingOnline(false);
      return;
    }

    let cancelled = false;
    setSearchingOnline(true);
    const delayMs = clean.length === 0 ? 80 : 280;
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchSchoolsOnline(
          clean,
          schoolFilterLevel,
          "all",
          1,
        );
        if (!cancelled) {
          setOnlineSchools(res);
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
  }, [schoolSearchQuery, schoolFilterLevel]);

  // Immediately hydrate local briefing and auto-trigger deep AI learning whenever a verified school is chosen
  useEffect(() => {
    if (!verifiedSchool) {
      setLearnedBriefing(null);
      setLearningSchool(false);
      return;
    }

    const local = buildLocalSchoolBriefing(
      verifiedSchool.canonical,
      verifiedSchool.level,
      verifiedSchool.location,
      verifiedSchool,
    );
    setLearnedBriefing(local);

    let cancelled = false;
    void (async () => {
      await ensureServerAiStatus();
      if (cancelled || !isServerAiConfigured()) return;

      setLearningSchool(true);
      try {
        const aiBriefing = await prepareSchoolBriefing(
          verifiedSchool.canonical,
          verifiedSchool.level,
          verifiedSchool.location,
          verifiedSchool,
        );
        if (!cancelled && aiBriefing) {
          setLearnedBriefing(aiBriefing);
        }
      } finally {
        if (!cancelled) {
          setLearningSchool(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [verifiedSchool]);

  const handleVerifyAndSelectSchool = async () => {
    const clean = schoolSearchQuery.trim();
    if (clean.length < 2 || verifyingSchool) return;
    setVerifyError(null);
    setVerifyingSchool(true);
    try {
      const targetLevel =
        schoolFilterLevel === "all" ? undefined : schoolFilterLevel;
      const res = await verifyRealSchool(clean, targetLevel);
      if (!res.exists || !res.canonical) {
        setVerifyError(
          res.reason ||
            "실존하는 정식 고등학교 또는 대학교로 확인되지 않아 선택할 수 없습니다.",
        );
        return;
      }
      const nextSchool: VerifiedSchoolState = {
        canonical: res.canonical,
        level: res.level,
        category:
          res.category ||
          (res.level === "high" ? "일반계/특수목적고" : "4년제 대학교"),
        location: res.location,
        shortLocation: res.shortLocation || res.location,
      };
      upsertRuntimeSchools([nextSchool]);
      setLevel(res.level);
      setVerifiedSchool(nextSchool);
      setVerifyError(null);
    } finally {
      setVerifyingSchool(false);
    }
  };

  const handleAiDeepLearnSchool = async () => {
    if (!verifiedSchool || learningSchool) return;
    setLearningSchool(true);
    try {
      const b = await prepareSchoolBriefing(
        verifiedSchool.canonical,
        verifiedSchool.level,
        verifiedSchool.location,
      );
      if (b) {
        setLearnedBriefing(b);
      }
    } finally {
      setLearningSchool(false);
    }
  };

  useEffect(() => {
    setGradeRows((prev) => {
      const hasAnyInput = prev.some(
        (r) =>
          !r.excluded &&
          (r.grade.trim().length > 0 || r.note.trim().length > 0),
      );
      if (hasAnyInput) return prev;
      return createDefaultGradeRows(level);
    });
  }, [level]);

  const filledGradeRows = useMemo(
    () =>
      gradeRows.filter(
        (r) =>
          !r.excluded &&
          r.subject.trim().length > 0 &&
          (r.grade.trim().length > 0 || r.note.trim().length > 0),
      ),
    [gradeRows],
  );

  const combinedRecordText = useMemo(() => {
    return [recordSubjects, recordActivities, recordBehaviorReading]
      .map((s) => s.trim())
      .filter(Boolean)
      .join("\n");
  }, [recordSubjects, recordActivities, recordBehaviorReading]);

  const currentAcademicRecords = useMemo<AcademicRecords>(
    () => ({
      gradeRows,
      subjectNotes: recordSubjects,
      creativeActivities: recordActivities,
      behaviorReading: recordBehaviorReading,
    }),
    [gradeRows, recordSubjects, recordActivities, recordBehaviorReading],
  );

  useEffect(() => {
    onAcademicRecordsChange?.(currentAcademicRecords);
  }, [currentAcademicRecords, onAcademicRecordsChange]);

  const resumeQuality =
    resume.trim().length >= 12 ? analyzeTextQuality(resume) : null;
  const recordQuality =
    combinedRecordText.length >= 12
      ? analyzeTextQuality(combinedRecordText)
      : null;
  const resumeSpellPreview =
    resume.trim().length > 0 ? autoCorrectKoreanInput(resume, true) : null;

  const hasSchool = verifiedSchool !== null;
  const hasResume =
    resume.trim().length >= 20 || combinedRecordText.length >= 20;
  const hasGoogle = isGoogleSignedIn;
  const hasAgreements = agreedPrivacy && agreedTerms;
  const canStart =
    hasSchool &&
    hasResume &&
    !parsing &&
    hasGoogle &&
    hasAgreements &&
    !starting;

  const missingSteps: string[] = [];
  if (!hasSchool) missingSteps.push("실존 지원 학교 선택");
  if (!hasResume)
    missingSteps.push("서류 입력(자기소개서 또는 생활기록부 20자 이상)");
  if (!hasGoogle) missingSteps.push("Google 계정 로그인");
  if (!hasAgreements) missingSteps.push("필수 약관 동의");

  const activePass = Boolean(
    hasActivePass || (passExpiresAt && passExpiresAt > Date.now()),
  );
  const canUseUnlimited = activePass;
  const passDailyLimit = dailyPassLimit ?? 10;
  const passRemainingToday =
    dailyPassRemaining ?? Math.max(0, passDailyLimit - (dailyPassCount ?? 0));
  const passExhaustedToday = activePass && passRemainingToday <= 0;
  const needsCharge = !activePass && credits !== null && credits <= 0;

  useEffect(() => {
    if (!canUseUnlimited && modeKind === "unlimited") {
      setModeKind("count");
    }
  }, [canUseUnlimited, modeKind]);

  useEffect(() => {
    if (!hasPremium && durationMinutes !== FREE_TIMED_MAX_MINUTES) {
      setDurationMinutes(FREE_TIMED_MAX_MINUTES);
    }
  }, [hasPremium, durationMinutes]);

  const start = async () => {
    if (!canStart || !verifiedSchool) return;
    if ((needsCharge || passExhaustedToday) && onOpenPaymentModal) {
      onOpenPaymentModal(passExhaustedToday ? "seven_day_pass" : "credit_pack");
      return;
    }
    const resolvedTimedMinutes = hasPremium
      ? Math.max(1, Math.min(60, durationMinutes))
      : FREE_TIMED_MAX_MINUTES;
    const resolvedMode: InterviewMode =
      modeKind === "unlimited" && canUseUnlimited
        ? { kind: "unlimited" }
        : modeKind === "timed"
          ? { kind: "timed", minutes: resolvedTimedMinutes }
          : { kind: "count", count: questionCount };
    const cleanMajor = majorName.trim();
    const fullTargetSchool = cleanMajor
      ? `${verifiedSchool.canonical} ${cleanMajor}`
      : verifiedSchool.canonical;

    setStarting(true);
    try {
      const ok = await onStart(
        verifiedSchool.level,
        resume.trim(),
        useMic && micOk,
        resolvedMode,
        fullTargetSchool,
        verifiedSchool.location,
        learnedBriefing,
        currentAcademicRecords,
        interviewTone,
      );
      if (ok) {
        setResume("");
        setVerifiedSchool(null);
        setMajorName("");
        setSchoolSearchQuery("");
        setVerifyError(null);
        setLearnedBriefing(null);
        setFileName(null);
      }
    } finally {
      setStarting(false);
    }
  };

  const hasExactDirectoryHit = useMemo(() => {
    const q = schoolSearchQuery.trim();
    if (!q) return true;
    return matchedDirectory.some((item) => {
      const found = findKnownSchool(item.canonical);
      return scoreSchoolMatch(q, item.canonical, found?.aliases ?? []) >= 105;
    });
  }, [matchedDirectory, schoolSearchQuery]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-1.5 text-xs font-kr font-medium text-ink-muted hover:text-ink whitespace-nowrap min-h-[38px] sm:min-h-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">대시보드</span>
              <span className="sm:hidden">홈</span>
            </button>
            <span className="text-border-strong">|</span>
            <PassgateLogo size={24} />
          </div>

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
            <ThemeToggleButton compact />
            <SettingsHeaderButton compact />
            <span className="hidden lg:inline text-xs font-kr text-ink-subtle whitespace-nowrap">
              {isGuest ? "게스트" : (userEmail ?? "사용자")}
              {isDev ? " · 전체 권한" : ""}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="pg-btn px-2.5 sm:px-3 py-1.5 text-xs min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0"
              title={isGuest ? "나가기" : "로그아웃"}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isGuest ? "나가기" : "로그아웃"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-10">
        <section className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            모의면접 환경 설정
          </h1>
          <p className="font-kr text-sm text-ink-muted leading-relaxed">
            실존하는 고등학교 또는 대학교를 검색해 선택하면 면접관이 해당 학교의
            건학 이념·교육과정·전형 기준을 깊이 학습해 맞춤형 질문을 구성합니다.
          </p>
        </section>

        {isGuest && (
          <div className="rounded-xl border border-border-strong bg-surface p-4 flex items-start gap-3">
            <Lock className="w-4 h-4 text-ink-subtle mt-0.5 shrink-0" />
            <div className="text-xs font-kr text-ink-muted space-y-0.5">
              <p className="font-semibold text-ink">
                게스트 체험 모드로 이용 중입니다
              </p>
              <p>
                기본 평가 리포트가 제공되며 자유 심층(무제한) 모드는 Google
                로그인 및 7일 사용권(2,500원) 등록 후 이용할 수 있습니다.
              </p>
            </div>
          </div>
        )}

        {/* Step 1: Verified Target School Selection & Deep Learning */}
        <section className="space-y-4">
          <StepHeader
            n="01"
            title="지원 과정 및 실존 학교 선택"
            description="공식 학교 목록에서 선택하거나 목록 외 학교는 실존 여부를 확인한 뒤에만 선택할 수 있습니다."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LEVELS.map((l) => {
              const active = level === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setLevel(l.id);
                    if (verifiedSchool && verifiedSchool.level !== l.id) {
                      setVerifiedSchool(null);
                      setVerifyError(null);
                    }
                  }}
                  className={`text-left p-5 rounded-xl border transition-colors ${
                    active
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-kr text-base font-bold text-ink">
                      {l.label}
                    </span>
                    {active && (
                      <CheckCircle2 className="w-4 h-4 text-accent-ink" />
                    )}
                  </div>
                  <p className="font-kr text-xs font-medium text-accent-ink mt-0.5">
                    {l.subtitle}
                  </p>
                  <p className="font-kr text-xs text-ink-muted mt-2 leading-relaxed">
                    {l.description}
                  </p>
                </button>
              );
            })}
          </div>

          <SchoolTypesPanel initialLevel={level} compact />

          <div className="pg-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="school-directory-search"
                className="font-kr text-sm font-bold text-ink flex items-center gap-2"
              >
                <School className="w-4 h-4 text-accent-ink" />
                지원 {level === "high" ? "고등학교" : "대학교"} 검색 및 실존
                확인
                <span className="text-xs font-medium text-danger-ink">
                  (필수)
                </span>
              </label>
              {verifiedSchool && (
                <button
                  type="button"
                  onClick={() => {
                    setVerifiedSchool(null);
                    setMajorName("");
                    setVerifyError(null);
                    setLearnedBriefing(null);
                  }}
                  className="font-kr text-xs text-ink-subtle hover:text-ink"
                >
                  선택 초기화
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="school-directory-search"
                  type="text"
                  value={schoolSearchQuery}
                  onChange={(e) => {
                    setSchoolSearchQuery(e.target.value);
                    if (verifyError) setVerifyError(null);
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !hasExactDirectoryHit &&
                      schoolSearchQuery.trim().length >= 2
                    ) {
                      e.preventDefault();
                      void handleVerifyAndSelectSchool();
                    }
                  }}
                  placeholder="학교명 또는 줄임말 검색 (예: 전남외고, 외대부고, 가락고, 고대, 충남대)…"
                  className="pg-input w-full pl-10 pr-3.5 py-2.5 font-kr text-base sm:text-sm min-h-[44px] sm:min-h-0"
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
                    onClick={() => setSchoolFilterLevel(tab.id)}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[38px] sm:min-h-0 ${
                      schoolFilterLevel === tab.id
                        ? "bg-surface text-ink shadow-sm font-semibold"
                        : "text-ink-subtle hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-canvas p-2.5 max-h-60 overflow-y-auto scrollbar-thin">
              {searchingOnline && (
                <div className="flex items-center gap-1.5 text-xs font-kr text-accent-ink px-1 pb-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  전국 교육부 등록 학교에서 “{schoolSearchQuery.trim()}” 검색
                  중…
                </div>
              )}
              {matchedDirectory.length === 0 ? (
                <div className="p-4 text-center space-y-3">
                  <p className="font-kr text-xs text-ink-muted leading-relaxed">
                    {searchingOnline
                      ? `“${schoolSearchQuery}” 실존 학교 정보를 불러오는 중입니다…`
                      : `“${schoolSearchQuery}”에 일치하는 학교를 찾지 못했습니다. 정식 학교명을 입력해 실존 확인을 진행해 주세요.`}
                  </p>
                  {schoolSearchQuery.trim().length >= 2 && (
                    <button
                      type="button"
                      disabled={verifyingSchool}
                      onClick={() => void handleVerifyAndSelectSchool()}
                      className="pg-btn-primary px-4 py-2 text-xs"
                    >
                      {verifyingSchool ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          실존 학교 여부 확인 중…
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />“
                          {schoolSearchQuery.trim()}” 실존 학교 조회 · 선택
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {matchedDirectory.slice(0, 40).map((item) => {
                      const isPicked =
                        verifiedSchool?.canonical === item.canonical;
                      return (
                        <button
                          key={item.canonical}
                          type="button"
                          onClick={() => {
                            setVerifyError(null);
                            upsertRuntimeSchools([item]);
                            setLevel(item.level);
                            setVerifiedSchool({
                              canonical: item.canonical,
                              level: item.level,
                              category:
                                item.category ||
                                (item.level === "high" ? "고등학교" : "대학교"),
                              location: item.location,
                              shortLocation:
                                item.shortLocation || item.location,
                              ...(item.summary
                                ? { summary: item.summary }
                                : {}),
                              ...(item.talentProfile
                                ? { talentProfile: item.talentProfile }
                                : {}),
                              ...(item.departments
                                ? { departments: item.departments }
                                : {}),
                              ...(item.signaturePrograms
                                ? { signaturePrograms: item.signaturePrograms }
                                : {}),
                              ...(item.keyFacts
                                ? { keyFacts: item.keyFacts }
                                : {}),
                            });
                          }}
                          className={`text-left p-3 rounded-lg border transition-colors flex items-start justify-between gap-2 ${
                            isPicked
                              ? "border-accent bg-accent-soft"
                              : "border-border bg-surface hover:border-border-strong"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-kr text-sm font-semibold text-ink truncate">
                              {item.canonical}
                            </p>
                            <p className="font-kr text-xs text-ink-subtle truncate mt-0.5">
                              {item.level === "high" ? "고등학교" : "대학교"} ·{" "}
                              {item.category || "정규 학교"}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-kr text-ink-muted shrink-0">
                            <MapPin className="w-3.5 h-3.5 text-accent-ink shrink-0" />
                            {item.shortLocation || item.location}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {!hasExactDirectoryHit &&
                    schoolSearchQuery.trim().length >= 2 && (
                      <div className="pt-2 border-t border-border flex items-center justify-between gap-3 flex-wrap px-1">
                        <span className="font-kr text-xs text-ink-subtle">
                          찾는 학교가 위 목록에 없나요? 정식 학교 여부 확인 후
                          선택할 수 있습니다.
                        </span>
                        <button
                          type="button"
                          disabled={verifyingSchool}
                          onClick={() => void handleVerifyAndSelectSchool()}
                          className="pg-btn px-3 py-1.5 text-xs"
                        >
                          {verifyingSchool ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              조회 중…
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5 text-accent-ink" />
                              “{schoolSearchQuery.trim()}” 실존 조회
                            </>
                          )}
                        </button>
                      </div>
                    )}
                </div>
              )}
            </div>

            {verifyError && (
              <div className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 flex items-start gap-2 text-xs font-kr text-danger-ink">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">선택할 수 없는 학교입니다</p>
                  <p className="mt-0.5">{verifyError}</p>
                </div>
              </div>
            )}

            {verifiedSchool ? (
              <div className="rounded-lg border border-accent-border bg-accent-soft p-4 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-kr font-semibold text-accent-ink">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>실존 확인된 지원 학교</span>
                    </div>
                    <p className="font-kr text-base font-bold text-ink">
                      {verifiedSchool.canonical}
                    </p>
                    <p className="font-kr text-xs text-ink-muted flex items-center gap-2 flex-wrap">
                      <span>
                        {verifiedSchool.level === "high"
                          ? "고등학교"
                          : "대학교"}{" "}
                        · {verifiedSchool.category}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-accent-ink" />
                        {verifiedSchool.location}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedSchool(null);
                      setMajorName("");
                      setLearnedBriefing(null);
                    }}
                    className="pg-btn px-3 py-1.5 text-xs shrink-0"
                  >
                    학교 변경
                  </button>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-accent-border">
                  <label
                    htmlFor="target-major-input"
                    className="font-kr text-xs font-medium text-ink-secondary"
                  >
                    세부 지원 학과 · 전공 또는 계열 (선택)
                  </label>
                  <input
                    id="target-major-input"
                    type="text"
                    value={majorName}
                    onChange={(e) => setMajorName(e.target.value)}
                    maxLength={40}
                    placeholder={
                      verifiedSchool.level === "high"
                        ? "예: 이공계열, 인문사회계열 (비워도 무관)"
                        : "예: 컴퓨터공학부, 경영학과, 의예과 (비워도 무관)"
                    }
                    className="pg-input w-full px-3.5 py-2 font-kr text-base sm:text-sm min-h-[42px] sm:min-h-0"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-3 text-xs font-kr text-ink-muted">
                아직 확정된 학교가 없습니다. 위 목록에서 실존 학교를 선택하거나
                정식 학교명을 검색해 실존 조회를 완료해 주세요.
              </div>
            )}

            {learnedBriefing && (
              <div className="rounded-lg border border-success-border bg-success-soft p-4 space-y-3.5 animate-pg-fade-up">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-kr font-bold text-success-ink">
                      <BookOpen className="w-4 h-4 text-success shrink-0" />
                      <span>
                        면접관 심층 학교 브리핑: {learnedBriefing.schoolName}
                      </span>
                    </div>
                    <p className="font-kr text-xs text-success-strong">
                      {learnedBriefing.location} ·{" "}
                      {learningSchool
                        ? "AI 웹검색 심층 분석 진행 중…"
                        : learnedBriefing.source === "ai"
                          ? "실시간 AI 웹검색 심층 학습 완료"
                          : "내장 입시 심층 DB 반영"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={learningSchool}
                    onClick={() => {
                      if (!hasPremium) {
                        onOpenPaymentModal?.("premium");
                        return;
                      }
                      void handleAiDeepLearnSchool();
                    }}
                    className="pg-btn px-3 py-1.5 text-xs border-success-border bg-surface text-success-ink hover:bg-surface-hover disabled:opacity-60 min-h-[40px] sm:min-h-0"
                  >
                    {learningSchool ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        심층 학습 중…
                      </>
                    ) : !hasPremium ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-ink-placeholder" />
                        <span>AI 웹검색으로 다시 심층 학습</span>
                        <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                          프리미엄 200원
                        </span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        AI 웹검색으로 다시 심층 학습
                      </>
                    )}
                  </button>
                </div>

                <p className="font-kr text-xs text-ink leading-relaxed">
                  {learnedBriefing.summary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs font-kr">
                  {learnedBriefing.foundingPhilosophy && (
                    <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                      <p className="font-semibold text-success-ink">
                        건학 이념 · 교육 목표
                      </p>
                      <p className="text-ink-secondary leading-relaxed">
                        {learnedBriefing.foundingPhilosophy}
                      </p>
                    </div>
                  )}
                  {learnedBriefing.talentProfile && (
                    <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                      <p className="font-semibold text-success-ink">
                        핵심 인재상
                      </p>
                      <p className="text-ink-secondary leading-relaxed">
                        {learnedBriefing.talentProfile}
                      </p>
                    </div>
                  )}
                  {learnedBriefing.curriculumHighlights &&
                    learnedBriefing.curriculumHighlights.length > 0 && (
                      <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                        <p className="font-semibold text-success-ink">
                          교육과정 특징
                        </p>
                        <ul className="text-ink-secondary space-y-0.5 list-disc pl-4">
                          {learnedBriefing.curriculumHighlights
                            .slice(0, 3)
                            .map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                        </ul>
                      </div>
                    )}
                  {learnedBriefing.admissionFocus &&
                    learnedBriefing.admissionFocus.length > 0 && (
                      <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                        <p className="font-semibold text-success-ink">
                          입학 전형 중점 평가 요소
                        </p>
                        <ul className="text-ink-secondary space-y-0.5 list-disc pl-4">
                          {learnedBriefing.admissionFocus
                            .slice(0, 3)
                            .map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                        </ul>
                      </div>
                    )}
                </div>

                {(learnedBriefing.departments?.length ||
                  learnedBriefing.signaturePrograms?.length ||
                  learnedBriefing.recentTrends?.length) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs font-kr">
                    {learnedBriefing.signaturePrograms &&
                      learnedBriefing.signaturePrograms.length > 0 && (
                        <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                          <p className="font-semibold text-success-ink">
                            대표 특색 프로그램
                          </p>
                          <p className="text-ink-secondary leading-relaxed">
                            {learnedBriefing.signaturePrograms
                              .slice(0, 4)
                              .join(" · ")}
                          </p>
                        </div>
                      )}
                    {learnedBriefing.departments &&
                      learnedBriefing.departments.length > 0 && (
                        <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1">
                          <p className="font-semibold text-success-ink">
                            주요 계열 · 모집 단위
                          </p>
                          <p className="text-ink-secondary leading-relaxed">
                            {learnedBriefing.departments
                              .slice(0, 4)
                              .join(" · ")}
                          </p>
                        </div>
                      )}
                  </div>
                )}

                {learnedBriefing.recentTrends &&
                  learnedBriefing.recentTrends.length > 0 && (
                    <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1 text-xs font-kr">
                      <p className="font-semibold text-success-ink">
                        최근 학교 동향 · 출제 배경
                      </p>
                      <ul className="text-ink-secondary space-y-0.5 list-disc pl-4">
                        {learnedBriefing.recentTrends
                          .slice(0, 3)
                          .map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                      </ul>
                    </div>
                  )}

                {learnedBriefing.sampleSchoolQuestions &&
                  learnedBriefing.sampleSchoolQuestions.length > 0 && (
                    <div className="rounded-md border border-success-border-subtle bg-surface p-3 space-y-1 text-xs font-kr">
                      <p className="font-semibold text-success-ink">
                        학교 특화 예상 검증 포인트
                      </p>
                      <ul className="text-ink-secondary space-y-1 list-disc pl-4">
                        {learnedBriefing.sampleSchoolQuestions
                          .slice(0, 3)
                          .map((qItem, idx) => (
                            <li key={idx}>{qItem}</li>
                          ))}
                      </ul>
                    </div>
                  )}

                {learnedBriefing.keyFacts.length > 0 && (
                  <ul className="space-y-1 font-kr text-xs text-success-ink list-disc pl-4">
                    {learnedBriefing.keyFacts.slice(0, 4).map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                )}

                {learnedBriefing.commonMisconceptions &&
                  learnedBriefing.commonMisconceptions.length > 0 && (
                    <p className="font-kr text-xs text-warning-ink">
                      주의 포인트:{" "}
                      {learnedBriefing.commonMisconceptions
                        .slice(0, 2)
                        .join(" / ")}
                    </p>
                  )}
              </div>
            )}
          </div>
        </section>

        {/* Step 2: Authentic Korean Admissions Form (Grades Table + Student Record + Personal Statement) */}
        <section className="space-y-5">
          <StepHeader
            n="02"
            title="입학 원서 서류 작성 (성취도 · 생활기록부 · 자기소개서)"
            description="실제 원서 양식에 맞추어 서류를 작성하세요. 학업 성취도 표와 생활기록부는 자율 입력이며, 자기소개서 또는 생활기록부 중 하나 이상 입력 시 면접이 가능합니다."
          />

          <div className="pg-card overflow-hidden">
            {/* Application Form Document Banner */}
            <div className="px-4 sm:px-5 py-3.5 bg-surface-muted border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs font-kr">
              <div className="flex items-center gap-2 font-semibold text-ink">
                <ClipboardList className="w-4 h-4 text-accent-ink shrink-0" />
                <span>
                  {level === "high"
                    ? "고등학교 입학 전형 지원 서류 양식"
                    : "대학교 학생부위주·면접 전형 지원 서류 양식"}
                </span>
              </div>
              <span className="text-ink-subtle">
                제출 후 원문은 저장되지 않고 즉시 파기됩니다
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-6">
              {/* 가. 학업 성취도 기록표 및 학년·학기별 성취도 그래프 (자율) */}
              <AcademicAchievementPanel
                level={level}
                gradeRows={gradeRows}
                onChangeRows={setGradeRows}
              />

              {/* 나. 학교생활기록부 입력란 (자율) */}
              <div className="rounded-lg border border-border overflow-hidden">
                <div className="px-4 py-3 bg-surface-muted border-b border-border flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="font-kr text-xs sm:text-sm font-bold text-ink">
                      나. 학교생활기록부 주요 항목{" "}
                      <span className="text-accent-ink font-semibold">
                        (자율)
                      </span>
                    </p>
                    <p className="font-kr text-[11px] text-ink-subtle">
                      세부능력 및 특기사항(세특)·창의적 체험활동·행특 및 독서
                      내용을 원서처럼 구분해 적으면 실제 학생부 기반 압박 검증이
                      진행됩니다.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-[11px] text-ink-subtle">
                      {combinedRecordText.length}자
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecordExpanded((v) => !v)}
                      className="pg-btn px-2.5 py-1 text-xs min-h-[36px] sm:min-h-0"
                    >
                      {recordExpanded ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          접기
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          펼치기
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {recordExpanded && (
                  <div className="divide-y divide-border bg-surface">
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      <div className="md:col-span-3 bg-canvas px-3.5 py-3 border-b md:border-b-0 md:border-r border-border space-y-0.5">
                        <label
                          htmlFor="record-subjects"
                          className="font-kr text-xs font-bold text-ink block"
                        >
                          교과 세부능력 및 특기사항
                        </label>
                        <p className="font-kr text-[11px] text-ink-subtle">
                          수업 탐구 · 발표 · 실험 세특 발췌
                        </p>
                      </div>
                      <div className="md:col-span-9 p-3">
                        <textarea
                          id="record-subjects"
                          rows={3}
                          value={recordSubjects}
                          onChange={(e) => setRecordSubjects(e.target.value)}
                          placeholder="예: [수학/정보 세특] 교내 급식 대기열 데이터를 2주간 수집해 대기행렬 시뮬레이션 모델을 구현하고 오차 원인을 비교 검증함."
                          className="pg-input w-full p-2.5 font-kr text-base sm:text-sm leading-relaxed resize-y scrollbar-thin"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12">
                      <div className="md:col-span-3 bg-canvas px-3.5 py-3 border-b md:border-b-0 md:border-r border-border space-y-0.5">
                        <label
                          htmlFor="record-activities"
                          className="font-kr text-xs font-bold text-ink block"
                        >
                          창의적 체험활동
                        </label>
                        <p className="font-kr text-[11px] text-ink-subtle">
                          자율 · 동아리 · 진로 · 봉사 활동
                        </p>
                      </div>
                      <div className="md:col-span-9 p-3">
                        <textarea
                          id="record-activities"
                          rows={3}
                          value={recordActivities}
                          onChange={(e) => setRecordActivities(e.target.value)}
                          placeholder="예: [동아리/자율] 과학탐구반 기장으로 신입 부원 실험 안전 매뉴얼을 개편하고, 지역 환경 측정 프로젝트를 4개월간 주도함."
                          className="pg-input w-full p-2.5 font-kr text-base sm:text-sm leading-relaxed resize-y scrollbar-thin"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12">
                      <div className="md:col-span-3 bg-canvas px-3.5 py-3 border-b md:border-b-0 md:border-r border-border space-y-0.5">
                        <label
                          htmlFor="record-behavior-reading"
                          className="font-kr text-xs font-bold text-ink block"
                        >
                          행동특성·종합의견 및 독서
                        </label>
                        <p className="font-kr text-[11px] text-ink-subtle">
                          교사 종합평가 · 주요 탐구 도서
                        </p>
                      </div>
                      <div className="md:col-span-9 p-3">
                        <textarea
                          id="record-behavior-reading"
                          rows={2}
                          value={recordBehaviorReading}
                          onChange={(e) =>
                            setRecordBehaviorReading(e.target.value)
                          }
                          placeholder="예: [행특/독서] 모둠 활동에서 이견을 근거 중심으로 중재하는 편이며, 『이기적 유전자』 등을 읽고 후속 비평 에세이를 작성함."
                          className="pg-input w-full p-2.5 font-kr text-base sm:text-sm leading-relaxed resize-y scrollbar-thin"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {recordQuality?.isGibberish && (
                  <div className="border-t border-danger-border bg-danger-soft px-4 py-2.5 flex items-start gap-2 text-xs font-kr text-danger-ink">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      생활기록부 입력란에 비정상 문자열이 감지되었습니다(
                      {recordQuality.reason}).
                    </span>
                  </div>
                )}
              </div>

              {/* 다. 자기소개서 · 지원동기 */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="font-kr text-xs sm:text-sm font-bold text-ink">
                      다. 자기소개서 · 지원동기 요약
                    </p>
                    <p className="font-kr text-[11px] text-ink-subtle">
                      PDF 파일을 업로드하거나 핵심 지원동기·탐구 서사를 직접
                      입력하세요.
                    </p>
                  </div>
                  <span className="font-mono-num text-[11px] text-ink-subtle">
                    {resume.length}자
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  className={`rounded-lg border border-dashed border-border-strong bg-canvas p-4 flex flex-col sm:flex-row items-center gap-3.5 transition-colors ${
                    dragOver ? "border-accent bg-accent-soft" : ""
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg bg-surface-muted border border-border flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4 text-ink-muted" />
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <p className="font-kr text-xs sm:text-sm font-semibold text-ink">
                      PDF 자기소개서 · 학생부 파일 업로드
                    </p>
                    <p className="font-kr text-[11px] text-ink-subtle mt-0.5">
                      PDF 파일을 끌어다 놓거나 파일 선택 버튼을 클릭하세요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="pg-btn px-3.5 py-2 text-xs shrink-0"
                  >
                    파일 선택
                  </button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = "";
                    }}
                  />
                </div>

                {fileName && (
                  <div className="flex items-center gap-2 font-kr text-xs text-ink bg-surface border border-border rounded-lg px-3.5 py-2">
                    <FileText className="w-4 h-4 text-accent-ink" />
                    <span className="truncate max-w-xs font-medium">
                      {fileName}
                    </span>
                    {parsing ? (
                      <Loader2 className="w-4 h-4 animate-spin text-accent-ink ml-auto" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setFileName(null);
                          setResume("");
                        }}
                        className="ml-auto text-ink-subtle hover:text-ink"
                        aria-label="파일 삭제"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}

                <div className="relative">
                  <textarea
                    value={resume}
                    onChange={(e) => {
                      setResume(e.target.value);
                      if (fileName) setFileName(null);
                    }}
                    placeholder="지원 동기, 가장 몰입했던 탐구 경험과 실패·극복 과정을 작성하세요. (생활기록부를 이미 20자 이상 작성한 경우 비워두어도 시작할 수 있습니다)"
                    rows={6}
                    className="pg-input w-full p-3.5 sm:p-4 font-kr text-base sm:text-sm leading-relaxed resize-y scrollbar-thin"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {resumeSpellPreview && resumeSpellPreview.fixes.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setResume(resumeSpellPreview.corrected)}
                      className="pg-btn px-3 py-1.5 text-xs border-success-border bg-success-soft text-success-ink"
                    >
                      맞춤법 · 띄어쓰기 다듬기 (
                      {resumeSpellPreview.fixes.length}
                      건)
                    </button>
                  ) : (
                    <span className="font-kr text-xs text-ink-subtle">
                      성취도 표·생활기록부·자기소개서를 함께 적을수록 실제
                      입학사정관 면접과 유사한 교차 검증 질문이 출제됩니다.
                    </span>
                  )}
                </div>

                {resumeQuality?.isGibberish && (
                  <div className="rounded-lg border border-danger-border bg-danger-soft px-4 py-3 flex items-start gap-2.5 text-xs font-kr text-danger-ink">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        의미를 파악하기 어려운 반복 문자열이 감지되었습니다
                      </p>
                      <p className="mt-0.5 opacity-90">
                        {resumeQuality.reason} 정상적인 문장으로 작성해 주셔야
                        정확한 면접 질문과 평가를 받을 수 있습니다.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Step 3: Interviewer Style, Input Mode & Session Format */}
        <section className="space-y-4">
          <StepHeader
            n="03"
            title="면접관 성향 · 답변 방식 및 진행 형식"
            description="실전 환경에 맞추어 면접관 성향과 질문 진행 방식을 선택하세요."
          />

          <div className="pg-card p-4 sm:p-5 space-y-5">
            <div className="space-y-2">
              <p className="font-kr text-xs font-semibold text-ink-secondary">
                면접관 스타일
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                        onChangeInterviewer(iv.id);
                      }}
                      className={`p-3 rounded-lg border text-left transition-colors min-h-[54px] ${
                        active
                          ? "border-accent bg-accent-soft"
                          : requiresPremium
                            ? "border-border bg-surface-muted/70 hover:bg-surface-hover"
                            : "border-border bg-surface hover:bg-surface-hover"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-kr text-xs font-bold text-ink">
                          {iv.roleTitle}
                        </p>
                        {requiresPremium && (
                          <span className="inline-flex items-center gap-1 rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            프리미엄 200원
                          </span>
                        )}
                      </div>
                      <p className="font-kr text-[11px] text-ink-subtle mt-0.5">
                        {iv.styleTag}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-kr text-xs font-semibold text-ink-secondary">
                  면접 질문 어조 (Interview Tone)
                </p>
                <span className="font-kr text-[11px] text-ink-subtle">
                  AI 면접 프롬프트 어조에 즉시 반영됩니다
                </span>
              </div>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="group"
                aria-label="면접 질문 어조 선택"
              >
                <button
                  type="button"
                  aria-pressed={interviewTone === "formal"}
                  onClick={() => handleSelectTone("formal")}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    interviewTone === "formal"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <Scale
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      interviewTone === "formal"
                        ? "text-accent-ink"
                        : "text-ink-subtle"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-kr text-sm font-semibold text-ink">
                        격식 있는 어조 (Formal)
                      </p>
                    </div>
                    <p className="font-kr text-xs text-ink-muted mt-0.5">
                      실제 입학 평가장처럼 정중한 합쇼체(~습니까?)로 구조화해
                      질문합니다.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={interviewTone === "conversational"}
                  onClick={() => handleSelectTone("conversational")}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    interviewTone === "conversational"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <MessageCircle
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      interviewTone === "conversational"
                        ? "text-accent-ink"
                        : "text-ink-subtle"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-kr text-sm font-semibold text-ink">
                        대화형 어조 (Conversational)
                      </p>
                    </div>
                    <p className="font-kr text-xs text-ink-muted mt-0.5">
                      교수·선배 멘토와 마주 앉아 대화하듯 부드러운 해요체로 답변
                      흐름을 이어 묻습니다.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-2">
              <p className="font-kr text-xs font-semibold text-ink-secondary">
                답변 입력 방식
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setUseMic(true)}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    useMic
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <Mic
                    className={`w-4 h-4 mt-0.5 shrink-0 ${useMic ? "text-accent-ink" : "text-ink-subtle"}`}
                  />
                  <div className="min-w-0">
                    <p className="font-kr text-sm font-semibold text-ink">
                      마이크 음성 답변
                    </p>
                    <p className="font-kr text-xs text-ink-muted mt-0.5">
                      음성 인식으로 실시간 전사되며 키보드 보조 입력도
                      가능합니다.
                    </p>
                    {!micOk && (
                      <p className="text-[11px] text-danger-ink mt-1 font-kr">
                        현재 브라우저에서 마이크 음성 인식이 지원되지 않습니다.
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setUseMic(false)}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                    !useMic
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <MicOff
                    className={`w-4 h-4 mt-0.5 shrink-0 ${!useMic ? "text-accent-ink" : "text-ink-subtle"}`}
                  />
                  <div className="min-w-0">
                    <p className="font-kr text-sm font-semibold text-ink">
                      키보드 직접 입력
                    </p>
                    <p className="font-kr text-xs text-ink-muted mt-0.5">
                      조용한 환경에서 타자로 차분히 답변 구조를 정리하며
                      연습합니다.
                    </p>
                  </div>
                </button>
              </div>
              {!ttsOk && (
                <p className="text-xs text-warning-ink flex items-center gap-1.5 pt-1 font-kr">
                  <AlertTriangle className="w-3.5 h-3.5" />이 브라우저는 음성
                  출력을 지원하지 않아 질문이 화면 텍스트로만 표시됩니다.
                </p>
              )}
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <p className="font-kr text-xs font-semibold text-ink-secondary">
                진행 방식
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setGuestModeNotice(false);
                    setModeKind("count");
                  }}
                  className={`p-3.5 rounded-lg border text-left transition-colors ${
                    modeKind === "count"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <ListChecks
                      className={`w-4 h-4 ${modeKind === "count" ? "text-accent-ink" : "text-ink-subtle"}`}
                    />
                    {modeKind === "count" && (
                      <CheckCircle2 className="w-4 h-4 text-accent-ink" />
                    )}
                  </div>
                  <p className="font-kr text-sm font-bold text-ink mt-2">
                    문항 수 지정
                  </p>
                  <p className="font-kr text-xs text-ink-subtle mt-0.5">
                    정해진 질문 수만큼 진행
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGuestModeNotice(false);
                    setModeKind("timed");
                  }}
                  className={`p-3.5 rounded-lg border text-left transition-colors ${
                    modeKind === "timed"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Clock
                      className={`w-4 h-4 ${modeKind === "timed" ? "text-accent-ink" : "text-ink-subtle"}`}
                    />
                    {modeKind === "timed" && (
                      <CheckCircle2 className="w-4 h-4 text-accent-ink" />
                    )}
                  </div>
                  <p className="font-kr text-sm font-bold text-ink mt-2">
                    시간 제한 면접
                  </p>
                  <p className="font-kr text-xs text-ink-subtle mt-0.5">
                    {!hasPremium
                      ? "최대 5분 진행 · 시간 선택은 200원 프리미엄"
                      : "설정한 분 동안 연속 진행"}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!canUseUnlimited) {
                      setGuestModeNotice(true);
                      onOpenPaymentModal?.("seven_day_pass");
                      return;
                    }
                    setGuestModeNotice(false);
                    setModeKind("unlimited");
                  }}
                  className={`p-3.5 rounded-lg border text-left transition-colors ${
                    !canUseUnlimited
                      ? "border-border bg-surface-muted opacity-80 hover:border-accent-border"
                      : modeKind === "unlimited"
                        ? "border-accent bg-accent-soft"
                        : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <InfinityIcon
                      className={`w-4 h-4 ${
                        !canUseUnlimited
                          ? "text-ink-placeholder"
                          : modeKind === "unlimited"
                            ? "text-accent-ink"
                            : "text-ink-subtle"
                      }`}
                    />
                    {!canUseUnlimited ? (
                      <span className="inline-flex items-center gap-1 rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 text-[10px] font-kr font-semibold text-accent-ink">
                        <Lock className="w-2.5 h-2.5" />
                        7일 패스 전용
                      </span>
                    ) : (
                      modeKind === "unlimited" && (
                        <CheckCircle2 className="w-4 h-4 text-accent-ink" />
                      )
                    )}
                  </div>
                  <p className="font-kr text-sm font-bold text-ink mt-2">
                    자유 심층(무제한)
                  </p>
                  <p className="font-kr text-xs text-ink-subtle mt-0.5">
                    {!canUseUnlimited
                      ? "7일 사용권(2,500원) 이용 중 해금"
                      : "종료 전까지 연속 질문"}
                  </p>
                </button>
              </div>

              {modeKind === "count" && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-kr text-xs text-ink-muted mr-1">
                    질문 개수:
                  </span>
                  {COUNT_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setQuestionCount(c)}
                      className={`px-3.5 py-2 sm:py-1.5 text-xs font-mono-num rounded-md border transition-colors min-h-[38px] sm:min-h-0 ${
                        questionCount === c
                          ? "border-accent bg-accent text-primary-foreground font-semibold"
                          : "border-border-strong bg-surface text-ink-secondary hover:border-border-hover"
                      }`}
                    >
                      {c}문항
                    </button>
                  ))}
                </div>
              )}

              {modeKind === "timed" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-kr text-xs text-ink-muted mr-1">
                      전체 면접 시간:
                    </span>
                    {!hasPremium && (
                      <span className="inline-flex items-center gap-1 rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 text-[10px] font-kr font-semibold text-accent-ink">
                        <Lock className="w-2.5 h-2.5" />
                        프리미엄 200원
                      </span>
                    )}
                    {MINUTE_OPTIONS.map((m) => {
                      const isLockedOption = !hasPremium;
                      const isActiveOption = hasPremium
                        ? durationMinutes === m
                        : m === FREE_TIMED_MAX_MINUTES;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            if (isLockedOption) {
                              onOpenPaymentModal?.("premium");
                              return;
                            }
                            setDurationMinutes(m);
                          }}
                          className={`inline-flex items-center justify-center gap-1 px-3.5 py-2 sm:py-1.5 text-xs font-mono-num rounded-md border transition-colors min-h-[38px] sm:min-h-0 ${
                            isActiveOption
                              ? "border-accent bg-accent text-primary-foreground font-semibold"
                              : isLockedOption
                                ? "border-border bg-surface-muted text-ink-subtle opacity-75 hover:border-accent-border"
                                : "border-border-strong bg-surface text-ink-secondary hover:border-border-hover"
                          }`}
                        >
                          {isLockedOption && m !== FREE_TIMED_MAX_MINUTES && (
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                          )}
                          {m}분
                        </button>
                      );
                    })}
                    <div className="inline-flex items-center gap-1.5 ml-1">
                      <span className="font-kr text-xs text-ink-subtle">
                        직접 입력
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!hasPremium) {
                            onOpenPaymentModal?.("premium");
                            return;
                          }
                          setDurationMinutes((m) => Math.max(1, m - 1));
                        }}
                        className={`pg-btn px-2 py-1 text-xs font-mono-num min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 ${
                          !hasPremium ? "opacity-65" : ""
                        }`}
                        aria-label="1분 줄이기"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={hasPremium ? 60 : FREE_TIMED_MAX_MINUTES}
                        readOnly={!hasPremium}
                        value={
                          hasPremium ? durationMinutes : FREE_TIMED_MAX_MINUTES
                        }
                        onClick={() => {
                          if (!hasPremium) {
                            onOpenPaymentModal?.("premium");
                          }
                        }}
                        onChange={(e) => {
                          if (!hasPremium) {
                            onOpenPaymentModal?.("premium");
                            return;
                          }
                          const raw = Number.parseInt(e.target.value, 10);
                          if (!Number.isNaN(raw)) {
                            setDurationMinutes(Math.max(1, Math.min(60, raw)));
                          }
                        }}
                        aria-label="면접 진행 시간(분)"
                        className={`pg-input w-16 px-2 py-1 text-center font-mono-num text-base sm:text-xs min-h-[40px] sm:min-h-0 ${
                          !hasPremium
                            ? "cursor-pointer bg-surface-muted text-ink-muted"
                            : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!hasPremium) {
                            onOpenPaymentModal?.("premium");
                            return;
                          }
                          setDurationMinutes((m) => Math.min(60, m + 1));
                        }}
                        className={`pg-btn px-2 py-1 text-xs font-mono-num min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 ${
                          !hasPremium ? "opacity-65" : ""
                        }`}
                        aria-label="1분 늘리기"
                      >
                        +
                      </button>
                      <span className="font-kr text-xs font-medium text-ink">
                        분
                      </span>
                    </div>
                  </div>
                  {!hasPremium && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-border bg-accent-soft px-3 py-2">
                      <p className="font-kr text-xs text-accent-ink flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        200원 프리미엄 없이 이용 시 면접 시간은 최대 5분(5분
                        고정)으로 진행되며, 시간 직접 선택(1~60분)은
                        프리미엄에서 해금됩니다.
                      </p>
                      {onOpenPaymentModal && (
                        <button
                          type="button"
                          onClick={() => onOpenPaymentModal("premium")}
                          className="pg-btn px-2.5 py-1 text-xs font-kr text-accent-ink border-accent-border bg-surface shrink-0"
                        >
                          프리미엄 보기
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <p className="font-kr text-xs text-ink-subtle">
                답변을 말하거나 입력하는 동안에는 문항별 제한 시간이 없으며,
                5초간 말을 멈추거나 입력이 없으면 다음 단계로 자동 전환됩니다.
              </p>

              {modeKind === "unlimited" && canUseUnlimited && (
                <p className="font-kr text-xs text-success">
                  자유 심층 모드(7일 패스): 상단의 [면접 종료 · 리포트]를 누르기
                  전까지 후속 심층 질문이 계속 이어집니다.
                </p>
              )}

              {guestModeNotice && !canUseUnlimited && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-border bg-accent-soft px-3 py-2">
                  <p className="font-kr text-xs text-accent-ink flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    자유 심층(무제한) 모드는 7일 사용권(2,500원) 이용 중일 때만
                    선택할 수 있습니다.
                  </p>
                  {onOpenPaymentModal && (
                    <button
                      type="button"
                      onClick={() => onOpenPaymentModal("seven_day_pass")}
                      className="pg-btn px-2.5 py-1 text-xs font-kr text-accent-ink border-accent-border bg-surface shrink-0"
                    >
                      7일 사용권 보기
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Step 4: Google Verification & Consents */}
        <section className="space-y-4">
          <StepHeader
            n="04"
            title="계정 연동 및 약관 동의"
            description="안전한 면접 진행과 개인정보 보호 안내 확인을 완료해 주세요."
          />

          <div className="pg-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full border border-border-strong bg-surface-muted text-ink font-display text-xs font-bold flex items-center justify-center">
                  G
                </span>
                <span className="font-kr text-sm font-bold text-ink">
                  Google 계정 로그인 · 이용권 확인
                </span>
                <span className="text-xs font-kr text-danger-ink font-medium">
                  필수
                </span>
              </div>
              <span
                className={`text-xs font-kr font-semibold ${
                  isGoogleSignedIn ? "text-success" : "text-ink-subtle"
                }`}
              >
                {isGoogleSignedIn ? "인증 완료" : "로그인 필요"}
              </span>
            </div>

            {isGoogleSignedIn ? (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-success-border bg-success-soft flex-wrap">
                <div className="min-w-0">
                  <p className="font-kr text-xs font-semibold text-success-ink">
                    인증된 Google 계정
                  </p>
                  <p className="font-mono-num text-xs text-ink truncate mt-0.5">
                    {firebaseEmail || userEmail || "Google 사용자"}
                  </p>
                </div>
                <span className="font-mono-num text-xs font-bold text-accent-ink">
                  {activePass
                    ? `7일 사용권 · 오늘 ${passRemainingToday}/${passDailyLimit}회`
                    : `잔여 횟수: ${credits ?? 0}회`}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="font-kr text-xs text-ink-muted leading-relaxed">
                  Google 계정으로 로그인하면 최초 가입 무료 1회 이용권이 자동
                  지급되며, 서버를 통해 안전하게 AI 심층 질문을 생성합니다.
                </p>
                <button
                  type="button"
                  disabled={googleConnecting}
                  onClick={() => void handleRealGoogleSignIn()}
                  className="pg-btn-primary px-4 py-2.5 text-xs font-kr"
                >
                  {googleConnecting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Google 로그인 연결 중…
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Google 계정으로 로그인 (무료 1회 제공)
                    </>
                  )}
                </button>
                {linkError && (
                  <p className="font-kr text-xs text-danger-ink">{linkError}</p>
                )}
              </div>
            )}

            <div className="border-t border-border pt-4 space-y-2.5 font-kr text-xs text-ink-muted">
              <ul className="list-disc pl-5 space-y-1 text-ink-subtle">
                <li>
                  수집 항목: 연동 Google 이메일, 지원 학교명, 면접 질의응답 내용
                </li>
                <li>
                  보관 정책: 입력하신 자기소개서 원문은 질문 생성 직후 즉시
                  파기됩니다.
                </li>
              </ul>

              <div className="pt-2 space-y-2.5 sm:space-y-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedPrivacy && agreedTerms && agreedMarketing}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAgreedPrivacy(next);
                      setAgreedTerms(next);
                      setAgreedMarketing(next);
                    }}
                    className="w-5 h-5 sm:w-4 sm:h-4 accent-accent rounded shrink-0"
                  />
                  전체 약관 및 알림 수신에 동의합니다
                </label>

                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedPrivacy}
                    onChange={(e) => setAgreedPrivacy(e.target.checked)}
                    className="w-5 h-5 sm:w-4 sm:h-4 accent-accent rounded shrink-0"
                  />
                  <span>
                    <strong className="text-danger-ink">[필수]</strong> 개인정보
                    처리 방침에 동의합니다.
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="w-5 h-5 sm:w-4 sm:h-4 accent-accent rounded shrink-0"
                  />
                  <span>
                    <strong className="text-danger-ink">[필수]</strong> passgate
                    서비스 이용약관에 동의합니다.
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-ink-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedMarketing}
                    onChange={(e) => setAgreedMarketing(e.target.checked)}
                    className="w-5 h-5 sm:w-4 sm:h-4 accent-accent rounded shrink-0"
                  />
                  <span>
                    <strong className="text-accent-ink">[선택]</strong> 입시
                    면접 전략 리포트 및 업데이트 안내 수신에 동의합니다.
                  </span>
                </label>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-danger-border bg-danger-soft text-danger-ink px-4 py-3 text-sm flex items-center gap-2 font-kr">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-4 pb-12 pt-2">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!canStart}
            className="pg-btn-primary w-full sm:w-auto px-7 py-3 text-sm min-h-[48px]"
          >
            {starting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                준비 중…
              </>
            ) : passExhaustedToday ? (
              <>
                오늘 7일 사용권 이용 한도({passDailyLimit}회) 도달 · 이용권 확인
                <ArrowRight className="w-4 h-4" />
              </>
            ) : needsCharge ? (
              <>
                이용권 충전 안내 (3회 825원 / 7일 2,500원)
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                면접 시작하기
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
          <p className="font-kr text-xs text-ink-subtle">
            {canStart
              ? passExhaustedToday
                ? `7일 사용권은 하루 최대 ${passDailyLimit}회까지 이용할 수 있습니다. 내일 다시 이용해 주세요.`
                : needsCharge
                  ? "잔여 이용권과 유효한 7일 사용권이 없습니다. 클릭하면 이용권 충전 안내가 열립니다."
                  : activePass
                    ? `7일 사용권으로 횟수 차감 없이 진행됩니다. (오늘 ${passRemainingToday}/${passDailyLimit}회 가능)`
                    : "모든 준비가 완료되었습니다. 입실 카운트다운 후 첫 질문이 시작됩니다."
              : `미완료 항목: ${missingSteps.join(" · ")}`}
          </p>
        </div>
      </main>
    </div>
  );
}

function StepHeader({
  n,
  title,
  description,
}: {
  n: string;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2.5">
        <span className="font-mono-num text-xs font-semibold text-accent-ink">
          {n}
        </span>
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
      </div>
      <p className="font-kr text-xs text-ink-subtle">{description}</p>
    </div>
  );
}
