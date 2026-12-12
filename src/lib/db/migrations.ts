/**
 * IndexedDB v4 data migration: retire the legacy `morning` / `night` stretch
 * sub-groups.
 *
 * Every existing Morning block moves into the daily `Wake-up (daily)` routine and
 * every Night block into `Bedtime (daily)`, while `Post-workout` stays on the
 * weekday templates. Blocks are matched by signature so the same stretch saved
 * on several weekdays is not duplicated, and any checked state is preserved.
 *
 * These helpers work on raw stored JSON (unknown) because they run inside the
 * IndexedDB upgrade transaction, before the typed repositories exist.
 */
import { WEEKDAYS } from '../date';

type Raw = Record<string, unknown>;

export interface MigratedTemplate {
  workout: unknown[];
  stretches: unknown[];
}

export interface MigratedSettingsV4 {
  weeklyPlan: Record<string, MigratedTemplate>;
  dailyFixedStretches: { wakeUp: unknown[]; bedtime: unknown[] };
}

function asRecord(value: unknown): Raw | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Raw)
    : null;
}

function blocksOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Signature that ignores generated ids, so clones of the same block collapse. */
function blockSignature(block: unknown): string {
  const record = asRecord(block);
  if (!record) return JSON.stringify(block);
  const items = blocksOf(record.items).map((item) => {
    const entry = asRecord(item) ?? {};
    return [
      entry.name ?? '',
      entry.sets ?? '',
      entry.mode ?? '',
      entry.reps ?? '',
      entry.durationSec ?? '',
      entry.restSec ?? '',
      entry.weightKg ?? ''
    ].join('|');
  });
  return [record.kind ?? '', ...items].join('~');
}

/** Merges checked maps when a signature already exists. */
function mergeChecked(target: Raw, source: Raw): void {
  const sourceChecked = asRecord(source.checked);
  if (!sourceChecked) return;
  const targetChecked = asRecord(target.checked) ?? {};
  target.checked = { ...targetChecked, ...sourceChecked };
}

/** Appends blocks, skipping signature duplicates and keeping checked state. */
function mergeBlocks(base: unknown[], extra: unknown[]): unknown[] {
  const result = [...base];
  const indexBySignature = new Map<string, number>();
  result.forEach((block, index) => indexBySignature.set(blockSignature(block), index));

  for (const block of extra) {
    const signature = blockSignature(block);
    const existingIndex = indexBySignature.get(signature);
    if (existingIndex !== undefined) {
      const target = asRecord(result[existingIndex]);
      const source = asRecord(block);
      if (target && source) mergeChecked(target, source);
      continue;
    }
    indexBySignature.set(signature, result.length);
    result.push(block);
  }
  return result;
}

interface LegacyStretchBuckets {
  postWorkout: unknown[];
  morning: unknown[];
  night: unknown[];
}

function stretchBuckets(value: unknown): LegacyStretchBuckets {
  if (Array.isArray(value)) return { postWorkout: value, morning: [], night: [] };
  const record = asRecord(value) ?? {};
  return {
    postWorkout: blocksOf(record.postWorkout),
    morning: blocksOf(record.morning),
    night: blocksOf(record.night)
  };
}

/** Builds the v4 weekly plan plus the two daily routines collected from it. */
function migratePlan(plan: unknown): {
  weeklyPlan: Record<string, MigratedTemplate>;
  wakeUp: unknown[];
  bedtime: unknown[];
} {
  const record = asRecord(plan) ?? {};
  const weeklyPlan: Record<string, MigratedTemplate> = {};
  let wakeUp: unknown[] = [];
  let bedtime: unknown[] = [];

  for (const weekday of WEEKDAYS) {
    const day = asRecord(record[weekday]) ?? {};
    const buckets = stretchBuckets(day.stretches);
    weeklyPlan[weekday] = {
      workout: blocksOf(day.workout),
      stretches: buckets.postWorkout
    };
    wakeUp = mergeBlocks(wakeUp, buckets.morning);
    bedtime = mergeBlocks(bedtime, buckets.night);
  }

  return { weeklyPlan, wakeUp, bedtime };
}

/** Settings-level migration (weekly plan + daily fixed stretch template). */
export function migrateSettingsV4(plan: unknown, fixed: unknown): MigratedSettingsV4 {
  const migrated = migratePlan(plan);
  const fixedRecord = asRecord(fixed) ?? {};
  return {
    weeklyPlan: migrated.weeklyPlan,
    dailyFixedStretches: {
      wakeUp: mergeBlocks(blocksOf(fixedRecord.wakeUp), migrated.wakeUp),
      bedtime: mergeBlocks(blocksOf(fixedRecord.bedtime), migrated.bedtime)
    }
  };
}

/** Daily-log migration: moves Morning/Night blocks into that day's fixed routines. */
export function migrateDailyLogV4(value: unknown): unknown {
  const log = asRecord(value);
  if (!log) return value;
  const body = asRecord(log.body);
  if (!body) return value;

  const routine = asRecord(body.routine);
  if (!routine) return value;

  const fixed = asRecord(body.fixedStretches) ?? {};
  const buckets = stretchBuckets(routine.stretches);

  return {
    ...log,
    body: {
      ...body,
      routine: {
        workout: blocksOf(routine.workout),
        stretches: buckets.postWorkout
      },
      fixedStretches: {
        wakeUp: mergeBlocks(blocksOf(fixed.wakeUp), buckets.morning),
        bedtime: mergeBlocks(blocksOf(fixed.bedtime), buckets.night)
      }
    }
  };
}
