import { getDB } from './index';
import type { DailyLog, Habit } from './types';

export async function getDailyLog(date: string): Promise<DailyLog | undefined> {
  const db = await getDB();
  return db.get('dailyLogs', date);
}

export async function saveDailyLog(log: DailyLog): Promise<void> {
  const db = await getDB();
  await db.put('dailyLogs', log);
}

/**
 * Creates the daily log lazily for a new day. A fresh day starts with
 * `avoid` habits set to `true`, `counter` habits at `0`, and `check` habits
 * at `false`. Existing logs are returned untouched.
 */
export async function ensureDailyLog(date: string, activeHabits: Habit[]): Promise<DailyLog> {
  const db = await getDB();
  const existing = await db.get('dailyLogs', date);
  if (existing) return existing;

  const habits: Record<string, boolean | number> = {};
  for (const habit of activeHabits) {
    if (habit.type === 'avoid') habits[habit.id] = true;
    else if (habit.type === 'counter') habits[habit.id] = 0;
    else habits[habit.id] = false;
  }

  const log: DailyLog = { date, habits, body: {} };
  await db.put('dailyLogs', log);
  return log;
}

/** Inclusive range of date keys (`YYYY-MM-DD`). */
export async function getDailyLogRange(from: string, to: string): Promise<DailyLog[]> {
  const db = await getDB();
  return db.getAll('dailyLogs', IDBKeyRange.bound(from, to));
}
