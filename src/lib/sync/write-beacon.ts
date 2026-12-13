/**
 * Local-write beacon.
 *
 * Repositories call `notifyLocalDataChange()` after every successful IndexedDB
 * write. Background workers (currently the Drive sync) subscribe here instead of
 * importing the repositories, which keeps this module dependency-free and avoids
 * import cycles between `lib/db` and `lib/sync`.
 */
export type LocalWriteListener = () => void;

const listeners = new Set<LocalWriteListener>();

/** Registers a listener; returns an unsubscribe function. */
export function onLocalDataChange(listener: LocalWriteListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Marks local data as changed. Synchronous and cheap, so repositories can call
 * it on every write without slowing the UI down.
 */
export function notifyLocalDataChange(): void {
  if (listeners.size === 0) return;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // A broken listener must never block or fail a local write.
    }
  }
}
