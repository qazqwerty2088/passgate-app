import { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  Turn,
} from '@/lib/passgate/types';
import {
  preloadVoice,
  speak,
  stopSpeaking,
  startRecognition,
  sttSupported,
  ttsSupported,
  warmVoices,
} from '@/lib/passgate/speech';
import { generateFeedback, generateFollowUp } from '@/lib/passgate/ai';

type Props = {
  level: InterviewLevel;
  resume: string;
  useMic: boolean;
  questions: InterviewQuestion[];
  isGuest: boolean;
  onFinish: (turns: Turn[], feedback: FeedbackSummary, source: 'ai' | 'local') => void;
  onExit: () => void;
};

type Phase = 'asking' | 'thinking' | 'answering' | 'loading';

export default function InterviewScreen({
  level,
  resume,
  useMic,
  questions: initialQuestions,
  isGuest,
  onFinish,
  onExit,
}: Props) {
  const [questions, setQuestions] = useState<InterviewQuestion[]>(initialQuestions);
  const questionsRef = useRef<InterviewQuestion[]>(initialQuestions);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('asking');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [countdown, setCountdown] = useState(5);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [babbling, setBabbling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpCount, setFollowUpCount] = useState(0);

  const q = questions[idx];

  const transcriptRef = useRef('');
  const phaseRef = useRef<Phase>('asking');
  const idxRef = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  const mutedRef = useRef(false);
  const resumeRef = useRef(resume);
  const levelRef = useRef(level);
  const isGuestRef = useRef(isGuest);
  const followUpCountRef = useRef(0);
  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const speakHandleRef = useRef<{ cancel: () => void } | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const babbleTimerRef = useRef<number | null>(null);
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
  }, []);

  // ---------- question asking ----------
  const beginQuestion = useCallback((qIndex: number) => {
    const question = questionsRef.current[qIndex];
    if (!question) return;
    setError(null);
    setTranscript('');
    setInterim('');
    transcriptRef.current = '';
    skipUsedRef.current = false;
    setPhase('asking');
    phaseRef.current = 'asking';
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
        : question.difficulty === 'followup'
          ? `음, 방금 말씀하신 거요. ${question.text}`
          : question.text;

    speakHandleRef.current = speak(intro, {
      onStart: () => setAiSpeaking(true),
      onEnd: () => {
        setAiSpeaking(false);
        if (phaseRef.current === 'asking') beginThinking(qIndex, false);
      },
      onError: () => {
        setAiSpeaking(false);
        if (phaseRef.current === 'asking') beginThinking(qIndex, false);
      },
    });
  }, []);

  const interruptAI = useCallback(() => {
    if (speakHandleRef.current) {
      speakHandleRef.current.cancel();
      speakHandleRef.current = null;
    }
    stopSpeaking();
    setAiSpeaking(false);
  }, []);

  // ---------- thinking (5s pressure) ----------
  const beginThinking = useCallback((qIndex: number, interrupted: boolean) => {
    setPhase('thinking');
    phaseRef.current = 'thinking';
    setCountdown(5);
    if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
    let n = 5;
    countdownTimerRef.current = window.setInterval(() => {
      n -= 1;
      setCountdown(n);
      if (n <= 0) {
        if (countdownTimerRef.current)
          window.clearInterval(countdownTimerRef.current);
        beginAnswering(qIndex, interrupted);
      }
    }, 1000);
  }, []);

  const beginAnswering = useCallback(
    (qIndex: number, interrupted: boolean) => {
      setPhase('answering');
      phaseRef.current = 'answering';
      lastSpeechAtRef.current = Date.now();
      startBabbleWatch();
      if (useMic && sttSupported()) {
        startListening();
      }
    },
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
        setBabbling(false);
        clearBabbleTimer();
        if (isFinal) {
          setTranscript((prev) => (prev ? prev + ' ' + text : text));
        } else {
          setInterim(text);
        }
      },
      onError: (err) => {
        if (err === 'not-supported') return;
        if (err === 'no-speech') return;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setError('마이크 권한이 거부되었습니다. 키보드로 답변할 수 있습니다.');
          setListening(false);
        }
      },
      onEnd: () => {
        setListening(false);
        if (phaseRef.current === 'answering' && useMic && !mutedRef.current) {
          window.setTimeout(() => {
            if (phaseRef.current === 'answering') startListening();
          }, 250);
        }
      },
    });
    recognitionRef.current = rec;
  }, [useMic]);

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

  // ---------- babbling / silence detection ----------
  const BABBLE_SILENCE_MS = 12000;

  const clearBabbleTimer = useCallback(() => {
    if (babbleTimerRef.current) {
      window.clearInterval(babbleTimerRef.current);
      babbleTimerRef.current = null;
    }
  }, []);

  const startBabbleWatch = useCallback(() => {
    clearBabbleTimer();
    babbleTimerRef.current = window.setInterval(() => {
      if (phaseRef.current !== 'answering') {
        clearBabbleTimer();
        return;
      }
      const since = Date.now() - lastSpeechAtRef.current;
      if (since > BABBLE_SILENCE_MS) {
        aiCutIn('silence');
      } else if (
        transcriptRef.current.length > 0 &&
        since > 4000 &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setBabbling(true);
      }
    }, 1000);
  }, [clearBabbleTimer]);

  const aiCutIn = useCallback(
    (reason: 'silence' | 'user' | 'babble') => {
      clearBabbleTimer();
      stopListening();
      setBabbling(false);
      const cutLine =
        reason === 'silence'
          ? '네, 괜찮아요. 그럼 다음 질문으로 넘어가 볼게요.'
          : reason === 'babble'
            ? '잠깐만요. 말이 좀 길어지는 것 같은데, 핵심만 한두 문장으로 다시 말해볼래요?'
            : '네, 알겠습니다. 거기까지 듣죠. 다음 질문 할게요.';
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(cutLine, {
          onEnd: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === 'user');
            goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === 'user');
            goNext();
          },
        });
      } else {
        commitTurn(true, reason === 'user');
        goNext();
      }
    },
    [clearBabbleTimer, stopListening],
  );

  // ---------- commit / next ----------
  const commitTurn = useCallback((skipped: boolean, interrupted: boolean) => {
    const cur = questionsRef.current[idxRef.current];
    if (!cur) return;
    const t: Turn = {
      questionId: cur.id,
      question: cur.text,
      difficulty: cur.difficulty,
      transcript: transcriptRef.current.trim(),
      status: skipped ? 'skipped' : 'reviewing',
      skipped,
      interrupted,
      startedAt: Date.now(),
      endedAt: Date.now(),
    };
    setTurns((prev) => [...prev, t]);
    turnsRef.current = [...turnsRef.current, t];
  }, []);

  const goNext = useCallback(() => {
    setTranscript('');
    setInterim('');
    transcriptRef.current = '';
    clearBabbleTimer();
    stopListening();
    const next = idxRef.current + 1;
    if (next >= questionsRef.current.length) {
      finishInterview();
      return;
    }
    setIdx(next);
    idxRef.current = next;
    window.setTimeout(() => beginQuestion(next), 600);
  }, [clearBabbleTimer, stopListening, beginQuestion]);

  // ---------- follow-up (꼬리질문) — guests can't use this ----------
  const MAX_FOLLOW_UPS = 3;

  const maybeAppendFollowUp = useCallback((): boolean => {
    if (isGuestRef.current) return false; // guest restriction
    if (followUpCountRef.current >= MAX_FOLLOW_UPS) return false;
    const curIdx = idxRef.current;
    const cur = questionsRef.current[curIdx];
    if (!cur) return false;
    const answer = transcriptRef.current.trim();
    if (answer.replace(/\s/g, '').length < 10) return false;

    const fu = generateFollowUp({
      question: cur.text,
      answer,
      resume: resumeRef.current,
      level: levelRef.current,
      difficulty: cur.difficulty,
      turnIndex: turnsRef.current.length,
    });
    if (!fu) return false;

    const newQueue = [...questionsRef.current];
    newQueue.splice(curIdx + 1, 0, fu);
    questionsRef.current = newQueue;
    setQuestions(newQueue);
    setFollowUpCount((c) => c + 1);
    followUpCountRef.current += 1;
    return true;
  }, []);

  // ---------- user actions ----------
  const handleSubmitAnswer = useCallback(() => {
    if (phaseRef.current !== 'answering') return;
    const text = transcriptRef.current.trim();
    if (!text) {
      aiCutIn('silence');
      return;
    }
    clearBabbleTimer();
    stopListening();
    commitTurn(false, false);
    maybeAppendFollowUp();
    goNext();
  }, [clearBabbleTimer, stopListening, commitTurn, goNext, aiCutIn, maybeAppendFollowUp]);

  const handleSkip = useCallback(() => {
    if (skipUsedRef.current) return;
    skipUsedRef.current = true;
    if (phaseRef.current === 'asking') {
      interruptAI();
    }
    aiCutIn('user');
  }, [interruptAI, aiCutIn]);

  const handleInterrupt = useCallback(() => {
    if (phaseRef.current !== 'asking') return;
    interruptAI();
    beginThinking(idxRef.current, true);
  }, [interruptAI, beginThinking]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (next) interruptAI();
      return next;
    });
  }, [interruptAI]);

  // ---------- finish ----------
  const finishInterview = useCallback(async () => {
    setPhase('loading');
    phaseRef.current = 'loading';
    stopListening();
    clearBabbleTimer();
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
          advice: '피드백 생성 중 오류가 발생했습니다.',
          items: [],
        },
        'local',
      );
    }
  }, [stopListening, clearBabbleTimer, interruptAI, onFinish]);

  // kick off first question
  useEffect(() => {
    if (questionsRef.current.length > 0) {
      beginQuestion(0);
    }
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      clearBabbleTimer();
      stopListening();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progressPct = questions.length
    ? ((idx + 1) / questions.length) * 100
    : 0;

  const difficultyLabel: Record<string, string> = {
    warmup: '준비',
    core: '핵심',
    pressure: '압박',
    followup: '꼬리',
  };
  const difficultyColor: Record<string, string> = {
    warmup: 'border-[#34d399] text-[#34d399]',
    core: 'border-[#60a5fa] text-[#60a5fa]',
    pressure: 'border-[#ff4757] text-[#ff4757]',
    followup: 'border-[#c084fc] text-[#c084fc]',
  };

  // Timer border turns red as countdown shrinks
  const urgency = 5 - countdown;
  const timerR = Math.min(255, 200 + urgency * 11);
  const timerG = Math.max(40, 120 - urgency * 16);
  const timerB = Math.max(40, 80 - urgency * 8);
  const timerBorder = `rgb(${timerR}, ${timerG}, ${timerB})`;
  const timerGlow =
    urgency >= 2 ? `0 0 ${4 + urgency * 5}px rgba(255, 71, 87, ${0.3 + urgency * 0.12})` : 'none';
  const timerScale = 1 + urgency * 0.05;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b-2 border-[#333] bg-[#1a1a2e]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={onExit}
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
              {isGuest && (
                <span className="pixel-tag border-[#707070] text-[#909090] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> GUEST
                </span>
              )}
            </div>
            <button
              onClick={toggleMute}
              className="pixel-btn p-2"
              title={muted ? '음성 켜기' : '음성 끄기'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#ffd700]" />}
            </button>
          </div>
          {/* progress bar — pixel blocks */}
          <div className="mt-3 h-3 bg-[#0d1b3e] border-2 border-[#333] overflow-hidden">
            <div
              className="h-full bg-[#ffd700] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-6">
        {/* Difficulty tag + status */}
        <div className="flex items-center gap-3 flex-wrap">
          <span
            className={`pixel-tag ${difficultyColor[q?.difficulty ?? 'core']}`}
          >
            {difficultyLabel[q?.difficulty ?? 'core']}
          </span>
          {phase === 'asking' && aiSpeaking && (
            <span className="text-xs text-[#a0a0a0] flex items-center gap-1.5 font-kr">
              <span className="w-2 h-2 bg-[#ffd700] animate-pixel-blink" />
              질문 읽는 중
            </span>
          )}
          {phase === 'thinking' && (
            <span className="text-xs text-[#ff4757] flex items-center gap-1.5 font-kr">
              <Timer className="w-3.5 h-3.5" />
              THINK…
            </span>
          )}
          {phase === 'answering' && (
            <span className="text-xs text-[#34d399] flex items-center gap-1.5 font-kr">
              <Mic className="w-3.5 h-3.5" />
              ANSWER
            </span>
          )}
        </div>

        {/* Question card */}
        <div className="pixel-box p-6 md:p-8">
          <p className="font-pixel text-[10px] text-[#707070] mb-3">INTERVIEWER</p>
          <p
            key={q?.id}
            className="font-kr text-xl md:text-2xl font-bold leading-snug animate-fade-in-up"
          >
            {q?.text}
          </p>

          {phase === 'asking' && aiSpeaking && (
            <button
              onClick={handleInterrupt}
              className="pixel-btn mt-6 inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <Hand className="w-4 h-4 text-[#ffd700]" />
              끊고 답하기
            </button>
          )}
        </div>

        {/* Thinking countdown — border turns red as time runs out */}
        {phase === 'thinking' && (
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
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#0d1b3e" strokeWidth="3" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke={timerBorder}
                  strokeWidth="3"
                  strokeDasharray={`${(countdown / 5) * 97.4} 97.4`}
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
              <p className="font-kr font-bold text-[#ff8a93]">5초간 생각할 시간.</p>
              <p className="font-kr text-sm text-[#ff8a93]/70 mt-0.5">
                끝나면 바로 답변 시작. 면접관이 기다린다.
              </p>
            </div>
          </div>
        )}

        {/* Answering area */}
        {phase === 'answering' && (
          <div className="space-y-4 animate-fade-in-up">
            <div className="pixel-box p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {useMic ? (
                    <Mic className={`w-4 h-4 ${listening ? 'text-[#ffd700]' : 'text-[#707070]'}`} />
                  ) : (
                    <MicOff className="w-4 h-4 text-[#707070]" />
                  )}
                  <span className="font-kr text-sm font-medium">
                    {useMic ? '음성 답변' : '키보드 답변'}
                  </span>
                  {useMic && listening && (
                    <span className="relative flex h-2 w-2 ml-1">
                      <span className="animate-pulse-ring absolute inline-flex h-full w-full bg-[#ffd700]" />
                      <span className="relative inline-flex h-2 w-2 bg-[#ffd700]" />
                    </span>
                  )}
                </div>
                {babbling && (
                  <span className="text-xs text-[#ffd700] flex items-center gap-1 font-kr">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    정리해서 말해보세요
                  </span>
                )}
              </div>

              {/* transcript display */}
              <div className="min-h-[120px] border-2 border-[#333] bg-[#0d1b3e] p-4 font-kr text-[#e0e0e0] leading-relaxed">
                {transcript || interim ? (
                  <p>
                    {transcript}
                    {interim && (
                      <span className="text-[#909090]">
                        {transcript ? ' ' : ''}
                        {interim}
                      </span>
                    )}
                    <span className="animate-blink">▌</span>
                  </p>
                ) : (
                  <p className="text-[#606060]">
                    {useMic
                      ? listening
                        ? '말씀하세요… 인식된 텍스트가 여기 표시됩니다.'
                        : '마이크를 준비하고 있습니다…'
                      : '아래 입력칸에 답변을 작성하세요.'}
                  </p>
                )}
              </div>

              {/* keyboard input */}
              <textarea
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  transcriptRef.current = e.target.value;
                  lastSpeechAtRef.current = Date.now();
                  setBabbling(false);
                }}
                placeholder="마이크가 없거나 인식이 어려우면 여기에 직접 적어주세요."
                rows={3}
                className="pixel-input mt-3 w-full p-3 font-kr text-sm resize-y scrollbar-thin"
              />

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  onClick={handleSubmitAnswer}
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
                    onClick={() => (listening ? stopListening() : startListening())}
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

            <p className="text-xs text-[#606060] px-1 font-kr">
              12초 이상 침묵이면 면접관이 끊고 다음 질문으로 넘어갑니다.
              {isGuest
                ? ' 게스트는 꼬리질문과 AI 상세 피드백이 제한됩니다.'
                : ' 답변 후 꼬리질문이 이어질 수 있습니다.'}
            </p>
          </div>
        )}

        {error && (
          <div className="border-2 border-[#ffd700] bg-[#ffd700]/10 text-[#ffd700] px-4 py-3 text-sm flex items-center gap-2 font-kr">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {phase === 'loading' && (
          <div className="pixel-box p-10 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-pixel-blink text-[#ffd700]" />
            <p className="font-pixel text-sm text-[#ffd700]">INTERVIEW END</p>
            <p className="font-kr text-sm text-[#a0a0a0]">피드백 분석 중…</p>
          </div>
        )}

        {/* transcript log */}
        {turns.length > 0 && (
          <details className="pixel-box">
            <summary className="cursor-pointer px-5 py-3 text-sm text-[#a0a0a0] select-none font-kr">
              답변 기록 ({turns.length})
            </summary>
            <div className="px-5 pb-5 space-y-3">
              {turns.map((t, i) => (
                <div key={i} className="border-l-2 border-[#444] pl-3 py-1">
                  <p className="text-xs text-[#707070] mb-0.5 font-kr">
                    Q{i + 1}. {difficultyLabel[t.difficulty] ?? t.difficulty}
                    {t.skipped && <span className="text-[#ff4757] ml-2">· 넘어감</span>}
                    {t.interrupted && <span className="text-[#ffd700] ml-2">· 중단됨</span>}
                  </p>
                  <p className="font-kr text-sm text-[#c0c0c0]">{t.question}</p>
                  <p className="font-kr text-sm text-[#909090] mt-1">
                    → {t.transcript || '(답변 없음)'}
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
