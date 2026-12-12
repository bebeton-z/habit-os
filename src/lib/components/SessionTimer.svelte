<script lang="ts">
  import Icon from './Icon.svelte';
  import { playChime } from '../feedback/audio';
  import { pulse } from '../feedback/haptics';
  import {
    bodyState,
    completeSessionSet,
    nextSessionItem,
    sessionItems
  } from '../state/body.svelte';
  import { closeSession, sessionState } from '../state/session.svelte';

  type Phase = 'ready' | 'exercise' | 'rest' | 'complete';

  let selectedId = $state<string | null>(null);
  let phase = $state<Phase>('ready');
  let running = $state(false);
  let remaining = $state(0);
  let interval: ReturnType<typeof setInterval> | null = null;
  let deadline = 0;

  const items = $derived(sessionItems());
  const current = $derived(
    items.find((item) => item.itemId === selectedId) ??
      items.find((item) => item.completedSets < item.targetSets) ??
      items[0] ??
      null
  );

  const displaySet = $derived(
    current
      ? Math.min(
          current.targetSets,
          current.completedSets + (phase === 'rest' || current.completedSets >= current.targetSets ? 0 : 1)
        )
      : 0
  );

  const allDone = $derived(items.length > 0 && items.every((item) => item.completedSets >= item.targetSets));
  const nextUp = $derived(nextSessionItem());

  function clearTimer(): void {
    if (interval) {
      clearInterval(interval);
      interval = null;
    }
  }

  function resetTimer(): void {
    clearTimer();
    running = false;
    phase = 'ready';
    remaining = 0;
  }

  function formatTime(seconds: number): string {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    return `${minutes}:${String(total % 60).padStart(2, '0')}`;
  }

  function startCountdown(seconds: number, next: Phase): void {
    clearTimer();
    phase = next;
    remaining = seconds;
    running = true;
    deadline = Date.now() + seconds * 1000;
    interval = setInterval(tick, 200);
  }

  function finishPhase(): void {
    if (!current) return;
    const item = current;

    if (phase === 'exercise') {
      const restSec = item.restSec;
      playChime();
      pulse([18, 40, 18]);
      clearTimer();
      running = false;
      const logged = completeSessionSet(item.itemId);
      if (!logged) {
        phase = 'ready';
        remaining = 0;
        return;
      }
      if (restSec > 0) startCountdown(restSec, 'rest');
      else {
        phase = 'ready';
        remaining = 0;
      }
      return;
    }

    if (phase === 'rest') {
      playChime();
      pulse(12);
      clearTimer();
      running = false;
      phase = 'ready';
      remaining = 0;
    }
  }

  function tick(): void {
    if (!running) return;
    const left = Math.max(0, (deadline - Date.now()) / 1000);
    remaining = left;
    if (left <= 0) finishPhase();
  }

  function togglePause(): void {
    if (phase !== 'exercise' && phase !== 'rest') return;
    if (running) {
      remaining = Math.max(0, (deadline - Date.now()) / 1000);
      clearTimer();
      running = false;
    } else {
      deadline = Date.now() + remaining * 1000;
      running = true;
      interval = setInterval(tick, 200);
    }
  }

  function startExercise(): void {
    if (!current) return;
    if (current.completedSets >= current.targetSets) return;
    if (current.mode === 'time') startCountdown(current.durationSec ?? 30, 'exercise');
    else {
      resetTimer();
      phase = 'ready';
    }
  }

  function completeRepSet(): void {
    if (!current) return;
    const restSec = current.restSec;
    playChime();
    pulse();
    resetTimer();
    const logged = completeSessionSet(current.itemId);
    if (!logged) return;
    if (restSec > 0) startCountdown(restSec, 'rest');
  }

  function selectItem(itemId: string): void {
    selectedId = itemId;
    resetTimer();
  }

  function exit(): void {
    resetTimer();
    closeSession();
  }

  function skipRest(): void {
    if (phase !== 'rest') return;
    clearTimer();
    running = false;
    phase = 'ready';
    remaining = 0;
  }

  $effect(() => {
    if (!sessionState.open) {
      resetTimer();
      selectedId = null;
      return;
    }
    selectedId = sessionState.itemId;
    resetTimer();
  });

  $effect(() => {
    if (!sessionState.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  });
</script>

{#if sessionState.open}
  <div
    class="fixed inset-0 z-[80] flex flex-col bg-surface-0 pt-[calc(1rem+env(safe-area-inset-top))]"
    role="dialog"
    aria-modal="true"
    aria-label="Workout session"
  >
    <header class="flex items-center justify-between gap-3 px-5">
      <div class="min-w-0">
        <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Session</p>
        <p class="mt-0.5 truncate text-[11px] text-slate-500">
          {allDone ? 'Every scheduled exercise is complete' : `${items.length} exercises scheduled today`}
        </p>
      </div>
      <button
        type="button"
        class="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-surface-2 px-3 text-xs font-medium text-slate-200 transition-transform active:scale-95"
        aria-label="Minimize session"
        onclick={exit}
      >
        <Icon name="chevronDown" size={16} />
        Minimize
      </button>
    </header>

    {#if bodyState.log === null || items.length === 0}
      <div class="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <p class="text-sm font-medium text-slate-200">No exercises scheduled for today</p>
        <p class="text-xs leading-5 text-slate-500">
          Add a workout or stretch on the Body screen, then start the session again.
        </p>
        <button
          type="button"
          class="mt-2 min-h-11 rounded-xl bg-accent px-5 text-sm font-semibold text-slate-950 transition-transform active:scale-95"
          onclick={exit}
        >
          Back to Body
        </button>
      </div>
    {:else if current}
      <div class="mt-4 px-5">
        <label class="block">
          <span class="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Exercise
          </span>
          <select
            class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm font-medium text-slate-100 outline-none focus:border-accent/60"
            value={current.itemId}
            aria-label="Choose exercise"
            onchange={(event) => selectItem(event.currentTarget.value)}
          >
            {#each items as item (item.itemId)}
              <option value={item.itemId}>
                {item.name} · {item.groupLabel} · {item.completedSets}/{item.targetSets} sets
              </option>
            {/each}
          </select>
        </label>
      </div>

      <div class="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p class="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
          {current.groupLabel}
        </p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-slate-50">{current.name}</h1>
        <p class="mt-1 text-sm tabular-nums text-slate-400">
          Set {displaySet} of {current.targetSets}
        </p>

        {#if phase === 'rest'}
          <p class="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">Rest</p>
          <p class="mt-2 text-6xl font-semibold tabular-nums leading-none text-sky-200">
            {formatTime(remaining)}
          </p>
        {:else if phase === 'exercise'}
          <p class="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            Working
          </p>
          <p class="mt-2 text-6xl font-semibold tabular-nums leading-none text-emerald-200">
            {formatTime(remaining)}
          </p>
        {:else}
          <div class="mt-8 flex h-[68px] flex-col items-center justify-center">
            {#if current.completedSets >= current.targetSets}
              <p class="text-2xl font-semibold text-emerald-300">All sets complete</p>
              <p class="mt-1 text-xs text-slate-500">Pick another exercise above.</p>
            {:else if current.mode === 'time'}
              <p class="text-4xl font-semibold tabular-nums text-slate-100">
                {formatTime(current.durationSec ?? 30)}
              </p>
              <p class="mt-1 text-xs text-slate-500">Timed set · chime at 0:00</p>
            {:else}
              <p class="text-sm font-medium text-slate-300">
                Target: {current.reps ?? 0} reps{#if typeof current.weightKg === 'number'} · {current.weightKg} kg{/if}
              </p>
              <p class="mt-1 text-xs text-slate-500">Complete the reps, then tap the button below.</p>
            {/if}
          </div>
        {/if}
      </div>

      <div class="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {#if phase === 'exercise' || phase === 'rest'}
          <button
            type="button"
            class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-slate-950 transition-transform active:scale-[0.98]"
            onclick={togglePause}
          >
            <Icon name={running ? 'pause' : 'play'} size={20} />
            {running ? 'Pause' : 'Resume'}
          </button>
          {#if phase === 'rest'}
            <button
              type="button"
              class="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.99]"
              onclick={skipRest}
            >
              Skip rest
            </button>
          {/if}
        {:else if current.completedSets < current.targetSets}
          {#if current.mode === 'time'}
            <button
              type="button"
              class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-slate-950 transition-transform active:scale-[0.98]"
              onclick={startExercise}
            >
              <Icon name="play" size={20} />
              Start set
            </button>
          {:else}
            <button
              type="button"
              class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-slate-950 transition-transform active:scale-[0.98]"
              onclick={completeRepSet}
            >
              <Icon name="check" size={20} />
              Complete Set (+1)
            </button>
          {/if}
        {:else}
          <button
            type="button"
            class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-surface-2 text-base font-semibold text-slate-200 transition-transform active:scale-[0.98]"
            onclick={() => nextUp && selectItem(nextUp.itemId)}
            disabled={!nextUp}
          >
            <Icon name="play" size={20} />
            {nextUp ? `Next: ${nextUp.name}` : 'Everything done'}
          </button>
        {/if}

        <button
          type="button"
          class="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-slate-400 transition-transform active:scale-95"
          onclick={exit}
        >
          <Icon name="close" size={14} />
          Exit session · your logged sets are saved
        </button>
      </div>
    {/if}
  </div>
{/if}
