/**
 * Single source of truth for the AI model and request tuning.
 * Swapping the model only requires editing `GEMINI_MODEL` here.
 *
 * `gemini-3.5-flash-lite` ignores custom temperature/topK/topP and rejects
 * frequency/presence penalties, so those are never sent. The thinking level is
 * the only generation knob; set it to `null` if the API ever rejects it.
 */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_THINKING_LEVEL: 'minimal' | 'low' | 'high' | null = 'low';

/** Messages kept verbatim in every request (`rollingSummary` covers the rest). */
export const CONTEXT_MESSAGE_WINDOW = 8;

/** A thread folds older messages into its summary beyond this many messages. */
export const SUMMARY_TRIGGER_MESSAGES = 10;

/** Hard cap on a thread's `rollingSummary` so requests stay small. */
export const MAX_SUMMARY_CHARS = 1400;

/** Days of daily logs offered when a message clearly needs data. */
export const AUTO_CONTEXT_DAYS = 3;

/** Days of daily logs used for an explicit audit / weekly brief. */
export const AUDIT_CONTEXT_DAYS = 7;

/** Settings key holding the user's own Gemini API key (local only). */
export const AI_KEY_SETTING = 'geminiApiKey';
