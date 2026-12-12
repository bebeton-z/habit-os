/**
 * Silent granular persistence.
 *
 * Every stored day keeps a per-exercise and per-habit record next to the plain
 * `habits` / `routine` values so a future AI layer can analyze targets,
 * completed sets, weights, and timestamps. Nothing here is rendered raw in the UI.
 */
import type {
  DailyHabitEntry,
  DailyLog,
  DailySetEntry,
  DailySetGroup,
  ExerciseItem,
  Habit,
  RoutineBlock
} from './types';
import { isHabitValueComplete, habitTargetValue } from '../habit-score';
import { itemMode } from '../routine';

interface SectionSource {
  section: 'workout' | 'stretches';
  group: DailySetGroup;
  blocks: RoutineBlock[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function setSources(log: DailyLog): SectionSource[] {
  return [
    { section: 'workout', group: 'workout', blocks: log.body.routine?.workout ?? [] },
    { section: 'stretches', group: 'wakeUp', blocks: log.body.fixedStretches?.wakeUp ?? [] },
    { section: 'stretches', group: 'postWorkout', blocks: log.body.routine?.stretches ?? [] },
    { section: 'stretches', group: 'bedtime', blocks: log.body.fixedStretches?.bedtime ?? [] }
  ];
}

/** Builds a single granular set record for one exercise item. */
export function buildSetEntry(
  log: DailyLog,
  source: { section: 'workout' | 'stretches'; group: DailySetGroup },
  block: RoutineBlock,
  item: ExerciseItem,
  completedSets: number,
  previous?: DailySetEntry
): DailySetEntry {
  const now = Date.now();
  const targetSets = Math.max(1, Math.round(item.sets || 1));
  const mode = itemMode(item);
  const completed = clamp(completedSets, 0, targetSets);
  const changed = completed !== (previous?.completedSets ?? 0);
  return {
    itemId: item.itemId,
    blockId: block.blockId,
    exerciseId: item.exerciseId,
    name: item.name,
    section: source.section,
    group: source.group,
    mode,
    targetSets,
    completedSets: completed,
    reps: mode === 'reps' ? Math.max(1, Math.round(item.reps ?? 0)) : null,
    durationSec: mode === 'time' ? Math.max(1, Math.round(item.durationSec ?? 0)) : null,
    restSec: Math.max(0, Math.round(item.restSec ?? 0)),
    weightKg: typeof item.weightKg === 'number' ? item.weightKg : null,
    firstLoggedAt: completed > 0 ? (previous?.firstLoggedAt ?? previous?.lastLoggedAt ?? now) : null,
    lastLoggedAt:
      completed > 0 ? (changed ? now : (previous?.lastLoggedAt ?? now)) : null,
    completionPct: log.completion?.pct ?? 0
  };
}

/**
 * Rebuilds `setEntries` from today's routine while preserving granular progress
 * (completed sets, first/last timestamps) already logged for each item.
 */
export function syncSetEntries(log: DailyLog): void {
  const previous = log.setEntries ?? {};
  const next: Record<string, DailySetEntry> = {};

  for (const source of setSources(log)) {
    for (const block of source.blocks) {
      for (const item of block.items) {
        const existing = previous[item.itemId];
        const targetSets = Math.max(1, Math.round(item.sets || 1));
        const checked = block.checked?.[item.itemId] === true;
        const completedSets = checked
          ? targetSets
          : clamp(existing?.completedSets ?? 0, 0, targetSets);
        next[item.itemId] = buildSetEntry(log, source, block, item, completedSets, existing);
      }
    }
  }

  log.setEntries = next;
}

/**
 * Rebuilds `habitEntries` from the stored habit values while preserving the
 * timestamp of the last change. Runs only when a value differs.
 */
export function syncHabitEntries(log: DailyLog, habits: Habit[]): void {
  const pct = log.completion?.pct ?? 0;
  const now = Date.now();
  const previous = log.habitEntries ?? {};
  const next: Record<string, DailyHabitEntry> = {};

  for (const habit of habits) {
    const value = log.habits[habit.id];
    if (value === undefined && !habit.active) continue;

    const current = value ?? (habit.type === 'avoid' ? true : habit.type === 'counter' ? 0 : false);
    const existing = previous[habit.id];
    const changed = !existing || existing.value !== current;
    const complete = isHabitValueComplete(habit, current);

    next[habit.id] = {
      habitId: habit.id,
      name: habit.name,
      type: habit.type,
      target: habit.type === 'counter' ? habitTargetValue(habit) : null,
      priority: habit.priority === 2 ? 2 : 1,
      value: current,
      complete,
      loggedAt: changed ? now : (existing?.loggedAt ?? null),
      completionPct: pct
    };
  }

  log.habitEntries = next;
}

/** Refreshes both granular maps plus the day timestamp. */
export function syncDailyEntries(log: DailyLog, habits: Habit[]): void {
  syncSetEntries(log);
  syncHabitEntries(log, habits);
  log.updatedAt = Date.now();
}
