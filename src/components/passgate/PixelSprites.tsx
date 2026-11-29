import type React from "react";
import { useEffect, useRef } from "react";
import type { InterviewerId } from "@/lib/passgate/types";

export function PixelTrophy({
  className = "w-10 h-10",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Cup handles */}
      <rect x="2" y="3" width="2" height="1" fill="#d97706" />
      <rect x="1" y="4" width="1" height="3" fill="#d97706" />
      <rect x="2" y="7" width="2" height="1" fill="#d97706" />
      <rect x="12" y="3" width="2" height="1" fill="#d97706" />
      <rect x="14" y="4" width="1" height="3" fill="#d97706" />
      <rect x="12" y="7" width="2" height="1" fill="#d97706" />
      {/* Cup body */}
      <rect x="4" y="2" width="8" height="1" fill="#fff099" />
      <rect x="4" y="3" width="8" height="5" fill="#ffd700" />
      <rect x="5" y="3" width="2" height="4" fill="#fff099" />
      <rect x="5" y="8" width="6" height="2" fill="#eab308" />
      {/* Stem & base */}
      <rect x="7" y="10" width="2" height="2" fill="#d97706" />
      <rect x="5" y="12" width="6" height="1" fill="#ffd700" />
      <rect x="4" y="13" width="8" height="2" fill="#92400e" />
      <rect x="4" y="13" width="8" height="1" fill="#b45309" />
    </svg>
  );
}

export function PixelCharacter({
  mood = "happy",
  className = "w-14 h-14",
}: {
  mood?: "happy" | "normal" | "sweat";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Cap / hair */}
      <rect x="4" y="1" width="8" height="2" fill="#1e293b" />
      <rect x="3" y="2" width="10" height="2" fill="#334155" />
      <rect x="5" y="1" width="6" height="1" fill="#ffd700" />
      {/* Face */}
      <rect x="4" y="4" width="8" height="6" fill="#fde68a" />
      <rect x="3" y="5" width="1" height="3" fill="#fcd34d" />
      <rect x="12" y="5" width="1" height="3" fill="#fcd34d" />
      {/* Eyes */}
      {mood === "happy" ? (
        <>
          <rect x="5" y="6" width="2" height="1" fill="#0f172a" />
          <rect x="9" y="6" width="2" height="1" fill="#0f172a" />
          <rect x="5" y="8" width="1" height="1" fill="#fb7185" />
          <rect x="10" y="8" width="1" height="1" fill="#fb7185" />
          <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        </>
      ) : mood === "sweat" ? (
        <>
          <rect x="5" y="6" width="2" height="2" fill="#0f172a" />
          <rect x="9" y="6" width="2" height="2" fill="#0f172a" />
          <rect x="12" y="4" width="1" height="2" fill="#60a5fa" />
          <rect x="7" y="9" width="2" height="1" fill="#b45309" />
        </>
      ) : (
        <>
          <rect x="5" y="6" width="2" height="2" fill="#0f172a" />
          <rect x="9" y="6" width="2" height="2" fill="#0f172a" />
          <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        </>
      )}
      {/* Uniform / tie */}
      <rect x="3" y="10" width="10" height="5" fill="#0f3460" />
      <rect x="6" y="10" width="4" height="2" fill="#f8fafc" />
      <rect x="7" y="11" width="2" height="3" fill="#ff4757" />
      {mood === "happy" && (
        <>
          <rect x="1" y="2" width="1" height="1" fill="#ffd700" />
          <rect x="14" y="2" width="1" height="1" fill="#ffd700" />
          <rect x="2" y="9" width="1" height="1" fill="#34d399" />
          <rect x="13" y="9" width="1" height="1" fill="#34d399" />
        </>
      )}
    </svg>
  );
}

export type InterviewerExpression =
  "warm" | "neutral" | "skeptical" | "strict" | "listening" | "impressed";

