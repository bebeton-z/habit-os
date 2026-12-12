/**
 * Local-only AI configuration. The Gemini API key lives in the flat `settings`
 * store under `geminiApiKey`; it is never hardcoded, logged, or shown in the UI
 * after saving. Settings owns the editor; Chats only reads it.
 */
import { AI_KEY_SETTING } from '../ai/config';
import { getSetting, setSetting } from '../db/settings';

export interface AiState {
  apiKey: string;
  loaded: boolean;
  error: string | null;
}

export const aiState = $state<AiState>({
  apiKey: '',
  loaded: false,
  error: null
});

export function hasApiKey(): boolean {
  return aiState.apiKey.trim().length > 0;
}

export async function loadAiKey(): Promise<void> {
  try {
    const stored = await getSetting<string>(AI_KEY_SETTING);
    aiState.apiKey = typeof stored === 'string' ? stored.trim() : '';
    aiState.loaded = true;
    aiState.error = null;
  } catch (cause) {
    aiState.error = cause instanceof Error ? cause.message : String(cause);
    aiState.loaded = true;
  }
}

export async function saveAiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  await setSetting(AI_KEY_SETTING, trimmed);
  aiState.apiKey = trimmed;
  aiState.loaded = true;
  aiState.error = null;
}

export async function clearAiKey(): Promise<void> {
  await saveAiKey('');
}
