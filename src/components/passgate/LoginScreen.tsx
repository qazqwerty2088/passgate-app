import type React from "react";
import { useState } from "react";
import { Loader2, AlertTriangle, LogIn, UserPlus, Gamepad } from "lucide-react";
import {
  signInAccount,
  signUpAccount,
  type AppUser,
} from "@/lib/passgate/auth";
import { playClick, playConfirm } from "@/lib/passgate/sfx";
import {
  PixelCharacter,
  PixelInterviewer,
} from "@/components/passgate/PixelSprites";
import { ApiKeyHeaderButton } from "@/components/passgate/ApiKeySettingsModal";
import { SocialHubHeaderButton } from "@/components/passgate/SocialHubModal";

type Props = {
  onAuth: (user: AppUser) => void;
  onGuest: () => void;
};

export default function LoginScreen({ onAuth, onGuest }: Props) {
  const [mode, setMode] = useState<"choose" | "signin" | "signup">("choose");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    const r = await signInAccount(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    playConfirm();
    onAuth(r.user);
  };

  const handleSignup = async () => {
    setError(null);
    if (password !== confirm) {
      setError("비밀번호가 서로 달라요.");
      return;
    }
    setLoading(true);
    const r = await signUpAccount(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    playConfirm();
    onAuth(r.user);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b-2 border-[#7d98e0] bg-[#293d78]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <PixelCharacter mood="normal" className="w-6 h-6" />
            <span className="font-pixel text-sm text-[#ffd700] tracking-tight">
              pass<span className="text-[#f3f1ff]">gate</span>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SocialHubHeaderButton isGuest compact />
            <ApiKeyHeaderButton compact />
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="text-center mb-8 animate-press-start">
          <div className="flex items-center justify-center gap-3 mb-3">
            <PixelCharacter mood="happy" className="w-11 h-11" />
            <PixelInterviewer speaking className="w-11 h-11" />
          </div>
          <h1 className="font-pixel text-3xl md:text-5xl text-[#ffd700] tracking-tight leading-tight">
            pass<span className="text-[#f3f1ff]">gate</span>
          </h1>
          <p className="font-kr text-sm text-[#dce7ff] mt-3">
            입시 면접 연습 · AI 면접관
          </p>
        </div>

        <div className="w-full max-w-md pixel-box pixel-scanlines p-6 md:p-8 space-y-5">
          {mode === "choose" && (
            <>
              <PanelTitle
                icon={<Gamepad className="w-5 h-5" />}
                text="시작하기"
              />
              <button
                onClick={() => {
                  playClick();
                  setMode("signup");
                  setError(null);
                }}
                className="pixel-btn-primary w-full py-3 flex items-center justify-center gap-2 text-sm"
              >
                <UserPlus className="w-4 h-4" />
                아이디 만들고 시작하기
              </button>
              <button
                onClick={() => {
                  playClick();
                  setMode("signin");
                  setError(null);
                }}
                className="pixel-btn w-full py-3 flex items-center justify-center gap-2 text-sm"
              >
                <LogIn className="w-4 h-4" />
                기존 아이디로 로그인
              </button>
              <div className="border-t-2 border-[#7d98e0]/60 pt-4 mt-2">
                <button
                  onClick={() => {
                    playClick();
                    onGuest();
                  }}
                  className="w-full text-sm text-[#dce7ff] hover:text-[#ffffff] font-kr py-2 transition-colors"
                >
                  게스트로 바로 시작하기 →
                </button>
                <p className="text-[10px] text-[#b8ccff] text-center mt-1 font-kr">
                  게스트는 기본 평가만 제공되며, 계정을 만들면 AI 상세
                  피드백까지 모두 이용할 수 있어요.
                </p>
              </div>
            </>
          )}

          {mode === "signin" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleLogin();
              }}
            >
              <PanelTitle icon={<LogIn className="w-5 h-5" />} text="로그인" />
              <label className="block">
                <span className="text-xs font-kr text-[#dce7ff]">아이디</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                  autoComplete="username"
                  placeholder="영문 소문자·숫자·밑줄 3자 이상"
                />
              </label>
              <label className="block">
                <span className="text-xs font-kr text-[#dce7ff]">비밀번호</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                  autoComplete="current-password"
                  placeholder="6자 이상"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-pixel-blink" />
                ) : (
                  "로그인"
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMode("choose");
                  setError(null);
                }}
                className="w-full text-xs text-[#b8ccff] hover:text-[#ffffff] font-kr py-1"
              >
                ← 뒤로
              </button>
            </form>
          )}

          {mode === "signup" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSignup();
              }}
            >
              <PanelTitle
                icon={<UserPlus className="w-5 h-5" />}
                text="계정 만들기"
              />
              <label className="block">
                <span className="text-xs font-kr text-[#dce7ff]">아이디</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                  autoComplete="username"
                  placeholder="영문 소문자·숫자·밑줄 3~20자"
                />
              </label>
              <label className="block">
                <span className="text-xs font-kr text-[#dce7ff]">비밀번호</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                  autoComplete="new-password"
                  placeholder="6자 이상"
                />
              </label>
              <label className="block">
                <span className="text-xs font-kr text-[#dce7ff]">
                  비밀번호 확인
                </span>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
                  autoComplete="new-password"
                  placeholder="비밀번호 재입력"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-pixel-blink" />
                ) : (
                  "계정 만들고 시작"
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMode("choose");
                  setError(null);
                }}
                className="w-full text-xs text-[#b8ccff] hover:text-[#ffffff] font-kr py-1"
              >
                ← 뒤로
              </button>
            </form>
          )}

          {error && (
            <div className="border-2 border-[#ff4d6d] bg-[#ff4d6d]/10 text-[#ff9eb0] px-3 py-2 text-sm font-kr flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PanelTitle({
  icon,
  text,
}: {
  icon: React.ReactNode;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2 pb-1">
      <span className="text-[#ffd700]">{icon}</span>
      <h2 className="font-pixel text-sm text-[#ffd700]">{text}</h2>
    </div>
  );
}
