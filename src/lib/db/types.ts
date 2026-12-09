/** Shared data-model types. Mirrors docs/SPEC.md §2. */

export type HabitType = 'check' | 'counter' | 'avoid';
export type HabitSlot = 'morning' | 'afternoon' | 'night' | 'any';

export interface Habit {
  id: string;
  name: string;
  type: HabitType;
  /** Required for `counter` habits; ignored for the other types. */
  target?: number;
  slot: HabitSlot;
  /** Freeform phase tag created by the user (e.g. "cut", "bulk"). */
  goalTag?: string;
  /** Archived habits keep `active: false`; data is never deleted. */
  active: boolean;
  /** Manual order inside the habit's time slot (ascending). */
  order?: number;
}

export type WakeState = 'heavy' | 'normal' | 'refreshed';

export interface DailyLogBody {
  /** 1–10 */
  energy?: number;
  /** 1–10 */
  focus?: number;
  /** 1–10 */
  stress?: number;
  sleepHours?: number;
  wakeState?: WakeState;
  /** Always stored in kilograms. */
  weight?: number;
}

export interface DailyLog {
  /** Local date key `YYYY-MM-DD`. */
  date: string;
  /** `avoid` habits default to `true`; `check` to `false`; `counter` to `0`. */
  habits: Record<string, boolean | number>;
  body: DailyLogBody;
}

export type ThreadType = 'habits' | 'body' | 'weekly_brief';

export interface Thread {
  threadId: string;
  parentId?: string;
  forkedFromMessageId?: string;
  type: ThreadType;
  title: string;
  rollingSummary?: string;
  createdAt: number;
  updatedAt: number;
}

export type MessageRole = 'user' | 'model';
export type MessageStatus = 'sent' | 'queued' | 'retrying' | 'failed';

export interface Message {
  messageId: string;
  threadId: string;
  role: MessageRole;
  content: string;
  /** Storage key for the temporary audio blob (voice notes). */
  audioBlobRef?: string;
  status: MessageStatus;
  retryCount: number;
  timestamp: number;
}

export interface SettingEntry {
  key: string;
  value: unknown;
}
