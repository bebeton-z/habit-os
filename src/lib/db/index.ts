import { openDB, type IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION, type HabitOSDB } from './schema';

let dbPromise: Promise<IDBPDatabase<HabitOSDB>> | null = null;

/**
 * Returns the single shared IndexedDB connection, opening it on first use.
 * All database access goes through `src/lib/db` repositories.
 */
export function getDB(): Promise<IDBPDatabase<HabitOSDB>> {
  if (!dbPromise) {
    dbPromise = openDB<HabitOSDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // v1 — initial schema.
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
