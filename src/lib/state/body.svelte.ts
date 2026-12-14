import { deleteCustomExercise as removeCustomExercise, listCustomExercises, saveCustomExercises } from '../db/customExercises';
import {
  ensureDailyRoutine,
  getDailyLog,
  listDailyLogs,
  saveDailyLog
} from '../db/dailyLogs';
import { syncDailyEntries } from '../db/entries';
import { getDailyFixedStretches, saveDailyFixedStretches } from '../db/fixedStretches';
import { listHabits } from '../db/habits';
import { getWeeklyPlan, saveWeeklyPlan } from '../db/plan';
import type {
  DailyFixedStretches,
  DailyLog,
  DailyLogBody,
  DayTemplate,
  ExerciseItem,
  ExerciseMode,
  Habit,
  RoutineBlock,
  Weekday,
  WeeklyPlan
} from '../db/types';
import type { Exercise, ExerciseCategory } from '../data/exercises';
import { todayKey, weekdayOfKey } from '../date';
import { playClick } from '../feedback/audio';
import { pulse } from '../feedback/haptics';
import { computeCompletion, rescoreCompletion } from '../completion';
import {
  cloneBlocks,
  cloneTemplateForDay,
  collectStretchBlocks,
  emptyFixedStretches,
  emptyWeeklyPlan,
  ensuredChecked,
  itemMode,
  routineSources,
  sectionHasChecked,
  templateBlocks,
  totalSets
} from '../routine';
import { setExerciseHidden } from './catalog.svelte';
import { priorityState } from './priorities.svelte';
import { clampDateKey, selectedDate, setSelectedDate } from './selectedDate.svelte';
import { blockSetCounts, stepBlockSets, stepItemSets } from '../set-progress';

export type FixedStretchKey = 'wakeUp' | 'bedtime';

/** Workout, the weekly post-workout stretches, and the two daily fixed routines. */
export type RoutineSectionKey = 'workout' | 'wakeUp' | 'postWorkout' | 'bedtime';

/**
 * A session runs exactly one scope: workout exercises only, or stretch
 * sessions only. The two are never mixed in one selector or timer.
 */
export type SessionScope = 'workout' | 'stretches';

/** Sections owned by each session scope, in day order. */
const SCOPE_SECTIONS: Record<SessionScope, readonly RoutineSectionKey[]> = {
  workout: ['workout'],
  stretches: ['wakeUp', 'postWorkout', 'bedtime']
};

/** Section order used by the day view and the session picker. */
export const ROUTINE_SECTION_ORDER: readonly RoutineSectionKey[] = [
  'workout',
  'wakeUp',
  'postWorkout',
  'bedtime'
];

export interface BodyState {
  dateKey: string;
  log: DailyLog | null;
  /** Every stored log, ascending by date (stats and last weight). */
  logs: DailyLog[];
  /** Habit definitions (including archived) so scoring knows counter targets. */
  habits: Habit[];
  plan: WeeklyPlan;
  /** Fixed daily Wake-up / Bedtime routines stored in settings. */
  fixedStretches: DailyFixedStretches;
  customExercises: Exercise[];
  loading: boolean;
  error: string | null;
}

export const bodyState = $state<BodyState>({
  dateKey: todayKey(),
  log: null,
  logs: [],
  habits: [],
  plan: emptyWeeklyPlan(),
  fixedStretches: emptyFixedStretches(),
  customExercises: [],
  loading: true,
  error: null
});

export interface CustomExerciseDraft {
  name: string;
  category: ExerciseCategory;
  equipment: string;
  primaryMuscles: string[];
  mode: ExerciseMode;
  weightKg: number | null;
}

/** One selectable exercise inside the full-screen session timer. */
export interface SessionItem {
  itemId: string;
  blockId: string;
  kind: 'single' | 'superset';
  /** Ordered item ids of the owning block (superset rotation). */
  blockItemIds: string[];
  /** Rest that starts after the whole superset round, or the item's own rest. */
  blockRestSec: number;
  scope: SessionScope;
  section: RoutineSectionKey;
  groupLabel: string;
  name: string;
  mode: ExerciseMode;
  targetSets: number;
  completedSets: number;
  reps: number | null;
  durationSec: number | null;
  restSec: number;
  weightKg: number | null;
}

const SECTION_LABELS: Record<RoutineSectionKey, string> = {
  workout: 'Workout',
  wakeUp: 'Wake-up (daily)',
  postWorkout: 'Post-workout',
  bedtime: 'Bedtime (daily)'
};

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isFixedKey(section: RoutineSectionKey): section is FixedStretchKey {
  return section === 'wakeUp' || section === 'bedtime';
}

