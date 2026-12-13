/**
 * Time-of-day rules for biometric check-ins.
 *
 * - Morning   05:00–11:59
 * - Afternoon 12:00–17:59
 * - Quiet     18:00–21:59 (no contextual check-in card at all)
 * - Night     22:00–23:59 (never earlier)
 * - Lockout   00:00–04:59 (every check-in prompt and quick entry is hidden)
 *
 * The habit `slot` used for sorting Today cards is a separate concern and lives
 * in `habit-slots.ts`.
 */

export type CheckinSlot = 'morning' | 'afternoon' | 'night';

export const MORNING_START_HOUR = 5;
export const AFTERNOON_START_HOUR = 12;
export const EVENING_QUIET_START_HOUR = 18;
export const NIGHT_START_HOUR = 22;

/** Human label for the strict night window, used in Settings copy. */
export const NIGHT_WINDOW_LABEL = '10:00 PM – 12:00 AM';

export type CheckinWindowReason = 'open' | 'evening' | 'late-night';

export interface CheckinWindow {
  /** Slot allowed right now; `null` means no contextual check-in at all. */
  slot: CheckinSlot | null;
  /** True between midnight and the morning window: everything stays hidden. */
  locked: boolean;
  reason: CheckinWindowReason;
}

export function checkinWindowAt(date: Date = new Date()): CheckinWindow {
  const hour = date.getHours();
  if (hour < MORNING_START_HOUR) return { slot: null, locked: true, reason: 'late-night' };
  if (hour < AFTERNOON_START_HOUR) return { slot: 'morning', locked: false, reason: 'open' };
  if (hour < EVENING_QUIET_START_HOUR) return { slot: 'afternoon', locked: false, reason: 'open' };
  if (hour < NIGHT_START_HOUR) return { slot: null, locked: false, reason: 'evening' };
  return { slot: 'night', locked: false, reason: 'open' };
}

/** True only inside 22:00–23:59, where the night check-in may run. */
export function isNightWindowAt(date: Date = new Date()): boolean {
  return checkinWindowAt(date).slot === 'night';
}
