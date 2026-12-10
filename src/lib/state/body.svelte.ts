import { listCustomExercises, saveCustomExercises } from '../db/customExercises';
import {
  ensureDailyRoutine,
  getDailyLog,
  listDailyLogs,
  saveDailyLog
} from '../db/dailyLogs';
import { listHabits } from '../db/habits';
import { getWeeklyPlan, saveWeeklyPlan } from '../db/plan';
import type {
  DailyLog,
  DailyLogBody,
  DayTemplate,
  Habit,
  RoutineBlock,
  StretchGroup,
  Weekday,
  WeeklyPlan
} from '../db/types';
import type { Exercise, ExerciseCategory } from '../data/exercises';
import { todayKey, weekdayOfKey } from '../date';
import { playClick } from '../feedback/audio';
import { pulse } from '../feedback/haptics';
import {
  cloneBlocks,
  cloneTemplateForDay,
  emptyWeeklyPlan,
  ensuredChecked,
  sectionHasChecked
} from '../routine';

/** `workout` plus the three stretch sub-groups. */
export type RoutineSectionKey = 'workout' | StretchGroup;

export interface BodyState {
  dateKey: string;
  log: DailyLog | null;
  /** Every stored log, ascending by date (heatmap, trend, last weight). */
  logs: DailyLog[];
  /** Habit definitions (including archived) so scoring knows counter targets. */
  habits: Habit[];
  plan: WeeklyPlan;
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
  customExercises: [],
  loading: true,
  error: null
});

export interface CustomExerciseDraft {
  name: string;
  category: ExerciseCategory;
  equipment: string;
  primaryMuscles: string[];
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function blocksFor(routine: DayTemplate, section: RoutineSectionKey): RoutineBlock[] {
  return section === 'workout' ? routine.workout : routine.stretches[section];
}

function setBlocks(routine: DayTemplate, section: RoutineSectionKey, blocks: RoutineBlock[]): void {
  if (section === 'workout') routine.workout = blocks;
  else routine.stretches[section] = blocks;
}

/** Loads today's log (cloning the weekday plan once), plan, and custom exercises. */
export async function loadBody(): Promise<void> {
  const dateKey = todayKey();
  bodyState.loading = bodyState.log === null;
  bodyState.error = null;

  try {
    const [habits, plan, customExercises] = await Promise.all([
      listHabits(),
      getWeeklyPlan(),
      listCustomExercises()
    ]);
    const activeHabits = habits.filter((habit) => habit.active);
    await ensureDailyRoutine(dateKey, plan, activeHabits);

    const logs = (await listDailyLogs()).sort((a, b) => a.date.localeCompare(b.date));

    bodyState.dateKey = dateKey;
    bodyState.habits = habits;
    bodyState.plan = plan;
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
  void saveDailyLog($state.snapshot(log)).catch((cause: unknown) => {
    bodyState.error = errorMessage(cause);
  });
}

function persistPlan(): void {
  void saveWeeklyPlan($state.snapshot(bodyState.plan)).catch((cause: unknown) => {
    bodyState.error = errorMessage(cause);
  });
}

/** Writes one or more biometric fields on today's log. */
export function setBodyFields(patch: Partial<DailyLogBody>): void {
  if (!bodyState.log) return;
  bodyState.log.body = { ...bodyState.log.body, ...patch };
  playClick();
  pulse();
  persistLog();
}

/** Applies a block list from the editor to today's routine (today only). */
export function updateDayBlocks(section: RoutineSectionKey, blocks: RoutineBlock[]): void {
  const routine = bodyState.log?.body.routine;
  if (!routine) return;
  const next = blocks.map((block) => {
    ensuredChecked(block);
    return block;
  });
  setBlocks(routine, section, next);
  playClick();
  pulse();
  persistLog();
}

/** Checks or unchecks every item in a block; supersets toggle as a unit. */
export function toggleDayBlock(section: RoutineSectionKey, blockId: string): void {
  const routine = bodyState.log?.body.routine;
  if (!routine) return;

  const block = blocksFor(routine, section).find((entry) => entry.blockId === blockId);
  if (!block) return;

  const checked = ensuredChecked(block);
  const complete = block.items.every((item) => checked[item.itemId] === true);
  for (const item of block.items) checked[item.itemId] = !complete;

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
  const template = bodyState.plan[weekday];
  setBlocks(template, section, blocks);
  playClick();
  pulse();
  persistPlan();

  // Keep today in sync when the edited weekday is today and that section has
  // nothing checked off yet, so template edits are visible immediately.
  const routine = bodyState.log?.body.routine;
  if (
    routine &&
    bodyState.log?.date === todayKey() &&
    weekday === weekdayOfKey(todayKey()) &&
    !sectionHasChecked(blocksFor(routine, section))
  ) {
    setBlocks(routine, section, cloneBlocks(blocks));
    persistLog();
  }
}

/** Replaces today's routine with a fresh copy of today's weekday template. */
export function syncTodayFromTemplate(): void {
  const log = bodyState.log;
  if (!log) return;
  log.body = {
    ...log.body,
    routine: cloneTemplateForDay(bodyState.plan[weekdayOfKey(log.date)])
  };
  playClick();
  pulse();
  persistLog();
}

export async function createCustomExercise(draft: CustomExerciseDraft): Promise<Exercise> {
  const name = draft.name.trim();
  if (!name) throw new Error('Give the exercise a name first.');

  const exercise: Exercise = {
    exerciseId: `custom-${crypto.randomUUID()}`,
    name,
    category: draft.category,
    equipment: draft.equipment.trim() || 'None',
    primaryMuscles: draft.primaryMuscles.map((muscle) => muscle.trim()).filter(Boolean),
    isCustom: true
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
