/**
 * Shared date helpers. Daily logs are keyed by the local date `YYYY-MM-DD`;
 * never compute that string ad hoc elsewhere.
 */

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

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
