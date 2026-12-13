/**
 * Backup validation and restore.
 *
 * Shared by the manual `Import Backup (JSON)` picker and `Restore from Drive`.
 * The backup is validated in full before anything is written, then applied in a
 * single IndexedDB transaction so a malformed file can never half-replace local
 * data. A manually typed Gemini API key is preserved when the file omits it.
 */
import { getDB } from '../db/index';
import { toPlain } from '../db/plain';
import { DB_VERSION } from '../db/schema';
import { getAllSettings } from '../db/settings';
import type { DailyLog, Habit, HabitSlot, HabitType, Message, Thread } from '../db/types';
import type { FullBackup } from './export';
import { notifyLocalDataChange } from './write-beacon';

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

function fail(detail: string): never {
  throw new BackupValidationError(detail);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const HABIT_TYPES: readonly HabitType[] = ['check', 'counter', 'avoid'];
const HABIT_SLOTS: readonly HabitSlot[] = ['morning', 'afternoon', 'night', 'any'];
const THREAD_TYPES = ['habits', 'body', 'weekly_brief'] as const;
const MESSAGE_ROLES = ['user', 'model'] as const;
const MESSAGE_STATUSES = ['sent', 'queued', 'retrying', 'failed'] as const;

function readHabit(value: unknown, index: number): Habit {
  if (!isRecord(value)) fail(`Habit ${index + 1} is not a valid record.`);

  const { id, name, type, slot } = value;
  if (typeof id !== 'string' || id.length === 0) fail(`Habit ${index + 1} has no id.`);
  if (typeof name !== 'string' || name.trim().length === 0) {
    fail(`Habit ${index + 1} has no name.`);
  }
  if (!HABIT_TYPES.includes(type as HabitType)) fail(`Habit ${index + 1} has an unknown type.`);
  if (!HABIT_SLOTS.includes(slot as HabitSlot)) fail(`Habit ${index + 1} has an unknown slot.`);

  const habit: Habit = {
    id,
    name: name.trim(),
    type: type as HabitType,
    slot: slot as HabitSlot,
    active: value.active !== false
  };
  if (typeof value.target === 'number' && Number.isFinite(value.target)) {
    habit.target = value.target;
  }
  if (typeof value.order === 'number' && Number.isFinite(value.order)) {
    habit.order = value.order;
  }
  if (value.priority === 2 || value.priority === 1) habit.priority = value.priority;

  return habit;
}

function readDailyLog(value: unknown, index: number): DailyLog {
  if (!isRecord(value)) fail(`Daily log ${index + 1} is not a valid record.`);

  const date = value.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    fail(`Daily log ${index + 1} has an invalid date.`);
  }
  if (!isRecord(value.habits)) fail(`Daily log ${date} has no habit values.`);
  if (!isRecord(value.body)) fail(`Daily log ${date} has no body values.`);

  const habits: Record<string, boolean | number> = {};
  for (const [habitId, raw] of Object.entries(value.habits)) {
    if (typeof raw === 'boolean' || (typeof raw === 'number' && Number.isFinite(raw))) {
      habits[habitId] = raw;
    } else {
      fail(`Daily log ${date} has an invalid value for one habit.`);
    }
  }

  // The nested body/routine shape is versioned app data; the fields that could
  // corrupt indexing (`date`, `habits`, `body`) are checked above.
  return { ...(value as unknown as DailyLog), date, habits };
}

function readThread(value: unknown, index: number): Thread {
  if (!isRecord(value)) fail(`Chat ${index + 1} is not a valid record.`);

  const { threadId, title } = value;
  if (typeof threadId !== 'string' || threadId.length === 0) {
    fail(`Chat ${index + 1} has no id.`);
  }
  if (!THREAD_TYPES.includes(value.type as (typeof THREAD_TYPES)[number])) {
    fail(`Chat ${index + 1} has an unknown type.`);
  }
  if (typeof title !== 'string') fail(`Chat ${index + 1} has no title.`);

  const now = Date.now();
  return {
    ...(value as unknown as Thread),
    threadId,
    type: value.type as Thread['type'],
    title,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : now,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : now
  };
}

