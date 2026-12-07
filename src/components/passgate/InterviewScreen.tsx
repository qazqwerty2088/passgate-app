import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  SkipForward,
  AlertTriangle,
  Volume2,
  VolumeX,
  MessageCircleMore,
  Clock,
  Infinity as InfinityIcon,
  Check,
  BookOpen,
  MapPin,
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
  Settings,
} from "lucide-react";
import type {
  AcademicRecords,
  FeedbackSummary,
  InterviewerId,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  InterviewRunStats,
  InterviewTone,
  PreviousTurnContext,
  SchoolBriefing,
  Turn,
} from "@/lib/passgate/types";
import { formatAcademicRecordsForPrompt } from "@/lib/passgate/academicRecords";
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
import { analyzeTextQuality } from "@/lib/passgate/textQuality";
import {
  autoCorrectKoreanInput,
  type SpellFix,
} from "@/lib/passgate/koreanSpell";
import {
  detectLocalSchoolClaimIssue,
  isAccurateSchoolExplanation,
} from "@/lib/passgate/schoolKnowledge";
import {
  playCountdownBeep,
  playInterruptAlert,
  playNext,
  setSfxMuted,
} from "@/lib/passgate/sfx";
import {
  getAppSettings,
  subscribeAppSettings,
  type AppSettings,
} from "@/lib/passgate/settings";
import InterviewPrepLoader from "@/components/passgate/InterviewPrepLoader";
import VoiceOrb from "@/components/passgate/VoiceOrb";
import {
  SettingsHeaderButton,
  SettingsModal,
} from "@/components/passgate/SettingsModal";
import CreditStatusBadge from "@/components/passgate/CreditStatusBadge";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";

import type { EntitlementSnapshot } from "@/lib/passgate/ai";

