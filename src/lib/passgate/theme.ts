export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "passgate_theme";
const listeners = new Set<(mode: ThemeMode) => void>();

export function getResolvedTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage access issues
  }
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyTheme(mode: ThemeMode, persist = true) {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(mode);
    root.dataset["theme"] = mode;
  }
  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore storage access issues
    }
  }
  listeners.forEach((cb) => cb(mode));
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = getResolvedTheme() === "dark" ? "light" : "dark";
  applyTheme(next, true);
  return next;
}

export function initThemeSync() {
  if (typeof window === "undefined") return () => {};
  applyTheme(getResolvedTheme(), false);

  const mq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const onSystemChange = (e: MediaQueryListEvent) => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") return;
    } catch {
      // ignore
    }
    applyTheme(e.matches ? "dark" : "light", false);
  };

  if (mq?.addEventListener) {
    mq.addEventListener("change", onSystemChange);
  }

  return () => {
    if (mq?.removeEventListener) {
      mq.removeEventListener("change", onSystemChange);
    }
  };
}

export function subscribeTheme(cb: (mode: ThemeMode) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
