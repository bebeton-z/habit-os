<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { checkinWindowAt, type CheckinSlot } from '../checkin-window';
  import {
    getHabitValue,
    isHabitComplete,
    lastWeightFromLogs,
    setViewedBodyFields,
    stepCounter,
    todayState,
    toggleCheck,
    toggleRelapse
  } from '../state/today.svelte';
  import Icon from './Icon.svelte';
  import SleepField from './SleepField.svelte';
  import SliderField from './SliderField.svelte';
  import WakeField from './WakeField.svelte';
  import WeightField from './WeightField.svelte';

  let slot = $state<CheckinSlot | null>(checkinWindowAt().slot);

  let open = $state(false);
  let dismissed = $state(false);
  let asked = false;

  const log = $derived(todayState.log);
  const body = $derived(log?.body);
  const lastWeight = $derived(
    lastWeightFromLogs(todayState.logs, todayState.dateKey)
  );

  const answered = $derived(
    slot === null
      ? true
      : slot === 'morning'
        ? body?.sleepHours !== undefined && body?.wakeState !== undefined
        : slot === 'afternoon'
          ? body?.energy !== undefined && body?.focus !== undefined
          : body?.stress !== undefined && body?.weight !== undefined
  );

  /** Night-only: active habits still unfinished for today. */
  const pendingHabits = $derived(
    slot === 'night'
      ? todayState.allHabits.filter((habit) => habit.active && !isHabitComplete(habit))
      : []
  );

  const finished = $derived(
    answered && (slot !== 'night' || pendingHabits.length === 0)
  );

  const title = $derived(
    slot === 'morning'
      ? 'Morning check-in'
      : slot === 'afternoon'
        ? 'Afternoon check-in'
        : 'Night check-in'
  );

  const hint = $derived(
    slot === 'morning'
      ? 'How did the night go?'
      : slot === 'afternoon'
        ? 'How are energy and focus right now?'
        : pendingHabits.length > 0
          ? 'Log stress and weight, then close pending habits.'
          : 'Close the day with stress and weight.'
  );

  onMount(() => {
    // The slot is evaluated on launch and again whenever the PWA becomes
    // visible, so leaving the app through a time-of-day boundary prompts the
    // new slot without a manual reload. Late night (00:00–04:59) and the quiet
    // evening window (18:00–21:59) resolve to `null`, which hides every prompt.
    const onVisibility = (): void => {
      if (document.visibilityState !== 'visible') return;
      const next = checkinWindowAt().slot;
      if (next === slot) return;
      slot = next;
      dismissed = false;
      asked = false;
      if (next === null && open) open = false;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  });

  $effect(() => {
    const current = todayState.log;
    if (!current || dismissed || asked) return;
    if (slot === null) return;
    if (todayState.viewDate !== todayState.dateKey) return;
    asked = true;
    if (!answered) open = true;
    else if (pendingHabits.length > 0) open = true;
  });

  $effect(() => {
    if (open && finished) open = false;
  });

  function close(): void {
    open = false;
    dismissed = true;
  }

  function fields(patch: Parameters<typeof setViewedBodyFields>[0]): void {
    setViewedBodyFields(patch);
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Dismiss check-in"
      onclick={close}
      transition:fade={{ duration: 160 }}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-amber-400/20 bg-surface-1 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3"
      transition:fly={{ y: '100%', duration: 260 }}
    >
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15"></div>

      <div class="flex items-center gap-2">
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"
        >
          <Icon name="clock" size={18} />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
            Quick check-in
          </p>
          <h2 class="mt-0.5 truncate text-base font-semibold text-slate-100">{title}</h2>
          <p class="mt-0.5 truncate text-xs text-slate-400">{hint}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close check-in"
          onclick={close}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div class="mt-3 space-y-2">
        {#if slot === 'morning'}
          <SleepField
            value={body?.sleepHours}
            onValue={(hours) => fields({ sleepHours: hours })}
          />
          <WakeField
            value={body?.wakeState}
            onValue={(wake) => fields({ wakeState: wake })}
          />
        {:else if slot === 'afternoon'}
          <SliderField
            label="Energy"
            value={body?.energy}
            color="#fbbf24"
            onValue={(energy) => fields({ energy })}
          />
          <SliderField
            label="Focus"
            value={body?.focus}
            color="#38bdf8"
            onValue={(focus) => fields({ focus })}
          />
        {:else}
          <SliderField
            label="Stress"
            value={body?.stress}
            color="#fb7185"
            onValue={(stress) => fields({ stress })}
          />
          <WeightField
            value={body?.weight}
            last={lastWeight}
            onValue={(weight) => fields({ weight })}
          />
        {/if}
      </div>

      {#if slot === 'night' && pendingHabits.length > 0}
        <div class="mt-3 rounded-xl border border-white/10 bg-surface-2/60 p-2.5">
          <div class="flex items-baseline justify-between gap-2">
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Pending habits
            </p>
            <span class="text-[11px] tabular-nums text-slate-500">
              {pendingHabits.length} left
            </span>
          </div>

          <div class="mt-2 space-y-1.5">
            {#each pendingHabits as habit (habit.id)}
              {#if habit.type === 'counter'}
                {@const value = Number(getHabitValue(habit)) || 0}
                {@const target = Math.max(1, habit.target ?? 1)}
                <div
                  class="flex min-h-12 items-center gap-2 rounded-xl border border-white/5 bg-surface-1 px-3"
                >
                  <span class="min-w-0 flex-1 truncate text-sm text-slate-200">
                    {habit.name}
                  </span>
                  <span class="shrink-0 text-xs font-semibold tabular-nums text-emerald-300">
                    {value}
                    <span class="text-slate-500">/ {target}</span>
                  </span>
                  <button
                    type="button"
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-slate-200 transition-transform active:scale-90 disabled:opacity-40"
                    aria-label={`Decrease ${habit.name}`}
                    disabled={value <= 0}
                    onclick={() => stepCounter(habit, -1)}
                  >
                    <Icon name="minus" size={18} />
                  </button>
                  <button
                    type="button"
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-emerald-200 transition-transform active:scale-90"
                    aria-label={`Increase ${habit.name}`}
                    onclick={() => stepCounter(habit, 1)}
                  >
                    <Icon name="plus" size={18} />
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  class="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-white/5 bg-surface-1 px-3 text-left transition-transform active:scale-[0.99]"
                  aria-label={habit.type === 'avoid'
                    ? `Mark ${habit.name} clean`
                    : `Complete ${habit.name}`}
                  onclick={() =>
                    habit.type === 'avoid' ? toggleRelapse(habit) : toggleCheck(habit)}
                >
                  <span
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-slate-400"
                  >
                    <Icon name={habit.type === 'avoid' ? 'shield' : 'check'} size={14} />
                  </span>
                  <span class="min-w-0 flex-1 truncate text-sm text-slate-200">
                    {habit.name}
                  </span>
                  <span class="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-500">
                    {habit.type === 'avoid' ? 'Mark clean' : 'Tap to finish'}
                  </span>
                </button>
              {/if}
            {/each}
          </div>
        </div>
      {/if}

      <p class="mt-2 text-[11px] leading-5 text-slate-500">
        Tap an answer to save instantly. You can edit these later in Body.
      </p>

      <button
        type="button"
        class="mt-3 min-h-12 w-full rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
        onclick={close}
      >
        Later
      </button>
    </div>
  </div>
{/if}
