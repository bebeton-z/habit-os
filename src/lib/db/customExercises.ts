import type { Exercise } from '../data/exercises';
import { getSetting, setSetting } from './settings';

/** User-created exercises; bundled catalog entries are never stored here. */
export const CUSTOM_EXERCISES_KEY = 'customExercises';

function normalizeExercise(value: unknown): Exercise | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.exerciseId !== 'string' || typeof record.name !== 'string') return null;
  if (
    record.category !== 'Home' &&
    record.category !== 'Gym' &&
    record.category !== 'Stretches'
  ) {
    return null;
  }
  return {
    exerciseId: record.exerciseId,
    name: record.name,
    category: record.category,
    equipment: typeof record.equipment === 'string' ? record.equipment : 'None',
    primaryMuscles: Array.isArray(record.primaryMuscles)
      ? record.primaryMuscles.filter((muscle): muscle is string => typeof muscle === 'string')
      : [],
    isCustom: true
  };
}

export async function listCustomExercises(): Promise<Exercise[]> {
  const stored = await getSetting<unknown>(CUSTOM_EXERCISES_KEY);
  if (!Array.isArray(stored)) return [];
  return stored
    .map(normalizeExercise)
    .filter((exercise): exercise is Exercise => exercise !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveCustomExercises(exercises: Exercise[]): Promise<void> {
  await setSetting(CUSTOM_EXERCISES_KEY, exercises);
}
