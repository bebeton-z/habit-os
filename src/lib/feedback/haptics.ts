/**
 * Haptic feedback via `navigator.vibrate`, feature-detected, toggle-aware, and
 * silent by default. Pulses are skipped until the user has actually touched the
 * page, which avoids Chrome's "user hasn't tapped" console warning.
 */
import { isHapticsEnabled } from '../state/feedback.svelte';

const ACTIVATION_EVENTS = ['pointerdown', 'touchend', 'keydown'] as const;

let userActivated = false;
let unlockInstalled = false;

/** Marks the page as user-activated on the first gesture (idempotent). */
export function installHapticsUnlock(): void {
  if (unlockInstalled || typeof window === 'undefined') return;
  unlockInstalled = true;

  const activate = (): void => {
    userActivated = true;
    for (const event of ACTIVATION_EVENTS) window.removeEventListener(event, activate);
  };

  for (const event of ACTIVATION_EVENTS) {
    window.addEventListener(event, activate, { passive: true });
  }
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && 'vibrate' in navigator;
}

export function pulse(pattern: number | number[] = 10): void {
  if (!isHapticsEnabled()) return;
  if (!isHapticsSupported()) return;
  if (!unlockInstalled) installHapticsUnlock();
  if (!userActivated) return;

  try {
    navigator.vibrate(pattern);
  } catch {
    // Feedback is non-critical.
  }
}

/** Longer pattern for the 100% daily completion moment. */
export function pulseCompletion(): void {
  pulse([14, 60, 14, 60, 24]);
}