export function PixelInterviewer({
  interviewerId = "warm_mentor",
  expression = "neutral",
  speaking = false,
  className = "w-14 h-14",
}: {
  interviewerId?: InterviewerId;
  expression?: InterviewerExpression;
  speaking?: boolean;
  className?: string;
}) {
  const hairTop =
    interviewerId === "warm_mentor"
      ? "#5c3a21"
      : interviewerId === "strict_officer"
        ? "#334155"
        : "#cbd5e1";
  const hairSide =
    interviewerId === "warm_mentor"
      ? "#422816"
      : interviewerId === "strict_officer"
        ? "#1e293b"
        : "#94a3b8";
  const suitColor =
    interviewerId === "warm_mentor"
      ? "#0f4c5c"
      : interviewerId === "strict_officer"
        ? "#1e293b"
        : "#111827";
  const tieColor =
    interviewerId === "warm_mentor"
      ? "#2ee59d"
      : interviewerId === "strict_officer"
        ? "#4cc9f0"
        : "#ff4d6d";
  const hasGlasses = interviewerId !== "warm_mentor";

  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`${className} ${speaking ? "animate-interviewer-talk" : ""}`}
      aria-hidden="true"
    >
      {/* Hair */}
      <rect x="4" y="1" width="8" height="2" fill={hairTop} />
      <rect x="3" y="2" width="10" height="2" fill={hairSide} />
      {/* Face */}
      <rect x="4" y="4" width="8" height="6" fill="#fed7aa" />
      <rect x="3" y="5" width="1" height="2" fill="#fdba74" />
      <rect x="12" y="5" width="1" height="2" fill="#fdba74" />

      {/* Brows based on expression */}
      {expression === "strict" || expression === "skeptical" ? (
        <>
          <rect x="5" y="5" width="2" height="1" fill="#1e293b" />
          <rect x="9" y="4" width="2" height="1" fill="#1e293b" />
        </>
      ) : expression === "warm" || expression === "impressed" ? (
        <>
          <rect x="5" y="4" width="2" height="1" fill="#422816" />
          <rect x="9" y="4" width="2" height="1" fill="#422816" />
        </>
      ) : null}

      {/* Eyes / Glasses */}
      {hasGlasses ? (
        <>
          <rect x="4" y="6" width="3" height="2" fill="#0f172a" />
          <rect
            x="5"
            y="6"
            width="1"
            height="1"
            fill={expression === "strict" ? "#ff85a1" : "#93c5fd"}
          />
          <rect x="7" y="6" width="2" height="1" fill="#475569" />
          <rect x="9" y="6" width="3" height="2" fill="#0f172a" />
          <rect
            x="10"
            y="6"
            width="1"
            height="1"
            fill={expression === "strict" ? "#ff85a1" : "#93c5fd"}
          />
        </>
      ) : expression === "warm" || expression === "impressed" ? (
        <>
          <rect x="5" y="6" width="2" height="1" fill="#1e293b" />
          <rect x="9" y="6" width="2" height="1" fill="#1e293b" />
          <rect x="4" y="7" width="1" height="1" fill="#fda4af" />
          <rect x="11" y="7" width="1" height="1" fill="#fda4af" />
        </>
      ) : (
        <>
          <rect x="5" y="6" width="2" height="2" fill="#0f172a" />
          <rect x="9" y="6" width="2" height="2" fill="#0f172a" />
        </>
      )}

      {/* Mouth */}
      {speaking ? (
        <>
          <rect x="7" y="8" width="2" height="2" fill="#991b1b" />
          <rect x="7" y="8" width="1" height="1" fill="#fecaca" />
        </>
      ) : expression === "warm" || expression === "impressed" ? (
        <>
          <rect x="6" y="8" width="1" height="1" fill="#9a3412" />
          <rect x="7" y="9" width="2" height="1" fill="#9a3412" />
          <rect x="9" y="8" width="1" height="1" fill="#9a3412" />
        </>
      ) : expression === "strict" || expression === "skeptical" ? (
        <rect x="6" y="9" width="4" height="1" fill="#7c2d12" />
      ) : (
        <rect x="7" y="9" width="2" height="1" fill="#7c2d12" />
      )}

      {/* Suit & tie */}
      <rect x="3" y="10" width="10" height="6" fill={suitColor} />
      <rect x="6" y="10" width="4" height="2" fill="#f8fafc" />
      <rect x="7" y="11" width="2" height="4" fill={tieColor} />
    </svg>
  );
}

/**
 * 1:1 Pixel Interview Room Desk Scene:
 * Renders the interviewer sitting across a wooden desk with resume documents,
 * nameplate, desk lamp/mug, reacting with expressions and shaking/talking motion.
 */
