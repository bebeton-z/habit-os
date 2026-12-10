<script lang="ts">
  import Icon from './Icon.svelte';

  let {
    value,
    onValue
  }: {
    value: number | undefined;
    onValue: (value: number | undefined) => void;
  } = $props();

  const QUICK_PICKS: readonly number[] = [6, 6.5, 7, 7.5, 8, 8.5, 9];

  const label = $derived(value === undefined ? '—' : `${value}h`);

  function pick(hours: number): void {
    onValue(hours);
  }

  function step(delta: number): void {
    const next = Math.round(((value ?? 7) + delta) * 2) / 2;
    onValue(Math.min(14, Math.max(0, next)));
  }
</script>

<div class="rounded-xl border border-white/10 bg-surface-2 px-3 py-2.5">
  <div class="flex items-baseline justify-between">
    <span class="text-xs font-medium text-slate-300">Sleep</span>
    <span class="text-base font-semibold tabular-nums text-sky-300">{label}</span>
  </div>

  <div class="mt-2 flex flex-wrap gap-1.5">
    {#each QUICK_PICKS as hours (hours)}
      <button
        type="button"
        class="min-h-11 min-w-11 flex-1 rounded-lg border px-1 text-xs font-medium transition-transform active:scale-95 {value ===
        hours
          ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
          : 'border-white/10 bg-surface-1 text-slate-300'}"
        aria-pressed={value === hours}
        onclick={() => pick(hours)}
      >
        {hours}h
      </button>
    {/each}
  </div>

  <div class="mt-2 flex items-center justify-between rounded-lg border border-white/10 bg-surface-1 p-1">
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-lg text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
      aria-label="Decrease sleep by 30 minutes"
      disabled={(value ?? 0) <= 0}
      onclick={() => step(-0.5)}
    >
      <Icon name="minus" size={18} />
    </button>
    <span class="text-xs tabular-nums text-slate-400">±30 min</span>
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-lg text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
      aria-label="Increase sleep by 30 minutes"
      disabled={(value ?? 0) >= 14}
      onclick={() => step(0.5)}
    >
      <Icon name="plus" size={18} />
    </button>
  </div>
</div>
