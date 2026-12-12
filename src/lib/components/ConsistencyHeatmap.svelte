<script lang="ts">
  import { onMount } from 'svelte';
  import type { DailyLog, Habit } from '../db/types';
  import { addDaysToKey, formatDateKey, formatShortDateKey, parseDateKey, todayKey } from '../date';
  import { habitLogStats } from '../habit-score';
  import { routineCompletion } from '../routine';

  let {
    logs,
    habits = [],
    days = 90,
    onSelect
  }: {
    logs: DailyLog[];
    habits?: Habit[];
    days?: number;
    onSelect: (dateKey: string) => void;
  } = $props();

  interface DayCell {
    date: string;
    score: number;
    level: number;
  }

  const LEVEL_CLASSES = [
    'bg-white/5',
    'bg-emerald-950',
    'bg-emerald-800',
    'bg-emerald-600',
    'bg-emerald-400'
  ];

  const LEVEL_LABELS = ['No data', 'Started', 'Partial', 'Strong', 'Complete'];

  /** Share of logged habits that met their own type rules (counters use their target). */
  function habitRatio(log: DailyLog): number | null {
    const stats = habitLogStats(habits, log.habits);
    return stats.total === 0 ? null : stats.done / stats.total;
  }

  function routineRatio(log: DailyLog): number | null {
    const completion = routineCompletion(log.body.routine);
    if (completion.total === 0) return null;
    return completion.done / completion.total;
  }

  function biometricRatio(log: DailyLog): number | null {
    const values = [
      log.body.energy,
      log.body.focus,
      log.body.stress,
      log.body.sleepHours,
      log.body.wakeState,
      log.body.weight
    ];
    const filled = values.filter((value) => value !== undefined).length;
    return filled === 0 ? null : filled / values.length;
  }

  function levelFor(score: number): number {
    if (score <= 0) return 0;
    if (score < 0.3) return 1;
    if (score < 0.6) return 2;
    if (score < 0.9) return 3;
    return 4;
  }

  const today = $derived(todayKey());
  const start = $derived(addDaysToKey(today, -(days - 1)));

  const byDate = $derived(new Map(logs.map((log) => [log.date, log])));

  const cells = $derived.by(() => {
    const padBefore = (parseDateKey(start).getDay() + 6) % 7;
    const result: (DayCell | null)[] = Array.from({ length: padBefore }, () => null);

    for (let offset = 0; offset < days; offset += 1) {
      const date = addDaysToKey(start, offset);
      const log = byDate.get(date);
      if (!log) {
        result.push({ date, score: 0, level: 0 });
        continue;
      }

      // Prefer the persisted completion snapshot: it is frozen for that day and
      // reflects the real weighted score, not a recomputed guess.
      const stored = log.completion?.pct;
      const score =
        typeof stored === 'number'
          ? Math.min(1, Math.max(0, stored / 100))
          : (() => {
              const parts = [habitRatio(log), routineRatio(log), biometricRatio(log)].filter(
                (value): value is number => value !== null
              );
              return parts.length === 0
                ? 0
                : parts.reduce((sum, value) => sum + value, 0) / parts.length;
            })();
      result.push({ date, score, level: levelFor(score) });
    }

    while (result.length % 7 !== 0) result.push(null);
    return result;
  });

  const weeks = $derived.by(() => {
    const result: (DayCell | null)[][] = [];
    for (let index = 0; index < cells.length; index += 7) {
      result.push(cells.slice(index, index + 7));
    }
    return result;
  });

  const activeDays = $derived(cells.filter((cell) => cell !== null && cell.score > 0).length);

  let scrollEl = $state<HTMLDivElement | null>(null);

  function scrollToToday(): void {
    if (scrollEl) scrollEl.scrollLeft = scrollEl.scrollWidth;
  }

  onMount(() => {
    scrollToToday();
  });
</script>

<section class="rounded-2xl border border-white/5 bg-surface-1 p-3">
  <div class="flex items-baseline justify-between gap-2">
    <h2 class="text-sm font-semibold text-slate-200">90-day consistency</h2>
    <span class="text-[11px] tabular-nums text-slate-500">{activeDays} active days</span>
  </div>
  <p class="mt-0.5 text-[11px] text-slate-500">
    {formatShortDateKey(start)} – {formatShortDateKey(today)} · tap any square for that day
  </p>

  <div
    bind:this={scrollEl}
    class="-mx-1 mt-3 overflow-x-auto overscroll-x-contain px-1 pb-1"
  >
    <div class="flex w-max gap-1">
      {#each weeks as week, weekIndex (weekIndex)}
        <div class="flex flex-col gap-1">
          {#each week as cell, dayIndex (dayIndex)}
            {#if cell}
              <button
                type="button"
                class="h-6 w-6 rounded-[3px] transition-transform active:scale-90 {LEVEL_CLASSES[
                  cell.level
                ]} {cell.date === today ? 'ring-1 ring-amber-300/70' : ''}"
                aria-label={`${formatDateKey(cell.date)}: ${LEVEL_LABELS[cell.level]}`}
                title={`${formatDateKey(cell.date)} · ${LEVEL_LABELS[cell.level]}`}
                onclick={() => onSelect(cell.date)}
              ></button>
            {:else}
              <span class="h-6 w-6" aria-hidden="true"></span>
            {/if}
          {/each}
        </div>
      {/each}
    </div>
  </div>

  <div class="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-slate-500">
    <span>Less</span>
    {#each LEVEL_CLASSES as levelClass (levelClass)}
      <span class="h-3 w-3 rounded-[2px] {levelClass}"></span>
    {/each}
    <span>More</span>
  </div>
</section>
