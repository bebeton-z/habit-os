<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import CheckinCard from '../lib/components/CheckinCard.svelte';
  import BiometricsPanel from '../lib/components/BiometricsPanel.svelte';
  import RoutineSection from '../lib/components/RoutineSection.svelte';
  import WeekDrawer from '../lib/components/WeekDrawer.svelte';
  import CatalogManager from '../lib/components/CatalogManager.svelte';
  import {
    bodyState,
    loadBody,
    setBodyFields,
    updateDayBlocks,
    updatePlanBlocks,
    updateFixedTemplate,
    syncTodayFromTemplate,
    stepDayBlock,
    blockSetCountsFor,
    skipItem,
    undoSkipItem,
    isItemSkipped,
    lastWeightBefore,
    createCustomExercise,
    setCatalogExerciseHidden,
    deleteCustomExerciseEntry,
    sessionItems,
    nextSessionItem,
    historicalSetSeconds,
    type RoutineSectionKey,
    type SessionItem,
    type SessionScope
  } from '../lib/state/body.svelte';
  import { loadCatalogState } from '../lib/state/catalog.svelte';
  import { selectToday } from '../lib/state/selectedDate.svelte';
  import { openSession } from '../lib/state/session.svelte';
  import { checkinWindowAt } from '../lib/checkin-window';
  import { playClick } from '../lib/feedback/audio';
  import { pulse } from '../lib/feedback/haptics';
  import { todayKey, formatHeaderDateKey, formatWeekdayDateKey } from '../lib/date';
  import { stretchSetCounts } from '../lib/completion';
  import { estimateBlocksSeconds, formatEstimate } from '../lib/estimate';
  import type { RoutineBlock, Weekday } from '../lib/db/types';

  interface DaySection {
    key: RoutineSectionKey;
    title: string;
    hint: string;
  }

  const DAY_SECTIONS: DaySection[] = [
    { key: 'workout', title: 'Workout', hint: 'No workout yet. Add exercises or a superset.' },
    { key: 'wakeUp', title: 'Wake-up (daily)', hint: 'Add the stretches you do every morning.' },
    { key: 'postWorkout', title: 'Post-workout', hint: 'No post-workout stretches yet.' },
    { key: 'bedtime', title: 'Bedtime (daily)', hint: 'Add the stretches you do every night.' }
  ];

  let weekDrawerOpen = $state(false);
  let catalogOpen = $state(false);
  let now = $state(new Date());
  let loadedToday = todayKey();

  const isToday = $derived(bodyState.dateKey === todayKey());
  const dayLog = $derived(bodyState.log);
  const checkinWindow = $derived(checkinWindowAt(now));
  const showCheckin = $derived(isToday && checkinWindow.slot !== null);
  const routine = $derived(bodyState.log?.body.routine);
  const lastWeight = $derived(lastWeightBefore(bodyState.dateKey));
  const workoutItems = $derived(sessionItems('workout'));
  const stretchItems = $derived(sessionItems('stretches'));
  const workoutNext = $derived(nextSessionItem('workout'));
  const stretchNext = $derived(nextSessionItem('stretches'));
  const workoutSessionSets = $derived(itemSetTotals(workoutItems));
  const stretchSessionSets = $derived(itemSetTotals(stretchItems));
  const stretchSets = $derived(
    bodyState.log ? stretchSetCounts(bodyState.log) : { done: 0, total: 0 }
  );
  const workoutEstimate = $derived(
    formatEstimate(estimateBlocksSeconds(blocksFor('workout'), historicalSetSeconds))
  );

  onMount(() => {
    void loadBody();
    void loadCatalogState();

    const tick = setInterval(() => {
      now = new Date();
      const today = todayKey();
      if (today === loadedToday) return;
      // Roll over only when the screen was showing the old today; a deliberately
      // selected past day stays in place.
      const wasShowingToday = bodyState.dateKey === loadedToday;
      loadedToday = today;
      if (wasShowingToday) {
        selectToday();
        void loadBody(today);
      }
    }, 60_000);

    return () => clearInterval(tick);
  });

  function handleCheckinFields(patch: Record<string, unknown>): void {
    setBodyFields(patch as Parameters<typeof setBodyFields>[0]);
  }

  function backToToday(): void {
    playClick();
    pulse();
    selectToday();
    void loadBody();
  }

  function blocksFor(key: RoutineSectionKey): RoutineBlock[] {
    const log = bodyState.log;
    if (!log) return [];
    if (key === 'wakeUp' || key === 'bedtime') return log.body.fixedStretches?.[key] ?? [];
    if (!routine) return [];
    return key === 'workout' ? routine.workout : routine.stretches;
  }

  function blockCountLabel(blocks: RoutineBlock[]): string {
    const usable = blocks.filter((block) => block.items.length > 0);
    const done = usable.filter((block) =>
      block.items.every(
        (item) => block.checked?.[item.itemId] === true || isItemSkipped(item.itemId)
      )
    ).length;
    return `${done}/${usable.length}`;
  }

  function itemSetTotals(list: SessionItem[]): { done: number; total: number } {
    let done = 0;
    let total = 0;
    for (const item of list) {
      // Skipped exercises leave the planned work for the day.
      if (item.skipped) continue;
      done += item.completedSets;
      total += item.targetSets;
    }
    return { done, total };
  }

  function toggleSkipItem(itemId: string): void {
    if (isItemSkipped(itemId)) undoSkipItem(itemId);
    else skipItem(itemId);
  }

  function startSession(scope: SessionScope, itemId?: string): void {
    openSession(scope, itemId ?? nextSessionItem(scope)?.itemId ?? null);
  }

  function handlePlanUpdate(
    weekday: Weekday,
    section: RoutineSectionKey,
    blocks: RoutineBlock[]
  ): void {
    updatePlanBlocks(weekday, section, blocks);
  }
