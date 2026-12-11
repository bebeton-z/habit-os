import { normalizeFixedStretches } from '../routine';
import type { DailyFixedStretches } from './types';
import { getSetting, setSetting } from './settings';

const FIXED_STRETCHES_KEY = 'dailyFixedStretches';

/** Fixed Wake-up / Bedtime routines that render inside Stretches every day. */
export async function getDailyFixedStretches(): Promise<DailyFixedStretches> {
  return normalizeFixedStretches(await getSetting<unknown>(FIXED_STRETCHES_KEY));
}

export async function saveDailyFixedStretches(value: DailyFixedStretches): Promise<void> {
  await setSetting(FIXED_STRETCHES_KEY, value);
}
