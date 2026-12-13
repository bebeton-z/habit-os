/**
 * Rune state + lifecycle for the 10:00 PM night check-in reminder.
 * The notification itself lives in `lib/notifications/night-reminder.ts`.
 */
import { getSetting, setSetting } from '../db/settings';
import {
  notificationPermission,
  runNightReminderTick,
  type ReminderOutcome
} from '../notifications/night-reminder';

export const NIGHT_REMINDER_SETTING_KEY = 'nightReminderEnabled';

export interface ReminderState {
  enabled: boolean;
  permission: NotificationPermission | 'unsupported';
  loaded: boolean;
  lastOutcome: ReminderOutcome | null;
  error: string | null;
}

export const reminderState = $state<ReminderState>({
  enabled: false,
  permission: 'default',
  loaded: false,
  lastOutcome: null,
  error: null
});

let installed = false;

function refreshPermission(): void {
  reminderState.permission = notificationPermission();
}

async function tick(): Promise<void> {
  const outcome = await runNightReminderTick(reminderState.enabled).catch(
    (): ReminderOutcome => 'failed'
  );
  reminderState.lastOutcome = outcome;
}

/** Starts the foreground scheduler + lifecycle hooks exactly once. */
export function installNightReminderWorker(): void {
  if (installed) return;
  installed = true;

  setInterval(() => {
    if (!reminderState.enabled) return;
    void tick();
  }, 30_000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    refreshPermission();
    if (!reminderState.enabled) return;
    void tick();
  });
}

export async function loadNightReminder(): Promise<void> {
  try {
    const stored = await getSetting<boolean>(NIGHT_REMINDER_SETTING_KEY);
    reminderState.enabled = stored === true;
  } catch (cause) {
    reminderState.error = cause instanceof Error ? cause.message : String(cause);
  } finally {
    refreshPermission();
    reminderState.loaded = true;
    installNightReminderWorker();
    if (reminderState.enabled) void tick();
  }
}

/**
 * Turns the reminder on or off. Enabling asks for notification permission in
 * the same tap (required by Chrome) and fails with a readable message otherwise.
 */
export async function setNightReminderEnabled(enabled: boolean): Promise<void> {
  reminderState.error = null;

  if (!enabled) {
    reminderState.enabled = false;
    await setSetting(NIGHT_REMINDER_SETTING_KEY, false);
    return;
  }

  refreshPermission();
  if (reminderState.permission === 'unsupported') {
    throw new Error('Notifications are not supported on this device.');
  }

  if (Notification.permission !== 'granted') {
    const permission = await Notification.requestPermission();
    refreshPermission();
    if (permission !== 'granted') {
      throw new Error(
        permission === 'denied'
          ? 'Notifications are blocked for this app. Allow them in Chrome site settings, then try again.'
          : 'Notification permission was not granted.'
      );
    }
  }

  reminderState.enabled = true;
  await setSetting(NIGHT_REMINDER_SETTING_KEY, true);
  installNightReminderWorker();
  await tick();
}

export function reminderPermissionLabel(): string {
  if (reminderState.permission === 'unsupported') return 'Not supported on this device';
  if (reminderState.permission === 'granted') return 'Notifications allowed';
  if (reminderState.permission === 'denied') return 'Blocked in Chrome site settings';
  return 'Permission will be requested';
}
