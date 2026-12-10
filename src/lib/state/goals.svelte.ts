import { appendGoalEntry, currentGoal, listGoalHistory } from '../db/goals';
import type { GoalEntry, GoalKind } from '../db/types';

export interface GoalsState {
  entries: GoalEntry[];
  loading: boolean;
  error: string | null;
}

export const goalsState = $state<GoalsState>({
  entries: [],
  loading: true,
  error: null
});

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export async function loadGoals(): Promise<void> {
  goalsState.loading = true;
  goalsState.error = null;

  try {
    goalsState.entries = await listGoalHistory();
  } catch (cause) {
    goalsState.error = errorMessage(cause);
  } finally {
    goalsState.loading = false;
  }
}

export function currentGoalText(kind: GoalKind): string {
  return currentGoal(goalsState.entries, kind)?.text ?? '';
}

export function currentGoalDate(kind: GoalKind): string | null {
  return currentGoal(goalsState.entries, kind)?.effectiveFrom ?? null;
}

/**
 * Appends a new dated entry when the text changed. Returns `false` when the
 * input was unchanged (or empty), so the UI can keep the button quiet.
 */
export async function saveGoal(kind: GoalKind, text: string): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed || trimmed === currentGoalText(kind)) return false;

  try {
    const entry = await appendGoalEntry(goalsState.entries, kind, trimmed);
    goalsState.entries = [...goalsState.entries, entry];
    goalsState.error = null;
    return true;
  } catch (cause) {
    goalsState.error = errorMessage(cause);
    return false;
  }
}
