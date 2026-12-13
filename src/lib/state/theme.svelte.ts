/**
 * Light / dark appearance, shared by every screen.
 *
 * The resolved theme is written to `<html data-theme>`; `app.css` remaps the
 * design tokens for light mode. The chosen mode is mirrored into `localStorage`
 * so the inline boot script in `index.html` can paint the right theme before
 * the module graph loads (no flash).
 */
import { getSetting, setSetting } from '../db/settings';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_SETTING_KEY = 'themeMode';
export const THEME_STORAGE_KEY = 'habit-os-theme';

export const themeState = $state<{ mode: ThemeMode; resolved: ResolvedTheme }>({
  mode: 'dark',
  resolved: 'dark'
});

let systemWatcher: MediaQueryList | null = null;

function prefersLight(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: light)').matches;
}

function resolve(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return prefersLight() ? 'light' : 'dark';
  return mode;
}

export function applyTheme(mode: ThemeMode): void {
  const resolved = resolve(mode);
  themeState.mode = mode;
  themeState.resolved = resolved;

  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', resolved === 'light' ? '#f3f4f7' : '#09090b');

  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Private mode: the setting still persists in IndexedDB.
  }
}

function installSystemWatcher(): void {
  if (systemWatcher || typeof window === 'undefined' || !window.matchMedia) return;
  systemWatcher = window.matchMedia('(prefers-color-scheme: light)');
  systemWatcher.addEventListener('change', () => {
    if (themeState.mode === 'system') applyTheme('system');
  });
}

export async function loadTheme(): Promise<void> {
  installSystemWatcher();
  try {
    const stored = await getSetting<ThemeMode>(THEME_SETTING_KEY);
    applyTheme(stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'dark');
  } catch {
    applyTheme('dark');
  }
}

export async function setTheme(mode: ThemeMode): Promise<void> {
  applyTheme(mode);
  await setSetting(THEME_SETTING_KEY, mode);
}
