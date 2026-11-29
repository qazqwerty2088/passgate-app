import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import LoginScreen from '@/components/passgate/LoginScreen';
import AccountSetupScreen from '@/components/passgate/AccountSetupScreen';
import SetupScreen from '@/components/passgate/SetupScreen';
import InterviewScreen from '@/components/passgate/InterviewScreen';
import FeedbackScreen from '@/components/passgate/FeedbackScreen';
import type { FeedbackSummary, InterviewLevel, InterviewQuestion, Turn } from '@/lib/passgate/types';
import { generateQuestions } from '@/lib/passgate/ai';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({
    meta: [
      { title: 'passgate · 입시 면접 연습' },
      { name: 'description', content: '자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.' },
      { property: 'og:title', content: 'passgate · 입시 면접 연습' },
      { property: 'og:description', content: '자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

type AppUser = { id: string; email: string | null; isGuest: boolean; username: string | null };
type AuthState = 'checking' | 'unauthed' | 'needs-account' | 'authed' | 'guest';
type Phase = 'setup' | 'loading-questions' | 'interview' | 'feedback';

function Index() {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [user, setUser] = useState<AppUser | null>(null);
  const [phase, setPhase] = useState<Phase>('setup');
  const [level, setLevel] = useState<InterviewLevel>('univ');
  const [useMic, setUseMic] = useState(true);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [runKey, setRunKey] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null);
  const [feedbackSource, setFeedbackSource] = useState<'ai' | 'local'>('local');
  const [skippedSetup, setSkippedSetup] = useState(false);

  useEffect(() => {
    let mounted = true;
    const resolve = async (uid: string, email: string | null) => {
      const { data } = await supabase.from('profiles').select('username').eq('id', uid).maybeSingle();
      if (!mounted) return;
      setUser({ id: uid, email, isGuest: false, username: data?.username ?? null });
      setAuthState(data ? 'authed' : 'needs-account');
    };
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      if (data.user) void resolve(data.user.id, data.user.email ?? null);
      else setAuthState((s) => (s === 'checking' ? 'unauthed' : s));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) void resolve(session.user.id, session.user.email ?? null);
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setAuthState('unauthed');
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleGuest = useCallback(() => {
    setUser({ id: 'guest', email: null, isGuest: true, username: null });
    setAuthState('guest');
  }, []);

  const handleSignOut = useCallback(async () => {
    if (user && !user.isGuest) await supabase.auth.signOut();
    setUser(null);
    setAuthState('unauthed');
    setPhase('setup');
  }, [user]);

  const startInterview = useCallback(async (lvl: InterviewLevel, resume: string, mic: boolean) => {
    setLevel(lvl);
    setUseMic(mic);
    setPhase('loading-questions');
    const { questions: qs } = await generateQuestions(lvl, resume, 7);
    // 질문 생성이 끝나면 자기소개서는 어디에도 남기지 않습니다.
    setQuestions(qs);
    setRunKey((k) => k + 1);
    setPhase('interview');
  }, []);

  const finishInterview = useCallback((_t: Turn[], fb: FeedbackSummary, src: 'ai' | 'local') => {
    setFeedback(fb);
    setFeedbackSource(src);
    setPhase('feedback');
  }, []);

  const restart = useCallback(() => {
    setFeedback(null);
    setRunKey((k) => k + 1);
    setPhase('interview');
  }, []);

  const goHome = useCallback(() => {
    setPhase('setup');
    setQuestions([]);
    setFeedback(null);
  }, []);

  if (authState === 'checking') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-pixel-blink text-[#ffd700]" />
        <p className="font-kr text-sm text-[#a0a0a0]">로딩 중…</p>
      </div>
    );
  }
  if (authState === 'unauthed') return <LoginScreen onGuest={handleGuest} />;
  if (authState === 'needs-account' && user && !skippedSetup) {
    return (
      <AccountSetupScreen
        userId={user.id}
        email={user.email}
        onDone={(username) => {
          setUser({ ...user, username });
          setAuthState('authed');
        }}
        onSkip={() => setSkippedSetup(true)}
      />
    );
  }
  if (phase === 'loading-questions') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 animate-pixel-blink text-[#ffd700]" />
        <p className="font-pixel text-sm text-[#ffd700]">LOADING…</p>
        <p className="font-kr text-sm text-[#a0a0a0]">면접관이 자소서를 읽고 있어요…</p>
      </div>
    );
  }
  const isGuest = user?.isGuest ?? false;
  if (phase === 'interview') {
    return (
      <InterviewScreen
        key={runKey}
        level={level}
        resume=""
        useMic={useMic}
        questions={questions}
        isGuest={isGuest}
        onFinish={finishInterview}
        onExit={goHome}
      />
    );
  }
  if (phase === 'feedback' && feedback) {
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
      userEmail={user?.username ?? user?.email ?? null}
      onStart={startInterview}
      onSignOut={handleSignOut}
    />
  );
}
