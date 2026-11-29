import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import LoginScreen from "@/components/passgate/LoginScreen";
import LobbyScreen from "@/components/passgate/LobbyScreen";
import SetupScreen from "@/components/passgate/SetupScreen";
import InterviewScreen from "@/components/passgate/InterviewScreen";
import FeedbackScreen from "@/components/passgate/FeedbackScreen";
import type {
  FeedbackSummary,
  InterviewerId,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  InterviewRunStats,
  SchoolBriefing,
  Turn,
} from "@/lib/passgate/types";
import { generateQuestions, prepareSchoolBriefing } from "@/lib/passgate/ai";
import { initGlobalSfx } from "@/lib/passgate/sfx";
import { resetVoiceCache } from "@/lib/passgate/speech";
import { ensureServerAiStatus } from "@/lib/passgate/apiKeyStore";
import {
  getStoredSession,
  signInGuest,
  signOutLocal,
  syncSessionWithServer,
  type AppUser,
} from "@/lib/passgate/auth";
import {
  applyUserBackgroundTheme,
  recordRunToServer,
  type RecordRunResponse,
} from "@/lib/passgate/socialClient";

type AuthState = "checking" | "unauthed" | "authed" | "guest";
type Phase = "lobby" | "setup" | "loading-questions" | "interview" | "feedback";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [user, setUser] = useState<AppUser | null>(null);
  const [phase, setPhase] = useState<Phase>("lobby");
  const [selectedInterviewer, setSelectedInterviewer] =
    useState<InterviewerId>("warm_mentor");
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [targetSchool, setTargetSchool] = useState("");
  const [schoolBriefing, setSchoolBriefing] = useState<SchoolBriefing | null>(
    null,
  );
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
  const [lastRunStats, setLastRunStats] = useState<InterviewRunStats | null>(
    null,
  );
  const [lastRunReward, setLastRunReward] = useState<RecordRunResponse | null>(
    null,
  );

  useEffect(() => {
    initGlobalSfx();
    void ensureServerAiStatus();
    const stored = getStoredSession();
    if (stored) {
      setUser(stored);
      setAuthState(stored.isGuest ? "guest" : "authed");
      void syncSessionWithServer(stored);
    } else {
      setAuthState("unauthed");
    }
  }, []);

  const handleAuth = useCallback((authedUser: AppUser) => {
    setUser(authedUser);
    setAuthState("authed");
    setPhase("lobby");
  }, []);

  const handleGuest = useCallback(() => {
    setUser(signInGuest());
    setAuthState("guest");
    setSelectedInterviewer("warm_mentor");
    applyUserBackgroundTheme("arcade_indigo");
    setPhase("lobby");
  }, []);

  const handleSignOut = useCallback(() => {
    signOutLocal();
    setUser(null);
    setActiveResume("");
    setTargetSchool("");
    setSchoolBriefing(null);
    setSelectedInterviewer("warm_mentor");
    applyUserBackgroundTheme("arcade_indigo");
    setAuthState("unauthed");
    setPhase("lobby");
  }, []);

  const startInterview = useCallback(
    async (
      lvl: InterviewLevel,
      resume: string,
      mic: boolean,
      mode: InterviewMode,
      schoolName = "",
    ) => {
      const safeMode: InterviewMode =
        mode.kind === "unlimited" && user?.isGuest
          ? { kind: "count", count: 7 }
          : mode;
      const cleanSchool = schoolName.trim();
      setLevel(lvl);
      setTargetSchool(cleanSchool);
      setSchoolBriefing(null);
      setUseMic(mic);
      setInterviewMode(safeMode);
      setActiveResume(resume);
      resetVoiceCache();
      setPhase("loading-questions");

      const briefing = cleanSchool
        ? await prepareSchoolBriefing(cleanSchool, lvl)
        : null;
      setSchoolBriefing(briefing);

      const initialCount = safeMode.kind === "count" ? safeMode.count : 7;
      const { questions: qs } = await generateQuestions(
        lvl,
        resume,
        initialCount,
        [],
        selectedInterviewer,
        [],
        cleanSchool,
        briefing,
      );
      setQuestions(qs);
      setRunKey((k) => k + 1);
      setPhase("interview");
    },
    [user?.isGuest, selectedInterviewer],
  );

  const finishInterview = useCallback(
    async (
      _t: Turn[],
      fb: FeedbackSummary,
      src: "ai" | "local",
      runStats: InterviewRunStats,
    ) => {
      setActiveResume("");
      setFeedback(fb);
      setFeedbackSource(src);
      setLastRunStats(runStats);
      setLastRunReward(null);
      setPhase("feedback");
      if (user && !user.isGuest) {
        const reward = await recordRunToServer({
          answeredCount: runStats.answeredCount,
          overall: fb.overall,
          finalStars: runStats.finalStars,
          timeToFiveStarsSec: runStats.timeToFiveStarsSec,
          questionScores: runStats.questionScores,
        });
        if (reward) {
          setLastRunReward(reward);
        }
      }
    },
    [user],
  );

  const restart = useCallback(() => {
    setFeedback(null);
    setLastRunStats(null);
    setLastRunReward(null);
    setRunKey((k) => k + 1);
    setPhase("interview");
  }, []);

  const goHome = useCallback(() => {
    setActiveResume("");
    setTargetSchool("");
    setSchoolBriefing(null);
    setPhase("lobby");
    setQuestions([]);
    setFeedback(null);
    setLastRunStats(null);
    setLastRunReward(null);
  }, []);

  if (authState === "checking") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-pixel-blink text-[#ffd700]" />
        <p className="font-kr text-sm text-[#dce7ff]">로딩 중…</p>
      </div>
    );
  }
  if (authState === "unauthed") {
    return <LoginScreen onAuth={handleAuth} onGuest={handleGuest} />;
  }
  if (phase === "loading-questions") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Loader2 className="w-8 h-8 animate-pixel-blink text-[#ffd700]" />
        <p className="font-pixel text-sm text-[#ffd700]">LOADING…</p>
        <p className="font-kr text-sm text-[#dce7ff]">
          {targetSchool
            ? `면접관이 ${targetSchool} 기본 정보와 자소서를 검토하고 있어요…`
            : "면접관이 자소서를 읽고 있어요…"}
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
        interviewerId={selectedInterviewer}
        targetSchool={targetSchool}
        schoolBriefing={schoolBriefing}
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
        isGuest={isGuest}
        targetSchool={targetSchool}
        runStats={lastRunStats}
        runReward={lastRunReward}
        onRestart={restart}
        onHome={goHome}
      />
    );
  }
  if (phase === "setup") {
    return (
      <SetupScreen
        isGuest={isGuest}
        userEmail={user?.username ?? null}
        selectedInterviewer={selectedInterviewer}
        onChangeInterviewer={setSelectedInterviewer}
        onBackToLobby={() => setPhase("lobby")}
        onStart={startInterview}
        onSignOut={handleSignOut}
      />
    );
  }
  return (
    <LobbyScreen
      isGuest={isGuest}
      username={user?.username ?? null}
      selectedInterviewer={selectedInterviewer}
      onSelectInterviewer={setSelectedInterviewer}
      onGoSetup={() => setPhase("setup")}
      onSignOut={handleSignOut}
    />
  );
}
