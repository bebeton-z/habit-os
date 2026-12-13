/**
 * Google Drive sync preferences and status.
 *
 * `settings.driveSyncUrl` holds the user's Apps Script Web App URL; it is stored
 * locally like every other setting and also travels inside the backup so a
 * restored device can keep syncing.
 *
 * `armed` protects the remote file: background uploads only start after the user
 * explicitly taps `Sync Now` (or restores from Drive) for that URL. Without it,
 * pasting a fresh URL and waiting 15 seconds could silently overwrite an existing
 * Drive backup with an empty local database.
 */
import { getSetting, setSetting } from '../db/settings';

export const DRIVE_SYNC_URL_KEY = 'driveSyncUrl';
export const DRIVE_SYNC_ARMED_KEY = 'driveSyncArmed';

export type DriveSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface DriveState {
  /** Apps Script Web App URL (empty when not configured). */
  url: string;
  status: DriveSyncStatus;
  /** Session-only: the last successful upload time. Never persisted. */
  lastSyncedAt: number | null;
  /** Short, human-readable error kept out of the main UI flow. */
  message: string | null;
  loaded: boolean;
  /** Whether background uploads may run for the current URL. */
  armed: boolean;
}

export const driveState = $state<DriveState>({
  url: '',
  status: 'idle',
  lastSyncedAt: null,
  message: null,
  loaded: false,
  armed: false
});

export async function loadDriveSyncSettings(): Promise<void> {
  try {
    const [storedUrl, storedArmed] = await Promise.all([
      getSetting<string>(DRIVE_SYNC_URL_KEY),
      getSetting<boolean>(DRIVE_SYNC_ARMED_KEY)
    ]);
    const url = typeof storedUrl === 'string' ? storedUrl.trim() : '';
    driveState.url = url;
    driveState.armed = url.length > 0 && storedArmed === true;
    driveState.loaded = true;
  } catch (cause) {
    driveState.message = cause instanceof Error ? cause.message : String(cause);
    driveState.loaded = true;
  }
}

/**
 * Saves the Apps Script URL. A changed URL disarms background uploads until the
 * user confirms the target with `Sync Now`, so an existing Drive file is never
 * replaced by accident.
 */
export async function saveDriveSyncUrl(url: string): Promise<void> {
  const trimmed = url.trim();
  const changed = trimmed !== driveState.url;

  await setSetting(DRIVE_SYNC_URL_KEY, trimmed);
  if (changed) await setSetting(DRIVE_SYNC_ARMED_KEY, false);

  driveState.url = trimmed;
  if (changed) {
    driveState.armed = false;
    driveState.status = 'idle';
    driveState.lastSyncedAt = null;
    driveState.message = null;
  }
}

/** Allows debounced background uploads for the current URL. */
export async function armDriveSync(): Promise<void> {
  if (driveState.armed) return;
  driveState.armed = true;
  try {
    await setSetting(DRIVE_SYNC_ARMED_KEY, true);
  } catch {
    // The in-memory flag is enough for this session; the next explicit sync
    // retries the persisted flag.
  }
}

/**
 * Stops background uploads without forgetting the URL. Used after a manual file
 * import so a foreign backup cannot start uploading to a Drive account until the
 * user explicitly taps `Sync Now` on this device.
 */
export async function disarmDriveSync(): Promise<void> {
  driveState.armed = false;
  driveState.status = 'idle';
  driveState.lastSyncedAt = null;
  try {
    await setSetting(DRIVE_SYNC_ARMED_KEY, false);
  } catch {
    // Nothing else to do: the in-memory flag already blocks uploads.
  }
}
