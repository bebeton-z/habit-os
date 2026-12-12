/**
 * Chats rune state: threads, messages, the rolling summary, and the Gemini call.
 * Components never touch IndexedDB directly — everything goes through the
 * repositories in `lib/db` and this module.
 *
 * Offline behavior in this milestone is intentionally minimal (the full FIFO
 * outbox is M12): a message typed offline is persisted as `queued`, nothing is
 * deleted, and `resumeQueuedMessages()` retries the oldest queued message when
 * connectivity returns.
 */
import {
  GeminiRequestError,
  requestGeminiReply,
  toGeminiError,
  type ChatTurn
} from '../ai/client';
import { CONTEXT_MESSAGE_WINDOW, SUMMARY_TRIGGER_MESSAGES } from '../ai/config';
import { buildCoachContext } from '../ai/context';
import { buildSystemPrompt } from '../ai/prompts';
import { buildRollingSummary } from '../ai/summary';
import { listDailyLogs } from '../db/dailyLogs';
import { listGoalHistory } from '../db/goals';
import { listHabits } from '../db/habits';
import { getLastMessage, listMessages, saveMessage } from '../db/messages';
import { deleteThread as deleteThreadRecord, listThreads, saveThread } from '../db/threads';
import type { Message, MessageStatus, Thread, ThreadType } from '../db/types';
import { aiState, hasApiKey, loadAiKey } from './ai.svelte';

export const THREAD_TYPE_LABELS: Record<ThreadType, string> = {
  habits: 'Habits',
  body: 'Body',
  weekly_brief: 'Weekly Brief'
};

export const THREAD_TYPE_DESCRIPTIONS: Record<ThreadType, string> = {
  habits: 'Habit adherence, streaks, and friction. No body data.',
  body: 'Workouts, stretches, sleep, energy, and weight. No habit values.',
  weekly_brief: 'The last 7 days of habits and body together.'
};

export const DEFAULT_THREAD_TITLES: Record<ThreadType, string> = {
  habits: 'Habits chat',
  body: 'Body chat',
  weekly_brief: 'Weekly Brief'
};

export interface ChatsState {
  threads: Thread[];
  /** Last message preview per thread id. */
  previews: Record<string, string>;
  activeThreadId: string | null;
  messages: Message[];
  loadingThreads: boolean;
  loadingMessages: boolean;
  loaded: boolean;
  sending: boolean;
  error: string | null;
  /** True when the error can only be fixed in Settings. */
  needsKey: boolean;
  /** User message that a Retry button should resend. */
  retryMessageId: string | null;
}

