import type { Exercise } from './data/exercises';
import type {
  DailyFixedStretches,
  DayTemplate,
  ExerciseItem,
  RoutineBlock,
  StretchGroup,
  StretchGroups,
  Weekday,
  WeeklyPlan
} from './db/types';
import { WEEKDAYS } from './date';

export const STRETCH_ORDER: readonly StretchGroup[] = ['morning', 'postWorkout', 'night'];

export const STRETCH_LABELS: Record<StretchGroup, string> = {
  morning: 'Morning',
  postWorkout: 'Post-workout',
  night: 'Night'
};

export const STRETCH_SHORT_LABELS: Record<StretchGroup, string> = {
  morning: 'Morning',
  postWorkout: 'Post-workout',
  night: 'Night'
};

export function emptyStretchGroups(): StretchGroups {
  return { morning: [], postWorkout: [], night: [] };
}

export function emptyDayTemplate(): DayTemplate {
  return { workout: [], stretches: emptyStretchGroups() };
}

export function emptyFixedStretches(): DailyFixedStretches {
  return { wakeUp: [], bedtime: [] };
}

/** Template copy of blocks (no per-day `checked` maps). */
export function templateBlocks(blocks: RoutineBlock[]): RoutineBlock[] {
  return blocks.map((block) => ({
    blockId: block.blockId,
    kind: block.kind,
    items: block.items.map((item) => ({ ...item }))
  }));
}

/** Daily copy of the fixed routines with initialized check maps. */
export function cloneFixedStretches(source: DailyFixedStretches | undefined): DailyFixedStretches {
  return {
    wakeUp: cloneBlocks(source?.wakeUp ?? []),
    bedtime: cloneBlocks(source?.bedtime ?? [])
  };
}

export function emptyWeeklyPlan(): WeeklyPlan {
  const plan = {} as WeeklyPlan;
  for (const weekday of WEEKDAYS) plan[weekday] = emptyDayTemplate();
  return plan;
}

function cloneBlock(block: RoutineBlock, checked: boolean): RoutineBlock {
  const next: RoutineBlock = {
    blockId: block.blockId,
    kind: block.kind,
    items: block.items.map((item) => ({ ...item }))
  };
  if (checked) {
    next.checked = {};
    for (const item of next.items) next.checked[item.itemId] = false;
  }
  return next;
}

/** Deep-copies blocks with fresh, all-false check maps (used for daily copies). */
export function cloneBlocks(blocks: RoutineBlock[]): RoutineBlock[] {
  return blocks.map((block) => cloneBlock(block, true));
}

/**
 * Deep-copies a weekday template into an independent daily routine with a
 * fresh `checked` map per block. Called exactly once per date.
 */
export function cloneTemplateForDay(template: DayTemplate): DayTemplate {
  return {
    workout: cloneBlocks(template.workout),
    stretches: {
      morning: cloneBlocks(template.stretches.morning),
      postWorkout: cloneBlocks(template.stretches.postWorkout),
      night: cloneBlocks(template.stretches.night)
    }
  };
}

/** Empty daily routine with initialized check maps (used if no plan exists). */
export function createEmptyDayRoutine(): DayTemplate {
  return cloneTemplateForDay(emptyDayTemplate());
}

function createItem(exercise: Exercise): ExerciseItem {
  const timed = exercise.category === 'Stretches';
  return {
    itemId: crypto.randomUUID(),
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    sets: timed ? 1 : 3,
    reps: timed ? undefined : 10,
    durationSec: timed ? 30 : undefined,
    restSec: timed ? 15 : 60
  };
}

/** Builds a single block or a superset block from the picker selection. */
export function createBlock(exercises: Exercise[], kind: 'single' | 'superset'): RoutineBlock {
  return {
    blockId: crypto.randomUUID(),
    kind: exercises.length > 1 ? 'superset' : kind === 'superset' ? 'superset' : 'single',
    items: exercises.map(createItem),
    checked: {}
  };
}

export function blockName(block: RoutineBlock): string {
  return block.items.map((item) => item.name).join(' + ');
}

