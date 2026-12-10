/**
 * Deep-copies values into plain objects/arrays before they are handed to
 * IndexedDB. Svelte 5 `$state` proxies are not structured-cloneable, so a raw
 * proxy passed to `put()`/`add()` throws
 * `Failed to execute 'put' on 'IDBObjectStore': #<Object> could not be cloned`.
 *
 * Every repository write funnels through `toPlain()` so callers can pass rune
 * state directly. Class instances (Blob, Date, typed arrays, …) are left as-is
 * because IndexedDB can store them and Svelte does not proxy them.
 */
export function toPlain<T>(value: T): T {
  return cloneValue(value, new WeakMap<object, unknown>()) as T;
}

function cloneValue(value: unknown, seen: WeakMap<object, unknown>): unknown {
  if (value === null || typeof value !== 'object') return value;

  const cached = seen.get(value);
  if (cached !== undefined) return cached;

  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(value, copy);
    for (const entry of value) copy.push(cloneValue(entry, seen));
    return copy;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  const copy: Record<string, unknown> = {};
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = cloneValue((value as Record<string, unknown>)[key], seen);
  }
  return copy;
}
