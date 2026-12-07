import { type CSSProperties, useRef, useState } from "react";
import {
  Loader2,
  AlertTriangle,
  LogIn,
  UserPlus,
  Sparkles,
  ArrowDown,
} from "lucide-react";
import {
  signInAccount,
  signUpAccount,
  type AppUser,
} from "@/lib/passgate/auth";
import { signInWithGoogleFirebase } from "@/lib/passgate/firebase";
import { SettingsHeaderButton } from "@/components/passgate/SettingsModal";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";
import PassgateLogo from "@/components/passgate/PassgateLogo";
import PastQuestionsPreview from "@/components/passgate/PastQuestionsPreview";
import ScrollTutorialDock, {
  type TutorialStepId,
} from "@/components/passgate/ScrollTutorialDock";
import { useScrollTutorial } from "@/hooks/useScrollTutorial";

type Props = {
  onAuth: (user: AppUser) => void;
  onGuest: () => void;
};

const PRELOGIN_TUTORIAL_STEPS: readonly TutorialStepId[] = [
  "criteria",
  "compare",
  "flow",
];

export default function LoginScreen({ onAuth, onGuest }: Props) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loginCardRef = useRef<HTMLDivElement | null>(null);

  const {
    activeStep: tutorialStep,
    scrollProgress: tutorialProgress,
    isScrolled: tutorialVisible,
    dismissed: tutorialDismissed,
    setDismissed: setTutorialDismissed,
    scrollToStep: scrollToTutorialStep,
    getRevealState,
  } = useScrollTutorial(true, PRELOGIN_TUTORIAL_STEPS);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase();
      const displayLabel =
        fbUser.displayName?.trim() ||
        fbUser.email?.split("@")[0] ||
        "google_user";
      onAuth({
        id: fbUser.uid,
        username: displayLabel,
        isGuest: false,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("popup-closed-by-user")) {
        setError("Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.");
      } else if (msg.includes("popup-blocked")) {
        setError(
          "브라우저 팝업 차단을 해제한 뒤 Google 로그인을 진행해 주세요.",
        );
      } else {
        setError("Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    const r = await signInAccount(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onAuth(r.user);
  };

  const handleSignup = async () => {
    setError(null);
    if (password !== confirm) {
      setError("비밀번호가 서로 일치하지 않습니다.");
      return;
    }
    setLoading(true);
    const r = await signUpAccount(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onAuth(r.user);
  };

  const focusLoginCard = () => {
    loginCardRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const jumpToPastQuestions = () => {
    const el = document.getElementById("prelogin-past-questions");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <PassgateLogo />
          <nav
            aria-label="로그인 전 안내"
            className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-kr font-medium text-ink-muted"
          >
            <a
              href="#prelogin-past-questions"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              기출 질문
            </a>
            <a
              href="#tut-section-criteria"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              평가 기준
            </a>
            <a
              href="#tut-section-flow"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              면접 방식
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggleButton compact />
            <SettingsHeaderButton compact />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-12 pb-20 sm:pb-12 space-y-10 sm:space-y-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
          {/* Left Column: Auth Card */}
          <div
            ref={loginCardRef}
            className="lg:col-span-5 space-y-4 sm:space-y-5 max-w-xl mx-auto lg:max-w-none w-full"
          >
            <div className="space-y-2">
              <p className="font-kr text-xs font-semibold text-accent-ink">
                고입 · 대입 실전 모의면접
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink text-balance">
                입시 면접 실전 코칭
              </h1>
              <p className="font-kr text-sm text-ink-muted leading-relaxed">
                지원 학교 맞춤 분석과 자기소개서 기반 심층 질문을 시작하세요.
              </p>
              <button
                type="button"
                onClick={jumpToPastQuestions}
                className="lg:hidden inline-flex items-center gap-1.5 font-kr text-xs font-semibold text-accent-ink hover:underline py-1 min-h-[36px]"
              >
                로그인 없이 기출 질문 먼저 보기
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
              {/* Primary Google Auth with Free 1 Credit */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={googleLoading || loading}
                  onClick={() => void handleGoogleSignIn()}
                  className="pg-btn-primary w-full py-3 text-sm font-kr"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Google 계정으로 시작하기 (무료 1회 제공)
                    </>
                  )}
                </button>
                <p className="font-kr text-[11px] text-ink-subtle text-center">
                  최초 가입 시 무료 AI 심층 면접 이용권 1회가 자동 지급됩니다.
                </p>
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-border" />
                <span className="px-3 text-[11px] font-kr text-ink-subtle">
                  또는 일반 계정
                </span>
                <div className="flex-1 border-t border-border" />
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                  }}
                  className={`py-2.5 sm:py-2 text-xs font-kr font-semibold rounded-md transition-colors whitespace-nowrap min-h-[40px] sm:min-h-0 ${
                    mode === "signin"
                      ? "bg-surface-elevated text-ink shadow-sm"
                      : "text-ink-subtle hover:text-ink"
                  }`}
                >
                  로그인
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                  }}
                  className={`py-2.5 sm:py-2 text-xs font-kr font-semibold rounded-md transition-colors whitespace-nowrap min-h-[40px] sm:min-h-0 ${
                    mode === "signup"
                      ? "bg-surface-elevated text-ink shadow-sm"
                      : "text-ink-subtle hover:text-ink"
                  }`}
                >
                  새 계정 만들기
                </button>
              </div>

              {mode === "signin" ? (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleLogin();
                  }}
                >
                  <label className="block space-y-1.5">
                    <span className="text-xs font-kr font-medium text-ink-secondary">
                      아이디
                    </span>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pg-input w-full px-3.5 py-2.5 font-kr text-sm"
                      autoComplete="username"
                      placeholder="영문 소문자·숫자·밑줄 3자 이상"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-kr font-medium text-ink-secondary">
                      비밀번호
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pg-input w-full px-3.5 py-2.5 font-kr text-sm"
                      autoComplete="current-password"
                      placeholder="6자 이상"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={loading || googleLoading}
                    className="pg-btn w-full py-2.5 text-sm font-kr"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        아이디로 로그인
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSignup();
                  }}
                >
                  <label className="block space-y-1.5">
                    <span className="text-xs font-kr font-medium text-ink-secondary">
                      아이디
                    </span>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pg-input w-full px-3.5 py-2.5 font-kr text-sm"
                      autoComplete="username"
                      placeholder="영문 소문자·숫자·밑줄 3~20자"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-kr font-medium text-ink-secondary">
                      비밀번호
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pg-input w-full px-3.5 py-2.5 font-kr text-sm"
                      autoComplete="new-password"
                      placeholder="6자 이상"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-kr font-medium text-ink-secondary">
                      비밀번호 확인
                    </span>
                    <input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      className="pg-input w-full px-3.5 py-2.5 font-kr text-sm"
                      autoComplete="new-password"
                      placeholder="비밀번호 재입력"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={loading || googleLoading}
                    className="pg-btn w-full py-2.5 text-sm font-kr"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        계정 생성 및 시작
                      </>
                    )}
                  </button>
                </form>
              )}

              {error && (
                <div className="rounded-lg border border-danger-border bg-danger-soft text-danger-ink px-3.5 py-2.5 text-xs font-kr flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="border-t border-border pt-4 text-center space-y-1.5">
                <button
                  type="button"
                  onClick={onGuest}
                  className="w-full py-2 text-xs font-kr font-semibold text-accent-ink hover:text-accent transition-colors"
                >
                  계정 없이 게스트로 먼저 둘러보기 →
                </button>
                <p className="text-[11px] text-ink-subtle font-kr">
                  Google 로그인 시 무료 이용권 1회와 AI 심층 피드백이
                  제공됩니다.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Pre-login Past Questions Archive */}
          <div className="lg:col-span-7">
            <PastQuestionsPreview
              onTryGuest={onGuest}
              onFocusLogin={focusLoginCard}
            />
          </div>
        </section>

        {/* Scrollable Pre-Login Guide Sections (triggers compact scroll tutorial) */}
        <section
          id="tut-section-criteria"
          data-tutorial-step="criteria"
          data-reveal={getRevealState("criteria")}
          className="pg-scroll-section pt-10 border-t border-border space-y-5 scroll-mt-20"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              면접관이 답변에서 확인하는 핵심 기준
            </h2>
            <p className="font-kr text-xs text-ink-subtle mt-1">
              기출 질문을 볼 때도 아래 세 가지를 염두에 두면 답변 구조가
              선명해집니다.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            <div
              style={{ "--pg-stagger": 0 } as CSSProperties}
              className="pg-scroll-item rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-1.5"
            >
              <span className="font-mono-num text-xs font-semibold text-accent-ink">
                01
              </span>
              <h3 className="font-kr text-sm font-bold text-ink">
                첫 문장에서 결론 먼저 말하기
              </h3>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                배경 설명을 길게 늘이기보다 질문 의도에 맞는 핵심 판단을 먼저
                꺼낸 뒤 근거를 붙입니다.
              </p>
            </div>
            <div
              style={{ "--pg-stagger": 1 } as CSSProperties}
              className="pg-scroll-item rounded-xl border border-border bg-surface p-5 space-y-1.5"
            >
              <span className="font-mono-num text-xs font-semibold text-accent-ink">
                02
              </span>
              <h3 className="font-kr text-sm font-bold text-ink">
                내 역할과 막혔던 지점 구분
              </h3>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                모둠 전체 결과보다 본인이 직접 바꾼 기준, 실패 원인과 수정
                과정을 구체적으로 설명합니다.
              </p>
            </div>
            <div
              style={{ "--pg-stagger": 2 } as CSSProperties}
              className="pg-scroll-item rounded-xl border border-border bg-surface p-5 space-y-1.5"
            >
              <span className="font-mono-num text-xs font-semibold text-accent-ink">
                03
              </span>
              <h3 className="font-kr text-sm font-bold text-ink">
                압박 꼬리질문 대비하기
              </h3>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                활동만 나열하면 즉시 짧은 반문 질문이 이어지므로, 선택의 이유와
                한계를 미리 정리해 둡니다.
              </p>
            </div>
          </div>
        </section>

        <section
          id="tut-section-compare"
          data-tutorial-step="compare"
          data-reveal={getRevealState("compare")}
          className="pg-scroll-section pt-10 border-t border-border space-y-5 scroll-mt-20"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              고입과 대입 기출, 질문 초점이 다릅니다
            </h2>
            <p className="font-kr text-xs text-ink-subtle mt-1">
              지원 단계에 맞춰 자기주도·인성 질문과 전공·탐구 심층 질문을 구분해
              연습합니다.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div
              style={{ "--pg-stagger": 0 } as CSSProperties}
              className="pg-scroll-item rounded-xl border border-border bg-surface p-5 space-y-2"
            >
              <p className="font-kr text-sm font-bold text-ink">
                고등학교 입학 (특목고 · 자사고 · 일반고)
              </p>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                스스로 공부 방법을 찾아낸 과정, 공동체 갈등 상황에서의 태도,
                지원 학교 교육과정에 대한 진정성을 집중적으로 묻습니다.
              </p>
            </div>
            <div
              style={{ "--pg-stagger": 1 } as CSSProperties}
              className="pg-scroll-item rounded-xl border border-border bg-surface p-5 space-y-2"
            >
              <p className="font-kr text-sm font-bold text-ink">
                대학교 입학 (학생부종합 · 전공 구술)
              </p>
              <p className="font-kr text-xs text-ink-muted leading-relaxed">
                교과 성취 흐름과 세특 탐구의 일관성, 가설·변수 검증의 논리적
                깊이를 날카롭게 검증합니다.
              </p>
            </div>
          </div>
        </section>

        <section
          id="tut-section-flow"
          data-tutorial-step="flow"
          data-reveal={getRevealState("flow")}
          className="pg-scroll-section pt-10 border-t border-border space-y-5 scroll-mt-20 pb-8"
        >
          <div className="pg-scroll-item flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="flex items-end gap-0.5 h-3">
                  <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-1" />
                  <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-2" />
                  <span className="w-1 h-3 rounded-sm bg-accent animate-pg-wave-3" />
                </span>
                <h2 className="font-display text-base sm:text-lg font-bold text-ink">
                  로그인 후 바로 실전 면접처럼 연습하세요
                </h2>
              </div>
              <p className="font-kr text-xs text-ink-subtle">
                음성 파형 반응, 5초 멈춤 감지, 자소서 즉시 파기까지 실제 환경과
                동일한 흐름으로 진행됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={focusLoginCard}
              className="pg-btn-primary px-4 py-2 text-xs font-kr shrink-0 self-start sm:self-auto"
            >
              로그인하고 무료 1회 시작
            </button>
          </div>
        </section>
      </main>

      <ScrollTutorialDock
        activeStep={tutorialStep}
        scrollProgress={tutorialProgress}
        isScrolled={tutorialVisible}
        dismissed={tutorialDismissed}
        stepIds={PRELOGIN_TUTORIAL_STEPS}
        ctaLabel="로그인하기"
        onDismiss={() => setTutorialDismissed(true)}
        onReopen={() => setTutorialDismissed(false)}
        onSelectStep={scrollToTutorialStep}
        onStartSetup={focusLoginCard}
      />
    </div>
  );
}
