import { useCallback, useEffect, useRef, useState } from "react";
import {
  Volume2,
  Square,
  Keyboard,
  Mic,
  RotateCcw,
  Sparkles,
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
import {
  playClearFanfare,
  playClick,
  playConfirm,
  playTick,
} from "@/lib/passgate/sfx";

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

  // Ordered subsequence + character bag match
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
  label = "따라 쓰기 · 따라 말하기 연습",
  defaultOpen = false,
}: Props) {
  const cleanTarget = targetText.trim();
  const [mode, setMode] = useState<PracticeMode>(
    defaultOpen ? "write" : "idle",
  );
  const [speaking, setSpeaking] = useState(false);

  // Typing practice state
  const [typed, setTyped] = useState("");
  const [writeCleared, setWriteCleared] = useState(false);

  // Speaking practice state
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
      playClick();
      if (speakHandleRef.current) {
        speakHandleRef.current.cancel();
        speakHandleRef.current = null;
      }
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    playConfirm();
    setSpeaking(true);
    speakHandleRef.current = speak(cleanTarget, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const handleToggleWrite = () => {
    playClick();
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
        "이 브라우저에서는 마이크 음성 인식을 지원하지 않아 [따라 쓰기]를 이용해 주세요.",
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
              playClearFanfare();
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
            "마이크 권한이 차단되어 있습니다. 권한을 허용해 주세요.",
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
    playClick();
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
    playTick();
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
      playClearFanfare();
    }
  };

  return (
    <div className="mt-3 pt-3 border-t-2 border-[#7d98e0]/60 space-y-3">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-kr text-[11px] font-bold text-[#4cc9f0] mr-1">
          {label}
        </span>
        {ttsSupported() && (
          <button
            type="button"
            onClick={handleListenToggle}
            className={`pixel-btn px-2.5 py-1 text-xs inline-flex items-center gap-1.5 ${
              speaking ? "!border-[#ffd700] text-[#ffd700]" : ""
            }`}
          >
            {speaking ? (
              <>
                <Square className="w-3 h-3" />
                정지
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#4cc9f0]" />
                들어보기
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={handleToggleWrite}
          className={`pixel-btn px-2.5 py-1 text-xs inline-flex items-center gap-1.5 ${
            mode === "write"
              ? "!border-[#2ee59d] !bg-[#2ee59d]/15 text-[#2ee59d]"
              : ""
          }`}
        >
          <Keyboard className="w-3.5 h-3.5" />
          따라 쓰기
        </button>
        <button
          type="button"
          onClick={handleToggleSay}
          className={`pixel-btn px-2.5 py-1 text-xs inline-flex items-center gap-1.5 ${
            mode === "say"
              ? "!border-[#ffd700] !bg-[#ffd700]/15 text-[#ffd700]"
              : ""
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          따라 말하기
        </button>
      </div>

      {/* Mode 1: Typing Shadow Practice */}
      {mode === "write" && (
        <div className="border-2 border-[#2ee59d]/75 bg-[#24366b] p-3.5 space-y-3 animate-fade-in-up">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-pixel text-[10px] text-[#2ee59d]">
              WRITE QUEST
            </span>
            <div className="flex items-center gap-2">
              <span className="font-kr text-xs text-[#dce7ff]">
                진행 {Math.min(typedChars.length, targetChars.length)}/
                {targetChars.length}자 · 정확도{" "}
                <strong className="text-[#ffd700]">{writeAccuracyPct}%</strong>
              </span>
              {writeCleared && (
                <span className="pixel-tag border-[#2ee59d] bg-[#2ee59d] text-[#162047] text-[9px] gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  CLEAR!
                </span>
              )}
              {typed.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setTyped("");
                    setWriteCleared(false);
                  }}
                  className="text-[#b8ccff] hover:text-[#ffd700] p-0.5"
                  title="다시 쓰기"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Character-by-character visual guide */}
          <div className="border border-[#7d98e0] bg-[#2d4382] p-3 font-kr text-sm leading-relaxed select-none break-words">
            {targetChars.map((ch, i) => {
              const userCh = typedChars[i];
              let cls = "text-[#b8ccff]";
              if (userCh !== undefined) {
                cls =
                  userCh === ch
                    ? "text-[#6ee7b7] font-bold"
                    : "text-[#ff9eb3] bg-[#ff4d6d]/25 underline";
              } else if (i === typedChars.length) {
                cls = "text-[#ffd700] bg-[#ffd700]/25";
              }
              return (
                <span key={i} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>

          {/* Segmented progress bar */}
          <div className="h-2 bg-[#1a2954] border border-[#7d98e0] overflow-hidden">
            <div
              className="h-full bg-[#2ee59d] transition-all duration-150"
              style={{ width: `${writeProgressPct}%` }}
            />
          </div>

          <textarea
            value={typed}
            onChange={(e) => handleTypedChange(e.target.value)}
            placeholder="위 문장을 그대로 따라 입력해 보세요…"
            rows={2}
            className="pixel-input w-full p-2.5 font-kr text-sm resize-y scrollbar-thin"
          />
        </div>
      )}

      {/* Mode 2: Speech Shadow Practice */}
      {mode === "say" && (
        <div className="border-2 border-[#ffd700]/75 bg-[#24366b] p-3.5 space-y-3 animate-fade-in-up">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-pixel text-[10px] text-[#ffd700]">
              VOICE QUEST
            </span>
            <div className="flex items-center gap-2">
              <span className="font-kr text-xs text-[#dce7ff]">
                일치도{" "}
                <strong
                  className={
                    saySimilarity >= 70 ? "text-[#6ee7b7]" : "text-[#ffd700]"
                  }
                >
                  {saySimilarity}%
                </strong>
              </span>
              {sayCleared && (
                <span className="pixel-tag border-[#2ee59d] bg-[#2ee59d] text-[#162047] text-[9px] gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  CLEAR!
                </span>
              )}
            </div>
          </div>

          <p className="font-kr text-xs text-[#ffffff] bg-[#2d4382] border border-[#7d98e0] p-2.5 leading-relaxed">
            “{cleanTarget}”
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {listening ? (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  recRef.current?.stop();
                  recRef.current = null;
                  setListening(false);
                }}
                className="pixel-btn px-3.5 py-1.5 text-xs flex items-center gap-1.5 !border-[#ff6b8b] text-[#ff9eb3]"
              >
                <Square className="w-3.5 h-3.5" />
                녹음 멈추기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playConfirm();
                  startSayRecognition();
                }}
                className="pixel-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5" />
                마이크 켜고 따라 말하기
              </button>
            )}
            {(spoken || interimSpoken) && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSpoken("");
                  setInterimSpoken("");
                  setSayCleared(false);
                }}
                className="pixel-btn px-3 py-1.5 text-xs flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>
            )}
          </div>

          <div className="border border-[#7d98e0] bg-[#2d4382] p-2.5 min-h-[48px] font-kr text-sm text-[#ffffff]">
            {combinedSpoken ? (
              <span>
                {spoken}
                {interimSpoken && (
                  <span className="text-[#dce7ff]">
                    {spoken ? " " : ""}
                    {interimSpoken}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-xs text-[#b8ccff]">
                {listening
                  ? "듣고 있습니다… 위 문장을 또박또박 소리 내어 읽어보세요."
                  : "버튼을 누르고 문장을 소리 내어 따라 읽어보세요."}
              </span>
            )}
          </div>

          <div className="h-2 bg-[#1a2954] border border-[#7d98e0] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                saySimilarity >= 70 ? "bg-[#2ee59d]" : "bg-[#ffd700]"
              }`}
              style={{ width: `${saySimilarity}%` }}
            />
          </div>

          {speechErr && (
            <p className="font-kr text-xs text-[#ff9eb3] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {speechErr}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
