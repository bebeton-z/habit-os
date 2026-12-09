<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { Habit } from '../db/types';
  import { getHabitValue, isHabitComplete, stepCounter, toggleCheck, toggleRelapse } from '../state/today.svelte';
  import Icon from './Icon.svelte';

  let { habit }: { habit: Habit } = $props();

  const value = $derived(getHabitValue(habit));
  const done = $derived(isHabitComplete(habit));
  const checked = $derived(value === true);
  const clean = $derived(value !== false);
  const count = $derived(typeof value === 'number' ? value : 0);
  const target = $derived(Math.max(1, habit.target ?? 1));

  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressClick = false;

  function cancelLongPress(): void {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  function startLongPress(): void {
    cancelLongPress();
    suppressClick = false;
    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      suppressClick = true;
      toggleRelapse(habit);
      if (suppressTimer) clearTimeout(suppressTimer);
      suppressTimer = setTimeout(() => {
        suppressClick = false;
      }, 700);
    }, 450);
  }

  function handleAvoidClick(event: MouseEvent): void {
    if (suppressClick) event.preventDefault();
    // A plain tap does nothing; a long-press logs or undoes the relapse.
  }

  onDestroy(() => {
    cancelLongPress();
    if (suppressTimer) clearTimeout(suppressTimer);
  });
</script>

{#if habit.type === 'counter'}
  <div
    class="flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors {done
      ? 'border-accent/40 bg-accent/10'
      : 'border-white/5 bg-surface-1'}"
  >
    <div class="min-w-0 flex-1">
      <p class="truncate text-sm font-medium text-slate-100">{habit.name}</p>
      <p class="mt-0.5 flex items-center gap-2 text-xs">
        <span class="tabular-nums">
          <span class="font-semibold text-emerald-300">{count}</span>
          <span class="text-slate-500"> / {target}</span>
        </span>
        {#if habit.goalTag}
          <span class="truncate rounded-full bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
            {habit.goalTag}
          </span>
        {/if}
      </p>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-slate-200 transition-transform active:scale-90 disabled:opacity-40"
        aria-label={`Decrease ${habit.name}`}
        disabled={count <= 0}
        onclick={() => stepCounter(habit, -1)}
      >
        <Icon name="minus" size={18} />
      </button>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-emerald-200 transition-transform active:scale-90"
        aria-label={`Increase ${habit.name}`}
        onclick={() => stepCounter(habit, 1)}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  </div>
{:else if habit.type === 'avoid'}
  <button
    type="button"
    class="flex min-h-14 w-full touch-manipulation select-none items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors {clean
      ? 'border-white/5 bg-surface-1'
      : 'border-rose-500/30 bg-rose-500/10'}"
    aria-label={`${habit.name}. ${clean ? 'Held today. Hold to log a relapse.' : 'Relapse logged. Hold to undo.'}`}
    onpointerdown={startLongPress}
    onpointerup={cancelLongPress}
    onpointercancel={cancelLongPress}
    onpointerleave={cancelLongPress}
    oncontextmenu={(event) => event.preventDefault()}
    onclick={handleAvoidClick}
  >
    <span
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors {clean
        ? 'border-accent/20 bg-accent/10 text-emerald-300'
        : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}"
    >
      <Icon name="shield" size={19} />
    </span>

    <span class="min-w-0 flex-1">
      <span class="block truncate text-sm font-medium text-slate-100">{habit.name}</span>
      <span class="mt-0.5 block text-[11px] text-slate-500">
        {clean ? 'Hold to log a relapse' : 'Hold to undo'}
      </span>
    </span>

    <span
      class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide {clean
        ? 'bg-accent/15 text-emerald-300'
        : 'bg-rose-500/15 text-rose-300'}"
    >
      {clean ? 'Clean' : 'Relapse'}
    </span>
  </button>
{:else}
  <button
    type="button"
    class="flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-transform active:scale-[0.99] {done
      ? 'border-accent/40 bg-accent/10'
      : 'border-white/5 bg-surface-1'}"
    aria-pressed={checked}
    aria-label={`${habit.name}${checked ? ', completed' : ', not completed'}`}
    onclick={() => toggleCheck(habit)}
  >
    <span
      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-150 {checked
        ? 'scale-100 border-accent bg-accent text-slate-950'
        : 'scale-90 border-white/20 bg-transparent text-transparent'}"
    >
      <Icon name="check" size={16} />
    </span>

    <span class="min-w-0 flex-1">
      <span class="block truncate text-sm font-medium text-slate-100">{habit.name}</span>
      {#if habit.goalTag}
        <span class="mt-0.5 block text-[11px] text-slate-500">{habit.goalTag}</span>
      {/if}
    </span>
  </button>
{/if}
