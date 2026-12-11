<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import { slotForHour } from '../habit-slots';
  import {
    lastWeightFromLogs,
    setViewedBodyFields,
    todayState
  } from '../state/today.svelte';
  import Icon from './Icon.svelte';
  import SleepField from './SleepField.svelte';
  import SliderField from './SliderField.svelte';
  import WakeField from './WakeField.svelte';
  import WeightField from './WeightField.svelte';

  const now = new Date();
  const slot = slotForHour(now.getHours());

  let open = $state(false);
  let dismissed = $state(false);
  let asked = false;

  const log = $derived(todayState.log);
  const body = $derived(log?.body);
  const lastWeight = $derived(
    lastWeightFromLogs(todayState.logs, todayState.dateKey)
  );

  const answered = $derived(
    slot === 'morning'
      ? body?.sleepHours !== undefined && body?.wakeState !== undefined
      : slot === 'afternoon'
        ? body?.energy !== undefined && body?.focus !== undefined
        : body?.stress !== undefined && body?.weight !== undefined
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
        : 'Close the day with stress and weight.'
  );

  $effect(() => {
    const current = todayState.log;
    if (!current || dismissed || asked) return;
    if (todayState.viewDate !== todayState.dateKey) return;
    asked = true;
    if (!answered) open = true;
  });

  $effect(() => {
    if (open && answered) open = false;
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
      class="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl border-t border-amber-400/20 bg-surface-1 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3"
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
