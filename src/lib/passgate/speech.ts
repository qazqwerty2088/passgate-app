import {
  getAiRequestHeaders,
  isAnyAiKeyAvailable,
} from "@/lib/passgate/apiKeyStore";

/**
 * Speech synthesis (Server-side Gemini TTS via /api/interview/tts when an API key
 * is active, with synchronous browser SpeechSynthesis fallback when no key is set)
 * and Web Speech Recognition.
 */

export function pickKoreanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  const ko = voices.filter((v) => v.lang?.toLowerCase().startsWith("ko"));
  if (ko.length === 0) return null;
  const preferred =
    ko.find((v) => /female|여|woman|yuna|sora/i.test(v.name)) ||
    ko.find((v) => v.name.toLowerCase().includes("google")) ||
    ko[0];
  return preferred ?? null;
}

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export type SpeakOpts = {
  onBoundary?: (charIndex: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onError?: (e: SpeechSynthesisErrorEvent) => void;
};

let cachedVoice: SpeechSynthesisVoice | null = null;
let warmed = false;
let geminiVoiceUnavailable = false;
let browserUtteranceTimer: number | null = null;

const voiceCache = new Map<string, Promise<string | null>>();
let currentAudio: HTMLAudioElement | null = null;

export function resetVoiceCache() {
  geminiVoiceUnavailable = false;
  voiceCache.clear();
}

export function warmVoices() {
  if (warmed || !ttsSupported()) return;
  warmed = true;
  const load = () => {
    cachedVoice = pickKoreanVoice();
  };
  load();
  if (!cachedVoice) {
    window.speechSynthesis.onvoiceschanged = load;
  }
}

/** Fetch Gemini TTS audio from server (cached). Resolves to null on fallback. */
export function preloadVoice(text: string): Promise<string | null> {
  if (geminiVoiceUnavailable || !isAnyAiKeyAvailable()) {
    return Promise.resolve(null);
  }
  const key = text.trim();
  if (!key) return Promise.resolve(null);
  let p = voiceCache.get(key);
  if (!p) {
    p = fetch("/api/interview/tts", {
      method: "POST",
      headers: getAiRequestHeaders(),
      body: JSON.stringify({ text: key.slice(0, 500) }),
    })
      .then(async (res) => {
        if (!res.ok) {
          if (
            res.status === 503 ||
            res.status === 400 ||
            res.status === 403 ||
            res.status === 404
          ) {
            geminiVoiceUnavailable = true;
          }
          return null;
        }
        const r = (await res.json()) as { audio?: string; mime?: string };
        if (!r || !r.audio) return null;
        const bytes = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
        return URL.createObjectURL(
          new Blob([bytes], { type: r.mime || "audio/wav" }),
        );
      })
      .catch(() => {
        geminiVoiceUnavailable = true;
        return null;
      });
    voiceCache.set(key, p);
  }
  return p;
}

function clearBrowserTimer() {
  if (browserUtteranceTimer !== null) {
    window.clearTimeout(browserUtteranceTimer);
    browserUtteranceTimer = null;
  }
}

function browserSpeak(
  text: string,
  opts: SpeakOpts,
  isCancelled: () => boolean,
) {
  const synth = window.speechSynthesis;
  try {
    synth.cancel();
    synth.resume();
  } catch {
    /* ignore */
  }
  clearBrowserTimer();

  let finished = false;
  const done = (isErr = false, errEvent?: SpeechSynthesisErrorEvent) => {
    if (finished || isCancelled()) return;
    finished = true;
    clearBrowserTimer();
    if (isErr && errEvent) opts.onError?.(errEvent);
    else opts.onEnd?.();
  };

  const u = new SpeechSynthesisUtterance(text);
  const voice = cachedVoice ?? pickKoreanVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = "ko-KR";
  }
  u.pitch = 0.96;
  u.rate = 1.02;
  u.volume = 1;
  u.onstart = () => {
    if (!isCancelled()) opts.onStart?.();
  };
  u.onend = () => done(false);
  u.onerror = (e) => done(true, e as SpeechSynthesisErrorEvent);

  const maxWaitMs = Math.min(18000, Math.max(3500, text.length * 140));
  browserUtteranceTimer = window.setTimeout(() => done(false), maxWaitMs);

  try {
    opts.onStart?.();
    synth.speak(u);
    synth.resume();
  } catch {
    done(false);
  }
}

export function speak(text: string, opts: SpeakOpts = {}) {
  if (typeof window === "undefined" || !text.trim()) {
    opts.onEnd?.();
    return { cancel: () => {} };
  }
  let cancelled = false;
  const isCancelled = () => cancelled;
  stopSpeaking();

  const playBrowserOrEnd = () => {
    if (cancelled) return;
    if (ttsSupported()) browserSpeak(text, opts, isCancelled);
    else opts.onEnd?.();
  };

  // Synchronous browser voice path whenever no API key is configured
  if (geminiVoiceUnavailable || !isAnyAiKeyAvailable()) {
    playBrowserOrEnd();
    return {
      cancel: () => {
        cancelled = true;
        stopSpeaking();
      },
    };
  }

  preloadVoice(text).then((url) => {
    if (cancelled) return;
    if (!url) {
      playBrowserOrEnd();
      return;
    }
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onplay = () => opts.onStart?.();
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      opts.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      playBrowserOrEnd();
    };
    audio.play().catch(() => {
      playBrowserOrEnd();
    });
  });

  return {
    cancel: () => {
      cancelled = true;
      stopSpeaking();
    },
  };
}

export function stopSpeaking() {
  clearBrowserTimer();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (ttsSupported()) window.speechSynthesis.cancel();
}

export function pauseSpeaking() {
  currentAudio?.pause();
  if (ttsSupported()) window.speechSynthesis.pause();
}

export function resumeSpeaking() {
  void currentAudio?.play();
  if (ttsSupported()) window.speechSynthesis.resume();
}

// ---------- Speech Recognition ----------

export function sttSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
  );
}

type RecognitionEvents = {
  onResult?: (text: string, isFinal: boolean) => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
  onStart?: () => void;
};

export function startRecognition(events: RecognitionEvents) {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    events.onError?.("not-supported");
    return null;
  }
  const rec = new Ctor();
  rec.lang = "ko-KR";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (e: SpeechRecognitionResultEvent) => {
    let interim = "";
    let final = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r?.[0]) continue;
      if (r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (final) events.onResult?.(final.trim(), true);
    else if (interim) events.onResult?.(interim.trim(), false);
  };
  rec.onerror = (e: { error?: string }) => events.onError?.(e.error || "error");
  rec.onend = () => events.onEnd?.();
  rec.onstart = () => events.onStart?.();

  try {
    rec.start();
  } catch (err) {
    events.onError?.(String(err));
    return null;
  }
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        /* noop */
      }
    },
    abort: () => {
      try {
        rec.abort();
      } catch {
        /* noop */
      }
    },
  };
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0?: { transcript: string } }>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
