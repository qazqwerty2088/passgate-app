import { useEffect, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  RotateCcw,
  Home,
  History,
  LineChart as LineChartIcon,
  Lock,
  Volume2,
  VolumeX,
  CheckCircle2,
  TrendingUp,
  Target,
  PenLine,
  MapPin,
  FileDown,
  Loader2,
} from "lucide-react";
import type { PaymentPlanType } from "@/config/paymentConfig";
import type {
  FeedbackSummary,
  FeedbackItem,
  InterviewRunStats,
  SchoolBriefing,
} from "@/lib/passgate/types";
import { isSfxMuted, playClearFanfare, setSfxMuted } from "@/lib/passgate/sfx";
import { analyzeText, scoreAnswer } from "@/lib/passgate/analyzer";
import { analyzeTextQuality } from "@/lib/passgate/textQuality";
import { autoCorrectKoreanInput } from "@/lib/passgate/koreanSpell";
import { exportInterviewSummaryPdf } from "@/lib/passgate/exportPdf";
import {
  detectLocalSchoolClaimIssue,
  isAccurateSchoolExplanation,
} from "@/lib/passgate/schoolKnowledge";
import { SettingsHeaderButton } from "@/components/passgate/SettingsModal";
import CreditStatusBadge from "@/components/passgate/CreditStatusBadge";
import PassgateLogo from "@/components/passgate/PassgateLogo";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";
import ShadowPracticeBox from "@/components/passgate/ShadowPracticeBox";
import type { RecordRunResponse } from "@/lib/passgate/socialClient";

type Props = {
  feedback: FeedbackSummary;
  source: "ai" | "local";
  isGuest: boolean;
  credits?: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number | null;
  dailyPassLimit?: number | null;
  dailyPassRemaining?: number | null;
  creditsLoading?: boolean;
  onOpenPaymentModal?: ((plan?: PaymentPlanType) => void) | undefined;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  runStats?: InterviewRunStats | null;
  runReward?: RecordRunResponse | null;
  onRestart: () => void;
  onHome: () => void;
  onViewHistory?: () => void;
  onViewGrowth?: () => void;
};

function getAssessmentBand(score: number): {
  label: string;
  headline: string;
  accentText: string;
} {
  if (score >= 85) {
    return {
      label: "최우수 평가",
      headline: "논리 구조와 지원 학교 이해도가 모두 탄탄한 합격권 답변입니다",
      accentText: "text-success",
    };
  }
  if (score >= 70) {
    return {
      label: "우수 평가",
      headline:
        "핵심 근거가 잘 드러납니다. 세부 수치와 결론을 조금 더 다듬어 보세요",
      accentText: "text-accent-ink",
    };
  }
  if (score >= 50) {
    return {
      label: "보완 권장",
      headline: "방향은 적절하나 구체적 행동 근거와 성찰 보강이 필요합니다",
      accentText: "text-warning-ink",
    };
  }
  return {
    label: "심화 연습 필요",
    headline: "두괄식 결론과 본인 경험 중심의 재구성 연습을 권장합니다",
    accentText: "text-danger-ink",
  };
}

const HIGH_SCORE_CONFETTI_THRESHOLD = 80;
const CONFETTI_COLORS = [
  "#1d4ed8",
  "#3b82f6",
  "#059669",
  "#10b981",
  "#d97706",
  "#f59e0b",
  "#e11d48",
] as const;

const CONFETTI_PIECES = Array.from({ length: 36 }, (_, idx) => {
  const leftPct = ((idx * 17 + 7) % 94) + 3;
  const delayMs = (idx % 9) * 95;
  const durationMs = 2200 + (idx % 6) * 220;
  const driftPx = ((idx % 7) - 3) * 28;
  const spinDeg = (idx % 2 === 0 ? 1 : -1) * (360 + (idx % 5) * 120);
  const widthPx = idx % 3 === 0 ? 10 : 7;
  const heightPx = idx % 4 === 0 ? 7 : 12;
  const isRound = idx % 5 === 0;
  const color = CONFETTI_COLORS[idx % CONFETTI_COLORS.length]!;
  return {
    id: idx,
    leftPct,
    delayMs,
    durationMs,
    driftPx,
    spinDeg,
    widthPx,
    heightPx,
    isRound,
    color,
  };
});

