import { notifyLocalDataChange } from '../sync/write-beacon';
import { getDB } from './index';
import { toPlain } from './plain';

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await getDB();
  const entry = await db.get('settings', key);
  return entry?.value as T | undefined;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  const db = await getDB();
  await db.put('settings', toPlain({ key, value }));
  notifyLocalDataChange();
}

export async function getAllSettings(): Promise<Record<string, unknown>> {
  const db = await getDB();
  const entries = await db.getAll('settings');
  return Object.fromEntries(entries.map((entry) => [entry.key, entry.value]));
}

export async function deleteSetting(key: string): Promise<void> {
  const db = await getDB();
  await db.delete('settings', key);
  notifyLocalDataChange();
}
