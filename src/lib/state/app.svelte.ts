/** Rune-based UI state. One module so every screen reads the same state. */

export type Screen = 'today' | 'body' | 'stats' | 'chats' | 'settings';

export const appState = $state<{ screen: Screen }>({
  screen: 'today'
});

export function goTo(screen: Screen): void {
  appState.screen = screen;
}
