/** Haptic feedback via `navigator.vibrate`, feature-detected and silent by default. */

export function pulse(pattern: number | number[] = 10): void {
  if (!('vibrate' in navigator)) return;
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