function sectionBlocksOf(log: DailyLog, section: RoutineSectionKey): RoutineBlock[] {
  if (isFixedKey(section)) return log.body.fixedStretches?.[section] ?? [];
  const routine = log.body.routine;
  if (!routine) return [];
  return section === 'workout' ? routine.workout : routine.stretches;
}

function setSectionBlocks(
  log: DailyLog,
  section: RoutineSectionKey,
  blocks: RoutineBlock[]
): void {
  if (isFixedKey(section)) {
    log.body.fixedStretches ??= { wakeUp: [], bedtime: [] };
    log.body.fixedStretches[section] = blocks;
    return;
  }
  const routine = log.body.routine;
  if (!routine) return;
  if (section === 'workout') routine.workout = blocks;
  else routine.stretches = blocks;
}

/** Keeps stored set progress inside the current planned totals. */
function reconcileSetProgress(log: DailyLog): void {
  const progress = log.body.setProgress;
  if (!progress) return;
  progress.workout = Math.min(progress.workout, totalSets(log.body.routine?.workout ?? []));
  progress.stretches = Math.min(
    progress.stretches,
    totalSets(collectStretchBlocks(log.body.routine, log.body.fixedStretches))
  );
}

/**
 * Loads one day's log (cloning the weekday plan once when the day is empty),
 * the plan, and custom exercises. Defaults to the date shared with Today.
 */
export async function loadBody(dateKey: string = selectedDate.dateKey): Promise<void> {
  const target = setSelectedDate(clampDateKey(dateKey));
  bodyState.loading = bodyState.log === null || bodyState.log.date !== target;
  bodyState.error = null;

  try {
    const [habits, plan, customExercises, fixedStretches] = await Promise.all([
      listHabits(),
      getWeeklyPlan(),
      listCustomExercises(),
      getDailyFixedStretches()
    ]);
    const activeHabits = habits.filter((habit) => habit.active);
    await ensureDailyRoutine(target, plan, activeHabits, fixedStretches);

    const logs = (await listDailyLogs()).sort((a, b) => a.date.localeCompare(b.date));

    bodyState.dateKey = target;
    bodyState.habits = habits;
    bodyState.plan = plan;
    bodyState.fixedStretches = fixedStretches;
    bodyState.customExercises = customExercises;
    bodyState.logs = logs;
    bodyState.log = logs.find((log) => log.date === target) ?? null;
  } catch (cause) {
    bodyState.error = errorMessage(cause);
  } finally {
    bodyState.loading = false;
  }
}

function persistLog(): void {
  const log = bodyState.log;
  if (!log) return;
  log.completion =
    log.date === todayKey()
      ? computeCompletion(bodyState.habits, log, {
          workout2x: priorityState.workout2x,
          stretches2x: priorityState.stretches2x
        })
      : rescoreCompletion(bodyState.habits, log, {
          workout2x: priorityState.workout2x,
          stretches2x: priorityState.stretches2x
        });
  reconcileSetProgress(log);
  syncDailyEntries(log, bodyState.habits);

  const index = bodyState.logs.findIndex((entry) => entry.date === log.date);
  if (index >= 0) bodyState.logs[index] = log;
  else bodyState.logs = [...bodyState.logs, log].sort((a, b) => a.date.localeCompare(b.date));

  void saveDailyLog($state.snapshot(log)).catch((cause: unknown) => {
    bodyState.error = errorMessage(cause);
  });
}

function persistPlan(): void {
  void saveWeeklyPlan($state.snapshot(bodyState.plan)).catch((cause: unknown) => {
    bodyState.error = errorMessage(cause);
  });
}

function persistFixed(): void {
  void saveDailyFixedStretches($state.snapshot(bodyState.fixedStretches)).catch(
    (cause: unknown) => {
      bodyState.error = errorMessage(cause);
    }
  );
}

/** Writes one or more biometric fields on today's log. */
export function setBodyFields(patch: Partial<DailyLogBody>): void {
  if (!bodyState.log) return;
  bodyState.log.body = { ...bodyState.log.body, ...patch };
  playClick();
  pulse();
  persistLog();
}

/**
 * Applies a block list to today's snapshot only. Future templates and past days
 * are never touched (fixed routines are edited through `updateFixedTemplate`).
 */
export function updateDayBlocks(section: RoutineSectionKey, blocks: RoutineBlock[]): void {
  const log = bodyState.log;
  if (!log) return;
  if (!isFixedKey(section) && !log.body.routine) return;

  const next = blocks.map((block) => {
    ensuredChecked(block);
    return block;
  });
  setSectionBlocks(log, section, next);

  playClick();
  pulse();
  persistLog();
}

/** Edits the Wake-up / Bedtime template that applies to all future days. */
export function updateFixedTemplate(kind: FixedStretchKey, blocks: RoutineBlock[]): void {
  bodyState.fixedStretches[kind] = templateBlocks(blocks);
  persistFixed();
}

