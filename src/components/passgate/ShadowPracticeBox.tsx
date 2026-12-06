import { useCallback, useEffect, useRef, useState } from "react";
import {
  Volume2,
  Square,
  Keyboard,
  Mic,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  speak,
  stopSpeaking,
  startRecognition,
  sttSupported,
  ttsSupported,
  warmVoices,
} from "@/lib/passgate/speech";

type PracticeMode = "idle" | "write" | "say";

type Props = {
  targetText: string;
  label?: string;
  defaultOpen?: boolean;
};

function normalizeKoreanForMatch(s: string): string {
  return s.replace(/[\s.,!?'"“”‘’()·…~-]/g, "");
}

function calcCharSimilarity(target: string, spoken: string): number {
  const t = normalizeKoreanForMatch(target);
  const s = normalizeKoreanForMatch(spoken);
  if (!t || !s) return 0;

  const tCounts = new Map<string, number>();
  for (const ch of t) tCounts.set(ch, (tCounts.get(ch) ?? 0) + 1);

  let overlap = 0;
  const sUsed = new Map<string, number>();
  for (const ch of s) {
    const allowed = tCounts.get(ch) ?? 0;
    const used = sUsed.get(ch) ?? 0;
    if (used < allowed) {
      overlap += 1;
      sUsed.set(ch, used + 1);
    }
  }

  let seqIdx = 0;
  for (const ch of s) {
    if (seqIdx < t.length && t[seqIdx] === ch) seqIdx += 1;
  }

  const bagRatio = overlap / Math.max(t.length, s.length * 0.85);
  const seqRatio = seqIdx / t.length;
  return Math.min(100, Math.round((bagRatio * 0.7 + seqRatio * 0.3) * 100));
}

export default function ShadowPracticeBox({
  targetText,
  label = "문장 숙달 연습",
  defaultOpen = false,
}: Props) {
  const cleanTarget = targetText.trim();
  const [mode, setMode] = useState<PracticeMode>(
    defaultOpen ? "write" : "idle",
  );
  const [speaking, setSpeaking] = useState(false);

  const [typed, setTyped] = useState("");
  const [writeCleared, setWriteCleared] = useState(false);

  const [spoken, setSpoken] = useState("");
  const [interimSpoken, setInterimSpoken] = useState("");
  const [listening, setListening] = useState(false);
  const [speechErr, setSpeechErr] = useState<string | null>(null);
  const [sayCleared, setSayCleared] = useState(false);

  const speakHandleRef = useRef<{ cancel: () => void } | null>(null);
  const recRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  const stopAllAudio = useCallback(() => {
    if (speakHandleRef.current) {
      speakHandleRef.current.cancel();
      speakHandleRef.current = null;
    }
    stopSpeaking();
    setSpeaking(false);
    if (recRef.current) {
      recRef.current.abort();
      recRef.current = null;
    }
    setListening(false);
  }, []);

  useEffect(() => {
    warmVoices();
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  if (!cleanTarget) return null;

  const targetChars = Array.from(cleanTarget);
  const typedChars = Array.from(typed);

  let matchCount = 0;
  for (let i = 0; i < typedChars.length && i < targetChars.length; i++) {
    if (typedChars[i] === targetChars[i]) matchCount += 1;
  }
  const writeProgressPct =
    targetChars.length > 0
      ? Math.min(
          100,
          Math.round((typedChars.length / targetChars.length) * 100),
        )
      : 0;
  const writeAccuracyPct =
    typedChars.length > 0
      ? Math.round(
          (matchCount / Math.min(typedChars.length, targetChars.length || 1)) *
            100,
        )
      : 0;

  const combinedSpoken = `${spoken}${interimSpoken ? (spoken ? " " : "") + interimSpoken : ""}`;
  const saySimilarity = calcCharSimilarity(cleanTarget, combinedSpoken);

  const handleListenToggle = () => {
    if (speaking) {
      if (speakHandleRef.current) {
        speakHandleRef.current.cancel();
        speakHandleRef.current = null;
      }
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakHandleRef.current = speak(cleanTarget, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const handleToggleWrite = () => {
    if (recRef.current) {
      recRef.current.abort();
      recRef.current = null;
      setListening(false);
    }
    setMode((prev) => (prev === "write" ? "idle" : "write"));
  };

  const startSayRecognition = () => {
    setSpeechErr(null);
    if (!sttSupported()) {
      setSpeechErr(
        "현재 브라우저는 음성 인식을 지원하지 않아 [따라 쓰기] 연습을 이용해 주세요.",
      );
      return;
    }
    if (recRef.current) {
      recRef.current.abort();
      recRef.current = null;
    }
    setListening(true);
    recRef.current = startRecognition({
      onResult: (text, isFinal) => {
        if (isFinal) {
          setSpoken((prev) => {
            const next = prev ? `${prev} ${text}` : text;
            const sim = calcCharSimilarity(cleanTarget, next);
            if (sim >= 70 && !sayCleared) {
              setSayCleared(true);
            }
            return next;
          });
          setInterimSpoken("");
        } else {
          setInterimSpoken(text);
        }
      },
      onError: (err) => {
        if (err === "no-speech") return;
        if (err === "not-allowed" || err === "service-not-allowed") {
          setSpeechErr(
            "마이크 권한이 차단되어 있습니다. 브라우저 설정에서 허용해 주세요.",
          );
        } else {
          setSpeechErr("음성 인식 중 오류가 발생했습니다.");
        }
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  const handleToggleSay = () => {
    if (mode === "say") {
      if (recRef.current) {
        recRef.current.stop();
        recRef.current = null;
      }
      setListening(false);
      setMode("idle");
      return;
    }
    setMode("say");
  };

  const handleTypedChange = (nextVal: string) => {
    setTyped(nextVal);
    const nextChars = Array.from(nextVal);
    let matches = 0;
    for (let i = 0; i < nextChars.length && i < targetChars.length; i++) {
      if (nextChars[i] === targetChars[i]) matches += 1;
    }
    const acc =
      nextChars.length > 0
        ? Math.round((matches / targetChars.length) * 100)
        : 0;
    if (!writeCleared && nextChars.length >= targetChars.length && acc >= 85) {
      setWriteCleared(true);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-border space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-kr text-xs font-semibold text-ink-muted mr-1">
          {label}
        </span>
        {ttsSupported() && (
          <button
            type="button"
            onClick={handleListenToggle}
            className={`pg-btn px-3 py-1.5 text-xs ${
              speaking ? "border-accent text-accent-ink bg-accent-soft" : ""
            }`}
          >
            {speaking ? (
              <>
                <Square className="w-3 h-3" />
                정지
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-accent-ink" />
                음성으로 듣기
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={handleToggleWrite}
          className={`pg-btn px-3 py-1.5 text-xs ${
            mode === "write"
              ? "border-accent bg-accent-soft text-accent-ink"
              : ""
          }`}
        >
          <Keyboard className="w-3.5 h-3.5" />
          따라 쓰기
        </button>
        <button
          type="button"
          onClick={handleToggleSay}
          className={`pg-btn px-3 py-1.5 text-xs ${
            mode === "say" ? "border-accent bg-accent-soft text-accent-ink" : ""
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          따라 말하기
        </button>
      </div>

      {mode === "write" && (
        <div className="pg-card-subtle p-4 space-y-3 animate-pg-fade-up">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-kr text-xs font-semibold text-ink">
              모범 문장 따라 쓰기
            </span>
            <div className="flex items-center gap-3 text-xs font-kr text-ink-muted">
              <span className="font-mono-num">
                {Math.min(typedChars.length, targetChars.length)} /{" "}
                {targetChars.length}자 · 정확도 {writeAccuracyPct}%
              </span>
              {writeCleared && (
                <span className="inline-flex items-center gap-1 text-success font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  연습 완료
                </span>
              )}
              {typed.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTyped("");
                    setWriteCleared(false);
                  }}
                  className="text-ink-subtle hover:text-ink p-0.5"
                  title="다시 쓰기"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-3.5 font-kr text-sm leading-relaxed select-none break-words">
            {targetChars.map((ch, i) => {
              const userCh = typedChars[i];
              let cls = "text-ink-subtle";
              if (userCh !== undefined) {
                cls =
                  userCh === ch
                    ? "text-success font-semibold"
                    : "text-danger-ink bg-danger-soft-strong underline";
              } else if (i === typedChars.length) {
                cls = "text-accent-ink bg-accent-soft-strong";
              }
              return (
                <span key={i} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>

          <div className="h-1.5 rounded-full bg-border overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-150"
              style={{ width: `${writeProgressPct}%` }}
            />
          </div>

          <textarea
            value={typed}
            onChange={(e) => handleTypedChange(e.target.value)}
            placeholder="위 문장을 그대로 따라 입력하며 표현 구조를 익혀보세요."
            rows={2}
            className="pg-input w-full p-3 font-kr text-sm resize-y scrollbar-thin"
          />
        </div>
      )}

      {mode === "say" && (
        <div className="pg-card-subtle p-4 space-y-3 animate-pg-fade-up">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-kr text-xs font-semibold text-ink">
              모범 문장 소리 내어 말하기
            </span>
            <div className="flex items-center gap-3 text-xs font-kr">
              <span className="font-mono-num text-ink-muted">
                문장 일치도{" "}
                <strong
                  className={saySimilarity >= 70 ? "text-success" : "text-ink"}
                >
                  {saySimilarity}%
                </strong>
              </span>
              {sayCleared && (
                <span className="inline-flex items-center gap-1 text-success font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  목표 달성
                </span>
              )}
            </div>
          </div>

          <p className="font-kr text-xs text-ink-secondary bg-surface border border-border rounded-lg p-3 leading-relaxed">
            “{cleanTarget}”
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {listening ? (
              <button
                type="button"
                onClick={() => {
                  recRef.current?.stop();
                  recRef.current = null;
                  setListening(false);
                }}
                className="pg-btn px-3.5 py-1.5 text-xs border-danger-border bg-danger-soft text-danger-ink"
              >
                <Square className="w-3.5 h-3.5" />
                녹음 중지
              </button>
            ) : (
              <button
                type="button"
                onClick={startSayRecognition}
                className="pg-btn-primary px-3.5 py-1.5 text-xs"
              >
                <Mic className="w-3.5 h-3.5" />
                마이크 켜고 말하기
              </button>
            )}
            {(spoken || interimSpoken) && (
              <button
                type="button"
                onClick={() => {
                  setSpoken("");
                  setInterimSpoken("");
                  setSayCleared(false);
                }}
                className="pg-btn px-3 py-1.5 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface p-3 min-h-[48px] font-kr text-sm text-ink">
            {combinedSpoken ? (
              <span>
                {spoken}
                {interimSpoken && (
                  <span className="text-ink-subtle">
                    {spoken ? " " : ""}
                    {interimSpoken}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-xs text-ink-subtle">
                {listening
                  ? "음성을 인식하고 있습니다. 위 문장을 또박또박 읽어보세요."
                  : "마이크 버튼을 누르고 위 문장을 소리 내어 연습해 보세요."}
              </span>
            )}
          </div>

          <div className="h-1.5 rounded-full bg-border overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                saySimilarity >= 70 ? "bg-success" : "bg-accent"
              }`}
              style={{ width: `${saySimilarity}%` }}
            />
          </div>

          {speechErr && (
            <p className="font-kr text-xs text-danger-ink flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {speechErr}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
