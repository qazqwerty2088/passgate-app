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
} from "lucide-react";
import type {
  FeedbackSummary,
  InterviewLevel,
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

const MAX_INTERRUPTS = 2;
const INTERRUPT_COOLDOWN_QUESTIONS = 2;
const MAX_FOLLOW_UPS = 3;

export default function InterviewScreen({
  level,
  resume,
  useMic,
  questions: initialQuestions,
  isGuest,
  onFinish,
  onExit,
}: Props) {
  const [questions, setQuestions] =
    useState<InterviewQuestion[]>(initialQuestions);
  const questionsRef = useRef<InterviewQuestion[]>(initialQuestions);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("asking");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const thinkSeconds = useMic ? 5 : 8;
  const [countdown, setCountdown] = useState(thinkSeconds);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [babbling, setBabbling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpCount, setFollowUpCount] = useState(0);

  // Mid-answer interrupt state (0~2 times per interview, 2-question cooldown after each)
  const [interruptsUsed, setInterruptsUsed] = useState(0);
  const [interruptCooldown, setInterruptCooldown] = useState(0);
  const [interruptBanner, setInterruptBanner] = useState<string | null>(null);

  // Typing mode visual feedback
  const [typingPulseKey, setTypingPulseKey] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);

  const q = questions[idx];

  const transcriptRef = useRef("");
  const phaseRef = useRef<Phase>("asking");
  const idxRef = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  const mutedRef = useRef(false);
  const resumeRef = useRef(resume);
  const levelRef = useRef(level);
  const isGuestRef = useRef(isGuest);
  const followUpCountRef = useRef(0);

  const interruptsUsedRef = useRef(0);
  const interruptCooldownRef = useRef(0);
  const interruptCheckInFlightRef = useRef(false);
  const lastInterruptCheckLenRef = useRef(0);
  const checksThisTurnRef = useRef(0);

  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(
    null,
  );
  const speakHandleRef = useRef<{ cancel: () => void } | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const babbleTimerRef = useRef<number | null>(null);
  const interruptDebounceRef = useRef<number | null>(null);
  const lastSpeechAtRef = useRef(0);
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

  const clearBabbleTimer = useCallback(() => {
    if (babbleTimerRef.current) {
      window.clearInterval(babbleTimerRef.current);
      babbleTimerRef.current = null;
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
    setPhase("loading");
    phaseRef.current = "loading";
    stopListening();
    clearBabbleTimer();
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
    clearBabbleTimer,
    clearInterruptDebounce,
    interruptAI,
    onFinish,
  ]);

  // ---------- question asking ----------
  const beginQuestion = useCallback(
    (qIndex: number) => {
      const question = questionsRef.current[qIndex];
      if (!question) return;

      // Decrement interrupt cooldown on each new question after the interrupted one
      if (qIndex > 0 && interruptCooldownRef.current > 0) {
        interruptCooldownRef.current = Math.max(
          0,
          interruptCooldownRef.current - 1,
        );
        setInterruptCooldown(interruptCooldownRef.current);
      }

      setError(null);
      setInterruptBanner(null);
      setTranscript("");
      setInterim("");
      setIdleSeconds(0);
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
        window.setTimeout(() => beginThinking(qIndex, false), 800);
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
    [],
  );

  const goNext = useCallback(() => {
    setTranscript("");
    setInterim("");
    transcriptRef.current = "";
    clearBabbleTimer();
    clearInterruptDebounce();
    stopListening();
    const next = idxRef.current + 1;
    if (next >= questionsRef.current.length) {
      void finishInterview();
      return;
    }
    playNext();
    setIdx(next);
    idxRef.current = next;
    window.setTimeout(() => beginQuestion(next), 550);
  }, [
    clearBabbleTimer,
    clearInterruptDebounce,
    stopListening,
    beginQuestion,
    finishInterview,
  ]);

  // ---------- mid-answer AI interrupt (0~2 times per interview, 2-question cooldown) ----------
  const triggerAiMidAnswerInterrupt = useCallback(
    (cutLine: string, followUpQuestion: string) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;

      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      setBabbling(false);
      playInterruptAlert();

      interruptsUsedRef.current += 1;
      setInterruptsUsed(interruptsUsedRef.current);

      // Set to cooldown + 1 so the next 2 questions have cooldown 2 and 1, and 3rd question unlocks (0)
      interruptCooldownRef.current = INTERRUPT_COOLDOWN_QUESTIONS + 1;
      setInterruptCooldown(INTERRUPT_COOLDOWN_QUESTIONS);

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
            goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            goNext();
          },
        });
      } else {
        window.setTimeout(() => goNext(), 1200);
      }
    },
    [
      clearBabbleTimer,
      clearInterruptDebounce,
      stopListening,
      commitTurn,
      goNext,
    ],
  );

  const runInterruptEvaluation = useCallback(
    async (textSnapshot: string) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;
      if (interruptCheckInFlightRef.current) return;

      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;

      const compactLen = textSnapshot.replace(/\s/g, "").length;
      if (compactLen < 45 || compactLen - lastInterruptCheckLenRef.current < 28)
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
      if (compactLen < 45) return;

      // Trigger promptly if user crossed 95+ chars without a check yet
      if (
        compactLen >= 95 &&
        compactLen - lastInterruptCheckLenRef.current >= 30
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
      }, 1700);
    },
    [clearInterruptDebounce, runInterruptEvaluation],
  );

  // ---------- thinking countdown (5s mic / 8s typing) ----------
  const beginThinking = useCallback(
    (qIndex: number, interrupted: boolean) => {
      const totalThink = useMic ? 5 : 8;
      setPhase("thinking");
      phaseRef.current = "thinking";
      setCountdown(totalThink);
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      let n = totalThink;
      countdownTimerRef.current = window.setInterval(() => {
        n -= 1;
        setCountdown(n);
        if (n > 0) playCountdownBeep(n <= 2);
        if (n <= 0) {
          if (countdownTimerRef.current)
            window.clearInterval(countdownTimerRef.current);
          beginAnswering(qIndex, interrupted);
        }
      }, 1000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [useMic],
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
        lastSpeechAtRef.current = Date.now();
        setIdleSeconds(0);
        setBabbling(false);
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
  }, [useMic, scheduleInterruptCheck]);

  // ---------- silence / inactivity cut-in (12s mic / 28s typing) ----------
  const SILENCE_MS = useMic ? 12000 : 28000;

  const aiCutIn = useCallback(
    (reason: "silence" | "user" | "babble") => {
      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      setBabbling(false);
      const cutLine =
        reason === "silence"
          ? "네, 괜찮아요. 그럼 다음 질문으로 넘어가 볼게요."
          : reason === "babble"
            ? "잠깐만요. 말이 좀 길어지는 것 같은데, 핵심만 한두 문장으로 다시 말해볼래요?"
            : "네, 알겠습니다. 거기까지 듣죠. 다음 질문 할게요.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(cutLine, {
          onEnd: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            goNext();
          },
        });
      } else {
        commitTurn(true, reason === "user");
        goNext();
      }
    },
    [
      clearBabbleTimer,
      clearInterruptDebounce,
      stopListening,
      commitTurn,
      goNext,
    ],
  );

  const startBabbleWatch = useCallback(() => {
    clearBabbleTimer();
    babbleTimerRef.current = window.setInterval(() => {
      if (phaseRef.current !== "answering") {
        clearBabbleTimer();
        return;
      }
      const since = Date.now() - lastSpeechAtRef.current;
      setIdleSeconds(Math.floor(since / 1000));
      if (since > SILENCE_MS) {
        aiCutIn("silence");
      } else if (
        transcriptRef.current.length > 0 &&
        since > (useMic ? 4000 : 12000) &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        setBabbling(true);
      }
    }, 1000);
  }, [clearBabbleTimer, SILENCE_MS, useMic, aiCutIn]);

  const beginAnswering = useCallback(
    (_qIndex: number, _interrupted: boolean) => {
      setPhase("answering");
      phaseRef.current = "answering";
      lastSpeechAtRef.current = Date.now();
      setIdleSeconds(0);
      startBabbleWatch();
      if (useMic && sttSupported()) {
        startListening();
      }
    },
    [useMic, startBabbleWatch, startListening],
  );

  // ---------- user actions ----------
  const handleSubmitAnswer = useCallback(async () => {
    if (phaseRef.current !== "answering") return;
    const text = transcriptRef.current.trim();
    if (!text) {
      playClick();
      aiCutIn("silence");
      return;
    }

    playConfirm();
    clearBabbleTimer();
    clearInterruptDebounce();
    stopListening();
    commitTurn(false, false);

    // Check if an abstract or off-topic follow-up pressure question is needed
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

    goNext();
  }, [
    clearBabbleTimer,
    clearInterruptDebounce,
    stopListening,
    commitTurn,
    goNext,
    aiCutIn,
  ]);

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
      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progressPct = questions.length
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

  const urgency = Math.max(0, thinkSeconds - countdown);
  const timerR = Math.min(255, 200 + urgency * 8);
  const timerG = Math.max(40, 120 - urgency * 12);
  const timerB = Math.max(40, 80 - urgency * 6);
  const timerBorder = `rgb(${timerR}, ${timerG}, ${timerB})`;
  const timerGlow =
    urgency >= 2
      ? `0 0 ${4 + urgency * 4}px rgba(255, 71, 87, ${0.3 + urgency * 0.1})`
      : "none";
  const timerScale = 1 + urgency * 0.04;

  const silenceLimitSec = Math.round(SILENCE_MS / 1000);
  const remainingGraceSec = Math.max(0, silenceLimitSec - idleSeconds);

  return (
    <div className="min-h-screen flex flex-col">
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
                ◀ 종료
              </button>
              <span className="text-[#444]">|</span>
              <span className="font-pixel text-xs text-[#ffd700]">
                {idx + 1}/{questions.length}
              </span>
              {followUpCount > 0 && (
                <span className="text-xs text-[#c084fc] flex items-center gap-1 ml-1 font-kr">
                  <MessageCircleMore className="w-3.5 h-3.5" />
                  꼬리 {followUpCount}
                </span>
              )}
              <span
                className={`pixel-tag flex items-center gap-1 ${
                  interruptCooldown > 0
                    ? "border-[#707070] text-[#909090]"
                    : interruptsUsed >= MAX_INTERRUPTS
                      ? "border-[#555] text-[#666]"
                      : "border-[#ff8a93] text-[#ff8a93]"
                }`}
                title="면접당 최대 2회, 사용 후 2문항 동안 비활성화"
              >
                <Zap className="w-3 h-3" />
                {interruptCooldown > 0
                  ? `개입 제한 (${interruptCooldown}문항)`
                  : `개입 ${interruptsUsed}/${MAX_INTERRUPTS}`}
              </span>
              {isGuest && (
                <span className="pixel-tag border-[#707070] text-[#909090] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> GUEST
                </span>
              )}
            </div>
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
          <div className="mt-3 h-3 bg-[#0d1b3e] border-2 border-[#333] overflow-hidden">
            <div
              className="h-full bg-[#ffd700] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-6">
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

        {/* Thinking countdown */}
        {phase === "thinking" && (
          <div
            className="border-2 bg-[#16213e] p-5 flex items-center gap-5 transition-all duration-1000"
            style={{
              borderColor: timerBorder,
              boxShadow: timerGlow,
            }}
          >
            <div
              className="relative w-16 h-16 shrink-0 transition-transform duration-1000"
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
                  strokeDasharray={`${(countdown / thinkSeconds) * 97.4} 97.4`}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-linear"
                />
              </svg>
              <span
                className="absolute inset-0 flex items-center justify-center text-2xl font-pixel font-bold transition-colors duration-1000"
                style={{ color: timerBorder }}
              >
                {countdown}
              </span>
            </div>
            <div>
              <p className="font-kr font-bold text-[#ff8a93]">
                {thinkSeconds}초간 생각할 시간
                {!useMic ? " (타자 모드 여유 시간)" : "."}
              </p>
              <p className="font-kr text-sm text-[#ff8a93]/70 mt-0.5">
                끝나면 바로 답변 시작. 면접관이 기다린다.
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
              <p className="font-kr text-xs text-[#909090] mt-0.5">
                내용이 추상적이거나 질문과 다르면 바로 꼬리질문이 들어옵니다.
              </p>
            </div>
          </div>
        )}

        {/* Answering area */}
        {phase === "answering" && (
          <div className="space-y-4 animate-fade-in-up">
            <div className="pixel-box p-5">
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
                    {useMic ? "음성 답변" : "키보드 타이핑 답변 (여유 시간)"}
                  </span>
                  {useMic && listening && (
                    <span className="relative flex h-2 w-2 ml-1">
                      <span className="animate-pulse-ring absolute inline-flex h-full w-full bg-[#ffd700]" />
                      <span className="relative inline-flex h-2 w-2 bg-[#ffd700]" />
                    </span>
                  )}
                  {!useMic && (
                    <span className="text-[11px] font-pixel text-[#34d399] ml-1">
                      KEY FX ON · {transcript.length}자
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {!useMic && idleSeconds >= 6 && (
                    <span className="text-xs font-kr text-[#ffd700]/80">
                      입력 유예 {remainingGraceSec}초
                    </span>
                  )}
                  {babbling && (
                    <span className="text-xs text-[#ffd700] flex items-center gap-1 font-kr">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      정리해서 말해보세요
                    </span>
                  )}
                </div>
              </div>

              {/* transcript display with typing keystroke flash */}
              <div
                key={
                  typingPulseKey > 0 ? `pulse-${typingPulseKey % 2}` : "idle"
                }
                className={`min-h-[120px] border-2 border-[#333] bg-[#0d1b3e] p-4 font-kr text-[#e0e0e0] leading-relaxed ${
                  typingPulseKey > 0 ? "animate-key-flash" : ""
                }`}
              >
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
                        ? "말씀하세요… 인식된 텍스트가 여기 표시됩니다."
                        : "마이크를 준비하고 있습니다…"
                      : "아래 입력칸에 답변을 타자로 작성하세요. (입력 시 타건음 & 이펙트 작동)"}
                  </p>
                )}
              </div>

              {/* keyboard input */}
              <textarea
                value={transcript}
                onChange={(e) => {
                  const val = e.target.value;
                  setTranscript(val);
                  transcriptRef.current = val;
                  lastSpeechAtRef.current = Date.now();
                  setIdleSeconds(0);
                  setBabbling(false);
                  if (!useMic) {
                    playTick();
                    setTypingPulseKey((k) => k + 1);
                  }
                  scheduleInterruptCheck(val);
                }}
                placeholder={
                  useMic
                    ? "마이크가 없거나 인식이 어려우면 여기에 직접 적어주세요."
                    : "여기에 답변을 입력하세요… (28초간 입력이 없으면 자동으로 다음 질문으로 넘어갑니다)"
                }
                rows={3}
                className="pixel-input mt-3 w-full p-3 font-kr text-sm resize-y scrollbar-thin"
              />

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => void handleSubmitAnswer()}
                  className="pixel-btn-primary px-5 py-2.5 text-xs"
                >
                  답변 완료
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

            <p className="text-xs text-[#707070] px-1 font-kr">
              {useMic
                ? "12초 이상 침묵이면 면접관이 끊고 다음 질문으로 넘어갑니다."
                : "타자 모드에서는 28초간 여유가 주어집니다."}{" "}
              결정적인 순간에는 면접관이 말을 끊고 파고들 수 있으며(최대 2회,
              사용 후 2문항 쿨다운), 추상적이거나 동문서답이면 꼬리질문이
              이어집니다.
            </p>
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
