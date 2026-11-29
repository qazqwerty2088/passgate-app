import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Square,
  SkipForward,
  AlertTriangle,
  Timer,
  Volume2,
  VolumeX,
  Loader2,
  Hand,
  MessageCircleMore,
  Lock,
  Zap,
  Keyboard,
  Clock,
  Infinity as InfinityIcon,
  Check,
} from "lucide-react";
import type {
  FeedbackSummary,
  InterviewerId,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  InterviewRunStats,
  PreviousTurnContext,
  SchoolBriefing,
  Turn,
} from "@/lib/passgate/types";
import { getInterviewerMeta } from "@/lib/passgate/cosmetics";
import {
  preloadVoice,
  speak,
  stopSpeaking,
  startRecognition,
  sttSupported,
  ttsSupported,
  warmVoices,
} from "@/lib/passgate/speech";
import {
  evaluateMidAnswerInterrupt,
  generateFeedback,
  generateFollowUp,
  generateQuestions,
} from "@/lib/passgate/ai";
import { analyzeText, scoreAnswer } from "@/lib/passgate/analyzer";
import {
  detectLocalSchoolClaimIssue,
  isAccurateSchoolExplanation,
} from "@/lib/passgate/schoolKnowledge";
import {
  playBananaThrow,
  playClick,
  playConfirm,
  playCountdownBeep,
  playInterruptAlert,
  playNext,
  playStarDown,
  playStarUp,
  playTick,
  setSfxMuted,
} from "@/lib/passgate/sfx";
import {
  FractionalPixelStar,
  PixelBanana,
  PixelFirstPersonStage,
  type InterviewerExpression,
} from "@/components/passgate/PixelSprites";
import { ApiKeyHeaderButton } from "@/components/passgate/ApiKeySettingsModal";
import { SocialHubHeaderButton } from "@/components/passgate/SocialHubModal";
import {
  consumeBananaApi,
  getCachedSelfState,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";

type Props = {
  level: InterviewLevel;
  interviewerId: InterviewerId;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  resume: string;
  useMic: boolean;
  mode: InterviewMode;
  questions: InterviewQuestion[];
  isGuest: boolean;
  onFinish: (
    turns: Turn[],
    feedback: FeedbackSummary,
    source: "ai" | "local",
    runStats: InterviewRunStats,
  ) => void;
  onExit: () => void;
};

type Phase =
  "ready" | "asking" | "thinking" | "answering" | "reviewing" | "loading";

type PixelSpark = {
  id: number;
  leftPct: number;
  topPct: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
};

const READY_SECONDS = 3;
const THINK_SECONDS = 2;
const NO_INPUT_TIMEOUT_SEC = 5;
const MAX_INTERRUPTS = 2;
const INTERRUPT_COOLDOWN_QUESTIONS = 2;
const PIXEL_COLORS = ["#ffd700", "#34d399", "#60a5fa", "#ffffff"];

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function InterviewScreen({
  level,
  interviewerId,
  targetSchool = "",
  schoolBriefing = null,
  resume,
  useMic,
  mode,
  questions: initialQuestions,
  isGuest,
  onFinish,
  onExit,
}: Props) {
  const answerLimitSec = useMic ? 45 : 60;
  const maxFollowUps = interviewerId === "warm_mentor" ? 3 : 4;
  const interviewerMeta = getInterviewerMeta(interviewerId);

  const [questions, setQuestions] =
    useState<InterviewQuestion[]>(initialQuestions);
  const questionsRef = useRef<InterviewQuestion[]>(initialQuestions);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [readyCountdown, setReadyCountdown] = useState(READY_SECONDS);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [countdown, setCountdown] = useState(THINK_SECONDS);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpCount, setFollowUpCount] = useState(0);

  // Answering phase timer (starts at 5s no-input grace, switches to answerLimitSec on input)
  const [hasStartedInput, setHasStartedInput] = useState(false);
  const [answerRemaining, setAnswerRemaining] = useState(NO_INPUT_TIMEOUT_SEC);
  const [answerTotalSec, setAnswerTotalSec] = useState(NO_INPUT_TIMEOUT_SEC);

  // Timed interview countdown
  const initialSessionSec = mode.kind === "timed" ? mode.minutes * 60 : 0;
  const [sessionRemaining, setSessionRemaining] = useState(initialSessionSec);
  const sessionRemainingRef = useRef(initialSessionSec);

  // Mid-answer interrupt state (0~2 times per interview, 2-question cooldown after each)
  const [interruptBanner, setInterruptBanner] = useState<string | null>(null);
  const [interruptLocked, setInterruptLocked] = useState(false);
  const interruptLockedRef = useRef(false);

  // Fractional 0.00 ~ 5.00 star score & toast
  const [stars, setStars] = useState(0);
  const starsRef = useRef(0);
  const [starToast, setStarToast] = useState<{
    id: number;
    delta: number;
    reason: string;
  } | null>(null);
  const toastIdRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);
  const interviewStartedAtRef = useRef(Date.now());
  const timeToFiveStarsSecRef = useRef<number | null>(null);

  // Pixel typing visual feedback
  const [typingPulseKey, setTypingPulseKey] = useState(0);
  const [keystrokeCount, setKeystrokeCount] = useState(0);
  const [pixelSparks, setPixelSparks] = useState<PixelSpark[]>([]);

  // Easter egg Banana throw
  const [bananaCount, setBananaCount] = useState(
    () => getCachedSelfState()?.bananaCount ?? 0,
  );
  const [bananaBanner, setBananaBanner] = useState<string | null>(null);
  const bananaBusyRef = useRef(false);

  useEffect(() => {
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update" && ev.state) {
        setBananaCount(ev.state.bananaCount);
      }
    });
  }, []);

  const q = questions[idx];

  const transcriptRef = useRef("");
  const interimRef = useRef("");
  const phaseRef = useRef<Phase>("ready");
  const idxRef = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  const mutedRef = useRef(false);
  const resumeRef = useRef(resume);
  const levelRef = useRef(level);
  const interviewerIdRef = useRef<InterviewerId>(interviewerId);
  const targetSchoolRef = useRef(targetSchool);
  const schoolBriefingRef = useRef<SchoolBriefing | null>(schoolBriefing);
  const modeRef = useRef(mode);
  const isGuestRef = useRef(isGuest);
  const followUpCountRef = useRef(0);
  const finishingRef = useRef(false);

  const hasStartedInputRef = useRef(false);
  const answerRemainingRef = useRef(NO_INPUT_TIMEOUT_SEC);
  const answerTotalSecRef = useRef(NO_INPUT_TIMEOUT_SEC);

  const interruptsUsedRef = useRef(0);
  const interruptCooldownRef = useRef(0);
  const interruptCheckInFlightRef = useRef(false);
  const lastInterruptCheckLenRef = useRef(0);
  const lastInterimCheckAtRef = useRef(0);
  const checksThisTurnRef = useRef(0);
  const fetchingMoreRef = useRef<Promise<InterviewQuestion[]> | null>(null);
  const sparkIdRef = useRef(1);

  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(
    null,
  );
  const speakHandleRef = useRef<{ cancel: () => void } | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const answerTimerRef = useRef<number | null>(null);
  const interruptDebounceRef = useRef<number | null>(null);
  const skipUsedRef = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);
  useEffect(() => {
    followUpCountRef.current = followUpCount;
  }, [followUpCount]);

  useEffect(() => {
    warmVoices();
    return () => {
      setSfxMuted(false);
    };
  }, []);

  const clearInterruptDebounce = useCallback(() => {
    if (interruptDebounceRef.current) {
      window.clearTimeout(interruptDebounceRef.current);
      interruptDebounceRef.current = null;
    }
  }, []);

  const clearAnswerTimer = useCallback(() => {
    if (answerTimerRef.current) {
      window.clearInterval(answerTimerRef.current);
      answerTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* noop */
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  const interruptAI = useCallback(() => {
    if (speakHandleRef.current) {
      speakHandleRef.current.cancel();
      speakHandleRef.current = null;
    }
    stopSpeaking();
    setAiSpeaking(false);
  }, []);

  const spawnPixelSparks = useCallback(() => {
    const batch: PixelSpark[] = [];
    const count = 3;
    for (let i = 0; i < count; i++) {
      const id = sparkIdRef.current++;
      batch.push({
        id,
        leftPct: 12 + Math.random() * 76,
        topPct: 20 + Math.random() * 60,
        dx: Math.round((Math.random() - 0.5) * 34),
        dy: Math.round(-12 - Math.random() * 24),
        color:
          PIXEL_COLORS[Math.floor(Math.random() * PIXEL_COLORS.length)] ??
          "#ffd700",
        size: Math.random() > 0.45 ? 6 : 4,
      });
    }
    setPixelSparks((prev) => [...prev.slice(-14), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setPixelSparks((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 380);
  }, []);

  const prefetchMoreQuestionsIfNeeded = useCallback((currentIndex: number) => {
    const m = modeRef.current;
    if (m.kind === "count") return null;
    if (m.kind === "timed" && sessionRemainingRef.current <= 8) return null;
    if (currentIndex < questionsRef.current.length - 2) return null;
    if (fetchingMoreRef.current) return fetchingMoreRef.current;

    const existingTexts = questionsRef.current.map((item) => item.text);
    const prevTurns: PreviousTurnContext[] = turnsRef.current
      .filter((t) => !t.skipped && t.transcript.trim().length > 0)
      .slice(-5)
      .map((t) => ({ question: t.question, answer: t.transcript }));
    const p = generateQuestions(
      levelRef.current,
      resumeRef.current,
      5,
      existingTexts,
      interviewerIdRef.current,
      prevTurns,
      targetSchoolRef.current,
      schoolBriefingRef.current,
    )
      .then(({ questions: more }) => {
        if (more.length > 0) {
          const existingKeys = new Set(
            questionsRef.current.map((item) => item.text.slice(0, 30)),
          );
          const unique = more.filter(
            (item) => !existingKeys.has(item.text.slice(0, 30)),
          );
          const toAdd = unique.length > 0 ? unique : more;
          const merged = [...questionsRef.current, ...toAdd];
          questionsRef.current = merged;
          setQuestions(merged);
          return toAdd;
        }
        return [];
      })
      .finally(() => {
        fetchingMoreRef.current = null;
      });

    fetchingMoreRef.current = p;
    return p;
  }, []);

  const applyStarDelta = useCallback((rawDelta: number, reason: string) => {
    const prev = starsRef.current;
    const next = Math.max(
      0,
      Math.min(5, Math.round((prev + rawDelta) * 100) / 100),
    );
    starsRef.current = next;
    setStars(next);
    if (next >= 5 && timeToFiveStarsSecRef.current === null) {
      timeToFiveStarsSecRef.current =
        Math.round(((Date.now() - interviewStartedAtRef.current) / 1000) * 10) /
        10;
    }

    if (rawDelta > 0) playStarUp();
    else if (rawDelta < 0) playStarDown();

    const id = toastIdRef.current++;
    setStarToast({ id, delta: rawDelta, reason });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setStarToast((cur) => (cur?.id === id ? null : cur));
    }, 2800);
  }, []);

  const commitTurn = useCallback(
    (skipped: boolean, interrupted: boolean, interruptedByAi = false) => {
      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;
      const combinedAnswer = `${transcriptRef.current}${
        interimRef.current
          ? (transcriptRef.current ? " " : "") + interimRef.current
          : ""
      }`.trim();

      const t: Turn = {
        questionId: cur.id,
        question: cur.text,
        difficulty: cur.difficulty,
        transcript: combinedAnswer,
        status: skipped ? "skipped" : "reviewing",
        skipped,
        interrupted,
        interruptedByAi,
        startedAt: Date.now(),
        endedAt: Date.now(),
      };
      setTurns((prev) => [...prev, t]);
      turnsRef.current = [...turnsRef.current, t];

      if (skipped || combinedAnswer.replace(/\s/g, "").length < 4) {
        applyStarDelta(-0.3, "답변 미응답 / 건너뜀");
      } else if (interruptedByAi) {
        applyStarDelta(-0.15, "면접관 중간 제지");
      } else {
        const schoolIssue = targetSchoolRef.current
          ? detectLocalSchoolClaimIssue(
              combinedAnswer,
              targetSchoolRef.current,
              schoolBriefingRef.current,
            )
          : null;
        if (schoolIssue) {
          applyStarDelta(-0.4, schoolIssue.shortToast);
        } else {
          const analysis = analyzeText(resumeRef.current);
          const s = scoreAnswer(combinedAnswer, cur.text, analysis);
          const schoolAccurate =
            targetSchoolRef.current &&
            isAccurateSchoolExplanation(
              combinedAnswer,
              targetSchoolRef.current,
              schoolBriefingRef.current,
            );
          if (schoolAccurate && s.total >= 60) {
            applyStarDelta(0.95, "학교 이해도 및 논리 우수!");
          } else if (s.total >= 80) {
            applyStarDelta(0.9, "구체적이고 설득력 있는 답변!");
          } else if (s.total >= 65) {
            applyStarDelta(0.55, "논리가 탄탄한 답변!");
          } else if (s.total >= 48) {
            applyStarDelta(0.25, "기본 방향 양호");
          } else {
            applyStarDelta(-0.25, "구체적 근거·사례 부족");
          }
        }
      }
    },
    [applyStarDelta],
  );

  // ---------- finish ----------
  const finishInterview = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhase("loading");
    phaseRef.current = "loading";
    if (countdownTimerRef.current)
      window.clearInterval(countdownTimerRef.current);
    stopListening();
    clearAnswerTimer();
    clearInterruptDebounce();
    interruptAI();
    const finalTurns = turnsRef.current;
    const answeredCount = finalTurns.filter(
      (t) => !t.skipped && t.transcript.trim().length > 0,
    ).length;
    const analysis = analyzeText(resumeRef.current);
    const fallbackQuestionScores = finalTurns.map((t) => ({
      question: t.question,
      score: t.skipped
        ? 0
        : scoreAnswer(t.transcript, t.question, analysis).total,
    }));
    const baseRunStats: InterviewRunStats = {
      answeredCount,
      totalQuestions: finalTurns.length,
      finalStars: starsRef.current,
      timeToFiveStarsSec: timeToFiveStarsSecRef.current,
      elapsedSec: Math.round(
        (Date.now() - interviewStartedAtRef.current) / 1000,
      ),
      interviewerId: interviewerIdRef.current,
      questionScores: fallbackQuestionScores,
    };
    const payload = finalTurns.map((t) => ({
      question: t.question,
      difficulty: t.difficulty,
      answer: t.transcript,
      skipped: t.skipped,
    }));
    try {
      const { feedback, source } = await generateFeedback(
        levelRef.current,
        resumeRef.current,
        payload,
        !isGuestRef.current,
        targetSchoolRef.current,
        schoolBriefingRef.current,
      );
      const aiQuestionScores = feedback.items.map((it) => ({
        question: it.question,
        score: it.skipped ? 0 : it.scores.total,
      }));
      onFinish(finalTurns, feedback, source, {
        ...baseRunStats,
        questionScores:
          aiQuestionScores.length > 0
            ? aiQuestionScores
            : fallbackQuestionScores,
      });
    } catch {
      onFinish(
        finalTurns,
        {
          overall: 0,
          strengths: [],
          improvements: [],
          advice: "피드백 생성 중 오류가 발생했습니다.",
          items: [],
        },
        "local",
        baseRunStats,
      );
    }
  }, [
    stopListening,
    clearAnswerTimer,
    clearInterruptDebounce,
    interruptAI,
    onFinish,
  ]);

  // Timed mode global countdown (pauses during initial 3s ready phase)
  useEffect(() => {
    if (mode.kind !== "timed") return;
    const id = window.setInterval(() => {
      if (
        finishingRef.current ||
        phaseRef.current === "loading" ||
        phaseRef.current === "ready"
      )
        return;
      sessionRemainingRef.current = Math.max(
        0,
        sessionRemainingRef.current - 1,
      );
      setSessionRemaining(sessionRemainingRef.current);
      if (sessionRemainingRef.current <= 0) {
        window.clearInterval(id);
        if (
          phaseRef.current === "answering" &&
          transcriptRef.current.trim().length > 0
        ) {
          commitTurn(false, true, false);
        }
        void finishInterview();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode.kind, commitTurn, finishInterview]);

  // ---------- question asking ----------
  const beginQuestion = useCallback(
    (qIndex: number) => {
      if (finishingRef.current) return;
      const question = questionsRef.current[qIndex];
      if (!question) return;

      void prefetchMoreQuestionsIfNeeded(qIndex);

      // Decrement interrupt cooldown on each new question after the interrupted one
      if (qIndex > 0 && interruptCooldownRef.current > 0) {
        interruptCooldownRef.current = Math.max(
          0,
          interruptCooldownRef.current - 1,
        );
      }

      setError(null);
      setInterruptBanner(null);
      interruptLockedRef.current = false;
      setInterruptLocked(false);
      setTranscript("");
      setInterim("");
      interimRef.current = "";
      setKeystrokeCount(0);
      setHasStartedInput(false);
      hasStartedInputRef.current = false;
      answerRemainingRef.current = NO_INPUT_TIMEOUT_SEC;
      answerTotalSecRef.current = NO_INPUT_TIMEOUT_SEC;
      setAnswerRemaining(NO_INPUT_TIMEOUT_SEC);
      setAnswerTotalSec(NO_INPUT_TIMEOUT_SEC);
      transcriptRef.current = "";
      skipUsedRef.current = false;
      lastInterruptCheckLenRef.current = 0;
      lastInterimCheckAtRef.current = 0;
      checksThisTurnRef.current = 0;
      interruptCheckInFlightRef.current = false;

      setPhase("asking");
      phaseRef.current = "asking";
      setAiSpeaking(true);
      const nextQ = questionsRef.current[qIndex + 1];
      if (nextQ && !mutedRef.current) void preloadVoice(nextQ.text);

      if (mutedRef.current || !ttsSupported()) {
        setAiSpeaking(false);
        window.setTimeout(() => beginThinking(qIndex, false), 600);
        return;
      }

      const intro =
        qIndex === 0
          ? `네, 반갑습니다. 긴장 너무 하지 마시고요, 편하게 이야기한다고 생각하세요. 그럼 시작해 볼게요. ${question.text}`
          : question.difficulty === "followup" &&
              question.reason !== "interrupt"
            ? `음, 방금 말씀하신 거요. ${question.text}`
            : question.text;

      speakHandleRef.current = speak(intro, {
        onStart: () => setAiSpeaking(true),
        onEnd: () => {
          setAiSpeaking(false);
          if (phaseRef.current === "asking") beginThinking(qIndex, false);
        },
        onError: () => {
          setAiSpeaking(false);
          if (phaseRef.current === "asking") beginThinking(qIndex, false);
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefetchMoreQuestionsIfNeeded],
  );

  const goNext = useCallback(async () => {
    if (finishingRef.current) return;
    setTranscript("");
    setInterim("");
    transcriptRef.current = "";
    clearAnswerTimer();
    clearInterruptDebounce();
    stopListening();

    if (modeRef.current.kind === "timed" && sessionRemainingRef.current <= 0) {
      void finishInterview();
      return;
    }

    const next = idxRef.current + 1;
    if (next >= questionsRef.current.length) {
      if (
        modeRef.current.kind === "unlimited" ||
        (modeRef.current.kind === "timed" && sessionRemainingRef.current > 5)
      ) {
        setPhase("loading");
        phaseRef.current = "loading";
        const pending =
          fetchingMoreRef.current ??
          prefetchMoreQuestionsIfNeeded(idxRef.current);
        if (pending) await pending;
      }
      if (next >= questionsRef.current.length) {
        void finishInterview();
        return;
      }
    }

    playNext();
    setIdx(next);
    idxRef.current = next;
    window.setTimeout(() => beginQuestion(next), 450);
  }, [
    clearAnswerTimer,
    clearInterruptDebounce,
    stopListening,
    prefetchMoreQuestionsIfNeeded,
    beginQuestion,
    finishInterview,
  ]);

  // ---------- mid-answer AI interrupt (0~2 times per interview, 2-question cooldown) ----------
  const triggerAiMidAnswerInterrupt = useCallback(
    (cutLine: string, followUpQuestion: string) => {
      if (phaseRef.current !== "answering" || finishingRef.current) return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;

      clearAnswerTimer();
      clearInterruptDebounce();
      // Abort mic & lock text input immediately so user sees and feels the cut-off
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          /* noop */
        }
        recognitionRef.current = null;
      }
      setListening(false);
      interruptLockedRef.current = true;
      setInterruptLocked(true);
      playInterruptAlert();

      interruptsUsedRef.current += 1;
      // Set to cooldown + 1 so the next 2 questions have cooldown 2 and 1, and 3rd question unlocks (0)
      interruptCooldownRef.current = INTERRUPT_COOLDOWN_QUESTIONS + 1;

      setInterruptBanner(cutLine);
      commitTurn(false, true, true);

      // Splice the sharp follow-up question directly next
      const fu: InterviewQuestion = {
        id: `int-${Date.now()}`,
        difficulty: "followup",
        reason: "interrupt",
        text: followUpQuestion,
      };
      const curIdx = idxRef.current;
      const newQueue = [...questionsRef.current];
      newQueue.splice(curIdx + 1, 0, fu);
      questionsRef.current = newQueue;
      setQuestions(newQueue);

      const proceed = () => {
        setAiSpeaking(false);
        interruptLockedRef.current = false;
        setInterruptLocked(false);
        setPhase("asking");
        phaseRef.current = "asking";
        void goNext();
      };

      const spokenCut = cutLine || "잠깐만요, 거기까지 듣겠습니다.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(spokenCut, {
          onEnd: () => window.setTimeout(proceed, 350),
          onError: () => window.setTimeout(proceed, 1200),
        });
      } else {
        window.setTimeout(proceed, 1500);
      }
    },
    [clearAnswerTimer, clearInterruptDebounce, commitTurn, goNext],
  );

  const runInterruptEvaluation = useCallback(
    async (textSnapshot: string) => {
      if (phaseRef.current !== "answering" || finishingRef.current) return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;
      if (interruptCheckInFlightRef.current) return;

      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;

      const compactLen = textSnapshot.replace(/\s/g, "").length;
      if (compactLen < 22 || compactLen - lastInterruptCheckLenRef.current < 16)
        return;
      if (checksThisTurnRef.current >= 3) return;

      lastInterruptCheckLenRef.current = compactLen;
      checksThisTurnRef.current += 1;
      interruptCheckInFlightRef.current = true;

      try {
        const res = await evaluateMidAnswerInterrupt({
          level: levelRef.current,
          question: cur.text,
          difficulty: cur.difficulty,
          partialAnswer: textSnapshot,
          resume: resumeRef.current,
          interviewerId: interviewerIdRef.current,
          targetSchool: targetSchoolRef.current,
          schoolBriefing: schoolBriefingRef.current,
        });
        if (
          res.shouldInterrupt &&
          res.followUpQuestion &&
          phaseRef.current === "answering" &&
          interruptsUsedRef.current < MAX_INTERRUPTS &&
          interruptCooldownRef.current === 0
        ) {
          triggerAiMidAnswerInterrupt(res.cutLine, res.followUpQuestion);
        }
      } finally {
        interruptCheckInFlightRef.current = false;
      }
    },
    [triggerAiMidAnswerInterrupt],
  );

  const scheduleInterruptCheck = useCallback(
    (latestText: string) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;

      const compactLen = latestText.replace(/\s/g, "").length;
      if (compactLen < 22) return;

      if (
        compactLen >= 52 &&
        compactLen - lastInterruptCheckLenRef.current >= 18
      ) {
        clearInterruptDebounce();
        void runInterruptEvaluation(latestText);
        return;
      }

      clearInterruptDebounce();
      interruptDebounceRef.current = window.setTimeout(() => {
        if (phaseRef.current === "answering") {
          const snapshot = `${transcriptRef.current}${
            interimRef.current
              ? (transcriptRef.current ? " " : "") + interimRef.current
              : ""
          }`.trim();
          void runInterruptEvaluation(snapshot);
        }
      }, 950);
    },
    [clearInterruptDebounce, runInterruptEvaluation],
  );

  const markInputActivity = useCallback(() => {
    if (!hasStartedInputRef.current) {
      hasStartedInputRef.current = true;
      setHasStartedInput(true);
      answerTotalSecRef.current = answerLimitSec;
      answerRemainingRef.current = answerLimitSec;
      setAnswerTotalSec(answerLimitSec);
      setAnswerRemaining(answerLimitSec);
    }
  }, [answerLimitSec]);

  // ---------- thinking countdown (2s) ----------
  const beginThinking = useCallback(
    (qIndex: number, interrupted: boolean) => {
      if (finishingRef.current) return;
      setPhase("thinking");
      phaseRef.current = "thinking";
      setCountdown(THINK_SECONDS);
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      let n = THINK_SECONDS;
      countdownTimerRef.current = window.setInterval(() => {
        n -= 1;
        setCountdown(n);
        if (n > 0) playCountdownBeep(n <= 1);
        if (n <= 0) {
          if (countdownTimerRef.current)
            window.clearInterval(countdownTimerRef.current);
          beginAnswering(qIndex, interrupted);
        }
      }, 1000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // ---------- mic listening ----------
  const startListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* noop */
      }
    }
    setListening(true);
    const rec = startRecognition({
      onResult: (text, isFinal) => {
        if (interruptLockedRef.current || phaseRef.current !== "answering") {
          return;
        }
        if (text.trim().length > 0) {
          markInputActivity();
          setTypingPulseKey((k) => k + 1);
          setKeystrokeCount((c) => c + 1);
          spawnPixelSparks();
        }
        if (isFinal) {
          const nextText = transcriptRef.current
            ? transcriptRef.current + " " + text
            : text;
          transcriptRef.current = nextText;
          interimRef.current = "";
          setTranscript(nextText);
          setInterim("");
          scheduleInterruptCheck(nextText);
        } else {
          interimRef.current = text;
          setInterim(text);
          const combined = transcriptRef.current
            ? transcriptRef.current + " " + text
            : text;
          const now = Date.now();
          if (now - lastInterimCheckAtRef.current > 1100) {
            lastInterimCheckAtRef.current = now;
            scheduleInterruptCheck(combined);
          }
        }
      },
      onError: (err) => {
        if (err === "not-supported") return;
        if (err === "no-speech") return;
        if (err === "not-allowed" || err === "service-not-allowed") {
          setError(
            "마이크 권한이 거부되었습니다. 키보드로 답변할 수 있습니다.",
          );
          setListening(false);
        }
      },
      onEnd: () => {
        setListening(false);
        if (
          phaseRef.current === "answering" &&
          useMic &&
          !mutedRef.current &&
          !interruptLockedRef.current
        ) {
          window.setTimeout(() => {
            if (
              phaseRef.current === "answering" &&
              !interruptLockedRef.current
            ) {
              startListening();
            }
          }, 250);
        }
      },
    });
    recognitionRef.current = rec;
  }, [useMic, markInputActivity, scheduleInterruptCheck, spawnPixelSparks]);

  // ---------- silence / user skip cut-in ----------
  const aiCutIn = useCallback(
    (reason: "silence" | "user") => {
      if (finishingRef.current) return;
      clearAnswerTimer();
      clearInterruptDebounce();
      stopListening();
      const cutLine =
        reason === "silence"
          ? "네, 괜찮아요. 그럼 다음 질문으로 넘어가 볼게요."
          : "네, 알겠습니다. 거기까지 듣죠. 다음 질문 할게요.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(cutLine, {
          onEnd: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            void goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            void goNext();
          },
        });
      } else {
        commitTurn(true, reason === "user");
        void goNext();
      }
    },
    [
      clearAnswerTimer,
      clearInterruptDebounce,
      stopListening,
      commitTurn,
      goNext,
    ],
  );

  // ---------- submit answer ----------
  const handleSubmitAnswer = useCallback(async () => {
    if (
      phaseRef.current !== "answering" ||
      finishingRef.current ||
      interruptLockedRef.current
    ) {
      return;
    }
    const text = transcriptRef.current.trim();
    if (!text) {
      playClick();
      aiCutIn("silence");
      return;
    }

    playConfirm();
    clearAnswerTimer();
    clearInterruptDebounce();
    stopListening();
    commitTurn(false, false);

    const curIdx = idxRef.current;
    const cur = questionsRef.current[curIdx];
    const compactLen = text.replace(/\s/g, "").length;

    if (cur && followUpCountRef.current < maxFollowUps && compactLen >= 10) {
      setPhase("reviewing");
      phaseRef.current = "reviewing";
      try {
        const prevTurns: PreviousTurnContext[] = turnsRef.current
          .filter((t) => !t.skipped && t.transcript.trim().length > 0)
          .slice(-5)
          .map((t) => ({ question: t.question, answer: t.transcript }));
        const fu = await generateFollowUp({
          question: cur.text,
          answer: text,
          resume: resumeRef.current,
          level: levelRef.current,
          difficulty: cur.difficulty,
          turnIndex: turnsRef.current.length,
          interviewerId: interviewerIdRef.current,
          previousTurns: prevTurns,
          targetSchool: targetSchoolRef.current,
          schoolBriefing: schoolBriefingRef.current,
        });
        if (fu) {
          const newQueue = [...questionsRef.current];
          newQueue.splice(curIdx + 1, 0, fu);
          questionsRef.current = newQueue;
          setQuestions(newQueue);
          setFollowUpCount((c) => c + 1);
          followUpCountRef.current += 1;
        }
      } catch {
        /* continue without follow-up */
      }
    }

    void goNext();
  }, [
    clearAnswerTimer,
    clearInterruptDebounce,
    stopListening,
    commitTurn,
    goNext,
    aiCutIn,
    maxFollowUps,
  ]);

  const startAnsweringTimer = useCallback(() => {
    clearAnswerTimer();
    answerTimerRef.current = window.setInterval(() => {
      if (phaseRef.current !== "answering" || finishingRef.current) {
        clearAnswerTimer();
        return;
      }
      const next = Math.max(0, answerRemainingRef.current - 1);
      answerRemainingRef.current = next;
      setAnswerRemaining(next);
      if (next > 0 && next <= 3) {
        playCountdownBeep(next === 1);
      }
      if (next <= 0) {
        clearAnswerTimer();
        if (!hasStartedInputRef.current) {
          aiCutIn("silence");
        } else {
          void handleSubmitAnswer();
        }
      }
    }, 1000);
  }, [clearAnswerTimer, aiCutIn, handleSubmitAnswer]);

  const beginAnswering = useCallback(
    (_qIndex: number, _interrupted: boolean) => {
      if (finishingRef.current) return;
      setPhase("answering");
      phaseRef.current = "answering";
      hasStartedInputRef.current = false;
      setHasStartedInput(false);
      answerTotalSecRef.current = NO_INPUT_TIMEOUT_SEC;
      answerRemainingRef.current = NO_INPUT_TIMEOUT_SEC;
      setAnswerTotalSec(NO_INPUT_TIMEOUT_SEC);
      setAnswerRemaining(NO_INPUT_TIMEOUT_SEC);
      startAnsweringTimer();
      if (useMic && sttSupported()) {
        startListening();
      }
    },
    [useMic, startAnsweringTimer, startListening],
  );

  // ---------- user actions ----------
  const handleSkip = useCallback(() => {
    if (skipUsedRef.current || interruptLockedRef.current) return;
    playClick();
    skipUsedRef.current = true;
    if (phaseRef.current === "asking") {
      interruptAI();
    }
    aiCutIn("user");
  }, [interruptAI, aiCutIn]);

  const handleInterrupt = useCallback(() => {
    if (phaseRef.current !== "asking") return;
    playClick();
    interruptAI();
    beginThinking(idxRef.current, true);
  }, [interruptAI, beginThinking]);

  const handleManualFinishEarly = useCallback(() => {
    if (finishingRef.current) return;
    playConfirm();
    if (
      phaseRef.current === "answering" &&
      transcriptRef.current.trim().length > 0
    ) {
      commitTurn(false, true, false);
    }
    void finishInterview();
  }, [commitTurn, finishInterview]);

  const handleThrowBanana = useCallback(async () => {
    if (bananaCount <= 0 || bananaBusyRef.current || finishingRef.current)
      return;
    if (
      phaseRef.current !== "asking" &&
      phaseRef.current !== "thinking" &&
      phaseRef.current !== "answering"
    ) {
      return;
    }
    bananaBusyRef.current = true;
    playBananaThrow();
    if (countdownTimerRef.current)
      window.clearInterval(countdownTimerRef.current);
    clearAnswerTimer();
    clearInterruptDebounce();
    stopListening();
    interruptAI();
    interruptLockedRef.current = false;
    setInterruptLocked(false);

    setBananaCount((c) => Math.max(0, c - 1));
    void consumeBananaApi();
    setBananaBanner(
      "🍌 쓱—! 던진 바나나에 면접관이 미끄러져 질문을 잊어버렸습니다!",
    );
    applyStarDelta(0.5, "전설의 바나나 이스터에그!");

    const cur = questionsRef.current[idxRef.current];
    if (cur) {
      const bananaTurn: Turn = {
        questionId: cur.id,
        question: cur.text,
        difficulty: cur.difficulty,
        transcript: "(🍌 바나나 투척으로 위기 모면!)",
        status: "reviewing",
        skipped: false,
        interrupted: true,
        interruptedByAi: false,
        startedAt: Date.now(),
        endedAt: Date.now(),
      };
      setTurns((prev) => [...prev, bananaTurn]);
      turnsRef.current = [...turnsRef.current, bananaTurn];
    }

    window.setTimeout(() => {
      setBananaBanner(null);
      bananaBusyRef.current = false;
      void goNext();
    }, 1550);
  }, [
    bananaCount,
    clearAnswerTimer,
    clearInterruptDebounce,
    stopListening,
    interruptAI,
    applyStarDelta,
    goNext,
  ]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      setSfxMuted(next);
      if (next) interruptAI();
      else playClick();
      return next;
    });
  }, [interruptAI]);

  useEffect(() => {
    if (questionsRef.current.length === 0) return;
    if (questionsRef.current[0]) {
      void preloadVoice(questionsRef.current[0].text);
    }
    setPhase("ready");
    phaseRef.current = "ready";
    setReadyCountdown(READY_SECONDS);
    playCountdownBeep(false);

    let rem = READY_SECONDS;
    const readyTimer = window.setInterval(() => {
      rem -= 1;
      if (rem > 0) {
        setReadyCountdown(rem);
        playCountdownBeep(rem === 1);
      } else {
        window.clearInterval(readyTimer);
        interviewStartedAtRef.current = Date.now();
        beginQuestion(0);
      }
    }, 1000);

    return () => {
      window.clearInterval(readyTimer);
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      clearAnswerTimer();
      clearInterruptDebounce();
      stopListening();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progressPct =
    mode.kind === "timed" && initialSessionSec > 0
      ? ((initialSessionSec - sessionRemaining) / initialSessionSec) * 100
      : mode.kind === "unlimited"
        ? 100
        : questions.length
          ? ((idx + 1) / questions.length) * 100
          : 0;

  const difficultyLabel: Record<string, string> = {
    warmup: "준비",
    core: "핵심",
    pressure: "압박",
    followup: "꼬리",
  };
  const difficultyColor: Record<string, string> = {
    warmup: "border-[#34d399] text-[#34d399]",
    core: "border-[#60a5fa] text-[#60a5fa]",
    pressure: "border-[#ff4757] text-[#ff4757]",
    followup: "border-[#c084fc] text-[#c084fc]",
  };

  // Think ring color
  const urgency = Math.max(0, THINK_SECONDS - countdown);
  const timerR = Math.min(255, 210 + urgency * 20);
  const timerG = Math.max(40, 120 - urgency * 40);
  const timerB = Math.max(40, 80 - urgency * 20);
  const timerBorder = `rgb(${timerR}, ${timerG}, ${timerB})`;
  const timerGlow =
    urgency >= 1
      ? `0 0 ${6 + urgency * 6}px rgba(255, 71, 87, ${0.35 + urgency * 0.2})`
      : "none";
  const timerScale = 1 + urgency * 0.05;

  // Full-screen crimson pressure tint as timer goes down
  let redAlpha = 0;
  let vignetteAlpha = 0;
  if (phase === "thinking") {
    const p = Math.min(
      1,
      Math.max(0, (THINK_SECONDS - countdown) / THINK_SECONDS),
    );
    redAlpha = 0.06 + p * 0.16;
    vignetteAlpha = 0.16 + p * 0.25;
  } else if (phase === "answering") {
    const p =
      answerTotalSec > 0
        ? Math.min(
            1,
            Math.max(0, (answerTotalSec - answerRemaining) / answerTotalSec),
          )
        : 0;
    redAlpha = hasStartedInput ? 0.03 + p * 0.26 : 0.08 + p * 0.24;
    vignetteAlpha = hasStartedInput ? 0.1 + p * 0.45 : 0.18 + p * 0.4;
  }

  let expression: InterviewerExpression = "neutral";
  if (bananaBanner) {
    expression = "strict";
  } else if (interruptBanner || interruptLocked) {
    expression = "strict";
  } else if (phase === "reviewing") {
    expression = "skeptical";
  } else if (phase === "thinking" || phase === "answering") {
    expression =
      interviewerId === "warm_mentor" && transcript.trim().length > 25
        ? "impressed"
        : "listening";
  } else if (interviewerId === "warm_mentor") {
    expression = "warm";
  } else if (interviewerId === "strict_officer") {
    expression = "skeptical";
  } else {
    expression = "strict";
  }

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Full-screen red tint overlay as timer drops */}
      <div
        className="pointer-events-none fixed inset-0 z-20 transition-all duration-500"
        style={{
          backgroundColor: `rgba(220, 38, 38, ${redAlpha.toFixed(3)})`,
          boxShadow:
            vignetteAlpha > 0
              ? `inset 0 0 ${Math.round(60 + vignetteAlpha * 180)}px rgba(220, 38, 38, ${vignetteAlpha.toFixed(3)})`
              : "none",
        }}
      />

      <header className="border-b-2 border-[#7d98e0] bg-[#293d78]/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => {
                  playClick();
                  onExit();
                }}
                className="font-kr text-sm text-[#dce7ff] hover:text-[#ffffff]"
              >
                ◀ 나가기
              </button>
              <span className="text-[#7d98e0]">|</span>
              {mode.kind === "unlimited" ? (
                <span className="font-pixel text-xs text-[#6ee7b7] flex items-center gap-1.5">
                  <InfinityIcon className="w-4 h-4" /> Q{idx + 1}
                </span>
              ) : (
                <span className="font-pixel text-xs text-[#ffd700]">
                  {idx + 1}/{questions.length}
                </span>
              )}
              {mode.kind === "timed" && (
                <span
                  className={`pixel-tag flex items-center gap-1 ${
                    sessionRemaining <= 30
                      ? "border-[#ff6b8b] text-[#ff9eb3]"
                      : "border-[#ffd700] text-[#ffd700]"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {formatMMSS(sessionRemaining)}
                </span>
              )}
              {followUpCount > 0 && (
                <span className="text-xs text-[#e9d5ff] flex items-center gap-1 ml-1 font-kr">
                  <MessageCircleMore className="w-3.5 h-3.5" />
                  꼬리 {followUpCount}
                </span>
              )}
              {isGuest && (
                <span className="pixel-tag border-[#b8ccff] text-[#dce7ff] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> GUEST
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* 5.00 Fractional Star Gauge */}
              <div
                className="flex items-center gap-1.5 border-2 border-[#ffd700]/85 bg-[#24366b] px-2.5 py-1"
                title="면접 별 포인트 (5점 만점)"
              >
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <FractionalPixelStar
                      key={i}
                      fillRatio={Math.max(0, Math.min(1, stars - i))}
                      className="w-3.5 h-3.5"
                    />
                  ))}
                </div>
                <span className="font-pixel text-[10px] text-[#ffd700]">
                  {stars.toFixed(2)}
                </span>
              </div>
              {bananaCount > 0 &&
                (phase === "asking" ||
                  phase === "thinking" ||
                  phase === "answering") && (
                  <button
                    type="button"
                    onClick={() => void handleThrowBanana()}
                    className="pixel-btn-primary px-2.5 py-1 text-xs flex items-center gap-1.5"
                    title="면접관에게 바나나를 던져 이 질문을 즉시 넘깁니다!"
                  >
                    <PixelBanana className="w-4 h-4" />
                    던지기 (x{bananaCount})
                  </button>
                )}
              <SocialHubHeaderButton isGuest={isGuest} compact />
              <ApiKeyHeaderButton compact />
              {(mode.kind === "unlimited" ||
                (mode.kind === "timed" && turns.length > 0)) && (
                <button
                  onClick={handleManualFinishEarly}
                  className="pixel-btn-primary px-3 py-1.5 text-xs flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  면접 종료 · 결과
                </button>
              )}
              <button
                onClick={toggleMute}
                className="pixel-btn p-2"
                title={muted ? "음성 및 효과음 켜기" : "음성 및 효과음 끄기"}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#ffd700]" />
                )}
              </button>
            </div>
          </div>
          <div className="mt-2 h-2.5 bg-[#24366b] border-2 border-[#7d98e0] overflow-hidden">
            <div
              className="h-full bg-[#ffd700] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {/* Game-style Star Delta Toast Popup */}
      {starToast && (
        <div
          key={starToast.id}
          className="fixed top-24 right-4 sm:right-8 z-40 pointer-events-none animate-fade-in-up"
        >
          <div
            className={`px-4 py-2.5 border-2 shadow-[4px_4px_0px_#162047] flex items-center gap-2 ${
              starToast.delta > 0
                ? "border-[#34d399] bg-[#1e5953] text-[#6ee7b7]"
                : "border-[#ff6b8b] bg-[#5c2749] text-[#ff9eb3] animate-interrupt-shake"
            }`}
          >
            <span className="font-pixel text-xs">
              {starToast.delta > 0
                ? `★ +${starToast.delta.toFixed(2)}점 추가!`
                : `▼ ${starToast.delta.toFixed(2)}점 감점!`}
            </span>
            <span className="font-kr text-xs font-bold text-[#ffffff]">
              {starToast.reason}
            </span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 flex flex-col gap-3 relative z-10">
        {phase === "loading" ? (
          <div className="pixel-box p-12 flex-1 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-9 h-9 animate-pixel-blink text-[#ffd700]" />
            <p className="font-pixel text-sm text-[#ffd700]">INTERVIEW END</p>
            <p className="font-kr text-sm text-[#dce7ff]">피드백 분석 중…</p>
          </div>
        ) : (
          <PixelFirstPersonStage
            interviewerId={interviewerId}
            roleTitle={interviewerMeta.roleTitle}
            expression={expression}
            speaking={aiSpeaking}
            listening={phase === "answering" && !interruptLocked}
            interrupted={Boolean(interruptBanner) || interruptLocked}
            bananaSlipped={Boolean(bananaBanner)}
            phase={phase}
            readyCountdown={readyCountdown}
            questionText={q?.text ?? ""}
            questionKey={q?.id ?? "q"}
            difficultyLabel={difficultyLabel[q?.difficulty ?? "core"] ?? "핵심"}
            difficultyColorClass={
              difficultyColor[q?.difficulty ?? "core"] ??
              "border-[#60a5fa] text-[#60a5fa]"
            }
            questionReason={q?.reason ?? null}
            canInterruptAi={
              phase === "asking" && aiSpeaking && !interruptBanner
            }
            onInterruptAi={handleInterrupt}
            thinkCountdown={countdown}
            thinkSeconds={THINK_SECONDS}
            transcript={transcript}
            interim={interim}
            useMic={useMic}
            hasStartedInput={hasStartedInput}
            answerRemaining={answerRemaining}
            answerTotalSec={answerTotalSec}
            typingPulseKey={typingPulseKey}
            keystrokeCount={keystrokeCount}
            pixelSparks={pixelSparks}
            interruptLocked={interruptLocked}
            interruptBanner={interruptBanner}
            bananaBanner={bananaBanner}
            targetSchool={targetSchool}
          />
        )}

        {/* Compact Bottom Input & Action Dock during answering */}
        {phase === "answering" && (
          <div className="pixel-box p-3 sm:p-4 space-y-2.5 animate-fade-in-up">
            <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
              <div className="flex-1 relative">
                <input
                  value={transcript}
                  disabled={interruptLocked}
                  onChange={(e) => {
                    if (interruptLocked) return;
                    const val = e.target.value;
                    setTranscript(val);
                    transcriptRef.current = val;
                    if (val.trim().length > 0) {
                      markInputActivity();
                    }
                    playTick();
                    setTypingPulseKey((k) => k + 1);
                    setKeystrokeCount((c) => c + 1);
                    spawnPixelSparks();
                    scheduleInterruptCheck(val);
                  }}
                  onKeyDown={(e) => {
                    if (interruptLocked) return;
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      if (transcriptRef.current.trim().length > 0) {
                        void handleSubmitAnswer();
                      }
                    }
                  }}
                  placeholder={
                    interruptLocked
                      ? "AI 면접관이 발언을 끊어 입력이 차단되었습니다."
                      : useMic
                        ? "마이크로 말하거나 여기에 키보드로 입력해 주세요… (Enter 완료)"
                        : "여기에 답변을 키보드로 입력하세요… (Enter 완료)"
                  }
                  className="pixel-input w-full px-3.5 py-2.5 font-kr text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => void handleSubmitAnswer()}
                  disabled={interruptLocked}
                  className="pixel-btn-primary px-4 py-2.5 text-xs"
                >
                  답변 완료 →
                </button>
                <button
                  onClick={handleSkip}
                  className="pixel-btn px-3.5 py-2.5 text-xs flex items-center gap-1.5"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  넘어가기
                </button>
                {useMic && (
                  <button
                    onClick={() => {
                      if (interruptLocked) return;
                      playClick();
                      if (listening) stopListening();
                      else startListening();
                    }}
                    disabled={interruptLocked}
                    className="pixel-btn px-3.5 py-2.5 text-xs flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {listening ? (
                      <>
                        <Square className="w-3.5 h-3.5 text-[#ff6b8b]" />
                        마이크 중지
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-[#ffd700]" />
                        마이크 다시
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="border-2 border-[#ffd700] bg-[#24366b] text-[#ffd700] px-4 py-2.5 text-sm flex items-center gap-2 font-kr">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {turns.length > 0 && phase !== "loading" && (
          <details className="pixel-box">
            <summary
              onClick={() => playClick()}
              className="cursor-pointer px-4 py-2.5 text-xs text-[#dce7ff] select-none font-kr font-bold"
            >
              이전 답변 기록 보기 ({turns.length})
            </summary>
            <div className="px-4 pb-4 space-y-2.5">
              {turns.map((t, i) => (
                <div
                  key={i}
                  className="border-2 border-[#7d98e0]/60 bg-[#24366b] px-3 py-2"
                >
                  <p className="text-xs text-[#b8ccff] mb-0.5 font-kr">
                    Q{i + 1}. {difficultyLabel[t.difficulty] ?? t.difficulty}
                    {t.skipped && (
                      <span className="text-[#ff9eb3] ml-2">· 넘어감</span>
                    )}
                    {t.interruptedByAi && (
                      <span className="text-[#ff9eb3] ml-2">· 면접관 개입</span>
                    )}
                    {t.interrupted && !t.interruptedByAi && (
                      <span className="text-[#ffd700] ml-2">· 중단됨</span>
                    )}
                  </p>
                  <p className="font-kr text-sm text-[#ffffff]">{t.question}</p>
                  <p className="font-kr text-sm text-[#dce7ff] mt-1">
                    → {t.transcript || "(답변 없음)"}
                  </p>
                </div>
              ))}
            </div>
          </details>
        )}
      </main>
    </div>
  );
}
