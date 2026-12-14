<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import { playClick } from '../lib/feedback/audio';
  import { isHapticsSupported, pulse } from '../lib/feedback/haptics';
  import {
    feedbackState,
    setHapticsEnabled,
    setSoundEnabled
  } from '../lib/state/feedback.svelte';
  import { loadGoals, goalsState, currentGoalText, currentGoalDate, saveGoal } from '../lib/state/goals.svelte';
  import { loadProfile, profileState, setUserName } from '../lib/state/profile.svelte';
  import { goBack, goTo } from '../lib/state/app.svelte';
  import { aiState, clearAiKey, loadAiKey, saveAiKey } from '../lib/state/ai.svelte';
  import { loadFeedbackPrefs } from '../lib/state/feedback.svelte';
  import { setTheme, themeState, type ThemeMode } from '../lib/state/theme.svelte';
  import {
    reminderPermissionLabel,
    reminderState,
    setNightReminderEnabled
  } from '../lib/state/reminder.svelte';
  import { loadToday } from '../lib/state/today.svelte';
  import { loadBody } from '../lib/state/body.svelte';
  import { loadChats } from '../lib/state/chats.svelte';
  import { loadCatalogState } from '../lib/state/catalog.svelte';
  import { loadPriorities } from '../lib/state/priorities.svelte';
  import { exportFullBackup, exportGranularCsv } from '../lib/sync/export';
  import { applyBackup, backupSummary, parseBackupPayload } from '../lib/sync/import';
  import { fetchDriveBackup, markDriveInSync, syncNow } from '../lib/sync/drive';
  import {
    armDriveSync,
    disarmDriveSync,
    driveState,
    loadDriveSyncSettings,
    saveDriveSyncUrl
  } from '../lib/state/drive.svelte';

  let nameDraft = $state('');
  let nameSaving = $state(false);
  let nameError = $state<string | null>(null);

  let physiqueDraft = $state('');
  let generalDraft = $state('');
  let physiqueSaving = $state(false);
  let generalSaving = $state(false);

  let feedbackError = $state<string | null>(null);
  let hapticsSupported = $state(true);

  let reminderBusy = $state(false);
  let reminderError = $state<string | null>(null);

  const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' }
  ];

  let keyDraft = $state('');
  let keyVisible = $state(false);
  let keySaving = $state(false);
  let keyError = $state<string | null>(null);

  let exportingCsv = $state(false);
  let exportingJson = $state(false);
  let importBusy = $state(false);
  let exportNote = $state<string | null>(null);
  let exportError = $state<string | null>(null);
  let fileInput: HTMLInputElement | null = null;

  let driveUrlDraft = $state('');
  let driveUrlSaving = $state(false);
  let driveBusy = $state(false);
  let driveNote = $state<string | null>(null);
  let driveError = $state<string | null>(null);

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
  const keyChanged = $derived(keyDraft.trim().length > 0 && keyDraft.trim() !== aiState.apiKey);
  const driveUrlChanged = $derived(driveUrlDraft.trim() !== driveState.url);
  const driveSyncing = $derived(driveState.status === 'syncing');

  const syncStatusLabel = $derived(
    driveState.status === 'syncing'
      ? 'Syncing…'
      : driveState.status === 'synced'
        ? 'Synced'
        : driveState.status === 'error'
          ? 'Sync error'
          : 'Idle'
  );

  const syncStatusClass = $derived(
    driveState.status === 'syncing'
      ? 'text-sky-300'
      : driveState.status === 'synced'
        ? 'text-emerald-300'
        : driveState.status === 'error'
          ? 'text-rose-300'
          : 'text-slate-400'
  );

  onMount(() => {
    hapticsSupported = isHapticsSupported();
    void loadProfile().then(() => {
      nameDraft = profileState.name;
    });
    void loadAiKey().then(() => {
      keyDraft = aiState.apiKey;
    });
    void loadGoals().then(() => {
      physiqueDraft = currentGoalText('physique');
      generalDraft = currentGoalText('general');
    });
    void loadDriveSyncSettings().then(() => {
      driveUrlDraft = driveState.url;
    });
  });

  function messageOf(cause: unknown): string {
    return cause instanceof Error ? cause.message : String(cause);
  }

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

  async function chooseTheme(mode: ThemeMode): Promise<void> {
    if (themeState.mode === mode) return;
    playClick();
    pulse();
    try {
      await setTheme(mode);
    } catch (cause) {
      feedbackError = messageOf(cause);
    }
  }

  async function toggleNightReminder(): Promise<void> {
    if (reminderBusy) return;
    reminderBusy = true;
    reminderError = null;
    try {
      await setNightReminderEnabled(!reminderState.enabled);
      playClick();
      pulse();
    } catch (cause) {
      reminderError = messageOf(cause);
    } finally {
      reminderBusy = false;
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

  async function handleKeySave(): Promise<void> {
    if (keySaving) return;
    const trimmed = keyDraft.trim();
    if (!trimmed) {
      keyError = 'Paste your Gemini API key first.';
      return;
    }
    keySaving = true;
    keyError = null;
    try {
      await saveAiKey(trimmed);
      keyDraft = aiState.apiKey;
      playClick();
      pulse();
    } catch (cause) {
      keyError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      keySaving = false;
    }
  }

  async function handleKeyClear(): Promise<void> {
    if (keySaving) return;
    keySaving = true;
    keyError = null;
    try {
      await clearAiKey();
      keyDraft = '';
      playClick();
      pulse();
    } catch (cause) {
      keyError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      keySaving = false;
    }
  }

  async function handleExportCsv(): Promise<void> {
    if (exportingCsv) return;
    exportingCsv = true;
    exportError = null;
    exportNote = null;
    try {
      const filename = await exportGranularCsv();
      exportNote = `Saved ${filename}`;
      playClick();
      pulse();
    } catch (cause) {
      exportError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      exportingCsv = false;
    }
  }

  async function handleExportJson(): Promise<void> {
    if (exportingJson) return;
    exportingJson = true;
    exportError = null;
    exportNote = null;
    try {
      const filename = await exportFullBackup();
      exportNote = `Saved ${filename}`;
      playClick();
      pulse();
    } catch (cause) {
      exportError = messageOf(cause);
    } finally {
      exportingJson = false;
    }
  }

  /** Re-hydrates every rune module after a restore/import replaced the data. */
  async function reloadLocalState(): Promise<void> {
    // Today and Body both lazily create the current day, so run them in order
    // rather than racing two idempotent clones.
    await loadToday();
    await loadBody();
    await Promise.all([
      loadChats(),
      loadGoals(),
      loadProfile(),
      loadPriorities(),
      loadFeedbackPrefs(),
      loadAiKey(),
      loadCatalogState(),
      loadDriveSyncSettings()
    ]);
    nameDraft = profileState.name;
    keyDraft = aiState.apiKey;
    physiqueDraft = currentGoalText('physique');
    generalDraft = currentGoalText('general');
    driveUrlDraft = driveState.url;
  }

  function importConfirmation(summary: string): string {
    return [
      'Import this backup and replace all local data on this device?',
      '',
      summary,
      '',
      'This cannot be undone. Your Gemini API key stays on this device unless the backup includes one.'
    ].join('\n');
  }

  async function handleImportFile(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || importBusy) return;

    importBusy = true;
    exportError = null;
    exportNote = null;
    try {
      const backup = parseBackupPayload(await file.text());
      if (!window.confirm(importConfirmation(backupSummary(backup)))) {
        exportNote = 'Import cancelled. Nothing changed.';
        return;
      }

      const result = await applyBackup(backup);
      await reloadLocalState();
      await disarmDriveSync();
      exportNote = `Imported ${result.habits} habits, ${result.days} logged days, and ${result.threads} chats.`;
      playClick();
      pulse();
    } catch (cause) {
      exportError = messageOf(cause);
    } finally {
      importBusy = false;
    }
  }

  async function handleDriveUrlSave(): Promise<void> {
    if (driveUrlSaving || !driveUrlChanged) return;
    if (driveUrlDraft.trim() && !/^https?:\/\//i.test(driveUrlDraft.trim())) {
      driveError = 'Paste the full Web App URL that starts with https://.';
      return;
    }
    driveUrlSaving = true;
    driveError = null;
    driveNote = null;
    try {
      await saveDriveSyncUrl(driveUrlDraft);
      driveUrlDraft = driveState.url;
      playClick();
      pulse();
    } catch (cause) {
      driveError = messageOf(cause);
    } finally {
      driveUrlSaving = false;
    }
  }

  async function handleSyncNow(): Promise<void> {
    if (driveSyncing || !driveState.url) return;
    driveBusy = true;
    driveError = null;
    driveNote = null;
    try {
      const result = await syncNow();
      if (!result.ok) driveError = result.message;
      else {
        driveNote = 'Backup uploaded to Google Drive.';
        playClick();
        pulse();
      }
    } catch (cause) {
      driveError = messageOf(cause);
    } finally {
      driveBusy = false;
    }
  }

  async function handleRestoreFromDrive(): Promise<void> {
    if (driveBusy || driveSyncing || !driveState.url) return;
    driveBusy = true;
    driveError = null;
    driveNote = null;
    try {
      const backup = await fetchDriveBackup();
      if (!window.confirm(importConfirmation(backupSummary(backup)))) {
        driveNote = 'Restore cancelled. Nothing changed.';
        return;
      }

      const result = await applyBackup(backup);
      await armDriveSync();
      markDriveInSync();
      await reloadLocalState();
      driveNote = `Restored ${result.habits} habits, ${result.days} logged days, and ${result.threads} chats.`;
      playClick();
      pulse();
    } catch (cause) {
      driveError = messageOf(cause);
    } finally {
      driveBusy = false;
    }
  }

  function clockLabel(timestamp: number): string {
    const date = new Date(timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
</script>

<section class="space-y-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header class="flex items-start gap-2">
    <button
      type="button"
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
      aria-label="Back"
      onclick={() => goBack()}
    >
      <Icon name="chevronLeft" size={20} />
    </button>
    <div class="min-w-0">
      <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
        Preferences
      </p>
      <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-50">Settings</h1>
      <p class="mt-2 text-sm leading-6 text-slate-400">
        Configure your coach, goals, and feedback. All data stays on your device.
      </p>
    </div>
  </header>

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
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

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
        <Icon name="shield" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">AI coach key</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Paste your own Gemini API key for the Chats screen. It is saved only on this device, never
      shown after saving, and never logged.
    </p>

    <div class="mt-3 flex gap-2">
      <div class="relative flex-1">
        <input
          type={keyVisible ? 'text' : 'password'}
          class="min-h-12 w-full rounded-xl border border-white/10 bg-surface-2 py-3 pl-3 pr-12 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
          placeholder="Paste Gemini API key"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          aria-label="Gemini API key"
          bind:value={keyDraft}
        />
        <button
          type="button"
          class="absolute right-0 top-0 flex h-12 w-12 items-center justify-center rounded-r-xl text-slate-400 transition-transform active:scale-90"
          aria-label={keyVisible ? 'Hide API key' : 'Show API key'}
          onclick={() => (keyVisible = !keyVisible)}
        >
          <Icon name={keyVisible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </div>
      <button
        type="button"
        class="min-h-12 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
        disabled={keySaving || !keyChanged}
        onclick={() => void handleKeySave()}
      >
        {keySaving ? 'Saving…' : 'Save'}
      </button>
    </div>

    <div class="mt-2 flex items-center justify-between gap-2">
      <p class="text-[11px] text-slate-500">
        {aiState.apiKey ? 'Key saved on this device' : 'No key saved yet'}
      </p>
      {#if aiState.apiKey}
        <button
          type="button"
          class="flex min-h-11 items-center rounded-lg px-2 text-[11px] font-medium text-slate-400 transition-transform active:scale-95"
          onclick={() => void handleKeyClear()}
        >
          Remove key
        </button>
      {/if}
    </div>

    {#if keyError}
      <p class="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {keyError}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-line bg-surface-1 p-4">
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
        class="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 text-left transition-transform active:scale-[0.99]"
        onclick={() => void toggleSound()}
      >
        <span class="min-w-0">
          <span class="block text-sm font-medium text-slate-100">Sound</span>
          <span class="mt-0.5 block text-[11px] text-slate-400">
            {feedbackState.sound ? 'Click, chords, and session chimes on' : 'Muted'}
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
        class="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 text-left transition-transform active:scale-[0.99]"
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

  <div class="rounded-2xl border border-line bg-surface-1 p-4">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-300">
        <Icon name="today" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Appearance</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Follow your phone or pick a theme. Both themes keep the same layout and colors of meaning.
    </p>

    <div
      class="mt-3 flex rounded-xl border border-line bg-surface-2 p-1"
      role="group"
      aria-label="Appearance"
    >
      {#each THEME_OPTIONS as option (option.value)}
        <button
          type="button"
          class="min-h-11 flex-1 rounded-lg text-sm font-medium transition-colors {themeState.mode ===
          option.value
            ? 'bg-surface-1 text-slate-100'
            : 'text-slate-400'}"
          aria-pressed={themeState.mode === option.value}
          onclick={() => void chooseTheme(option.value)}
        >
          {option.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="rounded-2xl border border-line bg-surface-1 p-4">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/10 text-amber-300">
        <Icon name="clock" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Night reminder</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      A local notification at 10:00 PM when today's night check-in is still empty. It fires while
      the app is open or when you return to it; Android can delay it while the app is closed.
    </p>

    <button
      type="button"
      role="switch"
      aria-checked={reminderState.enabled}
      class="mt-3 flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 text-left transition-transform active:scale-[0.99] disabled:opacity-60"
      disabled={reminderBusy}
      onclick={() => void toggleNightReminder()}
    >
      <span class="min-w-0">
        <span class="block text-sm font-medium text-slate-100">
          10:00 PM Night Check-in Reminder
        </span>
        <span class="mt-0.5 block text-[11px] text-slate-400">
          {#if reminderState.permission === 'unsupported'}
            Not supported on this device
          {:else if reminderState.enabled}
            On · {reminderPermissionLabel()}
          {:else}
            {reminderPermissionLabel()}
          {/if}
        </span>
      </span>
      <span
        class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors {reminderState.enabled
          ? 'bg-accent'
          : 'bg-white/10'}"
      >
        <span
          class="absolute h-5 w-5 rounded-full bg-white transition-transform duration-200 {reminderState.enabled
            ? 'translate-x-6'
            : 'translate-x-1'}"
        ></span>
      </span>
    </button>

    {#if reminderError}
      <p class="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {reminderError}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300">
        <Icon name="down" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Data & export</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Download a clean per-set CSV for spreadsheets, Python, or an external AI, or save and restore a
      complete JSON backup. Export files are created on this device; use Google Drive Sync below for
      a cloud copy.
    </p>

    <div class="mt-3 space-y-2">
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-50"
        disabled={exportingCsv}
        onclick={() => void handleExportCsv()}
      >
        <Icon name="down" size={16} />
        {exportingCsv ? 'Building CSV…' : 'Export Granular CSV'}
      </button>
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-2 px-4 text-sm font-semibold text-slate-200 transition-transform active:scale-[0.98] disabled:opacity-50"
        disabled={exportingJson}
        onclick={() => void handleExportJson()}
      >
        <Icon name="archive" size={16} />
        {exportingJson ? 'Building backup…' : 'Export Full Backup (JSON)'}
      </button>
      <input
        class="sr-only"
        type="file"
        accept="application/json,.json"
        aria-label="Import backup JSON file"
        bind:this={fileInput}
        onchange={handleImportFile}
      />
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-2 px-4 text-sm font-semibold text-slate-200 transition-transform active:scale-[0.98] disabled:opacity-50"
        disabled={importBusy}
        onclick={() => fileInput?.click()}
      >
        <Icon name="up" size={16} />
        {importBusy ? 'Importing…' : 'Import Backup (JSON)'}
      </button>
    </div>

    {#if exportNote}
      <p class="mt-2 text-[11px] leading-4 text-emerald-300" role="status">{exportNote}</p>
    {/if}
    {#if exportError}
      <p class="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {exportError}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
        <Icon name="archive" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Google Drive Sync</h2>
      <span class="ml-auto text-[11px] font-medium {syncStatusClass}" role="status">
        {syncStatusLabel}
      </span>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Paste your Google Apps Script Web App URL to keep one silent backup on your Drive. Sync runs
      after changes, when you leave the app, and when you come back online.
    </p>

    <div class="mt-3 flex gap-2">
      <input
        type="url"
        class="min-h-12 w-full min-w-0 flex-1 rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
        placeholder="https://script.google.com/macros/s/…/exec"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        aria-label="Google Apps Script URL"
        bind:value={driveUrlDraft}
      />
      <button
        type="button"
        class="min-h-12 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
        disabled={driveUrlSaving || !driveUrlChanged}
        onclick={() => void handleDriveUrlSave()}
      >
        {driveUrlSaving ? 'Saving…' : 'Save'}
      </button>
    </div>

    <div class="mt-2 flex items-center justify-between gap-2">
      <p class="text-[11px] text-slate-500">
        {#if driveState.lastSyncedAt}
          Last sync: {clockLabel(driveState.lastSyncedAt)}
        {:else if driveState.url}
          Not synced yet
        {:else}
          Not configured
        {/if}
      </p>
      {#if driveState.url && !driveState.armed}
        <p class="text-[11px] text-slate-500">Tap Sync Now to start</p>
      {/if}
    </div>

    <div class="mt-3 space-y-2">
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-50"
        disabled={driveBusy || driveSyncing || !driveState.url}
        onclick={() => void handleSyncNow()}
      >
        <Icon name="refresh" size={16} />
        {driveSyncing ? 'Syncing…' : 'Sync Now'}
      </button>
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-2 px-4 text-sm font-semibold text-slate-200 transition-transform active:scale-[0.98] disabled:opacity-50"
        disabled={driveBusy || driveSyncing || !driveState.url}
        onclick={() => void handleRestoreFromDrive()}
      >
        <Icon name="restore" size={16} />
        {driveBusy && !driveSyncing ? 'Restoring…' : 'Restore from Drive'}
      </button>
    </div>

    {#if driveNote}
      <p class="mt-2 text-[11px] leading-4 text-emerald-300" role="status">{driveNote}</p>
    {/if}
    {#if driveError}
      <p class="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {driveError}
      </p>
    {:else if driveState.status === 'error' && driveState.message}
      <p class="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-200" role="status">
        {driveState.message}
      </p>
    {/if}
  </div>

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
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

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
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

  <div class="rounded-2xl border border-line bg-surface-1 p-5">
    <h2 class="text-sm font-semibold text-slate-200">Units</h2>
    <p class="mt-1.5 text-sm leading-6 text-slate-400">
      Weight is stored in kilograms. Weeks start on Monday, which also drives the automatic
      Weekly Brief.
    </p>
  </div>
</section>