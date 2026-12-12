import { getSetting, setSetting } from './settings';

/** Settings key holding the ids of hidden built-in exercises. */
export const HIDDEN_EXERCISES_KEY = 'hiddenExercises';

/**
 * Hidden catalog ids. Hiding never deletes anything: existing blocks and past
 * daily logs keep their exercise names and references.
 */
export async function listHiddenExerciseIds(): Promise<string[]> {
  const stored = await getSetting<unknown>(HIDDEN_EXERCISES_KEY);
  if (!Array.isArray(stored)) return [];
  return stored.filter((id): id is string => typeof id === 'string');
}

export async function saveHiddenExerciseIds(ids: string[]): Promise<void> {
  await setSetting(HIDDEN_EXERCISES_KEY, [...new Set(ids)]);
}
