import { ensureDailyRoutine, getDailyLog, listDailyLogs, saveDailyLog } from '../db/dailyLogs';
import { syncDailyEntries } from '../db/entries';
import { getDailyFixedStretches } from '../db/fixedStretches';
import { listHabits, saveHabit, saveHabits, setHabitActive, sortHabits } from '../db/habits';
import { getWeeklyPlan } from '../db/plan';
import { getSetting, setSetting } from '../db/settings';
import type {
  CompletionSnapshot,
  DailyLog,
  DailyLogBody,
  Habit,
  HabitSlot,
  HabitType
} from '../db/types';
import { addDaysToKey, todayKey } from '../date';
import { playClick, playCompletionChord } from '../feedback/audio';
import { pulse, pulseCompletion } from '../feedback/haptics';
import { isHabitValueComplete } from '../habit-score';
import { nextOrder } from '../habit-slots';
import {
  computeCompletion,
  rescoreCompletion,
  stretchSetCounts,
  workoutSetCounts,
  type PriorityConfig
} from '../completion';
import { loadPriorities, priorityState } from './priorities.svelte';

/** How many days back Today can edit (today included). */
export const MAX_PAST_DAYS = 7;

export interface HabitDraft {
  name: string;
  type: HabitType;
  target?: number;
  slot: HabitSlot;
  priority: 1 | 2;
}

export interface TodayState {
  /** Today's local date key; rollover-aware. */
  dateKey: string;
  /** Date currently shown and edited (today or up to 7 days back). */
  viewDate: string;
  allHabits: Habit[];
  /** The viewed day's log (`null` when a past day was never logged). */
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
  viewDate: todayKey(),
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
  return {
    date: log.date,
    habits: { ...log.habits },
    body: { ...log.body },
    completion: log.completion,
    habitEntries: log.habitEntries,
    setEntries: log.setEntries,
    updatedAt: log.updatedAt
  };
}

function celebrationKey(dateKey: string): string {
  return `celebration:${dateKey}`;
}

function priorityConfig(): PriorityConfig {
  return {
    workout2x: priorityState.workout2x,
    stretches2x: priorityState.stretches2x
  };
}

/** Value for a habit on the viewed day, applying per-type defaults. */
export function getHabitValue(habit: Habit): boolean | number {
  const value = todayState.log?.habits[habit.id];
  if (value !== undefined) return value;

  if (habit.type === 'avoid') return true;
  if (habit.type === 'counter') return 0;
  return false;
}

export function isHabitComplete(habit: Habit): boolean {
  return isHabitValueComplete(habit, getHabitValue(habit));
}

/**
 * Scores a set of habits. Defaults to every active habit when no list is given.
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

/** Weighted completion snapshot for the viewed day. */
export function viewedCompletion(): CompletionSnapshot | null {
  const log = todayState.log;
  if (!log) return null;
  if (log.date === todayState.dateKey) {
    return computeCompletion(todayState.allHabits, log, priorityConfig());
  }
  return log.completion ?? computeCompletion(todayState.allHabits, log, priorityConfig());
}

function isViewDayComplete(): boolean {
  const snapshot = viewedCompletion();
  return snapshot !== null && snapshot.pct === 100 && snapshot.totalWeight > 0;
}

