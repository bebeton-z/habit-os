import { weekdayOfKey } from '../date';
import {
  cloneFixedStretches,
  cloneTemplateForDay,
  collectStretchBlocks,
  completedSets
} from '../routine';
import { notifyLocalDataChange } from '../sync/write-beacon';
import { syncDailyEntries } from './entries';
import { getDB } from './index';
import { toPlain } from './plain';
import type { DailyFixedStretches, DailyLog, Habit, WeeklyPlan } from './types';

export async function getDailyLog(date: string): Promise<DailyLog | undefined> {
  const db = await getDB();
  return db.get('dailyLogs', date);
}

export async function saveDailyLog(log: DailyLog): Promise<void> {
  const db = await getDB();
  await db.put('dailyLogs', toPlain(log));
  notifyLocalDataChange();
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
  await db.put('dailyLogs', toPlain(log));
  notifyLocalDataChange();
  return log;
}

/**
 * Returns the date's log with `body.routine` present. The routine is cloned
 * from the weekday template exactly once; later plan edits never touch it.
 * Fixed daily stretches and a zeroed set-progress counter are added lazily too.
 */
export async function ensureDailyRoutine(
  date: string,
  plan: WeeklyPlan,
  activeHabits: Habit[],
  fixed: DailyFixedStretches
): Promise<DailyLog> {
  const log = await ensureDailyLog(date, activeHabits);
  let next = log;
  let changed = false;

  if (!next.body.routine) {
    next = {
      ...next,
      body: { ...next.body, routine: cloneTemplateForDay(plan[weekdayOfKey(date)]) }
    };
    changed = true;
  }

  if (!next.body.fixedStretches) {
    next = {
      ...next,
      body: { ...next.body, fixedStretches: cloneFixedStretches(fixed) }
    };
    changed = true;
  }

  if (!next.body.setProgress) {
    next = {
      ...next,
      body: {
        ...next.body,
        setProgress: {
          workout: completedSets(next.body.routine?.workout ?? []),
          stretches: completedSets(
            collectStretchBlocks(next.body.routine, next.body.fixedStretches)
          )
        }
      }
    };
    changed = true;
  }

  // Silent granular history: created once, then updated on every write.
  if (!next.habitEntries || !next.setEntries) {
    next = { ...next };
    syncDailyEntries(next, activeHabits);
    changed = true;
  }

  if (changed) await saveDailyLog(next);
  return next;
}

/** Inclusive range of date keys (`YYYY-MM-DD`). */
export async function getDailyLogRange(from: string, to: string): Promise<DailyLog[]> {
  const db = await getDB();
  return db.getAll('dailyLogs', IDBKeyRange.bound(from, to));
}

/** Every stored daily log (small dataset; used for streaks and last weight). */
export async function listDailyLogs(): Promise<DailyLog[]> {
  const db = await getDB();
  return db.getAll('dailyLogs');
}
