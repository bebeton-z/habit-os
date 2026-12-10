/**
 * Target-aware habit scoring shared by Today, the heatmap, and day snapshots.
 * Counter habits only count as complete once their user-defined target is met,
 * so a counter at 1/10 never looks as complete as 10/10.
 */
import type { Habit } from './db/types';

/** Effective target for a habit; counters default to 1. */
export function habitTargetValue(habit: Habit): number {
  return Math.max(1, Math.round(habit.target ?? 1));
}

/**
 * Whether a stored value completes the habit.
 * Missing values are treated as "not logged": `avoid` stays clean, counters are 0.
 */
export function isHabitValueComplete(habit: Habit, value: boolean | number | undefined): boolean {
  if (habit.type === 'avoid') return value !== false;
  if (habit.type === 'counter') return Number(value ?? 0) >= habitTargetValue(habit);
  return value === true;
}

/**
 * Scores one day's stored habit map against the known habits.
 * Values for habits that no longer exist (or were never loaded) fall back to
 * a truthiness check so historical logs still score something.
 */
export function habitLogStats(
  habits: Habit[],
  values: Record<string, boolean | number> | undefined
): { done: number; total: number } {
  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  let done = 0;
  let total = 0;

  for (const [id, value] of Object.entries(values ?? {})) {
    total += 1;
    const habit = byId.get(id);
    if (habit) {
      if (isHabitValueComplete(habit, value)) done += 1;
    } else if (typeof value === 'number' ? value > 0 : value === true) {
      done += 1;
    }
  }

  return { done, total };
}
