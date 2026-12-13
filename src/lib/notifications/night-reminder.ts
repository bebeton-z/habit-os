/**
 * Local 10:00 PM night check-in reminder.
 *
 * This is a page-side scheduler: it fires while the app is open (including when
 * it returns to the foreground) and shows the notification through the service
 * worker registration. A PWA cannot guarantee timers while it is fully closed,
 * so the reminder never claims to be a true background alarm.
 */
import { NIGHT_START_HOUR } from '../checkin-window';
import { todayKey } from '../date';
import { getDailyLog } from '../db/dailyLogs';
import type { DailyLog } from '../db/types';

const FIRE_KEY_PREFIX = 'habit-os.night-reminder.';

export type ReminderOutcome =
  | 'sent'
  | 'disabled'
  | 'unsupported'
  | 'not-granted'
  | 'not-due'
  | 'already-sent'
  | 'complete'
  | 'failed';

/** A night check-in counts as done once stress and weight are stored. */
export function nightCheckinComplete(log: DailyLog | undefined): boolean {
  return log?.body.stress !== undefined && log?.body.weight !== undefined;
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, ms);
    void promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

function reminderUrl(): string {
  return typeof location === 'undefined' ? '/' : location.href.split('#')[0] ?? '/';
}

export async function showNightReminder(): Promise<boolean> {
  if (!('Notification' in window)) return false;

  const options: NotificationOptions = {
    body: 'Log stress and weight, then close any pending habits.',
    tag: 'night-checkin-reminder',
    data: { url: reminderUrl() }
  };
  const title = '10:00 PM Night Check-in';

  if ('serviceWorker' in navigator) {
    const registration =
      (await navigator.serviceWorker.getRegistration()) ??
      (await withTimeout(navigator.serviceWorker.ready, 1500));
    if (registration) {
      try {
        await registration.showNotification(title, options);
        return true;
      } catch {
        // Fall through to the page constructor when the platform rejects it.
      }
    }
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

function alreadySent(dateKey: string): boolean {
  try {
    return localStorage.getItem(`${FIRE_KEY_PREFIX}${dateKey}`) !== null;
  } catch {
    return false;
  }
}

function markSent(dateKey: string): void {
  try {
    localStorage.setItem(`${FIRE_KEY_PREFIX}${dateKey}`, String(Date.now()));
  } catch {
    // Private mode: the reminder may repeat, which is harmless.
  }
}

/**
 * Sends at most one reminder per day, only between 22:00 and midnight, and only
 * while the night check-in is still missing. Safe to call on every tick.
 */
export async function runNightReminderTick(
  enabled: boolean,
  now: Date = new Date()
): Promise<ReminderOutcome> {
  if (!enabled) return 'disabled';
  if (notificationPermission() === 'unsupported') return 'unsupported';
  if (Notification.permission !== 'granted') return 'not-granted';

  const hour = now.getHours();
  if (hour < NIGHT_START_HOUR) return 'not-due';

  const dateKey = todayKey(now);
  if (alreadySent(dateKey)) return 'already-sent';

  const log = await getDailyLog(dateKey);
  if (nightCheckinComplete(log)) return 'complete';

  const shown = await showNightReminder();
  if (!shown) return 'failed';
  markSent(dateKey);
  return 'sent';
}
