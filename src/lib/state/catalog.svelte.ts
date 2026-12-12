import { setCustomExerciseHidden } from '../db/customExercises';
import { listHiddenExerciseIds, saveHiddenExerciseIds } from '../db/exercisePrefs';

interface CatalogState {
  /** Ids hidden from the picker (built-in and custom). */
  hidden: string[];
  loaded: boolean;
  error: string | null;
}

export const catalogState = $state<CatalogState>({
  hidden: [],
  loaded: false,
  error: null
});

export function isExerciseHidden(exerciseId: string): boolean {
  return catalogState.hidden.includes(exerciseId);
}

export async function loadCatalogState(): Promise<void> {
  try {
    catalogState.hidden = await listHiddenExerciseIds();
    catalogState.loaded = true;
  } catch (cause) {
    catalogState.error = cause instanceof Error ? cause.message : String(cause);
  }
}

/** Hides or unhides an exercise; custom records also keep their own `hidden` flag. */
export async function setExerciseHidden(
  exerciseId: string,
  hidden: boolean,
  isCustom = false
): Promise<void> {
  const next = hidden
    ? [...catalogState.hidden, exerciseId]
    : catalogState.hidden.filter((id) => id !== exerciseId);

  catalogState.hidden = [...new Set(next)];
  await saveHiddenExerciseIds(catalogState.hidden);
  if (isCustom) await setCustomExerciseHidden(exerciseId, hidden);
}
