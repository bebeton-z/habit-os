import type { Exercise, ExerciseCategory } from '../data/exercises';
import type { ExerciseMode } from './types';
import { getSetting, setSetting } from './settings';

/** User-created exercises; bundled catalog entries are never stored here. */
export const CUSTOM_EXERCISES_KEY = 'customExercises';

function normalizeCategory(value: unknown): ExerciseCategory {
  return value === 'Gym' || value === 'Stretches' ? value : 'Home';
}

function normalizeMode(value: unknown, category: ExerciseCategory): ExerciseMode {
  if (value === 'reps' || value === 'time') return value;
  return category === 'Stretches' ? 'time' : 'reps';
}

function normalizeExercise(value: unknown): Exercise | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.exerciseId !== 'string' || typeof record.name !== 'string') return null;
  const category = normalizeCategory(record.category);

  return {
    exerciseId: record.exerciseId,
    name: record.name,
    category,
    equipment: typeof record.equipment === 'string' ? record.equipment : 'None',
    primaryMuscles: Array.isArray(record.primaryMuscles)
      ? record.primaryMuscles.filter((muscle): muscle is string => typeof muscle === 'string')
      : [],
    isCustom: true,
    hidden: record.hidden === true,
    mode: normalizeMode(record.mode, category),
    weightKg: typeof record.weightKg === 'number' ? record.weightKg : null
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

/** Permanently removes a custom exercise; past day references keep their own names. */
export async function deleteCustomExercise(exerciseId: string): Promise<void> {
  const existing = await listCustomExercises();
  await saveCustomExercises(existing.filter((exercise) => exercise.exerciseId !== exerciseId));
}

/** Hides or unhides a custom exercise without deleting any history. */
export async function setCustomExerciseHidden(
  exerciseId: string,
  hidden: boolean
): Promise<void> {
  const existing = await listCustomExercises();
  const index = existing.findIndex((exercise) => exercise.exerciseId === exerciseId);
  if (index < 0) return;
  const updated = existing.map((exercise, position) =>
    position === index ? { ...exercise, hidden } : exercise
  );
  await saveCustomExercises(updated);
}
