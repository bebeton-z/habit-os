import { listHabits } from '../db/habits';
import { getSetting, setSetting } from '../db/settings';
import type { Habit } from '../db/types';

/** Settings key holding the active goal tag. `null` means "All". */
export const ACTIVE_GOAL_TAG_KEY = 'activeGoalTag';

export interface FilterState {
  /** `null` shows every active habit; otherwise only habits with this tag. */
  activeGoalTag: string | null;
  /** Every distinct goal tag found in IndexedDB, including archived habits. */
  goalTags: string[];
  loaded: boolean;
  error: string | null;
}

export const filterState = $state<FilterState>({
  activeGoalTag: null,
  goalTags: [],
  loaded: false,
  error: null
});

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** Collects distinct, trimmed goal tags (case preserved) sorted A→Z. */
export function collectGoalTags(habits: Habit[]): string[] {
  const tags = new Set<string>();
  for (const habit of habits) {
    const tag = habit.goalTag?.trim();
    if (tag) tags.add(tag);
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

/**
 * Refreshes the tag list from a habit snapshot. If the active tag no longer
 * exists anywhere, the filter resets to "All" so Today can never get stuck.
 */
export function syncGoalTags(habits: Habit[]): void {
  filterState.goalTags = collectGoalTags(habits);

  const active = filterState.activeGoalTag;
  if (active && !filterState.goalTags.includes(active)) {
    filterState.activeGoalTag = null;
    void setSetting(ACTIVE_GOAL_TAG_KEY, null).catch(() => undefined);
  }
}

/** Loads the persisted active tag and the available tags. Safe to call again. */
export async function loadFilter(): Promise<void> {
  filterState.error = null;

  try {
    const [stored, habits] = await Promise.all([
      getSetting<string | null>(ACTIVE_GOAL_TAG_KEY),
      listHabits()
    ]);

    filterState.activeGoalTag = stored ?? null;
    syncGoalTags(habits);
  } catch (cause) {
    filterState.error = errorMessage(cause);
  } finally {
    filterState.loaded = true;
  }
}

/** Selects a tag (or `null` for All) and persists it for the next launch. */
export async function setActiveGoalTag(tag: string | null): Promise<void> {
  const next = tag?.trim() ? tag.trim() : null;
  filterState.activeGoalTag = next;

  try {
    await setSetting(ACTIVE_GOAL_TAG_KEY, next);
    filterState.error = null;
  } catch (cause) {
    filterState.error = errorMessage(cause);
  }
}
