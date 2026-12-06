/**
 * Subtle Web Audio cues strictly for real interview timing and recording events.
 * Pure browser-side, silent on regular UI clicks and typing.
 */

let ctx: AudioContext | null = null;
let globalMuted = false;

function ensureCtx(): AudioContext | null {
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

export function setActiveSoundPack(_packId: string) {
  // Retained as no-op for session sync compatibility
}

export function initGlobalSfx() {
  // Intentionally silent: regular UI interactions do not emit sound effects
}

function softChime(freq: number, duration: number, gainVal = 0.035, delay = 0) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    /* ignore audio errors */
  }
}

export function playClick() {
  // Subtle silent UI interaction
}

export function playConfirm() {
  // Subtle silent UI interaction
}

export function playNext() {
  softChime(587.33, 0.14, 0.03, 0);
  softChime(783.99, 0.18, 0.03, 0.08);
}

export function playCountdownBeep(urgent = false) {
  softChime(urgent ? 740 : 523.25, 0.09, urgent ? 0.04 : 0.025, 0);
}

export function playInterruptAlert() {
  softChime(440, 0.12, 0.04, 0);
  softChime(392, 0.16, 0.035, 0.1);
}

export function playClearFanfare() {
  softChime(523.25, 0.16, 0.03, 0);
  softChime(659.25, 0.16, 0.03, 0.09);
  softChime(783.99, 0.24, 0.035, 0.18);
}
