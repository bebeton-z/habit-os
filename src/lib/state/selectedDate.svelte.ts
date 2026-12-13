/**
 * Shared "selected day" state.
 *
 * Today and Body both read and write this module, so navigating to a past day
 * on Today (arrows or a routine card) opens Body on the exact same date. The
 * selection is clamped to the editable window: today and up to 7 days back.
 */
import { addDaysToKey, todayKey } from '../date';

/** How many days back the app can view and edit (today included). */
export const MAX_PAST_DAYS = 7;

export const selectedDate = $state<{ dateKey: string }>({ dateKey: todayKey() });

/** Keeps a date inside `today − MAX_PAST_DAYS … today`; never future-dated. */
export function clampDateKey(key: string): string {
  const today = todayKey();
  const earliest = addDaysToKey(today, -MAX_PAST_DAYS);
  if (key > today) return today;
  if (key < earliest) return earliest;
  return key;
}

/** Sets the shared date (clamped) and returns the value actually applied. */
export function setSelectedDate(key: string): string {
  const next = clampDateKey(key);
  selectedDate.dateKey = next;
  return next;
}

/** Jumps back to the real today. */
export function selectToday(): void {
  selectedDate.dateKey = todayKey();
}

export function shiftSelectedDate(delta: number): string {
  return setSelectedDate(addDaysToKey(selectedDate.dateKey, delta));
}

export function selectedIsToday(): boolean {
  return selectedDate.dateKey === todayKey();
}
