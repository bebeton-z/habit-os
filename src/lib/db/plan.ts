import { emptyWeeklyPlan, normalizeWeeklyPlan } from '../routine';
import { getSetting, setSetting } from './settings';
import type { WeeklyPlan } from './types';

/** Settings key holding the seven weekday templates. */
export const WEEKLY_PLAN_KEY = 'weeklyPlan';

/** Loads the weekly plan, always returning all seven weekday keys. */
export async function getWeeklyPlan(): Promise<WeeklyPlan> {
  const stored = await getSetting<unknown>(WEEKLY_PLAN_KEY);
  if (stored === undefined) return emptyWeeklyPlan();
  return normalizeWeeklyPlan(stored);
}

export async function saveWeeklyPlan(plan: WeeklyPlan): Promise<void> {
  await setSetting(WEEKLY_PLAN_KEY, plan);
}
