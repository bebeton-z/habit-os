<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import { getDB } from '../lib/db';
  import { getSetting, setSetting } from '../lib/db/settings';
  import { playClick } from '../lib/feedback/audio';
  import { isHapticsSupported, pulse } from '../lib/feedback/haptics';
  import {
    feedbackState,
    setHapticsEnabled,
    setSoundEnabled
  } from '../lib/state/feedback.svelte';
  import { loadGoals, goalsState, currentGoalText, currentGoalDate, saveGoal } from '../lib/state/goals.svelte';
  import { loadProfile, profileState, setUserName } from '../lib/state/profile.svelte';

  const SELF_TEST_KEY = 'diag:self-test';

  let dbVersion = $state<number | null>(null);
  let storedAt = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);

  let nameDraft = $state('');
  let nameSaving = $state(false);
  let nameError = $state<string | null>(null);

  let physiqueDraft = $state('');
  let generalDraft = $state('');
  let physiqueSaving = $state(false);
  let generalSaving = $state(false);

  let feedbackError = $state<string | null>(null);
  let hapticsSupported = $state(true);

  const physiqueCurrent = $derived(currentGoalText('physique'));
  const generalCurrent = $derived(currentGoalText('general'));
  const physiqueChanged = $derived(
    physiqueDraft.trim().length > 0 && physiqueDraft.trim() !== physiqueCurrent
  );
  const generalChanged = $derived(
    generalDraft.trim().length > 0 && generalDraft.trim() !== generalCurrent
  );
  const nameChanged = $derived(
    nameDraft.trim().length > 0 && nameDraft.trim() !== profileState.name
  );

  const storedAtLabel = $derived(
    storedAt ? new Date(storedAt).toLocaleString('en-US') : 'No test value stored yet.'
  );

  async function refresh(): Promise<void> {
    try {
      const db = await getDB();
      dbVersion = db.version;
      storedAt = (await getSetting<string>(SELF_TEST_KEY)) ?? null;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function runSelfTest(): Promise<void> {
    busy = true;
    error = null;
    try {
      const stamp = new Date().toISOString();
      await setSetting(SELF_TEST_KEY, stamp);
      const readBack = await getSetting<string>(SELF_TEST_KEY);
      if (readBack !== stamp) {
        throw new Error('Stored value did not match the written value.');
      }
      storedAt = readBack;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    hapticsSupported = isHapticsSupported();
    void refresh();
    void loadProfile().then(() => {
      nameDraft = profileState.name;
    });
    void loadGoals().then(() => {
      physiqueDraft = currentGoalText('physique');
      generalDraft = currentGoalText('general');
    });
  });

  function reportFeedbackError(cause: unknown): void {
    feedbackError = cause instanceof Error ? cause.message : String(cause);
  }

  async function toggleSound(): Promise<void> {
    const next = !feedbackState.sound;
    feedbackError = null;
    try {
      await setSoundEnabled(next);
      if (next) playClick();
    } catch (cause) {
      reportFeedbackError(cause);
    }
  }

  async function toggleHaptics(): Promise<void> {
    const next = !feedbackState.haptics;
    feedbackError = null;
    try {
      await setHapticsEnabled(next);
      if (next) pulse();
    } catch (cause) {
      reportFeedbackError(cause);
    }
  }

  async function handlePhysiqueSave(): Promise<void> {
    if (physiqueSaving || !physiqueChanged) return;
    physiqueSaving = true;
    playClick();
    pulse();
    const saved = await saveGoal('physique', physiqueDraft);
    if (saved) {
      physiqueDraft = currentGoalText('physique');
    }
    physiqueSaving = false;
  }

  async function handleGeneralSave(): Promise<void> {
    if (generalSaving || !generalChanged) return;
    generalSaving = true;
    playClick();
    pulse();
    const saved = await saveGoal('general', generalDraft);
    if (saved) {
      generalDraft = currentGoalText('general');
    }
    generalSaving = false;
  }

  async function handleNameSave(): Promise<void> {
    if (nameSaving || !nameChanged) return;
    nameSaving = true;
    nameError = null;
    try {
      await setUserName(nameDraft);
      nameDraft = profileState.name;
      playClick();
      pulse();
    } catch (cause) {
      nameError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      nameSaving = false;
    }
  }
</script>

<section class="space-y-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header>
    <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
      Preferences
    </p>
    <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-50">Settings</h1>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Configure your goals, API keys, and backup. All data stays on your device.
    </p>
  </header>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-300">
        <Icon name="today" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Your name</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Shown in the Today greeting. Everything stays on this device.
    </p>

    <div class="mt-3 flex gap-2">
      <input
        type="text"
        id="user-name-input"
        class="flex-1 min-h-12 rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
        placeholder="Your name"
        autocomplete="off"
        maxlength={40}
        bind:value={nameDraft}
      />
      <button
        type="button"
        class="min-h-12 px-4 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
        disabled={nameSaving || !nameChanged}
        onclick={handleNameSave}
      >
        {nameSaving ? 'Saving…' : 'Save'}
      </button>
    </div>

    {#if nameError}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {nameError}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-4">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-emerald-300">
        <Icon name="check" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Feedback</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Tap feedback for every log. Both toggles save to this device and apply instantly.
    </p>

    <div class="mt-3 space-y-2">
      <button
        type="button"
        role="switch"
        aria-checked={feedbackState.sound}
        class="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-white/5 bg-surface-2 px-3 text-left transition-transform active:scale-[0.99]"
        onclick={() => void toggleSound()}
      >
        <span class="min-w-0">
          <span class="block text-sm font-medium text-slate-100">Sound</span>
          <span class="mt-0.5 block text-[11px] text-slate-400">
            {feedbackState.sound ? 'Click and completion chord on' : 'Muted'}
          </span>
        </span>
        <span
          class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors {feedbackState.sound
            ? 'bg-accent'
            : 'bg-white/10'}"
        >
          <span
            class="absolute h-5 w-5 rounded-full bg-white transition-transform duration-200 {feedbackState.sound
              ? 'translate-x-6'
              : 'translate-x-1'}"
          ></span>
        </span>
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={feedbackState.haptics}
        class="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-white/5 bg-surface-2 px-3 text-left transition-transform active:scale-[0.99]"
        onclick={() => void toggleHaptics()}
      >
        <span class="min-w-0">
          <span class="block text-sm font-medium text-slate-100">Haptics</span>
          <span class="mt-0.5 block text-[11px] text-slate-400">
            {#if !hapticsSupported}
              Not supported on this device
            {:else if feedbackState.haptics}
              Vibration pulse on
            {:else}
              Vibration off
            {/if}
          </span>
        </span>
        <span
          class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors {feedbackState.haptics
            ? 'bg-accent'
            : 'bg-white/10'}"
        >
          <span
            class="absolute h-5 w-5 rounded-full bg-white transition-transform duration-200 {feedbackState.haptics
              ? 'translate-x-6'
              : 'translate-x-1'}"
          ></span>
        </span>
      </button>
    </div>

    {#if feedbackError}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {feedbackError}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/10 text-amber-300">
        <Icon name="weight" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Physique Goal</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Your current physique target (e.g., "Lose 5 kg", "Build visible abs", "Reach 12% body fat").
    </p>

    <div class="mt-3 space-y-2">
      <div class="flex items-center gap-2">
        <span class="text-xs font-medium text-slate-400">Current goal</span>
        <p class="mt-0.5 text-sm text-slate-300 flex-1">
          {#if physiqueCurrent}
            {physiqueCurrent}
          {:else}
            <span class="text-slate-500">Not set</span>
          {/if}
          {#if currentGoalDate('physique')}
            <span class="ml-2 text-[11px] text-slate-500">(since {currentGoalDate('physique')})</span>
          {/if}
        </p>
      </div>

      <div class="flex gap-2">
        <input
          type="text"
          id="physique-goal-input"
          class="flex-1 min-h-12 rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
          placeholder="e.g. Lose 5 kg by summer"
          bind:value={physiqueDraft}
          maxlength={120}
        />
        <button
          type="button"
          class="min-h-12 px-4 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
          disabled={physiqueSaving || !physiqueChanged}
          onclick={handlePhysiqueSave}
        >
          {physiqueSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>

    {#if goalsState.error}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {goalsState.error}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300">
        <Icon name="note" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">General Goal</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Any other goal you want to track (e.g., "Run 5k under 25 min", "Read 20 books this year", "Meditate daily").
    </p>

    <div class="mt-3 space-y-2">
      <div class="flex items-center gap-2">
        <span class="text-xs font-medium text-slate-400">Current goal</span>
        <p class="mt-0.5 text-sm text-slate-300 flex-1">
          {#if generalCurrent}
            {generalCurrent}
          {:else}
            <span class="text-slate-500">Not set</span>
          {/if}
          {#if currentGoalDate('general')}
            <span class="ml-2 text-[11px] text-slate-500">(since {currentGoalDate('general')})</span>
          {/if}
        </p>
      </div>

      <div class="flex gap-2">
        <input
          type="text"
          id="general-goal-input"
          class="flex-1 min-h-12 rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
          placeholder="e.g. Run 5k under 25 min"
          bind:value={generalDraft}
          maxlength={120}
        />
        <button
          type="button"
          class="min-h-12 px-4 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
          disabled={generalSaving || !generalChanged}
          onclick={handleGeneralSave}
        >
          {generalSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>

    {#if goalsState.error}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {goalsState.error}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <h2 class="text-sm font-semibold text-slate-200">Local storage check</h2>

    <dl class="mt-3 space-y-2 text-sm">
      <div class="flex items-baseline justify-between gap-3">
        <dt class="text-slate-400">Database</dt>
        <dd class="text-right font-medium text-slate-200">
          {dbVersion === null ? 'Opening…' : `IndexedDB v${dbVersion} ready`}
        </dd>
      </div>
      <div class="flex items-baseline justify-between gap-3">
        <dt class="text-slate-400">Last test write</dt>
        <dd class="text-right font-medium text-slate-200">{storedAtLabel}</dd>
      </div>
    </dl>

    <button
      type="button"
      class="mt-4 min-h-12 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-60"
      disabled={busy}
      onclick={() => void runSelfTest()}
    >
      {busy ? 'Writing…' : 'Run storage test'}
    </button>

    <p class="mt-3 text-xs leading-5 text-slate-500">
      Run the test, then reload or close and reopen the app. If the timestamp is still
      shown, IndexedDB persistence is working on this device.
    </p>

    {#if error}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {error}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <h2 class="text-sm font-semibold text-slate-200">Units</h2>
    <p class="mt-1.5 text-sm leading-6 text-slate-400">
      Weight is stored in kilograms. Weeks start on Monday, which also drives the automatic
      Weekly Brief.
    </p>
  </div>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <h2 class="text-sm font-semibold text-slate-200">Coming soon</h2>
    <ul class="mt-2 space-y-1.5 text-sm text-slate-400">
      <li>Gemini API key (for AI chat)</li>
      <li>Google Drive backup (via Apps Script)</li>
      <li>Export / Import JSON</li>
    </ul>
  </div>
</section>