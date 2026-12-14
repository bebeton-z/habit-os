/**
 * Immutable daily completion engine.
 *
 * Every item contributes its fractional progress (0–1) multiplied by a weight
 * (`1` or `2`), divided by the total active weight. Active habits are always
 * included; Workout and Stretches only when that section is scheduled.
 *
 * Each scored day stores its pct + weights inside `dailyLogs[date].completion`,
 * so editing habits, priorities, or templates later never rewrites history.
 */
import type {
  CompletionSnapshot,
  CompletionWeight,
  CompletionWeights,
  DailyLog,
  Habit,
  RoutineBlock
} from './db/types';
import { habitTargetValue } from './habit-score';
import {
  collectStretchBlocks,
  completedSets,
  skippedItemIds,
  totalSetsSkipping
} from './routine';
import { itemCompletedSets } from './set-progress';

export interface PriorityConfig {
  workout2x: boolean;
  stretches2x: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function clampSets(value: number, total: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(total, Math.max(0, Math.round(value)));
}

function normalizeWeight(value: CompletionWeight | undefined): CompletionWeight {
  return value === 2 ? 2 : 1;
}

/** Fraction (0–1) of a habit completed for one stored value. */
export function habitProgress(habit: Habit, value: boolean | number | undefined): number {
  if (habit.type === 'avoid') return value === false ? 0 : 1;
  if (habit.type === 'counter') return clamp01(Number(value ?? 0) / habitTargetValue(habit));
  return value === true ? 1 : 0;
}

/** Sets completed / planned for one section, skipped exercises excluded. */
function sectionSetCounts(
  log: DailyLog,
  blocks: RoutineBlock[],
  kind: 'workout' | 'stretches'
): { done: number; total: number } {
  const skipped = skippedItemIds(log);
  let skippedDone = 0;
  if (skipped.size > 0) {
    for (const block of blocks) {
      for (const item of block.items) {
        if (skipped.has(item.itemId)) skippedDone += itemCompletedSets(log, block, item);
      }
    }
  }

  const total = totalSetsSkipping(blocks, skipped);
  const stored = log.body.setProgress?.[kind];
  const recorded = stored === undefined ? completedSets(blocks) : stored;
  return { done: clampSets(recorded - skippedDone, total), total };
}

/** Sets completed / planned for a whole day's workout. */
export function workoutSetCounts(log: DailyLog): { done: number; total: number } {
  return sectionSetCounts(log, log.body.routine?.workout ?? [], 'workout');
}

/** Sets completed / planned for every stretch block, fixed routines included. */
export function stretchSetCounts(log: DailyLog): { done: number; total: number } {
  const blocks = collectStretchBlocks(log.body.routine, log.body.fixedStretches);
  return sectionSetCounts(log, blocks, 'stretches');
}

/** Fresh snapshot from the current habit/priority configuration (today). */
export function computeCompletion(
  habits: Habit[],
  log: DailyLog,
  config: PriorityConfig
): CompletionSnapshot {
  const weights: CompletionWeights = { habits: {} };
  let weighted = 0;
  let totalWeight = 0;

  for (const habit of habits) {
    if (!habit.active) continue;
    const weight = normalizeWeight(habit.priority);
    weights.habits[habit.id] = weight;
    weighted += habitProgress(habit, log.habits[habit.id]) * weight;
    totalWeight += weight;
  }

  const workout = workoutSetCounts(log);
  if (workout.total > 0) {
    const weight: CompletionWeight = config.workout2x ? 2 : 1;
    weights.workout = weight;
    weighted += (workout.done / workout.total) * weight;
    totalWeight += weight;
  }

  const stretches = stretchSetCounts(log);
  if (stretches.total > 0) {
    const weight: CompletionWeight = config.stretches2x ? 2 : 1;
    weights.stretches = weight;
    weighted += (stretches.done / stretches.total) * weight;
    totalWeight += weight;
  }

  return {
    pct: clampPct(totalWeight === 0 ? 0 : (weighted / totalWeight) * 100),
    totalWeight,
    weights,
    updatedAt: Date.now()
  };
}

/**
 * Re-scores a log using the weights frozen on the day it was scored. Used when
 * editing a past day: the pct may change, the weights never do.
 */
export function rescoreCompletion(
  habits: Habit[],
  log: DailyLog,
  config: PriorityConfig
): CompletionSnapshot {
  const stored = log.completion;
  if (!stored) return computeCompletion(habits, log, config);

  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  const weights = stored.weights;
  let weighted = 0;
  let totalWeight = 0;

  for (const [id, rawWeight] of Object.entries(weights.habits)) {
    const weight = normalizeWeight(rawWeight);
    const habit = byId.get(id);
    if (habit) {
      weighted += habitProgress(habit, log.habits[id]) * weight;
    } else {
      const raw = log.habits[id];
      const progress =
        typeof raw === 'number' ? clamp01(raw > 0 ? 1 : 0) : raw === false ? 0 : raw === true ? 1 : 0;
      weighted += progress * weight;
    }
    totalWeight += weight;
  }

  const workout = workoutSetCounts(log);
  if (weights.workout !== undefined && workout.total > 0) {
    const weight = normalizeWeight(weights.workout);
    weighted += (workout.done / workout.total) * weight;
    totalWeight += weight;
  }

  const stretches = stretchSetCounts(log);
  if (weights.stretches !== undefined && stretches.total > 0) {
    const weight = normalizeWeight(weights.stretches);
    weighted += (stretches.done / stretches.total) * weight;
    totalWeight += weight;
  }

  return {
    pct: clampPct(totalWeight === 0 ? 0 : (weighted / totalWeight) * 100),
    totalWeight,
    weights,
    updatedAt: Date.now()
  };
}
