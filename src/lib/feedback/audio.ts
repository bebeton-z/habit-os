/**
 * Synthesized Web Audio feedback. No audio files, no external libraries.
 *
 * The AudioContext is created inside the first real user gesture
 * (`installAudioUnlock`), which is the only way to satisfy Chrome's autoplay
 * policy without logging an "AudioContext was not allowed to start" warning.
 * Every call degrades silently when audio is unavailable or muted.
 */
import { isSoundEnabled } from '../state/feedback.svelte';

type LegacyWindow = Window & { webkitAudioContext?: typeof AudioContext };

const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown'] as const;

let context: AudioContext | null = null;
let unlockInstalled = false;

function createContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (context) return context;

  const Ctor = window.AudioContext ?? (window as LegacyWindow).webkitAudioContext;
  if (!Ctor) return null;

  try {
    context = new Ctor();
  } catch {
    context = null;
  }
  return context;
}

/** Resumes a suspended context; rejects are swallowed so the console stays clean. */
function resume(ctx: AudioContext): void {
  if (ctx.state !== 'suspended') return;
  void ctx.resume().catch(() => undefined);
}

function getContext(): AudioContext | null {
  const ctx = createContext();
  if (ctx) resume(ctx);
  return ctx;
}

/**
 * Warms up audio on the very first tap/keystroke (still a user gesture), so the
 * first logged action already has a running context and plays without delay.
 */
export function installAudioUnlock(): void {
  if (unlockInstalled || typeof window === 'undefined') return;
  unlockInstalled = true;

  const unlock = (): void => {
    for (const event of UNLOCK_EVENTS) window.removeEventListener(event, unlock);
    const ctx = createContext();
    if (ctx) resume(ctx);
  };

  for (const event of UNLOCK_EVENTS) {
    window.addEventListener(event, unlock, { passive: true });
  }

  // Chrome suspends the context when the PWA is backgrounded; resume on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (context) resume(context);
  });
}

/** Short synthesized click for every logged action. */
export function playClick(intensity = 1): void {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07 * intensity, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Feedback is non-critical.
  }
}

/** Short two-tone chime used by the session timer at 0:00. */
export function playChime(): void {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getContext();
    if (!ctx) return;

    for (const [index, frequency] of [659.25, 987.77].entries()) {
      const start = ctx.currentTime + index * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.1, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);

      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    }
  } catch {
    // Feedback is non-critical.
  }
}

/** Three-note harmonic chord when the whole day reaches 100%. */
export function playCompletionChord(): void {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    for (const [index, frequency] of notes.entries()) {
      const start = ctx.currentTime + index * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);

      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.65);
    }
  } catch {
    // Feedback is non-critical.
  }
}