export const chatsState = $state<ChatsState>({
  threads: [],
  previews: {},
  activeThreadId: null,
  messages: [],
  loadingThreads: true,
  loadingMessages: false,
  loaded: false,
  sending: false,
  error: null,
  needsKey: false,
  retryMessageId: null
});

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function compact(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

/** Strips Markdown markers so thread previews stay clean text. */
function plainPreview(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^[>\-*+]\s+/gm, '')
    .replace(/^\d+[.)]\s+/gm, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function defaultTitle(type: ThreadType): string {
  return DEFAULT_THREAD_TITLES[type];
}

export function activeThread(): Thread | null {
  if (!chatsState.activeThreadId) return null;
  return chatsState.threads.find((thread) => thread.threadId === chatsState.activeThreadId) ?? null;
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

async function refreshThreads(): Promise<void> {
  const threads = await listThreads();
  const entries = await Promise.all(
    threads.map(async (thread) => {
      const last = await getLastMessage(thread.threadId);
      return [thread.threadId, last ? compact(plainPreview(last.content), 90) : ''] as const;
    })
  );
  chatsState.threads = threads;
  chatsState.previews = Object.fromEntries(entries);
}

export async function loadChats(): Promise<void> {
  chatsState.loadingThreads = chatsState.threads.length === 0;
  chatsState.loaded = false;
  try {
    await loadAiKey();
    await refreshThreads();

    const active = chatsState.activeThreadId;
    if (active && !chatsState.threads.some((thread) => thread.threadId === active)) {
      chatsState.activeThreadId = null;
      chatsState.messages = [];
    } else if (active) {
      chatsState.loadingMessages = true;
      chatsState.messages = await listMessages(active);
    }
  } catch (cause) {
    chatsState.error = errorMessage(cause);
  } finally {
    chatsState.loadingThreads = false;
    chatsState.loadingMessages = false;
    chatsState.loaded = true;
  }
}

export async function openThread(threadId: string): Promise<void> {
  chatsState.error = null;
  chatsState.needsKey = false;
  chatsState.retryMessageId = null;
  chatsState.activeThreadId = threadId;
  chatsState.loadingMessages = true;
  try {
    chatsState.messages = await listMessages(threadId);
  } catch (cause) {
    chatsState.error = errorMessage(cause);
    chatsState.messages = [];
  } finally {
    chatsState.loadingMessages = false;
  }
}

export function closeThread(): void {
  chatsState.activeThreadId = null;
  chatsState.messages = [];
  chatsState.error = null;
  chatsState.needsKey = false;
  chatsState.retryMessageId = null;
}

export async function createThread(type: ThreadType): Promise<Thread | null> {
  const now = Date.now();
  const thread: Thread = {
    threadId: crypto.randomUUID(),
    type,
    title: defaultTitle(type),
    createdAt: now,
    updatedAt: now
  };

  try {
    await saveThread(thread);
    await refreshThreads();
    chatsState.activeThreadId = thread.threadId;
    chatsState.messages = [];
    chatsState.error = null;
    chatsState.needsKey = false;
    chatsState.retryMessageId = null;
    return thread;
  } catch (cause) {
    chatsState.error = errorMessage(cause);
    return null;
  }
}

export async function renameThread(threadId: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) return;
  const thread = chatsState.threads.find((entry) => entry.threadId === threadId);
  if (!thread) return;

  try {
    thread.title = compact(trimmed, 60);
    thread.updatedAt = Date.now();
    await saveThread(thread);
    await refreshThreads();
  } catch (cause) {
    chatsState.error = errorMessage(cause);
  }
}

export async function removeThread(threadId: string): Promise<void> {
  try {
    await deleteThreadRecord(threadId);
    if (chatsState.activeThreadId === threadId) closeThread();
    await refreshThreads();
  } catch (cause) {
    chatsState.error = errorMessage(cause);
  }
}

async function maybeAutoTitle(thread: Thread, text: string, titleHint?: string): Promise<void> {
  if (thread.title !== defaultTitle(thread.type)) return;
  const userMessages = chatsState.messages.filter((message) => message.role === 'user');
  if (userMessages.length !== 1) return;

  thread.title = compact(titleHint?.trim() || text, 48);
  thread.updatedAt = Date.now();
  await saveThread(thread);
}

/** Only sent (or the message being retried) turns enter the request. */
function buildTurns(messages: Message[], pendingId: string): ChatTurn[] {
  const usable = messages.filter(
    (message) =>
      message.status === 'sent' ||
      message.status === 'retrying' ||
      message.messageId === pendingId
  );

  const turns: ChatTurn[] = [];
  for (const message of usable.slice(-CONTEXT_MESSAGE_WINDOW)) {
    const last = turns[turns.length - 1];
    if (last && last.role === message.role) {
      last.text = `${last.text}\n\n${message.content}`;
    } else {
      turns.push({ role: message.role, text: message.content });
    }
  }

  // The Gemini model requires the request to start with the user and, most
  // importantly, to end with a user turn.
  while (turns[0]?.role === 'model') turns.shift();
  while (turns.length > 0 && turns[turns.length - 1]?.role !== 'user') turns.pop();
  return turns;
}

function summarizeThread(thread: Thread, messages: Message[]): string | null {
  const sent = messages.filter((message) => message.status === 'sent');
  if (sent.length <= SUMMARY_TRIGGER_MESSAGES) return null;

  const recent = sent.slice(-CONTEXT_MESSAGE_WINDOW);
  const older = sent.slice(0, sent.length - recent.length);
  const summary = buildRollingSummary(thread.rollingSummary, older);
  return summary.trim() ? summary : null;
}

async function deliver(
  thread: Thread,
  userMessage: Message,
  text: string,
  audit: boolean
): Promise<void> {
  if (!hasApiKey()) throw new GeminiRequestError('missing-key');

  const [habits, logs, goals] = await Promise.all([
    listHabits(),
    listDailyLogs(),
    listGoalHistory()
  ]);

  const context = buildCoachContext({
    type: thread.type,
    text,
    audit,
    habits,
    logs,
    goals
  });
  const systemInstruction = buildSystemPrompt({
    type: thread.type,
    context,
    summary: thread.rollingSummary
  });
  const turns = buildTurns(chatsState.messages, userMessage.messageId);

  const reply = await requestGeminiReply({
    apiKey: aiState.apiKey,
    systemInstruction,
    turns
  });

  const modelMessage: Message = {
    messageId: crypto.randomUUID(),
    threadId: thread.threadId,
    role: 'model',
    content: reply,
    status: 'sent',
    retryCount: 0,
    timestamp: Date.now()
  };

  chatsState.messages = [...chatsState.messages, modelMessage];
  await saveMessage(modelMessage);

  const summary = summarizeThread(thread, chatsState.messages);
  thread.updatedAt = Date.now();
  if (summary) thread.rollingSummary = summary;
  await saveThread(thread);

  await refreshThreads();
  chatsState.error = null;
  chatsState.needsKey = false;
  chatsState.retryMessageId = null;
}

async function applySendError(
  thread: Thread,
  message: Message,
  error: GeminiRequestError
): Promise<void> {
  const status: MessageStatus = error.kind === 'network' ? 'queued' : 'failed';
  const updated: Message = { ...message, status, retryCount: message.retryCount + 1 };

  chatsState.messages = chatsState.messages.map((entry) =>
    entry.messageId === message.messageId ? updated : entry
  );
  try {
    await saveMessage(updated);
    thread.updatedAt = Date.now();
    await saveThread(thread);
    await refreshThreads();
  } catch (cause) {
    chatsState.error = errorMessage(cause);
    return;
  }

  chatsState.error = error.message;
  chatsState.needsKey = error.kind === 'invalid-key' || error.kind === 'missing-key';
  chatsState.retryMessageId = updated.messageId;
}

function looksLikeAudit(text: string): boolean {
  return /audit my week|last 7 days|past 7 days|review my/i.test(text);
}

/** Persists the user message, then asks Gemini for the reply. */
export async function sendMessage(text: string, audit = false, titleHint?: string): Promise<void> {
  const thread = activeThread();
  const trimmed = text.trim();
  if (!thread || !trimmed || chatsState.sending) return;

  const online = isOnline();
  const message: Message = {
    messageId: crypto.randomUUID(),
    threadId: thread.threadId,
    role: 'user',
    content: trimmed,
    status: online ? 'sent' : 'queued',
    retryCount: 0,
    timestamp: Date.now()
  };

  chatsState.error = null;
  chatsState.needsKey = false;
  chatsState.retryMessageId = null;
  chatsState.messages = [...chatsState.messages, message];
  chatsState.sending = true;

  try {
    await saveMessage(message);
    await maybeAutoTitle(thread, trimmed, titleHint);
    await refreshThreads();

    if (!online) {
      chatsState.error =
        'You are offline. Your message is saved on this device; it sends when you reconnect or tap Retry.';
      chatsState.retryMessageId = message.messageId;
      return;
    }

    await deliver(thread, message, trimmed, audit);
  } catch (cause) {
    await applySendError(thread, message, toGeminiError(cause));
  } finally {
    chatsState.sending = false;
  }
}

export async function retryMessage(messageId: string): Promise<void> {
  const thread = activeThread();
  if (!thread || chatsState.sending) return;

  const target = chatsState.messages.find((message) => message.messageId === messageId);
  if (!target || target.role !== 'user') return;

  if (!hasApiKey()) {
    chatsState.error = 'Add your Gemini API key in Settings to start chatting.';
    chatsState.needsKey = true;
    return;
  }

  if (!isOnline()) {
    chatsState.error = 'You are still offline. Reconnect, then tap Retry.';
    chatsState.retryMessageId = messageId;
    return;
  }

  const retrying: Message = {
    ...target,
    status: 'retrying',
    retryCount: target.retryCount + 1
  };
  chatsState.messages = chatsState.messages.map((message) =>
    message.messageId === messageId ? retrying : message
  );
  chatsState.error = null;
  chatsState.needsKey = false;
  chatsState.retryMessageId = null;
  chatsState.sending = true;

  try {
    await saveMessage(retrying);
    await deliver(thread, retrying, retrying.content, looksLikeAudit(retrying.content));
  } catch (cause) {
    await applySendError(thread, retrying, toGeminiError(cause));
  } finally {
    chatsState.sending = false;
  }
}

/** Sends the oldest queued message of the active thread (called when online). */
export async function resumeQueuedMessages(): Promise<void> {
  if (!chatsState.activeThreadId || chatsState.sending || !hasApiKey()) return;
  const queued = chatsState.messages.find(
    (message) => message.role === 'user' && message.status === 'queued'
  );
  if (queued) await retryMessage(queued.messageId);
}
