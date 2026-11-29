/**
 * Retro Web Audio API 8-bit sound effects for every interactive action
 * (excluding scrolling), typing, countdown, AI interrupts, coins, and stage-clear.
 * Pure browser-side, zero external audio assets.
 */

let ctx: AudioContext | null = null;
let globalMuted = false;
let lastTickAt = 0;
let lastButtonSfxAt = 0;
let listenersInstalled = false;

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

function scheduleTone(
  c: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainVal: number,
  delay: number,
  endFreq?: number,
) {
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
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  } catch {
    /* ignore audio context errors */
  }
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  gainVal = 0.08,
  delay = 0,
  endFreq?: number,
) {
  const c = ensureCtx();
  if (!c) return;
  if (c.state === "suspended") {
    void c
      .resume()
      .then(() => {
        scheduleTone(c, freq, duration, type, gainVal, delay, endFreq);
      })
      .catch(() => {});
    return;
  }
  scheduleTone(c, freq, duration, type, gainVal, delay, endFreq);
}

/** Standard pixel UI button click */
export function playClick() {
  lastButtonSfxAt = Date.now();
  tone(680, 0.045, "square", 0.075, 0, 440);
}

/** Subtle tap for general interactive focus/toggle/link actions */
export function playSoftTap() {
  lastButtonSfxAt = Date.now();
  tone(540, 0.032, "triangle", 0.05, 0, 420);
}

/** Primary action / confirm chime */
export function playConfirm() {
  lastButtonSfxAt = Date.now();
  tone(523.25, 0.065, "square", 0.085, 0);
  tone(783.99, 0.11, "square", 0.085, 0.055);
}

/** Crisp 8-bit keystroke tick for typing */
export function playTick() {
  const now = Date.now();
  if (now - lastTickAt < 32) return;
  lastTickAt = now;
  const base = 920 + Math.random() * 240;
  tone(base, 0.024, "triangle", 0.075, 0, 340);
  tone(1750 + Math.random() * 220, 0.012, "square", 0.028, 0, 900);
}

/** Countdown tick */
export function playCountdownBeep(urgent = false) {
  tone(
    urgent ? 880 : 440,
    urgent ? 0.095 : 0.055,
    "square",
    urgent ? 0.085 : 0.055,
  );
}

/** Sharp attention chime when interviewer interrupts mid-answer */
export function playInterruptAlert() {
  tone(740, 0.085, "sawtooth", 0.095, 0);
  tone(554.37, 0.14, "sawtooth", 0.095, 0.085);
}

/** Soft transition blip */
export function playNext() {
  tone(440, 0.055, "triangle", 0.07, 0, 660);
}

/** Cute 8-bit RPG stage clear fanfare */
export function playClearFanfare() {
  tone(523.25, 0.08, "square", 0.075, 0);
  tone(659.25, 0.08, "square", 0.075, 0.085);
  tone(783.99, 0.08, "square", 0.075, 0.17);
  tone(1046.5, 0.18, "square", 0.085, 0.255);
}

/** Coin/star positive chime */
export function playStarUp() {
  tone(783.99, 0.06, "square", 0.075, 0);
  tone(1174.66, 0.12, "square", 0.085, 0.055);
}

/** Coin purchase / reward sound */
export function playCoin() {
  lastButtonSfxAt = Date.now();
  tone(987.77, 0.05, "square", 0.075, 0);
  tone(1318.51, 0.12, "square", 0.08, 0.05);
}

/** Distinct negative penalty tone */
export function playStarDown() {
  tone(330, 0.08, "sawtooth", 0.075, 0, 260);
  tone(220, 0.14, "sawtooth", 0.08, 0.08, 165);
}

/** Crisp particle pop when selecting setup options */
export function playParticlePop() {
  tone(880 + Math.random() * 220, 0.038, "triangle", 0.065, 0, 1280);
}

/** Celebratory level-up RPG arpeggio */
export function playLevelUp() {
  tone(523.25, 0.07, "square", 0.08, 0);
  tone(659.25, 0.07, "square", 0.08, 0.07);
  tone(783.99, 0.07, "square", 0.08, 0.14);
  tone(1046.5, 0.08, "square", 0.085, 0.21);
  tone(1318.5, 0.2, "square", 0.09, 0.29);
}

/** Comedic slip-and-throw banana SFX */
export function playBananaThrow() {
  tone(680, 0.07, "triangle", 0.08, 0, 1120);
  tone(1040, 0.18, "sawtooth", 0.08, 0.09, 180);
  tone(160, 0.12, "square", 0.09, 0.28, 95);
}

const IGNORED_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "CapsLock",
  "Escape",
]);

/**
 * Installs global AudioContext unlock + sound feedback for ALL non-scroll interactions:
 * clicks on buttons/links/inputs/labels/cards, select/checkbox changes, keyboard navigation,
 * and typing in inputs/textareas. Scrolling (wheel/scroll/touchmove) stays silent.
 */
export function initGlobalSfx() {
  if (typeof document === "undefined" || listenersInstalled) return;
  listenersInstalled = true;

  const unlock = () => {
    const c = ensureCtx();
    if (c && c.state === "suspended") {
      void c.resume().catch(() => {});
    }
  };

  document.addEventListener("pointerdown", unlock, { passive: true });

  document.addEventListener(
    "click",
    (e) => {
      unlock();
      if (Date.now() - lastButtonSfxAt < 70) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const clickable = target.closest(
        'button, a, [role="button"], summary, label, input, select, textarea',
      ) as HTMLElement | null;
      if (!clickable) return;
      if (
        "disabled" in clickable &&
        (clickable as HTMLButtonElement).disabled
      ) {
        return;
      }
      if (clickable.classList.contains("pixel-btn-primary")) {
        playConfirm();
      } else if (
        clickable.tagName === "INPUT" ||
        clickable.tagName === "TEXTAREA" ||
        clickable.tagName === "SELECT"
      ) {
        playSoftTap();
      } else {
        playClick();
      }
    },
    true,
  );

  document.addEventListener(
    "change",
    () => {
      unlock();
      if (Date.now() - lastButtonSfxAt < 70) return;
      playSoftTap();
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (e) => {
      unlock();
      if (IGNORED_KEYS.has(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable) {
        if (e.key === "Enter" && tag === "TEXTAREA") return;
        playTick();
        return;
      }
      if (e.key === "Tab" || e.key.startsWith("Arrow")) {
        playSoftTap();
      } else if (e.key === "Enter" || e.key === " ") {
        playClick();
      }
    },
    true,
  );
}
