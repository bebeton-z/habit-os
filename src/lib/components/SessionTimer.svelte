<script lang="ts">
  import Icon from './Icon.svelte';
  import { playChime, playClick } from '../feedback/audio';
  import { pulse } from '../feedback/haptics';
  import {
    bodyState,
    completeSessionSet,
    sessionItems,
    skipItem,
    undoSessionSet,
    undoSkipItem,
    type SessionItem
  } from '../state/body.svelte';
  import { closeSession, sessionState } from '../state/session.svelte';
  import { feedbackState, setSoundEnabled } from '../state/feedback.svelte';
  import {
    setVoiceEnabled,
    startVoiceListening,
    stopVoiceListening,
    voiceState
  } from '../state/voice.svelte';

  type Phase = 'ready' | 'exercise' | 'rest';

  let selectedId = $state<string | null>(null);
  let phase = $state<Phase>('ready');
  let running = $state(false);
  let remaining = $state(0);
  let elapsed = $state(0);
  let countingUp = $state(false);
  let interval: ReturnType<typeof setInterval> | null = null;
  let deadline = 0;
  let elapsedBase = 0;
  let startedAt = 0;

  const items = $derived(sessionItems(sessionState.scope));
  const isStretchScope = $derived(sessionState.scope === 'stretches');
  const current = $derived(
    items.find((item) => item.itemId === selectedId) ??
      items.find((item) => !item.skipped && item.completedSets < item.targetSets) ??
      items[0] ??
      null
  );

  const displaySet = $derived(
    current
      ? Math.min(
          current.targetSets,
          current.completedSets +
            (phase === 'rest' || current.completedSets >= current.targetSets ? 0 : 1)
        )
      : 0
  );

  const allDone = $derived(
    items.length > 0 &&
      items.every((item) => item.skipped || item.completedSets >= item.targetSets)
  );

  /** First pending item after the current one, used by the rest screen. */
  const nextQueued = $derived.by(() => {
    if (!current) return null;
    const blockItems = current.blockItemIds
      .map((itemId) => items.find((entry) => entry.itemId === itemId))
      .filter((entry): entry is SessionItem => entry !== undefined);
    const pendingInBlock = blockItems.find(
      (entry) => !entry.skipped && entry.completedSets < entry.targetSets
    );
    if (pendingInBlock) return pendingInBlock;
    return (
      items.find((entry) => !entry.skipped && entry.completedSets < entry.targetSets) ?? null
    );
  });

  function clearTimer(): void {
    if (interval) {
      clearInterval(interval);
      interval = null;
    }
  }

  function resetTimer(): void {
    clearTimer();
    running = false;
    countingUp = false;
    phase = 'ready';
    remaining = 0;
    elapsed = 0;
    elapsedBase = 0;
  }

  function formatTime(seconds: number): string {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    return `${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function startCountdown(seconds: number, next: Phase): void {
    clearTimer();
    phase = next;
    countingUp = false;
    elapsed = 0;
    remaining = seconds;
    running = true;
    deadline = Date.now() + seconds * 1000;
    interval = setInterval(tick, 200);
  }

  function startCountUp(): void {
    clearTimer();
    phase = 'exercise';
    countingUp = true;
    remaining = 0;
    elapsed = 0;
    elapsedBase = 0;
    startedAt = Date.now();
    running = true;
    interval = setInterval(tick, 200);
  }

  function beginSet(item: SessionItem): void {
    if (item.completedSets >= item.targetSets) return;
    if (item.mode === 'time') startCountdown(item.durationSec ?? 30, 'exercise');
    else startCountUp();
  }

  function startExercise(): void {
    if (current) beginSet(current);
  }

  /**
   * Next exercise in the same superset round. Returns `null` when the round
   * ended, which is when the single rest countdown starts.
   */
  function nextSupersetItem(finished: SessionItem): SessionItem | null {
    if (finished.kind !== 'superset' || finished.blockItemIds.length < 2) return null;
    const fresh = sessionItems(sessionState.scope);
    const blockItems = finished.blockItemIds
      .map((itemId) => fresh.find((entry) => entry.itemId === itemId))
      .filter((entry): entry is SessionItem => entry !== undefined);
    const index = blockItems.findIndex((entry) => entry.itemId === finished.itemId);
    const justCompleted = blockItems[index];
    if (!justCompleted) return null;

    for (let cursor = index + 1; cursor < blockItems.length; cursor += 1) {
      const candidate = blockItems[cursor];
      if (!candidate) continue;
      if (
        !candidate.skipped &&
        candidate.completedSets < candidate.targetSets &&
        candidate.completedSets < justCompleted.completedSets
      ) {
        return candidate;
      }
    }
    return null;
  }

  /** After rest: next superset round, next set, or the next exercise. */
  function advanceAfterRest(): void {
    if (!current) return;
    const fresh = sessionItems(sessionState.scope);
    const blockItems = current.blockItemIds
      .map((itemId) => fresh.find((entry) => entry.itemId === itemId))
      .filter((entry): entry is SessionItem => entry !== undefined);
    const pending =
      blockItems.find((entry) => !entry.skipped && entry.completedSets < entry.targetSets) ??
      fresh.find((entry) => !entry.skipped && entry.completedSets < entry.targetSets) ??
      null;
    if (!pending) {
      phase = 'ready';
      return;
    }
    selectedId = pending.itemId;
    beginSet(pending);
  }

  /** Logs the just-finished set, then continues the superset or starts rest. */
  function finishSet(actualDurationSec: number | null): void {
    if (!current) return;
    const item = current;

    playChime();
    pulse([18, 40, 18]);
    clearTimer();
    running = false;
    countingUp = false;
    remaining = 0;
    elapsed = 0;
    elapsedBase = 0;

    const logged = completeSessionSet(item.itemId, actualDurationSec);
    if (!logged) {
      phase = 'ready';
      return;
    }

    // Superset: go straight into the next exercise with zero rest.
    const nextInRound = nextSupersetItem(item);
    if (nextInRound) {
      selectedId = nextInRound.itemId;
      phase = 'ready';
      return;
    }

    const restSec = item.blockRestSec;
    if (restSec > 0) startCountdown(restSec, 'rest');
    else phase = 'ready';
  }

  function finishPhase(): void {
    if (!current) return;

    if (phase === 'exercise') {
      // Timed sets finish at 0:00; rep sets finish with the button.
      if (current.mode === 'time') finishSet(current.durationSec ?? 30);
      return;
    }

    if (phase === 'rest') {
      playChime();
      pulse(12);
      clearTimer();
      running = false;
      remaining = 0;
      advanceAfterRest();
    }
  }

  function tick(): void {
    if (!running) return;
    if (countingUp) {
      elapsed = elapsedBase + (Date.now() - startedAt) / 1000;
      return;
    }
    const left = Math.max(0, (deadline - Date.now()) / 1000);
    remaining = left;
    if (left <= 0) finishPhase();
  }

  function togglePause(): void {
    if (phase !== 'exercise' && phase !== 'rest') return;
    if (running) {
      if (countingUp) {
        elapsedBase += (Date.now() - startedAt) / 1000;
        elapsed = elapsedBase;
      } else {
        remaining = Math.max(0, (deadline - Date.now()) / 1000);
      }
      clearTimer();
      running = false;
    } else {
      if (countingUp) startedAt = Date.now();
      else deadline = Date.now() + remaining * 1000;
      running = true;
      interval = setInterval(tick, 200);
    }
  }

  function completeRepSet(): void {
    if (phase !== 'exercise' || !current || current.mode !== 'reps') return;
    finishSet(Math.max(1, Math.round(elapsed)));
  }

  /** Undo the last logged set and cancel any rest it triggered. */
  function undoSet(): void {
    if (!current) return;
    const itemId = current.itemId;
    resetTimer();
    undoSessionSet(itemId);
  }

  function selectItem(itemId: string): void {
    selectedId = itemId;
    resetTimer();
  }

  function exit(): void {
    stopVoiceListening();
    resetTimer();
    closeSession();
  }

  function skipRest(): void {
    if (phase !== 'rest') return;
    clearTimer();
    running = false;
    remaining = 0;
    advanceAfterRest();
  }

  /** Skips the selected exercise (or undoes the skip) and moves on cleanly. */
  function skipCurrent(): void {
    if (!current) return;
    playClick();
    resetTimer();

    if (current.skipped) {
      undoSkipItem(current.itemId);
      return;
    }

    const itemId = current.itemId;
    skipItem(itemId);
    const fresh = sessionItems(sessionState.scope);
    const next = fresh.find(
      (item) => item.itemId !== itemId && !item.skipped && item.completedSets < item.targetSets
    );
    selectedId = next?.itemId ?? itemId;
    phase = 'ready';
  }

  function toggleSound(): void {
    playClick();
    void setSoundEnabled(!feedbackState.sound);
  }

  /** One hands-free action for every trigger phrase. */
  function voiceAction(): void {
    if (!sessionState.open || !current) return;
    if (phase === 'exercise') {
      if (current.mode === 'time') {
        const planned = current.durationSec ?? 30;
        finishSet(Math.max(1, Math.round(planned - remaining)));
      } else {
        completeRepSet();
      }
      return;
    }
    if (phase === 'rest') {
      skipRest();
      return;
    }
    startExercise();
  }

  function toggleVoice(): void {
    if (!voiceState.supported) return;
    playClick();
    pulse();
    void setVoiceEnabled(!voiceState.enabled);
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

  // Listening runs only while the overlay is open and the toggle is on.
  $effect(() => {
    const active = sessionState.open && voiceState.enabled && voiceState.supported;
    if (active) startVoiceListening(voiceAction);
    else stopVoiceListening();
    return () => stopVoiceListening();
  });
</script>

{#if sessionState.open}
  <div
    class="fixed inset-0 z-[80] flex flex-col bg-surface-0 pt-[calc(1rem+env(safe-area-inset-top))]"
    role="dialog"
    aria-modal="true"
    aria-label={isStretchScope ? 'Stretch session' : 'Workout session'}
  >
    <header class="flex items-center justify-between gap-3 px-5">
      <div class="min-w-0">
        <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
          {isStretchScope ? 'Stretches session' : 'Workout session'}
        </p>
        <p class="mt-0.5 truncate text-[11px] text-slate-500">
          {allDone
            ? 'Every scheduled exercise is complete'
            : `${items.length} ${isStretchScope ? 'stretches' : 'exercises'} scheduled today`}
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
        <p class="text-sm font-medium text-slate-200">
          {isStretchScope ? 'No stretches scheduled for today' : 'No workout exercises scheduled for today'}
        </p>
        <p class="text-xs leading-5 text-slate-500">
          {#if isStretchScope}
            Add Wake-up, Post-workout, or Bedtime stretches on the Body screen, then start again.
          {:else}
            Add workout exercises on the Body screen, then start the workout again.
          {/if}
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
            {isStretchScope ? 'Stretch' : 'Exercise'}
          </span>
          <select
            class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm font-medium text-slate-100 outline-none focus:border-accent/60"
            value={current.itemId}
            aria-label={isStretchScope ? 'Choose stretch' : 'Choose exercise'}
            onchange={(event) => selectItem(event.currentTarget.value)}
          >
            {#each items as item (item.itemId)}
              <option value={item.itemId}>
                {item.name} · {item.groupLabel} · {item.completedSets}/{item.targetSets} sets{#if item.skipped} · Skipped{/if}
              </option>
            {/each}
          </select>
        </label>

        <div
          class="mt-2 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-surface-2 px-3 py-2"
        >
          <div class="min-w-0">
            <p class="flex items-center gap-1.5 text-xs font-medium text-slate-200">
              Voice Start
              {#if voiceState.enabled && voiceState.listening}
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
              {/if}
            </p>
            <p class="mt-0.5 text-[11px] leading-4 text-slate-500">
              {#if !voiceState.supported}
                Voice Start is not supported in this browser.
              {:else if voiceState.error}
                {voiceState.error}
              {:else if voiceState.enabled}
                Listening for "start", "go", "next", or "done".
              {:else}
                Optional hands-free trigger for sets and rest.
              {/if}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={voiceState.enabled}
            aria-label="Voice Start"
            disabled={!voiceState.supported}
            title={voiceState.supported
              ? 'Start and finish sets by voice'
              : 'Voice Start is not supported in this browser'}
            class="min-h-11 min-w-16 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-transform active:scale-95 disabled:opacity-40 {voiceState.enabled
              ? 'border-accent/40 bg-accent/15 text-emerald-200'
              : 'border-white/10 bg-surface-1 text-slate-300'}"
            onclick={toggleVoice}
          >
            {voiceState.enabled ? 'On' : 'Off'}
          </button>
        </div>

        <div
          class="mt-2 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-surface-2 px-3 py-2"
        >
          <div class="min-w-0">
            <p class="text-xs font-medium text-slate-200">Completion chime</p>
            <p class="mt-0.5 text-[11px] leading-4 text-slate-500">
              {feedbackState.sound
                ? 'Sound on for sets, sessions, and the daily chord.'
                : 'Muted. Turn On to hear chimes again.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={feedbackState.sound}
            aria-label="Session sound"
            class="min-h-11 min-w-16 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-transform active:scale-95 {feedbackState.sound
              ? 'border-accent/40 bg-accent/15 text-emerald-200'
              : 'border-white/10 bg-surface-1 text-slate-300'}"
            onclick={toggleSound}
          >
            {feedbackState.sound ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      <div class="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p class="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
          {current.groupLabel}{#if current.kind === 'superset'} · Superset{/if}
        </p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-slate-50">{current.name}</h1>
        <p class="mt-1 text-sm tabular-nums text-slate-400">
          Set {displaySet} of {current.targetSets}
        </p>
        {#if current.skipped}
          <p
            class="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
          >
            <Icon name="skip" size={12} />
            Skipped for today
          </p>
        {/if}

        {#if phase === 'rest'}
          <p class="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">Rest</p>
          <p class="mt-2 text-6xl font-semibold tabular-nums leading-none text-sky-200">
            {formatTime(remaining)}
          </p>
          {#if nextQueued}
            <p class="mt-3 max-w-[16rem] truncate text-xs text-slate-500">
              {nextQueued.itemId === current.itemId
                ? `Next: set ${Math.min(current.targetSets, current.completedSets + 1)} of ${current.targetSets}`
                : `Next: ${nextQueued.name}`}
            </p>
          {/if}
        {:else if phase === 'exercise'}
          <p class="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            Working
          </p>
          <p class="mt-2 text-6xl font-semibold tabular-nums leading-none text-emerald-200">
            {current.mode === 'time' ? formatTime(remaining) : formatTime(elapsed)}
          </p>
          <p class="mt-3 text-xs text-slate-500">
            {#if current.mode === 'time'}
              Timed set · chime at 0:00
            {:else}
              Target: {current.reps ?? 0} reps{#if typeof current.weightKg === 'number'} · {current.weightKg} kg{/if}
            {/if}
          </p>
        {:else}
          <div class="mt-8 flex h-[68px] flex-col items-center justify-center">
            {#if current.skipped}
              <p class="text-2xl font-semibold text-slate-300">Skipped</p>
              <p class="mt-1 text-xs text-slate-500">Undo Skip puts it back in today's plan.</p>
            {:else if current.completedSets >= current.targetSets}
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
              <p class="mt-1 text-xs text-slate-500">
                Start the set to run the stopwatch, then tap Finish Set.
              </p>
            {/if}
          </div>
        {/if}
      </div>

      <div class="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {#if phase === 'exercise' && current.mode === 'reps'}
          <button
            type="button"
            class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-slate-950 transition-transform active:scale-[0.98]"
            onclick={completeRepSet}
          >
            <Icon name="check" size={20} />
            Finish Set (+1)
          </button>
          <button
            type="button"
            class="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.99]"
            onclick={togglePause}
          >
            <Icon name={running ? 'pause' : 'play'} size={18} />
            {running ? 'Pause' : 'Resume'}
          </button>
        {:else if phase === 'exercise' || phase === 'rest'}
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
        {:else if !current.skipped && current.completedSets < current.targetSets}
          <button
            type="button"
            class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-slate-950 transition-transform active:scale-[0.98]"
            onclick={startExercise}
          >
            <Icon name="play" size={20} />
            Start Set
          </button>
        {:else}
          <button
            type="button"
            class="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-surface-2 text-base font-semibold text-slate-200 transition-transform active:scale-[0.98]"
            onclick={() => nextQueued && selectItem(nextQueued.itemId)}
            disabled={!nextQueued}
          >
            <Icon name="play" size={20} />
            {nextQueued ? `Next: ${nextQueued.name}` : 'Everything done'}
          </button>
        {/if}

        <button
          type="button"
          class="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-surface-2 text-xs font-semibold text-slate-300 transition-transform active:scale-[0.99]"
          onclick={skipCurrent}
        >
          <Icon name={current.skipped ? 'restore' : 'skip'} size={15} />
          {current.skipped ? 'Undo Skip' : 'Skip Exercise'}
        </button>

        {#if current.completedSets > 0 && !current.skipped}
          <button
            type="button"
            class="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/5 text-xs font-semibold text-rose-300 transition-transform active:scale-[0.99]"
            onclick={undoSet}
          >
            <Icon name="restore" size={15} />
            Undo Set (-1)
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
