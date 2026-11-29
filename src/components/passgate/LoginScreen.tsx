import type React from 'react';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable/index';
import { useServerFn } from '@tanstack/react-start';
import { signInWithUsername } from '@/lib/interview.functions';
import { Loader2, AlertTriangle, LogIn, Gamepad } from 'lucide-react';

type Props = { onGuest: () => void };

export default function LoginScreen({ onGuest }: Props) {
  const [mode, setMode] = useState<'choose' | 'signin'>('choose');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loginFn = useServerFn(signInWithUsername);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
    if (result.error) {
      setError('구글 연동 중 문제가 생겼어요. 다시 시도해 주세요.');
      setLoading(false);
      return;
    }
    if (result.redirected) return;
    setLoading(false);
  };

  const handleLogin = async () => {
    setError(null);
    if (username.trim().length < 3 || password.length < 6) {
      setError('아이디(3자 이상)와 비밀번호(6자 이상)를 입력하세요.');
      return;
    }
    setLoading(true);
    try {
      const r = await loginFn({ data: { username: username.trim(), password } });
      if (!r.ok) {
        setError(r.error);
        setLoading(false);
        return;
      }
      await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
    } catch {
      setError('로그인 중 오류가 발생했습니다.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="text-center mb-8 animate-press-start">
        <h1 className="font-pixel text-3xl md:text-5xl text-[#ffd700] tracking-tight leading-tight">
          pass<span className="text-[#e0e0e0]">gate</span>
        </h1>
        <p className="font-kr text-sm text-[#a0a0a0] mt-3">입시 면접 연습 · 면접관 AI</p>
      </div>

      <div className="w-full max-w-md pixel-box p-6 md:p-8 space-y-5">
        {mode === 'choose' && (
          <>
            <PanelTitle icon={<Gamepad className="w-5 h-5" />} text="시작하기" />
            <button
              onClick={handleGoogle}
              disabled={loading}
              className="w-full flex items-center justify-center gap-[10px] px-3 py-3 border border-[#747775] bg-white text-[#1F1F1F] text-sm font-medium"
            >
              <GoogleIcon />
              Google 계정으로 계속하기
            </button>
            <p className="text-[11px] text-[#808080] font-kr text-center -mt-2">
              처음 연동하면 아이디와 비밀번호를 만들 수 있어요.
            </p>
            <button
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className="pixel-btn w-full py-3 flex items-center justify-center gap-2 text-sm"
            >
              <LogIn className="w-4 h-4" />
              아이디로 로그인
            </button>
            <div className="border-t-2 border-[#333] pt-4 mt-2">
              <button
                onClick={onGuest}
                className="w-full text-sm text-[#a0a0a0] hover:text-[#e0e0e0] font-kr py-2 transition-colors"
              >
                게스트로 시작하기 →
              </button>
              <p className="text-[10px] text-[#666] text-center mt-1 font-kr">
                게스트는 꼬리질문과 AI 상세 피드백을 쓸 수 없어요.
              </p>
            </div>
          </>
        )}

        {mode === 'signin' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleLogin();
            }}
          >
            <PanelTitle icon={<LogIn className="w-5 h-5" />} text="로그인" />
            <label className="block">
              <span className="text-xs font-kr text-[#a0a0a0]">아이디</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                autoComplete="username"
              />
            </label>
            <label className="block">
              <span className="text-xs font-kr text-[#a0a0a0]">비밀번호</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                autoComplete="current-password"
              />
            </label>
            <button type="submit" disabled={loading} className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-pixel-blink" /> : '로그인'}
            </button>
            <p className="text-[11px] text-[#808080] font-kr text-center">
              아이디가 없다면 먼저 Google 계정으로 연동해 주세요.
            </p>
            <button
              type="button"
              onClick={() => {
                setMode('choose');
                setError(null);
              }}
              className="w-full text-xs text-[#909090] hover:text-[#c0c0c0] font-kr py-1"
            >
              ← 뒤로
            </button>
          </form>
        )}

        {error && (
          <div className="border-2 border-[#ff4757] bg-[#ff4757]/10 text-[#ff8a93] px-3 py-2 text-sm font-kr flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function PanelTitle({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 pb-1">
      <span className="text-[#ffd700]">{icon}</span>
      <h2 className="font-pixel text-sm text-[#ffd700]">{text}</h2>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}
