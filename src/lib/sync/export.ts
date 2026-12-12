/**
 * Local export helpers.
 *
 * - Granular CSV: one row per logged set, completed habit, or daily check-in,
 *   flattened for Python/pandas or an external LLM. Headers are stable.
 * - Full JSON backup: every local store in a single file. The Gemini API key is
 *   excluded unless the user explicitly asks for it (never by default).
 *
 * Both files are generated entirely on the device; nothing is uploaded.
 */
import { listDailyLogs } from '../db/dailyLogs';
import { listHabits } from '../db/habits';
import { listAllMessages } from '../db/messages';
import { listThreads } from '../db/threads';
import { getAllSettings } from '../db/settings';
import { DB_VERSION } from '../db/schema';
import type { DailyLog, Habit, Message, Thread } from '../db/types';
import { todayKey, weekdayOfKey, WEEKDAY_LABELS } from '../date';
import { groupLabel, itemMode, routineSources } from '../routine';

export const GRANULAR_CSV_HEADERS = [
  'date',
  'day_of_week',
  'completion_pct',
  'body_weight_kg',
  'record_type',
  'category',
  'name',
  'mode',
  'set_number',
  'target_sets',
  'reps',
  'target_duration_sec',
  'actual_duration_sec',
  'rest_sec',
  'load_kg',
  'value',
  'completed_at'
] as const;

type CsvValue = string | number | null;

interface GranularRow {
  date: string;
  day_of_week: string;
  completion_pct: CsvValue;
  body_weight_kg: CsvValue;
  record_type: 'set' | 'habit' | 'checkin';
  category: string;
  name: string;
  mode: string;
  set_number: CsvValue;
  target_sets: CsvValue;
  reps: CsvValue;
  target_duration_sec: CsvValue;
  actual_duration_sec: CsvValue;
  rest_sec: CsvValue;
  load_kg: CsvValue;
  value: CsvValue;
  completed_at: string;
}

function isoFromTimestamp(timestamp: number | null | undefined): string {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return '';
  return new Date(timestamp).toISOString();
}

function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function baseRow(log: DailyLog): Pick<
  GranularRow,
  | 'date'
  | 'day_of_week'
  | 'completion_pct'
  | 'body_weight_kg'
  | 'set_number'
  | 'target_sets'
  | 'reps'
  | 'target_duration_sec'
  | 'actual_duration_sec'
  | 'rest_sec'
  | 'load_kg'
  | 'mode'
  | 'value'
  | 'completed_at'
> {
  return {
    date: log.date,
    day_of_week: WEEKDAY_LABELS[weekdayOfKey(log.date)],
    completion_pct: log.completion?.pct ?? 0,
    body_weight_kg: typeof log.body.weight === 'number' ? log.body.weight : null,
    set_number: null,
    target_sets: null,
    reps: null,
    target_duration_sec: null,
    actual_duration_sec: null,
    rest_sec: null,
    load_kg: null,
    mode: '',
    value: null,
    completed_at: ''
  };
}

function setRows(log: DailyLog): GranularRow[] {
  const rows: GranularRow[] = [];
  for (const source of routineSources(log)) {
    for (const block of source.blocks) {
      const entries = block.setLogs ?? [];
      for (const entry of entries) {
        const item = block.items.find((candidate) => candidate.itemId === entry.itemId);
        const mode = item ? itemMode(item) : entry.targetDurationSec !== null ? 'time' : 'reps';
        rows.push({
          ...baseRow(log),
          record_type: 'set',
          category: groupLabel(source.group),
          name: item?.name ?? 'Exercise',
          mode,
          set_number: entry.setNumber,
          target_sets: item ? Math.max(1, Math.round(item.sets || 1)) : null,
          reps: entry.reps,
          target_duration_sec: entry.targetDurationSec,
          actual_duration_sec: entry.actualDurationSec,
          rest_sec: entry.restSec,
          load_kg: entry.weightKg,
          completed_at: isoFromTimestamp(entry.completedAt)
        });
      }
    }
  }
  return rows;
}