type Props = {
  level: InterviewLevel;
  interviewerId: InterviewerId;
  interviewTone?: InterviewTone;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  academicRecords?: AcademicRecords | null;
  resume: string;
  useMic: boolean;
  mode: InterviewMode;
  questions: InterviewQuestion[];
  interviewSessionId?: string | null;
  credits?: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number | null;
  dailyPassLimit?: number | null;
  dailyPassRemaining?: number | null;
  creditsLoading?: boolean;
  onCreditsUpdate?: (nextCredits: number) => void;
  onEntitlementsUpdate?: (patch: EntitlementSnapshot) => void;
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

const READY_SECONDS = 3;
const THINK_SECONDS = 2;
const IDLE_TIMEOUT_SEC = 5;
const MAX_INTERRUPTS = 2;
const INTERRUPT_COOLDOWN_QUESTIONS = 2;

const HESITATION_FILLER_TOKEN =
  /^(음+|어+|아+|그+|저+|에+|으+|응+|흠+|글쎄요?|저기+|그게+|음음+|어어+|으음+|에에+|아아+|어음+|음어+)$/;

function extractMeaningfulText(raw: string): string {
  const cleaned = raw
    .replace(/[.,!?~…·\-()[\]"'`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .filter(
      (tok) =>
        tok.length > 0 &&
        !HESITATION_FILLER_TOKEN.test(tok) &&
        !/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(tok),
    )
    .join("");
}

/**
 * Anti-bypass progress metric for the 5-second idle watchdog:
 * - Strips hesitation fillers, punctuation, whitespace, lone jamo-only fragments
 * - Collapses consecutive duplicate characters ("가가가가" -> "가가") and consecutive duplicate words ("학교 학교 학교" -> "학교")
 * - Rejects obvious keyboard-smash gibberish
 * Paired with monotonic peak tracking so deleting & retyping or spamming spaces/repeats never resets the timer.
 */
function computeProgressMetrics(raw: string): {
  collapsedLen: number;
  uniqueWordCount: number;
  hasJunk: boolean;
} {
  const normalized = raw
    .replace(/[.,!?~…·\-()[\]"'`@#$%^&*_=+<>/\\|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) {
    return { collapsedLen: 0, uniqueWordCount: 0, hasJunk: false };
  }

  const rawTokens = normalized.split(" ").filter(Boolean);
  const meaningfulTokens: string[] = [];
  let prevTok = "";
  for (const rawTok of rawTokens) {
    if (HESITATION_FILLER_TOKEN.test(rawTok)) continue;
    // Strip isolated incomplete jamo clusters unless currently composing a real syllable word
    const strippedJamo = rawTok.replace(/[ㄱ-ㅎㅏ-ㅣ]/g, "");
    const tokClean = strippedJamo.replace(/(.)\1{2,}/g, "$1$1");
    if (!tokClean) continue;
    // Drop pure single ASCII char spam (e.g., "a a a")
    if (/^[a-zA-Z]$/.test(tokClean)) continue;
    if (tokClean.toLowerCase() === prevTok) continue;
    prevTok = tokClean.toLowerCase();
    meaningfulTokens.push(tokClean);
  }

  if (meaningfulTokens.length === 0) {
    return { collapsedLen: 0, uniqueWordCount: 0, hasJunk: false };
  }

  const joined = meaningfulTokens.join(" ");
  const compact = meaningfulTokens.join("");
  const quality =
    compact.length >= 10
      ? analyzeTextQuality(joined)
      : { isGibberish: false, reason: "" };

  const uniqueWordCount = new Set(meaningfulTokens.map((t) => t.toLowerCase()))
    .size;

  return {
    collapsedLen: compact.length,
    uniqueWordCount,
    hasJunk: quality.isGibberish,
  };
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function InterviewScreen({
  level,
  interviewerId,
  interviewTone = "formal",
  targetSchool = "",
  schoolBriefing = null,
  academicRecords = null,
  resume,
  useMic,
  mode,
  questions: initialQuestions,
  interviewSessionId = null,
  credits = null,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassCount = null,
  dailyPassLimit = null,
  dailyPassRemaining = null,
  creditsLoading = false,
  onCreditsUpdate,
  onEntitlementsUpdate,
  isGuest,
  onFinish,
  onExit,
}: Props) {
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
  const [appSettings, setAppSettings] = useState<AppSettings>(() =>
    getAppSettings(),
  );
  const appSettingsRef = useRef<AppSettings>(getAppSettings());
  const [muted, setMuted] = useState(() => !getAppSettings().voiceEnabled);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [showPauseSettings, setShowPauseSettings] = useState(false);
  const pausedFromPhaseRef = useRef<Phase>("answering");
  const idleRemainingOnPauseRef = useRef<number>(IDLE_TIMEOUT_SEC);
  const thinkRemainingOnPauseRef = useRef<number>(THINK_SECONDS);

  const [listening, setListening] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [orbAudioLevel, setOrbAudioLevel] = useState(0);
  const [revealedWordCount, setRevealedWordCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [followUpCount, setFollowUpCount] = useState(0);

  const [hasStartedInput, setHasStartedInput] = useState(false);
  const [idleRemaining, setIdleRemaining] = useState<number>(IDLE_TIMEOUT_SEC);
  const [isHesitating, setIsHesitating] = useState(false);

  const effectiveTimedMinutes =
    mode.kind === "timed"
      ? hasPremium
        ? Math.max(1, Math.min(60, mode.minutes))
        : Math.min(5, Math.max(1, mode.minutes))
      : 0;
  const initialSessionSec =
    mode.kind === "timed" ? effectiveTimedMinutes * 60 : 0;
  const [sessionRemaining, setSessionRemaining] = useState(initialSessionSec);
  const sessionRemainingRef = useRef(initialSessionSec);

  const [interruptBanner, setInterruptBanner] = useState<string | null>(null);
  const [interruptLocked, setInterruptLocked] = useState(false);
  const interruptLockedRef = useRef(false);
  const [showSchoolBriefing, setShowSchoolBriefing] = useState(false);

  const scoreAccumulatorRef = useRef(0);
  const interviewStartedAtRef = useRef(Date.now());
  const timeToFiveStarsSecRef = useRef<number | null>(null);

  const [spellFixNotice, setSpellFixNotice] = useState<string | null>(null);
  const spellTimerRef = useRef<number | null>(null);

  const showSpellNotice = useCallback((fixes: SpellFix[]) => {
    if (fixes.length === 0) return;
    const summary = fixes
      .slice(0, 2)
      .map((f) => `${f.from}→${f.to}`)
      .join(", ");
    setSpellFixNotice(`맞춤법 교정 적용: ${summary}`);
    if (spellTimerRef.current !== null) {
      window.clearTimeout(spellTimerRef.current);
    }
    spellTimerRef.current = window.setTimeout(() => {
      setSpellFixNotice(null);
    }, 2200);
  }, []);

  const q = questions[idx];

  const transcriptRef = useRef("");
  const interimRef = useRef("");
  const phaseRef = useRef<Phase>("ready");
  const idxRef = useRef(0);
  const turnsRef = useRef<Turn[]>([]);
  const mutedRef = useRef(!getAppSettings().voiceEnabled);
  const resumeRef = useRef(resume);
  const levelRef = useRef(level);
  const interviewerIdRef = useRef<InterviewerId>(interviewerId);
  const interviewToneRef = useRef<InterviewTone>(interviewTone);
  const targetSchoolRef = useRef(targetSchool);
  const schoolBriefingRef = useRef<SchoolBriefing | null>(schoolBriefing);
  const academicRecordsRef = useRef<AcademicRecords | null>(academicRecords);
  const modeRef = useRef(mode);
  const isGuestRef = useRef(isGuest);
  const interviewSessionIdRef = useRef<string | null>(interviewSessionId);
  const followUpCountRef = useRef(0);
  const finishingRef = useRef(false);

  const hasStartedInputRef = useRef(false);
  const lastMeaningfulAtRef = useRef<number>(0);
  const peakCollapsedLenRef = useRef<number>(0);
  const peakUniqueWordsRef = useRef<number>(0);
  const prevIdleBeepSecRef = useRef<number>(IDLE_TIMEOUT_SEC);

  const interruptsUsedRef = useRef(0);
  const interruptCooldownRef = useRef(0);
  const interruptCheckInFlightRef = useRef(false);
  const lastInterruptCheckLenRef = useRef(0);
  const lastInterimCheckAtRef = useRef(0);
  const checksThisTurnRef = useRef(0);
  const fetchingMoreRef = useRef<Promise<InterviewQuestion[]> | null>(null);

  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(
    null,
  );
  const speakHandleRef = useRef<{ cancel: () => void } | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const answerTimerRef = useRef<number | null>(null);
  const wordRevealTimerRef = useRef<number | null>(null);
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
    const sync = () => {
      const s = getAppSettings();
      appSettingsRef.current = s;
      setAppSettings(s);
      setSfxMuted(!s.sfxEnabled || mutedRef.current);
    };
    sync();
    const unsub = subscribeAppSettings(sync);
    return () => {
      unsub();
      setSfxMuted(false);
    };
  }, []);

  const clearWordRevealTimer = useCallback(() => {
    if (wordRevealTimerRef.current !== null) {
      window.clearInterval(wordRevealTimerRef.current);
      wordRevealTimerRef.current = null;
    }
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
    clearWordRevealTimer();
    if (speakHandleRef.current) {
      speakHandleRef.current.cancel();
      speakHandleRef.current = null;
    }
    stopSpeaking();
    setAiSpeaking(false);
    setOrbAudioLevel(0);
  }, [clearWordRevealTimer]);

  const prefetchMoreQuestionsIfNeeded = useCallback(
    (currentIndex: number) => {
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
        academicRecordsRef.current,
        interviewSessionIdRef.current,
        modeRef.current.kind,
        modeRef.current.kind === "timed" ? modeRef.current.minutes : undefined,
        interviewToneRef.current,
      )
        .then(
          ({
            questions: more,
            interviewSessionId: nextSid,
            creditsRemaining,
            passExpiresAt: nextPassExpiresAt,
            hasActivePass: nextHasActivePass,
            dailyPassCount: nextDailyCount,
            dailyPassLimit: nextDailyLimit,
            dailyPassRemaining: nextDailyRemaining,
          }) => {
            if (nextSid) interviewSessionIdRef.current = nextSid;
            if (typeof creditsRemaining === "number") {
              onCreditsUpdate?.(creditsRemaining);
            }
            onEntitlementsUpdate?.({
              ...(typeof creditsRemaining === "number"
                ? { credits: creditsRemaining }
                : {}),
              ...(typeof nextPassExpiresAt === "number"
                ? { passExpiresAt: nextPassExpiresAt }
                : {}),
              ...(typeof nextHasActivePass === "boolean"
                ? { hasActivePass: nextHasActivePass }
                : {}),
              ...(typeof nextDailyCount === "number"
                ? { dailyPassCount: nextDailyCount }
                : {}),
              ...(typeof nextDailyLimit === "number"
                ? { dailyPassLimit: nextDailyLimit }
                : {}),
              ...(typeof nextDailyRemaining === "number"
                ? { dailyPassRemaining: nextDailyRemaining }
                : {}),
            });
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
          },
        )
        .finally(() => {
          fetchingMoreRef.current = null;
        });

      fetchingMoreRef.current = p;
      return p;
    },
    [onCreditsUpdate, onEntitlementsUpdate],
  );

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

      if (!skipped && combinedAnswer.replace(/\s/g, "").length >= 4) {
        const qualityReport = analyzeTextQuality(combinedAnswer);
        if (!qualityReport.isGibberish) {
          const docContext = [
            resumeRef.current,
            formatAcademicRecordsForPrompt(academicRecordsRef.current),
          ]
            .filter(Boolean)
            .join("\n\n");
          const analysis = analyzeText(docContext);
          const s = scoreAnswer(combinedAnswer, cur.text, analysis);
          const schoolIssue = targetSchoolRef.current
            ? detectLocalSchoolClaimIssue(
                combinedAnswer,
                targetSchoolRef.current,
                schoolBriefingRef.current,
              )
            : null;
          const schoolAccurate =
            !schoolIssue &&
            targetSchoolRef.current &&
            isAccurateSchoolExplanation(
              combinedAnswer,
              targetSchoolRef.current,
              schoolBriefingRef.current,
            );
          const delta = schoolAccurate
            ? 0.95
            : s.total >= 80
              ? 0.9
              : s.total >= 65
                ? 0.55
                : s.total >= 48
                  ? 0.25
                  : 0;
          scoreAccumulatorRef.current = Math.min(
            5,
            scoreAccumulatorRef.current + delta,
          );
          if (
            scoreAccumulatorRef.current >= 5 &&
            timeToFiveStarsSecRef.current === null
          ) {
            timeToFiveStarsSecRef.current =
              Math.round(
                ((Date.now() - interviewStartedAtRef.current) / 1000) * 10,
              ) / 10;
          }
        }
      }
    },
    [],
  );

  const finishInterview = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhase("loading");
    phaseRef.current = "loading";
    if (countdownTimerRef.current)
      window.clearInterval(countdownTimerRef.current);
    stopListening();
    clearAnswerTimer();
    clearWordRevealTimer();
    clearInterruptDebounce();
    interruptAI();
    const finalTurns = turnsRef.current;
    const answeredCount = finalTurns.filter(
      (t) => !t.skipped && t.transcript.trim().length > 0,
    ).length;
    const docContext = [
      resumeRef.current,
      formatAcademicRecordsForPrompt(academicRecordsRef.current),
    ]
      .filter(Boolean)
      .join("\n\n");
    const analysis = analyzeText(docContext);
    const fallbackQuestionScores = finalTurns.map((t) => ({
      question: t.question,
      score: t.skipped
        ? 0
        : scoreAnswer(t.transcript, t.question, analysis).total,
    }));
    const baseRunStats: InterviewRunStats = {
      answeredCount,
      totalQuestions: finalTurns.length,
      finalStars: scoreAccumulatorRef.current,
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
      const {
        feedback,
        source,
        creditsRemaining,
        passExpiresAt: nextPassExpiresAt,
        hasActivePass: nextHasActivePass,
        dailyPassCount: nextDailyCount,
        dailyPassLimit: nextDailyLimit,
        dailyPassRemaining: nextDailyRemaining,
      } = await generateFeedback(
        levelRef.current,
        docContext || resumeRef.current,
        payload,
        !isGuestRef.current,
        targetSchoolRef.current,
        schoolBriefingRef.current,
        interviewSessionIdRef.current,
      );
      if (typeof creditsRemaining === "number") {
        onCreditsUpdate?.(creditsRemaining);
      }
      onEntitlementsUpdate?.({
        ...(typeof creditsRemaining === "number"
          ? { credits: creditsRemaining }
          : {}),
        ...(typeof nextPassExpiresAt === "number"
          ? { passExpiresAt: nextPassExpiresAt }
          : {}),
        ...(typeof nextHasActivePass === "boolean"
          ? { hasActivePass: nextHasActivePass }
          : {}),
        ...(typeof nextDailyCount === "number"
          ? { dailyPassCount: nextDailyCount }
          : {}),
        ...(typeof nextDailyLimit === "number"
          ? { dailyPassLimit: nextDailyLimit }
          : {}),
        ...(typeof nextDailyRemaining === "number"
          ? { dailyPassRemaining: nextDailyRemaining }
          : {}),
      });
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
          advice: "평가 리포트 생성 중 오류가 발생했습니다.",
          items: [],
        },
        "local",
        baseRunStats,
      );
    }
  }, [
    stopListening,
    clearAnswerTimer,
    clearWordRevealTimer,
    clearInterruptDebounce,
    interruptAI,
    onCreditsUpdate,
    onEntitlementsUpdate,
    onFinish,
  ]);

  useEffect(() => {
    if (mode.kind !== "timed") return;
    const id = window.setInterval(() => {
      if (
        finishingRef.current ||
        pausedRef.current ||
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
        if (phaseRef.current === "answering") {
          const combined = `${transcriptRef.current}${
            interimRef.current
              ? (transcriptRef.current ? " " : "") + interimRef.current
              : ""
          }`.trim();
          if (combined.length > 0) {
            transcriptRef.current = combined;
            commitTurn(false, true, false);
          }
        }
        void finishInterview();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode.kind, commitTurn, finishInterview]);

  const beginQuestion = useCallback(
    (qIndex: number) => {
      if (finishingRef.current || pausedRef.current) return;
      const question = questionsRef.current[qIndex];
      if (!question) return;

      void prefetchMoreQuestionsIfNeeded(qIndex);

      if (qIndex > 0 && interruptCooldownRef.current > 0) {
        interruptCooldownRef.current = Math.max(
          0,
          interruptCooldownRef.current - 1,
        );
      }

      clearWordRevealTimer();
      setError(null);
      setInterruptBanner(null);
      interruptLockedRef.current = false;
      setInterruptLocked(false);
      setTranscript("");
      setInterim("");
      interimRef.current = "";
      setHasStartedInput(false);
      hasStartedInputRef.current = false;
      setIsHesitating(false);
      setIdleRemaining(IDLE_TIMEOUT_SEC);
      peakCollapsedLenRef.current = 0;
      peakUniqueWordsRef.current = 0;
      prevIdleBeepSecRef.current = IDLE_TIMEOUT_SEC;
      transcriptRef.current = "";
      skipUsedRef.current = false;
      lastInterruptCheckLenRef.current = 0;
      lastInterimCheckAtRef.current = 0;
      checksThisTurnRef.current = 0;
      interruptCheckInFlightRef.current = false;

      const words = question.text.trim().split(/\s+/).filter(Boolean);
      setRevealedWordCount(0);
      setOrbAudioLevel(0);

      setPhase("asking");
      phaseRef.current = "asking";
      const voiceIsMuted =
        mutedRef.current || !appSettingsRef.current.voiceEnabled;
      const nextQ = questionsRef.current[qIndex + 1];
      if (nextQ && !voiceIsMuted) void preloadVoice(nextQ.text);

      if (voiceIsMuted || !ttsSupported()) {
        setAiSpeaking(false);
        let step = 0;
        const speedMul = Math.max(0.7, appSettingsRef.current.speechRate || 1);
        const stepMs = Math.max(
          50,
          Math.min(
            125,
            Math.round(1450 / Math.max(1, words.length) / speedMul),
          ),
        );
        wordRevealTimerRef.current = window.setInterval(() => {
          if (pausedRef.current || phaseRef.current !== "asking") return;
          step += 1;
          setRevealedWordCount(step);
          if (step >= words.length) {
            clearWordRevealTimer();
            window.setTimeout(() => {
              if (phaseRef.current === "asking" && !pausedRef.current) {
                beginThinking(qIndex, false);
              }
            }, 320);
          }
        }, stepMs);
        return;
      }

      const prefix = qIndex === 0 ? "첫 번째 질문입니다. " : "";
      const spokenText = `${prefix}${question.text}`;
      const prefixRatio =
        prefix.length > 0 && spokenText.length > 0
          ? prefix.length / spokenText.length
          : 0;

      setAiSpeaking(true);
      speakHandleRef.current = speak(spokenText, {
        rate: appSettingsRef.current.speechRate,
        onStart: () => setAiSpeaking(true),
        onAudioLevel: (lvl) => {
          if (phaseRef.current === "asking" && !pausedRef.current) {
            setOrbAudioLevel(lvl);
          }
        },
        onProgress: (ratio) => {
          if (phaseRef.current !== "asking" || pausedRef.current) return;
          if (words.length === 0) return;
          if (ratio < prefixRatio) {
            setRevealedWordCount(0);
            return;
          }
          const qRatio =
            prefixRatio >= 0.99
              ? ratio
              : Math.min(1, (ratio - prefixRatio) / (1 - prefixRatio));
          const count = Math.min(
            words.length,
            Math.max(1, Math.ceil(qRatio * words.length)),
          );
          setRevealedWordCount(count);
        },
        onEnd: () => {
          setRevealedWordCount(words.length);
          setAiSpeaking(false);
          setOrbAudioLevel(0);
          if (phaseRef.current === "asking" && !pausedRef.current) {
            beginThinking(qIndex, false);
          }
        },
        onError: () => {
          setRevealedWordCount(words.length);
          setAiSpeaking(false);
          setOrbAudioLevel(0);
          if (phaseRef.current === "asking" && !pausedRef.current) {
            beginThinking(qIndex, false);
          }
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearWordRevealTimer, prefetchMoreQuestionsIfNeeded],
  );

  const goNext = useCallback(async () => {
    if (finishingRef.current) return;
    setTranscript("");
    setInterim("");
    transcriptRef.current = "";
    interimRef.current = "";
    clearAnswerTimer();
    clearWordRevealTimer();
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
    window.setTimeout(() => beginQuestion(next), 380);
  }, [
    clearAnswerTimer,
    clearWordRevealTimer,
    clearInterruptDebounce,
    stopListening,
    prefetchMoreQuestionsIfNeeded,
    beginQuestion,
    finishInterview,
  ]);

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
      interruptCooldownRef.current = INTERRUPT_COOLDOWN_QUESTIONS + 1;

      setInterruptBanner(cutLine);
      commitTurn(false, true, true);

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
        setOrbAudioLevel(0);
        interruptLockedRef.current = false;
        setInterruptLocked(false);
        setPhase("asking");
        phaseRef.current = "asking";
        void goNext();
      };

      const spokenCut = cutLine || "잠시만요, 핵심부터 다시 말씀해 주세요.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(spokenCut, {
          onAudioLevel: (lvl) => setOrbAudioLevel(lvl),
          onEnd: () => window.setTimeout(proceed, 320),
          onError: () => window.setTimeout(proceed, 900),
        });
      } else {
        window.setTimeout(proceed, 1200);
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
          interviewTone: interviewToneRef.current,
          targetSchool: targetSchoolRef.current,
          schoolBriefing: schoolBriefingRef.current,
          academicRecords: academicRecordsRef.current,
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

  const resetIdleWatchdog = useCallback(() => {
    lastMeaningfulAtRef.current = performance.now();
    prevIdleBeepSecRef.current = IDLE_TIMEOUT_SEC;
    setIdleRemaining(IDLE_TIMEOUT_SEC);
    setIsHesitating(false);
    if (!hasStartedInputRef.current) {
      hasStartedInputRef.current = true;
      setHasStartedInput(true);
    }
  }, []);

  /** Strictly checks if text genuinely made non-spam, non-deleted monotonic progress before resetting 5s idle timer. */
  const evaluateAntiBypassProgress = useCallback(
    (candidateText: string, source: "keyboard" | "mic") => {
      const m = computeProgressMetrics(candidateText);
      if (m.hasJunk) {
        setIsHesitating(true);
        return false;
      }
      const grewLength = m.collapsedLen > peakCollapsedLenRef.current;
      const grewUnique = m.uniqueWordCount > peakUniqueWordsRef.current;
      if (
        grewLength &&
        (grewUnique || m.collapsedLen >= peakCollapsedLenRef.current + 1)
      ) {
        peakCollapsedLenRef.current = m.collapsedLen;
        if (grewUnique) peakUniqueWordsRef.current = m.uniqueWordCount;
        resetIdleWatchdog();
        return true;
      }
      if (source === "mic" && candidateText.trim().length > 0) {
        setIsHesitating(true);
      }
      return false;
    },
    [resetIdleWatchdog],
  );

  const beginThinking = useCallback(
    (qIndex: number, interrupted: boolean, initialSec = THINK_SECONDS) => {
      if (finishingRef.current || pausedRef.current) return;
      setPhase("thinking");
      phaseRef.current = "thinking";
      setCountdown(initialSec);
      thinkRemainingOnPauseRef.current = initialSec;
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      let n = initialSec;
      countdownTimerRef.current = window.setInterval(() => {
        if (pausedRef.current || phaseRef.current !== "thinking") return;
        n -= 1;
        thinkRemainingOnPauseRef.current = n;
        setCountdown(n);
        if (n > 0 && appSettingsRef.current.sfxEnabled && !mutedRef.current) {
          playCountdownBeep(n <= 1);
        }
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

  const startListening = useCallback(() => {
    if (pausedRef.current) return;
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
        if (
          interruptLockedRef.current ||
          pausedRef.current ||
          phaseRef.current !== "answering"
        ) {
          return;
        }
        if (isFinal) {
          const { corrected, fixes } = autoCorrectKoreanInput(text, true);
          if (fixes.length > 0) showSpellNotice(fixes);
          const nextText = transcriptRef.current
            ? transcriptRef.current + " " + corrected
            : corrected;
          transcriptRef.current = nextText;
          interimRef.current = "";
          setTranscript(nextText);
          setInterim("");

          evaluateAntiBypassProgress(nextText, "mic");
          scheduleInterruptCheck(nextText);
        } else {
          interimRef.current = text;
          setInterim(text);
          const combined = transcriptRef.current
            ? transcriptRef.current + " " + text
            : text;

          evaluateAntiBypassProgress(combined, "mic");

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
            "마이크 권한이 거부되었습니다. 아래 입력창에 키보드로 답변하실 수 있습니다.",
          );
          setListening(false);
        }
      },
      onEnd: () => {
        setListening(false);
        if (
          phaseRef.current === "answering" &&
          !pausedRef.current &&
          useMic &&
          !mutedRef.current &&
          !interruptLockedRef.current
        ) {
          window.setTimeout(() => {
            if (
              phaseRef.current === "answering" &&
              !pausedRef.current &&
              !interruptLockedRef.current
            ) {
              startListening();
            }
          }, 250);
        }
      },
    });
    recognitionRef.current = rec;
  }, [
    useMic,
    evaluateAntiBypassProgress,
    scheduleInterruptCheck,
    showSpellNotice,
  ]);

  const aiCutIn = useCallback(
    (reason: "silence" | "user") => {
      if (finishingRef.current || pausedRef.current) return;
      clearAnswerTimer();
      clearInterruptDebounce();
      stopListening();
      const cutLine =
        reason === "silence"
          ? "답변이 이어지지 않아 다음 질문으로 넘어가겠습니다."
          : "확인했습니다. 다음 질문으로 넘어가겠습니다.";
      const voiceSilent =
        mutedRef.current ||
        !appSettingsRef.current.voiceEnabled ||
        !ttsSupported();
      if (!voiceSilent) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(cutLine, {
          rate: appSettingsRef.current.speechRate,
          onAudioLevel: (lvl) => setOrbAudioLevel(lvl),
          onEnd: () => {
            setAiSpeaking(false);
            setOrbAudioLevel(0);
            commitTurn(true, reason === "user");
            void goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            setOrbAudioLevel(0);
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

  const handleSubmitAnswer = useCallback(async () => {
    if (
      phaseRef.current !== "answering" ||
      pausedRef.current ||
      finishingRef.current ||
      interruptLockedRef.current
    ) {
      return;
    }
    const mergedRaw = `${transcriptRef.current}${
      interimRef.current
        ? (transcriptRef.current ? " " : "") + interimRef.current
        : ""
    }`.trim();
    const { corrected: text, fixes } = autoCorrectKoreanInput(mergedRaw, true);
    if (fixes.length > 0) {
      showSpellNotice(fixes);
    }
    transcriptRef.current = text;
    interimRef.current = "";
    setTranscript(text);
    setInterim("");

    if (!text || extractMeaningfulText(text).length < 2) {
      aiCutIn("silence");
      return;
    }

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
          interviewTone: interviewToneRef.current,
          previousTurns: prevTurns,
          targetSchool: targetSchoolRef.current,
          schoolBriefing: schoolBriefingRef.current,
          academicRecords: academicRecordsRef.current,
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
    showSpellNotice,
  ]);

  const startIdleWatchdogTimer = useCallback(
    (preserveRemainingSec?: number) => {
      clearAnswerTimer();
      const initialRem =
        typeof preserveRemainingSec === "number"
          ? Math.max(0.2, Math.min(IDLE_TIMEOUT_SEC, preserveRemainingSec))
          : IDLE_TIMEOUT_SEC;
      lastMeaningfulAtRef.current =
        performance.now() - (IDLE_TIMEOUT_SEC - initialRem) * 1000;
      prevIdleBeepSecRef.current = Math.ceil(initialRem);
      setIdleRemaining(Math.round(initialRem * 10) / 10);

      answerTimerRef.current = window.setInterval(() => {
        if (
          phaseRef.current !== "answering" ||
          pausedRef.current ||
          finishingRef.current ||
          interruptLockedRef.current
        ) {
          return;
        }
        const elapsedSec =
          (performance.now() - lastMeaningfulAtRef.current) / 1000;
        const rem = Math.max(0, IDLE_TIMEOUT_SEC - elapsedSec);
        const rounded = Math.round(rem * 10) / 10;
        setIdleRemaining(rounded);

        const ceilSec = Math.ceil(rem);
        if (
          ceilSec > 0 &&
          ceilSec <= 3 &&
          ceilSec < prevIdleBeepSecRef.current
        ) {
          prevIdleBeepSecRef.current = ceilSec;
          if (
            appSettingsRef.current.idleWarningBeep &&
            appSettingsRef.current.sfxEnabled &&
            !mutedRef.current
          ) {
            playCountdownBeep(ceilSec === 1);
          }
        }

        if (rem <= 0) {
          clearAnswerTimer();
          const combined = `${transcriptRef.current}${
            interimRef.current
              ? (transcriptRef.current ? " " : "") + interimRef.current
              : ""
          }`.trim();
          const metrics = computeProgressMetrics(combined);
          if (!metrics.hasJunk && extractMeaningfulText(combined).length >= 4) {
            void handleSubmitAnswer();
          } else {
            aiCutIn("silence");
          }
        }
      }, 100);
    },
    [clearAnswerTimer, aiCutIn, handleSubmitAnswer],
  );

  const beginAnswering = useCallback(
    (_qIndex: number, _interrupted: boolean) => {
      if (finishingRef.current || pausedRef.current) return;
      setPhase("answering");
      phaseRef.current = "answering";
      hasStartedInputRef.current = false;
      setHasStartedInput(false);
      setIsHesitating(false);
      peakCollapsedLenRef.current = 0;
      peakUniqueWordsRef.current = 0;
      startIdleWatchdogTimer();
      if (useMic && sttSupported()) {
        startListening();
      }
    },
    [useMic, startIdleWatchdogTimer, startListening],
  );

  const handlePauseInterview = useCallback(() => {
    if (
      pausedRef.current ||
      finishingRef.current ||
      phaseRef.current === "loading" ||
      phaseRef.current === "ready"
    ) {
      return;
    }
    pausedRef.current = true;
    setPaused(true);
    pausedFromPhaseRef.current = phaseRef.current;

    if (phaseRef.current === "answering") {
      const elapsedSec =
        (performance.now() - lastMeaningfulAtRef.current) / 1000;
      idleRemainingOnPauseRef.current = Math.max(
        0.3,
        IDLE_TIMEOUT_SEC - elapsedSec,
      );
      clearAnswerTimer();
      clearInterruptDebounce();
      stopListening();
    } else if (phaseRef.current === "thinking") {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
      }
    } else if (phaseRef.current === "asking") {
      interruptAI();
    }
  }, [clearAnswerTimer, clearInterruptDebounce, stopListening, interruptAI]);

  const handleResumeInterview = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    setShowPauseSettings(false);

    const savedPhase = pausedFromPhaseRef.current;
    if (savedPhase === "asking") {
      // Finish revealing full current question smoothly and move to answering prep
      const curQ = questionsRef.current[idxRef.current];
      if (curQ) {
        setRevealedWordCount(
          curQ.text.trim().split(/\s+/).filter(Boolean).length,
        );
      }
      beginThinking(idxRef.current, false, THINK_SECONDS);
      return;
    }
    if (savedPhase === "thinking") {
      beginThinking(
        idxRef.current,
        false,
        Math.max(1, thinkRemainingOnPauseRef.current),
      );
      return;
    }
    if (savedPhase === "answering") {
      // Restore EXACT remaining idle seconds so pause cannot bypass or refresh the 5s timer
      startIdleWatchdogTimer(idleRemainingOnPauseRef.current);
      if (useMic && sttSupported()) {
        startListening();
      }
    }
  }, [beginThinking, startIdleWatchdogTimer, useMic, startListening]);

  const handleSkip = useCallback(() => {
    if (skipUsedRef.current || interruptLockedRef.current || pausedRef.current)
      return;
    skipUsedRef.current = true;
    if (phaseRef.current === "asking") {
      interruptAI();
    }
    aiCutIn("user");
  }, [interruptAI, aiCutIn]);

  const handleInterrupt = useCallback(() => {
    if (phaseRef.current !== "asking" || pausedRef.current) return;
    interruptAI();
    if (q) {
      setRevealedWordCount(q.text.trim().split(/\s+/).filter(Boolean).length);
    }
    beginThinking(idxRef.current, true);
  }, [interruptAI, beginThinking, q]);

  const handleManualFinishEarly = useCallback(() => {
    if (finishingRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    if (phaseRef.current === "answering") {
      const combined = `${transcriptRef.current}${
        interimRef.current
          ? (transcriptRef.current ? " " : "") + interimRef.current
          : ""
      }`.trim();
      if (combined.length > 0) {
        transcriptRef.current = combined;
        commitTurn(false, true, false);
      }
    }
    void finishInterview();
  }, [commitTurn, finishInterview]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      setSfxMuted(next || !appSettingsRef.current.sfxEnabled);
      if (next) interruptAI();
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
      if (spellTimerRef.current !== null) {
        window.clearTimeout(spellTimerRef.current);
      }
      clearWordRevealTimer();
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
    warmup: "기본 질문",
    core: "핵심 질문",
    pressure: "압박 질문",
    followup: "꼬리 질문",
  };

  // Word-by-word display calculation
  const questionWords = q ? q.text.trim().split(/\s+/).filter(Boolean) : [];
  const displayedQuestion =
    phase === "asking"
      ? questionWords.slice(0, revealedWordCount).join(" ")
      : (q?.text ?? "");

  // 5-second silence / filler / keyboard inactivity urgency (0..1) — hidden while paused
  const isIdleCounting =
    !paused &&
    phase === "answering" &&
    !interruptLocked &&
    (isHesitating || idleRemaining < 4.5);

  const redProgress =
    !paused && phase === "answering" && !interruptLocked
      ? isHesitating
        ? Math.max(
            0,
            Math.min(1, (IDLE_TIMEOUT_SEC - idleRemaining) / IDLE_TIMEOUT_SEC),
          )
        : Math.max(0, Math.min(1, (4.5 - idleRemaining) / 4.5))
      : 0;

  const vignetteVars = {
    "--pg-vignette-opacity": redProgress.toFixed(3),
    "--pg-vignette-border": `${Math.round(redProgress * 6)}px`,
    "--pg-vignette-spread": `${Math.round(28 + redProgress * 64)}px`,
  } as React.CSSProperties;

  // Live 4-pillar admissions coaching detection
  const liveText = `${transcript} ${interim}`.trim();
  const hasConclusion =
    /결론|핵심|가장|이유는|목표는|생각합니다|라고 봅니다|입니다/.test(
      liveText,
    ) && liveText.length >= 10;
  const hasEvidence =
    /(\d+|%|명|번|주|개월|직접|실험|분석|비교|설계|측정|해결|기록)/.test(
      liveText,
    );
  const hasReflection =
    /(실패|어려|문제|한계|고민|수정|바꾸|개선|배웠|깨달|성장|느꼈|보완)/.test(
      liveText,
    );
  const schoolPrefix = targetSchool?.trim().slice(0, 2) ?? "";
  const hasSchoolFit =
    (schoolPrefix.length >= 2 && liveText.includes(schoolPrefix)) ||
    /(학교|전공|학과|교육과정|프로그램|인재상|동아리)/.test(liveText);
  const pillars = [
    { label: "결론 먼저", ok: hasConclusion },
    { label: "구체적 행동·근거", ok: hasEvidence },
    { label: "시행착오·성찰", ok: hasReflection },
    { label: "지원학교 연계", ok: hasSchoolFit },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas relative">
      {/* Progressive 5s Red Screen Vignette Border */}
      <div
        aria-hidden="true"
        className="pg-idle-vignette"
        style={vignetteVars}
      />

      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1.5 text-xs font-kr font-medium text-ink-muted hover:text-ink whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">나가기</span>
              </button>
              <span className="text-border-strong">|</span>
              <span className="font-mono-num text-xs font-semibold text-ink whitespace-nowrap">
                {mode.kind === "unlimited" ? (
                  <span className="inline-flex items-center gap-1">
                    <InfinityIcon className="w-3.5 h-3.5 text-accent-ink" />Q
                    {idx + 1}
                  </span>
                ) : (
                  `문항 ${idx + 1} / ${questions.length}`
                )}
              </span>
              {mode.kind === "timed" && (
                <span
                  className={`font-mono-num text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                    sessionRemaining <= 30
                      ? "text-danger-ink"
                      : "text-ink-muted"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">전체 </span>
                  {formatMMSS(sessionRemaining)}
                </span>
              )}
              {followUpCount > 0 && (
                <span className="hidden md:inline-flex items-center gap-1 text-xs font-kr text-ink-subtle">
                  <MessageCircleMore className="w-3.5 h-3.5" />
                  꼬리질문 {followUpCount}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {schoolBriefing && (
                <button
                  type="button"
                  onClick={() => setShowSchoolBriefing((v) => !v)}
                  className={`pg-btn px-2.5 sm:px-3 py-1.5 text-xs min-h-[38px] sm:min-h-0 whitespace-nowrap ${
                    showSchoolBriefing
                      ? "border-accent bg-accent-soft text-accent-ink"
                      : ""
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {schoolBriefing.schoolName}{" "}
                  </span>
                  <span>브리핑</span>
                </button>
              )}
              {phase !== "loading" && phase !== "ready" && (
                <button
                  type="button"
                  onClick={
                    paused ? handleResumeInterview : handlePauseInterview
                  }
                  className={`pg-btn px-2.5 sm:px-3 py-1.5 text-xs whitespace-nowrap min-h-[38px] sm:min-h-0 ${
                    paused
                      ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                      : ""
                  }`}
                  title={paused ? "면접 계속하기" : "면접 일시정지"}
                >
                  {paused ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      재개
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">일시정지</span>
                    </>
                  )}
                </button>
              )}
              <div className="hidden md:flex items-center gap-2">
                <CreditStatusBadge
                  credits={credits}
                  passExpiresAt={passExpiresAt}
                  hasActivePass={hasActivePass}
                  hasPremium={hasPremium}
                  dailyPassCount={dailyPassCount}
                  dailyPassLimit={dailyPassLimit}
                  dailyPassRemaining={dailyPassRemaining}
                  loading={creditsLoading}
                />
                <ThemeToggleButton compact />
                <SettingsHeaderButton compact />
              </div>
              {(mode.kind === "unlimited" ||
                (mode.kind === "timed" && turns.length > 0)) && (
                <button
                  type="button"
                  onClick={handleManualFinishEarly}
                  className="pg-btn-primary px-2.5 sm:px-3.5 py-1.5 text-xs whitespace-nowrap min-h-[38px] sm:min-h-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">면접 종료 · 리포트</span>
                  <span className="sm:hidden">종료</span>
                </button>
              )}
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
            </div>
          </div>

          <div className="h-1 bg-border overflow-hidden -mx-3.5 sm:-mx-6">
            <div
              className="h-full bg-accent transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col gap-5">
        {showSchoolBriefing && schoolBriefing && (
          <div className="pg-card p-4 sm:p-5 space-y-3 animate-pg-fade-up">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-kr">
                <BookOpen className="w-4 h-4 text-accent-ink" />
                <span className="font-bold text-ink">
                  면접관 사전 분석 정보: {schoolBriefing.schoolName}
                </span>
                {schoolBriefing.location && (
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    · <MapPin className="w-3 h-3 text-accent-ink" />
                    {schoolBriefing.location}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowSchoolBriefing(false)}
                className="font-kr text-xs text-ink-subtle hover:text-ink"
              >
                닫기
              </button>
            </div>
            <p className="font-kr text-xs text-ink-secondary leading-relaxed">
              {schoolBriefing.summary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs font-kr">
              {schoolBriefing.foundingPhilosophy && (
                <div className="rounded-md border border-border bg-surface-muted p-2.5 space-y-0.5">
                  <p className="font-semibold text-ink">건학 이념 · 목표</p>
                  <p className="text-ink-muted leading-relaxed">
                    {schoolBriefing.foundingPhilosophy}
                  </p>
                </div>
              )}
              {schoolBriefing.talentProfile && (
                <div className="rounded-md border border-border bg-surface-muted p-2.5 space-y-0.5">
                  <p className="font-semibold text-ink">핵심 인재상</p>
                  <p className="text-ink-muted leading-relaxed">
                    {schoolBriefing.talentProfile}
                  </p>
                </div>
              )}
              {schoolBriefing.curriculumHighlights &&
                schoolBriefing.curriculumHighlights.length > 0 && (
                  <div className="rounded-md border border-border bg-surface-muted p-2.5 space-y-0.5">
                    <p className="font-semibold text-ink">교육과정 특징</p>
                    <ul className="text-ink-muted list-disc pl-4 space-y-0.5">
                      {schoolBriefing.curriculumHighlights
                        .slice(0, 3)
                        .map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                    </ul>
                  </div>
                )}
              {schoolBriefing.admissionFocus &&
                schoolBriefing.admissionFocus.length > 0 && (
                  <div className="rounded-md border border-border bg-surface-muted p-2.5 space-y-0.5">
                    <p className="font-semibold text-ink">중점 평가 요소</p>
                    <ul className="text-ink-muted list-disc pl-4 space-y-0.5">
                      {schoolBriefing.admissionFocus
                        .slice(0, 3)
                        .map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                    </ul>
                  </div>
                )}
            </div>
            {schoolBriefing.keyFacts.length > 0 && (
              <ul className="font-kr text-xs text-ink-muted list-disc pl-4 space-y-0.5">
                {schoolBriefing.keyFacts.slice(0, 3).map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {phase === "loading" ? (
          <div className="flex-1 flex flex-col justify-center py-8">
            <InterviewPrepLoader
              headline="면접 평가 리포트를 작성하고 있습니다"
              subtitle="모든 질문에 대한 답변 논리, 지원 학교 연계도, 개선 모범 답안을 분석 중입니다."
              steps={[
                "질문별 논리 구조 및 핵심 근거 검토",
                "지원 학교 이해도 및 진위 검증 반영",
                "맞춤형 모범 답안 및 재작성 피드백 생성",
              ]}
            />
          </div>
        ) : (
          <>
            {/* Interviewer Stage Card with Circular Voice Orb & Word-by-Word Question */}
            <section className="pg-card p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-border">
                <div>
                  <p className="font-kr text-sm font-bold text-ink">
                    {interviewerMeta.roleTitle}
                  </p>
                  <p className="font-kr text-xs text-ink-subtle">
                    {targetSchool.trim()
                      ? `${targetSchool.trim()} 입학 전형 면접`
                      : "실전 입학 면접"}{" "}
                    · {interviewerMeta.styleTag}
                  </p>
                </div>

                {/* Live Phase & 5s Idle/Hesitation Readout */}
                <div className="flex items-center gap-3">
                  {phase === "asking" && (
                    <span className="text-xs font-kr text-accent-ink font-medium">
                      {aiSpeaking ? "면접관 발화 중" : "질문 표시 중"}
                    </span>
                  )}
                  {phase === "thinking" && (
                    <span className="font-mono-num text-xs font-semibold text-warning-ink">
                      답변 준비 {countdown}초
                    </span>
                  )}
                  {phase === "answering" && (
                    <span
                      className={`font-mono-num text-xs sm:text-sm font-bold ${
                        isIdleCounting ? "text-danger-ink" : "text-success"
                      }`}
                    >
                      {isIdleCounting
                        ? useMic
                          ? `${
                              isHesitating
                                ? "머뭇거림(음·어) 감지"
                                : "무응답 감지"
                            } · ${idleRemaining.toFixed(1)}초`
                          : `입력 멈춤 · ${idleRemaining.toFixed(1)}초`
                        : hasStartedInput
                          ? "답변 중 · 시간 무제한"
                          : useMic
                            ? "말씀을 시작하세요"
                            : "입력을 시작하세요"}
                    </span>
                  )}
                  {phase === "reviewing" && (
                    <span className="font-kr text-xs text-ink-subtle">
                      답변 검토 중…
                    </span>
                  )}
                </div>
              </div>

              {phase === "ready" ? (
                <div className="py-10 text-center space-y-3">
                  <p className="font-kr text-sm text-ink-muted">
                    잠시 후 첫 번째 면접 질문이 시작됩니다
                  </p>
                  <p className="font-mono-num text-5xl font-bold text-accent-ink">
                    {readyCountdown}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <VoiceOrb
                      speaking={aiSpeaking}
                      listening={phase === "answering" && useMic && listening}
                      audioLevel={orbAudioLevel}
                      urgentRatio={redProgress}
                    />

                    <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                      <div className="flex items-center justify-center sm:justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs font-kr text-ink-subtle">
                          <span className="font-semibold text-accent-ink">
                            {difficultyLabel[q?.difficulty ?? "core"] ??
                              "핵심 질문"}
                          </span>
                          {q?.reason && (
                            <>
                              <span>·</span>
                              <span>
                                {q.reason === "interrupt"
                                  ? "허점·나열 검증 꼬리질문"
                                  : q.reason}
                              </span>
                            </>
                          )}
                        </div>

                        {phase === "asking" && !interruptBanner && (
                          <button
                            type="button"
                            onClick={handleInterrupt}
                            className="font-kr text-xs font-medium text-accent-ink hover:underline"
                          >
                            질문 건너뛰고 바로 답변 →
                          </button>
                        )}
                      </div>

                      <h2
                        className="font-kr text-xl sm:text-2xl font-bold text-ink leading-snug min-h-[3.5rem]"
                        aria-live="polite"
                      >
                        {displayedQuestion || (
                          <span className="text-ink-subtle font-normal text-base">
                            면접관이 질문을 말하고 있습니다…
                          </span>
                        )}
                      </h2>
                    </div>
                  </div>

                  {interruptBanner && (
                    <div className="rounded-lg border border-danger-border bg-danger-soft p-3.5 text-xs font-kr text-danger-ink flex items-start gap-2 animate-pg-fade-up">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">면접관 중간 개입</p>
                        <p className="mt-0.5">{interruptBanner}</p>
                      </div>
                    </div>
                  )}

                  {phase === "answering" && (
                    <div className="rounded-lg border border-border bg-surface-muted p-4 min-h-[76px] space-y-2">
                      <div className="flex items-center justify-between text-xs font-kr text-ink-subtle gap-2 flex-wrap">
                        <span>
                          {useMic
                            ? listening
                              ? "말을 이어가는 동안 시간 제한이 없습니다. (무응답·머뭇거림 시 5초 카운트)"
                              : "마이크 대기 중입니다. 아래 입력창에 직접 작성할 수도 있습니다."
                            : "타자를 입력하는 동안 시간 제한이 없습니다. (입력 멈춤 시 5초 카운트)"}
                        </span>
                        <span className="font-mono-num shrink-0">
                          {liveText.length}자
                        </span>
                      </div>
                      {liveText ? (
                        <p className="font-kr text-sm text-ink leading-relaxed">
                          {transcript}
                          {interim && (
                            <span className="text-ink-subtle">
                              {transcript ? " " : ""}
                              {interim}
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="font-kr text-xs text-ink-placeholder">
                          핵심 결론부터 한 문장으로 꺼낸 뒤, 내가 직접 한 행동과
                          배운 점을 이어서 답해 보세요.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Answering Controls & Live 4-Pillar Structure Coach */}
            {phase === "answering" && (
              <section className="pg-card p-5 space-y-4 animate-pg-fade-up">
                <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-border">
                  <span className="font-kr text-xs font-semibold text-ink-secondary">
                    실시간 답변 기준 확인
                  </span>
                  <div className="flex items-center gap-3 flex-wrap text-xs font-kr">
                    {pillars.map((p) => (
                      <span
                        key={p.label}
                        className={`inline-flex items-center gap-1 ${
                          p.ok
                            ? "text-success font-semibold"
                            : "text-ink-subtle"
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
                </div>

                {spellFixNotice && (
                  <p className="font-kr text-xs text-success">
                    {spellFixNotice}
                  </p>
                )}

                <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-end">
                  <div className="flex-1">
                    <textarea
                      rows={2}
                      value={transcript}
                      disabled={interruptLocked || paused}
                      onChange={(e) => {
                        if (interruptLocked || paused) return;
                        const rawVal = e.target.value;
                        const isComposing = (e.nativeEvent as InputEvent)
                          .isComposing;
                        let val = rawVal;
                        if (!isComposing) {
                          const { corrected, fixes } = autoCorrectKoreanInput(
                            rawVal,
                            false,
                          );
                          val = corrected;
                          if (fixes.length > 0) {
                            showSpellNotice(fixes);
                          }
                        }
                        setTranscript(val);
                        transcriptRef.current = val;
                        // Anti-bypass: timer only resets when valid non-filler, non-deleted content exceeds previous peak
                        evaluateAntiBypassProgress(val, "keyboard");
                        scheduleInterruptCheck(val);
                      }}
                      onBlur={() => {
                        if (interruptLocked || paused) return;
                        const { corrected, fixes } = autoCorrectKoreanInput(
                          transcriptRef.current,
                          true,
                        );
                        if (corrected !== transcriptRef.current) {
                          transcriptRef.current = corrected;
                          setTranscript(corrected);
                          showSpellNotice(fixes);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (interruptLocked || paused) return;
                        // Intentionally do NOT reset idle timer on keyDown so deleting/holding keys/arrows cannot bypass 5s rule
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
                          ? "면접관의 후속 질문으로 넘어갑니다."
                          : useMic
                            ? "음성 인식 중이거나 여기에 직접 답변을 입력하세요 (Enter 제출)"
                            : "답변을 입력하세요 (맞춤법 자동 보정 · Enter 제출)"
                      }
                      className="pg-input w-full px-3.5 sm:px-4 py-2.5 font-kr text-base sm:text-sm min-h-[48px] resize-none disabled:opacity-50"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() => void handleSubmitAnswer()}
                      disabled={interruptLocked}
                      className="pg-btn-primary flex-1 sm:flex-initial px-4 py-2.5 text-xs min-h-[44px] sm:min-h-0"
                    >
                      답변 제출
                    </button>
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="pg-btn flex-1 sm:flex-initial px-3.5 py-2.5 text-xs min-h-[44px] sm:min-h-0"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      건너뛰기
                    </button>
                    {useMic && (
                      <button
                        type="button"
                        onClick={() => {
                          if (interruptLocked) return;
                          if (listening) stopListening();
                          else startListening();
                        }}
                        disabled={interruptLocked}
                        className="pg-btn flex-1 sm:flex-initial px-3.5 py-2.5 text-xs min-h-[44px] sm:min-h-0"
                      >
                        {listening ? (
                          <>
                            <Square className="w-3.5 h-3.5 text-danger-ink" />
                            마이크 중지
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5 text-accent-ink" />
                            마이크 켜기
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {error && (
              <div className="rounded-lg border border-warning-border bg-warning-soft text-warning-ink px-4 py-3 text-xs flex items-center gap-2 font-kr">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            {turns.length > 0 && (
              <details className="pg-card">
                <summary className="cursor-pointer px-5 py-3 text-xs text-ink-secondary select-none font-kr font-semibold">
                  이전 질문 및 답변 기록 보기 ({turns.length}건)
                </summary>
                <div className="px-5 pb-4 space-y-2.5 border-t border-border pt-3">
                  {turns.map((t, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-border bg-surface-muted px-4 py-3 space-y-1"
                    >
                      <p className="text-xs text-ink-subtle font-kr">
                        Q{i + 1} ·{" "}
                        {difficultyLabel[t.difficulty] ?? t.difficulty}
                        {t.skipped && (
                          <span className="text-danger-ink ml-2">· 건너뜀</span>
                        )}
                        {t.interruptedByAi && (
                          <span className="text-danger-ink ml-2">
                            · 면접관 개입
                          </span>
                        )}
                      </p>
                      <p className="font-kr text-sm font-semibold text-ink">
                        {t.question}
                      </p>
                      <p className="font-kr text-sm text-ink-muted">
                        {t.transcript || "(답변 없음)"}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
      </main>

      {/* Mid-Interview Pause Modal */}
      {paused && !showPauseSettings && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-overlay backdrop-blur-[2px] px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-label="면접 일시정지"
        >
          <div className="pg-card w-full max-w-md p-6 space-y-5 shadow-xl animate-pg-fade-up">
            <div className="space-y-1 border-b border-border pb-4">
              <div className="flex items-center gap-2 text-xs font-kr font-semibold text-accent-ink">
                <Pause className="w-3.5 h-3.5" />
                면접 일시정지 중
              </div>
              <h2 className="font-display text-lg font-bold text-ink">
                잠시 호흡을 고르고 이어서 진행하세요
              </h2>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                일시정지 중에는 전체 제한 시간과 무응답 감지 타이머가 멈추며,
                재개 시 직전 남은 초에서 그대로 이어집니다.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleResumeInterview}
                className="pg-btn-primary w-full py-3 text-sm font-kr"
              >
                <Play className="w-4 h-4" />
                면접 계속하기
              </button>

              <button
                type="button"
                onClick={() => setShowPauseSettings(true)}
                className="pg-btn w-full py-2.5 text-xs font-kr"
              >
                <Settings className="w-3.5 h-3.5 text-ink-muted" />
                음성 속도 · 설정 열기
              </button>

              {(turns.length > 0 || phase === "answering") && (
                <button
                  type="button"
                  onClick={handleManualFinishEarly}
                  className="pg-btn w-full py-2.5 text-xs font-kr"
                >
                  <Check className="w-3.5 h-3.5 text-accent-ink" />
                  지금까지 답변으로 종료 · 리포트 보기
                </button>
              )}

              <button
                type="button"
                onClick={onExit}
                className="pg-btn w-full py-2.5 text-xs font-kr text-ink-muted"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                면접실 나가기
              </button>
            </div>
          </div>
        </div>
      )}

      {paused && showPauseSettings && (
        <SettingsModal onClose={() => setShowPauseSettings(false)} />
      )}
    </div>
  );
}