export function PixelDeskInterviewScene({
  interviewerId,
  interviewerName,
  roleTitle,
  expression,
  speaking,
  listening,
  interrupted,
}: {
  interviewerId: InterviewerId;
  interviewerName: string;
  roleTitle: string;
  expression: InterviewerExpression;
  speaking: boolean;
  listening: boolean;
  interrupted: boolean;
}) {
  const accent =
    interviewerId === "warm_mentor"
      ? "#2ee59d"
      : interviewerId === "strict_officer"
        ? "#4cc9f0"
        : "#ff4d6d";

  const statusText = interrupted
    ? "발언 제지 · 추궁 중!"
    : speaking
      ? "면접관 질문 중…"
      : listening
        ? "지원자 답변 경청 중…"
        : expression === "skeptical"
          ? "답변 논리 검증 중…"
          : "1:1 면접 진행 중";

  return (
    <div
      className={`border-2 bg-[#2b407a] pixel-scanlines relative overflow-hidden p-4 ${
        interrupted
          ? "border-[#ff6b8b] animate-interrupt-shake"
          : "border-[#7d98e0]"
      }`}
    >
      {/* Room wall & window backdrop */}
      <div className="flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div className="relative flex flex-col items-center w-full sm:w-56 shrink-0">
          {/* Wall plaque */}
          <div className="w-full h-28 bg-gradient-to-b from-[#4967b8] to-[#344d94] border-2 border-[#8ea8eb] relative flex flex-col items-center justify-end overflow-hidden">
            {/* Subtle pixel wall clock / frame */}
            <div className="absolute top-2 left-3 w-5 h-5 border-2 border-[#8ea8eb] bg-[#24366b] flex items-center justify-center">
              <span className="w-1.5 h-1.5 bg-[#ffd700]" />
            </div>
            <div
              className="absolute top-2 right-3 px-1.5 py-0.5 border border-[#8ea8eb] bg-[#24366b] font-pixel text-[8px]"
              style={{ color: accent }}
            >
              1:1 ROOM
            </div>

            {/* Interviewer torso & animated head behind desk */}
            <div
              className={`relative z-10 translate-y-1.5 transition-transform duration-150 ${
                speaking ? "animate-interviewer-talk" : ""
              }`}
            >
              <PixelInterviewer
                interviewerId={interviewerId}
                expression={expression}
                speaking={speaking}
                className="w-20 h-20"
              />
            </div>
          </div>

          {/* Mahogany Pixel Desk across the foreground */}
          <div className="w-full h-9 bg-[#7a4b2a] border-2 border-[#a86a3e] relative flex items-center justify-between px-3 shadow-[0_4px_0_#162047]">
            {/* Resume paper stack on left */}
            <div className="flex items-center gap-1">
              <div className="w-6 h-4 bg-[#f8fafc] border border-[#94a3b8] rotate-[-3deg]" />
              <div className="w-1 h-4 bg-[#ffd700]" title="펜" />
            </div>
            {/* Nameplate center */}
            <div className="px-2 py-0.5 bg-[#24366b] border border-[#ffd700] font-kr text-[10px] font-bold text-[#ffd700] truncate max-w-[120px]">
              {roleTitle || interviewerName}
            </div>
            {/* Pixel coffee mug on right */}
            <div className="w-3.5 h-3.5 bg-[#f1f5f9] border border-[#64748b] relative">
              <span className="absolute -right-1 top-0.5 w-1 h-2 border border-[#f1f5f9]" />
            </div>
          </div>
        </div>

        {/* Interviewer Dialogue Mood Readout */}
        <div className="flex-1 w-full space-y-2 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
            <span
              className="pixel-tag text-[9px]"
              style={{ borderColor: accent, color: accent }}
            >
              {roleTitle}
            </span>
            <span className="font-kr text-xs font-bold text-[#f8fafc]">
              {statusText}
            </span>
          </div>
          <p className="font-kr text-xs text-[#dce7ff] leading-relaxed">
            {interviewerId === "warm_mentor"
              ? "면접관이 자소서와 방금 하신 답변을 따뜻한 시선으로 듣고 있습니다."
              : interviewerId === "strict_officer"
                ? "입학사정관이 책상 위 생기부 서류와 답변의 사실 여부를 대조하고 있습니다."
                : "교수님이 답변의 논리적 빈틈과 모순을 날카롭게 주시하고 있습니다."}
          </p>
          <div className="flex items-center justify-center sm:justify-start gap-1.5 pt-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-5 border border-[#162047] ${
                  speaking
                    ? i % 2 === 0
                      ? "bg-[#ffd700] animate-pixel-blink"
                      : "bg-[#56d7ff]"
                    : listening
                      ? "bg-[#34d399]"
                      : "bg-[#3a5296]"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export type FirstPersonSpark = {
  id: number;
  leftPct: number;
  topPct: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
};

/**
 * 1st-Person POV Interview Room Stage:
 * Fills nearly the entire screen looking across the desk at the pixel interviewer,
 * displays the interviewer's question in an 8-bit speech bubble, and overlays
 * crisp white pixelated live player speech/typing text with stepped spark effects.
 */
export function PixelFirstPersonStage({
  interviewerId,
  roleTitle,
  expression,
  speaking,
  listening,
  interrupted,
  bananaSlipped,
  phase,
  readyCountdown,
  questionText,
  questionKey,
  difficultyLabel,
  difficultyColorClass,
  questionReason,
  canInterruptAi,
  onInterruptAi,
  thinkCountdown,
  thinkSeconds,
  transcript,
  interim,
  useMic,
  hasStartedInput,
  answerRemaining,
  answerTotalSec,
  typingPulseKey,
  keystrokeCount,
  pixelSparks,
  interruptLocked,
  interruptBanner,
  bananaBanner,
  targetSchool,
}: {
  interviewerId: InterviewerId;
  roleTitle: string;
  expression: InterviewerExpression;
  speaking: boolean;
  listening: boolean;
  interrupted: boolean;
  bananaSlipped: boolean;
  phase:
    "ready" | "asking" | "thinking" | "answering" | "reviewing" | "loading";
  readyCountdown: number;
  questionText: string;
  questionKey: string;
  difficultyLabel: string;
  difficultyColorClass: string;
  questionReason?: string | null;
  canInterruptAi: boolean;
  onInterruptAi: () => void;
  thinkCountdown: number;
  thinkSeconds: number;
  transcript: string;
  interim: string;
  useMic: boolean;
  hasStartedInput: boolean;
  answerRemaining: number;
  answerTotalSec: number;
  typingPulseKey: number;
  keystrokeCount: number;
  pixelSparks: FirstPersonSpark[];
  interruptLocked: boolean;
  interruptBanner: string | null;
  bananaBanner: string | null;
  targetSchool?: string;
}) {
  const accent =
    interviewerId === "warm_mentor"
      ? "#2ee59d"
      : interviewerId === "strict_officer"
        ? "#56d7ff"
        : "#ff6b8b";

  const stageRef = useRef<HTMLElement>(null);
  const armRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onWindowMouseMove = (e: MouseEvent) => {
      const arm = armRef.current;
      if (!arm) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1));
      const tx = Math.round(nx * 64);
      const ty = Math.round(ny * 28);
      const rot = (nx * 16 - ny * 8).toFixed(1);
      arm.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`;
    };
    window.addEventListener("mousemove", onWindowMouseMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onWindowMouseMove);
    };
  }, []);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = stageRef.current;
    const arm = armRef.current;
    if (!el || !arm) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(
      -1,
      Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1),
    );
    const ny = Math.max(
      -1,
      Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1),
    );
    const tx = Math.round(nx * 64);
    const ty = Math.round(ny * 28);
    const rot = (nx * 16 - ny * 8).toFixed(1);
    arm.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`;
  };

  const handleStageMouseLeave = () => {
    // Keep last viewport direction smoothly; reset handled cleanly if cursor leaves window
  };

  const answerPct =
    answerTotalSec > 0
      ? Math.max(0, (answerRemaining / answerTotalSec) * 100)
      : 0;
  const answerUrgent =
    answerRemaining <= 3 || (!hasStartedInput && answerRemaining <= 3);
  const answerWarn = !answerUrgent && answerPct <= 40;
  const hasPlayerText = Boolean(transcript || interim);

  const speechHeadline = bananaBanner
    ? bananaBanner
    : interruptBanner
      ? `“${interruptBanner}”`
      : phase === "reviewing"
        ? "방금 하신 답변을 꼼꼼히 검토하고 있습니다…"
        : questionText;

  return (
    <section
      ref={stageRef}
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
      className={`relative w-full min-h-[60vh] sm:min-h-[66vh] flex flex-col justify-between overflow-hidden border-3 pg-stage-room pixel-scanlines shadow-[6px_6px_0px_#162047] ${
        interrupted || interruptLocked
          ? "border-[#ff6b8b] animate-interrupt-shake"
          : "border-[#8ea8eb]"
      }`}
    >
      {/* Room architectural backdrop: Sunlit window & room clock */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-52 flex justify-between px-5 sm:px-10 pt-5 opacity-95">
        {/* Left classroom/office pixel window */}
        <div className="hidden sm:grid grid-cols-2 gap-1.5 w-32 h-36 bg-[#9fd8ff] border-3 border-[#d8e6ff] p-1.5 shadow-[4px_4px_0px_#24366b]">
          <div className="bg-gradient-to-b from-[#cbeaff] to-[#eef8ff]" />
          <div className="bg-gradient-to-b from-[#b7e2ff] to-[#e5f5ff]" />
          <div className="bg-gradient-to-b from-[#cbeaff] to-[#eef8ff]" />
          <div className="bg-gradient-to-b from-[#b7e2ff] to-[#e5f5ff]" />
        </div>

        {/* Right room wall clock & nameplate sign */}
        <div className="hidden sm:flex flex-col items-end gap-2 ml-auto">
          <div className="w-12 h-12 border-3 border-[#dce7ff] bg-[#24366b] flex items-center justify-center relative shadow-[3px_3px_0px_#162047]">
            <span className="w-1 h-4 bg-[#ffd700] origin-bottom -translate-y-1.5" />
            <span className="w-3 h-1 bg-[#56d7ff] translate-x-1" />
          </div>
          <div
            className="px-2.5 py-1 border-2 border-[#8ea8eb] bg-[#24366b] font-pixel text-[9px] shadow-[3px_3px_0px_#162047]"
            style={{ color: accent }}
          >
            1:1 POV ROOM
          </div>
        </div>
      </div>

      {/* Top HUD strip inside 1st-person viewport (difficulty + status) */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3.5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`pixel-tag ${difficultyColorClass}`}>
            {difficultyLabel}
          </span>
          {targetSchool?.trim() && (
            <span className="pixel-tag border-[#7de2ff] text-[#7de2ff] font-kr text-[11px]">
              🏫 {targetSchool.trim()}
            </span>
          )}
          {questionReason === "fact_check" && (
            <span className="pixel-tag border-[#ff6b8b] text-[#ff9eb3]">
              학교 정보 팩트체크
            </span>
          )}
          {questionReason === "school_fit" && (
            <span className="pixel-tag border-[#56d7ff] text-[#7de2ff]">
              지원 학교 검증
            </span>
          )}
          {questionReason === "off_topic" && (
            <span className="pixel-tag border-[#ff6b8b] text-[#ff9eb3]">
              동문서답 추궁
            </span>
          )}
          {questionReason === "abstract" && (
            <span className="pixel-tag border-[#ffd700] text-[#ffd700]">
              구체성 검증
            </span>
          )}
          {questionReason === "interrupt" && (
            <span className="pixel-tag border-[#ff6b8b] text-[#ff9eb3]">
              중간 개입
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {phase === "answering" && (
            <div
              className={`border-2 px-3 py-1 bg-[#24366b]/95 flex items-center gap-2 shadow-[2px_2px_0px_#162047] ${
                answerUrgent
                  ? "border-[#ff4d6d]"
                  : answerWarn
                    ? "border-[#ffd700]"
                    : "border-[#7d98e0]"
              }`}
            >
              <span className="font-kr text-[11px] font-bold text-[#f8fafc]">
                {hasStartedInput
                  ? useMic
                    ? "말하기"
                    : "답변"
                  : "무응답 자동넘김"}
              </span>
              <span
                className={`font-pixel text-xs ${
                  answerUrgent
                    ? "text-[#ff6b8b] animate-pixel-blink"
                    : answerWarn
                      ? "text-[#ffd700]"
                      : "text-[#6ee7b7]"
                }`}
              >
                {answerRemaining}s
              </span>
              <div className="w-16 h-2 bg-[#162047] border border-[#7d98e0] overflow-hidden hidden sm:block">
                <div
                  className={`h-full transition-all duration-1000 ease-linear ${
                    answerUrgent
                      ? "bg-[#ff4d6d]"
                      : answerWarn
                        ? "bg-[#ffd700]"
                        : "bg-[#2ee59d]"
                  }`}
                  style={{ width: `${answerPct}%` }}
                />
              </div>
            </div>
          )}

          {phase === "thinking" && (
            <div className="border-2 border-[#ffd700] bg-[#24366b]/95 px-3 py-1 flex items-center gap-2 shadow-[2px_2px_0px_#162047]">
              <span className="font-pixel text-[10px] text-[#ffd700]">
                THINK {thinkCountdown}/{thinkSeconds}s
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Center 1st-Person Stage: Speech Bubble + Large Interviewer Portrait */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-end px-4 sm:px-8 pt-2">
        {phase === "ready" ? (
          <div className="my-auto text-center space-y-3 bg-[#24366b]/92 border-3 border-[#ffd700] px-8 py-6 shadow-[6px_6px_0px_#162047]">
            <p className="font-pixel text-xs text-[#7de2ff]">
              INTERVIEW STARTING IN
            </p>
            <div
              key={readyCountdown}
              className="font-pixel text-6xl sm:text-7xl text-[#ffd700] animate-countdown-pop leading-none py-1"
            >
              {readyCountdown}
            </div>
            <p className="font-kr text-sm text-[#f8fafc]">
              잠시 후 <strong className="text-[#ffd700]">{roleTitle}</strong>
              과의 1:1 면접이 시작됩니다!
            </p>
          </div>
        ) : (
          <div className="w-full max-w-3xl flex flex-col items-center">
            {/* Interviewer 8-bit Speech Bubble (말풍선) */}
            <div className="relative w-full max-w-2xl mb-3">
              <div
                className={`border-3 px-5 py-4 sm:px-6 sm:py-5 shadow-[5px_5px_0px_#162047] animate-fade-in-up ${
                  bananaBanner
                    ? "bg-[#fef08a] border-[#162047] text-[#162047]"
                    : interruptBanner
                      ? "bg-[#ffe4e8] border-[#9f1239] text-[#4c0519]"
                      : "bg-[#ffffff] border-[#162047] text-[#162047]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <span className="font-pixel text-[9px] text-[#2d4485]">
                    {roleTitle}
                  </span>
                  {speaking && (
                    <span className="font-kr text-[11px] font-bold text-[#d97706] flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-[#d97706] animate-pixel-blink" />
                      말하는 중…
                    </span>
                  )}
                </div>
                <p
                  key={questionKey}
                  className="font-kr text-lg sm:text-xl md:text-2xl font-bold leading-snug break-keep"
                >
                  {speechHeadline}
                </p>

                {canInterruptAi && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={onInterruptAi}
                      className="pixel-btn-primary px-3.5 py-1.5 text-xs"
                    >
                      ✋ 끊고 바로 답하기
                    </button>
                  </div>
                )}
              </div>

              {/* Pixel speech bubble tail pointing down toward the interviewer */}
              <div
                className="mx-auto w-0 h-0 relative -mt-[2px] flex flex-col items-center"
                aria-hidden="true"
              >
                <div
                  className={`w-6 h-2.5 border-x-3 ${
                    bananaBanner
                      ? "bg-[#fef08a] border-[#162047]"
                      : interruptBanner
                        ? "bg-[#ffe4e8] border-[#9f1239]"
                        : "bg-[#ffffff] border-[#162047]"
                  }`}
                />
                <div
                  className={`w-3 h-2 border-x-3 border-b-3 ${
                    bananaBanner
                      ? "bg-[#fef08a] border-[#162047]"
                      : interruptBanner
                        ? "bg-[#ffe4e8] border-[#9f1239]"
                        : "bg-[#ffffff] border-[#162047]"
                  }`}
                />
              </div>
            </div>

            {/* Large 1st-Person Interviewer Character */}
            <div className="relative flex items-end justify-center">
              {/* Left audio wave indicator when speaking */}
              {speaking && (
                <div
                  className="hidden sm:flex items-end gap-1 mr-4 mb-10"
                  aria-hidden="true"
                >
                  <span className="w-1.5 h-4 bg-[#ffd700] animate-pixel-blink" />
                  <span className="w-1.5 h-7 bg-[#56d7ff] animate-pixel-blink" />
                  <span className="w-1.5 h-3 bg-[#ffd700] animate-pixel-blink" />
                </div>
              )}

              <div
                className={`relative z-10 translate-y-2 transition-transform duration-150 ${
                  bananaSlipped
                    ? "-rotate-12 translate-y-4"
                    : speaking
                      ? "animate-interviewer-talk"
                      : ""
                }`}
              >
                {bananaSlipped && (
                  <div className="absolute -top-4 inset-x-0 flex justify-center gap-3 z-20">
                    <PixelBanana className="w-8 h-8 animate-bounce" />
                  </div>
                )}
                <PixelInterviewer
                  interviewerId={interviewerId}
                  expression={expression}
                  speaking={speaking}
                  className="w-40 h-40 sm:w-52 sm:h-52 md:w-56 md:h-56 drop-shadow-[0_6px_0_rgba(22,32,71,0.55)]"
                />
              </div>

              {speaking && (
                <div
                  className="hidden sm:flex items-end gap-1 ml-4 mb-10"
                  aria-hidden="true"
                >
                  <span className="w-1.5 h-3 bg-[#ffd700] animate-pixel-blink" />
                  <span className="w-1.5 h-7 bg-[#56d7ff] animate-pixel-blink" />
                  <span className="w-1.5 h-4 bg-[#ffd700] animate-pixel-blink" />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 1st-Person Perspective Wooden Desk + Crisp White Pixel Player Speech/Typing Overlay */}
      <div className="relative z-20 w-full">
        {/* Desk top edge & props */}
        <div className="w-full h-11 sm:h-12 bg-gradient-to-b from-[#965d36] to-[#744423] border-t-4 border-[#bf7e4e] shadow-[inset_0_3px_0_rgba(255,220,185,0.22)] px-5 sm:px-10 flex items-center justify-between">
          {/* Left: Self-intro document stack & gold pen */}
          <div className="flex items-center gap-1.5">
            <div className="w-9 h-5 bg-[#f8fafc] border-2 border-[#cbd5e1] rotate-[-3deg] shadow-[2px_2px_0px_#3f2412]" />
            <div className="w-1.5 h-5 bg-[#ffd700] border border-[#92400e]" />
          </div>

          {/* Center: Desk Nameplate */}
          <div className="px-3 py-1 bg-[#24366b] border-2 border-[#ffd700] font-kr text-[11px] font-bold text-[#ffd700] shadow-[2px_2px_0px_#162047] truncate max-w-[200px]">
            {roleTitle}
          </div>

          {/* Right: Steaming pixel coffee mug */}
          <div className="w-5 h-5 bg-[#f8fafc] border-2 border-[#94a3b8] relative shadow-[2px_2px_0px_#3f2412]">
            <span className="absolute -right-1.5 top-1 w-1.5 h-2.5 border-2 border-[#f8fafc]" />
          </div>
        </div>

        {/* Lower Desk POV Surface: Live White Pixel Caption Box for Voice & Keyboard */}
        <div className="bg-[#5c351b] border-t-2 border-[#462612] px-4 sm:px-8 py-4 relative">
          <div
            key={typingPulseKey > 0 ? `cap-${typingPulseKey % 2}` : "cap-idle"}
            className={`relative max-w-4xl mx-auto min-h-[104px] sm:min-h-[116px] border-3 bg-[#1d2e61]/92 px-4 sm:px-6 py-3.5 shadow-[4px_4px_0px_#162047] ${
              typingPulseKey > 0
                ? "animate-key-flash border-[#ffd700]"
                : "border-[#7d98e0]"
            }`}
          >
            {/* Pixel corner accents */}
            <span className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
            <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />
            <span className="pointer-events-none absolute bottom-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
            <span className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />

            <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
              <span className="font-pixel text-[9px] text-[#7de2ff] flex items-center gap-1.5">
                {useMic && listening ? (
                  <span className="w-2 h-2 bg-[#ffd700] animate-pixel-blink" />
                ) : null}
                YOU ·{" "}
                {useMic ? "VOICE PIXEL CAPTION" : "KEYBOARD PIXEL CAPTION"}
              </span>
              <span className="font-pixel text-[9px] text-[#6ee7b7]">
                {transcript.length} CHAR · FX {keystrokeCount}
              </span>
            </div>

            {phase === "thinking" ? (
              <p className="pixel-white-caption text-lg sm:text-xl text-[#ffd700]">
                {thinkCountdown}초 후 답변이 시작됩니다…
              </p>
            ) : hasPlayerText ? (
              <p
                key={`txt-${typingPulseKey}`}
                className={`pixel-white-caption text-xl sm:text-2xl md:text-3xl font-bold leading-snug whitespace-pre-wrap break-words ${
                  typingPulseKey > 0 ? "animate-pixel-dudung" : ""
                }`}
              >
                {transcript && (
                  <>
                    <span>{transcript.slice(0, -1)}</span>
                    <span
                      key={`ch-${typingPulseKey}-${transcript.length}`}
                      className="inline-block animate-dudung-char text-[#ffffff]"
                    >
                      {transcript.slice(-1)}
                    </span>
                  </>
                )}
                {interim && (
                  <span
                    key={`int-${typingPulseKey}-${interim.length}`}
                    className="inline-block animate-dudung-char text-[#ffffff]"
                  >
                    {transcript ? " " : ""}
                    {interim}
                  </span>
                )}
                <span className="animate-blink text-[#ffd700] ml-1">▌</span>
              </p>
            ) : (
              <p className="font-kr text-sm sm:text-base text-[#cbd9f8]">
                {phase === "asking"
                  ? "면접관의 질문을 듣고 있습니다…"
                  : phase === "reviewing"
                    ? "면접관이 답변을 정리하고 있습니다…"
                    : useMic
                      ? listening
                        ? "마이크에 말씀하시면 화면에 흰색 픽셀 자막으로 실시간 출력됩니다…"
                        : "마이크 연결 대기 중… 아래 입력칸에 타자로 작성할 수도 있습니다."
                      : "아래 입력칸에 타자로 답변하시면 화면에 흰색 픽셀 자막이 이펙트와 함께 나타납니다."}
              </p>
            )}

            {/* Pixel spark bursts over player's white pixel caption */}
            <div className="pointer-events-none absolute inset-0 overflow-visible">
              {pixelSparks.map((s) => (
                <span
                  key={s.id}
                  className="absolute animate-pixel-spark"
                  style={
                    {
                      left: `${s.leftPct}%`,
                      top: `${s.topPct}%`,
                      width: `${s.size}px`,
                      height: `${s.size}px`,
                      backgroundColor: s.color,
                      boxShadow: `0 0 0 1px #162047, 0 0 6px #ffffff`,
                      "--px-dx": `${s.dx}px`,
                      "--px-dy": `${s.dy}px`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* AI mid-answer input/mic lock overlay */}
            {interruptLocked && (
              <div className="absolute inset-0 z-30 bg-[#5c192d]/92 border-2 border-[#ff6b8b] flex flex-col items-center justify-center p-3 text-center animate-interrupt-shake">
                <p className="font-pixel text-xs text-[#ff9eb3]">
                  INPUT & MIC BLOCKED!
                </p>
                <p className="font-kr text-sm font-bold text-[#ffffff] mt-1">
                  AI 면접관이 답변을 끊고 압박 질문을 던졌습니다!
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1st-Person POV Pixel Arm & Hand following the mouse cursor */}
      <div
        ref={armRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -bottom-3 right-2 sm:right-8 z-30 transition-transform duration-75 ease-out origin-bottom-right"
      >
        <div
          key={`arm-bob-${typingPulseKey % 4}`}
          className={typingPulseKey > 0 ? "animate-pixel-caption-pop" : ""}
        >
          <PixelFirstPersonArm holdingBanana={bananaSlipped} />
        </div>
      </div>
    </section>
  );
}

export function PixelFirstPersonArm({
  holdingBanana = false,
}: {
  holdingBanana?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      shapeRendering="crispEdges"
      className="w-32 h-32 sm:w-44 sm:h-44 md:w-52 md:h-52 drop-shadow-[4px_6px_0_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      {/* Pen or Banana held in 1st-person hand */}
      {holdingBanana ? (
        <>
          <rect x="6" y="4" width="3" height="2" fill="#7a4b2a" />
          <rect x="5" y="6" width="4" height="3" fill="#fde047" />
          <rect x="7" y="9" width="4" height="3" fill="#facc15" />
          <rect x="9" y="12" width="4" height="3" fill="#fde047" />
        </>
      ) : (
        <>
          {/* Sleek metallic pixel pen pointing forward */}
          <rect x="5" y="3" width="2" height="2" fill="#ffd700" />
          <rect x="7" y="5" width="2" height="2" fill="#e5e7eb" />
          <rect x="8" y="6" width="3" height="3" fill="#374151" />
          <rect x="10" y="8" width="3" height="3" fill="#1f2937" />
          <rect x="12" y="10" width="3" height="3" fill="#4b5563" />
        </>
      )}

      {/* Hand & fingers (skin tone) */}
      <rect x="8" y="9" width="4" height="4" fill="#f6c9a5" />
      <rect x="11" y="10" width="6" height="5" fill="#f6c9a5" />
      <rect x="10" y="13" width="4" height="4" fill="#e2a880" />
      <rect x="13" y="14" width="6" height="5" fill="#f6c9a5" />
      <rect x="16" y="13" width="3" height="3" fill="#fde2c8" />

      {/* Crisp white dress shirt cuff */}
      <rect x="15" y="18" width="7" height="3" fill="#f8fafc" />
      <rect x="17" y="17" width="6" height="3" fill="#e2e8f0" />
      <rect x="21" y="18" width="1" height="1" fill="#9ca3af" />

      {/* Sleek charcoal/black blazer forearm sleeve extending to bottom-right POV edge */}
      <rect x="17" y="20" width="11" height="4" fill="#272b36" />
      <rect x="19" y="22" width="13" height="5" fill="#181b22" />
      <rect x="21" y="25" width="15" height="6" fill="#111318" />
      <rect x="23" y="29" width="13" height="7" fill="#0b0c10" />
      {/* Subtle sleeve crease highlight */}
      <rect x="20" y="21" width="5" height="1" fill="#4b5263" />
      <rect x="23" y="25" width="6" height="1" fill="#374151" />
    </svg>
  );
}

export function PixelBanana({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="11" y="2" width="2" height="2" fill="#7a4b2a" />
      <rect x="9" y="4" width="3" height="2" fill="#fde047" />
      <rect x="7" y="6" width="4" height="2" fill="#facc15" />
      <rect x="5" y="8" width="4" height="2" fill="#fde047" />
      <rect x="3" y="10" width="5" height="2" fill="#facc15" />
      <rect x="2" y="11" width="3" height="2" fill="#eab308" />
      <rect x="8" y="6" width="1" height="2" fill="#fef9c3" />
      <rect x="6" y="8" width="1" height="2" fill="#fef9c3" />
    </svg>
  );
}

export function PixelStar({
  filled,
  className = "w-3.5 h-3.5",
}: {
  filled: boolean;
  className?: string;
}) {
  const fill = filled ? "#ffd700" : "#4967b8";
  return (
    <svg
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="0" width="1" height="2" fill={fill} />
      <rect x="3" y="2" width="3" height="1" fill={fill} />
      <rect x="0" y="3" width="9" height="2" fill={fill} />
      <rect x="2" y="5" width="5" height="1" fill={fill} />
      <rect x="1" y="6" width="2" height="2" fill={fill} />
      <rect x="6" y="6" width="2" height="2" fill={fill} />
    </svg>
  );
}

/** Supports 0.00 ~ 1.00 fractional gold fill inside a 9x9 pixel star */
export function FractionalPixelStar({
  fillRatio,
  className = "w-5 h-5",
}: {
  fillRatio: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(1, fillRatio)) * 100;
  return (
    <span className={`relative inline-block ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 9 9"
        shapeRendering="crispEdges"
        className="w-full h-full block"
      >
        <rect x="4" y="0" width="1" height="2" fill="#24366b" />
        <rect x="3" y="2" width="3" height="1" fill="#24366b" />
        <rect x="0" y="3" width="9" height="2" fill="#24366b" />
        <rect x="2" y="5" width="5" height="1" fill="#24366b" />
        <rect x="1" y="6" width="2" height="2" fill="#24366b" />
        <rect x="6" y="6" width="2" height="2" fill="#24366b" />
      </svg>
      {pct > 0 && (
        <span
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${pct}%` }}
        >
          <svg
            viewBox="0 0 9 9"
            shapeRendering="crispEdges"
            className={`${className} block max-w-none`}
          >
            <rect x="4" y="0" width="1" height="2" fill="#ffd700" />
            <rect x="3" y="2" width="3" height="1" fill="#ffd700" />
            <rect x="0" y="3" width="9" height="2" fill="#ffd700" />
            <rect x="2" y="5" width="5" height="1" fill="#ffd700" />
            <rect x="1" y="6" width="2" height="2" fill="#ffd700" />
            <rect x="6" y="6" width="2" height="2" fill="#ffd700" />
          </svg>
        </span>
      )}
    </span>
  );
}

/** Unlockable & shop-buyable pixel character avatars */
export function PixelAvatarById({
  avatarId = "student",
  className = "w-10 h-10",
}: {
  avatarId?: string;
  className?: string;
}) {
  if (avatarId === "scholar") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <rect x="4" y="1" width="8" height="2" fill="#1e293b" />
        <rect x="3" y="2" width="10" height="2" fill="#0f172a" />
        <rect x="4" y="4" width="8" height="6" fill="#fde68a" />
        <rect x="4" y="5" width="3" height="2" fill="#0f172a" />
        <rect x="5" y="5" width="1" height="1" fill="#4cc9f0" />
        <rect x="7" y="5" width="2" height="1" fill="#334155" />
        <rect x="9" y="5" width="3" height="2" fill="#0f172a" />
        <rect x="10" y="5" width="1" height="1" fill="#4cc9f0" />
        <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        <rect x="3" y="10" width="10" height="5" fill="#0d9488" />
        <rect x="6" y="10" width="4" height="2" fill="#f8fafc" />
        <rect x="7" y="11" width="2" height="3" fill="#ffd700" />
        <rect x="10" y="11" width="2" height="1" fill="#ffd700" />
      </svg>
    );
  }
  if (avatarId === "knight") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <rect x="7" y="0" width="2" height="2" fill="#ff4d6d" />
        <rect x="6" y="1" width="4" height="1" fill="#ff758f" />
        <rect x="4" y="2" width="8" height="2" fill="#cbd5e1" />
        <rect x="3" y="3" width="10" height="7" fill="#94a3b8" />
        <rect x="5" y="5" width="6" height="2" fill="#0f172a" />
        <rect x="6" y="5" width="1" height="1" fill="#4cc9f0" />
        <rect x="9" y="5" width="1" height="1" fill="#4cc9f0" />
        <rect x="3" y="10" width="10" height="5" fill="#64748b" />
        <rect x="5" y="10" width="6" height="4" fill="#cbd5e1" />
        <rect x="7" y="11" width="2" height="2" fill="#ffd700" />
      </svg>
    );
  }
  if (avatarId === "wizard") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <rect x="7" y="0" width="2" height="1" fill="#7c3aed" />
        <rect x="6" y="1" width="4" height="2" fill="#6d28d9" />
        <rect x="4" y="3" width="8" height="1" fill="#ffd700" />
        <rect x="2" y="4" width="12" height="1" fill="#5b21b6" />
        <rect x="4" y="5" width="8" height="5" fill="#fde68a" />
        <rect x="5" y="6" width="2" height="2" fill="#1e1b4b" />
        <rect x="9" y="6" width="2" height="2" fill="#1e1b4b" />
        <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        <rect x="3" y="10" width="10" height="5" fill="#4c1d95" />
        <rect x="5" y="11" width="1" height="1" fill="#4cc9f0" />
        <rect x="10" y="12" width="1" height="1" fill="#ffd700" />
        <rect x="7" y="10" width="2" height="5" fill="#7c3aed" />
      </svg>
    );
  }
  if (avatarId === "crown") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <rect x="3" y="0" width="2" height="2" fill="#ffd700" />
        <rect x="7" y="0" width="2" height="2" fill="#ffd700" />
        <rect x="11" y="0" width="2" height="2" fill="#ffd700" />
        <rect x="3" y="2" width="10" height="2" fill="#eab308" />
        <rect x="5" y="2" width="1" height="1" fill="#ff4d6d" />
        <rect x="10" y="2" width="1" height="1" fill="#4cc9f0" />
        <rect x="4" y="4" width="8" height="6" fill="#fde68a" />
        <rect x="5" y="6" width="2" height="1" fill="#0f172a" />
        <rect x="9" y="6" width="2" height="1" fill="#0f172a" />
        <rect x="5" y="8" width="1" height="1" fill="#fb7185" />
        <rect x="10" y="8" width="1" height="1" fill="#fb7185" />
        <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        <rect x="2" y="10" width="12" height="5" fill="#991b1b" />
        <rect x="5" y="10" width="6" height="5" fill="#1e1b4b" />
        <rect x="6" y="10" width="4" height="1" fill="#ffd700" />
        <rect x="7" y="11" width="2" height="3" fill="#ffd700" />
      </svg>
    );
  }
  if (avatarId === "cyber_ace") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <rect x="4" y="1" width="8" height="3" fill="#0ea5e9" />
        <rect x="3" y="2" width="10" height="2" fill="#0284c7" />
        <rect x="4" y="4" width="8" height="6" fill="#fde68a" />
        {/* Neon visor */}
        <rect x="3" y="5" width="10" height="2" fill="#0f172a" />
        <rect x="4" y="5" width="4" height="1" fill="#2ee59d" />
        <rect x="9" y="5" width="3" height="1" fill="#4cc9f0" />
        <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        <rect x="3" y="10" width="10" height="5" fill="#111827" />
        <rect x="5" y="10" width="6" height="5" fill="#1e293b" />
        <rect x="7" y="11" width="2" height="3" fill="#2ee59d" />
      </svg>
    );
  }
  if (avatarId === "golden_rector") {
    return (
      <svg
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        {/* Graduation Mortarboard */}
        <rect x="2" y="1" width="12" height="2" fill="#1e293b" />
        <rect x="4" y="2" width="8" height="2" fill="#0f172a" />
        <rect x="13" y="2" width="1" height="4" fill="#ffd700" />
        <rect x="4" y="4" width="8" height="6" fill="#fde68a" />
        <rect x="5" y="6" width="2" height="1" fill="#0f172a" />
        <rect x="9" y="6" width="2" height="1" fill="#0f172a" />
        <rect x="7" y="8" width="2" height="1" fill="#b45309" />
        <rect x="3" y="10" width="10" height="5" fill="#7c2d12" />
        <rect x="5" y="10" width="2" height="5" fill="#ffd700" />
        <rect x="9" y="10" width="2" height="5" fill="#ffd700" />
      </svg>
    );
  }
  return <PixelCharacter mood="happy" className={className} />;
}