export function itemTargetLabel(item: ExerciseItem): string {
  const volume = item.durationSec ? `${item.durationSec}s` : `${item.reps ?? 0} reps`;
  return `${item.sets} × ${volume}`;
}

export function itemDetailLabel(item: ExerciseItem): string {
  const parts = [itemTargetLabel(item), `rest ${item.restSec}s`];
  if (item.weightKg !== undefined) parts.push(`${item.weightKg} kg`);
  return parts.join(' · ');
}

export function ensuredChecked(block: RoutineBlock): Record<string, boolean> {
  block.checked ??= {};
  for (const item of block.items) {
    if (block.checked[item.itemId] === undefined) block.checked[item.itemId] = false;
  }
  return block.checked;
}

export function isBlockComplete(block: RoutineBlock): boolean {
  if (block.items.length === 0) return false;
  return block.items.every((item) => block.checked?.[item.itemId] === true);
}

export function sectionCompletion(blocks: RoutineBlock[]): { done: number; total: number } {
  let done = 0;
  for (const block of blocks) if (isBlockComplete(block)) done += 1;
  return { done, total: blocks.length };
}

/** Total sets planned across a block list (an item defaults to one set). */
export function totalSets(blocks: RoutineBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    for (const item of block.items) total += Math.max(1, Math.round(item.sets || 1));
  }
  return total;
}

/** Sets inside blocks that are fully checked off (block check-off is atomic). */
export function completedSets(blocks: RoutineBlock[]): number {
  let done = 0;
  for (const block of blocks) {
    if (!isBlockComplete(block)) continue;
    for (const item of block.items) done += Math.max(1, Math.round(item.sets || 1));
  }
  return done;
}

/** Every stretch block for a day, including the fixed daily routines. */
export function collectStretchBlocks(
  routine: DayTemplate | undefined,
  fixed: DailyFixedStretches | undefined
): RoutineBlock[] {
  return [
    ...(routine?.stretches.morning ?? []),
    ...(routine?.stretches.postWorkout ?? []),
    ...(routine?.stretches.night ?? []),
    ...(fixed?.wakeUp ?? []),
    ...(fixed?.bedtime ?? [])
  ];
}

export function routineCompletion(routine: DayTemplate | undefined): {
  done: number;
  total: number;
} {
  if (!routine) return { done: 0, total: 0 };
  const workout = sectionCompletion(routine.workout);
  const morning = sectionCompletion(routine.stretches.morning);
  const post = sectionCompletion(routine.stretches.postWorkout);
  const night = sectionCompletion(routine.stretches.night);
  return {
    done: workout.done + morning.done + post.done + night.done,
    total: workout.total + morning.total + post.total + night.total
  };
}

/** Blocks in the `workout` section only; stretches are counted separately. */
export function workoutCompletion(routine: DayTemplate | undefined): {
  done: number;
  total: number;
} {
  return sectionCompletion(routine?.workout ?? []);
}

export function stretchCompletion(
  routine: DayTemplate | undefined,
  fixed?: DailyFixedStretches
): {
  done: number;
  total: number;
} {
  if (!routine) return { done: 0, total: 0 };
  const groups = STRETCH_ORDER.map((group) => sectionCompletion(routine.stretches[group]));
  const fixedGroups = [fixed?.wakeUp ?? [], fixed?.bedtime ?? []].map(sectionCompletion);
  return {
    done:
      groups.reduce((sum, group) => sum + group.done, 0) +
      fixedGroups.reduce((sum, group) => sum + group.done, 0),
    total:
      groups.reduce((sum, group) => sum + group.total, 0) +
      fixedGroups.reduce((sum, group) => sum + group.total, 0)
  };
}

export function hasRoutineContent(template: DayTemplate): boolean {
  return (
    template.workout.length > 0 ||
    STRETCH_ORDER.some((group) => template.stretches[group].length > 0)
  );
}

/** True when at least one item in these blocks is checked. */
export function sectionHasChecked(blocks: RoutineBlock[]): boolean {
  return blocks.some((block) =>
    block.items.some((item) => block.checked?.[item.itemId] === true)
  );
}

