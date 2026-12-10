/**
 * Persistent sound/haptics preferences.
 * The feedback helpers (`lib/feedback/*`) read these synchronously, so every
 * click, chord, and vibration respects the Settings toggles.
 */
import { getSetting, setSetting } from '../db/settings';

const SOUND_KEY = 'feedback.sound';
const HAPTICS_KEY = 'feedback.haptics';

export interface FeedbackPreferences {
  /** Web Audio clicks and the completion chord. */
  sound: boolean;
  /** `navigator.vibrate` pulses. */
  haptics: boolean;
  /** True once IndexedDB has been read (defaults apply before that). */
  loaded: boolean;
}

export const feedbackState = $state<FeedbackPreferences>({
  sound: true,
  haptics: true,
  loaded: false
});

export function isSoundEnabled(): boolean {
  return feedbackState.sound;
}

export function isHapticsEnabled(): boolean {
  return feedbackState.haptics;
}

/** Reads both toggles; keeps the defaults when storage is unavailable. */
export async function loadFeedbackPrefs(): Promise<void> {
  try {
    const [sound, haptics] = await Promise.all([
      getSetting<boolean>(SOUND_KEY),
      getSetting<boolean>(HAPTICS_KEY)
    ]);
    feedbackState.sound = sound ?? true;
    feedbackState.haptics = haptics ?? true;
  } catch {
    // Preferences are non-critical: keep the defaults.
  } finally {
    feedbackState.loaded = true;
  }
}

export async function setSoundEnabled(enabled: boolean): Promise<void> {
  feedbackState.sound = enabled;
  await setSetting(SOUND_KEY, enabled);
}

export async function setHapticsEnabled(enabled: boolean): Promise<void> {
  feedbackState.haptics = enabled;
  await setSetting(HAPTICS_KEY, enabled);
}
