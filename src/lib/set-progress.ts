/**
 * Step-by-step set completion for routines.
 *
 * Every logged set updates the block check-off map, the silent per-item
 * `setEntries` record, the day's `setLogs[]` history, and the section
 * `setProgress` counter in one place, so the Body cards, the full-screen
 * session timer, and the Today steppers always agree.
 */
import { buildSetEntry } from './db/entries';
import type { DailyLog, ExerciseItem, RoutineBlock, SetLogEntry } from './db/types';
import {
  collectStretchBlocks,
  completedSets,
  itemMode,
  routineSources,
  skippedItemIds,
  totalSetsSkipping,
  type RoutineSource
} from './routine';

export interface SetStepResult {
  changed: boolean;
  blockId: string | null;
  itemId: string | null;
  completedSets: number;
  targetSets: number;
}

const NO_CHANGE: SetStepResult = {
  changed: false,
  blockId: null,
  itemId: null,
  completedSets: 0,
  targetSets: 0
};

function targetSetsOf(item: ExerciseItem): number {
  return Math.max(1, Math.round(item.sets || 1));
}

function clampSets(value: number, target: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(target, Math.max(0, Math.round(value)));
}

/** Completed sets of one item, honoring a fully checked block item. */
export function itemCompletedSets(log: DailyLog, block: RoutineBlock, item: ExerciseItem): number {
  const target = targetSetsOf(item);
  if (block.checked?.[item.itemId] === true) return target;
  return clampSets(log.setEntries?.[item.itemId]?.completedSets ?? 0, target);
}

/** Completed / planned sets of a whole block (supersets sum their items). */
export function blockSetCounts(log: DailyLog, block: RoutineBlock): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const item of block.items) {
    done += itemCompletedSets(log, block, item);
    total += targetSetsOf(item);
  }
  return { done, total };
}

function appendSetLog(
  block: RoutineBlock,
  item: ExerciseItem,
  setNumber: number,
  actualDurationSec: number | null
): void {
  const mode = itemMode(item);
  const reps = mode === 'reps' ? Math.max(1, Math.round(item.reps ?? 0)) : null;
  const entry: SetLogEntry = {
    setNumber,
    itemId: item.itemId,
    exerciseId: item.exerciseId,
    reps,
    // The logging UI assumes the prescribed reps were completed, so the
    // performed count is stored separately and never merged across items.
    actualReps: reps,
    targetDurationSec: mode === 'time' ? Math.max(1, Math.round(item.durationSec ?? 0)) : null,
    actualDurationSec:
      actualDurationSec === null ? null : Math.max(1, Math.round(actualDurationSec)),
    restSec: Math.max(0, Math.round(item.restSec ?? 0)),
    weightKg: typeof item.weightKg === 'number' ? item.weightKg : null,
    completedAt: Date.now()
  };
  block.setLogs ??= [];
  block.setLogs.push(entry);
}

/** Removes the most recent logged set of one item. */
function trimSetLog(block: RoutineBlock, itemId: string): void {
  const logs = block.setLogs;
  if (!logs) return;
  for (let index = logs.length - 1; index >= 0; index -= 1) {
    if (logs[index]?.itemId === itemId) {
      logs.splice(index, 1);
      break;
    }
  }
  if (logs.length === 0) delete block.setLogs;
}

function sectionBlocks(log: DailyLog, kind: 'workout' | 'stretches'): RoutineBlock[] {
  if (kind === 'workout') return log.body.routine?.workout ?? [];
  return collectStretchBlocks(log.body.routine, log.body.fixedStretches);
}

/** Moves the section counter by `delta`, clamped to the planned total. */
function bumpProgress(log: DailyLog, kind: 'workout' | 'stretches', delta: number): void {
  const blocks = sectionBlocks(log, kind);
  const total = totalSetsSkipping(blocks, skippedItemIds(log));
  const current = log.body.setProgress?.[kind] ?? completedSets(blocks);
  const next = clampSets(current + delta, total);
  const base = log.body.setProgress ?? {
    workout: completedSets(sectionBlocks(log, 'workout')),
    stretches: completedSets(sectionBlocks(log, 'stretches'))
  };
  base[kind] = next;
  log.body.setProgress = base;
}

