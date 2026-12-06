export const INQUIRY_EMAIL = "qazqwerty2088@gmail.com";

export type SpeechRateOption = 0.85 | 1.0 | 1.15;

export type AppSettings = {
  voiceEnabled: boolean;
  speechRate: SpeechRateOption;
  sfxEnabled: boolean;
  idleWarningBeep: boolean;
};

const STORAGE_KEY = "passgate.settings.v1";

const DEFAULT_SETTINGS: AppSettings = {
  voiceEnabled: true,
  speechRate: 1.0,
  sfxEnabled: true,
  idleWarningBeep: true,
};

let memorySettings: AppSettings | null = null;
const listeners = new Set<() => void>();

function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SETTINGS };
  const obj = raw as Record<string, unknown>;
  const rateRaw = obj["speechRate"];
  const speechRate: SpeechRateOption =
    rateRaw === 0.85 || rateRaw === 1.15 ? rateRaw : 1.0;

  return {
    voiceEnabled:
      typeof obj["voiceEnabled"] === "boolean"
        ? obj["voiceEnabled"]
        : DEFAULT_SETTINGS.voiceEnabled,
    speechRate,
    sfxEnabled:
      typeof obj["sfxEnabled"] === "boolean"
        ? obj["sfxEnabled"]
        : DEFAULT_SETTINGS.sfxEnabled,
    idleWarningBeep:
      typeof obj["idleWarningBeep"] === "boolean"
        ? obj["idleWarningBeep"]
        : DEFAULT_SETTINGS.idleWarningBeep,
  };
}

export function getAppSettings(): AppSettings {
  if (memorySettings) return memorySettings;
  if (typeof window === "undefined") {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memorySettings = sanitizeSettings(JSON.parse(raw));
      return memorySettings;
    }
  } catch {
    /* ignore storage errors */
  }
  memorySettings = { ...DEFAULT_SETTINGS };
  return memorySettings;
}

export function updateAppSettings(partial: Partial<AppSettings>): AppSettings {
  const next = sanitizeSettings({ ...getAppSettings(), ...partial });
  memorySettings = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((fn) => fn());
  return next;
}

export function subscribeAppSettings(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
