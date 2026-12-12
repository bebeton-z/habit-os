/** UI state for the full-screen workout / stretch session overlay. */
interface SessionState {
  open: boolean;
  /** Exercise selected inside the overlay; `null` starts at the next incomplete one. */
  itemId: string | null;
}

export const sessionState = $state<SessionState>({
  open: false,
  itemId: null
});

export function openSession(itemId: string | null = null): void {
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
