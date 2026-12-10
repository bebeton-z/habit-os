<script lang="ts">
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import HabitCard from '../lib/components/HabitCard.svelte';
  import HabitManager from '../lib/components/HabitManager.svelte';
  import Icon from '../lib/components/Icon.svelte';
  import ProgressRing from '../lib/components/ProgressRing.svelte';
  import { sortHabits } from '../lib/db/habits';
  import type { HabitSlot } from '../lib/db/types';
  import { formatHeaderDateKey, todayKey } from '../lib/date';
  import { SLOT_LABELS, SLOT_ORDER, slotForHour } from '../lib/habit-slots';
  import { completion, loadToday, todayState } from '../lib/state/today.svelte';
  import { workoutCompletion, stretchCompletion } from '../lib/routine';
  import { appState, goTo } from '../lib/state/app.svelte';

  const SLOT_GROUPS: { slot: HabitSlot; label: string }[] = SLOT_ORDER.map((slot) => ({
    slot,
    label: SLOT_LABELS[slot]
  }));

  let managerOpen = $state(false);
  let now = $state(new Date());

  const activeHabits = $derived(
    todayState.allHabits.filter((habit) => habit.active)
  );
  const stats = $derived(completion(activeHabits));
  const percent = $derived(stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100));
  const currentSlot = $derived(slotForHour(now.getHours()));
  const hasActiveHabits = $derived(todayState.allHabits.some((habit) => habit.active));
  const groups = $derived(
    SLOT_GROUPS.map((group) => ({
      ...group,
      habits: sortHabits(activeHabits.filter((habit) => habit.slot === group.slot))
    })).filter((group) => group.habits.length > 0)
  );

  const workoutCompletionData = $derived(
    todayState.log ? workoutCompletion(todayState.log.body.routine) : { done: 0, total: 0 }
  );
  const stretchCompletionData = $derived(
    todayState.log ? stretchCompletion(todayState.log.body.routine) : { done: 0, total: 0 }
  );
  const workoutDone = $derived(workoutCompletionData.done === workoutCompletionData.total && workoutCompletionData.total > 0);
  const stretchDone = $derived(stretchCompletionData.done === stretchCompletionData.total && stretchCompletionData.total > 0);

  onMount(() => {
    void loadToday();

    const tick = setInterval(() => {
      now = new Date();
      if (todayState.dateKey !== todayKey()) void loadToday();
    }, 30_000);

    const onVisible = (): void => {
      if (document.visibilityState !== 'visible') return;
      now = new Date();
      if (todayState.dateKey !== todayKey()) void loadToday();
    };

    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  function navigateToBody(): void {
    goTo('body');
  }
</script>

<section class="space-y-4 pb-10 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header
    class="flex items-center justify-between gap-4 rounded-2xl border border-white/5 bg-surface-1 p-4"
  >
    <div class="min-w-0">
      <div class="flex items-center gap-2">
        <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">Today</p>
        <button
          type="button"
          class="-my-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Manage habits"
          onclick={() => (managerOpen = true)}
        >
          <Icon name="pencil" size={18} />
        </button>
      </div>
      <h1 class="mt-1 truncate text-lg font-semibold text-slate-100">
        {formatHeaderDateKey(todayState.dateKey)}
      </h1>
      <p class="mt-1 text-xs tabular-nums text-slate-400">
        {stats.done} of {stats.total} completed
      </p>
      <span
        class="mt-2 inline-flex items-center gap-1 rounded-full border border-accent/20 bg-accent/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-300"
      >
        <Icon name="clock" size={12} />
        {SLOT_LABELS[currentSlot]} now
      </span>
    </div>

    <div class="flex items-center gap-3">
      <ProgressRing percent={percent} size={72} stroke={6} />
      <div class="flex min-h-10 w-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-center" role="img" aria-label={`${todayState.streak} day streak`}>
        <span class="flex items-center gap-1 text-xs font-semibold text-emerald-300">
          <Icon name="flame" size={12} />
          {todayState.streak}
        </span>
      </div>
    </div>
  </header>

  {#if todayState.error}
    <div class="rounded-2xl border border-red-500/20 bg-red-500/10 p-4">
      <p class="text-xs leading-5 text-red-200">{todayState.error}</p>
      <button
        type="button"
        class="mt-2 flex min-h-10 items-center gap-1.5 rounded-lg bg-red-500/15 px-3 text-xs font-medium text-red-200 transition-transform active:scale-95"
        onclick={() => void loadToday()}
      >
        <Icon name="refresh" size={14} />
        Retry
      </button>
    </div>
  {/if}

  {#if todayState.loading}
    <div class="space-y-2" aria-hidden="true">
      {#each [0, 1, 2] as index (index)}
        <div class="h-[64px] animate-pulse rounded-2xl border border-white/5 bg-surface-1"></div>
      {/each}
    </div>
  {:else if stats.total === 0}
    <div class="rounded-2xl border border-dashed border-white/10 bg-surface-1 p-6 text-center">
      <p class="text-sm font-medium text-slate-200">No habits yet</p>
      <p class="mx-auto mt-1 max-w-[16rem] text-xs leading-5 text-slate-400">
        Create your first habit to start tracking. Everything stays on this device.
      </p>
      <button
        type="button"
        class="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-95"
        onclick={() => (managerOpen = true)}
      >
        <Icon name="plus" size={16} />
        Create a habit
      </button>
    </div>
  {:else}
    <div class="space-y-3">
      <button
        type="button"
        class="flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-3 py-3 transition-transform active:scale-[0.99]"
        onclick={navigateToBody}
        aria-label={`Workout: ${workoutCompletionData.done}/${workoutCompletionData.total} blocks complete`}
      >
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <Icon name="dumbbell" size={20} />
        </span>
        <div class="min-w-0 flex-1">
          <p class="flex items-center gap-1.5">
            <span class="text-sm font-medium text-slate-100">Workout</span>
            {#if workoutCompletionData.total > 0}
              <span class="text-[11px] tabular-nums text-slate-400">
                {workoutCompletionData.done}/{workoutCompletionData.total}
              </span>
            {/if}
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-400">
            {workoutDone ? 'All blocks completed' : workoutCompletionData.total === 0 ? 'No workout scheduled' : 'Tap to view and log'}
          </p>
        </div>
        <span class="shrink-0 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide {workoutDone ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/5 text-slate-400'}">
          <Icon name={workoutDone ? 'check' : 'chevronDown'} size={12} />
          {workoutDone ? 'Done' : 'View'}
        </span>
      </button>

      <button
        type="button"
        class="flex items-center gap-3 rounded-2xl border border-sky-400/20 bg-sky-400/5 px-3 py-3 transition-transform active:scale-[0.99]"
        onclick={navigateToBody}
        aria-label={`Stretches: ${stretchCompletionData.done}/${stretchCompletionData.total} blocks complete`}
      >
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
          <Icon name="stretch" size={20} />
        </span>
        <div class="min-w-0 flex-1">
          <p class="flex items-center gap-1.5">
            <span class="text-sm font-medium text-slate-100">Stretches</span>
            {#if stretchCompletionData.total > 0}
              <span class="text-[11px] tabular-nums text-slate-400">
                {stretchCompletionData.done}/{stretchCompletionData.total}
              </span>
            {/if}
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-400">
            {stretchDone ? 'All blocks completed' : stretchCompletionData.total === 0 ? 'No stretches scheduled' : 'Tap to view and log'}
          </p>
        </div>
        <span class="shrink-0 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide {stretchDone ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/5 text-slate-400'}">
          <Icon name={stretchDone ? 'check' : 'chevronDown'} size={12} />
          {stretchDone ? 'Done' : 'View'}
        </span>
      </button>
    </div>

    <div class="space-y-5 mt-2">
      {#each groups as group (group.slot)}
        <section aria-labelledby={`slot-${group.slot}`}>
          <div class="mb-2 flex items-center justify-between px-1">
            <h2
              id={`slot-${group.slot}`}
              class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400"
            >
              {group.label}
              {#if group.slot === currentSlot}
                <span
                  class="rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-bold tracking-normal text-emerald-300"
                >
                  NOW
                </span>
              {/if}
            </h2>
            <span class="text-[11px] tabular-nums text-slate-500">{group.habits.length}</span>
          </div>

          <div class="space-y-2">
            {#each group.habits as habit (habit.id)}
              <div animate:flip={{ duration: 200 }}>
                <HabitCard {habit} />
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</section>

<HabitManager open={managerOpen} onClose={() => (managerOpen = false)} />