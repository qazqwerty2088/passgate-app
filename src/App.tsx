import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import ErrorBoundary from "@/components/passgate/ErrorBoundary";
import LoginScreen from "@/components/passgate/LoginScreen";
import LobbyScreen, {
  type DashboardSection,
} from "@/components/passgate/LobbyScreen";
import SetupScreen from "@/components/passgate/SetupScreen";
import InterviewScreen from "@/components/passgate/InterviewScreen";
import FeedbackScreen from "@/components/passgate/FeedbackScreen";
import InterviewPrepLoader from "@/components/passgate/InterviewPrepLoader";
import PaymentModal from "@/components/passgate/PaymentModal";
import AdminScreen from "@/components/passgate/AdminScreen";
import {
  isAdminEmail,
  PAYMENT_CONFIG,
  type PaymentPlanType,
} from "@/config/paymentConfig";
import type {
  AcademicRecords,
  FeedbackSummary,
  InterviewerId,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  InterviewRunStats,
  InterviewTone,
  PreselectedSchool,
  SchoolBriefing,
  Turn,
} from "@/lib/passgate/types";
import {
  AiRequestError,
  fetchCreditsMe,
  generateQuestions,
  prepareSchoolBriefing,
  type EntitlementSnapshot,
} from "@/lib/passgate/ai";
import { resetVoiceCache } from "@/lib/passgate/speech";
import { ensureServerAiStatus } from "@/lib/passgate/apiKeyStore";
import { initThemeSync } from "@/lib/passgate/theme";
import {
  getStoredSession,
  signInGuest,
  signOutLocal,
  syncSessionWithServer,
  type AppUser,
} from "@/lib/passgate/auth";
import {
  ensureFirestoreUserDoc,
  signInWithGoogleFirebase,
  signOutFirebase,
  subscribeFirebaseAuth,
} from "@/lib/passgate/firebase";
import {
  recordRunToServer,
  type RecordRunResponse,
} from "@/lib/passgate/socialClient";
import {
  buildHistoryEntry,
  saveLocalHistoryEntry,
} from "@/lib/passgate/historyStore";

type AuthState = "checking" | "unauthed" | "authed" | "guest";
type Phase = "lobby" | "setup" | "loading-questions" | "interview" | "feedback";

