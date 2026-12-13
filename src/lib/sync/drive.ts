/**
 * Silent, non-blocking Google Drive sync through the user's Apps Script Web App.
 *
 * - Every local IndexedDB write bumps a revision; a sync is scheduled 15 s after
 *   the last write, and pending changes are also flushed on `visibilitychange`,
 *   `pagehide`, and `online`.
 * - Only one request runs at a time; data changed during a request stays dirty
 *   and is uploaded on the next pass.
 * - The full backup is the existing JSON export: API key excluded, no audio blobs
 *   are stored in IndexedDB (messages keep a reference string only), so the file
 *   only contains habits, logs, chats, and settings.
 * - A failure (offline, bad URL, Apps Script error) only changes the status
 *   indicator. Local data is never touched.
 */
import { armDriveSync, driveState } from '../state/drive.svelte';
import { buildFullBackup, type FullBackup } from './export';
import { parseBackupPayload } from './import';
import { onLocalDataChange } from './write-beacon';

/** Idle time after the last local write before an upload starts. */
export const DRIVE_SYNC_DELAY_MS = 15_000;

const REQUEST_TIMEOUT_MS = 20_000;

export interface DriveSyncResult {
  ok: boolean;
  message: string;
}

let installed = false;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Bumped on every local write. */
let revision = 0;
/** Highest revision known to exist on Google Drive. */
let syncedRevision = 0;
let inFlight: Promise<DriveSyncResult> | null = null;

function clearTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function schedule(): void {
  if (!driveState.url || !driveState.armed) return;
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    void performSync();
  }, DRIVE_SYNC_DELAY_MS);
}

/**
 * Registers the local-write listener and the lifecycle flush handlers. Safe to
 * call once from the app entry point; later calls do nothing.
 */
export function installDriveAutoSync(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  onLocalDataChange(() => {
    revision += 1;
    schedule();
  });

  const flush = (): void => {
    clearTimer();
    if (revision > syncedRevision) void performSync();
  };

  document.addEventListener('visibilitychange', flush);
  window.addEventListener('pagehide', flush);
  window.addEventListener('online', flush);
}

/**
 * Resumes a pending background upload after settings load on boot. Call once the
 * saved Drive URL/armed flag is available in `driveState`.
 */
export function resumeDriveSync(): void {
  if (revision > syncedRevision) schedule();
}

function timeoutSignal(): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return { signal: controller.signal, done: () => clearTimeout(timeout) };
}

function errorMessage(cause: unknown): string {
  if (cause instanceof DOMException && cause.name === 'AbortError') {
    return 'Sync timed out. Your data is still saved on this device.';
  }
  if (cause instanceof Error) return cause.message;
  return String(cause);
}

async function postBackup(url: string, backup: FullBackup): Promise<void> {
  const { signal, done } = timeoutSignal();
  try {
    const response = await fetch(url, {
      method: 'POST',
      // A plain string body sends `text/plain`, which keeps this a "simple"
      // request; Chrome then skips the CORS preflight Apps Script cannot answer.
      body: JSON.stringify(backup),
      cache: 'no-store',
      signal
    });
    if (!response.ok) {
      throw new Error(`Google Drive sync failed (${response.status}).`);
    }

    // Apps Script always answers with HTTP 200, so read its result payload.
    // A rejected save (permission, quota, script error) must not look "Synced".
    const text = await response.text();
    const payload = readRemotePayload(text);
    if (!payload) {
      throw new Error('Google Drive did not confirm the backup. Check the Web App deployment.');
    }
    if (payload.ok !== true) {
      throw new Error(readRemoteError(text) ?? 'Google Drive did not save the backup.');
    }
  } finally {
    done();
  }
}

async function performSync(): Promise<DriveSyncResult> {
  if (inFlight) return inFlight;

  const url = driveState.url.trim();
  if (!url) return { ok: false, message: 'Add your Apps Script URL first.' };
  if (!driveState.armed) return { ok: false, message: 'Sync is off until you tap Sync Now.' };
  if (revision <= syncedRevision) return { ok: true, message: 'Up to date' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    driveState.status = 'error';
    driveState.message = 'Offline — nothing was uploaded.';
    return { ok: false, message: driveState.message };
  }

  const target = revision;
  driveState.status = 'syncing';
  driveState.message = null;

  const request = (async (): Promise<DriveSyncResult> => {
    try {
      const backup = await buildFullBackup();
      await postBackup(url, backup);
      syncedRevision = Math.max(syncedRevision, target);
      driveState.status = 'synced';
      driveState.lastSyncedAt = Date.now();
      driveState.message = null;
      // A write that landed while this request was in flight stays dirty.
      if (revision > syncedRevision) schedule();
      return { ok: true, message: 'Synced' };
    } catch (cause) {
      driveState.status = 'error';
      driveState.message = errorMessage(cause);
      return { ok: false, message: driveState.message };
    } finally {
      inFlight = null;
    }
  })();

  inFlight = request;
  return request;
}

/**
 * Uploads now and enables background sync for the configured URL. This is the
 * only action (besides restoring) that arms automatic uploads, so a freshly
 * pasted URL cannot overwrite an existing Drive file by surprise.
 */
export async function syncNow(): Promise<DriveSyncResult> {
  clearTimer();
  if (!driveState.url.trim()) {
    return { ok: false, message: 'Add your Apps Script URL first.' };
  }

  await armDriveSync();

  // An explicit tap always uploads, even before the first scheduled revision.
  if (revision <= syncedRevision) revision = syncedRevision + 1;
  return performSync();
}

function readRemotePayload(text: string): Record<string, unknown> | null {
  try {
    const payload = JSON.parse(text) as unknown;
    return payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    // Not JSON: an authorization page or a proxy error.
    return null;
  }
}

function readRemoteError(text: string): string | null {
  const message = readRemotePayload(text)?.error;
  return typeof message === 'string' && message.length > 0 ? message : null;
}

/**
 * Downloads and validates the Drive backup. Throws a readable error when the
 * file is missing, the URL is wrong, or the content is not a Habit OS backup.
 */
export async function fetchDriveBackup(): Promise<FullBackup> {
  const url = driveState.url.trim();
  if (!url) throw new Error('Add your Apps Script URL first.');

  const { signal, done } = timeoutSignal();
  try {
    const response = await fetch(url, { method: 'GET', cache: 'no-store', signal });
    if (!response.ok) {
      throw new Error(`Could not read the Drive backup (${response.status}).`);
    }
    const text = await response.text();
    try {
      return parseBackupPayload(text);
    } catch (cause) {
      // The Apps Script returns `{ ok: false, error }` for a missing file or a
      // script problem; surface that instead of a generic "not a backup".
      throw new Error(readRemoteError(text) ?? errorMessage(cause));
    }
  } finally {
    done();
  }
}

/** Marks the current local revision as already present on Drive (after restore). */
export function markDriveInSync(): void {
  syncedRevision = revision;
  driveState.status = 'synced';
  driveState.lastSyncedAt = Date.now();
  driveState.message = null;
}
