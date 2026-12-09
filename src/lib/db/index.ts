import { openDB, type IDBPDatabase } from 'idb';
import { SLOT_ORDER } from '../habit-slots';
import { DB_NAME, DB_VERSION, type HabitOSDB } from './schema';

let dbPromise: Promise<IDBPDatabase<HabitOSDB>> | null = null;

/**
 * Returns the single shared IndexedDB connection, opening it on first use.
 * All database access goes through `src/lib/db` repositories.
 *
 * Migrations:
 * - v1: initial stores.
 * - v2: habits get a manual `order` inside their time slot (backfilled by slot + name).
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
