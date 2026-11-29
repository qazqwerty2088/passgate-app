/**
 * Retro Web Audio API sound effects for buttons, typing, countdown, and AI interrupts.
 * Pure browser-side, zero external audio assets.
 */

let ctx: AudioContext | null = null;
let globalMuted = false;
let lastTickAt = 0;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined" || globalMuted) return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setSfxMuted(muted: boolean) {
  globalMuted = muted;
}

export function isSfxMuted(): boolean {
  return globalMuted;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  gainVal = 0.05,
  delay = 0,
  endFreq?: number,
) {
  const c = getCtx();
  if (!c) return;
  try {
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  } catch {
    /* ignore audio context errors */
  }
}

/** Standard pixel UI button click */
export function playClick() {
  tone(620, 0.045, "square", 0.04, 0, 420);
}

/** Primary action / confirm chime */
export function playConfirm() {
  tone(523.25, 0.07, "square", 0.045, 0);
  tone(783.99, 0.11, "square", 0.045, 0.06);
}

/** Subtle mechanical keystroke tick for typing mode */
export function playTick() {
  const now = Date.now();
  if (now - lastTickAt < 38) return;
  lastTickAt = now;
  const jitter = 860 + Math.random() * 180;
  tone(jitter, 0.025, "triangle", 0.032, 0, 320);
}

/** Countdown tick */
export function playCountdownBeep(urgent = false) {
  tone(
    urgent ? 880 : 440,
    urgent ? 0.09 : 0.05,
    "square",
    urgent ? 0.045 : 0.028,
  );
}

/** Sharp attention chime when interviewer interrupts mid-answer */
export function playInterruptAlert() {
  tone(740, 0.08, "sawtooth", 0.055, 0);
  tone(554.37, 0.14, "sawtooth", 0.055, 0.085);
}

/** Soft transition blip */
export function playNext() {
  tone(440, 0.05, "triangle", 0.035, 0, 660);
}
