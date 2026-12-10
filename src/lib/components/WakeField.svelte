<script lang="ts">
  import type { WakeState } from '../db/types';

  let {
    value,
    onValue
  }: {
    value: WakeState | undefined;
    onValue: (value: WakeState) => void;
  } = $props();

  const OPTIONS: { value: WakeState; label: string }[] = [
    { value: 'heavy', label: 'Heavy' },
    { value: 'normal', label: 'Normal' },
    { value: 'refreshed', label: 'Refreshed' }
  ];
</script>

<div class="rounded-xl border border-white/10 bg-surface-2 px-3 py-2.5">
  <span class="text-xs font-medium text-slate-300">Wake feel</span>
  <div class="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="Wake feel">
    {#each OPTIONS as option (option.value)}
      <button
        type="button"
        class="min-h-11 rounded-lg border px-1 text-xs font-medium transition-colors {value ===
        option.value
          ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
          : 'border-white/10 bg-surface-1 text-slate-300'}"
        aria-pressed={value === option.value}
        onclick={() => onValue(option.value)}
      >
        {option.label}
      </button>
    {/each}
  </div>
</div>
