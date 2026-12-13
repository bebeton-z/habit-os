<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import StreakBadge from '../lib/components/StreakBadge.svelte';
  import ConsistencyHeatmap from '../lib/components/ConsistencyHeatmap.svelte';
  import WeightCurve from '../lib/components/WeightCurve.svelte';
  import {
    bodyState,
    loadBody,
    saveDayNote
  } from '../lib/state/body.svelte';
  import { computeStreak } from '../lib/state/today.svelte';
  import { goTo } from '../lib/state/app.svelte';
  import { addDaysToKey, formatDateKey, formatHeaderDateKey, todayKey } from '../lib/date';
  import { habitLogStats, isHabitValueComplete } from '../lib/habit-score';
  import { routineCompletion } from '../lib/routine';
  import type { DailyLog, Habit } from '../lib/db/types';

  type Tab = 'habits' | 'body';
  let tab = $state<Tab>('habits');

  let noteDateKey = $state<string | null>(null);
  let noteText = $state('');
  let noteModalOpen = $state(false);

  const activeHabits = $derived(bodyState.habits.filter((habit) => habit.active));
  const today = $derived(todayKey());
  const streak = $derived(computeStreak(bodyState.habits, bodyState.logs, today));
  const weekStart = $derived(addDaysToKey(today, -6));

  const weekLogs = $derived(bodyState.logs.filter((log) => log.date >= weekStart));
  const avgWeekPct = $derived.by(() => {
    const scored = weekLogs.filter((log) => typeof log.completion?.pct === 'number');
    if (scored.length === 0) return null;
    return Math.round(
      scored.reduce((sum, log) => sum + (log.completion?.pct ?? 0), 0) / scored.length
    );
  });

  /** Last `days` logs (today included) used by the body trend cards. */
  function recentLogs(days: number): DailyLog[] {
    const from = addDaysToKey(today, -(days - 1));
    return bodyState.logs.filter((log) => log.date >= from && log.date <= today);
  }

  interface Trend {
    label: string;
    value: number | null;
    max: number;
    unit: string;
    tone: string;
  }

  const bodyTrends = $derived.by((): Trend[] => {
    const logs = recentLogs(14);
    const average = (pick: (log: DailyLog) => number | undefined): number | null => {
      const values = logs.map(pick).filter((value): value is number => typeof value === 'number');
      if (values.length === 0) return null;
      return values.reduce((sum, value) => sum + value, 0) / values.length;
    };

    return [
      { label: 'Energy', value: average((log) => log.body.energy), max: 10, unit: '/10', tone: 'bg-amber-400' },
      { label: 'Focus', value: average((log) => log.body.focus), max: 10, unit: '/10', tone: 'bg-sky-400' },
      { label: 'Stress', value: average((log) => log.body.stress), max: 10, unit: '/10', tone: 'bg-rose-400' },
      {
        label: 'Sleep',
        value: average((log) => log.body.sleepHours),
        max: 9,
        unit: 'h',
        tone: 'bg-emerald-400'
      }
    ];
  });

  function habitDays(habit: Habit, days: number): { done: number; total: number } {
    const logs = recentLogs(days);
    let done = 0;
    for (const log of logs) {
      if (isHabitValueComplete(habit, log.habits[habit.id])) done += 1;
    }
    return { done, total: logs.length };
  }

  const habitBreakdown = $derived.by(() =>
    activeHabits
      .map((habit) => ({ habit, stats: habitDays(habit, 14) }))
      .sort((a, b) => {
        const aRate = a.stats.total === 0 ? 0 : a.stats.done / a.stats.total;
        const bRate = b.stats.total === 0 ? 0 : b.stats.done / b.stats.total;
        return bRate - aRate;
      })
  );

  const bodyInsights = $derived.by((): { title: string; detail: string }[] => {
    const insights: { title: string; detail: string }[] = [];
    const logs = recentLogs(30);

    const weights = logs
      .filter((log) => typeof log.body.weight === 'number')
      .map((log) => ({ date: log.date, value: log.body.weight as number }));
    if (weights.length >= 2) {
      const first = weights[0]!;
      const last = weights[weights.length - 1]!;
      const delta = Math.round((last.value - first.value) * 10) / 10;
      insights.push({
        title: 'Weight trend',
        detail:
          delta === 0
            ? `Stable around ${last.value.toFixed(1)} kg since ${formatDateKey(first.date)}.`
            : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta).toFixed(1)} kg since ${formatDateKey(first.date)} (now ${last.value.toFixed(1)} kg).`
      });
    } else if (weights.length === 1) {
      insights.push({
        title: 'Weight trend',
        detail: `One weigh-in so far: ${weights[0]!.value.toFixed(1)} kg on ${formatDateKey(weights[0]!.date)}.`
      });
    }

    const sleepLogs = logs.filter((log) => typeof log.body.sleepHours === 'number');
    if (sleepLogs.length > 0) {
      const avg = sleepLogs.reduce((sum, log) => sum + (log.body.sleepHours ?? 0), 0) / sleepLogs.length;
      insights.push({
        title: 'Sleep average',
        detail: `${avg.toFixed(1)} h per night across ${sleepLogs.length} logged ${sleepLogs.length === 1 ? 'day' : 'days'}.`
      });
    }

    const scored = logs.filter((log) => typeof log.completion?.pct === 'number');
    if (scored.length > 0) {
      const best = scored.reduce((top, log) =>
        (log.completion?.pct ?? 0) > (top.completion?.pct ?? 0) ? log : top
      );
      insights.push({
        title: 'Best day',
        detail: `${formatDateKey(best.date)} scored ${best.completion?.pct ?? 0}% completion.`
      });
    }

    if (habitBreakdown.length > 0) {
      const top = habitBreakdown[0]!;
      if (top.stats.total > 0) {
        insights.push({
          title: 'Most consistent habit',
          detail: `${top.habit.name} was done on ${top.stats.done} of the last ${top.stats.total} days.`
        });
      }
    }

    return insights;
  });

  const noteLog = $derived(
    noteDateKey ? (bodyState.logs.find((entry) => entry.date === noteDateKey) ?? null) : null
  );
  const noteHabitStats = $derived(habitLogStats(bodyState.habits, noteLog?.habits));
  const noteRoutineStats = $derived(routineCompletion(noteLog?.body.routine));
  const noteMetrics = $derived.by(() => {
    const body = noteLog?.body;
    const optional = (value: string | number | undefined, suffix = ''): string =>
      value === undefined ? '—' : `${value}${suffix}`;
    return [
      { label: 'Energy', value: optional(body?.energy) },
      { label: 'Focus', value: optional(body?.focus) },
      { label: 'Stress', value: optional(body?.stress) },
      { label: 'Sleep', value: body?.sleepHours === undefined ? '—' : `${body.sleepHours}h` },
      { label: 'Wake', value: optional(body?.wakeState) },
      { label: 'Weight', value: body?.weight === undefined ? '—' : `${body.weight} kg` }
    ];
  });

  onMount(() => {
    void loadBody();
  });

  function openNote(dateKey: string): void {
    noteDateKey = dateKey;
    noteText = bodyState.logs.find((log) => log.date === dateKey)?.body.note ?? '';
    noteModalOpen = true;
  }

  async function saveNote(): Promise<void> {
    if (!noteDateKey) return;
    await saveDayNote(noteDateKey, noteText);
    noteModalOpen = false;
    noteDateKey = null;
    noteText = '';
  }

  function closeNote(): void {
    noteModalOpen = false;
    noteDateKey = null;
    noteText = '';
  }
</script>

<section class="space-y-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header class="flex items-start justify-between gap-3">
    <div class="min-w-0">
      <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-400">Stats</p>
      <h1 class="mt-1 truncate text-[22px] font-semibold leading-tight tracking-[-0.01em] text-slate-50">
        Progress
      </h1>
      <p class="mt-1 text-xs text-slate-500">{formatHeaderDateKey(today)}</p>
    </div>
    <button
      type="button"
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-slate-300 transition-transform active:scale-90"
      aria-label="Settings"
      onclick={() => goTo('settings')}
    >
      <Icon name="gear" size={20} />
    </button>
  </header>

  <div class="flex rounded-xl border border-line-strong bg-surface-2 p-1" role="tablist" aria-label="Stats filter">
    {#each [{ value: 'habits', label: 'Habits' }, { value: 'body', label: 'Body' }] as option (option.value)}
      <button
        type="button"
        role="tab"
        aria-selected={tab === option.value}
        class="min-h-11 flex-1 rounded-lg text-sm font-medium transition-colors {tab === option.value
          ? 'bg-surface-1 text-slate-100'
          : 'text-slate-400'}"
        onclick={() => (tab = option.value as Tab)}
      >
        {option.label}
      </button>
    {/each}
  </div>

  {#if bodyState.loading}
    <div class="space-y-3" aria-hidden="true">
      <div class="h-24 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
      <div class="h-48 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
    </div>
  {:else if tab === 'habits'}
    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-2xl border border-line bg-surface-1 p-3.5">
        <p class="text-[10px] uppercase tracking-[0.14em] text-slate-500">Streak</p>
        <div class="mt-2">
          <StreakBadge streak={streak} size="sm" />
        </div>
      </div>
      <div class="rounded-2xl border border-line bg-surface-1 p-3.5">
        <p class="text-[10px] uppercase tracking-[0.14em] text-slate-500">7-day avg</p>
        <p class="mt-2 text-xl font-semibold leading-none tabular-nums text-slate-100">
          {avgWeekPct === null ? '—' : `${avgWeekPct}%`}
        </p>
      </div>
      <div class="rounded-2xl border border-line bg-surface-1 p-3.5">
        <p class="text-[10px] uppercase tracking-[0.14em] text-slate-500">Habits</p>
        <p class="mt-2 text-xl font-semibold leading-none tabular-nums text-slate-100">
          {activeHabits.length}
        </p>
      </div>
    </div>

    <ConsistencyHeatmap logs={bodyState.logs} habits={bodyState.habits} days={90} onSelect={openNote} />

    <div class="rounded-2xl border border-line bg-surface-1 p-4">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="text-sm font-semibold text-slate-200">Habit breakdown</h2>
        <span class="text-[11px] text-slate-500">Last 14 days</span>
      </div>

      {#if habitBreakdown.length === 0}
        <p class="mt-3 text-xs leading-5 text-slate-500">
          Create a habit on Today to see its consistency here.
        </p>
      {:else}
        <ul class="mt-3 space-y-3">
          {#each habitBreakdown as entry (entry.habit.id)}
            {@const pct = entry.stats.total === 0 ? 0 : Math.round((entry.stats.done / entry.stats.total) * 100)}
            <li>
              <div class="flex items-baseline justify-between gap-2">
                <span class="min-w-0 truncate text-xs font-medium text-slate-200">
                  {entry.habit.name}
                </span>
                <span class="shrink-0 text-[11px] tabular-nums text-slate-400">
                  {entry.stats.done}/{entry.stats.total} · {pct}%
                </span>
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  class="h-full rounded-full {pct >= 80
                    ? 'bg-emerald-400'
                    : pct >= 50
                      ? 'bg-amber-400'
                      : 'bg-rose-400'}"
                  style={`width: ${pct}%`}
                ></div>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else}
    <WeightCurve logs={bodyState.logs} days={30} />

    <div class="rounded-2xl border border-line bg-surface-1 p-4">
      <h2 class="text-sm font-semibold text-slate-200">Check-in trends</h2>
      <p class="mt-0.5 text-[11px] text-slate-500">Average of the last 14 days</p>

      <ul class="mt-3 space-y-3">
        {#each bodyTrends as trend (trend.label)}
          {@const pct = trend.value === null ? 0 : Math.round((trend.value / trend.max) * 100)}
          <li>
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-xs font-medium text-slate-300">{trend.label}</span>
              <span class="text-[11px] tabular-nums text-slate-400">
                {trend.value === null ? '—' : `${trend.value.toFixed(1)}${trend.unit}`}
              </span>
            </div>
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div class="h-full rounded-full {trend.tone}" style={`width: ${pct}%`}></div>
            </div>
          </li>
        {/each}
      </ul>
    </div>

    <div class="rounded-2xl border border-line bg-surface-1 p-4">
      <h2 class="text-sm font-semibold text-slate-200">Insights</h2>

      {#if bodyInsights.length === 0}
        <p class="mt-3 text-xs leading-5 text-slate-500">
          Log a few check-ins on Body to unlock weight, sleep, and completion insights.
        </p>
      {:else}
        <ul class="mt-3 space-y-2">
          {#each bodyInsights as insight (insight.title)}
            <li class="rounded-xl bg-surface-2/60 px-3 py-2.5">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {insight.title}
              </p>
              <p class="mt-1 text-xs leading-5 text-slate-200">{insight.detail}</p>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</section>

{#if noteModalOpen}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Edit note">
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Close note"
      onclick={closeNote}
    ></button>
    <div class="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-surface-1 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15"></div>
      <div class="flex items-center justify-between gap-3">
        <h2 class="min-w-0 truncate text-base font-semibold text-slate-100">
          {noteDateKey ? formatDateKey(noteDateKey) : 'Today'}
        </h2>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close note"
          onclick={closeNote}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div class="mt-3 rounded-xl border border-line bg-surface-2/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Snapshot</p>
        <div class="mt-2 grid grid-cols-3 gap-2">
          {#each noteMetrics as metric (metric.label)}
            <div class="rounded-lg bg-surface-1/70 px-2 py-1.5">
              <p class="text-[10px] uppercase tracking-wide text-slate-500">{metric.label}</p>
              <p class="mt-0.5 text-xs font-semibold tabular-nums text-slate-200">{metric.value}</p>
            </div>
          {/each}
        </div>
        <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
          <span>
            Habits: {noteHabitStats.total > 0 ? `${noteHabitStats.done}/${noteHabitStats.total}` : '—'}
          </span>
          <span>
            Workout: {noteRoutineStats.total > 0 ? `${noteRoutineStats.done}/${noteRoutineStats.total}` : '—'}
          </span>
          <span>Completion: {noteLog?.completion ? `${noteLog.completion.pct}%` : '—'}</span>
        </div>
        {#if !noteLog}
          <p class="mt-2 text-[11px] text-slate-500">No data was logged on this date.</p>
        {/if}
      </div>

      <p class="mt-3 text-xs font-medium text-slate-400">Note</p>
      <textarea
        class="mt-2 h-32 w-full resize-none rounded-xl border border-white/10 bg-surface-2 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
        placeholder="Add a note for this day…"
        bind:value={noteText}
      ></textarea>
      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="min-h-11 flex-1 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
          onclick={closeNote}
        >
          Cancel
        </button>
        <button
          type="button"
          class="min-h-11 flex-1 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98]"
          onclick={saveNote}
        >
          Save
        </button>
      </div>
    </div>
  </div>
{/if}
