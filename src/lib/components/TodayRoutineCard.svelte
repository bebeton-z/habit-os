<script lang="ts">
  import { longPress } from '../actions/longPress';
  import Icon from './Icon.svelte';

  let {
    title,
    tone,
    doneSets,
    totalSets,
    onStep,
    onOpen,
    onSettings
  }: {
    title: string;
    tone: 'workout' | 'stretches';
    doneSets: number;
    totalSets: number;
    onStep: (delta: number) => void;
    onOpen: () => void;
    onSettings: () => void;
  } = $props();

  const ICON = $derived(tone === 'workout' ? 'dumbbell' : 'stretch');
  const done = $derived(totalSets > 0 && doneSets >= totalSets);
  const scheduled = $derived(totalSets > 0);

  const SURFACE = $derived(
    tone === 'workout'
      ? 'border-amber-400/20 bg-amber-400/5'
      : 'border-sky-400/20 bg-sky-400/5'
  );
  const ICON_SURFACE = $derived(
    tone === 'workout'
      ? 'bg-amber-400/15 text-amber-300'
      : 'bg-sky-400/15 text-sky-300'
  );
</script>

<div
  class="flex min-h-14 w-full select-none items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors {SURFACE}"
  use:longPress={onSettings}
  role="button"
  tabindex="0"
  aria-label={`${title}: ${doneSets} of ${totalSets} sets complete. Hold for 2× priority, double-tap to open Body.`}
  ondblclick={onOpen}
  onkeydown={(event) => {
    if (event.key === 'Enter') onOpen();
  }}
>
  <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl {ICON_SURFACE}">
    <Icon name={ICON} size={20} />
  </span>

  <div class="min-w-0 flex-1">
    <p class="flex items-center gap-1.5">
      <span class="text-sm font-medium text-slate-100">{title}</span>
      {#if scheduled}
        <span class="text-[11px] tabular-nums text-slate-400">{doneSets}/{totalSets} sets</span>
      {/if}
      {#if done}
        <span class="rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
          Done
        </span>
      {/if}
    </p>
    <p class="mt-0.5 truncate text-xs text-slate-400">
      {scheduled ? 'Double-tap to open Body · hold to edit' : `No ${title.toLowerCase()} scheduled`}
    </p>
  </div>

  <div class="flex shrink-0 items-center gap-1.5">
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-sm font-semibold tabular-nums text-slate-200 transition-transform active:scale-90 disabled:opacity-40"
      aria-label={`Remove one ${title} set`}
      disabled={!scheduled || doneSets <= 0}
      ondblclick={(event) => event.stopPropagation()}
      onclick={() => onStep(-1)}
    >
      −1
    </button>
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-sm font-semibold tabular-nums text-emerald-200 transition-transform active:scale-90 disabled:opacity-40"
      aria-label={`Add one ${title} set`}
      disabled={!scheduled || doneSets >= totalSets}
      ondblclick={(event) => event.stopPropagation()}
      onclick={() => onStep(1)}
    >
      +1
    </button>
  </div>
</div>
