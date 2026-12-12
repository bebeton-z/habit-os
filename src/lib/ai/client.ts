/**
 * Minimal Gemini REST client. Direct browser → Google request with the user's
 * own API key; nothing is proxied and nothing is logged.
 *
 * Request shape follows the model rules in AGENTS.md §6: no temperature/topK/
 * topP, the last turn is always `user`, and the thinking level comes from
 * `config.ts`. The API key travels in the `x-goog-api-key` header so it never
 * appears in a URL or an error message.
 */
import { GEMINI_API_BASE, GEMINI_MODEL, GEMINI_THINKING_LEVEL } from './config';

export type GeminiErrorKind =
  | 'missing-key'
  | 'invalid-key'
  | 'rate-limit'
  | 'unavailable'
  | 'network'
  | 'empty'
  | 'unknown';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

const ERROR_MESSAGES: Record<GeminiErrorKind, string> = {
  'missing-key': 'Add your Gemini API key in Settings to start chatting.',
  'invalid-key': 'Gemini rejected this API key. Open Settings and paste a valid key.',
  'rate-limit': 'Gemini is rate limiting requests right now. Wait a minute, then tap Retry.',
  unavailable: 'Gemini is unavailable right now. Tap Retry in a moment.',
  network: 'No connection to Gemini. Check your internet, then tap Retry.',
  empty: 'Gemini returned an empty answer. Tap Retry to ask again.',
  unknown: 'Gemini could not answer that. Tap Retry, or rephrase your message.'
};

export function geminiErrorMessage(kind: GeminiErrorKind): string {
  return ERROR_MESSAGES[kind];
}

export class GeminiRequestError extends Error {
  readonly kind: GeminiErrorKind;
  readonly retryable: boolean;

  constructor(kind: GeminiErrorKind, message: string = geminiErrorMessage(kind)) {
    super(message);
    this.name = 'GeminiRequestError';
    this.kind = kind;
    this.retryable = kind !== 'missing-key';
  }
}

interface GenerateContentResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
}

/**
 * A 400 can mean a bad key *or* a malformed request (wrong model, rejected
 * field). Read the payload so the user is told the truth instead of being sent
 * to Settings for a schema problem.
 */
async function classifyFailure(response: Response): Promise<GeminiRequestError> {
  const status = response.status;
  if (status === 429) return new GeminiRequestError('rate-limit');
  if (status >= 500) return new GeminiRequestError('unavailable');

  let detail = '';
  try {
    detail = (await response.text()).toLowerCase();
  } catch {
    detail = '';
  }
  const keyProblem =
    detail.includes('api key') ||
    detail.includes('api_key') ||
    detail.includes('unauthenticated') ||
    detail.includes('permission_denied');

  if (keyProblem || status === 401 || status === 403) {
    return new GeminiRequestError('invalid-key');
  }
  return new GeminiRequestError('unknown');
}

export interface GeminiRequest {
  apiKey: string;
  systemInstruction: string;
  turns: ChatTurn[];
}

/** Sends one typed conversation turn and returns the assistant text. */
export async function requestGeminiReply(request: GeminiRequest): Promise<string> {
  const apiKey = request.apiKey.trim();
  if (!apiKey) throw new GeminiRequestError('missing-key');

  const turns = request.turns.filter((turn) => turn.text.trim().length > 0);
  if (turns.length === 0 || turns[turns.length - 1]?.role !== 'user') {
    throw new GeminiRequestError('unknown', 'There is no new message to send.');
  }

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: request.systemInstruction }] },
    contents: turns.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] }))
  };
  if (GEMINI_THINKING_LEVEL) {
    body.generationConfig = { thinkingConfig: { thinkingLevel: GEMINI_THINKING_LEVEL } };
  }

  let response: Response;
  try {
    response = await fetch(`${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    });
  } catch {
    throw new GeminiRequestError('network');
  }

  if (!response.ok) throw await classifyFailure(response);

  let data: GenerateContentResponse;
  try {
    data = (await response.json()) as GenerateContentResponse;
  } catch {
    throw new GeminiRequestError('unknown');
  }

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new GeminiRequestError('empty');
  return text;
}

/** Turns any thrown value into a user-safe Gemini error. */
export function toGeminiError(cause: unknown): GeminiRequestError {
  if (cause instanceof GeminiRequestError) return cause;
  return new GeminiRequestError('unknown');
}
