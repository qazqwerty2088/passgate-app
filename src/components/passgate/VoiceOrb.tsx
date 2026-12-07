import { useEffect, useRef, useState } from "react";

type VoiceOrbProps = {
  speaking: boolean;
  listening: boolean;
  audioLevel: number;
  urgentRatio?: number;
};

const BAR_WEIGHTS = [
  0.42, 0.62, 0.82, 0.96, 1, 0.96, 0.82, 0.62, 0.42,
] as const;

export default function VoiceOrb({
  speaking,
  listening,
  audioLevel,
  urgentRatio = 0,
}: VoiceOrbProps) {
  const [barHeights, setBarHeights] = useState<number[]>(() =>
    BAR_WEIGHTS.map(() => 18),
  );
  const levelRef = useRef(audioLevel);
  const speakingRef = useRef(speaking);
  const listeningRef = useRef(listening);
  const smoothLevelRef = useRef(0);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);
  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const staticAmp = speaking
        ? Math.max(0.25, audioLevel)
        : listening
          ? 0.22
          : 0.08;
      setBarHeights(
        BAR_WEIGHTS.map((w) => Math.round(14 + w * staticAmp * 54)),
      );
      return;
    }

    let rafId = 0;
    const animate = (now: number) => {
      const target = speakingRef.current
        ? Math.max(0.18, levelRef.current)
        : listeningRef.current
          ? 0.16 + 0.08 * Math.sin(now * 0.005)
          : 0.06;

      smoothLevelRef.current += (target - smoothLevelRef.current) * 0.22;
      const amp = smoothLevelRef.current;

      const next = BAR_WEIGHTS.map((weight, i) => {
        if (!speakingRef.current && !listeningRef.current) {
          return Math.round(14 + weight * 6);
        }
        const travel =
          0.58 +
          0.42 *
            Math.sin(now * (speakingRef.current ? 0.011 : 0.005) - i * 0.62);
        const pct = Math.min(88, Math.max(14, 14 + weight * amp * travel * 68));
        return Math.round(pct);
      });

      setBarHeights(next);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [speaking, listening, audioLevel]);

  const outerScale = speaking
    ? 1 + Math.min(0.1, audioLevel * 0.1)
    : listening
      ? 1.02
      : 1;

  const isUrgent = urgentRatio > 0.12 && !speaking;
  const ringClass = speaking
    ? "border-accent bg-accent-soft shadow-md"
    : isUrgent
      ? "border-danger bg-danger-soft"
      : listening
        ? "border-success bg-success-soft"
        : "border-border-strong bg-surface-muted";

  const barClass = speaking
    ? "bg-accent"
    : isUrgent
      ? "bg-danger"
      : listening
        ? "bg-success"
        : "bg-ink-subtle/40";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      {/* Subtle outer acoustic halo */}
      <div
        className={`absolute inset-0 rounded-full border transition-transform duration-150 ${
          speaking
            ? "border-accent/35 opacity-90"
            : isUrgent
              ? "border-danger/35 opacity-80"
              : listening
                ? "border-success/30 opacity-75"
                : "border-transparent opacity-0"
        }`}
        style={{
          transform: `scale(${(outerScale + (speaking ? 0.12 : 0.06)).toFixed(3)})`,
        }}
      />

      {/* Core circular voice orb */}
      <div
        className={`relative w-20 h-20 sm:w-28 sm:h-28 rounded-full border-2 flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 transition-colors duration-200 ${ringClass}`}
        style={{
          transform: `scale(${outerScale.toFixed(3)})`,
        }}
      >
        {barHeights.map((h, i) => (
          <span
            key={i}
            className={`w-1.5 rounded-full transition-colors duration-200 ${barClass}`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}
