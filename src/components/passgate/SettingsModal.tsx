import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Moon,
  Server,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ensureServerAiStatus,
  isServerAiConfigured,
  subscribeApiKeyStatus,
} from "@/lib/passgate/apiKeyStore";
import {
  getAppSettings,
  INQUIRY_EMAIL,
  subscribeAppSettings,
  updateAppSettings,
  type AppSettings,
  type SpeechRateOption,
} from "@/lib/passgate/settings";
import {
  speak,
  stopSpeaking,
  ttsSupported,
  warmVoices,
} from "@/lib/passgate/speech";
import { setSfxMuted } from "@/lib/passgate/sfx";
import {
  getResolvedTheme,
  subscribeTheme,
  toggleTheme,
  type ThemeMode,
} from "@/lib/passgate/theme";

const SPEED_OPTIONS: { value: SpeechRateOption; label: string }[] = [
  { value: 0.85, label: "느리게 (0.85x)" },
  { value: 1.0, label: "보통 (1.0x)" },
  { value: 1.15, label: "빠르게 (1.15x)" },
];

export function SettingsHeaderButton({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`pg-btn whitespace-nowrap shrink-0 ${
          compact
            ? "p-2 sm:px-3 sm:py-1.5 text-xs min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0"
            : "px-3.5 py-2 text-xs min-h-[38px] sm:min-h-0"
        }`}
        title="음성, 테마, 서버 연결 및 문의 설정"
        aria-label="설정"
      >
        <Settings className="w-3.5 h-3.5 text-ink-muted shrink-0" />
        <span
          className={`font-kr text-ink ${compact ? "hidden sm:inline" : ""}`}
        >
          설정
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <SettingsModal onClose={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<AppSettings>(() => getAppSettings());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    getResolvedTheme(),
  );
  const [serverAi, setServerAi] = useState(() => isServerAiConfigured());
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceTestNote, setVoiceTestNote] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const testHandleRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    warmVoices();
    void ensureServerAiStatus().then((ok) => setServerAi(ok));
    const unsubSettings = subscribeAppSettings(() =>
      setSettings(getAppSettings()),
    );
    const unsubTheme = subscribeTheme(setThemeMode);
    const unsubKey = subscribeApiKeyStatus(() => {
      setServerAi(isServerAiConfigured());
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      testHandleRef.current?.cancel();
      stopSpeaking();
      unsubSettings();
      unsubTheme();
      unsubKey();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleToggleVoice = () => {
    const next = !settings.voiceEnabled;
    updateAppSettings({ voiceEnabled: next });
    if (!next) {
      testHandleRef.current?.cancel();
      stopSpeaking();
      setTestingVoice(false);
    }
  };

  const handleToggleSfx = () => {
    const next = !settings.sfxEnabled;
    updateAppSettings({ sfxEnabled: next });
    setSfxMuted(!next);
  };

  const handleTestVoice = () => {
    if (testingVoice) {
      testHandleRef.current?.cancel();
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    if (!ttsSupported()) {
      setVoiceTestNote(
        "이 브라우저는 음성 합성을 지원하지 않으나, 질문이 단어 단위로 화면에 표시되며 키보드 답변으로 정상 진행할 수 있습니다.",
      );
      return;
    }
    setVoiceTestNote(null);
    setTestingVoice(true);
    const startedAt = performance.now();
    testHandleRef.current = speak(
      "안녕하세요, 패스게이트 모의면접 음성 안내 테스트입니다.",
      {
        rate: settings.speechRate,
        onEnd: () => {
          setTestingVoice(false);
          const elapsed = performance.now() - startedAt;
          if (elapsed < 600) {
            setVoiceTestNote(
              "연결된 스피커가 없거나 브라우저 오디오가 제한되어 소리가 나지 않을 수 있습니다. 스피커가 없어도 화면 글자 동기화와 키보드 답변으로 모든 기능을 이용할 수 있습니다.",
            );
          } else {
            setVoiceTestNote(
              "면접관 음성 출력 테스트를 마쳤습니다. 소리가 들리지 않으면 기기 음량이나 스피커 연결을 확인해 주세요.",
            );
          }
        },
        onError: () => {
          setTestingVoice(false);
          setVoiceTestNote(
            "음성 장치에서 소리를 재생하지 못했습니다. 스피커가 없어도 단어별 질문 표시와 키보드 답변은 정상 동작합니다.",
          );
        },
      },
    );
  };

  const handleCopyInquiryEmail = async () => {
    try {
      await navigator.clipboard.writeText(INQUIRY_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay backdrop-blur-[2px] px-4 py-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="환경 설정"
    >
      <div className="pg-card w-full max-w-xl max-h-[88vh] overflow-y-auto scrollbar-thin p-6 md:p-7 space-y-6 shadow-xl animate-pg-fade-up">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent-soft border border-accent-border flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-accent-ink" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                면접실 환경 설정
              </h2>
              <p className="font-kr text-xs text-ink-subtle mt-0.5">
                음성 속도, 화면 테마, AI 연결 및 개발자 문의를 한곳에서
                조정합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pg-btn p-1.5 text-ink-subtle hover:text-ink"
            aria-label="설정 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Audio & Voice Settings */}
        <section className="space-y-3.5">
          <h3 className="font-kr text-xs font-bold text-ink-secondary tracking-wide">
            음성 및 알림 설정
          </h3>

          <div className="rounded-lg border border-border bg-surface-muted/60 divide-y divide-border">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-kr text-sm font-semibold text-ink">
                  면접관 음성 읽기
                </p>
                <p className="font-kr text-xs text-ink-subtle mt-0.5">
                  꺼 두어도 질문 문장은 단어 단위로 순서대로 화면에 표시됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-pressed={settings.voiceEnabled}
                className={`pg-btn px-3 py-1.5 text-xs font-kr shrink-0 ${
                  settings.voiceEnabled
                    ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                    : "text-ink-subtle"
                }`}
              >
                {settings.voiceEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    켜짐
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    꺼짐
                  </>
                )}
              </button>
            </div>

            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="font-kr text-sm font-semibold text-ink">
                  면접관 말하기 속도
                </p>
                <div className="flex items-center gap-1.5">
                  {SPEED_OPTIONS.map((opt) => {
                    const active = settings.speechRate === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateAppSettings({ speechRate: opt.value })
                        }
                        className={`px-2.5 py-1 text-xs font-kr rounded-md border transition-colors ${
                          active
                            ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                            : "border-border bg-surface text-ink-muted hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-kr text-sm font-semibold text-ink">
                  면접 진행 효과음 · 5초 무응답 경고음
                </p>
                <p className="font-kr text-xs text-ink-subtle mt-0.5">
                  단계 전환 신호음과 답변 멈춤 시 마지막 3초 알림음을
                  제어합니다.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleSfx}
                  aria-pressed={settings.sfxEnabled}
                  className={`pg-btn px-2.5 py-1.5 text-xs font-kr ${
                    settings.sfxEnabled
                      ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                      : "text-ink-subtle"
                  }`}
                >
                  효과음 {settings.sfxEnabled ? "켜짐" : "꺼짐"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateAppSettings({
                      idleWarningBeep: !settings.idleWarningBeep,
                    })
                  }
                  aria-pressed={settings.idleWarningBeep}
                  className={`pg-btn px-2.5 py-1.5 text-xs font-kr ${
                    settings.idleWarningBeep
                      ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                      : "text-ink-subtle"
                  }`}
                >
                  경고음 {settings.idleWarningBeep ? "켜짐" : "꺼짐"}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleTestVoice}
              className="pg-btn px-3.5 py-2 text-xs font-kr"
            >
              <Volume2 className="w-3.5 h-3.5 text-accent-ink" />
              {testingVoice ? "음성 테스트 중지" : "스피커 · 음성 테스트"}
            </button>
            <span className="font-kr text-[11px] text-ink-subtle">
              스피커 없는 PC에서도 무음·키보드 모드로 정상 면접이 진행됩니다.
            </span>
          </div>

          {voiceTestNote && (
            <p className="rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 font-kr text-xs text-ink-muted leading-relaxed">
              {voiceTestNote}
            </p>
          )}
        </section>

        {/* Section 2: Theme */}
        <section className="pt-4 border-t border-border flex items-center justify-between gap-3">
          <div>
            <h3 className="font-kr text-sm font-semibold text-ink">
              화면 테마
            </h3>
            <p className="font-kr text-xs text-ink-subtle mt-0.5">
              현재 {themeMode === "dark" ? "다크 모드" : "라이트 모드"}로
              표시되고 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleTheme()}
            className="pg-btn px-3.5 py-2 text-xs font-kr"
          >
            {themeMode === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5 text-warning-ink" />
                라이트 모드로 전환
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-ink-muted" />
                다크 모드로 전환
              </>
            )}
          </button>
        </section>

        {/* Section 3: Server AI Engine Status */}
        <section className="pt-4 border-t border-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-kr text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-accent-ink" />
              AI 면접 엔진 연결 상태
            </h3>
            <span className="font-kr text-xs text-ink-subtle">
              {serverAi ? "보안 서버 API 연동됨" : "표준 로컬 분석 모드"}
            </span>
          </div>

          <div
            className={`rounded-lg border p-3 text-xs font-kr leading-relaxed flex items-start gap-2.5 ${
              serverAi
                ? "border-success-border bg-success-soft text-success-ink"
                : "border-border bg-surface-muted text-ink-secondary"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" />
            <p>
              {serverAi
                ? "모든 심층 질문 생성·꼬리질문·평가 리포트는 보안 백엔드 서버를 통해 안전하게 처리됩니다. 브라우저에 API 키가 노출되지 않습니다."
                : "전국 고등학교·대학교 검색과 표준 면접 분석이 활성화되어 있습니다. Google 로그인 시 서버 심층 면접 기능을 바로 이용할 수 있습니다."}
            </p>
          </div>
        </section>

        {/* Section 4: Contact / Inquiry */}
        <section className="pt-4 border-t border-border space-y-2.5">
          <h3 className="font-kr text-xs font-bold text-ink-secondary">
            문의하기
          </h3>
          <div className="rounded-lg border border-border bg-surface-muted/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-kr text-xs text-ink-muted">
                학교 정보 추가 요청, 오류 제보, 기능 제안은 아래 이메일로 보내
                주세요.
              </p>
              <a
                href={`mailto:${INQUIRY_EMAIL}?subject=${encodeURIComponent("[passgate] 문의사항")}`}
                className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-accent-ink hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                {INQUIRY_EMAIL}
              </a>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyInquiryEmail()}
              className="pg-btn px-3 py-1.5 text-xs font-kr shrink-0 self-start sm:self-center"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-success" />
                  이메일 복사됨
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-ink-muted" />
                  주소 복사
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
