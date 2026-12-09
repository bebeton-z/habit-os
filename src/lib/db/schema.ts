import type { DBSchema } from 'idb';
import type { DailyLog, Habit, Message, SettingEntry, Thread } from './types';

export const DB_NAME = 'habit_body_os';
export const DB_VERSION = 2;

/**
 * IndexedDB schema (v1). Every future data-model change must bump
 * `DB_VERSION` and add a migration branch in `src/lib/db/index.ts`.
 */
export interface HabitOSDB extends DBSchema {
  habits: {
    key: string;
    value: Habit;
  };
  dailyLogs: {
    key: string;
    value: DailyLog;
  };
  threads: {
    key: string;
    value: Thread;
    indexes: {
      'by-updatedAt': number;
    };
  };
  messages: {
    key: string;
    value: Message;
    indexes: {
      'by-thread': string;
      'by-status': string;
      'by-thread-time': [string, number];
    };
  };
  settings: {
    key: string;
    value: SettingEntry;
  };
}
