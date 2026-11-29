const API_KEY_STORAGE = "passgate_gemini_api_key";

let serverAiConfigured = false;
let serverStatusLoaded = false;
let serverStatusPromise: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) fn();
}

export function subscribeApiKeyStatus(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getUserApiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return (localStorage.getItem(API_KEY_STORAGE) ?? "").trim();
  } catch {
    return "";
  }
}

export function setUserApiKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    const clean = key.trim();
    if (!clean) localStorage.removeItem(API_KEY_STORAGE);
    else localStorage.setItem(API_KEY_STORAGE, clean);
  } catch {
    /* ignore storage errors */
  }
  notifyListeners();
}

export function clearUserApiKey() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(API_KEY_STORAGE);
  } catch {
    /* ignore */
  }
  notifyListeners();
}

export function hasUserApiKey(): boolean {
  return Boolean(getUserApiKey());
}

export function isServerAiConfigured(): boolean {
  return serverAiConfigured;
}

export function isAnyAiKeyAvailable(): boolean {
  return hasUserApiKey() || serverAiConfigured;
}

export async function ensureServerAiStatus(): Promise<boolean> {
  if (serverStatusLoaded) return serverAiConfigured;
  if (!serverStatusPromise) {
    serverStatusPromise = fetch("/api/health")
      .then((res) => (res.ok ? res.json() : { aiConfigured: false }))
      .then((data: { aiConfigured?: boolean }) => {
        serverAiConfigured = Boolean(data?.aiConfigured);
        serverStatusLoaded = true;
        notifyListeners();
        return serverAiConfigured;
      })
      .catch(() => {
        serverAiConfigured = false;
        serverStatusLoaded = true;
        return false;
      })
      .finally(() => {
        serverStatusPromise = null;
      });
  }
  return serverStatusPromise;
}

export function getAiRequestHeaders(): Record<string, string> {
  const userKey = getUserApiKey();
  if (!userKey) {
    return { "Content-Type": "application/json" };
  }
  return {
    "Content-Type": "application/json",
    "X-Gemini-Key": userKey,
  };
}