function habitRows(log: DailyLog, habitsById: Map<string, Habit>): GranularRow[] {
  const entries = log.habitEntries ?? {};
  const ids = Object.keys(entries).length > 0 ? Object.keys(entries) : Object.keys(log.habits);
  const rows: GranularRow[] = [];

  for (const habitId of ids) {
    const entry = entries[habitId];
    const habit = habitsById.get(habitId);
    const raw = entry?.value ?? log.habits[habitId];
    if (raw === undefined) continue;
    rows.push({
      ...baseRow(log),
      record_type: 'habit',
      category: 'Habits',
      name: entry?.name ?? habit?.name ?? 'Habit',
      mode: entry?.type ?? habit?.type ?? '',
      value: typeof raw === 'boolean' ? (raw ? 1 : 0) : raw,
      completed_at: isoFromTimestamp(entry?.loggedAt)
    });
  }

  return rows;
}

const CHECKIN_METRICS: { key: 'energy' | 'focus' | 'stress' | 'sleepHours' | 'wakeState' | 'weight'; label: string }[] =
  [
    { key: 'energy', label: 'Energy' },
    { key: 'focus', label: 'Focus' },
    { key: 'stress', label: 'Stress' },
    { key: 'sleepHours', label: 'Sleep hours' },
    { key: 'wakeState', label: 'Wake state' },
    { key: 'weight', label: 'Weight (kg)' }
  ];

function checkinRows(log: DailyLog): GranularRow[] {
  const rows: GranularRow[] = [];
  for (const metric of CHECKIN_METRICS) {
    const value = log.body[metric.key];
    if (value === undefined || value === null) continue;
    rows.push({
      ...baseRow(log),
      record_type: 'checkin',
      category: 'Check-in',
      name: metric.label,
      value: typeof value === 'number' ? value : String(value),
      completed_at: isoFromTimestamp(log.updatedAt)
    });
  }
  return rows;
}

/** Builds the granular CSV text (headers included, one line per record). */
export function buildGranularCsv(logs: DailyLog[], habits: Habit[]): string {
  const habitsById = new Map(habits.map((habit) => [habit.id, habit]));
  const rows: GranularRow[] = [];

  for (const log of logs) {
    rows.push(...setRows(log), ...habitRows(log, habitsById), ...checkinRows(log));
  }

  const lines = [GRANULAR_CSV_HEADERS.join(',')];
  for (const row of rows) {
    lines.push(GRANULAR_CSV_HEADERS.map((header) => csvCell(row[header])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Builds and downloads the granular CSV; returns the file name. */
export async function exportGranularCsv(): Promise<string> {
  const [logs, habits] = await Promise.all([listDailyLogs(), listHabits()]);
  logs.sort((a, b) => a.date.localeCompare(b.date));
  const filename = `habit-os-granular-export-${todayKey()}.csv`;
  download(filename, buildGranularCsv(logs, habits), 'text/csv;charset=utf-8');
  return filename;
}

export interface FullBackup {
  app: 'habit-body-os';
  schemaVersion: number;
  exportedAt: string;
  habits: Habit[];
  dailyLogs: DailyLog[];
  threads: Thread[];
  messages: Message[];
  /** Every settings key except `geminiApiKey`. */
  settings: Record<string, unknown>;
}

/** Reads every local store into one JSON-safe object (API key excluded). */
export async function buildFullBackup(): Promise<FullBackup> {
  const [habits, dailyLogs, threads, messages, settings] = await Promise.all([
    listHabits(),
    listDailyLogs(),
    listThreads(),
    listAllMessages(),
    getAllSettings()
  ]);

  const safeSettings: Record<string, unknown> = { ...settings };
  delete safeSettings.geminiApiKey;

  return {
    app: 'habit-body-os',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    habits,
    dailyLogs: dailyLogs.sort((a, b) => a.date.localeCompare(b.date)),
    threads,
    messages,
    settings: safeSettings
  };
}

/** Builds and downloads the full JSON backup; returns the file name. */
export async function exportFullBackup(): Promise<string> {
  const backup = await buildFullBackup();
  const filename = `habit-os-backup-${todayKey()}.json`;
  download(filename, JSON.stringify(backup, null, 2), 'application/json;charset=utf-8');
  return filename;
}