</script>

<section class="space-y-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header class="flex items-start justify-between gap-3">
    <div class="min-w-0">
      <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400">Body</p>
      <h1 class="mt-1 truncate text-[22px] font-semibold leading-tight tracking-[-0.01em] text-slate-50">
        {formatHeaderDateKey(bodyState.dateKey)}
      </h1>
      <p class="mt-1 text-xs text-slate-500">
        {isToday ? 'Today' : formatWeekdayDateKey(bodyState.dateKey)}
      </p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-slate-300 transition-transform active:scale-90"
        aria-label="Exercise catalog"
        onclick={() => (catalogOpen = true)}
      >
        <Icon name="dumbbell" size={20} />
      </button>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-slate-300 transition-transform active:scale-90"
        aria-label="Weekly plan"
        onclick={() => (weekDrawerOpen = true)}
      >
        <Icon name="calendar" size={20} />
      </button>
    </div>
  </header>

  {#if !isToday}
    <div
      class="flex items-center gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-3"
    >
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"
      >
        <Icon name="calendar" size={17} />
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-xs font-semibold text-amber-200">Viewing a past day</p>
        <p class="mt-0.5 truncate text-[11px] text-amber-200/70">
          Changes save to {formatWeekdayDateKey(bodyState.dateKey)}.
        </p>
      </div>
      <button
        type="button"
        class="min-h-11 shrink-0 rounded-xl border border-amber-400/30 bg-amber-400/15 px-3 text-xs font-semibold text-amber-200 transition-transform active:scale-95"
        onclick={backToToday}
      >
        Back to Today
      </button>
    </div>
  {/if}

  {#if bodyState.error}
    <div class="rounded-2xl border border-red-500/20 bg-red-500/10 p-4">
      <p class="text-xs leading-5 text-red-200">{bodyState.error}</p>
      <button
        type="button"
        class="mt-2 flex min-h-10 items-center gap-1.5 rounded-lg bg-red-500/15 px-3 text-xs font-medium text-red-200 transition-transform active:scale-95"
        onclick={() => void loadBody()}
      >
        <Icon name="refresh" size={14} />
        Retry
      </button>
    </div>
  {/if}

  {#if bodyState.loading}
    <div class="space-y-3" aria-hidden="true">
      <div class="h-24 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
      <div class="h-24 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
      <div class="h-32 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
      <div class="h-48 animate-pulse rounded-2xl border border-line bg-surface-1"></div>
    </div>
  {:else if dayLog}
    {#if showCheckin}
      <CheckinCard
        log={dayLog}
        {lastWeight}
        {now}
        onFields={handleCheckinFields}
      />
    {/if}

    <div class="grid grid-cols-2 gap-2">
      <button
        type="button"
        class="flex min-h-16 flex-col justify-center rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-left transition-transform active:scale-[0.98]"
        aria-label="Start workout session"
        onclick={() => startSession('workout')}
      >
        <span class="flex items-center gap-1.5 text-xs font-semibold text-amber-100">
          <Icon name="dumbbell" size={15} />
          Start Workout
        </span>
        <span class="mt-1 block truncate text-[11px] text-amber-200/70">
          {#if workoutItems.length === 0}
            No exercises scheduled
          {:else if workoutNext}
            Next: {workoutNext.name}
          {:else}
            All sets complete
          {/if}
        </span>
        <span class="mt-0.5 text-[11px] tabular-nums text-amber-200/70">
          {workoutSessionSets.done}/{workoutSessionSets.total} sets
        </span>
      </button>
      <button
        type="button"
        class="flex min-h-16 flex-col justify-center rounded-2xl border border-sky-400/25 bg-sky-400/10 px-3 py-2 text-left transition-transform active:scale-[0.98]"
        aria-label="Start daily stretches session"
        onclick={() => startSession('stretches')}
      >
        <span class="flex items-center gap-1.5 text-xs font-semibold text-sky-100">
          <Icon name="stretch" size={15} />
          Start Stretches
        </span>
        <span class="mt-1 block truncate text-[11px] text-sky-200/70">
          {#if stretchItems.length === 0}
            No stretches scheduled
          {:else if stretchNext}
            Next: {stretchNext.name}
          {:else}
            All sets complete
          {/if}
        </span>
        <span class="mt-0.5 text-[11px] tabular-nums text-sky-200/70">
          {stretchSessionSets.done}/{stretchSessionSets.total} sets
        </span>
      </button>
    </div>

    <BiometricsPanel
      log={dayLog}
      {lastWeight}
      onFields={handleCheckinFields}
    />

    {#each DAY_SECTIONS as section (section.key)}
      {@const blocks = blocksFor(section.key)}
      <div
        class="rounded-2xl border {section.key === 'workout'
          ? 'border-amber-400/15'
          : 'border-sky-400/15'} bg-surface-1"
      >
        <div class="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 class="text-sm font-semibold tracking-tight text-slate-200">
            {section.title}
          </h2>
          <div class="flex shrink-0 items-center gap-2">
            {#if section.key === 'workout' && workoutEstimate}
              <span
                class="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300"
                aria-label={`Estimated workout duration ${workoutEstimate}`}
              >
                {workoutEstimate}
              </span>
            {/if}
            <span class="text-[11px] tabular-nums text-slate-500">
              {blockCountLabel(blocks)} blocks
            </span>
          </div>
        </div>
        <div class="p-3">
          <RoutineSection
            title={section.title}
            {blocks}
            editable={true}
            showChecks={true}
            showHeader={false}
            customExercises={bodyState.customExercises}
            onChange={(next) => updateDayBlocks(section.key, next)}
            onStep={(blockId: string, delta: 1 | -1) =>
              stepDayBlock(section.key, blockId, delta)}
            setCounts={blockSetCountsFor}
            onToggleSkip={toggleSkipItem}
            isSkipped={isItemSkipped}
            onStartSession={(itemId) =>
              startSession(section.key === 'workout' ? 'workout' : 'stretches', itemId)}
            onCreateCustom={createCustomExercise}
            emptyHint={section.hint}
          />
        </div>
      </div>
    {/each}

    <p class="px-1 pb-2 text-[11px] leading-5 text-slate-500">
      {#if isToday}
        Editing here changes today only. Wake-up and Bedtime templates live under the Week panel,
        and today's Stretches total is {stretchSets.done}/{stretchSets.total} sets across all
        stretch groups.
      {:else}
        This day keeps its own routine snapshot. Saving recalculates and stores that day's
        completion for History and the heatmap. Stretches total: {stretchSets.done}/{stretchSets
          .total} sets.
      {/if}
    </p>
  {:else}
    <div class="rounded-2xl border border-line bg-surface-1 p-6 text-center">
      <p class="text-sm font-medium text-slate-200">Nothing logged on this day</p>
      <p class="mx-auto mt-1 max-w-[16rem] text-xs leading-5 text-slate-400">
        The day could not be opened. Go back to Today and try again.
      </p>
      <button
        type="button"
        class="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-95"
        onclick={backToToday}
      >
        Back to Today
      </button>
    </div>
  {/if}
</section>

<WeekDrawer
  open={weekDrawerOpen}
  plan={bodyState.plan}
  todayRoutine={isToday ? routine : undefined}
  fixedStretches={bodyState.fixedStretches}
  customExercises={bodyState.customExercises}
  onClose={() => (weekDrawerOpen = false)}
  onUpdateBlocks={handlePlanUpdate}
  onUpdateFixed={updateFixedTemplate}
  onSyncToday={syncTodayFromTemplate}
  onCreateCustom={createCustomExercise}
/>

<CatalogManager
  open={catalogOpen}
  customExercises={bodyState.customExercises}
  onClose={() => (catalogOpen = false)}
  onCreateCustom={createCustomExercise}
  onDeleteCustom={deleteCustomExerciseEntry}
  onToggleHidden={setCatalogExerciseHidden}
/>
