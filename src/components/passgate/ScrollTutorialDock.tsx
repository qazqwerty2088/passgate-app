import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Mic,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

export type TutorialStepId =
  "criteria" | "compare" | "schools" | "flow" | "faq";

export type TutorialStepMeta = {
  id: TutorialStepId;
  indexLabel: string;
  title: string;
  caption: string;
};

export const SCROLL_TUTORIAL_STEPS: TutorialStepMeta[] = [
  {
    id: "criteria",
    indexLabel: "01",
    title: "첫 문장에서 결론 먼저 말하기",
    caption:
      "질문을 들으면 핵심 결론을 먼저 말하고 내가 한 역할을 이어 주세요.",
  },
  {
    id: "compare",
    indexLabel: "02",
    title: "고입·대입에 맞춰 달라지는 질문",
    caption: "고입은 자기주도·인성을, 대입은 전공 적합성·탐구 논리를 묻습니다.",
  },
  {
    id: "schools",
    indexLabel: "03",
    title: "줄임말로 실존 학교 바로 찾기",
    caption: "‘전남외고’, ‘서울대’처럼 줄여 검색해도 학교 특징이 반영됩니다.",
  },
  {
    id: "flow",
    indexLabel: "04",
    title: "말하는 동안 시간 무제한 · 5초 감지",
    caption:
      "침묵이나 망설임이 5초 이어지면 테두리가 붉어지며 다음 문항으로 넘어가요.",
  },
  {
    id: "faq",
    indexLabel: "05",
    title: "자소서 즉시 파기 후 바로 시작",
    caption: "입력한 자소서는 질문 생성 뒤 바로 지워지며 서버에 남지 않습니다.",
  },
];

type Props = {
  activeStep: TutorialStepId;
  scrollProgress: number;
  isScrolled: boolean;
  dismissed: boolean;
  stepIds?: readonly TutorialStepId[];
  ctaLabel?: string;
  onDismiss: () => void;
  onReopen: () => void;
  onSelectStep: (step: TutorialStepId) => void;
  onStartSetup: () => void;
};

