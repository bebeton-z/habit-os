import { notifyLocalDataChange } from '../sync/write-beacon';
import { getDB } from './index';
import { toPlain } from './plain';
import type { Thread } from './types';

/** Most recently updated first. */
export async function listThreads(): Promise<Thread[]> {
  const db = await getDB();
  const threads = await db.getAll('threads');
  return threads.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getThread(threadId: string): Promise<Thread | undefined> {
  const db = await getDB();
  return db.get('threads', threadId);
}

export async function saveThread(thread: Thread): Promise<void> {
  const db = await getDB();
  await db.put('threads', toPlain(thread));
  notifyLocalDataChange();
}

/**
 * Deletes a thread and every message inside it in one transaction.
 * Habits, daily logs, and goals are never touched.
 */
export async function deleteThread(threadId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['threads', 'messages'], 'readwrite');
  await tx.objectStore('threads').delete(threadId);

  let cursor = await tx.objectStore('messages').index('by-thread').openCursor(threadId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }

  await tx.done;
  notifyLocalDataChange();
}
