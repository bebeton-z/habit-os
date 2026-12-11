/**
 * Shared date helpers. Daily logs are keyed by the local date `YYYY-MM-DD`;
 * never compute that string ad hoc elsewhere.
 */

import type { Weekday } from './db/types';

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday'
};

export const WEEKDAY_SHORT_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun'
};

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function parseDateKey(key: string): Date {
  const match = DATE_KEY_PATTERN.exec(key);
  if (!match) {
    throw new Error(`Invalid date key: "${key}" (expected YYYY-MM-DD).`);
  }
  const year = Number(match[1]!);
  const month = Number(match[2]!);
  const day = Number(match[3]!);
  return new Date(year, month - 1, day);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function addDaysToKey(key: string, days: number): string {
  return toDateKey(addDays(parseDateKey(key), days));
}

/** ISO 8601 week: Monday is the first day of the week. */
export function startOfWeekKey(date: Date = new Date()): string {
  const mondayOffset = (date.getDay() + 6) % 7;
  return toDateKey(addDays(date, -mondayOffset));
}

/** Fixed weekday key for a local date key; `mon` is the first day. */
export function weekdayOfKey(key: string): Weekday {
  const weekday = WEEKDAYS[(parseDateKey(key).getDay() + 6) % 7];
  if (!weekday) throw new Error(`Cannot resolve weekday for "${key}".`);
  return weekday;
}

/** Compact label, e.g. "Dec 9". */
export function formatShortDateKey(key: string, locale = 'en-US'): string {
  return parseDateKey(key).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric'
  });
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatDateKey(key: string, locale = 'en-US'): string {
  return parseDateKey(key).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

/** Header format, e.g. "Wednesday, December 9". */
export function formatHeaderDateKey(key: string, locale = 'en-US'): string {
  return parseDateKey(key).toLocaleDateString(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

/** Compact weekday format used today, e.g. "Fri, Dec 11". */
export function formatWeekdayDateKey(key: string, locale = 'en-US'): string {
  return parseDateKey(key).toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}
