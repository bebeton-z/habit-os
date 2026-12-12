/** Rune-based UI state. One module so every screen reads the same state. */

export type Screen = 'today' | 'body' | 'stats' | 'chats' | 'settings';

export const appState = $state<{ screen: Screen; previous: Screen }>({
  screen: 'today',
  previous: 'today'
});

export function goTo(screen: Screen): void {
  if (screen !== appState.screen) appState.previous = appState.screen;
  appState.screen = screen;
}

/** Returns to the screen that opened Settings. */
export function goBack(): void {
  goTo(appState.previous);
}
