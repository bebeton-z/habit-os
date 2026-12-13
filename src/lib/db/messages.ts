import { notifyLocalDataChange } from '../sync/write-beacon';
import { getDB } from './index';
import { toPlain } from './plain';
import type { Message, MessageStatus } from './types';

/** Messages of one thread, oldest first. */
export async function listMessages(threadId: string): Promise<Message[]> {
  const db = await getDB();
  const messages = await db.getAllFromIndex('messages', 'by-thread', threadId);
  return messages.sort((a, b) => a.timestamp - b.timestamp);
}

export async function getMessage(messageId: string): Promise<Message | undefined> {
  const db = await getDB();
  return db.get('messages', messageId);
}

export async function saveMessage(message: Message): Promise<void> {
  const db = await getDB();
  await db.put('messages', toPlain(message));
  notifyLocalDataChange();
}

export async function updateMessageStatus(
  messageId: string,
  status: MessageStatus,
  retryCount?: number
): Promise<void> {
  const db = await getDB();
  const message = await db.get('messages', messageId);
  if (!message) return;
  await db.put('messages', toPlain({
    ...message,
    status,
    retryCount: retryCount ?? message.retryCount
  }));
  notifyLocalDataChange();
}

/** Queued messages in FIFO order (used by the offline outbox). */
export async function listQueuedMessages(): Promise<Message[]> {
  const db = await getDB();
  const messages = await db.getAllFromIndex('messages', 'by-status', 'queued');
  return messages.sort((a, b) => a.timestamp - b.timestamp);
}

/** Every stored message (used by the full JSON backup). */
export async function listAllMessages(): Promise<Message[]> {
  const db = await getDB();
  return db.getAll('messages');
}

/** Newest message of a thread, used for the list preview. */
export async function getLastMessage(threadId: string): Promise<Message | undefined> {
  const db = await getDB();
  const range = IDBKeyRange.bound(
    [threadId, Number.NEGATIVE_INFINITY],
    [threadId, Number.POSITIVE_INFINITY]
  );
  const cursor = await db
    .transaction('messages')
    .store.index('by-thread-time')
    .openCursor(range, 'prev');
  return cursor?.value;
}