function applyStep(
  log: DailyLog,
  source: RoutineSource,
  block: RoutineBlock,
  item: ExerciseItem,
  delta: 1 | -1,
  actualDurationSec: number | null
): SetStepResult {
  const target = targetSetsOf(item);
  const current = itemCompletedSets(log, block, item);

  if (delta === 1) {
    if (current >= target) return NO_CHANGE;
    const next = current + 1;
    block.checked ??= {};
    block.checked[item.itemId] = next >= target;
    log.setEntries ??= {};
    log.setEntries[item.itemId] = buildSetEntry(
      log,
      { section: source.section, group: source.group },
      block,
      item,
      next,
      log.setEntries[item.itemId]
    );
    appendSetLog(block, item, next, actualDurationSec);
    bumpProgress(log, source.section, 1);
    return {
      changed: true,
      blockId: block.blockId,
      itemId: item.itemId,
      completedSets: next,
      targetSets: target
    };
  }

  if (current <= 0) return NO_CHANGE;
  const next = current - 1;
  block.checked ??= {};
  block.checked[item.itemId] = false;
  log.setEntries ??= {};
  log.setEntries[item.itemId] = buildSetEntry(
    log,
    { section: source.section, group: source.group },
    block,
    item,
    next,
    log.setEntries[item.itemId]
  );
  trimSetLog(block, item.itemId);
  bumpProgress(log, source.section, -1);
  return {
    changed: true,
    blockId: block.blockId,
    itemId: item.itemId,
    completedSets: next,
    targetSets: target
  };
}

/**
 * Steps a single block. `+1` advances the first item with sets left and wraps
 * the whole block back to `0/N` once it is complete; `-1` removes the last set.
 */
export function stepBlockSets(
  log: DailyLog,
  source: RoutineSource,
  block: RoutineBlock,
  delta: 1 | -1,
  actualDurationSec: number | null = null
): SetStepResult {
  if (block.items.length === 0) return NO_CHANGE;
  const skipped = skippedItemIds(log);

  if (delta === 1) {
    const pending = block.items.find(
      (item) =>
        !skipped.has(item.itemId) && itemCompletedSets(log, block, item) < targetSetsOf(item)
    );
    if (pending) return applyStep(log, source, block, pending, 1, actualDurationSec);

    // Wrap: tapping a fully completed block resets it to 0/N.
    let total = 0;
    block.checked ??= {};
    log.setEntries ??= {};
    for (const item of block.items) {
      if (skipped.has(item.itemId)) continue;
      total += targetSetsOf(item);
      block.checked[item.itemId] = false;
      log.setEntries[item.itemId] = buildSetEntry(
        log,
        { section: source.section, group: source.group },
        block,
        item,
        0,
        log.setEntries[item.itemId]
      );
    }
    delete block.setLogs;
    bumpProgress(log, source.section, -total);
    return {
      changed: true,
      blockId: block.blockId,
      itemId: null,
      completedSets: 0,
      targetSets: total
    };
  }

  for (let index = block.items.length - 1; index >= 0; index -= 1) {
    const item = block.items[index]!;
    if (skipped.has(item.itemId)) continue;
    if (itemCompletedSets(log, block, item) > 0) {
      return applyStep(log, source, block, item, -1, null);
    }
  }
  return NO_CHANGE;
}

/** Finds the routine group, block, and item that own an item id. */
export function locateSessionItem(
  log: DailyLog,
  itemId: string
): { source: RoutineSource; block: RoutineBlock; item: ExerciseItem } | null {
  for (const source of routineSources(log)) {
    for (const block of source.blocks) {
      const item = block.items.find((entry) => entry.itemId === itemId);
      if (item) return { source, block, item };
    }
  }
  return null;
}

/** Steps one exercise by id (session timer finish and Undo). */
export function stepItemSets(
  log: DailyLog,
  itemId: string,
  delta: 1 | -1,
  actualDurationSec: number | null = null
): SetStepResult {
  const located = locateSessionItem(log, itemId);
  if (!located) return NO_CHANGE;
  return applyStep(log, located.source, located.block, located.item, delta, actualDurationSec);
}

/**
 * Steps a whole section (Today quick `±1`): `+1` advances the first incomplete
 * exercise, `-1` removes the most recently logged set.
 */
export function stepSectionSets(
  log: DailyLog,
  kind: 'workout' | 'stretches',
  delta: 1 | -1,
  actualDurationSec: number | null = null
): SetStepResult {
  const sources = routineSources(log).filter((source) => source.section === kind);
  const skipped = skippedItemIds(log);

  if (delta === 1) {
    for (const source of sources) {
      for (const block of source.blocks) {
        const pending = block.items.find(
          (item) =>
            !skipped.has(item.itemId) && itemCompletedSets(log, block, item) < targetSetsOf(item)
        );
        if (pending) return applyStep(log, source, block, pending, 1, actualDurationSec);
      }
    }
    return NO_CHANGE;
  }

  for (const source of [...sources].reverse()) {
    for (const block of [...source.blocks].reverse()) {
      for (let index = block.items.length - 1; index >= 0; index -= 1) {
        const item = block.items[index]!;
        if (skipped.has(item.itemId)) continue;
        if (itemCompletedSets(log, block, item) > 0) {
          return applyStep(log, source, block, item, -1, null);
        }
      }
    }
  }
  return NO_CHANGE;
}