function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function FeedbackScreen({
  feedback,
  source,
  credits = null,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassCount = null,
  dailyPassLimit = null,
  dailyPassRemaining = null,
  creditsLoading = false,
  onOpenPaymentModal,
  targetSchool = "",
  schoolBriefing = null,
  runStats,
  onRestart,
  onHome,
  onViewHistory,
  onViewGrowth,
}: Props) {
  const {
    overall,
    praiseLine,
    urgentFixLine,
    strengths,
    improvements,
    advice,
    items,
  } = feedback;
  const [muted, setMuted] = useState(() => isSfxMuted());
  const isHighScore = overall >= HIGH_SCORE_CONFETTI_THRESHOLD;
  const [showConfetti, setShowConfetti] = useState(
    () => isHighScore && !prefersReducedMotion(),
  );
  const band = getAssessmentBand(overall);

  const resolvedPraise =
    praiseLine ||
    strengths[0] ||
    "질문의 의도를 파악하고 끝까지 답변을 완성한 태도가 돋보입니다.";
  const resolvedUrgentFix =
    urgentFixLine ||
    improvements[0] ||
    "첫 문장에서 결론을 먼저 제시한 뒤 구체적인 실행 근거를 한 가지 보태 보세요.";

  useEffect(() => {
    playClearFanfare();
  }, []);

  useEffect(() => {
    if (!isHighScore || prefersReducedMotion()) {
      setShowConfetti(false);
      return;
    }
    setShowConfetti(true);
    const timer = window.setTimeout(() => {
      setShowConfetti(false);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [isHighScore]);

  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSfxMuted(next);
      return next;
    });
  };

  const handleDownloadSummary = async () => {
    if (generatingPdf) return;
    setGeneratingPdf(true);
    setPdfNotice(null);
    try {
      const result = await exportInterviewSummaryPdf({
        feedback,
        source,
        targetSchool,
        schoolBriefing,
        runStats: runStats ?? null,
      });
      setPdfNotice({
        kind: "success",
        text: `${result.filename} 파일이 저장되었습니다.`,
      });
    } catch {
      setPdfNotice({
        kind: "error",
        text: "PDF 리포트 생성 중 오류가 발생했습니다. 다시 시도해 주세요.",
      });
    } finally {
      setGeneratingPdf(false);
    }
  };

  const answeredCount = items.filter((i) => !i.skipped).length;
  const bestScore = items.reduce((max, i) => Math.max(max, i.scores.total), 0);
  const elapsedSec = runStats?.elapsedSec ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {showConfetti && (
        <div
          data-testid="feedback-confetti"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          {CONFETTI_PIECES.map((piece) => (
            <span
              key={piece.id}
              className="pg-confetti-piece"
              style={
                {
                  left: `${piece.leftPct}%`,
                  width: `${piece.widthPx}px`,
                  height: `${piece.heightPx}px`,
                  backgroundColor: piece.color,
                  borderRadius: piece.isRound ? "9999px" : "2px",
                  "--pg-confetti-delay": `${piece.delayMs}ms`,
                  "--pg-confetti-duration": `${piece.durationMs}ms`,
                  "--pg-confetti-drift": `${piece.driftPx}px`,
                  "--pg-confetti-spin": `${piece.spinDeg}deg`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <PassgateLogo size={24} />
            <span className="hidden sm:inline text-border-strong">|</span>
            <span className="hidden sm:inline font-kr text-sm font-semibold text-ink-secondary truncate">
              면접 평가 리포트
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
            <div className="hidden md:flex items-center gap-2">
              <ThemeToggleButton compact />
              <SettingsHeaderButton compact />
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className="pg-btn p-2 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0"
              title={muted ? "음성 켜기" : "음성 끄기"}
              aria-label={muted ? "음성 켜기" : "음성 끄기"}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-ink-subtle" />
              ) : (
                <Volume2 className="w-4 h-4 text-accent-ink" />
              )}
            </button>
            <button
              type="button"
              onClick={onHome}
              className="pg-btn px-2.5 sm:px-3.5 py-1.5 text-xs min-h-[38px] sm:min-h-0"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">대시보드</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Executive Assessment Card */}
        <section className="pg-card p-4 sm:p-8 space-y-6 animate-pg-fade-up">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-border">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-kr text-ink-subtle flex-wrap">
                <span className={`font-semibold ${band.accentText}`}>
                  {band.label}
                </span>
                {targetSchool.trim() && (
                  <>
                    <span>·</span>
                    <span className="font-medium text-ink">
                      {targetSchool.trim()}
                    </span>
                  </>
                )}
                {schoolBriefing?.location && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-accent-ink" />
                      {schoolBriefing.location}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-ink leading-snug">
                {band.headline}
              </h1>
            </div>

            <div className="shrink-0 flex items-baseline gap-1.5 md:text-right">
              <span className="font-mono-num text-4xl sm:text-5xl font-bold text-ink">
                {overall}
              </span>
              <span className="font-mono-num text-sm text-ink-subtle">
                / 100점
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="pg-card-subtle p-4 space-y-1">
              <p className="font-kr text-xs text-ink-subtle">답변 완료 문항</p>
              <p className="font-mono-num text-lg font-bold text-ink">
                {answeredCount} / {items.length}문항
              </p>
            </div>
            <div className="pg-card-subtle p-4 space-y-1">
              <p className="font-kr text-xs text-ink-subtle">문항 최고 점수</p>
              <p className="font-mono-num text-lg font-bold text-ink">
                {bestScore}점
              </p>
            </div>
            <div className="pg-card-subtle p-4 space-y-1">
              <p className="font-kr text-xs text-ink-subtle">총 연습 시간</p>
              <p className="font-mono-num text-lg font-bold text-ink">
                {Math.floor(elapsedSec / 60)}분 {elapsedSec % 60}초
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-success-border bg-success-soft p-4 space-y-1">
              <p className="font-kr text-xs font-semibold text-success-ink">
                핵심 강점 요약
              </p>
              <p className="font-kr text-sm text-ink leading-relaxed">
                {resolvedPraise}
              </p>
            </div>
            <div className="rounded-lg border border-danger-border bg-danger-soft p-4 space-y-1">
              <p className="font-kr text-xs font-semibold text-danger-ink">
                최우선 보완 포인트
              </p>
              <p className="font-kr text-sm text-ink leading-relaxed">
                {resolvedUrgentFix}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4 sm:p-5 space-y-2">
            <p className="font-kr text-xs font-semibold text-ink-muted">
              면접관 종합 총평
            </p>
            <p className="font-kr text-sm text-ink leading-relaxed">{advice}</p>
            <ShadowPracticeBox
              targetText={advice}
              label="핵심 조언 숙달 연습"
              defaultOpen
            />
          </div>

          {source === "local" && (
            <p className="text-xs text-warning-ink flex items-center gap-1.5 font-kr">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              표준 로컬 평가 결과입니다. Google 계정으로 로그인하고 이용권을
              사용하면 서버 AI 심층 분석 리포트를 받을 수 있습니다.
            </p>
          )}

          <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-kr text-xs font-semibold text-ink">
                면접 결과 PDF 리포트
              </p>
              <p className="font-kr text-xs text-ink-subtle">
                {pdfNotice ? (
                  <span
                    className={
                      pdfNotice.kind === "error"
                        ? "text-danger-ink"
                        : "text-success"
                    }
                  >
                    {pdfNotice.text}
                  </span>
                ) : (
                  "종합 점수와 문항별 상세 피드백·모범 답안을 PDF로 내려받으세요."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadSummary()}
              disabled={generatingPdf}
              className="pg-btn-primary w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm min-h-[42px] sm:min-h-0 shrink-0"
            >
              {generatingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>PDF 생성 중…</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Download Summary (PDF)</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Strengths & Improvements 2-Column Summary */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="pg-card p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-border">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <h2 className="font-kr text-base font-bold text-ink">잘한 점</h2>
            </div>
            {strengths.length ? (
              <ul className="space-y-2.5 font-kr text-sm text-ink-secondary">
                {strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="font-mono-num text-xs font-semibold text-success mt-0.5">
                      +
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-kr text-sm text-ink-subtle">
                강점으로 추출된 항목이 없습니다. 답변 분량을 조금 더 늘려
                보세요.
              </p>
            )}
          </div>

          <div className="pg-card p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-border">
              <TrendingUp className="w-4 h-4 text-accent-ink" />
              <h2 className="font-kr text-base font-bold text-ink">
                보완할 점
              </h2>
            </div>
            {improvements.length ? (
              <ul className="space-y-2.5 font-kr text-sm text-ink-secondary">
                {improvements.map((s, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="font-mono-num text-xs font-semibold text-accent-ink mt-0.5">
                      •
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-kr text-sm text-ink-subtle">
                특별히 지적된 보완 사항이 없습니다.
              </p>
            )}
          </div>
        </section>

        {/* Per-question Breakdown */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              문항별 상세 진단 및 모범 답안
            </h2>
            <span className="font-mono-num text-xs text-ink-subtle">
              총 {items.length}문항
            </span>
          </div>

          <div className="space-y-5">
            {items.map((it, i) => (
              <ItemCard
                key={i}
                n={i + 1}
                item={it}
                targetSchool={targetSchool}
                schoolBriefing={schoolBriefing}
                hasPremium={hasPremium}
                onRequirePremium={() => onOpenPaymentModal?.("premium")}
              />
            ))}
          </div>
        </section>

        {/* Action Footer */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3 pb-12 pt-2">
          <button
            type="button"
            onClick={onRestart}
            className="pg-btn-primary w-full sm:w-auto px-6 py-3 text-sm min-h-[44px] sm:min-h-0"
          >
            <RotateCcw className="w-4 h-4" />
            동일 조건으로 다시 연습하기
          </button>
          {onViewGrowth && (
            <button
              type="button"
              onClick={onViewGrowth}
              className="pg-btn w-full sm:w-auto px-5 py-3 text-sm min-h-[44px] sm:min-h-0"
            >
              <LineChartIcon className="w-4 h-4 text-accent-ink" />내 성장
              그래프 보기
            </button>
          )}
          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="pg-btn w-full sm:w-auto px-5 py-3 text-sm min-h-[44px] sm:min-h-0"
            >
              <History className="w-4 h-4 text-ink-muted" />
              이전 면접 기록
            </button>
          )}
          <button
            type="button"
            onClick={onHome}
            className="pg-btn w-full sm:w-auto px-6 py-3 text-sm min-h-[44px] sm:min-h-0"
          >
            <Home className="w-4 h-4" />
            대시보드로 돌아가기
          </button>
        </div>
      </main>
    </div>
  );
}

function ItemCard({
  n,
  item,
  targetSchool = "",
  schoolBriefing = null,
  hasPremium = false,
  onRequirePremium,
}: {
  n: number;
  item: FeedbackItem;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  hasPremium?: boolean;
  onRequirePremium?: (() => void) | undefined;
}) {
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [retryDraft, setRetryDraft] = useState(item.answer || "");
  const [retryResult, setRetryResult] = useState<{
    total: number;
    delta: number;
    pillars: { label: string; ok: boolean }[];
    schoolIssueNote: string | null;
    tip: string;
  } | null>(null);

  const diffLabel: Record<string, string> = {
    warmup: "기본 질문",
    core: "핵심 질문",
    pressure: "압박 질문",
    followup: "꼬리 질문",
  };

  const scoreColor =
    item.scores.total >= 70
      ? "text-success"
      : item.scores.total >= 50
        ? "text-warning-ink"
        : "text-danger-ink";

  const evaluateRetry = () => {
    const clean = autoCorrectKoreanInput(retryDraft, true).corrected.trim();
    setRetryDraft(clean);
    if (!clean) return;

    const quality = analyzeTextQuality(clean);
    if (quality.isGibberish) {
      setRetryResult({
        total: 10,
        delta: 10 - item.scores.total,
        pillars: [
          { label: "두괄식 결론", ok: false },
          { label: "행동·수치 근거", ok: false },
          { label: "시행착오·배움", ok: false },
          { label: "지원학교 연계", ok: false },
        ],
        schoolIssueNote: null,
        tip: `무의미한 문자열이 감지되었습니다(${quality.reason || "반복 입력"}). 완성된 한국어 문장으로 다시 작성해 보세요.`,
      });
      return;
    }

    const analysis = analyzeText(clean);
    const scored = scoreAnswer(clean, item.question, analysis);
    const schoolIssue = targetSchool.trim()
      ? detectLocalSchoolClaimIssue(clean, targetSchool, schoolBriefing)
      : null;
    const schoolAccurate =
      !schoolIssue &&
      targetSchool.trim() &&
      isAccurateSchoolExplanation(clean, targetSchool, schoolBriefing);

    const hasConclusion =
      /결론|핵심|가장|이유는|목표는|생각합니다|라고 봅니다|입니다/.test(
        clean,
      ) && clean.length >= 12;
    const hasEvidence =
      /(\d+|%|명|번|주|개월|직접|실험|분석|비교|설계|측정|해결|기록)/.test(
        clean,
      );
    const hasReflection =
      /(실패|어려|문제|한계|고민|수정|바꾸|개선|배웠|깨달|성장|느꼈|보완)/.test(
        clean,
      );
    const schoolPrefix = targetSchool.trim().slice(0, 2);
    const hasSchoolFit =
      Boolean(schoolAccurate) ||
      (schoolPrefix.length >= 2 && clean.includes(schoolPrefix)) ||
      /(학교|전공|학과|교육과정|프로그램|인재상|동아리)/.test(clean);

    let total = scored.total;
    if (schoolIssue) total = Math.max(15, total - 20);
    else if (schoolAccurate) total = Math.min(100, total + 10);

    const missing = [
      !hasConclusion ? "두괄식 첫 문장 결론" : null,
      !hasEvidence ? "구체적 행동·수치 근거" : null,
      !hasReflection ? "시행착오와 배운 점" : null,
      !hasSchoolFit && targetSchool.trim()
        ? `${targetSchool} 연계 한 문장`
        : null,
    ].filter((x): x is string => Boolean(x));

    setRetryResult({
      total,
      delta: total - item.scores.total,
      pillars: [
        { label: "두괄식 결론", ok: hasConclusion },
        { label: "행동·수치 근거", ok: hasEvidence },
        { label: "시행착오·배움", ok: hasReflection },
        { label: "지원학교 연계", ok: hasSchoolFit },
      ],
      schoolIssueNote: schoolIssue ? schoolIssue.correctionNote : null,
      tip: schoolIssue
        ? schoolIssue.correctionNote
        : missing.length === 0
          ? "4가지 합격 답변 구조가 모두 충족되었습니다. 실전에서도 이 밀도를 유지하세요."
          : `보완 포인트: ${missing.join(", ")}을(를) 한 문장씩 추가하면 평가 점수가 더 올라갑니다.`,
    });
  };

  return (
    <article className="pg-card p-4 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-kr text-ink-subtle">
            <span className="font-mono-num font-semibold text-accent-ink">
              문항 {String(n).padStart(2, "0")}
            </span>
            <span>·</span>
            <span>{diffLabel[item.difficulty] ?? item.difficulty}</span>
            {item.skipped && (
              <>
                <span>·</span>
                <span className="text-danger-ink font-medium">건너뜀</span>
              </>
            )}
          </div>
          <h3 className="font-kr text-base sm:text-lg font-bold text-ink leading-snug">
            {item.question}
          </h3>
          {item.intent && (
            <p className="font-kr text-xs text-ink-muted flex items-start gap-1.5 pt-0.5">
              <Target className="w-3.5 h-3.5 text-accent-ink shrink-0 mt-0.5" />
              <span>
                <strong className="text-ink">출제 의도:</strong> {item.intent}
              </span>
            </p>
          )}
        </div>

        <div className="shrink-0 text-right">
          <p className={`font-mono-num text-2xl font-bold ${scoreColor}`}>
            {item.scores.total}
            <span className="text-xs text-ink-subtle font-normal ml-0.5">
              / 100점
            </span>
          </p>
        </div>
      </div>

      {!item.skipped && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <MetricBar label="내용 충실도" value={item.scores.content} />
          <MetricBar label="논리 · 구성력" value={item.scores.clarity} />
          <MetricBar label="표현 · 태도" value={item.scores.attitude} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-lg border border-success-border bg-success-soft p-3.5 space-y-1">
          <p className="font-kr text-xs font-semibold text-success-ink">
            강점 평가
          </p>
          <p className="font-kr text-xs sm:text-sm text-ink leading-relaxed">
            {item.praiseLine ||
              (item.skipped
                ? "다음 연습에서는 질문을 끝까지 듣고 핵심 키워드부터 답해 보세요."
                : "핵심 주제를 중심으로 답변을 성실하게 전개했습니다.")}
          </p>
        </div>
        <div className="rounded-lg border border-danger-border bg-danger-soft p-3.5 space-y-1">
          <p className="font-kr text-xs font-semibold text-danger-ink">
            감점 요인 및 개선점
          </p>
          <p className="font-kr text-xs sm:text-sm text-ink leading-relaxed">
            {item.urgentFixLine || item.comment}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-border bg-surface-muted p-4 space-y-1.5">
          <p className="font-kr text-xs font-semibold text-ink-muted">
            내 답변 원문
          </p>
          <p className="font-kr text-sm text-ink leading-relaxed">
            {item.answer ? (
              `“${item.answer}”`
            ) : (
              <span className="text-ink-placeholder">(답변 없음)</span>
            )}
          </p>
        </div>

        <div className="rounded-lg border border-accent-border bg-accent-soft p-4 space-y-1.5">
          <p className="font-kr text-xs font-semibold text-accent-ink">
            입학사정관 권장 모범 답안
          </p>
          <p className="font-kr text-sm text-ink leading-relaxed">
            {item.exampleAnswer
              ? `“${item.exampleAnswer}”`
              : "결론을 먼저 제시한 뒤 구체적 활동 근거와 지원 학교 연계를 덧붙여 보세요."}
          </p>
        </div>
      </div>

      {item.exampleAnswer && (
        <ShadowPracticeBox
          targetText={item.exampleAnswer}
          label="모범 답안 숙달 연습"
        />
      )}

      {/* Interactive Re-Answer Practice */}
      <div className="rounded-lg border border-border bg-surface-muted p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-kr text-xs font-semibold text-ink flex items-center gap-1.5">
            <PenLine className="w-3.5 h-3.5 text-accent-ink" />이 문항 바로 고쳐
            답해보기
          </span>
          <button
            type="button"
            onClick={() => {
              if (!hasPremium) {
                onRequirePremium?.();
                return;
              }
              setPracticeOpen((v) => !v);
            }}
            className="pg-btn px-3 py-1.5 text-xs min-h-[40px] sm:min-h-0"
          >
            {!hasPremium ? (
              <>
                <Lock className="w-3.5 h-3.5 text-ink-placeholder" />
                <span>직접 고쳐 쓰기</span>
                <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                  프리미엄 200원
                </span>
              </>
            ) : practiceOpen ? (
              "접기"
            ) : (
              "직접 고쳐 쓰기"
            )}
          </button>
        </div>

        {hasPremium && practiceOpen && (
          <div className="space-y-3 pt-1">
            <textarea
              rows={3}
              value={retryDraft}
              onChange={(e) => {
                const { corrected } = autoCorrectKoreanInput(
                  e.target.value,
                  false,
                );
                setRetryDraft(corrected);
              }}
              placeholder="결론부터 한 문장으로 꺼낸 뒤 본인의 실제 행동·수치, 시행착오, 지원 학교 연계를 넣어 다시 작성해 보세요."
              className="pg-input w-full p-3 font-kr text-base sm:text-sm"
            />
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={evaluateRetry}
                className="pg-btn-primary px-4 py-2 text-xs min-h-[42px] sm:min-h-0"
              >
                재답변 즉시 진단하기
              </button>
              {retryResult && (
                <span className="font-mono-num text-xs font-bold text-accent-ink">
                  {item.scores.total}점 → {retryResult.total}점 (
                  {retryResult.delta >= 0
                    ? `+${retryResult.delta}`
                    : retryResult.delta}
                  점)
                </span>
              )}
            </div>
            {retryResult && (
              <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                <div className="flex flex-wrap gap-3">
                  {retryResult.pillars.map((p) => (
                    <span
                      key={p.label}
                      className={`inline-flex items-center gap-1 font-kr text-xs ${
                        p.ok ? "text-success font-semibold" : "text-ink-subtle"
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          p.ok ? "text-success" : "text-border-strong"
                        }`}
                      />
                      {p.label}
                    </span>
                  ))}
                </div>
                {retryResult.schoolIssueNote && (
                  <p className="font-kr text-xs text-danger-ink">
                    학교 정보 오류 점검: {retryResult.schoolIssueNote}
                  </p>
                )}
                <p className="font-kr text-xs text-ink-secondary">
                  {retryResult.tip}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
        <p className="font-kr text-xs font-semibold text-ink-muted">
          면접관 상세 코멘트
        </p>
        <p className="font-kr text-sm text-ink leading-relaxed">
          {item.comment}
        </p>
        {item.actionTip && (
          <p className="font-kr text-xs text-accent-ink pt-2 border-t border-border">
            실전 개선 팁: {item.actionTip}
          </p>
        )}
      </div>

      {item.keywords.length > 0 && (
        <div className="flex items-center gap-2 text-xs font-kr text-ink-subtle flex-wrap">
          <span>핵심 키워드:</span>
          <span>{item.keywords.join(" · ")}</span>
        </div>
      )}
    </article>
  );
}

function MetricBar({ label, value }: { label: string; value: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="pg-card-subtle px-3.5 py-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-xs font-kr">
        <span className="text-ink-muted font-medium">{label}</span>
        <span className="font-mono-num font-bold text-ink">{clamped}점</span>
      </div>
      <div className="h-1.5 rounded-full bg-border overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
