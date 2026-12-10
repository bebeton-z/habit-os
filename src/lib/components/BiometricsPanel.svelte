<script lang="ts">
  import type { DailyLog, DailyLogBody } from '../db/types';
  import Icon from './Icon.svelte';
  import SleepField from './SleepField.svelte';
  import SliderField from './SliderField.svelte';
  import WakeField from './WakeField.svelte';
  import WeightField from './WeightField.svelte';

  let {
    log,
    lastWeight,
    onFields
  }: {
    log: DailyLog;
    lastWeight: { weight: number; date: string } | null;
    onFields: (patch: Partial<DailyLogBody>) => void;
  } = $props();

  let open = $state(false);

  const body = $derived(log.body);
  const filled = $derived(
    [
      body.energy,
      body.focus,
      body.stress,
      body.sleepHours,
      body.wakeState,
      body.weight
    ].filter((value) => value !== undefined).length
  );
</script>

<section class="rounded-2xl border border-white/5 bg-surface-1">
  <button
    type="button"
    class="flex min-h-14 w-full items-center gap-2 px-3 py-2.5 text-left transition-transform active:scale-[0.99]"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-slate-300">
      <Icon name="body" size={18} />
    </span>
    <span class="min-w-0 flex-1">
      <span class="block text-sm font-medium text-slate-100">All Biometrics</span>
      <span class="mt-0.5 block text-[11px] text-slate-400">
        {filled} of 6 fields logged today
      </span>
    </span>
    <span class="shrink-0 text-slate-400">
      <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} />
    </span>
  </button>

  {#if open}
    <div class="space-y-2 border-t border-white/5 p-3">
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
      <SliderField
        label="Stress"
        value={body.stress}
        color="#fb7185"
        onValue={(stress) => onFields({ stress })}
      />
      <SleepField value={body.sleepHours} onValue={(hours) => onFields({ sleepHours: hours })} />
      <WakeField value={body.wakeState} onValue={(wake) => onFields({ wakeState: wake })} />
      <WeightField
        value={body.weight}
        last={lastWeight}
        onValue={(weight) => onFields({ weight })}
      />
    </div>
  {/if}
</section>
