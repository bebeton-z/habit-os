import { getDB } from './index';
import type { Habit } from './types';

const SLOT_ORDER: readonly Habit['slot'][] = ['morning', 'afternoon', 'night', 'any'];

/** Sorts habits by time slot, then by name. */
export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => {
    const slotDiff = SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
    return slotDiff !== 0 ? slotDiff : a.name.localeCompare(b.name);
  });
}

export async function listHabits(
  options: { includeArchived?: boolean } = {}
): Promise<Habit[]> {
  const { includeArchived = true } = options;
  const db = await getDB();
  const habits = await db.getAll('habits');
  return sortHabits(includeArchived ? habits : habits.filter((habit) => habit.active));
}

export async function getHabit(id: string): Promise<Habit | undefined> {
  const db = await getDB();
  return db.get('habits', id);
}

export async function saveHabit(habit: Habit): Promise<void> {
  const db = await getDB();
  await db.put('habits', habit);
}

/** Archive or unarchive a habit. History is preserved either way. */
export async function setHabitActive(id: string, active: boolean): Promise<void> {
  const db = await getDB();
  const habit = await db.get('habits', id);
  if (!habit) return;
  await db.put('habits', { ...habit, active });
}