function readMessage(value: unknown, index: number): Message {
  if (!isRecord(value)) fail(`Message ${index + 1} is not a valid record.`);

  const { messageId, threadId, content } = value;
  if (typeof messageId !== 'string' || messageId.length === 0) {
    fail(`Message ${index + 1} has no id.`);
  }
  if (typeof threadId !== 'string' || threadId.length === 0) {
    fail(`Message ${index + 1} has no chat reference.`);
  }
  if (!MESSAGE_ROLES.includes(value.role as (typeof MESSAGE_ROLES)[number])) {
    fail(`Message ${index + 1} has an unknown author.`);
  }
  if (typeof content !== 'string') fail(`Message ${index + 1} has no text.`);
  if (!MESSAGE_STATUSES.includes(value.status as (typeof MESSAGE_STATUSES)[number])) {
    fail(`Message ${index + 1} has an unknown status.`);
  }
  if (typeof value.timestamp !== 'number' || !Number.isFinite(value.timestamp)) {
    fail(`Message ${index + 1} has no timestamp.`);
  }

  return {
    ...(value as unknown as Message),
    messageId,
    threadId,
    role: value.role as Message['role'],
    content,
    status: value.status as Message['status'],
    retryCount: typeof value.retryCount === 'number' ? value.retryCount : 0,
    timestamp: value.timestamp
  };
}

/** Parses and validates a backup from text or an already-parsed object. */
export function parseBackupPayload(input: string | unknown): FullBackup {
  let raw: unknown = input;

  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown;
    } catch {
      fail('That file is not valid JSON.');
    }
  }

  if (!isRecord(raw)) fail('That file does not contain a backup.');
  if (raw.app !== 'habit-body-os') fail('That file is not a Habit OS backup.');
  if (typeof raw.schemaVersion === 'number' && raw.schemaVersion > DB_VERSION) {
    fail('This backup was created by a newer app version. Update the app first.');
  }

  if (!Array.isArray(raw.habits)) fail('The backup is missing its habit list.');
  if (!Array.isArray(raw.dailyLogs)) fail('The backup is missing its daily logs.');
  if (!Array.isArray(raw.threads)) fail('The backup is missing its chats.');
  if (!Array.isArray(raw.messages)) fail('The backup is missing its messages.');
  if (raw.settings !== undefined && !isRecord(raw.settings)) {
    fail('The backup settings are invalid.');
  }

  return {
    app: 'habit-body-os',
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : DB_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    habits: raw.habits.map(readHabit),
    dailyLogs: raw.dailyLogs.map(readDailyLog),
    threads: raw.threads.map(readThread),
    messages: raw.messages.map(readMessage),
    settings: isRecord(raw.settings) ? { ...raw.settings } : {}
  };
}

export interface ApplyBackupResult {
  habits: number;
  days: number;
  threads: number;
  messages: number;
  keptLocalApiKey: boolean;
}

/**
 * Replaces every local store with the backup contents in one transaction.
 * The local Gemini API key survives when the backup does not include one.
 */
export async function applyBackup(backup: FullBackup): Promise<ApplyBackupResult> {
  const db = await getDB();
  const localSettings = await getAllSettings();

  const settings: Record<string, unknown> = { ...backup.settings };
  const hasBackupKey = Object.prototype.hasOwnProperty.call(settings, 'geminiApiKey');
  const localKey = typeof localSettings.geminiApiKey === 'string' ? localSettings.geminiApiKey : '';
  const keptLocalApiKey = !hasBackupKey && localKey.length > 0;
  if (keptLocalApiKey) settings.geminiApiKey = localKey;
  if (!keptLocalApiKey && !hasBackupKey) delete settings.geminiApiKey;

  const tx = db.transaction(
    ['habits', 'dailyLogs', 'threads', 'messages', 'settings'],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('habits').clear(),
    tx.objectStore('dailyLogs').clear(),
    tx.objectStore('threads').clear(),
    tx.objectStore('messages').clear(),
    tx.objectStore('settings').clear()
  ]);

  for (const habit of backup.habits) await tx.objectStore('habits').put(toPlain(habit));
  for (const log of backup.dailyLogs) await tx.objectStore('dailyLogs').put(toPlain(log));
  for (const thread of backup.threads) await tx.objectStore('threads').put(toPlain(thread));
  for (const message of backup.messages) {
    await tx.objectStore('messages').put(toPlain(message));
  }
  for (const [key, value] of Object.entries(settings)) {
    await tx.objectStore('settings').put(toPlain({ key, value }));
  }

  await tx.done;
  notifyLocalDataChange();

  return {
    habits: backup.habits.length,
    days: backup.dailyLogs.length,
    threads: backup.threads.length,
    messages: backup.messages.length,
    keptLocalApiKey
  };
}

/** One-line summary used in the overwrite confirmation prompts. */
export function backupSummary(backup: FullBackup): string {
  const day = backup.exportedAt.slice(0, 10);
  return `${backup.habits.length} habits, ${backup.dailyLogs.length} logged days, ${backup.threads.length} chats (backed up ${day}).`;
}