/** One `+1` / `-1` set on a block card; wraps to 0/N after a full block. */
export function stepDayBlock(
  section: RoutineSectionKey,
  blockId: string,
  delta: 1 | -1
): void {
  const log = bodyState.log;
  if (!log) return;

  const source = routineSources(log).find((entry) => entry.group === section);
  const block = source?.blocks.find((entry) => entry.blockId === blockId);
  if (!source || !block) return;

  const result = stepBlockSets(log, source, block, delta, null);
  if (!result.changed) return;

  playClick();
  pulse();
  persistLog();
}

/** Completed / planned sets for a block, used by the step button label. */
export function blockSetCountsFor(block: RoutineBlock): { done: number; total: number } {
  const log = bodyState.log;
  if (!log) return { done: 0, total: 0 };
  return blockSetCounts(log, block);
}

/** Template editing from the Week drawer; affects future uninitialized days only. */
export function updatePlanBlocks(
  weekday: Weekday,
  section: RoutineSectionKey,
  blocks: RoutineBlock[]
): void {
  // The Week drawer edits the weekday template only (never the daily fixed routines).
  if (isFixedKey(section)) return;

  const template = bodyState.plan[weekday];
  if (section === 'workout') template.workout = blocks;
  else template.stretches = blocks;
  playClick();
  pulse();
  persistPlan();

  // Keep today in sync when the edited weekday is today and that section has
  // nothing checked off yet, so template edits are visible immediately.
  const routine = bodyState.log?.body.routine;
  const todayBlocks = routine ? sectionBlocksOf(bodyState.log!, section) : [];
  if (
    routine &&
    bodyState.log?.date === todayKey() &&
    weekday === weekdayOfKey(todayKey()) &&
    !sectionHasChecked(todayBlocks)
  ) {
    if (section === 'workout') routine.workout = cloneBlocks(blocks);
    else routine.stretches = cloneBlocks(blocks);
    persistLog();
  }
}

/** Replaces today's routine with a fresh copy of today's weekday template. */
export function syncTodayFromTemplate(): void {
  const log = bodyState.log;
  if (!log) return;
  log.body = {
    ...log.body,
    routine: cloneTemplateForDay(bodyState.plan[weekdayOfKey(log.date)]),
    setProgress: { workout: 0, stretches: 0 }
  };
  playClick();
  pulse();
  persistLog();
}

/* ----------------------------- session timer ----------------------------- */

/**
 * Every scheduled exercise of one session scope, in day order. Workout
 * sessions never include stretch groups and stretch sessions never include
 * workout blocks.
 */
export function sessionItems(scope: SessionScope): SessionItem[] {
  const log = bodyState.log;
  if (!log) return [];
  const entries = log.setEntries ?? {};
  const items: SessionItem[] = [];

  for (const section of SCOPE_SECTIONS[scope]) {
    for (const block of sectionBlocksOf(log, section)) {
      // A superset rests once, after every exercise in the round has run.
      const blockRestSec =
        block.kind === 'superset'
          ? block.items.reduce((max, entry) => Math.max(max, entry.restSec ?? 0), 0)
          : 0;
      for (const item of block.items) {
        const targetSets = Math.max(1, Math.round(item.sets || 1));
        const stored = entries[item.itemId]?.completedSets;
        const completedSets =
          block.checked?.[item.itemId] === true
            ? targetSets
            : Math.min(targetSets, Math.max(0, stored ?? 0));
        const mode = itemMode(item);
        const restSec = Math.max(0, Math.round(item.restSec ?? 0));
        items.push({
          itemId: item.itemId,
          blockId: block.blockId,
          kind: block.kind,
          blockItemIds: block.items.map((entry) => entry.itemId),
          blockRestSec: block.kind === 'superset' ? Math.max(blockRestSec, restSec) : restSec,
          scope,
          section,
          groupLabel: SECTION_LABELS[section],
          name: item.name,
          mode,
          targetSets,
          completedSets,
          reps: mode === 'reps' ? Math.max(1, Math.round(item.reps ?? 0)) : null,
          durationSec: mode === 'time' ? Math.max(1, Math.round(item.durationSec ?? 0)) : null,
          restSec,
          weightKg: typeof item.weightKg === 'number' ? item.weightKg : null
        });
      }
    }
  }

  return items;
}

/** First scheduled exercise of a scope that still has sets left. */
export function nextSessionItem(scope: SessionScope): SessionItem | null {
  return sessionItems(scope).find((item) => item.completedSets < item.targetSets) ?? null;
}

/** Logs exactly one completed set for an exercise; returns false when done. */
export function completeSessionSet(
  itemId: string,
  actualDurationSec: number | null = null
): boolean {
  const log = bodyState.log;
  if (!log) return false;

  const result = stepItemSets(log, itemId, 1, actualDurationSec);
  if (!result.changed) return false;

  playClick();
  pulse();
  persistLog();
  return true;
}