function MiniTutorialAnimation({ step }: { step: TutorialStepId }) {
  if (step === "criteria") {
    return (
      <div
        key="criteria"
        className="min-h-[64px] rounded-lg border border-border bg-surface-muted px-3 py-2.5 flex flex-col justify-center gap-2 animate-pg-tut-step"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-kr text-ink-muted leading-none">
          <span className="font-semibold text-accent-ink whitespace-nowrap">
            1. 핵심 결론
          </span>
          <span className="whitespace-nowrap">2. 직접 한 역할</span>
        </div>
        <div className="grid grid-cols-12 gap-1.5 items-center">
          <div className="col-span-5 h-2 rounded-sm bg-accent/25 overflow-hidden">
            <div className="h-full w-full bg-accent animate-pg-tut-sweep" />
          </div>
          <div className="col-span-7 h-2 rounded-sm bg-border overflow-hidden">
            <div className="h-full w-full bg-ink-muted/70 animate-pg-tut-sweep-delay" />
          </div>
        </div>
      </div>
    );
  }

  if (step === "compare") {
    return (
      <div
        key="compare"
        className="min-h-[64px] rounded-lg border border-border bg-surface-muted px-3 py-2.5 flex flex-col justify-center gap-2 animate-pg-tut-step"
      >
        <div className="relative grid grid-cols-2 items-center rounded-md border border-border bg-surface p-0.5 text-[11px] font-kr font-semibold overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-sm bg-accent-soft border border-accent-border animate-pg-tut-toggle"
          />
          <span className="relative z-10 flex items-center justify-center py-1 px-1 text-ink leading-none whitespace-nowrap">
            고입 · 자기주도
          </span>
          <span className="relative z-10 flex items-center justify-center py-1 px-1 text-ink-muted leading-none whitespace-nowrap">
            대입 · 전공논리
          </span>
        </div>
        <p className="text-[11px] font-kr text-ink-subtle text-center leading-snug break-keep">
          지원 단계에 따라 평가 기준이 자동 전환됩니다
        </p>
      </div>
    );
  }

  if (step === "schools") {
    return (
      <div
        key="schools"
        className="min-h-[64px] rounded-lg border border-border bg-surface-muted px-3 py-2.5 flex items-center justify-between gap-2 animate-pg-tut-step"
      >
        <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 min-w-0 flex-1">
          <Search className="w-3.5 h-3.5 text-accent-ink shrink-0" />
          <span className="font-kr text-[11px] font-semibold text-ink leading-none whitespace-nowrap">
            전남외고
          </span>
        </div>
        <div className="rounded-md border border-accent-border bg-accent-soft px-2.5 py-1.5 text-[11px] font-kr font-semibold text-accent-ink leading-none whitespace-nowrap shrink-0 animate-pg-tut-float">
          전남외국어고 · 특목고
        </div>
      </div>
    );
  }

  if (step === "flow") {
    return (
      <div
        key="flow"
        className="min-h-[64px] rounded-lg border border-border bg-surface-muted px-3 py-2.5 flex items-center gap-3 animate-pg-tut-step"
      >
        <div className="relative w-8 h-8 rounded-full border border-accent-border bg-accent-soft flex items-center justify-center shrink-0">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-accent/40 animate-pg-tut-ring"
          />
          <Mic className="w-3.5 h-3.5 text-accent-ink" />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 leading-none">
            <div className="flex items-center gap-1 min-w-0">
              <span className="flex items-end gap-0.5 h-3 shrink-0">
                <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-1" />
                <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-2" />
                <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-3" />
              </span>
              <span className="font-kr text-[11px] font-semibold text-ink ml-1 whitespace-nowrap">
                답변 중 무제한
              </span>
            </div>
            <span className="font-mono-num text-[11px] text-danger-ink font-semibold whitespace-nowrap shrink-0">
              멈춤 5s
            </span>
          </div>
          <div className="h-1.5 rounded-sm bg-border overflow-hidden">
            <div className="h-full w-full bg-danger/70 animate-pg-tut-sweep" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      key="faq"
      className="min-h-[64px] rounded-lg border border-border bg-surface-muted px-3 py-2.5 flex items-center gap-2.5 animate-pg-tut-step"
    >
      <div className="w-8 h-8 rounded-md border border-success-border bg-success-soft flex items-center justify-center shrink-0 animate-pg-tut-float">
        <ShieldCheck className="w-4 h-4 text-success" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-kr text-[11px] font-semibold text-ink leading-snug break-keep">
          자소서 원문 즉시 파기
        </p>
        <p className="font-kr text-[11px] text-ink-subtle leading-snug break-keep">
          질문 생성 직후 삭제 · 서버 미저장
        </p>
      </div>
    </div>
  );
}

export default function ScrollTutorialDock({
  activeStep,
  scrollProgress,
  isScrolled,
  dismissed,
  stepIds,
  ctaLabel = "바로 연습하기",
  onDismiss,
  onReopen,
  onSelectStep,
  onStartSetup,
}: Props) {
  const steps = stepIds
    ? SCROLL_TUTORIAL_STEPS.filter((s) => stepIds.includes(s.id))
    : SCROLL_TUTORIAL_STEPS;
  const activeList = steps.length > 0 ? steps : SCROLL_TUTORIAL_STEPS;
  const stepIdx = Math.max(
    0,
    activeList.findIndex((s) => s.id === activeStep),
  );
  const current = activeList[stepIdx] ?? activeList[0];
  const displayIndex = String(stepIdx + 1).padStart(2, "0");
  const displayTotal = String(activeList.length).padStart(2, "0");
  const clampedProgress = Math.max(0.06, Math.min(1, scrollProgress));

  if (!isScrolled && dismissed) {
    return null;
  }

  if (dismissed) {
    return (
      <button
        type="button"
        onClick={onReopen}
        aria-label="스크롤 미니 튜토리얼 다시 열기"
        className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 pg-btn px-3 py-2 sm:py-1.5 text-xs font-kr shadow-md min-h-[40px] sm:min-h-0"
      >
        <Compass className="w-3.5 h-3.5 text-accent-ink" />
        튜토리얼 보기
      </button>
    );
  }

  if (!isScrolled || !current) {
    return null;
  }

  const goPrev = () => {
    const prev =
      activeList[(stepIdx - 1 + activeList.length) % activeList.length];
    if (prev) onSelectStep(prev.id);
  };

  const goNext = () => {
    const next = activeList[(stepIdx + 1) % activeList.length];
    if (next) onSelectStep(next.id);
  };

  return (
    <aside
      aria-label="스크롤 미니 튜토리얼"
      className="fixed bottom-2.5 left-2.5 right-2.5 sm:left-auto sm:bottom-4 sm:right-4 z-30 sm:w-[340px] rounded-xl border border-border-strong bg-surface/95 backdrop-blur shadow-lg overflow-hidden animate-pg-tut-dock"
    >
      {/* Top scroll progress bar using GPU scaleX */}
      <div className="h-0.5 w-full bg-surface-muted overflow-hidden">
        <div
          className="h-full w-full bg-accent origin-left transition-transform duration-150 ease-out"
          style={{ transform: `scaleX(${clampedProgress})` }}
        />
      </div>

      <div className="px-3 py-2 sm:p-3.5 sm:space-y-2.5">
        {/* Header row (compact single-line dock on <sm mobile, header bar on sm+ tablet/desktop) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 leading-none">
            <span className="font-mono-num text-[11px] font-bold text-accent-ink shrink-0">
              {displayIndex} / {displayTotal}
            </span>
            <span className="text-ink-subtle text-[11px]" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-kr text-[11px] font-semibold text-ink whitespace-nowrap">
              스크롤 가이드
            </span>
            {/* Mobile compact animated indicator + title inline so sticky dock stays <= 48px */}
            <span className="sm:hidden flex items-end gap-0.5 h-2.5 shrink-0">
              <span className="w-0.5 h-2.5 rounded-sm bg-accent animate-pg-wave-1" />
              <span className="w-0.5 h-2.5 rounded-sm bg-accent animate-pg-wave-2" />
              <span className="w-0.5 h-2.5 rounded-sm bg-accent animate-pg-wave-3" />
            </span>
            <span className="sm:hidden font-kr text-xs font-bold text-ink truncate">
              {current.title}
            </span>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              className="p-2 sm:p-1 rounded-md hover:bg-surface-muted text-ink-subtle hover:text-ink transition-colors min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center"
              aria-label="이전 튜토리얼 단계"
            >
              <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="p-2 sm:p-1 rounded-md hover:bg-surface-muted text-ink-subtle hover:text-ink transition-colors min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center"
              aria-label="다음 튜토리얼 단계"
            >
              <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="p-2 sm:p-1 rounded-md hover:bg-surface-muted text-ink-subtle hover:text-ink transition-colors min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center"
              aria-label="미니 튜토리얼 닫기"
            >
              <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>

        {/* Live animated visual for the scrolled section (shown cleanly on tablet/desktop) */}
        <div className="hidden sm:block">
          <MiniTutorialAnimation step={current.id} />
        </div>

        {/* Title + 1-line explanation (full block on tablet/desktop) */}
        <div className="hidden sm:block space-y-1">
          <p className="font-kr text-xs font-bold text-ink leading-snug break-keep">
            {current.title}
          </p>
          <p className="font-kr text-[11px] text-ink-muted leading-relaxed break-keep">
            {current.caption}
          </p>
        </div>

        {/* Footer step indicators + compact CTA (desktop/tablet) */}
        <div className="hidden sm:flex pt-1 items-center justify-between gap-2">
          <div
            className="flex items-center gap-1.5"
            role="tablist"
            aria-label="튜토리얼 단계 선택"
          >
            {activeList.map((step, i) => {
              const active = step.id === current.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${String(i + 1).padStart(2, "0")}. ${step.title}`}
                  onClick={() => onSelectStep(step.id)}
                  className={`h-1.5 rounded-sm transition-all ${
                    active
                      ? "w-5 bg-accent"
                      : "w-2 bg-border-strong hover:bg-ink-subtle"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={onStartSetup}
            className="inline-flex items-center gap-1 font-kr text-[11px] font-semibold text-accent-ink hover:underline whitespace-nowrap shrink-0"
          >
            {ctaLabel}
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </aside>
  );
}