function habitDoneOnDay(habit: Habit, log: DailyLog | undefined): boolean {
  return isHabitValueComplete(habit, log?.habits[habit.id]);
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
    const [allHabits, plan, fixed] = await Promise.all([
      listHabits(),
      getWeeklyPlan(),
      getDailyFixedStretches()
    ]);
    await loadPriorities();
    const activeHabits = allHabits.filter((habit) => habit.active);
    const log = await ensureDailyRoutine(dateKey, plan, activeHabits, fixed);
    const celebrated = (await getSetting<boolean>(celebrationKey(dateKey))) ?? false;
    const logs = await listDailyLogs();

    const completion = computeCompletion(allHabits, log, priorityConfig());
    const stored = log.completion;
    const changed =
      !stored ||
      stored.pct !== completion.pct ||
      stored.totalWeight !== completion.totalWeight ||
      JSON.stringify(stored.weights) !== JSON.stringify(completion.weights);
    log.completion = completion;
    if (changed) {
      syncDailyEntries(log, allHabits);
      await saveDailyLog(snapshotLog(log));
    }

    todayState.dateKey = dateKey;
    todayState.viewDate = dateKey;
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

/** Switches the visible/editable day (clamped to today − 7 … today). */
export async function selectViewDate(dateKey: string): Promise<void> {
  const today = todayState.dateKey;
  const earliest = addDaysToKey(today, -MAX_PAST_DAYS);
  const clamped = dateKey > today ? today : dateKey < earliest ? earliest : dateKey;

  todayState.error = null;
  try {
    const log = await getDailyLog(clamped);
    todayState.viewDate = clamped;
    todayState.log = log ?? null;
  } catch (cause) {
    todayState.error = errorMessage(cause);
  }
}

export async function shiftViewDate(delta: number): Promise<void> {
  await selectViewDate(addDaysToKey(todayState.viewDate, delta));
}

/** Builds an in-memory log for a past day the first time it is edited. */
function ensureViewLog(): DailyLog | null {
  if (todayState.log) return todayState.log;
  if (todayState.viewDate > todayState.dateKey) return null;

  const habits: Record<string, boolean | number> = {};
  for (const habit of todayState.allHabits) {
    if (!habit.active) continue;
    habits[habit.id] = habit.type === 'avoid' ? true : habit.type === 'counter' ? 0 : false;
  }

  const log: DailyLog = { date: todayState.viewDate, habits, body: {} };
  todayState.log = log;
  return log;
}

function persistLog(): void {
  const log = todayState.log;
  if (!log) return;

  log.completion =
    log.date === todayState.dateKey
      ? computeCompletion(todayState.allHabits, log, priorityConfig())
      : rescoreCompletion(todayState.allHabits, log, priorityConfig());
  syncDailyEntries(log, todayState.allHabits);

  const index = todayState.logs.findIndex((entry) => entry.date === log.date);
  if (index >= 0) todayState.logs[index] = log;
  else todayState.logs = [...todayState.logs, log].sort((a, b) => a.date.localeCompare(b.date));

  todayState.streak = computeStreak(todayState.allHabits, todayState.logs, todayState.dateKey);
  void saveDailyLog(snapshotLog(log)).catch((cause: unknown) => {
    todayState.error = errorMessage(cause);
  });
}

/** Re-scores today after a habit/priority change; past days stay frozen. */
export function refreshTodayCompletion(): void {
  const todayLog =
    todayState.logs.find((entry) => entry.date === todayState.dateKey) ??
    (todayState.log?.date === todayState.dateKey ? todayState.log : undefined);
  if (!todayLog) return;

  todayLog.completion = computeCompletion(todayState.allHabits, todayLog, priorityConfig());
  syncDailyEntries(todayLog, todayState.allHabits);
  if (todayState.viewDate === todayState.dateKey) todayState.log = todayLog;
  todayState.streak = computeStreak(todayState.allHabits, todayState.logs, todayState.dateKey);
  void saveDailyLog(snapshotLog(todayLog)).catch((cause: unknown) => {
    todayState.error = errorMessage(cause);
  });
}

function celebrateIfComplete(wasComplete: boolean): void {
  if (wasComplete || todayState.celebrated) return;
  if (todayState.viewDate !== todayState.dateKey) return;
  if (!isViewDayComplete()) return;

  todayState.celebrated = true;
  playCompletionChord();
  pulseCompletion();
  void setSetting(celebrationKey(todayState.dateKey), true).catch(() => undefined);
}

/** Writes biometric fields on the viewed day (the quick check-in uses today). */
export function setViewedBodyFields(patch: Partial<DailyLogBody>): void {
  const log = ensureViewLog();
  if (!log) return;

  const wasComplete = isViewDayComplete();
  log.body = { ...log.body, ...patch };
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

export function toggleCheck(habit: Habit): void {
  const log = ensureViewLog();
  if (!log) return;

  const wasComplete = isViewDayComplete();
  log.habits[habit.id] = getHabitValue(habit) !== true;
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

export function stepCounter(habit: Habit, delta: number): void {
  const log = ensureViewLog();
  if (!log) return;

  const current = Number(getHabitValue(habit)) || 0;
  const next = Math.max(0, Math.round(current + delta));
  if (next === current) return;

  const wasComplete = isViewDayComplete();
  log.habits[habit.id] = next;
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

/** Avoid habits stay clean (`true`) by default; the long-press logs a relapse. */
export function toggleRelapse(habit: Habit): void {
  const log = ensureViewLog();
  if (!log) return;

  const wasComplete = isViewDayComplete();
  const isClean = getHabitValue(habit) !== false;
  log.habits[habit.id] = !isClean;
  playClick();
  pulse(isClean ? [12, 40, 12] : 18);
  celebrateIfComplete(wasComplete);
  persistLog();
}

/** Increments/decrements completed sets on the viewed day's routine cards. */
export function stepRoutineSets(kind: 'workout' | 'stretches', delta: number): void {
  const log = ensureViewLog();
  if (!log) return;

  const workout = workoutSetCounts(log);
  const stretches = stretchSetCounts(log);
  const counts = kind === 'workout' ? workout : stretches;
  if (counts.total === 0) return;

  const base = {
    workout: log.body.setProgress?.workout ?? workout.done,
    stretches: log.body.setProgress?.stretches ?? stretches.done
  };
  const next = Math.min(counts.total, Math.max(0, base[kind] + delta));
  if (next === base[kind]) return;

  const wasComplete = isViewDayComplete();
  base[kind] = next;
  log.body = { ...log.body, setProgress: base };
  playClick();
  pulse();
  celebrateIfComplete(wasComplete);
  persistLog();
}

async function refreshHabits(): Promise<void> {
  todayState.allHabits = await listHabits();
  refreshTodayCompletion();
}

export async function createHabit(draft: HabitDraft): Promise<void> {
  const habit: Habit = {
    id: crypto.randomUUID(),
    name: draft.name.trim(),
    type: draft.type,
    target: draft.type === 'counter' ? Math.max(1, Math.round(draft.target ?? 1)) : undefined,
    slot: draft.slot,
    active: true,
    order: nextOrder(todayState.allHabits, draft.slot),
    priority: draft.priority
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
    priority: draft.priority,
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

/** Most recent weight strictly before `dateKey`, from the loaded logs. */
export function lastWeightFromLogs(
  logs: DailyLog[],
  dateKey: string
): { weight: number; date: string } | null {
  let latest: { weight: number; date: string } | null = null;
  for (const log of logs) {
    if (log.date >= dateKey) continue;
    if (typeof log.body.weight !== 'number') continue;
    if (!latest || log.date > latest.date) latest = { weight: log.body.weight, date: log.date };
  }
  return latest;
}