/** Undo one set (session `Undo Set (-1)`), removing its granular log entry. */
export function undoSessionSet(itemId: string): boolean {
  const log = bodyState.log;
  if (!log) return false;

  const result = stepItemSets(log, itemId, -1, null);
  if (!result.changed) return false;

  playClick();
  pulse();
  persistLog();
  return true;
}

/** Average measured seconds per set for an exercise across stored days. */
export function historicalSetSeconds(item: ExerciseItem): number | null {
  const name = item.name.trim().toLowerCase();
  let total = 0;
  let count = 0;

  for (const log of bodyState.logs) {
    for (const source of routineSources(log)) {
      for (const block of source.blocks) {
        const logs = block.setLogs;
        if (!logs || logs.length === 0) continue;
        for (const dayItem of block.items) {
          const matches =
            item.exerciseId && dayItem.exerciseId
              ? item.exerciseId === dayItem.exerciseId
              : dayItem.name.trim().toLowerCase() === name;
          if (!matches) continue;
          for (const entry of logs) {
            if (entry.itemId !== dayItem.itemId) continue;
            if (entry.actualDurationSec === null) continue;
            total += entry.actualDurationSec;
            count += 1;
          }
        }
      }
    }
  }

  return count > 0 ? total / count : null;
}

/* --------------------------- exercise catalog --------------------------- */

export async function createCustomExercise(draft: CustomExerciseDraft): Promise<Exercise> {
  const name = draft.name.trim();
  if (!name) throw new Error('Give the exercise a name first.');

  const exercise: Exercise = {
    exerciseId: `custom-${crypto.randomUUID()}`,
    name,
    category: draft.category,
    equipment: draft.equipment.trim() || 'None',
    primaryMuscles: draft.primaryMuscles.map((muscle) => muscle.trim()).filter(Boolean),
    isCustom: true,
    hidden: false,
    mode: draft.mode,
    weightKg: draft.weightKg
  };

  const next = [...bodyState.customExercises, exercise].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  bodyState.customExercises = next;
  await saveCustomExercises($state.snapshot(next));
  playClick();
  pulse();
  return exercise;
}

/** Hides/unhides a catalog exercise; past logs and blocks stay untouched. */
export async function setCatalogExerciseHidden(
  exercise: Exercise,
  hidden: boolean
): Promise<void> {
  await setExerciseHidden(exercise.exerciseId, hidden, exercise.isCustom === true);
  if (exercise.isCustom) {
    bodyState.customExercises = bodyState.customExercises.map((entry) =>
      entry.exerciseId === exercise.exerciseId ? { ...entry, hidden } : entry
    );
  }
  playClick();
  pulse();
}

/** Permanently deletes a custom exercise (built-in entries can only be hidden). */
export async function deleteCustomExerciseEntry(exercise: Exercise): Promise<void> {
  if (!exercise.isCustom) return;
  await removeCustomExercise(exercise.exerciseId);
  bodyState.customExercises = bodyState.customExercises.filter(
    (entry) => entry.exerciseId !== exercise.exerciseId
  );
  await setExerciseHidden(exercise.exerciseId, false, false);
  playClick();
  pulse();
}

/** Saves a note on any date, creating a minimal log if the day had no data. */
export async function saveDayNote(dateKey: string, note: string): Promise<void> {
  const existing = (await getDailyLog(dateKey)) ?? {
    date: dateKey,
    habits: {},
    body: {}
  };
  const trimmed = note.trim();
  const next: DailyLog = {
    ...existing,
    body: { ...existing.body, note: trimmed ? trimmed : undefined }
  };
  await saveDailyLog($state.snapshot(next));

  const index = bodyState.logs.findIndex((log) => log.date === dateKey);
  if (index >= 0) bodyState.logs[index] = next;
  else bodyState.logs = [...bodyState.logs, next].sort((a, b) => a.date.localeCompare(b.date));

  if (bodyState.log?.date === dateKey) bodyState.log = next;
  playClick();
  pulse();
}

export function logForDate(dateKey: string): DailyLog | undefined {
  return bodyState.logs.find((log) => log.date === dateKey);
}

/** Most recent weight entry strictly before `dateKey`, for the reference line. */
export function lastWeightBefore(dateKey: string): { weight: number; date: string } | null {
  let latest: { weight: number; date: string } | null = null;
  for (const log of bodyState.logs) {
    if (log.date >= dateKey) continue;
    if (typeof log.body.weight !== 'number') continue;
    if (!latest || log.date > latest.date) latest = { weight: log.body.weight, date: log.date };
  }
  return latest;
}
