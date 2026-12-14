/**
 * Persisted "Voice Start" preference and the single SpeechRecognition
 * lifecycle. The overlay only reports a phrase; this module owns start/stop,
 * permission errors, and automatic restart while the user keeps it on.
 */
import { getSetting, setSetting } from '../db/settings';
import {
  createSpeechRecognizer,
  isSpeechSupported,
  matchesVoiceTrigger,
  type SpeechRecognizer,
  type SpeechResultEventLike
} from '../voice/speech';

const VOICE_SETTING_KEY = 'voiceStartEnabled';

export interface VoiceState {
  /** User toggle inside the session overlay. */
  enabled: boolean;
  supported: boolean;
  listening: boolean;
  error: string | null;
  loaded: boolean;
}

export const voiceState = $state<VoiceState>({
  enabled: false,
  supported: false,
  listening: false,
  error: null,
  loaded: false
});

let recognizer: SpeechRecognizer | null = null;
let triggerHandler: (() => void) | null = null;
let wantListening = false;
let fatalError = false;
let restartTimer: ReturnType<typeof setTimeout> | null = null;

function clearRestart(): void {
  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
}

function stopWithError(message: string): void {
  fatalError = true;
  wantListening = false;
  voiceState.listening = false;
  voiceState.error = message;
  clearRestart();
}

function scheduleRestart(): void {
  clearRestart();
  restartTimer = setTimeout(() => {
    restartTimer = null;
    if (!wantListening || !recognizer) return;
    try {
      recognizer.start();
    } catch {
      stopWithError('Voice Start stopped. Turn the switch off and on to try again.');
    }
  }, 350);
}

function handleResult(event: SpeechResultEventLike): void {
  const from = Math.max(0, Math.min(event.resultIndex, event.results.length));
  for (let index = from; index < event.results.length; index += 1) {
    const transcript = event.results[index]?.[0]?.transcript;
    if (transcript && matchesVoiceTrigger(transcript)) {
      triggerHandler?.();
      return;
    }
  }
}

function ensureRecognizer(): SpeechRecognizer | null {
  if (recognizer) return recognizer;
  recognizer = createSpeechRecognizer();
  if (!recognizer) return null;

  recognizer.onstart = () => {
    voiceState.listening = true;
    voiceState.error = null;
  };
  recognizer.onend = () => {
    voiceState.listening = false;
    if (!wantListening || fatalError) return;
    scheduleRestart();
  };
  recognizer.onerror = (event) => {
    const reason = event.error;
    if (reason === 'aborted' || reason === 'no-speech') return;
    if (reason === 'not-allowed' || reason === 'service-not-allowed') {
      stopWithError('Microphone access is blocked. Allow it in Chrome to use Voice Start.');
      return;
    }
    if (reason === 'network') {
      stopWithError('Voice Start needs a network connection.');
      return;
    }
    if (reason === 'audio-capture') {
      stopWithError('No microphone was found on this device.');
      return;
    }
    stopWithError('Voice Start stopped. Turn the switch off and on to try again.');
  };
  recognizer.onresult = (event) => handleResult(event);
  return recognizer;
}

/** Loads the persisted preference; unsupported browsers stay off. */
export async function loadVoicePrefs(): Promise<void> {
  voiceState.supported = isSpeechSupported();
  try {
    const stored = await getSetting<boolean>(VOICE_SETTING_KEY);
    voiceState.enabled = voiceState.supported && stored === true;
  } catch {
    voiceState.enabled = false;
  } finally {
    voiceState.loaded = true;
  }
}

/** Turns Voice Start on/off and persists the choice. */
export async function setVoiceEnabled(enabled: boolean): Promise<void> {
  if (enabled && !voiceState.supported) return;
  voiceState.enabled = enabled;
  voiceState.error = null;
  if (!enabled) stopVoiceListening();
  try {
    await setSetting(VOICE_SETTING_KEY, enabled);
  } catch {
    // The toggle is a local preference; a failed write must not break the session.
  }
}

/**
 * Starts listening while the overlay session is open. The handler runs once per
 * recognized trigger phrase.
 */
export function startVoiceListening(handler: () => void): void {
  if (!voiceState.enabled || !voiceState.supported) return;
  triggerHandler = handler;
  if (wantListening) return;

  wantListening = true;
  fatalError = false;
  voiceState.error = null;
  const instance = ensureRecognizer();
  if (!instance) return;
  try {
    instance.start();
    voiceState.listening = true;
  } catch {
    // Chrome throws when start() is called twice; the current run is enough.
  }
}

/** Stops listening and cancels any pending restart. */
export function stopVoiceListening(): void {
  wantListening = false;
  fatalError = false;
  triggerHandler = null;
  clearRestart();
  voiceState.listening = false;
  if (!recognizer) return;
  try {
    recognizer.stop();
  } catch {
    // Already stopped.
  }
}
