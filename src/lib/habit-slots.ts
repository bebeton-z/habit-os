import type { Habit, HabitSlot } from './db/types';

/** Fixed slot order used across the app. Labels are UI-only. */
export const SLOT_ORDER: readonly HabitSlot[] = ['morning', 'afternoon', 'night', 'any'];

export const SLOT_LABELS: Record<HabitSlot, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  night: 'Night',
  any: 'Any time'
};

/**
 * Maps the device clock to the current slot.
 * Morning 05:00–11:59 · Afternoon 12:00–17:59 · Night 18:00–04:59.
 */
export function slotForHour(hour: number): Exclude<HabitSlot, 'any'> {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'night';
}

/** Next manual order value inside a slot (1-based). */
export function nextOrder(habits: Habit[], slot: HabitSlot): number {
  let max = 0;
  for (const habit of habits) {
    if (habit.slot === slot) max = Math.max(max, habit.order ?? 0);
  }
  return max + 1;
}