function blockSignature(block: RoutineBlock): string {
  const items = block.items.map((item) =>
    [
      item.itemId,
      item.name,
      item.sets,
      item.reps ?? '',
      item.durationSec ?? '',
      item.restSec,
      item.weightKg ?? ''
    ].join('|')
  );
  return [block.blockId, block.kind, ...items].join('~');
}

function blocksSignature(blocks: RoutineBlock[]): string {
  return blocks.map(blockSignature).join(';');
}

/** Compares two routines ignoring per-item `checked` state. */
export function routinesDiffer(a: DayTemplate | undefined, b: DayTemplate | undefined): boolean {
  if (!a || !b) return false;
  if (blocksSignature(a.workout) !== blocksSignature(b.workout)) return true;
  return STRETCH_ORDER.some(
    (group) => blocksSignature(a.stretches[group]) !== blocksSignature(b.stretches[group])
  );
}

/* ------------------------------- validation ------------------------------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function normalizeItem(value: unknown): ExerciseItem | null {
  const record = asRecord(value);
  if (!record) return null;
  const name = typeof record.name === 'string' ? record.name : '';
  if (!name) return null;

  const sets = typeof record.sets === 'number' && record.sets > 0 ? record.sets : 1;
  const reps = typeof record.reps === 'number' ? record.reps : undefined;
  const durationSec = typeof record.durationSec === 'number' ? record.durationSec : undefined;

  return {
    itemId: typeof record.itemId === 'string' ? record.itemId : crypto.randomUUID(),
    exerciseId: typeof record.exerciseId === 'string' ? record.exerciseId : undefined,
    name,
    sets,
    reps: reps ?? (durationSec === undefined ? 10 : undefined),
    durationSec,
    restSec: typeof record.restSec === 'number' ? record.restSec : 0,
    weightKg: typeof record.weightKg === 'number' ? record.weightKg : undefined
  };
}

function normalizeBlock(value: unknown): RoutineBlock | null {
  const record = asRecord(value);
  if (!record || !Array.isArray(record.items)) return null;
  const items = record.items.map(normalizeItem).filter((item): item is ExerciseItem => item !== null);
  if (items.length === 0) return null;

  const block: RoutineBlock = {
    blockId: typeof record.blockId === 'string' ? record.blockId : crypto.randomUUID(),
    kind: record.kind === 'superset' && items.length > 1 ? 'superset' : 'single',
    items
  };

  const checked = asRecord(record.checked);
  if (checked) {
    block.checked = {};
    for (const item of items) {
      block.checked[item.itemId] = checked[item.itemId] === true;
    }
  }
  return block;
}

function normalizeBlocks(value: unknown): RoutineBlock[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeBlock).filter((block): block is RoutineBlock => block !== null);
}

function normalizeStretchGroups(value: unknown): StretchGroups {
  const record = asRecord(value);
  return {
    morning: normalizeBlocks(record?.morning),
    postWorkout: normalizeBlocks(record?.postWorkout),
    night: normalizeBlocks(record?.night)
  };
}

/** Rebuilds a safe template from stored data; never throws on partial records. */
export function normalizeTemplate(value: unknown): DayTemplate {
  const record = asRecord(value);
  return {
    workout: normalizeBlocks(record?.workout),
    stretches: normalizeStretchGroups(record?.stretches)
  };
}

export function normalizeWeeklyPlan(value: unknown): WeeklyPlan {
  const record = asRecord(value);
  const plan = emptyWeeklyPlan();
  for (const weekday of WEEKDAYS) plan[weekday] = normalizeTemplate(record?.[weekday]);
  return plan;
}

/** Rebuilds the fixed daily stretch routines from stored settings data. */
export function normalizeFixedStretches(value: unknown): DailyFixedStretches {
  const record = asRecord(value);
  return {
    wakeUp: normalizeBlocks(record?.wakeUp),
    bedtime: normalizeBlocks(record?.bedtime)
  };
}

/** Total blocks in a template, used for compact summaries. */
export function countTemplateBlocks(template: DayTemplate): number {
  return (
    template.workout.length +
    template.stretches.morning.length +
    template.stretches.postWorkout.length +
    template.stretches.night.length
  );
}

export function weekdayTemplate(plan: WeeklyPlan, weekday: Weekday): DayTemplate {
  return plan[weekday];
}
