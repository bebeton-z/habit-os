/**
 * Builds the compact, human-readable digest that is injected into the system
 * instruction. Nothing here is ever rendered raw in the UI.
 *
 * Rules:
 * - Normal casual messages get no digest at all (keeps requests lightweight).
 * - A digest is added only when the message clearly asks for data analysis or
 *   when a quick audit chip is tapped.
 * - Thread-type isolation is preserved: Habits threads never receive body
 *   metrics, Body threads never receive habit log values, and Weekly Brief
 *   threads receive both.
 * - `goalHistory` is added only when the user asks about goals (or in a
 *   Weekly Brief audit), per docs/SPEC.md §4.
 */
import { addDaysToKey, formatDateKey, formatWeekdayDateKey, todayKey } from '../date';
import type {
  DailyLog,
  DailySetEntry,
  DailySetGroup,
  GoalEntry,
  GoalKind,
  Habit,
  ThreadType
} from '../db/types';
import { habitLogStats, habitTargetValue } from '../habit-score';
import { AUDIT_CONTEXT_DAYS, AUTO_CONTEXT_DAYS } from './config';

const DATA_HINTS = [
  'audit',
  'review',
  'analy',
  'summar',
  'assess',
  'evaluate',
  'compare',
  'trend',
  'progress',
  'consistent',
  'consistenc',
  'streak',
  'adherence',
  'pattern',
  'correlat',
  'this week',
  'last week',
  'past week',
  'last 7',
  'past 7',
  'yesterday',
  'today',
  'how am i',
  'how did i',
  'how have i',
  'what should i',
  'missed',
  'skipped',
  'numbers',
  'data',
  'log',
  'logs',
  'workout',
  'workouts',
  'exercise',
  'exercises',
  'stretch',
  'stretching',
  'sets',
  'reps',
  'gym',
  'sleep',
  'energy',
  'focus',
  'stress',
  'weight',
  'kg',
  'body',
  'recovery',
  'habit',
  'habits',
  'routine'
];

const GOAL_HINTS = ['goal', 'goals', 'target', 'physique', 'aim', 'objective', 'body fat', 'lose', 'gain'];

const GROUP_ORDER: DailySetGroup[] = ['workout', 'wakeUp', 'postWorkout', 'bedtime'];

const GROUP_LABELS: Record<DailySetGroup, string> = {
  workout: 'Workout',
  wakeUp: 'Stretch · Wake-up',
  postWorkout: 'Stretch · Post-workout',
  bedtime: 'Stretch · Bedtime'
};

const MAX_SET_LINES_PER_DAY = 8;

function includesHint(text: string, hints: string[]): boolean {
  const normalized = text.toLowerCase();
  return hints.some((hint) => normalized.includes(hint));
}

/** Whether this message needs the user's stored records at all. */
export function needsDataContext(type: ThreadType, text: string, audit: boolean): boolean {
  if (type === 'weekly_brief') return true;
  if (audit) return true;
  return includesHint(text, DATA_HINTS);
}

export function wantsGoalContext(text: string): boolean {
  return includesHint(text, GOAL_HINTS);
}

function habitValueLabel(habit: Habit, value: boolean | number | undefined): string {
  if (habit.type === 'avoid') return value === false ? 'relapse' : 'clean';
  if (habit.type === 'counter') return `${Number(value ?? 0)}/${habitTargetValue(habit)}`;
  return value === true ? 'done' : 'not done';
}

function habitDayLine(log: DailyLog, habits: Habit[]): string | null {
  const parts: string[] = [];
  const seen = new Set<string>();

  for (const habit of habits) {
    if (log.habits[habit.id] === undefined) continue;
    seen.add(habit.id);
    parts.push(`${habit.name}: ${habitValueLabel(habit, log.habits[habit.id])}`);
  }

  for (const entry of Object.values(log.habitEntries ?? {})) {
    if (seen.has(entry.habitId)) continue;
    const value =
      entry.type === 'counter'
        ? `${Number(entry.value)}/${entry.target ?? 1}`
        : entry.type === 'avoid'
          ? entry.complete
            ? 'clean'
            : 'relapse'
          : entry.complete
            ? 'done'
            : 'not done';
    parts.push(`${entry.name}: ${value}`);
  }

  if (parts.length === 0) return null;
  const stats = habitLogStats(habits, log.habits);
  const ratio = stats.total > 0 ? ` — ${stats.done}/${stats.total} complete` : '';
  return `- ${formatWeekdayDateKey(log.date)}${ratio}: ${parts.join(' · ')}`;
}

