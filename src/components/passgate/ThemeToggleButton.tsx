import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  getResolvedTheme,
  subscribeTheme,
  toggleTheme,
  type ThemeMode,
} from "@/lib/passgate/theme";

export default function ThemeToggleButton({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [mode, setMode] = useState<ThemeMode>(() => getResolvedTheme());

  useEffect(() => {
    setMode(getResolvedTheme());
    return subscribeTheme(setMode);
  }, []);

  const isDark = mode === "dark";

  return (
    <button
      type="button"
      onClick={() => toggleTheme()}
      className={`pg-btn shrink-0 ${
        compact
          ? "p-2 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0"
          : "px-3 py-1.5 text-xs min-h-[38px] sm:min-h-0"
      }`}
      title={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
      aria-label={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
      aria-pressed={isDark}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-warning-ink shrink-0" />
      ) : (
        <Moon className="w-4 h-4 text-ink-subtle shrink-0" />
      )}
      {!compact && (
        <span className="font-kr text-xs text-ink">
          {isDark ? "라이트" : "다크"}
        </span>
      )}
    </button>
  );
}
