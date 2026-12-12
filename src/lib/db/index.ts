import { openDB, type IDBPDatabase } from 'idb';
import { SLOT_ORDER } from '../habit-slots';
import { migrateDailyLogV4, migrateSettingsV4 } from './migrations';
import { DB_NAME, DB_VERSION, type HabitOSDB } from './schema';
import type { Habit } from './types';

let dbPromise: Promise<IDBPDatabase<HabitOSDB>> | null = null;

/**
 * Returns the single shared IndexedDB connection, opening it on first use.
 * All database access goes through `src/lib/db` repositories.
 *
 * Migrations:
 * - v1: initial stores.
 * - v2: habits get a manual `order` inside their time slot (backfilled by slot + name).
 * - v3: retire per-habit `goalTag` (purged) and drop the obsolete `activeGoalTag`
 *   filter setting. Weekly plan, goal history, custom exercises, and daily
 *   routines live in existing stores, so no new object stores are needed.
 * - v4: clean stretch architecture. Legacy Morning / Night stretch sub-groups are
 *   folded into the daily `Wake-up` / `Bedtime` routines; the weekly plan keeps
 *   only Workout + Post-workout stretches. Existing checked state is preserved.
 */
export function getDB(): Promise<IDBPDatabase<HabitOSDB>> {
  if (!dbPromise) {
    dbPromise = openDB<HabitOSDB>(DB_NAME, DB_VERSION, {
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          db.createObjectStore('habits', { keyPath: 'id' });
          db.createObjectStore('dailyLogs', { keyPath: 'date' });

          const threads = db.createObjectStore('threads', { keyPath: 'threadId' });
          threads.createIndex('by-updatedAt', 'updatedAt');

          const messages = db.createObjectStore('messages', { keyPath: 'messageId' });
          messages.createIndex('by-thread', 'threadId');
          messages.createIndex('by-status', 'status');
          messages.createIndex('by-thread-time', ['threadId', 'timestamp']);

          db.createObjectStore('settings', { keyPath: 'key' });
        }

        if (oldVersion >= 1 && oldVersion < 2) {
          const store = tx.objectStore('habits');
          const habits = await store.getAll();
          habits.sort((a, b) => {
            const slotDiff = SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
            return slotDiff !== 0 ? slotDiff : a.name.localeCompare(b.name);
          });
          for (const [index, habit] of habits.entries()) {
            if (habit.order === undefined) {
              await store.put({ ...habit, order: index });
            }
          }
        }

        if (oldVersion < 3) {
          const store = tx.objectStore('habits');
          const habits = await store.getAll();
          for (const habit of habits) {
            const legacy = habit as Habit & { goalTag?: string };
            if (legacy.goalTag !== undefined) {
              const cleaned: Habit = {
                id: legacy.id,
                name: legacy.name,
                type: legacy.type,
                target: legacy.target,
                slot: legacy.slot,
                active: legacy.active,
                order: legacy.order
              };
              await store.put(cleaned);
            }
          }
          await tx.objectStore('settings').delete('activeGoalTag');
        }

        if (oldVersion >= 1 && oldVersion < 4) {
          const settings = tx.objectStore('settings');
          const planEntry = await settings.get('weeklyPlan');
          const fixedEntry = await settings.get('dailyFixedStretches');
          if (planEntry !== undefined) {
            const migrated = migrateSettingsV4(planEntry.value, fixedEntry?.value);
            await settings.put({ key: 'weeklyPlan', value: migrated.weeklyPlan });
            await settings.put({
              key: 'dailyFixedStretches',
              value: migrated.dailyFixedStretches
            });
          }

          const logs = tx.objectStore('dailyLogs');
          const stored = await logs.getAll();
          for (const log of stored) {
            const migrated = migrateDailyLogV4(log) as typeof log;
            await logs.put(migrated);
          }
        }
      },
      blocked() {
        console.warn('[db] Upgrade blocked by another open tab or window.');
      },
      blocking() {
        console.warn('[db] This tab is blocking a newer database version; closing connection.');
        void (async () => {
          const db = await dbPromise;
          db?.close();
          dbPromise = null;
        })();
      },
      terminated() {
        dbPromise = null;
      }
    });
  }

  return dbPromise;
}