function setEntryText(entry: DailySetEntry): string {
  const volume = entry.mode === 'time' ? `${entry.durationSec ?? 0} s` : `${entry.reps ?? 0} reps`;
  const load =
    typeof entry.weightKg === 'number' && Number.isFinite(entry.weightKg)
      ? ` at ${entry.weightKg} kg`
      : entry.mode === 'reps'
        ? ' bodyweight'
        : '';
  return `${entry.name} ${entry.completedSets}/${entry.targetSets} × ${volume}${load}`;
}

function setEntryLines(log: DailyLog): string[] {
  const entries = Object.values(log.setEntries ?? {});
  if (entries.length === 0) return [];

  const lines: string[] = [];
  let shown = 0;
  let remaining = 0;

  for (const group of GROUP_ORDER) {
    const groupEntries = entries.filter((entry) => entry.group === group);
    if (groupEntries.length === 0) continue;

    const room = MAX_SET_LINES_PER_DAY - shown;
    if (room <= 0) {
      remaining += groupEntries.length;
      continue;
    }

    const visible = groupEntries.slice(0, room);
    remaining += groupEntries.length - visible.length;
    shown += visible.length;
    lines.push(`  ${GROUP_LABELS[group]}: ${visible.map(setEntryText).join('; ')}`);
  }

  if (remaining > 0) lines.push(`  (+${remaining} more tracked items logged)`);
  return lines;
}

function bodyDayLine(log: DailyLog): string {
  const metrics: string[] = [];
  if (typeof log.body.weight === 'number') metrics.push(`weight ${log.body.weight} kg`);
  if (typeof log.body.energy === 'number') metrics.push(`energy ${log.body.energy}/10`);
  if (typeof log.body.focus === 'number') metrics.push(`focus ${log.body.focus}/10`);
  if (typeof log.body.stress === 'number') metrics.push(`stress ${log.body.stress}/10`);
  if (typeof log.body.sleepHours === 'number') metrics.push(`sleep ${log.body.sleepHours} h`);
  if (log.body.wakeState) metrics.push(`woke ${log.body.wakeState}`);
  if (typeof log.completion?.pct === 'number') metrics.push(`plan completion ${log.completion.pct}%`);

  const detail = metrics.length > 0 ? metrics.join(' · ') : 'no check-in recorded';
  return `- ${formatWeekdayDateKey(log.date)}: ${detail}`;
}

function latestGoals(goals: GoalEntry[]): Array<{ kind: GoalKind; entry: GoalEntry }> {
  const result: Array<{ kind: GoalKind; entry: GoalEntry }> = [];
  for (const kind of ['physique', 'general'] as const) {
    const entries = goals.filter((goal) => goal.kind === kind);
    const latest = entries.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
    if (latest) result.push({ kind, entry: latest });
  }
  return result;
}

export interface CoachContextInput {
  type: ThreadType;
  text: string;
  audit: boolean;
  habits: Habit[];
  logs: DailyLog[];
  goals: GoalEntry[];
  today?: string;
}

/**
 * Returns the digest text, or `null` when the message is casual and needs no
 * stored data.
 */
