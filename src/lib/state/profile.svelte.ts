/**
 * Local display name shown in the Today greeting. Stored in the flat `settings`
 * store under `userName`; the default is only a starting value, editable in
 * Settings, so no user data is hardcoded into the UI.
 */
import { getSetting, setSetting } from '../db/settings';

export const DEFAULT_USER_NAME = 'Jaasiel';

export interface ProfileState {
  name: string;
  loaded: boolean;
  error: string | null;
}

export const profileState = $state<ProfileState>({
  name: DEFAULT_USER_NAME,
  loaded: false,
  error: null
});

export async function loadProfile(): Promise<void> {
  try {
    const stored = await getSetting<string>('userName');
    const trimmed = typeof stored === 'string' ? stored.trim() : '';
    profileState.name = trimmed || DEFAULT_USER_NAME;
    profileState.loaded = true;
    profileState.error = null;
  } catch (cause) {
    profileState.error = cause instanceof Error ? cause.message : String(cause);
  }
}

export async function setUserName(name: string): Promise<void> {
  const trimmed = name.trim() || DEFAULT_USER_NAME;
  profileState.name = trimmed;
  await setSetting('userName', trimmed);
}
