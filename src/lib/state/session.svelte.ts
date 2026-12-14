/** UI state for the full-screen workout / stretch session overlay. */
import type { SessionScope } from './body.svelte';

interface SessionState {
  open: boolean;
  /** Workout and stretch sessions are fully separate. */
  scope: SessionScope;
  /** Exercise selected inside the overlay; `null` starts at the next incomplete one. */
  itemId: string | null;
}

export const sessionState = $state<SessionState>({
  open: false,
  scope: 'workout',
  itemId: null
});

export function openSession(scope: SessionScope, itemId: string | null = null): void {
  sessionState.scope = scope;
  sessionState.itemId = itemId;
  sessionState.open = true;
}

export function selectSessionItem(itemId: string): void {
  sessionState.itemId = itemId;
}

export function closeSession(): void {
  sessionState.open = false;
  sessionState.itemId = null;
}
