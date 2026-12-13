import { notifyLocalDataChange } from '../sync/write-beacon';
import { SLOT_ORDER } from '../habit-slots';
import { getDB } from './index';
import { toPlain } from './plain';
import type { Habit } from './types';

/** Sorts habits by time slot, then manual order, then name. */
export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => {
    const slotDiff = SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
    if (slotDiff !== 0) return slotDiff;

    const orderDiff =
      (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
    if (orderDiff !== 0) return orderDiff;

    return a.name.localeCompare(b.name);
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
  await db.put('habits', toPlain(habit));
  notifyLocalDataChange();
}

/** Writes several habits (e.g. reordering) in one transaction. */
export async function saveHabits(habits: Habit[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('habits', 'readwrite');
  await Promise.all([...habits.map((habit) => tx.store.put(toPlain(habit))), tx.done]);
  notifyLocalDataChange();
}

/** Archive or unarchive a habit. History is preserved either way. */
export async function setHabitActive(id: string, active: boolean): Promise<void> {
  const db = await getDB();
  const habit = await db.get('habits', id);
  if (!habit) return;
  await db.put('habits', toPlain({ ...habit, active }));
  notifyLocalDataChange();
}