export function buildCoachContext(input: CoachContextInput): string | null {
  if (!needsDataContext(input.type, input.text, input.audit)) return null;

  const today = input.today ?? todayKey();
  const days = input.audit || input.type === 'weekly_brief' ? AUDIT_CONTEXT_DAYS : AUTO_CONTEXT_DAYS;
  const from = addDaysToKey(today, -(days - 1));
  const logs = input.logs
    .filter((log) => log.date >= from && log.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const habits = input.habits;

  const sections: string[] = [];
  sections.push(
    input.audit || input.type === 'weekly_brief'
      ? `PRIVATE LOCAL RECORD — last ${days} days. Today is ${formatDateKey(today)}.`
      : `PRIVATE LOCAL RECORD — recent ${days} days. Today is ${formatDateKey(today)}.`
  );

  if (input.type === 'habits' || input.type === 'weekly_brief') {
    const activeHabits = habits.filter((habit) => habit.active);
    const priority = activeHabits.filter((habit) => habit.priority === 2);
    const config = activeHabits.map((habit) => {
      const type =
        habit.type === 'counter'
          ? `counter, target ${habitTargetValue(habit)}`
          : habit.type === 'avoid'
            ? 'avoid (clean unless a relapse is logged)'
            : 'check';
      const weight = habit.priority === 2 ? ', ×2 weight' : '';
      return `${habit.name} (${type}${weight})`;
    });

    sections.push(
      activeHabits.length > 0
        ? `Active habits:\n${config.map((line) => `- ${line}`).join('\n')}`
        : 'Active habits: none configured.'
    );
    if (priority.length > 0) {
      sections.push(`Double-weight habits: ${priority.map((habit) => habit.name).join(', ')}.`);
    }

    const habitLines = logs
      .map((log) => habitDayLine(log, habits))
      .filter((line): line is string => line !== null);
    sections.push(
      habitLines.length > 0
        ? `Daily habit results (newest first):\n${habitLines.join('\n')}`
        : 'Daily habit results: no habit values logged in this window.'
    );
  }

  if (input.type === 'body' || input.type === 'weekly_brief') {
    const priority = habits.filter((habit) => habit.active && habit.priority === 2);
    if (input.type === 'body' && priority.length > 0) {
      sections.push(
        `Double-weight habit names used by the completion score: ${priority
          .map((habit) => habit.name)
          .join(', ')}.`
      );
    }

    const bodyLogs = logs.filter(
      (log) =>
        Object.keys(log.body).length > 0 ||
        (log.setEntries && Object.keys(log.setEntries).length > 0)
    );
    if (bodyLogs.length === 0) {
      sections.push('Daily body & training log: no check-ins or workouts recorded in this window.');
    } else {
      const bodyLines: string[] = [];
      for (const log of bodyLogs) {
        bodyLines.push(bodyDayLine(log));
        bodyLines.push(...setEntryLines(log));
      }
      sections.push(`Daily body & training log (newest first; weight in kg):\n${bodyLines.join('\n')}`);
    }

    const weights = logs
      .filter((log) => typeof log.body.weight === 'number')
      .sort((a, b) => a.date.localeCompare(b.date));
    const first = weights[0];
    const last = weights[weights.length - 1];
    if (first && last) {
      if (first.date === last.date) {
        sections.push(`Weight: ${last.body.weight} kg on ${formatWeekdayDateKey(last.date)}.`);
      } else {
        const delta = (last.body.weight ?? 0) - (first.body.weight ?? 0);
        const sign = delta > 0 ? '+' : '';
        sections.push(
          `Weight trend: ${first.body.weight} kg on ${formatWeekdayDateKey(first.date)} → ${last.body.weight} kg on ${formatWeekdayDateKey(last.date)} (${sign}${delta.toFixed(1)} kg).`
        );
      }
    }
  }

  if (input.type === 'weekly_brief' || wantsGoalContext(input.text)) {
    const goals = latestGoals(input.goals);
    if (goals.length > 0) {
      sections.push(
        `Goals (latest dated entry per kind):\n${goals
          .map(
            ({ kind, entry }) =>
              `- ${kind === 'physique' ? 'Physique' : 'General'} (since ${formatDateKey(entry.effectiveFrom)}): ${entry.text}`
          )
          .join('\n')}`
      );
    }
  }

  return sections.join('\n\n');
}
