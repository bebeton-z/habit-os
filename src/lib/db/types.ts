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
  /** Archived habits keep `active: false`; data is never deleted. */
  active: boolean;
  /** Manual order inside the habit's time slot (ascending). */
  order?: number;
  /** Daily completion weight: `2` counts twice toward the completion ring. */
  priority?: 1 | 2;
}

export type WakeState = 'heavy' | 'normal' | 'refreshed';

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

/** How an exercise set is measured. */
export type ExerciseMode = 'reps' | 'time';

export type RoutineBlockKind = 'single' | 'superset';

export interface ExerciseItem {
  itemId: string;
  /** Links to the bundled or custom exercise catalog; custom entries may omit it. */
  exerciseId?: string;
  name: string;
  sets: number;
  /** Tracking mode; legacy items fall back to `durationSec !== undefined`. */
  mode?: ExerciseMode;
  /** Rep-based work. */
  reps?: number;
  /** Timed work. */
  durationSec?: number;
  restSec: number;
  /** `null` means bodyweight; `undefined` only on legacy items. */
  weightKg?: number | null;
}

/** One logged set, appended in execution order to a block's `setLogs`. */
export interface SetLogEntry {
  /** 1-based set number for the block item. */
  setNumber: number;
  /** Item this set belongs to (needed for superset blocks and Undo). */
  itemId: string;
  /** Catalog link, kept per set so superset entries stay independently traceable. */
  exerciseId?: string;
  /** Prescribed reps for the set (`null` for timed work). */
  reps: number | null;
  /** Reps actually performed; `null` for timed work. */
  actualReps?: number | null;
  targetDurationSec: number | null;
  /** Measured seconds (timer) or `null` when logged without a stopwatch. */
  actualDurationSec: number | null;
  restSec: number;
  weightKg: number | null;
  completedAt: number;
}

export interface RoutineBlock {
  blockId: string;
  kind: RoutineBlockKind;
  /** A `superset` block holds 2+ items; a `single` block normally holds one. */
  items: ExerciseItem[];
  /** Check-off map, only used inside a daily log clone. */
  checked?: Record<string, boolean>;
  /** Granular per-set history for a daily clone; never set on templates. */
  setLogs?: SetLogEntry[];
}

/** Fixed daily routines that render inside the Stretches total on every date. */
export interface DailyFixedStretches {
  wakeUp: RoutineBlock[];
  bedtime: RoutineBlock[];
}

/** One-day set progress for routines, stored inside the daily log. */
export interface RoutineSetProgress {
  workout: number;
  stretches: number;
}

export type CompletionWeight = 1 | 2;

/** Weights captured when a day was scored, so past percentages never shift. */
export interface CompletionWeights {
  habits: Record<string, CompletionWeight>;
  /** Present only when that section was scheduled on the day. */
  workout?: CompletionWeight;
  stretches?: CompletionWeight;
}

/** Immutable completion snapshot persisted inside `dailyLogs[date]`. */
export interface CompletionSnapshot {
  /** Integer 0–100. */
  pct: number;
  totalWeight: number;
  weights: CompletionWeights;
  updatedAt: number;
}

export type DailySetGroup = 'workout' | 'wakeUp' | 'postWorkout' | 'bedtime';

/**
 * Silent, granular per-exercise record for a single day. Kept for future AI
 * analysis; never rendered raw in the UI.
 */
export interface DailySetEntry {
  itemId: string;
  blockId: string;
  exerciseId?: string;
  name: string;
  section: 'workout' | 'stretches';
  group: DailySetGroup;
  mode: ExerciseMode;
  targetSets: number;
  completedSets: number;
  reps: number | null;
  durationSec: number | null;
  restSec: number;
  weightKg: number | null;
  firstLoggedAt: number | null;
  lastLoggedAt: number | null;
  /** True when the user skipped this exercise for the day. */
  skipped?: boolean;
  completionPct: number;
}

/** Silent, granular habit record for a single day. */
export interface DailyHabitEntry {
  habitId: string;
  name: string;
  type: HabitType;
  target: number | null;
  priority: CompletionWeight;
  value: boolean | number;
  complete: boolean;
  loggedAt: number | null;
  completionPct: number;
}

/** A weekday template (and the shape of a cloned daily routine). */
export interface DayTemplate {
  workout: RoutineBlock[];
  /** Post-workout stretches; daily Wake-up / Bedtime live in `DailyFixedStretches`. */
  stretches: RoutineBlock[];
}

export type WeeklyPlan = Record<Weekday, DayTemplate>;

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
  /** Lazy one-time clone of the weekday template; independent afterwards. */
  routine?: DayTemplate;
  /** Fixed daily Wake-up / Bedtime stretches cloned once from settings. */
  fixedStretches?: DailyFixedStretches;
  /** Sets completed per section for this date, independent of block checks. */
  setProgress?: RoutineSetProgress;
  /** Exercises skipped for this date; they leave today's progress untouched. */
  skippedItems?: string[];
  /** Freeform note, editable on any date. */
  note?: string;
}

export interface DailyLog {
  /** Local date key `YYYY-MM-DD`. */
  date: string;
  /** `avoid` habits default to `true`; `check` to `false`; `counter` to `0`. */
  habits: Record<string, boolean | number>;
  body: DailyLogBody;
  /** Frozen completion percentage + weights captured for this date. */
  completion?: CompletionSnapshot;
  /** Granular habit history for this date (silent AI-ready detail). */
  habitEntries?: Record<string, DailyHabitEntry>;
  /** Granular per-exercise set history for this date (silent AI-ready detail). */
  setEntries?: Record<string, DailySetEntry>;
  /** Last time anything on this date changed. */
  updatedAt?: number;
}

export type GoalKind = 'physique' | 'general';

export interface GoalEntry {
  goalId: string;
  kind: GoalKind;
  text: string;
  /** Local date key `YYYY-MM-DD`. */
  effectiveFrom: string;
  createdAt: number;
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
