import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import LoginScreen from "@/components/passgate/LoginScreen";
import SetupScreen from "@/components/passgate/SetupScreen";
import InterviewScreen from "@/components/passgate/InterviewScreen";
import FeedbackScreen from "@/components/passgate/FeedbackScreen";
import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  Turn,
} from "@/lib/passgate/types";
import { generateQuestions } from "@/lib/passgate/ai";
import { resetVoiceCache } from "@/lib/passgate/speech";
import {
  getStoredSession,
  signInGuest,
  signOutLocal,
  type AppUser,
} from "@/lib/passgate/auth";

type AuthState = "checking" | "unauthed" | "authed" | "guest";
type Phase = "setup" | "loading-questions" | "interview" | "feedback";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [user, setUser] = useState<AppUser | null>(null);
  const [phase, setPhase] = useState<Phase>("setup");
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [activeResume, setActiveResume] = useState("");
  const [useMic, setUseMic] = useState(true);
  const [interviewMode, setInterviewMode] = useState<InterviewMode>({
    kind: "count",
    count: 7,
  });
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [runKey, setRunKey] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null);
  const [feedbackSource, setFeedbackSource] = useState<"ai" | "local">("local");

  useEffect(() => {
    const stored = getStoredSession();
    if (stored) {
      setUser(stored);
      setAuthState(stored.isGuest ? "guest" : "authed");
    } else {
      setAuthState("unauthed");
    }
  }, []);

  const handleAuth = useCallback((authedUser: AppUser) => {
    setUser(authedUser);
    setAuthState("authed");
  }, []);

  const handleGuest = useCallback(() => {
    setUser(signInGuest());
    setAuthState("guest");
  }, []);

  const handleSignOut = useCallback(() => {
    signOutLocal();
    setUser(null);
    setActiveResume("");
    setAuthState("unauthed");
    setPhase("setup");
  }, []);

  const startInterview = useCallback(
    async (
      lvl: InterviewLevel,
      resume: string,
      mic: boolean,
      mode: InterviewMode,
    ) => {
      const safeMode: InterviewMode =
        mode.kind === "unlimited" && user?.isGuest
          ? { kind: "count", count: 7 }
          : mode;
      setLevel(lvl);
      setUseMic(mic);
      setInterviewMode(safeMode);
      setActiveResume(resume);
      resetVoiceCache();
      setPhase("loading-questions");
      const initialCount = safeMode.kind === "count" ? safeMode.count : 7;
      const { questions: qs } = await generateQuestions(
        lvl,
        resume,
        initialCount,
      );
      setQuestions(qs);
      setRunKey((k) => k + 1);
      setPhase("interview");
    },
    [user?.isGuest],
  );

  const finishInterview = useCallback(
    (_t: Turn[], fb: FeedbackSummary, src: "ai" | "local") => {
      setActiveResume("");
      setFeedback(fb);
      setFeedbackSource(src);
      setPhase("feedback");
    },
    [],
  );

  const restart = useCallback(() => {
    setFeedback(null);
    setRunKey((k) => k + 1);
    setPhase("interview");
  }, []);

  const goHome = useCallback(() => {
    setActiveResume("");
    setPhase("setup");
    setQuestions([]);
    setFeedback(null);
  }, []);

  if (authState === "checking") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-pixel-blink text-[#ffd700]" />
        <p className="font-kr text-sm text-[#a0a0a0]">로딩 중…</p>
      </div>
    );
  }
  if (authState === "unauthed") {
    return <LoginScreen onAuth={handleAuth} onGuest={handleGuest} />;
  }
  if (phase === "loading-questions") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 animate-pixel-blink text-[#ffd700]" />
        <p className="font-pixel text-sm text-[#ffd700]">LOADING…</p>
        <p className="font-kr text-sm text-[#a0a0a0]">
          면접관이 자소서를 읽고 있어요…
        </p>
      </div>
    );
  }
  const isGuest = user?.isGuest ?? false;
  if (phase === "interview") {
    return (
      <InterviewScreen
        key={runKey}
        level={level}
        resume={activeResume}
        useMic={useMic}
        mode={interviewMode}
        questions={questions}
        isGuest={isGuest}
        onFinish={finishInterview}
        onExit={goHome}
      />
    );
  }
  if (phase === "feedback" && feedback) {
    return (
      <FeedbackScreen
        feedback={feedback}
        source={feedbackSource}
        onRestart={restart}
        onHome={goHome}
      />
    );
  }
  return (
    <SetupScreen
      isGuest={isGuest}
      userEmail={user?.username ?? null}
      onStart={startInterview}
      onSignOut={handleSignOut}
    />
  );
}
