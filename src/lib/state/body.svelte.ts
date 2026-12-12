import { deleteCustomExercise as removeCustomExercise, listCustomExercises, saveCustomExercises } from '../db/customExercises';
import {
  ensureDailyRoutine,
  getDailyLog,
  listDailyLogs,
  saveDailyLog
} from '../db/dailyLogs';
import { buildSetEntry, syncDailyEntries } from '../db/entries';
import { getDailyFixedStretches, saveDailyFixedStretches } from '../db/fixedStretches';
import { listHabits } from '../db/habits';
import { getWeeklyPlan, saveWeeklyPlan } from '../db/plan';
import type {
  DailyFixedStretches,
  DailyLog,
  DailyLogBody,
  DayTemplate,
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
import { computeCompletion, stretchSetCounts, workoutSetCounts } from '../completion';
import {
  cloneBlocks,
  cloneTemplateForDay,
  collectStretchBlocks,
  emptyFixedStretches,
  emptyWeeklyPlan,
  ensuredChecked,
  isBlockComplete,
  itemMode,
  sectionHasChecked,
  templateBlocks,
  totalSets
} from '../routine';
import { setExerciseHidden } from './catalog.svelte';
import { priorityState } from './priorities.svelte';

export type FixedStretchKey = 'wakeUp' | 'bedtime';

/** Workout, the weekly post-workout stretches, and the two daily fixed routines. */
export type RoutineSectionKey = 'workout' | 'wakeUp' | 'postWorkout' | 'bedtime';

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

/** Loads today's log (cloning the weekday plan once), plan, and custom exercises. */
export async function loadBody(): Promise<void> {
  const dateKey = todayKey();
  bodyState.loading = bodyState.log === null;
  bodyState.error = null;

  try {
    const [habits, plan, customExercises, fixedStretches] = await Promise.all([
      listHabits(),
      getWeeklyPlan(),
      listCustomExercises(),
      getDailyFixedStretches()
    ]);
    const activeHabits = habits.filter((habit) => habit.active);
    await ensureDailyRoutine(dateKey, plan, activeHabits, fixedStretches);

    const logs = (await listDailyLogs()).sort((a, b) => a.date.localeCompare(b.date));

    bodyState.dateKey = dateKey;
    bodyState.habits = habits;
    bodyState.plan = plan;
    bodyState.fixedStretches = fixedStretches;
    bodyState.customExercises = customExercises;
    bodyState.logs = logs;
    bodyState.log = bodyState.logs.find((log) => log.date === dateKey) ?? null;
  } catch (cause) {
    bodyState.error = errorMessage(cause);
  } finally {
    bodyState.loading = false;
  }
}

function persistLog(): void {
  const log = bodyState.log;
  if (!log) return;
  log.completion = computeCompletion(bodyState.habits, log, {
    workout2x: priorityState.workout2x,
    stretches2x: priorityState.stretches2x
  });
  reconcileSetProgress(log);
  syncDailyEntries(log, bodyState.habits);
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

/** Checks or unchecks every item in a block; supersets toggle as a unit. */
export function toggleDayBlock(section: RoutineSectionKey, blockId: string): void {
  const log = bodyState.log;
  if (!log) return;

  const block = sectionBlocksOf(log, section).find((entry) => entry.blockId === blockId);
  if (!block) return;

  const beforeWorkout = workoutSetCounts(log);
  const beforeStretches = stretchSetCounts(log);
  const sets = block.items.reduce((sum, item) => sum + Math.max(1, item.sets || 1), 0);
  const wasComplete = isBlockComplete(block);

  const checked = ensuredChecked(block);
  for (const item of block.items) checked[item.itemId] = !wasComplete;

  // Granular per-item progress follows the block toggle.
  log.setEntries ??= {};
  for (const item of block.items) {
    const existing = log.setEntries[item.itemId];
    if (!existing) continue;
    log.setEntries[item.itemId] = {
      ...existing,
      completedSets: wasComplete ? 0 : existing.targetSets
    };
  }

  const key = section === 'workout' ? 'workout' : 'stretches';
  const total = key === 'workout' ? beforeWorkout.total : beforeStretches.total;
  const base = {
    workout: log.body.setProgress?.workout ?? beforeWorkout.done,
    stretches: log.body.setProgress?.stretches ?? beforeStretches.done
  };
  base[key] = Math.min(total, Math.max(0, base[key] + (wasComplete ? -sets : sets)));
  log.body.setProgress = base;

  playClick();
  pulse();
  persistLog();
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

/** Every scheduled exercise for today, in day order. */
export function sessionItems(): SessionItem[] {
  const log = bodyState.log;
  if (!log) return [];
  const entries = log.setEntries ?? {};
  const items: SessionItem[] = [];

  for (const section of ROUTINE_SECTION_ORDER) {
    for (const block of sectionBlocksOf(log, section)) {
      for (const item of block.items) {
        const targetSets = Math.max(1, Math.round(item.sets || 1));
        const stored = entries[item.itemId]?.completedSets;
        const completedSets =
          block.checked?.[item.itemId] === true
            ? targetSets
            : Math.min(targetSets, Math.max(0, stored ?? 0));
        const mode = itemMode(item);
        items.push({
          itemId: item.itemId,
          blockId: block.blockId,
          section,
          groupLabel: SECTION_LABELS[section],
          name: item.name,
          mode,
          targetSets,
          completedSets,
          reps: mode === 'reps' ? Math.max(1, Math.round(item.reps ?? 0)) : null,
          durationSec: mode === 'time' ? Math.max(1, Math.round(item.durationSec ?? 0)) : null,
          restSec: Math.max(0, Math.round(item.restSec ?? 0)),
          weightKg: typeof item.weightKg === 'number' ? item.weightKg : null
        });
      }
    }
  }

  return items;
}

/** First scheduled exercise that still has sets left (session default). */
export function nextSessionItem(): SessionItem | null {
  return sessionItems().find((item) => item.completedSets < item.targetSets) ?? null;
}

/** Logs exactly one completed set for an exercise; returns false when done. */
export function completeSessionSet(itemId: string): boolean {
  const log = bodyState.log;
  if (!log) return false;

  for (const section of ROUTINE_SECTION_ORDER) {
    const blocks = sectionBlocksOf(log, section);
    const block = blocks.find((entry) =>
      entry.items.some((item) => item.itemId === itemId)
    );
    if (!block) continue;
    const item = block.items.find((entry) => entry.itemId === itemId);
    if (!item) return false;

    const checked = ensuredChecked(block);
    const targetSets = Math.max(1, Math.round(item.sets || 1));
    const existing = log.setEntries?.[itemId];
    const current = checked[item.itemId]
      ? targetSets
      : Math.min(targetSets, Math.max(0, existing?.completedSets ?? 0));
    if (current >= targetSets) return false;

    const next = current + 1;
    checked[item.itemId] = next >= targetSets;

    log.setEntries ??= {};
    log.setEntries[itemId] = buildSetEntry(
      log,
      { section: section === 'workout' ? 'workout' : 'stretches', group: section },
      block,
      item,
      next,
      existing
    );

    const key = section === 'workout' ? 'workout' : 'stretches';
    const counts = key === 'workout' ? workoutSetCounts(log) : stretchSetCounts(log);
    const base = {
      workout: log.body.setProgress?.workout ?? counts.done,
      stretches: log.body.setProgress?.stretches ?? counts.done
    };
    base[key] = Math.min(counts.total, base[key] + 1);
    log.body.setProgress = base;

    playClick();
    pulse();
    persistLog();
    return true;
  }

  return false;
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
