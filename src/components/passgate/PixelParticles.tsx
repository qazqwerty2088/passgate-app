import type React from "react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playParticlePop } from "@/lib/passgate/sfx";

type BurstParticle = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
};

const COLORS = ["#ffd700", "#2ee59d", "#4cc9f0", "#ff758f", "#ffffff"];

export function usePixelBurst() {
  const [particles, setParticles] = useState<BurstParticle[]>([]);
  const idRef = useRef(1);

  const spawnAt = useCallback(
    (clientX: number, clientY: number, count = 12) => {
      playParticlePop();
      const batch: BurstParticle[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 24 + Math.random() * 44;
        batch.push({
          id: idRef.current++,
          x: clientX,
          y: clientY,
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist - 8),
          size: Math.random() > 0.4 ? 7 : 5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? "#ffd700",
        });
      }
      setParticles((prev) => [...prev.slice(-36), ...batch]);
      window.setTimeout(() => {
        const ids = new Set(batch.map((b) => b.id));
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 460);
    },
    [],
  );

  const spawnFromEvent = useCallback(
    (e: React.SyntheticEvent<HTMLElement>, count = 12) => {
      const mouse = e as unknown as { clientX?: number; clientY?: number };
      if (
        typeof mouse.clientX === "number" &&
        typeof mouse.clientY === "number" &&
        (mouse.clientX !== 0 || mouse.clientY !== 0)
      ) {
        spawnAt(mouse.clientX, mouse.clientY, count);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      spawnAt(rect.left + rect.width / 2, rect.top + rect.height / 2, count);
    },
    [spawnAt],
  );

  return { particles, spawnAt, spawnFromEvent };
}

export function PixelBurstLayer({ particles }: { particles: BurstParticle[] }) {
  if (typeof document === "undefined" || particles.length === 0) return null;
  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="fixed animate-pixel-spark"
          style={
            {
              left: `${p.x}px`,
              top: `${p.y}px`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              boxShadow: "0 0 0 1px #080714",
              "--px-dx": `${p.dx}px`,
              "--px-dy": `${p.dy}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  );
}
