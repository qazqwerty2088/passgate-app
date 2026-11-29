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
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  Turn,
} from "@/lib/passgate/types";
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
import {
  playClick,
  playConfirm,
  playCountdownBeep,
  playInterruptAlert,
  playNext,
  playTick,
  setSfxMuted,
} from "@/lib/passgate/sfx";

type Props = {
  level: InterviewLevel;
  resume: string;
  useMic: boolean;
  mode: InterviewMode;
  questions: InterviewQuestion[];
  isGuest: boolean;
  onFinish: (
    turns: Turn[],
    feedback: FeedbackSummary,
    source: "ai" | "local",
  ) => void;
  onExit: () => void;
};

type Phase = "asking" | "thinking" | "answering" | "reviewing" | "loading";

type PixelSpark = {
  id: number;
  leftPct: number;
  topPct: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
};

const THINK_SECONDS = 2;
const NO_INPUT_TIMEOUT_SEC = 5;
const MAX_INTERRUPTS = 2;
const INTERRUPT_COOLDOWN_QUESTIONS = 2;
const MAX_FOLLOW_UPS = 3;
const PIXEL_COLORS = ["#ffd700", "#34d399", "#60a5fa", "#ffffff"];

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function InterviewScreen({
  level,
  resume,
  useMic,
  mode,
  questions: initialQuestions,
  isGuest,
  onFinish,
  onExit,
}: Props) {
  const answerLimitSec = useMic ? 45 : 60;

  const [questions, setQuestions] =
    useState<InterviewQuestion[]>(initialQuestions);
  const questionsRef = useRef<InterviewQuestion[]>(initialQuestions);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("asking");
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

  // Pixel typing visual feedback
  const [typingPulseKey, setTypingPulseKey] = useState(0);
  const [keystrokeCount, setKeystrokeCount] = useState(0);
  const [pixelSparks, setPixelSparks] = useState<PixelSpark[]>([]);

  const q = questions[idx];

  const transcriptRef = useRef("");
  const phaseRef = useRef<Phase>("asking");
  const idxRef = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  const mutedRef = useRef(false);
  const resumeRef = useRef(resume);
  const levelRef = useRef(level);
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
    const p = generateQuestions(
      levelRef.current,
      resumeRef.current,
      5,
      existingTexts,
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

  const commitTurn = useCallback(
    (skipped: boolean, interrupted: boolean, interruptedByAi = false) => {
      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;
      const t: Turn = {
        questionId: cur.id,
        question: cur.text,
        difficulty: cur.difficulty,
        transcript: transcriptRef.current.trim(),
        status: skipped ? "skipped" : "reviewing",
        skipped,
        interrupted,
        interruptedByAi,
        startedAt: Date.now(),
        endedAt: Date.now(),
      };
      setTurns((prev) => [...prev, t]);
      turnsRef.current = [...turnsRef.current, t];
    },
    [],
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
      );
      onFinish(finalTurns, feedback, source);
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
      );
    }
  }, [
    stopListening,
    clearAnswerTimer,
    clearInterruptDebounce,
    interruptAI,
    onFinish,
  ]);

  // Timed mode global countdown
  useEffect(() => {
    if (mode.kind !== "timed") return;
    const id = window.setInterval(() => {
      if (finishingRef.current || phaseRef.current === "loading") return;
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
      setTranscript("");
      setInterim("");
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
      stopListening();
      playInterruptAlert();

      interruptsUsedRef.current += 1;
      // Set to cooldown + 1 so the next 2 questions have cooldown 2 and 1, and 3rd question unlocks (0)
      interruptCooldownRef.current = INTERRUPT_COOLDOWN_QUESTIONS + 1;

      setInterruptBanner(cutLine);
      setPhase("asking");
      phaseRef.current = "asking";

      // Commit partial answer as interrupted by AI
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

      const spokenCut = cutLine || "잠깐만요, 거기까지 듣겠습니다.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(spokenCut, {
          onEnd: () => {
            setAiSpeaking(false);
            void goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            void goNext();
          },
        });
      } else {
        window.setTimeout(() => void goNext(), 1100);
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
      if (compactLen < 38 || compactLen - lastInterruptCheckLenRef.current < 24)
        return;
      if (checksThisTurnRef.current >= 2) return;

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
      if (compactLen < 38) return;

      if (
        compactLen >= 82 &&
        compactLen - lastInterruptCheckLenRef.current >= 26
      ) {
        clearInterruptDebounce();
        void runInterruptEvaluation(latestText);
        return;
      }

      clearInterruptDebounce();
      interruptDebounceRef.current = window.setTimeout(() => {
        if (phaseRef.current === "answering") {
          void runInterruptEvaluation(transcriptRef.current);
        }
      }, 1300);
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
        if (text.trim().length > 0) {
          markInputActivity();
        }
        if (isFinal) {
          const nextText = transcriptRef.current
            ? transcriptRef.current + " " + text
            : text;
          transcriptRef.current = nextText;
          setTranscript(nextText);
          setInterim("");
          scheduleInterruptCheck(nextText);
        } else {
          setInterim(text);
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
        if (phaseRef.current === "answering" && useMic && !mutedRef.current) {
          window.setTimeout(() => {
            if (phaseRef.current === "answering") startListening();
          }, 250);
        }
      },
    });
    recognitionRef.current = rec;
  }, [useMic, markInputActivity, scheduleInterruptCheck]);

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
    if (phaseRef.current !== "answering" || finishingRef.current) return;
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

    if (cur && followUpCountRef.current < MAX_FOLLOW_UPS && compactLen >= 10) {
      setPhase("reviewing");
      phaseRef.current = "reviewing";
      try {
        const fu = await generateFollowUp({
          question: cur.text,
          answer: text,
          resume: resumeRef.current,
          level: levelRef.current,
          difficulty: cur.difficulty,
          turnIndex: turnsRef.current.length,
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
    if (skipUsedRef.current) return;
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
    if (questionsRef.current.length > 0) {
      beginQuestion(0);
    }
    return () => {
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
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

  const answerPct =
    answerTotalSec > 0
      ? Math.max(0, (answerRemaining / answerTotalSec) * 100)
      : 0;
  const answerUrgent =
    answerRemaining <= 3 || (!hasStartedInput && answerRemaining <= 3);
  const answerWarn = !answerUrgent && answerPct <= 40;
  const ledActiveCount = Math.min(
    10,
    keystrokeCount % 11 === 0 && keystrokeCount > 0 ? 10 : keystrokeCount % 11,
  );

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

      <header className="border-b-2 border-[#333] bg-[#1a1a2e]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => {
                  playClick();
                  onExit();
                }}
                className="font-kr text-sm text-[#909090] hover:text-[#e0e0e0]"
              >
                ◀ 나가기
              </button>
              <span className="text-[#444]">|</span>
              {mode.kind === "unlimited" ? (
                <span className="font-pixel text-xs text-[#34d399] flex items-center gap-1.5">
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
                      ? "border-[#ff4757] text-[#ff4757]"
                      : "border-[#ffd700] text-[#ffd700]"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {formatMMSS(sessionRemaining)}
                </span>
              )}
              {followUpCount > 0 && (
                <span className="text-xs text-[#c084fc] flex items-center gap-1 ml-1 font-kr">
                  <MessageCircleMore className="w-3.5 h-3.5" />
                  꼬리 {followUpCount}
                </span>
              )}
              {isGuest && (
                <span className="pixel-tag border-[#707070] text-[#909090] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> GUEST
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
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
          <div className="mt-3 h-3 bg-[#0d1b3e] border-2 border-[#333] overflow-hidden">
            <div
              className="h-full bg-[#ffd700] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-6 relative z-10">
        {/* AI mid-answer interrupt flash */}
        {interruptBanner && (
          <div className="border-2 border-[#ff4757] bg-[#ff4757]/15 px-5 py-4 flex items-center gap-3 animate-interrupt-shake">
            <Zap className="w-5 h-5 text-[#ff4757] shrink-0" />
            <div>
              <p className="font-pixel text-[11px] text-[#ff4757]">
                INTERVIEWER INTERRUPT!
              </p>
              <p className="font-kr text-sm text-[#ffd6da] mt-1">
                “{interruptBanner}”
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 flex-wrap">
          <span
            className={`pixel-tag ${difficultyColor[q?.difficulty ?? "core"]}`}
          >
            {difficultyLabel[q?.difficulty ?? "core"]}
          </span>
          {q?.reason === "off_topic" && (
            <span className="text-xs text-[#ff8a93] font-kr">
              · 동문서답 추궁
            </span>
          )}
          {q?.reason === "abstract" && (
            <span className="text-xs text-[#ffd700] font-kr">
              · 구체성 검증
            </span>
          )}
          {q?.reason === "interrupt" && (
            <span className="text-xs text-[#ff4757] font-kr">
              · 중간 개입 질문
            </span>
          )}
          {phase === "asking" && aiSpeaking && (
            <span className="text-xs text-[#a0a0a0] flex items-center gap-1.5 font-kr">
              <span className="w-2 h-2 bg-[#ffd700] animate-pixel-blink" />
              질문 읽는 중
            </span>
          )}
          {phase === "thinking" && (
            <span className="text-xs text-[#ff4757] flex items-center gap-1.5 font-kr">
              <Timer className="w-3.5 h-3.5" />
              THINK…
            </span>
          )}
          {phase === "answering" && (
            <span className="text-xs text-[#34d399] flex items-center gap-1.5 font-kr">
              {useMic ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <Keyboard className="w-3.5 h-3.5" />
              )}
              {useMic ? "ANSWER" : "TYPING MODE"}
            </span>
          )}
          {phase === "reviewing" && (
            <span className="text-xs text-[#c084fc] flex items-center gap-1.5 font-kr">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              답변 검토 중…
            </span>
          )}
        </div>

        {/* Question card */}
        <div className="pixel-box p-6 md:p-8">
          <p className="font-pixel text-[10px] text-[#707070] mb-3">
            INTERVIEWER
          </p>
          <p
            key={q?.id}
            className="font-kr text-xl md:text-2xl font-bold leading-snug animate-fade-in-up"
          >
            {q?.text}
          </p>

          {phase === "asking" && aiSpeaking && !interruptBanner && (
            <button
              onClick={handleInterrupt}
              className="pixel-btn mt-6 inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <Hand className="w-4 h-4 text-[#ffd700]" />
              끊고 답하기
            </button>
          )}
        </div>

        {/* Thinking countdown (2 seconds, clean without sub-description) */}
        {phase === "thinking" && (
          <div
            className="border-2 bg-[#16213e] p-5 flex items-center gap-5 transition-all duration-500"
            style={{
              borderColor: timerBorder,
              boxShadow: timerGlow,
            }}
          >
            <div
              className="relative w-16 h-16 shrink-0 transition-transform duration-500"
              style={{ transform: `scale(${timerScale})` }}
            >
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#0d1b3e"
                  strokeWidth="3"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke={timerBorder}
                  strokeWidth="3"
                  strokeDasharray={`${(countdown / THINK_SECONDS) * 97.4} 97.4`}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-linear"
                />
              </svg>
              <span
                className="absolute inset-0 flex items-center justify-center text-2xl font-pixel font-bold transition-colors duration-500"
                style={{ color: timerBorder }}
              >
                {countdown}
              </span>
            </div>
            <div>
              <p className="font-kr font-bold text-lg text-[#ff8a93]">
                {THINK_SECONDS}초간 생각할 시간.
              </p>
            </div>
          </div>
        )}

        {/* Reviewing indicator */}
        {phase === "reviewing" && (
          <div className="pixel-box p-6 flex items-center gap-4 animate-fade-in-up">
            <Loader2 className="w-6 h-6 animate-spin text-[#c084fc]" />
            <div>
              <p className="font-kr text-sm font-bold text-[#e0e0e0]">
                면접관이 방금 답변을 검토하고 있습니다…
              </p>
            </div>
          </div>
        )}

        {/* Answering area */}
        {phase === "answering" && (
          <div className="space-y-4 animate-fade-in-up">
            {/* Live answering countdown timer */}
            <div
              className={`border-2 p-3.5 bg-[#16213e] transition-colors ${
                answerUrgent
                  ? "border-[#ff4757]"
                  : answerWarn
                    ? "border-[#ffd700]"
                    : "border-[#333a56]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Timer
                    className={`w-4 h-4 ${
                      answerUrgent
                        ? "text-[#ff4757] animate-pixel-blink"
                        : answerWarn
                          ? "text-[#ffd700]"
                          : "text-[#34d399]"
                    }`}
                  />
                  <span className="font-kr text-xs font-bold text-[#e0e0e0]">
                    {hasStartedInput
                      ? useMic
                        ? "말하기 남은 시간"
                        : "타자 답변 남은 시간"
                      : "무응답 시 자동 넘김"}
                  </span>
                </div>
                <span
                  className={`font-pixel text-sm ${
                    answerUrgent
                      ? "text-[#ff4757]"
                      : answerWarn
                        ? "text-[#ffd700]"
                        : "text-[#34d399]"
                  }`}
                >
                  {answerRemaining}s
                </span>
              </div>
              <div className="h-2.5 bg-[#0d1b3e] border border-[#333] overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ease-linear ${
                    answerUrgent
                      ? "bg-[#ff4757]"
                      : answerWarn
                        ? "bg-[#ffd700]"
                        : "bg-[#34d399]"
                  }`}
                  style={{ width: `${answerPct}%` }}
                />
              </div>
            </div>

            <div className="pixel-box p-5 relative overflow-hidden">
              <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  {useMic ? (
                    <Mic
                      className={`w-4 h-4 ${listening ? "text-[#ffd700]" : "text-[#707070]"}`}
                    />
                  ) : (
                    <MicOff className="w-4 h-4 text-[#ffd700]" />
                  )}
                  <span className="font-kr text-sm font-medium">
                    {useMic ? "음성 답변" : "키보드 타이핑 답변"}
                  </span>
                  {useMic && listening && (
                    <span className="relative flex h-2 w-2 ml-1">
                      <span className="animate-pulse-ring absolute inline-flex h-full w-full bg-[#ffd700]" />
                      <span className="relative inline-flex h-2 w-2 bg-[#ffd700]" />
                    </span>
                  )}
                </div>

                {/* 8-bit Pixel Keystroke LED Meter */}
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[10px] text-[#34d399]">
                    KEY {transcript.length}
                  </span>
                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: 10 }).map((_, i) => {
                      const on = i < ledActiveCount;
                      const color =
                        i >= 8
                          ? "bg-[#ffd700] border-[#fff099]"
                          : i >= 5
                            ? "bg-[#60a5fa] border-[#93c5fd]"
                            : "bg-[#34d399] border-[#6ee7b7]";
                      return (
                        <span
                          key={i}
                          className={`w-2 h-2.5 border ${
                            on ? color : "bg-[#0d1b3e] border-[#333a56]"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* transcript display with pixel scanlines & stepped keystroke flash */}
              <div className="relative">
                <div
                  key={
                    typingPulseKey > 0 ? `pulse-${typingPulseKey % 2}` : "idle"
                  }
                  className={`min-h-[120px] border-2 border-[#333a56] bg-[#0d1b3e] pixel-scanlines p-4 font-kr text-[#e0e0e0] leading-relaxed relative ${
                    typingPulseKey > 0 ? "animate-key-flash" : ""
                  }`}
                >
                  {/* Pixel corner accents */}
                  <span className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
                  <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />
                  <span className="pointer-events-none absolute bottom-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
                  <span className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />

                  {transcript || interim ? (
                    <p className="whitespace-pre-wrap">
                      {transcript}
                      {interim && (
                        <span className="text-[#909090]">
                          {transcript ? " " : ""}
                          {interim}
                        </span>
                      )}
                      <span className="animate-blink text-[#ffd700]">▌</span>
                    </p>
                  ) : (
                    <p className="text-[#606060]">
                      {useMic
                        ? listening
                          ? "말씀하세요… (말을 마치면 아래 [답변 완료]를 눌러 넘어가세요)"
                          : "마이크를 준비하고 있습니다…"
                        : "아래 입력칸에 답변을 타자로 작성하세요. (다 쓰면 Enter 또는 [답변 완료])"}
                    </p>
                  )}
                </div>

                {/* Stepped pixel particle bursts on keystroke */}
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
                          boxShadow: `0 0 0 1px #0a0a18`,
                          "--px-dx": `${s.dx}px`,
                          "--px-dy": `${s.dy}px`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              </div>

              {/* keyboard input */}
              <textarea
                value={transcript}
                onChange={(e) => {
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
                  useMic
                    ? "마이크가 없거나 인식이 어려우면 여기에 직접 적어주세요. (Enter 완료)"
                    : "여기에 답변을 입력하세요… (Enter 완료 · Shift+Enter 줄바꿈)"
                }
                rows={3}
                className="pixel-input mt-3 w-full p-3 font-kr text-sm resize-y scrollbar-thin"
              />

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => void handleSubmitAnswer()}
                  className="pixel-btn-primary px-5 py-2.5 text-xs"
                >
                  답변 완료 →
                </button>
                <button
                  onClick={handleSkip}
                  className="pixel-btn px-4 py-2.5 text-xs flex items-center gap-2"
                >
                  <SkipForward className="w-4 h-4" />
                  넘어가기
                </button>
                {useMic && (
                  <button
                    onClick={() => {
                      playClick();
                      if (listening) stopListening();
                      else startListening();
                    }}
                    className="pixel-btn px-4 py-2.5 text-xs flex items-center gap-2"
                  >
                    {listening ? (
                      <>
                        <Square className="w-4 h-4 text-[#ff4757]" />
                        마이크 중지
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-[#ffd700]" />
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
          <div className="border-2 border-[#ffd700] bg-[#ffd700]/10 text-[#ffd700] px-4 py-3 text-sm flex items-center gap-2 font-kr">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {phase === "loading" && (
          <div className="pixel-box p-10 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-pixel-blink text-[#ffd700]" />
            <p className="font-pixel text-sm text-[#ffd700]">INTERVIEW END</p>
            <p className="font-kr text-sm text-[#a0a0a0]">피드백 분석 중…</p>
          </div>
        )}

        {turns.length > 0 && (
          <details className="pixel-box">
            <summary
              onClick={() => playClick()}
              className="cursor-pointer px-5 py-3 text-sm text-[#a0a0a0] select-none font-kr"
            >
              답변 기록 ({turns.length})
            </summary>
            <div className="px-5 pb-5 space-y-3">
              {turns.map((t, i) => (
                <div key={i} className="border-l-2 border-[#444] pl-3 py-1">
                  <p className="text-xs text-[#707070] mb-0.5 font-kr">
                    Q{i + 1}. {difficultyLabel[t.difficulty] ?? t.difficulty}
                    {t.skipped && (
                      <span className="text-[#ff4757] ml-2">· 넘어감</span>
                    )}
                    {t.interruptedByAi && (
                      <span className="text-[#ff8a93] ml-2">· 면접관 개입</span>
                    )}
                    {t.interrupted && !t.interruptedByAi && (
                      <span className="text-[#ffd700] ml-2">· 중단됨</span>
                    )}
                  </p>
                  <p className="font-kr text-sm text-[#c0c0c0]">{t.question}</p>
                  <p className="font-kr text-sm text-[#909090] mt-1">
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
