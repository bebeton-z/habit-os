/**
 * Minimal Web Speech API wrapper for hands-free set triggers.
 *
 * Only feature detection and the trigger matching live here; the listening
 * lifecycle is owned by `lib/state/voice.svelte.ts` so the overlay stays in
 * sync with the persisted preference. Everything degrades silently when the
 * API is missing.
 */

export const VOICE_TRIGGER_PHRASES = ['start', 'go', 'next', 'done'] as const;

const TRIGGER_PATTERN = /\b(start|go|next|done)\b/i;

/** True when a recognized phrase contains one of the hands-free triggers. */
export function matchesVoiceTrigger(transcript: string): boolean {
  return TRIGGER_PATTERN.test(transcript);
}

interface SpeechAlternativeLike {
  transcript: string;
}

interface SpeechResultLike {
  readonly length: number;
  readonly [index: number]: SpeechAlternativeLike | undefined;
}

interface SpeechResultListLike {
  readonly length: number;
  readonly [index: number]: SpeechResultLike | undefined;
}

export interface SpeechResultEventLike {
  resultIndex: number;
  results: SpeechResultListLike;
}

export interface SpeechErrorEventLike {
  error: string;
}

export interface SpeechRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
}

type SpeechRecognizerConstructor = new () => SpeechRecognizer;

function recognizerConstructor(): SpeechRecognizerConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognizerConstructor;
    webkitSpeechRecognition?: SpeechRecognizerConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** Android Chrome exposes the API as `webkitSpeechRecognition`. */
export function isSpeechSupported(): boolean {
  return recognizerConstructor() !== null;
}

/** Builds a configured recognizer, or `null` when unsupported. */
export function createSpeechRecognizer(): SpeechRecognizer | null {
  const Constructor = recognizerConstructor();
  if (!Constructor) return null;
  const recognizer = new Constructor();
  recognizer.lang = 'en-US';
  recognizer.continuous = true;
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 1;
  return recognizer;
}
