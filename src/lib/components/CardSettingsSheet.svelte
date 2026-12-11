<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import {
    priorityState,
    setStretchesPriority2x,
    setWorkoutPriority2x
  } from '../state/priorities.svelte';
  import Icon from './Icon.svelte';

  let {
    open = false,
    kind,
    onClose,
    onChanged
  }: {
    open?: boolean;
    kind: 'workout' | 'stretches';
    onClose: () => void;
    onChanged?: () => void;
  } = $props();

  let error = $state<string | null>(null);

  const title = $derived(kind === 'workout' ? 'Workout card' : 'Stretches card');
  const enabled = $derived(kind === 'workout' ? priorityState.workout2x : priorityState.stretches2x);

  async function toggle(): Promise<void> {
    error = null;
    try {
      if (kind === 'workout') await setWorkoutPriority2x(!enabled);
      else await setStretchesPriority2x(!enabled);
      onChanged?.();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`${title} settings`}>
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Close card settings"
      onclick={onClose}
      transition:fade={{ duration: 160 }}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl border-t border-white/10 bg-surface-1 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3"
      transition:fly={{ y: '100%', duration: 260 }}
    >
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15"></div>

      <div class="flex items-center justify-between gap-3">
        <h2 class="text-base font-semibold text-slate-100">{title}</h2>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close"
          onclick={onClose}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        class="mt-3 flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-white/5 bg-surface-2 px-3 text-left transition-transform active:scale-[0.99]"
        onclick={() => void toggle()}
      >
        <span class="min-w-0">
          <span class="block text-sm font-medium text-slate-100">2× Priority</span>
          <span class="mt-0.5 block text-[11px] text-slate-400">
            {enabled ? 'Counts twice toward daily completion' : 'Counts once toward daily completion'}
          </span>
        </span>
        <span
          class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors {enabled
            ? 'bg-accent'
            : 'bg-white/10'}"
        >
          <span
            class="absolute h-5 w-5 rounded-full bg-white transition-transform duration-200 {enabled
              ? 'translate-x-6'
              : 'translate-x-1'}"
          ></span>
        </span>
      </button>

      {#if error}
        <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
          {error}
        </p>
      {/if}

      <button
        type="button"
        class="mt-3 min-h-12 w-full rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
        onclick={onClose}
      >
        Done
      </button>
    </div>
  </div>
{/if}
