/**
 * Global 2× priority flags for the Today routine cards. Stored in the flat
 * `settings` store (`workoutPriority2x` / `stretchesPriority2x`), so no schema
 * migration is required. Missing keys mean "1×" (off).
 */
import { getSetting, setSetting } from '../db/settings';

export interface PriorityState {
  workout2x: boolean;
  stretches2x: boolean;
  loaded: boolean;
  error: string | null;
}

export const priorityState = $state<PriorityState>({
  workout2x: false,
  stretches2x: false,
  loaded: false,
  error: null
});

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export async function loadPriorities(): Promise<void> {
  try {
    const [workout, stretches] = await Promise.all([
      getSetting<boolean>('workoutPriority2x'),
      getSetting<boolean>('stretchesPriority2x')
    ]);
    priorityState.workout2x = workout === true;
    priorityState.stretches2x = stretches === true;
    priorityState.loaded = true;
    priorityState.error = null;
  } catch (cause) {
    priorityState.error = errorMessage(cause);
  }
}

export async function setWorkoutPriority2x(value: boolean): Promise<void> {
  priorityState.workout2x = value;
  await setSetting('workoutPriority2x', value);
}

export async function setStretchesPriority2x(value: boolean): Promise<void> {
  priorityState.stretches2x = value;
  await setSetting('stretchesPriority2x', value);
}
