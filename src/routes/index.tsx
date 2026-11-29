import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import LoginScreen from "@/components/passgate/LoginScreen";
import SetupScreen from "@/components/passgate/SetupScreen";
import InterviewScreen from "@/components/passgate/InterviewScreen";
import FeedbackScreen from "@/components/passgate/FeedbackScreen";
import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  Turn,
} from "@/lib/passgate/types";
import { generateQuestions } from "@/lib/passgate/ai";
import {
  getStoredSession,
  signInGuest,
  signOutLocal,
  type AppUser,
} from "@/lib/passgate/auth";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "passgate · 입시 면접 연습" },
      {
        name: "description",
        content:
          "자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.",
      },
      { property: "og:title", content: "passgate · 입시 면접 연습" },
      {
        property: "og:description",
        content:
          "자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type AuthState = "checking" | "unauthed" | "authed" | "guest";
type Phase = "setup" | "loading-questions" | "interview" | "feedback";

function Index() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [user, setUser] = useState<AppUser | null>(null);
  const [phase, setPhase] = useState<Phase>("setup");
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [activeResume, setActiveResume] = useState("");
  const [useMic, setUseMic] = useState(true);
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
    async (lvl: InterviewLevel, resume: string, mic: boolean) => {
      setLevel(lvl);
      setUseMic(mic);
      setActiveResume(resume);
      setPhase("loading-questions");
      const { questions: qs } = await generateQuestions(lvl, resume, 7);
      setQuestions(qs);
      setRunKey((k) => k + 1);
      setPhase("interview");
    },
    [],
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
