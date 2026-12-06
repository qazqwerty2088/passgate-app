import { getCurrentFirebaseIdToken } from "@/lib/passgate/firebase";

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

export function isServerAiConfigured(): boolean {
  return serverAiConfigured;
}

export function isAnyAiKeyAvailable(): boolean {
  return serverAiConfigured;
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

export async function getAuthJsonHeaders(): Promise<Record<string, string>> {
  const token = await getCurrentFirebaseIdToken();
  if (!token) {
    return { "Content-Type": "application/json" };
  }
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}
