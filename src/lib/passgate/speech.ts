import {
  getAuthJsonHeaders,
  isAnyAiKeyAvailable,
} from "@/lib/passgate/apiKeyStore";
import { getCurrentFirebaseIdToken } from "@/lib/passgate/firebase";

/**
 * Speech synthesis (Server-side Gemini TTS via /api/interview/tts when signed in
 * and server AI is active, with synchronous browser SpeechSynthesis fallback),
 * live spoken progress / audio level callbacks for synced word reveal & VoiceOrb,
 * and Web Speech Recognition.
 */

import { getAppSettings } from "@/lib/passgate/settings";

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
  rate?: number;
  onBoundary?: (charIndex: number) => void;
  onProgress?: (ratio: number) => void;
  onAudioLevel?: (level: number) => void;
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
let sharedAudioCtx: AudioContext | null = null;
let activeRafCleanup: (() => void) | null = null;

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

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function stopActiveAnimation() {
  if (activeRafCleanup) {
    activeRafCleanup();
    activeRafCleanup = null;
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
    p = getCurrentFirebaseIdToken()
      .then(async (token) => {
        if (!token) return null;
        const headers = await getAuthJsonHeaders();
        const res = await fetch("/api/interview/tts", {
          method: "POST",
          headers,
          body: JSON.stringify({ text: key.slice(0, 500) }),
        });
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

function computeSpeechEnvelope(nowMs: number): number {
  const wave1 = Math.sin(nowMs * 0.014);
  const wave2 = Math.sin(nowMs * 0.029 + 1.2);
  const wave3 = Math.cos(nowMs * 0.0065);
  const raw = 0.44 + 0.24 * wave1 + 0.16 * wave2 + 0.12 * wave3;
  return Math.max(0.16, Math.min(0.92, raw));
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
  stopActiveAnimation();

  const rate = opts.rate ?? getAppSettings().speechRate ?? 1.0;
  let finished = false;
  let rafId = 0;
  let startedAt = performance.now();
  let boundaryRatio = 0;
  const estDurationMs = Math.max(
    900,
    Math.round((text.replace(/\s/g, "").length * 145) / Math.max(0.6, rate)),
  );
  let switchedToSilentReveal = false;

  const stopRaf = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  activeRafCleanup = () => {
    stopRaf();
    opts.onAudioLevel?.(0);
  };

  const finalize = (isErr = false, errEvent?: SpeechSynthesisErrorEvent) => {
    if (finished || isCancelled()) return;
    finished = true;
    clearBrowserTimer();
    stopRaf();
    activeRafCleanup = null;
    opts.onAudioLevel?.(0);
    if (!isErr) {
      opts.onProgress?.(1);
    }
    if (isErr && errEvent) opts.onError?.(errEvent);
    else opts.onEnd?.();
  };

  // On PCs without speakers or blocked audio output, SpeechSynthesis often ends/errors in < 350ms.
  // Switch smoothly to timed visual word reveal + orb envelope so questions remain readable and never skip abruptly.
  const handlePrematureHardwareExit = (
    isErr: boolean,
    errEvent?: SpeechSynthesisErrorEvent,
  ) => {
    if (finished || isCancelled()) return;
    const elapsed = performance.now() - startedAt;
    const expectedMinMs = Math.min(1800, Math.max(420, text.length * 42));
    if (
      text.trim().length >= 5 &&
      elapsed < expectedMinMs &&
      !switchedToSilentReveal
    ) {
      switchedToSilentReveal = true;
      clearBrowserTimer();
      browserUtteranceTimer = window.setTimeout(
        () => finalize(false),
        Math.max(400, estDurationMs - elapsed),
      );
      if (!rafId) rafId = window.requestAnimationFrame(tick);
      return;
    }
    finalize(isErr, errEvent);
  };

  const tick = (now: number) => {
    if (finished || isCancelled()) return;
    const elapsed = Math.max(0, now - startedAt);
    const estRatio = Math.min(
      switchedToSilentReveal ? 1 : 0.96,
      elapsed / estDurationMs,
    );
    const ratio = Math.max(boundaryRatio, estRatio);
    opts.onProgress?.(ratio);
    opts.onAudioLevel?.(computeSpeechEnvelope(now));
    if (switchedToSilentReveal && ratio >= 0.995) {
      finalize(false);
      return;
    }
    rafId = window.requestAnimationFrame(tick);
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
  u.rate = Math.max(0.7, Math.min(1.4, rate * 1.02));
  u.volume = 1;
  u.onstart = () => {
    if (isCancelled()) return;
    startedAt = performance.now();
    opts.onStart?.();
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  };
  u.onboundary = (e) => {
    if (isCancelled() || finished) return;
    if (typeof e.charIndex === "number" && text.length > 0) {
      const len = typeof e.charLength === "number" ? e.charLength : 2;
      boundaryRatio = Math.max(
        boundaryRatio,
        Math.min(1, (e.charIndex + len) / text.length),
      );
      opts.onBoundary?.(e.charIndex);
      opts.onProgress?.(boundaryRatio);
    }
  };
  u.onend = () => handlePrematureHardwareExit(false);
  u.onerror = (e) =>
    handlePrematureHardwareExit(true, e as SpeechSynthesisErrorEvent);

  const maxWaitMs = Math.min(18000, Math.max(3500, text.length * 145));
  browserUtteranceTimer = window.setTimeout(() => finalize(false), maxWaitMs);

  try {
    opts.onStart?.();
    rafId = window.requestAnimationFrame(tick);
    synth.speak(u);
    synth.resume();
  } catch {
    handlePrematureHardwareExit(false);
  }
}

export function speak(text: string, opts: SpeakOpts = {}) {
  if (typeof window === "undefined" || !text.trim()) {
    opts.onProgress?.(1);
    opts.onAudioLevel?.(0);
    opts.onEnd?.();
    return { cancel: () => {} };
  }
  let cancelled = false;
  const isCancelled = () => cancelled;
  stopSpeaking();

  const rate = opts.rate ?? getAppSettings().speechRate ?? 1.0;

  const playBrowserOrEnd = () => {
    if (cancelled) return;
    if (ttsSupported()) {
      browserSpeak(text, opts, isCancelled);
    } else {
      opts.onProgress?.(1);
      opts.onAudioLevel?.(0);
      opts.onEnd?.();
    }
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
    audio.playbackRate = Math.max(0.75, Math.min(1.4, rate));
    currentAudio = audio;
    const estDurationMs = Math.max(
      1100,
      Math.round((text.replace(/\s/g, "").length * 150) / Math.max(0.6, rate)),
    );
    let startedAt = performance.now();
    let rafId = 0;

    let analyser: AnalyserNode | null = null;
    let sourceNode: MediaElementAudioSourceNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    const ctx = getSharedAudioContext();
    if (ctx) {
      try {
        sourceNode = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        sourceNode.connect(analyser);
        analyser.connect(ctx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      } catch {
        analyser = null;
        sourceNode = null;
        freqData = null;
      }
    }

    const cleanupAudioAnim = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      try {
        sourceNode?.disconnect();
        analyser?.disconnect();
      } catch {
        /* ignore */
      }
      opts.onAudioLevel?.(0);
    };

    activeRafCleanup = cleanupAudioAnim;

    const tick = (now: number) => {
      if (cancelled || currentAudio !== audio || audio.paused || audio.ended) {
        return;
      }
      const ratio =
        audio.duration > 0 && Number.isFinite(audio.duration)
          ? Math.min(1, audio.currentTime / audio.duration)
          : Math.min(0.95, Math.max(0, (now - startedAt) / estDurationMs));
      opts.onProgress?.(ratio);

      let level = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        const binCount = Math.min(28, freqData.length);
        for (let i = 1; i < binCount; i++) {
          sum += freqData[i] ?? 0;
        }
        const avg = binCount > 1 ? sum / (binCount - 1) / 255 : 0;
        level = Math.min(1, avg * 2.1);
      }
      if (level < 0.04) {
        level = computeSpeechEnvelope(now) * 0.82;
      }
      opts.onAudioLevel?.(level);
      rafId = window.requestAnimationFrame(tick);
    };

    audio.onplay = () => {
      if (cancelled) return;
      startedAt = performance.now();
      opts.onStart?.();
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };
    audio.onended = () => {
      cleanupAudioAnim();
      if (activeRafCleanup === cleanupAudioAnim) activeRafCleanup = null;
      if (currentAudio === audio) currentAudio = null;
      opts.onProgress?.(1);
      opts.onEnd?.();
    };
    audio.onerror = () => {
      cleanupAudioAnim();
      if (activeRafCleanup === cleanupAudioAnim) activeRafCleanup = null;
      if (currentAudio === audio) currentAudio = null;
      playBrowserOrEnd();
    };
    audio.play().catch(() => {
      cleanupAudioAnim();
      if (activeRafCleanup === cleanupAudioAnim) activeRafCleanup = null;
      if (currentAudio === audio) currentAudio = null;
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
  stopActiveAnimation();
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
