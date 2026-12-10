import { ensureDailyRoutine, listDailyLogs, saveDailyLog } from '../db/dailyLogs';
import { listHabits, saveHabit, saveHabits, setHabitActive, sortHabits } from '../db/habits';
import { getWeeklyPlan } from '../db/plan';
import { getSetting, setSetting } from '../db/settings';
import type { DailyLog, Habit, HabitSlot, HabitType } from '../db/types';
import { addDaysToKey, todayKey } from '../date';
import { playClick, playCompletionChord } from '../feedback/audio';
import { pulse, pulseCompletion } from '../feedback/haptics';
import { nextOrder } from '../habit-slots';

export interface HabitDraft {
  name: string;
  type: HabitType;
  target?: number;
  slot: HabitSlot;
}

export interface TodayState {
  dateKey: string;
  allHabits: Habit[];
  log: DailyLog | null;
  loading: boolean;
  error: string | null;
  /** Whether the 100% chord already fired for `dateKey`. */
  celebrated: boolean;
  /** Every stored log, ascending by date (streak computation). */
  logs: DailyLog[];
  /** Consecutive fully completed days (today counts once complete). */
  streak: number;
}


export const todayState = $state<TodayState>({
  dateKey: todayKey(),
  allHabits: [],
  log: null,
  loading: true,
  error: null,
  celebrated: false,
  logs: [],
  streak: 0
});

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function snapshotLog(log: DailyLog): DailyLog {
  return { date: log.date, habits: { ...log.habits }, body: { ...log.body } };
}

function celebrationKey(dateKey: string): string {
  return `celebration:${dateKey}`;
}

/** Value for a habit today, applying per-type defaults for missing entries. */
export function getHabitValue(habit: Habit): boolean | number {
  const value = todayState.log?.habits[habit.id];
  if (value !== undefined) return value;

  if (habit.type === 'avoid') return true;
  if (habit.type === 'counter') return 0;
  return false;
}

export function isHabitComplete(habit: Habit): boolean {
  const value = getHabitValue(habit);
  if (habit.type === 'avoid') return value !== false;
  if (habit.type === 'counter') return Number(value) >= Math.max(1, habit.target ?? 1);
  return value === true;
}

/**
 * Scores a set of habits. Defaults to every active habit when no list is given,
 * so the full-day celebration always uses the complete habit set.
 */
export function completion(
  habits: Habit[] = todayState.allHabits.filter((habit) => habit.active)
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const habit of habits) {
    total += 1;
    if (isHabitComplete(habit)) done += 1;
  }
  return { done, total };
}

function isDayComplete(): boolean {
  const { done, total } = completion();
  return total > 0 && done === total;
}

function habitDoneOnDay(habit: Habit, log: DailyLog | undefined): boolean {
  const value = log?.habits[habit.id];
  if (habit.type === 'avoid') return value !== false;
  if (habit.type === 'counter') return Number(value ?? 0) >= Math.max(1, habit.target ?? 1);
  return value === true;
}

function dayFullyComplete(activeHabits: Habit[], log: DailyLog | undefined): boolean {
  if (!log || activeHabits.length === 0) return false;
  return activeHabits.every((habit) => habitDoneOnDay(habit, log));
}

/**
 * Consecutive days with 100% of the active habit set. If today is still
 * incomplete the streak is counted through yesterday, so it does not drop to
 * zero during the day.
 */
export function computeStreak(habits: Habit[], logs: DailyLog[], today: string): number {
  const activeHabits = habits.filter((habit) => habit.active);
  if (activeHabits.length === 0) return 0;

  const byDate = new Map(logs.map((log) => [log.date, log]));
  let cursor = today;
  if (!dayFullyComplete(activeHabits, byDate.get(cursor))) cursor = addDaysToKey(cursor, -1);

  let streak = 0;
  while (dayFullyComplete(activeHabits, byDate.get(cursor))) {
    streak += 1;
    cursor = addDaysToKey(cursor, -1);
    if (streak > 10000) break;
  }
  return streak;
}

/** Loads (or creates) today's log and the habit list. Safe to call repeatedly. */
export async function loadToday(): Promise<void> {
  const dateKey = todayKey();
  todayState.loading = todayState.log === null;
  todayState.error = null;

  try {
    const allHabits = await listHabits();
    const activeHabits = allHabits.filter((habit) => habit.active);
    const plan = await getWeeklyPlan();
    const log = await ensureDailyRoutine(dateKey, plan, activeHabits);
    const celebrated = (await getSetting<boolean>(celebrationKey(dateKey))) ?? false;
    const logs = await listDailyLogs();

    todayState.dateKey = dateKey;
    todayState.allHabits = allHabits;
    todayState.log = log;
    todayState.celebrated = celebrated;
    todayState.logs = logs;
    todayState.streak = computeStreak(allHabits, logs, dateKey);
  } catch (cause) {
    todayState.error = errorMessage(cause);
  } finally {
    todayState.loading = false;
  }
}

