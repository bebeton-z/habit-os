/**
 * Routine duration estimates from real data.
 *
 * Time-based sets use their planned duration. Rep-based sets use the user's
 * recorded average seconds per set for that exercise when one exists, otherwise
 * a conservative `max(15, reps × 3)` fallback. A 45 s transition buffer is
 * added between distinct blocks (walking, setup, switching exercises).
 */
import type { ExerciseItem, RoutineBlock } from './db/types';
import { itemMode } from './routine';

/** Seconds per set from history, or `null` when the exercise has no timed data. */
export type AverageSetResolver = (item: ExerciseItem) => number | null;

const TRANSITION_SEC = 45;
const MIN_REP_SET_SEC = 15;

function setsOf(item: ExerciseItem): number {
  return Math.max(1, Math.round(item.sets || 1));
}

function restOf(item: ExerciseItem): number {
  return Math.max(0, Math.round(item.restSec ?? 0));
}

export function estimateItemSeconds(item: ExerciseItem, average: AverageSetResolver): number {
  const sets = setsOf(item);
  const rests = Math.max(0, sets - 1) * restOf(item);
  if (itemMode(item) === 'time') {
    const perSet = Math.max(1, Math.round(item.durationSec ?? 0));
    return sets * perSet + rests;
  }
  const historical = average(item);
  const perSet =
    historical !== null && Number.isFinite(historical) && historical > 0
      ? Math.round(historical)
      : Math.max(MIN_REP_SET_SEC, Math.round((item.reps ?? 0) * 3));
  return sets * perSet + rests;
}

export function estimateBlockSeconds(block: RoutineBlock, average: AverageSetResolver): number {
  let seconds = 0;
  for (const item of block.items) seconds += estimateItemSeconds(item, average);
  return seconds;
}

/** Estimate for a block list, including one transition buffer per gap. */
export function estimateBlocksSeconds(
  blocks: RoutineBlock[],
  average: AverageSetResolver
): number {
  const usable = blocks.filter((block) => block.items.length > 0);
  if (usable.length === 0) return 0;
  const work = usable.reduce((sum, block) => sum + estimateBlockSeconds(block, average), 0);
  return work + TRANSITION_SEC * (usable.length - 1);
}

/** Rounded minutes, minimum 1 (only call with a non-zero estimate). */
export function estimateMinutes(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

/** Full badge text, e.g. `~28 min`; empty string when nothing is scheduled. */
export function formatEstimate(seconds: number): string {
  const minutes = estimateMinutes(seconds);
  return minutes === 0 ? '' : `~${minutes} min`;
}

/** Compact chip text, e.g. `~28m`; empty string when nothing is scheduled. */
export function formatEstimateShort(seconds: number): string {
  const minutes = estimateMinutes(seconds);
  return minutes === 0 ? '' : `~${minutes}m`;
}
