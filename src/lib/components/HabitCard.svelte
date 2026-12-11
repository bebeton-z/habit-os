<script lang="ts">
  import type { Habit } from '../db/types';
  import { longPress } from '../actions/longPress';
  import { getHabitValue, isHabitComplete, stepCounter, toggleCheck, toggleRelapse } from '../state/today.svelte';
  import Icon from './Icon.svelte';

  let {
    habit,
    onEdit
  }: {
    habit: Habit;
    onEdit: (habit: Habit) => void;
  } = $props();

  const value = $derived(getHabitValue(habit));
  const done = $derived(isHabitComplete(habit));
  const checked = $derived(value === true);
  const clean = $derived(value !== false);
  const count = $derived(typeof value === 'number' ? value : 0);
  const target = $derived(Math.max(1, habit.target ?? 1));
  const isPriority = $derived(habit.priority === 2);

  function edit(): void {
    onEdit(habit);
  }
</script>

{#if habit.type === 'counter'}
  <div
    class="flex min-h-14 w-full select-none items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors {done
      ? 'border-accent/40 bg-accent/10'
      : 'border-white/5 bg-surface-1'}"
    use:longPress={edit}
    role="group"
    aria-label={`${habit.name}, ${count} of ${target}. Hold the card to edit.`}
  >
    <div class="min-w-0 flex-1">
      <p class="flex items-center gap-1.5">
        <span class="truncate text-sm font-medium text-slate-100">{habit.name}</span>
        {#if isPriority}
          <span class="shrink-0 rounded bg-emerald-400/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
            2×
          </span>
        {/if}
      </p>
      <p class="mt-0.5 flex items-center gap-2 text-xs">
        <span class="tabular-nums">
          <span class="font-semibold text-emerald-300">{count}</span>
          <span class="text-slate-500"> / {target}</span>
        </span>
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
  <div
    class="flex min-h-14 w-full select-none items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors {clean
      ? 'border-white/5 bg-surface-1'
      : 'border-rose-500/30 bg-rose-500/10'}"
    use:longPress={edit}
    role="group"
    aria-label={`${habit.name}. Hold the card to edit. Hold the badge to log a relapse.`}
  >
    <span
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors {clean
        ? 'border-accent/20 bg-accent/10 text-emerald-300'
        : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}"
    >
      <Icon name="shield" size={19} />
    </span>

    <span class="min-w-0 flex-1">
      <span class="flex items-center gap-1.5">
        <span class="truncate text-sm font-medium text-slate-100">{habit.name}</span>
        {#if isPriority}
          <span class="shrink-0 rounded bg-emerald-400/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
            2×
          </span>
        {/if}
      </span>
      <span class="mt-0.5 block text-[11px] text-slate-500">
        {clean ? 'Hold badge to log a relapse' : 'Hold badge to undo'}
      </span>
    </span>

    <button
      type="button"
      class="flex h-11 shrink-0 select-none items-center gap-1 rounded-full px-2.5 text-[10px] font-semibold uppercase tracking-wide transition-transform active:scale-95 {clean
        ? 'bg-accent/15 text-emerald-300'
        : 'bg-rose-500/15 text-rose-300'}"
      use:longPress={() => toggleRelapse(habit)}
      aria-label={clean ? 'Hold to log a relapse' : 'Hold to undo the relapse'}
    >
      <Icon name="shield" size={12} />
      {clean ? 'Clean' : 'Relapse'}
    </button>
  </div>
{:else}
  <button
    type="button"
    class="flex min-h-14 w-full select-none items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-transform active:scale-[0.99] {done
      ? 'border-accent/40 bg-accent/10'
      : 'border-white/5 bg-surface-1'}"
    use:longPress={edit}
    aria-pressed={checked}
    aria-label={`${habit.name}${checked ? ', completed' : ', not completed'}. Hold the card to edit.`}
    onclick={() => toggleCheck(habit)}
  >
    <span
      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-150 {checked
        ? 'scale-100 border-accent bg-accent text-slate-950'
        : 'scale-90 border-white/20 bg-transparent text-transparent'}"
    >
      <Icon name="check" size={16} />
    </span>

    <span class="flex min-w-0 flex-1 items-center gap-1.5">
      <span class="truncate text-sm font-medium text-slate-100">{habit.name}</span>
      {#if isPriority}
        <span class="shrink-0 rounded bg-emerald-400/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
          2×
        </span>
      {/if}
    </span>
  </button>
{/if}
