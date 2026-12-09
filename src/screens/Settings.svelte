<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import { getDB } from '../lib/db';
  import { getSetting, setSetting } from '../lib/db/settings';
  import { playClick } from '../lib/feedback/audio';
  import { pulse } from '../lib/feedback/haptics';
  import { filterState, loadFilter, setActiveGoalTag } from '../lib/state/filter.svelte';

  const SELF_TEST_KEY = 'diag:self-test';

  let dbVersion = $state<number | null>(null);
  let storedAt = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);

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

  async function chooseGoalTag(tag: string | null): Promise<void> {
    if (filterState.activeGoalTag === tag) return;
    playClick();
    pulse();
    await setActiveGoalTag(tag);
  }

  onMount(() => {
    void refresh();
    void loadFilter();
  });
</script>

<section class="space-y-4">
  <header class="pt-2">
    <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
      Preferences
    </p>
    <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-50">Settings</h1>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Choose which goal tag filters Today. The API key and Google Drive backup will live here in
      a later milestone.
    </p>
  </header>

  <div class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <div class="flex items-center gap-2">
      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-emerald-300">
        <Icon name="filter" size={16} />
      </span>
      <h2 class="text-sm font-semibold text-slate-200">Goal filter</h2>
    </div>
    <p class="mt-2 text-sm leading-6 text-slate-400">
      Pick a goal tag to narrow Today to matching habits. "All" shows every active habit.
    </p>

    {#if !filterState.loaded}
      <div class="mt-3 flex flex-wrap gap-2" aria-hidden="true">
        {#each [0, 1, 2] as index (index)}
          <div class="h-11 w-16 animate-pulse rounded-full bg-white/10"></div>
        {/each}
      </div>
    {:else}
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          class="min-h-11 rounded-full border px-4 text-xs font-medium transition-colors {filterState.activeGoalTag ===
          null
            ? 'border-accent/60 bg-accent/10 text-emerald-200'
            : 'border-white/10 bg-surface-2 text-slate-300'}"
          aria-pressed={filterState.activeGoalTag === null}
          onclick={() => void chooseGoalTag(null)}
        >
          All
        </button>
        {#each filterState.goalTags as tag (tag)}
          <button
            type="button"
            class="min-h-11 rounded-full border px-4 text-xs font-medium transition-colors {filterState.activeGoalTag ===
            tag
              ? 'border-accent/60 bg-accent/10 text-emerald-200'
              : 'border-white/10 bg-surface-2 text-slate-300'}"
            aria-pressed={filterState.activeGoalTag === tag}
            onclick={() => void chooseGoalTag(tag)}
          >
            {tag}
          </button>
        {/each}
      </div>

      {#if filterState.goalTags.length === 0}
        <p class="mt-3 text-xs leading-5 text-slate-500">
          No goal tags yet. Add one while creating or editing a habit from the Today screen.
        </p>
      {/if}
    {/if}

    {#if filterState.error}
      <p class="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {filterState.error}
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
</section>