function deriveSocialUsername(fbUser: FirebaseUser): string {
  const emailPrefix = fbUser.email?.split("@")[0] ?? "";
  const cleanedEmail = emailPrefix.toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (cleanedEmail.length >= 3) return cleanedEmail.slice(0, 20);
  const cleanedDisplay = (fbUser.displayName ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  if (cleanedDisplay.length >= 3) return cleanedDisplay.slice(0, 20);
  return `u_${fbUser.uid
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase()
    .slice(0, 14)}`;
}

type EntitlementState = {
  credits: number | null;
  passExpiresAt: number;
  hasActivePass: boolean;
  hasPremium: boolean;
  dailyPassCount: number;
  dailyPassLimit: number;
  dailyPassRemaining: number;
};

const DEFAULT_ENTITLEMENTS: EntitlementState = {
  credits: null,
  passExpiresAt: 0,
  hasActivePass: false,
  hasPremium: false,
  dailyPassCount: 0,
  dailyPassLimit: PAYMENT_CONFIG.sevenDayPass.dailyLimit,
  dailyPassRemaining: PAYMENT_CONFIG.sevenDayPass.dailyLimit,
};

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname : "/",
  );
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [user, setUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [entitlements, setEntitlements] =
    useState<EntitlementState>(DEFAULT_ENTITLEMENTS);
  const [creditsLoading, setCreditsLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentInitialPlan, setPaymentInitialPlan] =
    useState<PaymentPlanType>("credit_pack");
  const [interviewSessionId, setInterviewSessionId] = useState<string | null>(
    null,
  );
  const [phase, setPhase] = useState<Phase>("lobby");
  const [selectedInterviewer, setSelectedInterviewer] =
    useState<InterviewerId>("warm_mentor");
  const [interviewTone, setInterviewTone] = useState<InterviewTone>("formal");
  const [preselectedSchool, setPreselectedSchool] =
    useState<PreselectedSchool | null>(null);
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [targetSchool, setTargetSchool] = useState("");
  const [schoolBriefing, setSchoolBriefing] = useState<SchoolBriefing | null>(
    null,
  );
  const [activeResume, setActiveResume] = useState("");
  const [academicRecords, setAcademicRecords] =
    useState<AcademicRecords | null>(null);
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
  const [lobbySection, setLobbySection] =
    useState<DashboardSection>("overview");

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    if (
      typeof window !== "undefined" &&
      window.location.pathname !== nextPath
    ) {
      window.history.pushState({}, "", nextPath);
      setPathname(nextPath);
    }
  }, []);

  const applyEntitlementSnapshot = useCallback((patch: EntitlementSnapshot) => {
    setEntitlements((prev) => {
      const nextPassExpiresAt =
        typeof patch.passExpiresAt === "number"
          ? patch.passExpiresAt
          : prev.passExpiresAt;
      const nextHasActivePass =
        typeof patch.hasActivePass === "boolean"
          ? patch.hasActivePass
          : nextPassExpiresAt > Date.now();
      const nextDailyLimit =
        typeof patch.dailyPassLimit === "number"
          ? patch.dailyPassLimit
          : prev.dailyPassLimit;
      const nextDailyCount =
        typeof patch.dailyPassCount === "number"
          ? patch.dailyPassCount
          : prev.dailyPassCount;
      const nextDailyRemaining =
        typeof patch.dailyPassRemaining === "number"
          ? patch.dailyPassRemaining
          : Math.max(0, nextDailyLimit - nextDailyCount);

      const nextHasPremium =
        typeof patch.hasPremium === "boolean"
          ? patch.hasPremium
          : prev.hasPremium;

      return {
        credits:
          typeof patch.credits === "number" ? patch.credits : prev.credits,
        passExpiresAt: nextPassExpiresAt,
        hasActivePass: nextHasActivePass,
        hasPremium: nextHasPremium,
        dailyPassCount: nextDailyCount,
        dailyPassLimit: nextDailyLimit,
        dailyPassRemaining: nextDailyRemaining,
      };
    });
  }, []);

  const syncCreditsForFirebaseUser = useCallback(
    async (fbUser: FirebaseUser) => {
      setCreditsLoading(true);
      try {
        const profile = await ensureFirestoreUserDoc(fbUser);
        await ensureServerAiStatus();
        const summary = await fetchCreditsMe();
        if (summary) {
          setEntitlements({
            credits: summary.credits,
            passExpiresAt: summary.passExpiresAt ?? 0,
            hasActivePass: Boolean(summary.hasActivePass),
            hasPremium: Boolean(summary.hasPremium || profile.hasPremium),
            dailyPassCount: summary.dailyPassCount ?? 0,
            dailyPassLimit:
              summary.dailyPassLimit ?? PAYMENT_CONFIG.sevenDayPass.dailyLimit,
            dailyPassRemaining:
              summary.dailyPassRemaining ??
              PAYMENT_CONFIG.sevenDayPass.dailyLimit,
          });
        } else {
          const activePass = (profile.passExpiresAt ?? 0) > Date.now();
          setEntitlements({
            credits: profile.credits,
            passExpiresAt: profile.passExpiresAt ?? 0,
            hasActivePass: activePass,
            hasPremium: Boolean(profile.hasPremium),
            dailyPassCount: 0,
            dailyPassLimit: PAYMENT_CONFIG.sevenDayPass.dailyLimit,
            dailyPassRemaining: PAYMENT_CONFIG.sevenDayPass.dailyLimit,
          });
        }
      } catch (err) {
        console.warn("Failed to sync user credits:", err);
      } finally {
        setCreditsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const stopThemeSync = initThemeSync();
    void ensureServerAiStatus();

    let cancelled = false;
    const stopAuth = subscribeFirebaseAuth((fbUser) => {
      if (cancelled) return;
      if (fbUser) {
        setFirebaseUser(fbUser);
        const socialUsername = deriveSocialUsername(fbUser);
        const appUser: AppUser = {
          id: fbUser.uid,
          username: socialUsername,
          isGuest: false,
        };
        setUser(appUser);
        setAuthState("authed");
        void syncSessionWithServer(appUser);
        void syncCreditsForFirebaseUser(fbUser);
        return;
      }

      setFirebaseUser(null);
      setEntitlements(DEFAULT_ENTITLEMENTS);
      setCreditsLoading(false);
      const stored = getStoredSession();
      if (stored) {
        setUser(stored);
        setAuthState(stored.isGuest ? "guest" : "authed");
        void syncSessionWithServer(stored);
      } else {
        setAuthState("unauthed");
      }
    });

    return () => {
      cancelled = true;
      stopAuth();
      stopThemeSync();
    };
  }, [syncCreditsForFirebaseUser]);

  const handleAuth = useCallback((authedUser: AppUser) => {
    setUser(authedUser);
    setAuthState("authed");
    setPhase("lobby");
  }, []);

  const handleGuest = useCallback(() => {
    setUser(signInGuest());
    setAuthState("guest");
    setSelectedInterviewer("warm_mentor");
    setPhase("lobby");
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    const fbUser = await signInWithGoogleFirebase();
    setFirebaseUser(fbUser);
    const socialUsername = deriveSocialUsername(fbUser);
    const appUser: AppUser = {
      id: fbUser.uid,
      username: socialUsername,
      isGuest: false,
    };
    setUser(appUser);
    setAuthState("authed");
    void syncSessionWithServer(appUser);
    await syncCreditsForFirebaseUser(fbUser);
  }, [syncCreditsForFirebaseUser]);

  const handleSignOut = useCallback(() => {
    signOutLocal();
    void signOutFirebase();
    setFirebaseUser(null);
    setEntitlements(DEFAULT_ENTITLEMENTS);
    setCreditsLoading(false);
    setInterviewSessionId(null);
    setShowPaymentModal(false);
    setUser(null);
    setActiveResume("");
    setAcademicRecords(null);
    setTargetSchool("");
    setSchoolBriefing(null);
    setPreselectedSchool(null);
    setSelectedInterviewer("warm_mentor");
    setAuthState("unauthed");
    setPhase("lobby");
    navigateTo("/");
  }, [navigateTo]);

  const hasAvailableInterviewQuota = useMemo(() => {
    if (!firebaseUser) return false;
    const activePass =
      entitlements.hasActivePass || entitlements.passExpiresAt > Date.now();
    if (activePass) {
      return entitlements.dailyPassRemaining > 0;
    }
    return entitlements.credits === null || entitlements.credits > 0;
  }, [firebaseUser, entitlements]);

  const openPaymentModal = useCallback((preferredPlan?: PaymentPlanType) => {
    if (preferredPlan) {
      setPaymentInitialPlan(preferredPlan);
    }
    setShowPaymentModal(true);
  }, []);

  const startInterview = useCallback(
    async (
      lvl: InterviewLevel,
      resume: string,
      mic: boolean,
      mode: InterviewMode,
      schoolName = "",
      schoolLocation = "",
      preloadedBriefing: SchoolBriefing | null = null,
      records: AcademicRecords | null = academicRecords,
      tone: InterviewTone = interviewTone,
    ): Promise<boolean> => {
      const activePass =
        entitlements.hasActivePass || entitlements.passExpiresAt > Date.now();

      if (mode.kind === "unlimited" && !activePass) {
        openPaymentModal("seven_day_pass");
        return false;
      }

      if (!hasAvailableInterviewQuota) {
        openPaymentModal("credit_pack");
        return false;
      }

      const safeMode: InterviewMode =
        mode.kind === "unlimited" && !activePass
          ? { kind: "count", count: 7 }
          : mode.kind === "timed" && !entitlements.hasPremium
            ? { kind: "timed", minutes: 5 }
            : mode.kind === "timed"
              ? {
                  kind: "timed",
                  minutes: Math.max(1, Math.min(60, Math.round(mode.minutes))),
                }
              : mode;
      const effectiveInterviewer: InterviewerId =
        (selectedInterviewer === "strict_officer" ||
          selectedInterviewer === "pressure_prof") &&
        !entitlements.hasPremium
          ? "warm_mentor"
          : selectedInterviewer;
      const cleanSchool = schoolName.trim();
      setLevel(lvl);
      setTargetSchool(cleanSchool);
      setSchoolBriefing(preloadedBriefing);
      setAcademicRecords(records);
      setUseMic(mic);
      setInterviewMode(safeMode);
      setInterviewTone(tone);
      setActiveResume(resume);
      setInterviewSessionId(null);
      resetVoiceCache();
      setPhase("loading-questions");

      try {
        const briefing =
          preloadedBriefing &&
          preloadedBriefing.source === "ai" &&
          preloadedBriefing.schoolName === cleanSchool
            ? preloadedBriefing
            : cleanSchool
              ? await prepareSchoolBriefing(
                  cleanSchool,
                  lvl,
                  schoolLocation.trim() || undefined,
                  preselectedSchool,
                )
              : null;
        setSchoolBriefing(briefing);

        const initialCount = safeMode.kind === "count" ? safeMode.count : 7;
        const result = await generateQuestions(
          lvl,
          resume,
          initialCount,
          [],
          effectiveInterviewer,
          [],
          cleanSchool,
          briefing,
          records,
          null,
          safeMode.kind,
          safeMode.kind === "timed" ? safeMode.minutes : undefined,
          tone,
        );

        setInterviewSessionId(result.interviewSessionId ?? null);
        applyEntitlementSnapshot({
          ...(typeof result.creditsRemaining === "number"
            ? { credits: result.creditsRemaining }
            : {}),
          ...(typeof result.passExpiresAt === "number"
            ? { passExpiresAt: result.passExpiresAt }
            : {}),
          ...(typeof result.hasActivePass === "boolean"
            ? { hasActivePass: result.hasActivePass }
            : {}),
          ...(typeof result.hasPremium === "boolean"
            ? { hasPremium: result.hasPremium }
            : {}),
          ...(typeof result.dailyPassCount === "number"
            ? { dailyPassCount: result.dailyPassCount }
            : {}),
          ...(typeof result.dailyPassLimit === "number"
            ? { dailyPassLimit: result.dailyPassLimit }
            : {}),
          ...(typeof result.dailyPassRemaining === "number"
            ? { dailyPassRemaining: result.dailyPassRemaining }
            : {}),
        });
        setQuestions(result.questions);
        setRunKey((k) => k + 1);
        setPhase("interview");
        return true;
      } catch (err) {
        if (
          err instanceof AiRequestError &&
          (err.status === 402 ||
            err.status === 403 ||
            err.status === 429 ||
            err.code === "INSUFFICIENT_CREDITS" ||
            err.code === "DAILY_PASS_LIMIT_REACHED" ||
            err.code === "PASS_REQUIRED_FOR_UNLIMITED" ||
            err.code === "PREMIUM_REQUIRED_FOR_TIMED_CUSTOM" ||
            err.status === 401 ||
            err.code === "AUTH_REQUIRED")
        ) {
          applyEntitlementSnapshot({
            ...(typeof err.credits === "number"
              ? { credits: err.credits }
              : err.status === 402
                ? { credits: 0 }
                : {}),
            ...(typeof err.passExpiresAt === "number"
              ? { passExpiresAt: err.passExpiresAt }
              : {}),
            ...(typeof err.hasActivePass === "boolean"
              ? { hasActivePass: err.hasActivePass }
              : {}),
            ...(typeof err.hasPremium === "boolean"
              ? { hasPremium: err.hasPremium }
              : {}),
            ...(typeof err.dailyPassCount === "number"
              ? { dailyPassCount: err.dailyPassCount }
              : {}),
            ...(typeof err.dailyPassLimit === "number"
              ? { dailyPassLimit: err.dailyPassLimit }
              : {}),
            ...(typeof err.dailyPassRemaining === "number"
              ? { dailyPassRemaining: err.dailyPassRemaining }
              : {}),
          });
          setPhase("setup");
          openPaymentModal(
            err.code === "PASS_REQUIRED_FOR_UNLIMITED"
              ? "seven_day_pass"
              : err.code === "PREMIUM_REQUIRED_FOR_TIMED_CUSTOM"
                ? "premium"
                : "credit_pack",
          );
          return false;
        }
        console.warn("Failed to start interview:", err);
        setPhase("setup");
        return false;
      }
    },
    [
      entitlements.hasActivePass,
      entitlements.passExpiresAt,
      entitlements.hasPremium,
      hasAvailableInterviewQuota,
      openPaymentModal,
      selectedInterviewer,
      academicRecords,
      interviewTone,
      preselectedSchool,
      applyEntitlementSnapshot,
    ],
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

      const historyEntry = buildHistoryEntry({
        feedback: fb,
        source: src,
        runStats,
        level,
        targetSchool,
        mode: interviewMode,
      });
      saveLocalHistoryEntry(
        user?.username ?? null,
        user?.isGuest ?? true,
        historyEntry,
      );

      if (user && !user.isGuest) {
        const reward = await recordRunToServer({
          answeredCount: runStats.answeredCount,
          overall: fb.overall,
          finalStars: runStats.finalStars,
          timeToFiveStarsSec: runStats.timeToFiveStarsSec,
          questionScores: runStats.questionScores,
          historyEntry,
        });
        if (reward) {
          setLastRunReward(reward);
        }
      }
    },
    [user, level, targetSchool, interviewMode],
  );

  const restart = useCallback(() => {
    if (!hasAvailableInterviewQuota) {
      setShowPaymentModal(true);
      return;
    }
    setFeedback(null);
    setLastRunStats(null);
    setLastRunReward(null);
    setRunKey((k) => k + 1);
    setPhase("interview");
  }, [hasAvailableInterviewQuota]);

  const goHome = useCallback((nextSection: DashboardSection = "overview") => {
    setActiveResume("");
    setTargetSchool("");
    setSchoolBriefing(null);
    setPreselectedSchool(null);
    setInterviewSessionId(null);
    setLobbySection(nextSection);
    setPhase("lobby");
    setQuestions([]);
    setFeedback(null);
    setLastRunStats(null);
    setLastRunReward(null);
  }, []);

  const isGuest = user?.isGuest ?? false;
  const isGoogleSignedIn = Boolean(firebaseUser);
  const firebaseEmail = firebaseUser?.email ?? null;
  const isAdminUser = Boolean(
    firebaseUser?.emailVerified && isAdminEmail(firebaseEmail),
  );

  let screen: React.ReactNode;
  if (authState === "checking") {
    screen = (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
        <p className="font-kr text-sm text-ink-muted">불러오는 중입니다…</p>
      </div>
    );
  } else if (pathname === "/admin") {
    screen = (
      <AdminScreen
        isGoogleSignedIn={isGoogleSignedIn}
        firebaseEmail={firebaseEmail}
        emailVerified={Boolean(firebaseUser?.emailVerified)}
        onGoogleSignIn={handleGoogleSignIn}
        onBackHome={() => {
          navigateTo("/");
          setPhase("lobby");
        }}
        onEntitlementsUpdated={() => {
          if (firebaseUser) {
            void syncCreditsForFirebaseUser(firebaseUser);
          }
        }}
      />
    );
  } else if (authState === "unauthed") {
    screen = <LoginScreen onAuth={handleAuth} onGuest={handleGuest} />;
  } else if (phase === "loading-questions") {
    screen = (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 py-10 bg-canvas">
        <InterviewPrepLoader
          headline="맞춤형 면접 질문을 준비하고 있습니다"
          subtitle={
            targetSchool
              ? `${targetSchool}의 인재상과 자기소개서를 대조하여 면접 문항을 구성하고 있습니다.`
              : "입력하신 자기소개서를 분석하여 핵심 면접 문항을 구성하고 있습니다."
          }
        />
      </div>
    );
  } else if (phase === "interview") {
    screen = (
      <InterviewScreen
        key={runKey}
        level={level}
        interviewerId={selectedInterviewer}
        interviewTone={interviewTone}
        targetSchool={targetSchool}
        schoolBriefing={schoolBriefing}
        academicRecords={academicRecords}
        resume={activeResume}
        useMic={useMic}
        mode={interviewMode}
        questions={questions}
        interviewSessionId={interviewSessionId}
        credits={entitlements.credits}
        passExpiresAt={entitlements.passExpiresAt}
        hasActivePass={entitlements.hasActivePass}
        hasPremium={entitlements.hasPremium}
        dailyPassCount={entitlements.dailyPassCount}
        dailyPassLimit={entitlements.dailyPassLimit}
        dailyPassRemaining={entitlements.dailyPassRemaining}
        creditsLoading={creditsLoading}
        onCreditsUpdate={(nextCredits) =>
          applyEntitlementSnapshot({ credits: nextCredits })
        }
        onEntitlementsUpdate={applyEntitlementSnapshot}
        isGuest={isGuest}
        onFinish={finishInterview}
        onExit={() => goHome("overview")}
      />
    );
  } else if (phase === "feedback" && feedback) {
    screen = (
      <FeedbackScreen
        feedback={feedback}
        source={feedbackSource}
        isGuest={isGuest}
        credits={entitlements.credits}
        passExpiresAt={entitlements.passExpiresAt}
        hasActivePass={entitlements.hasActivePass}
        hasPremium={entitlements.hasPremium}
        dailyPassCount={entitlements.dailyPassCount}
        dailyPassLimit={entitlements.dailyPassLimit}
        dailyPassRemaining={entitlements.dailyPassRemaining}
        creditsLoading={creditsLoading}
        onOpenPaymentModal={openPaymentModal}
        targetSchool={targetSchool}
        schoolBriefing={schoolBriefing}
        runStats={lastRunStats}
        runReward={lastRunReward}
        onRestart={restart}
        onHome={() => goHome("overview")}
        onViewHistory={() => goHome("history")}
        onViewGrowth={() => goHome("growth")}
      />
    );
  } else if (phase === "setup") {
    screen = (
      <SetupScreen
        isGuest={isGuest}
        userEmail={user?.username ?? null}
        isGoogleSignedIn={isGoogleSignedIn}
        firebaseEmail={firebaseEmail}
        credits={entitlements.credits}
        passExpiresAt={entitlements.passExpiresAt}
        hasActivePass={entitlements.hasActivePass}
        hasPremium={entitlements.hasPremium}
        dailyPassCount={entitlements.dailyPassCount}
        dailyPassLimit={entitlements.dailyPassLimit}
        dailyPassRemaining={entitlements.dailyPassRemaining}
        creditsLoading={creditsLoading}
        onGoogleSignIn={handleGoogleSignIn}
        onOpenPaymentModal={openPaymentModal}
        selectedInterviewer={selectedInterviewer}
        onChangeInterviewer={setSelectedInterviewer}
        selectedTone={interviewTone}
        onChangeTone={setInterviewTone}
        initialSchool={preselectedSchool}
        initialAcademicRecords={academicRecords}
        onAcademicRecordsChange={setAcademicRecords}
        onBackToLobby={() => {
          setLobbySection("overview");
          setPhase("lobby");
        }}
        onStart={startInterview}
        onSignOut={handleSignOut}
      />
    );
  } else {
    screen = (
      <LobbyScreen
        isGuest={isGuest}
        username={user?.username ?? null}
        credits={entitlements.credits}
        passExpiresAt={entitlements.passExpiresAt}
        hasActivePass={entitlements.hasActivePass}
        hasPremium={entitlements.hasPremium}
        dailyPassCount={entitlements.dailyPassCount}
        dailyPassLimit={entitlements.dailyPassLimit}
        dailyPassRemaining={entitlements.dailyPassRemaining}
        creditsLoading={creditsLoading}
        isAdminUser={isAdminUser}
        onOpenAdmin={() => navigateTo("/admin")}
        onOpenPaymentModal={openPaymentModal}
        selectedInterviewer={selectedInterviewer}
        initialSection={lobbySection}
        onSelectInterviewer={setSelectedInterviewer}
        onGoSetup={(school) => {
          setPreselectedSchool(school ?? null);
          setPhase("setup");
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <ErrorBoundary>
      {screen}
      <PaymentModal
        open={showPaymentModal}
        initialPlan={paymentInitialPlan}
        credits={entitlements.credits}
        passExpiresAt={entitlements.passExpiresAt}
        hasActivePass={entitlements.hasActivePass}
        hasPremium={entitlements.hasPremium}
        dailyPassRemaining={entitlements.dailyPassRemaining}
        dailyPassLimit={entitlements.dailyPassLimit}
        isGoogleSignedIn={isGoogleSignedIn}
        firebaseUid={firebaseUser?.uid ?? null}
        onGoogleSignIn={handleGoogleSignIn}
        onSubmittedRequest={() => {
          if (firebaseUser) {
            void syncCreditsForFirebaseUser(firebaseUser);
          }
        }}
        onClose={() => setShowPaymentModal(false)}
      />
    </ErrorBoundary>
  );
}
