<script lang="ts">
  import type { DailyLog, DailyLogBody, WakeState } from '../db/types';
  import { checkinWindowAt } from '../checkin-window';
  import Icon from './Icon.svelte';
  import SleepField from './SleepField.svelte';
  import SliderField from './SliderField.svelte';
  import WakeField from './WakeField.svelte';
  import WeightField from './WeightField.svelte';

  let {
    log,
    lastWeight,
    now,
    onFields
  }: {
    log: DailyLog;
    lastWeight: { weight: number; date: string } | null;
    now: Date;
    onFields: (patch: Partial<DailyLogBody>) => void;
  } = $props();

  const checkinWindow = $derived(checkinWindowAt(now));
  const slot = $derived(checkinWindow.slot);
  const body = $derived(log.body);

  const answered = $derived(
    slot === 'morning'
      ? body.sleepHours !== undefined && body.wakeState !== undefined
      : slot === 'afternoon'
        ? body.energy !== undefined && body.focus !== undefined
        : slot === 'night'
          ? body.stress !== undefined && body.weight !== undefined
          : true
  );

  let manualOpen = $state(false);

  $effect(() => {
    void log.date;
    manualOpen = false;
  });

  const expanded = $derived(!answered || manualOpen);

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

  const wakeLabels: Record<WakeState, string> = {
    heavy: 'Heavy',
    normal: 'Normal',
    refreshed: 'Refreshed'
  };

  const summary = $derived(
    slot === 'morning'
      ? [
          body.sleepHours !== undefined ? `Slept ${body.sleepHours}h` : null,
          body.wakeState ? wakeLabels[body.wakeState] : null
        ]
          .filter(Boolean)
          .join(' Â· ')
      : slot === 'afternoon'
        ? [
            body.energy !== undefined ? `Energy ${body.energy}` : null,
            body.focus !== undefined ? `Focus ${body.focus}` : null
          ]
            .filter(Boolean)
            .join(' Â· ')
        : [
            body.stress !== undefined ? `Stress ${body.stress}` : null,
            body.weight !== undefined ? `Weight ${body.weight} kg` : null
          ]
            .filter(Boolean)
            .join(' Â· ')
  );
</script>

{#if slot}
<section
  class="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-3.5"
  aria-label={title}
>
  <div class="flex items-center gap-2">
    <span
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"
    >
      <Icon name="clock" size={18} />
    </span>
    <div class="min-w-0 flex-1">
      <p class="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
        {title}
      </p>
      <p class="mt-0.5 truncate text-xs text-slate-400">
        {expanded ? hint : summary}
      </p>
    </div>

    {#if answered}
      <button
        type="button"
        class="flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-300 transition-transform active:scale-95"
        onclick={() => (manualOpen = !manualOpen)}
      >
        {#if expanded}
          <Icon name="check" size={15} />
          Done
        {:else}
          <Icon name="pencil" size={15} />
          Edit
        {/if}
      </button>
    {/if}
  </div>

  {#if expanded}
    <div class="mt-3 space-y-2">
      {#if slot === 'morning'}
        <SleepField
          value={body.sleepHours}
          onValue={(hours) => onFields({ sleepHours: hours })}
        />
        <WakeField
          value={body.wakeState}
          onValue={(wake) => onFields({ wakeState: wake })}
        />
      {:else if slot === 'afternoon'}
        <SliderField
          label="Energy"
          value={body.energy}
          color="#fbbf24"
          onValue={(energy) => onFields({ energy })}
        />
        <SliderField
          label="Focus"
          value={body.focus}
          color="#38bdf8"
          onValue={(focus) => onFields({ focus })}
        />
      {:else}
        <SliderField
          label="Stress"
          value={body.stress}
          color="#fb7185"
          onValue={(stress) => onFields({ stress })}
        />
        <WeightField
          value={body.weight}
          last={lastWeight}
          onValue={(weight) => onFields({ weight })}
        />
      {/if}
    </div>
  {/if}
</section>
{/if}
