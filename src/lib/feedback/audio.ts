/**
 * Synthesized Web Audio feedback. No audio files, no external libraries.
 * The AudioContext is created lazily on the first user interaction and
 * every call degrades silently when audio is unavailable.
 */

type LegacyWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!context) {
    const Ctor = window.AudioContext ?? (window as LegacyWindow).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }

  if (context.state === 'suspended') {
    void context.resume();
  }

  return context;
}

/** Short synthesized click for every logged action. */
export function playClick(intensity = 1): void {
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

/** Three-note harmonic chord when the whole day reaches 100%. */
export function playCompletionChord(): void {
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
