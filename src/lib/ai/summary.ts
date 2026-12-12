/**
 * Local, deterministic rolling summary. Called when a thread grows past
 * `SUMMARY_TRIGGER_MESSAGES`; older messages are folded into a compact digest
 * so each request keeps sending only the summary + the last few turns.
 *
 * No extra Gemini request is made (zero extra tokens, works offline); the
 * summary is extractive, not generative, which is enough for context recall.
 */
import type { Message } from '../db/types';
import { MAX_SUMMARY_CHARS } from './config';

function oneLine(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max).trimEnd();
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${trimmed.trimEnd()}…`;
}

/**
 * Rebuilds a summary from every message that falls outside the live window,
 * keeping the tail when the cap is reached.
 */
export function buildRollingSummary(existing: string | undefined, older: Message[]): string {
  const lines: string[] = [];
  const previous = existing?.trim();
  if (previous) lines.push(`Earlier context: ${oneLine(previous, 600)}`);

  for (const message of older) {
    if (message.role === 'user') {
      lines.push(`User asked: ${oneLine(message.content, 160)}`);
    } else {
      lines.push(`Coach answered: ${oneLine(message.content, 200)}`);
    }
  }

  let combined = lines.join('\n');
  while (combined.length > MAX_SUMMARY_CHARS && lines.length > 1) {
    lines.shift();
    combined = lines.join('\n');
  }
  if (combined.length > MAX_SUMMARY_CHARS) combined = oneLine(combined, MAX_SUMMARY_CHARS);
  return combined;
}
