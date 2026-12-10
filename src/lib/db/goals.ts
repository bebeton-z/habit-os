import { todayKey } from '../date';
import { getSetting, setSetting } from './settings';
import type { GoalEntry, GoalKind } from './types';

/** Append-only history of dated goal statements. */
export const GOAL_HISTORY_KEY = 'goalHistory';

function normalizeEntry(value: unknown): GoalEntry | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (record.kind !== 'physique' && record.kind !== 'general') return null;
  if (typeof record.text !== 'string' || !record.text.trim()) return null;
  if (typeof record.effectiveFrom !== 'string') return null;
  return {
    goalId: typeof record.goalId === 'string' ? record.goalId : crypto.randomUUID(),
    kind: record.kind,
    text: record.text.trim(),
    effectiveFrom: record.effectiveFrom,
    createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now()
  };
}

export async function listGoalHistory(): Promise<GoalEntry[]> {
  const stored = await getSetting<unknown>(GOAL_HISTORY_KEY);
  if (!Array.isArray(stored)) return [];
  return stored
    .map(normalizeEntry)
    .filter((entry): entry is GoalEntry => entry !== null)
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** Latest entry per kind is the current goal; history is never rewritten. */
export function currentGoal(entries: GoalEntry[], kind: GoalKind): GoalEntry | undefined {
  let latest: GoalEntry | undefined;
  for (const entry of entries) {
    if (entry.kind !== kind) continue;
    if (!latest || entry.createdAt >= latest.createdAt) latest = entry;
  }
  return latest;
}

export function textForKind(entries: GoalEntry[], kind: GoalKind): string {
  return currentGoal(entries, kind)?.text ?? '';
}

export interface GoalAppend {
  goalId: string;
  kind: GoalKind;
  text: string;
  effectiveFrom: string;
  createdAt: number;
}

/**
 * Appends a new dated goal entry. Callers only append when the text actually
 * changed, so the history stays meaningful.
 */
export async function appendGoalEntry(
  entries: GoalEntry[],
  kind: GoalKind,
  text: string
): Promise<GoalEntry> {
  const entry: GoalEntry = {
    goalId: crypto.randomUUID(),
    kind,
    text: text.trim(),
    effectiveFrom: todayKey(),
    createdAt: Date.now()
  };
  const next = [...entries, entry];
  await setSetting(GOAL_HISTORY_KEY, next);
  return entry;
}