function persistLog(): void {
  const log = todayState.log;
  if (!log) return;
  const index = todayState.logs.findIndex((entry) => entry.date === log.date);
  if (index >= 0) todayState.logs[index] = log;
  else todayState.logs = [...todayState.logs, log].sort((a, b) => a.date.localeCompare(b.date));
  todayState.streak = computeStreak(
    todayState.allHabits,
    todayState.logs,
    todayState.dateKey
  );
  void saveDailyLog(snapshotLog(log)).catch((cause: unknown) => {
    todayState.error = errorMessage(cause);
  });
}

function celebrateIfComplete(wasComplete: boolean): void {
  if (wasComplete || todayState.celebrated || !isDayComplete()) return;

  todayState.celebrated = true;
  playCompletionChord();
  pulseCompletion();
  void setSetting(celebrationKey(todayState.dateKey), true).catch(() => undefined);
}

export function toggleCheck(habit: Habit): void {
  if (!todayState.log) return;

  const wasComplete = isDayComplete();
  todayState.log.habits[habit.id] = getHabitValue(habit) !== true;
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

export function stepCounter(habit: Habit, delta: number): void {
  if (!todayState.log) return;

  const current = Number(getHabitValue(habit)) || 0;
  const next = Math.max(0, Math.round(current + delta));
  if (next === current) return;

  const wasComplete = isDayComplete();
  todayState.log.habits[habit.id] = next;
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

/** Avoid habits stay clean (`true`) by default; the long-press logs a relapse. */
export function toggleRelapse(habit: Habit): void {
  if (!todayState.log) return;

  const wasComplete = isDayComplete();
  const isClean = getHabitValue(habit) !== false;
  todayState.log.habits[habit.id] = !isClean;
  playClick();
  pulse(isClean ? [12, 40, 12] : 18);
  celebrateIfComplete(wasComplete);
  persistLog();
}

async function refreshHabits(): Promise<void> {
  todayState.allHabits = await listHabits();
}

export async function createHabit(draft: HabitDraft): Promise<void> {
  const habit: Habit = {
    id: crypto.randomUUID(),
    name: draft.name.trim(),
    type: draft.type,
    target: draft.type === 'counter' ? Math.max(1, Math.round(draft.target ?? 1)) : undefined,
    slot: draft.slot,
    active: true,
    order: nextOrder(todayState.allHabits, draft.slot)
  };

  await saveHabit(habit);
  await refreshHabits();
  playClick();
  pulse();
}

export async function updateHabit(habit: Habit, draft: HabitDraft): Promise<void> {
  const slotChanged = draft.slot !== habit.slot;
  const updated: Habit = {
    ...habit,
    name: draft.name.trim(),
    type: draft.type,
    target: draft.type === 'counter' ? Math.max(1, Math.round(draft.target ?? 1)) : undefined,
    slot: draft.slot,
    order: slotChanged
      ? nextOrder(
          todayState.allHabits.filter((entry) => entry.id !== habit.id),
          draft.slot
        )
      : habit.order
  };

  await saveHabit(updated);
  await refreshHabits();
  playClick();
  pulse();
}

export async function archiveHabit(habit: Habit, active: boolean): Promise<void> {
  await setHabitActive(habit.id, active);
  await refreshHabits();
  playClick();
  pulse();
}

/** Moves a habit up/down inside its own slot. */
export async function moveHabit(habit: Habit, direction: 'up' | 'down'): Promise<void> {
  const siblings = sortHabits(
    todayState.allHabits.filter((entry) => entry.active && entry.slot === habit.slot)
  );
  const index = siblings.findIndex((entry) => entry.id === habit.id);
  if (index < 0) return;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= siblings.length) return;

  const ordered = siblings.map((entry, position) => ({ ...entry, order: position }));
  const moved = ordered[index];
  if (!moved) return;

  ordered.splice(index, 1);
  ordered.splice(targetIndex, 0, moved);

  await saveHabits(ordered.map((entry, position) => ({ ...entry, order: position })));
  await refreshHabits();
  playClick();
  pulse();
}
