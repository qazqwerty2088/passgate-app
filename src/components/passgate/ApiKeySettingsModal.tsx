import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  KeyRound,
  X,
  Eye,
  EyeOff,
  Check,
  Trash2,
  Volume2,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import {
  clearUserApiKey,
  ensureServerAiStatus,
  getUserApiKey,
  isServerAiConfigured,
  setUserApiKey,
  subscribeApiKeyStatus,
} from "@/lib/passgate/apiKeyStore";
import { resetVoiceCache } from "@/lib/passgate/speech";
import { playClick, playConfirm } from "@/lib/passgate/sfx";

export function ApiKeyHeaderButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [userKey, setUserKeyState] = useState(() => getUserApiKey());
  const [serverAi, setServerAi] = useState(() => isServerAiConfigured());

  useEffect(() => {
    void ensureServerAiStatus().then((ok) => setServerAi(ok));
    return subscribeApiKeyStatus(() => {
      setUserKeyState(getUserApiKey());
      setServerAi(isServerAiConfigured());
    });
  }, []);

  const hasKey = Boolean(userKey) || serverAi;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playClick();
          setOpen(true);
        }}
        className={`pixel-btn inline-flex items-center gap-2 ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs"
        } ${
          hasKey
            ? "!border-[#2ee59d] hover:!border-[#ffd700]"
            : "!border-[#ffd700] bg-[#4663b0]"
        }`}
        title="Gemini API 키 설정 및 음성 모드 확인"
      >
        <KeyRound
          className={`w-3.5 h-3.5 shrink-0 ${
            hasKey ? "text-[#2ee59d]" : "text-[#ffd700]"
          }`}
        />
        <span className="font-kr font-bold text-[#f3f1ff]">API 키 설정</span>
        <span
          className={`hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-pixel border ${
            hasKey
              ? "border-[#2ee59d] bg-[#2ee59d]/15 text-[#2ee59d]"
              : "border-[#ffd700] bg-[#ffd700]/15 text-[#ffd700]"
          }`}
        >
          {userKey ? "MY KEY" : serverAi ? "AI ON" : "기본음성"}
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <ApiKeyModal onClose={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

function ApiKeyModal({ onClose }: { onClose: () => void }) {
  const [inputKey, setInputKey] = useState(() => getUserApiKey());
  const [showKey, setShowKey] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [serverAi, setServerAi] = useState(() => isServerAiConfigured());
  const [storedKey, setStoredKey] = useState(() => getUserApiKey());

  useEffect(() => {
    void ensureServerAiStatus().then((ok) => setServerAi(ok));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSave = () => {
    const trimmed = inputKey.trim();
    setUserApiKey(trimmed);
    setStoredKey(trimmed);
    resetVoiceCache();
    playConfirm();
    setSavedMsg(
      trimmed
        ? "API 키가 저장되었습니다. Gemini AI 질문/음성이 활성화됩니다."
        : "입력한 키가 비워져 기본 브라우저 음성 모드로 전환되었습니다.",
    );
  };

  const handleClear = () => {
    clearUserApiKey();
    setInputKey("");
    setStoredKey("");
    resetVoiceCache();
    playClick();
    setSavedMsg(
      serverAi
        ? "개인 API 키가 삭제되었습니다. 서버 기본 키를 사용합니다."
        : "저장된 키가 삭제되었습니다. 브라우저 기본 음성 모드로 작동합니다.",
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#162047]/75 px-4 py-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playClick();
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Gemini API 키 설정"
    >
      <div className="pixel-box-accent pixel-scanlines w-full max-w-lg p-6 md:p-7 space-y-5 relative animate-fade-in-up">
        <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#7d98e0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 border-2 border-[#ffd700] bg-[#24366b] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-[#ffd700]" />
            </div>
            <div>
              <p className="font-pixel text-[10px] text-[#ffd700]">
                GEMINI API KEY
              </p>
              <h2 className="font-kr text-lg font-bold text-[#f3f1ff]">
                Gemini API 키 설정
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            className="pixel-btn p-1.5 text-[#b8b2d8] hover:text-white"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status box */}
        <div
          className={`border-2 p-3.5 text-xs font-kr leading-relaxed flex items-start gap-2.5 ${
            storedKey || serverAi
              ? "border-[#2ee59d]/70 bg-[#2ee59d]/10 text-[#d8fff0]"
              : "border-[#4cc9f0]/70 bg-[#4cc9f0]/10 text-[#daf6ff]"
          }`}
        >
          {storedKey || serverAi ? (
            <Sparkles className="w-4 h-4 text-[#2ee59d] shrink-0 mt-0.5" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#4cc9f0] shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-bold">
              {storedKey
                ? "내 Gemini API 키가 적용 중입니다."
                : serverAi
                  ? "서버 기본 Gemini AI가 연결되어 있습니다."
                  : "API 키 없이 브라우저 기본 음성 모드로 작동 중입니다."}
            </p>
            <p className="text-[11px] opacity-85">
              API 키가 없어도 브라우저 기본 한국어 음성(TTS)과 로컬 면접
              엔진으로 면접을 바로 시작할 수 있습니다.
            </p>
          </div>
        </div>

        {/* Input */}
        <div className="space-y-2">
          <label className="block font-kr text-xs font-bold text-[#e2ddff]">
            Google Gemini API 키 입력 (선택 사항)
          </label>
          <div className="relative flex items-center">
            <input
              type={showKey ? "text" : "password"}
              value={inputKey}
              onChange={(e) => {
                setInputKey(e.target.value);
                if (savedMsg) setSavedMsg(null);
              }}
              placeholder="AIza... (비워두면 기본 브라우저 음성 사용)"
              autoComplete="off"
              spellCheck={false}
              className="pixel-input w-full pl-3 pr-10 py-2.5 text-sm font-kr"
            />
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowKey((s) => !s);
              }}
              className="absolute right-2.5 text-[#b8b2d8] hover:text-[#ffd700] p-1"
              title={showKey ? "키 숨기기" : "키 보기"}
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="font-kr text-[11px] text-[#dce7ff] flex items-start gap-1.5 pt-0.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#ffd700] shrink-0 mt-0.5" />
            <span>
              입력한 키는 이 브라우저(localStorage)에만 저장되며 요청 시에만
              서버로 전달됩니다. Google AI Studio에서 도메인/API 제한을 설정한
              개인 키 사용을 권장합니다.
            </span>
          </p>
        </div>

        {savedMsg && (
          <div className="border-2 border-[#2ee59d] bg-[#2ee59d]/15 px-3 py-2 text-xs font-kr text-[#d8fff0] flex items-center gap-2">
            <Check className="w-4 h-4 text-[#2ee59d] shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleSave}
            className="pixel-btn-primary px-5 py-2.5 text-xs flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            저장하기
          </button>
          {storedKey && (
            <button
              type="button"
              onClick={handleClear}
              className="pixel-btn px-4 py-2.5 text-xs flex items-center gap-1.5 !border-[#ff4d6d] text-[#ff9eb0]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              저장된 키 삭제
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            className="pixel-btn px-4 py-2.5 text-xs ml-auto"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
