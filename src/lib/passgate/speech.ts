import { interviewerVoice } from '@/lib/interview.functions';
/**
 * Web Speech API helpers — Text-to-Speech (면접관 목소리) and
 * Speech-to-Text (사용자 답변 인식). Browser-only, no server.
 */

export function pickKoreanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  const ko = voices.filter((v) => v.lang?.toLowerCase().startsWith('ko'));
  if (ko.length === 0) return null;
  // Prefer a recognizable female/male Korean voice if available.
  const preferred =
    ko.find((v) => /female|여|woman/i.test(v.name)) ||
    ko.find((v) => v.name.toLowerCase().includes('google')) ||
    ko[0];
  return preferred ?? null;
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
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


const voiceCache = new Map<string, Promise<string | null>>();
let currentAudio: HTMLAudioElement | null = null;

/** Fetch natural interviewer audio (cached). Resolves to an object URL or null. */
export function preloadVoice(text: string): Promise<string | null> {
  const key = text.trim();
  let p = voiceCache.get(key);
  if (!p) {
    p = interviewerVoice({ data: { text: key.slice(0, 500) } })
      .then((r) => {
        if (!r.audio) return null;
        const bytes = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
        return URL.createObjectURL(new Blob([bytes], { type: r.mime }));
      })
      .catch(() => null);
    voiceCache.set(key, p);
  }
  return p;
}

function browserSpeak(text: string, opts: SpeakOpts) {
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = cachedVoice ?? pickKoreanVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = 'ko-KR';
  }
  u.pitch = 1;
  u.rate = 1.02;
  u.volume = 1;
  if (opts.onStart) u.onstart = () => opts.onStart?.();
  if (opts.onEnd) u.onend = () => opts.onEnd?.();
  if (opts.onError) u.onerror = (e) => opts.onError?.(e as SpeechSynthesisErrorEvent);
  synth.speak(u);
}

export function speak(text: string, opts: SpeakOpts = {}) {
  if (typeof window === 'undefined' || !text.trim()) {
    opts.onEnd?.();
    return { cancel: () => {} };
  }
  let cancelled = false;
  stopSpeaking();
  preloadVoice(text).then((url) => {
    if (cancelled) return;
    if (!url) {
      if (ttsSupported()) browserSpeak(text, opts);
      else opts.onEnd?.();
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
      if (ttsSupported()) browserSpeak(text, opts);
      else opts.onEnd?.();
    };
    audio.play().catch(() => {
      if (ttsSupported()) browserSpeak(text, opts);
      else opts.onEnd?.();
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
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  );
}

type RecognitionEvents = {
  onResult?: (text: string, isFinal: boolean) => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
  onStart?: () => void;
};

export function startRecognition(events: RecognitionEvents) {
  const Ctor =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  if (!Ctor) {
    events.onError?.('not-supported');
    return null;
  }
  const rec = new Ctor();
  rec.lang = 'ko-KR';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (e: any) => {
    let interim = '';
    let final = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (final) events.onResult?.(final.trim(), true);
    else if (interim) events.onResult?.(interim.trim(), false);
  };
  rec.onerror = (e: any) => events.onError?.(e.error || 'error');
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
