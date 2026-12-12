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
    lastWeightBefore,
    createCustomExercise,
    setCatalogExerciseHidden,
    deleteCustomExerciseEntry,
    sessionItems,
    nextSessionItem,
    historicalSetSeconds,
    type RoutineSectionKey
  } from '../lib/state/body.svelte';
  import { loadCatalogState } from '../lib/state/catalog.svelte';
  import { openSession } from '../lib/state/session.svelte';
  import { todayKey, formatHeaderDateKey } from '../lib/date';
  import { stretchSetCounts, workoutSetCounts } from '../lib/completion';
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

  const isToday = $derived(bodyState.dateKey === todayKey());
  const routine = $derived(bodyState.log?.body.routine);
  const lastWeight = $derived(lastWeightBefore(bodyState.dateKey));
  const items = $derived(sessionItems());
  const nextItem = $derived(nextSessionItem());
  const workoutSets = $derived(
    bodyState.log ? workoutSetCounts(bodyState.log) : { done: 0, total: 0 }
  );
  const stretchSets = $derived(
    bodyState.log ? stretchSetCounts(bodyState.log) : { done: 0, total: 0 }
  );
  const allSets = $derived({
    done: workoutSets.done + stretchSets.done,
    total: workoutSets.total + stretchSets.total
  });
  const workoutEstimate = $derived(
    formatEstimate(estimateBlocksSeconds(blocksFor('workout'), historicalSetSeconds))
  );

  onMount(() => {
    void loadBody();
    void loadCatalogState();

    const tick = setInterval(() => {
      now = new Date();
      if (bodyState.dateKey !== todayKey()) void loadBody();
    }, 60_000);

    return () => clearInterval(tick);
  });

  function handleCheckinFields(patch: Record<string, unknown>): void {
    setBodyFields(patch as Parameters<typeof setBodyFields>[0]);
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
      block.items.every((item) => block.checked?.[item.itemId])
    ).length;
    return `${done}/${usable.length}`;
  }

  function startSession(itemId?: string): void {
    openSession(itemId ?? nextItem?.itemId ?? null);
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
  <header class="flex items-center justify-between gap-3">
    <div class="min-w-0">
      <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400">Body</p>
      <h1 class="mt-1 truncate text-2xl font-semibold tracking-tight text-slate-50">
        {formatHeaderDateKey(bodyState.dateKey)}
      </h1>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-slate-300 transition-transform active:scale-90"
        aria-label="Exercise catalog"
        onclick={() => (catalogOpen = true)}
      >
        <Icon name="dumbbell" size={20} />
      </button>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-slate-300 transition-transform active:scale-90"
        aria-label="Weekly plan"
        onclick={() => (weekDrawerOpen = true)}
      >
        <Icon name="calendar" size={20} />
      </button>
    </div>
  </header>

  {#if bodyState.loading}
    <div class="space-y-3" aria-hidden="true">
      <div class="h-24 animate-pulse rounded-2xl border border-white/5 bg-surface-1"></div>
      <div class="h-24 animate-pulse rounded-2xl border border-white/5 bg-surface-1"></div>
      <div class="h-32 animate-pulse rounded-2xl border border-white/5 bg-surface-1"></div>
      <div class="h-48 animate-pulse rounded-2xl border border-white/5 bg-surface-1"></div>
    </div>
  {:else}
    <CheckinCard
      log={bodyState.log!}
      {lastWeight}
      {now}
      onFields={handleCheckinFields}
    />

    <button
      type="button"
      class="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 px-4 text-left transition-transform active:scale-[0.99]"
      onclick={() => startSession()}
    >
      <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-slate-950">
        <Icon name="play" size={20} />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold text-emerald-100">Start Session</span>
        <span class="mt-0.5 block truncate text-[11px] text-emerald-200/70">
          {#if items.length === 0}
            No exercises scheduled today
          {:else if nextItem}
            Next: {nextItem.name} · set {nextItem.completedSets + 1} of {nextItem.targetSets}
          {:else}
            All exercises complete · {allSets.done}/{allSets.total} sets
          {/if}
        </span>
      </span>
      <span class="shrink-0 text-[11px] tabular-nums text-emerald-200/70">
        {allSets.done}/{allSets.total}
      </span>
    </button>

    <BiometricsPanel
      log={bodyState.log!}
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
        <div class="flex items-center justify-between border-b border-white/5 px-4 py-3">
          <h2 class="text-sm font-semibold text-slate-200">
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
            editable={isToday}
            showChecks={isToday}
            showHeader={false}
            customExercises={bodyState.customExercises}
            onChange={(next) => updateDayBlocks(section.key, next)}
            onStep={isToday
              ? (blockId: string, delta: 1 | -1) => stepDayBlock(section.key, blockId, delta)
              : undefined}
            setCounts={isToday ? blockSetCountsFor : undefined}
            onStartSession={(itemId) => startSession(itemId)}
            onCreateCustom={createCustomExercise}
            emptyHint={section.hint}
          />
        </div>
      </div>
    {/each}

    <p class="px-1 pb-2 text-[11px] leading-5 text-slate-500">
      Editing here changes today only. Wake-up and Bedtime templates live under the Week panel, and
      today's Stretches total is {stretchSets.done}/{stretchSets.total} sets across all stretch
      groups.
    </p>
  {/if}
</section>

<WeekDrawer
  open={weekDrawerOpen}
  plan={bodyState.plan}
  todayRoutine={routine}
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
