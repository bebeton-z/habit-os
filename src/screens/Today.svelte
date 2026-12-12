<script lang="ts">
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import HabitCard from '../lib/components/HabitCard.svelte';
  import HabitManager from '../lib/components/HabitManager.svelte';
  import CardSettingsSheet from '../lib/components/CardSettingsSheet.svelte';
  import TodayRoutineCard from '../lib/components/TodayRoutineCard.svelte';
  import Icon from '../lib/components/Icon.svelte';
  import ProgressRing from '../lib/components/ProgressRing.svelte';
  import { sortHabits } from '../lib/db/habits';
  import type { Habit, HabitSlot } from '../lib/db/types';
  import { addDaysToKey, formatWeekdayDateKey, todayKey } from '../lib/date';
  import { playClick } from '../lib/feedback/audio';
  import { pulse } from '../lib/feedback/haptics';
  import { SLOT_LABELS, SLOT_ORDER, slotForHour } from '../lib/habit-slots';
  import { stretchSetCounts, workoutSetCounts } from '../lib/completion';
  import {
    MAX_PAST_DAYS,
    loadToday,
    refreshTodayCompletion,
    shiftViewDate,
    stepRoutineSets,
    todayState,
    viewedCompletion
  } from '../lib/state/today.svelte';
  import { loadProfile, profileState } from '../lib/state/profile.svelte';
  import { goTo } from '../lib/state/app.svelte';

  const SLOT_GROUPS: { slot: HabitSlot; label: string }[] = SLOT_ORDER.map((slot) => ({
    slot,
    label: SLOT_LABELS[slot]
  }));

  let managerOpen = $state(false);
  let managerHabit = $state<Habit | null>(null);
  let cardSheetKind = $state<'workout' | 'stretches' | null>(null);
  let now = $state(new Date());

  const activeHabits = $derived(todayState.allHabits.filter((habit) => habit.active));
  const snapshot = $derived(viewedCompletion());
  const percent = $derived(snapshot?.pct ?? 0);
  const currentSlot = $derived(slotForHour(now.getHours()));
  const isPastView = $derived(todayState.viewDate !== todayState.dateKey);
  const earliestView = $derived(addDaysToKey(todayState.dateKey, -MAX_PAST_DAYS));
  const canGoBack = $derived(todayState.viewDate > earliestView);
  const canGoForward = $derived(todayState.viewDate < todayState.dateKey);
  const groups = $derived(
    SLOT_GROUPS.map((group) => ({
      ...group,
      habits: sortHabits(activeHabits.filter((habit) => habit.slot === group.slot))
    })).filter((group) => group.habits.length > 0)
  );

  const workoutCounts = $derived(
    todayState.log ? workoutSetCounts(todayState.log) : { done: 0, total: 0 }
  );
  const stretchCounts = $derived(
    todayState.log ? stretchSetCounts(todayState.log) : { done: 0, total: 0 }
  );

  onMount(() => {
    void loadProfile();
    void loadToday();

    const tick = setInterval(() => {
      now = new Date();
      if (todayState.dateKey !== todayKey()) {
        now = new Date();
        void loadToday();
      }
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

  function openHabitEditor(habit: Habit): void {
    managerHabit = habit;
    managerOpen = true;
    playClick();
    pulse();
  }

  function closeHabitEditor(): void {
    managerOpen = false;
    managerHabit = null;
  }

  function openCardSettings(kind: 'workout' | 'stretches'): void {
    cardSheetKind = kind;
    playClick();
    pulse();
  }

  function onPriorityChanged(): void {
    refreshTodayCompletion();
  }

  function goPreviousDay(): void {
    if (!canGoBack) return;
    playClick();
    void shiftViewDate(-1);
  }

  function goNextDay(): void {
    if (!canGoForward) return;
    playClick();
    void shiftViewDate(1);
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
          onclick={() => {
            managerHabit = null;
            managerOpen = true;
          }}
        >
          <Icon name="pencil" size={18} />
        </button>
        <button
          type="button"
          class="-my-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Settings"
          onclick={() => goTo('settings')}
        >
          <Icon name="gear" size={18} />
        </button>
      </div>
      <h1 class="mt-1 truncate text-lg font-semibold text-slate-100">
        Hello, {profileState.name}!
      </h1>
      <div class="mt-1 flex items-center gap-1">
        <button
          type="button"
          class="-ml-3 -my-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90 disabled:opacity-25"
          aria-label="Previous day"
          disabled={!canGoBack}
          onclick={goPreviousDay}
        >
          <Icon name="chevronLeft" size={16} />
        </button>
        <p class="text-xs tabular-nums text-slate-400">
          {formatWeekdayDateKey(todayState.viewDate)}
        </p>
        <button
          type="button"
          class="-mr-3 -my-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90 disabled:opacity-25"
          aria-label="Next day"
          disabled={!canGoForward}
          onclick={goNextDay}
        >
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
      {#if isPastView}
        <span
          class="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300"
        >
          <Icon name="calendar" size={11} />
          Editing past day
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-3">
      <ProgressRing percent={percent} size={72} stroke={6} />
      <span
        class="inline-flex items-center gap-1.5 px-2.5 py-1 w-fit whitespace-nowrap shrink-0 rounded-full border border-emerald-400/30 bg-emerald-400/10 text-xs font-semibold text-emerald-300"
        role="img"
        aria-label={`${todayState.streak} day streak`}
      >
        <Icon name="flame" size={12} />
        {todayState.streak}
      </span>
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
  {:else}
    <div class="space-y-3">
      <TodayRoutineCard
        title="Workout"
        tone="workout"
        doneSets={workoutCounts.done}
        totalSets={workoutCounts.total}
        onStep={(delta) => stepRoutineSets('workout', delta)}
        onOpen={navigateToBody}
        onSettings={() => openCardSettings('workout')}
      />
      <TodayRoutineCard
        title="Stretches"
        tone="stretches"
        doneSets={stretchCounts.done}
        totalSets={stretchCounts.total}
        onStep={(delta) => stepRoutineSets('stretches', delta)}
        onOpen={navigateToBody}
        onSettings={() => openCardSettings('stretches')}
      />
    </div>

    {#if activeHabits.length === 0}
      <div class="rounded-2xl border border-dashed border-white/10 bg-surface-1 p-6 text-center">
        <p class="text-sm font-medium text-slate-200">No habits yet</p>
        <p class="mx-auto mt-1 max-w-[16rem] text-xs leading-5 text-slate-400">
          Create your first habit to start tracking. Everything stays on this device.
        </p>
        <button
          type="button"
          class="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-95"
          onclick={() => {
            managerHabit = null;
            managerOpen = true;
          }}
        >
          <Icon name="plus" size={16} />
          Create a habit
        </button>
      </div>
    {/if}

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
                <HabitCard {habit} onEdit={openHabitEditor} />
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</section>

<HabitManager open={managerOpen} editHabit={managerHabit} onClose={closeHabitEditor} />

<CardSettingsSheet
  open={cardSheetKind !== null}
  kind={cardSheetKind ?? 'workout'}
  onClose={() => (cardSheetKind = null)}
  onChanged={onPriorityChanged}
/>
