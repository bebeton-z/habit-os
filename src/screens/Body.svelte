<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import CheckinCard from '../lib/components/CheckinCard.svelte';
  import BiometricsPanel from '../lib/components/BiometricsPanel.svelte';
  import RoutineSection from '../lib/components/RoutineSection.svelte';
  import ConsistencyHeatmap from '../lib/components/ConsistencyHeatmap.svelte';
  import WeightCurve from '../lib/components/WeightCurve.svelte';
  import WeekDrawer from '../lib/components/WeekDrawer.svelte';
  import {
    bodyState,
    loadBody,
    setBodyFields,
    updateDayBlocks,
    updatePlanBlocks,
    syncTodayFromTemplate,
    toggleDayBlock,
    saveDayNote,
    lastWeightBefore,
    createCustomExercise,
    type FixedStretchKey,
    type RoutineSectionKey
  } from '../lib/state/body.svelte';
  import { todayKey, formatHeaderDateKey } from '../lib/date';
  import { habitLogStats } from '../lib/habit-score';
  import { routineCompletion, stretchCompletion } from '../lib/routine';
  import { stretchSetCounts, workoutSetCounts } from '../lib/completion';
  import type { RoutineBlock, StretchGroup } from '../lib/db/types';

  const STRETCH_GROUPS: StretchGroup[] = ['morning', 'postWorkout', 'night'];

  const STRETCH_GROUP_LABELS: Record<StretchGroup, string> = {
    morning: 'Morning',
    postWorkout: 'Post-workout',
    night: 'Night'
  };

  const FIXED_STRETCH_GROUPS: { key: FixedStretchKey; label: string }[] = [
    { key: 'wakeUp', label: 'Wake-up (daily)' },
    { key: 'bedtime', label: 'Bedtime (daily)' }
  ];

  let weekDrawerOpen = $state(false);
  let noteDateKey = $state<string | null>(null);
  let noteText = $state('');
  let noteModalOpen = $state(false);
  let now = $state(new Date());

  const isToday = $derived(bodyState.dateKey === todayKey());
  const routine = $derived(bodyState.log?.body.routine);
  const lastWeight = $derived(lastWeightBefore(bodyState.dateKey));

  onMount(() => {
    void loadBody();

    const tick = setInterval(() => {
      now = new Date();
      if (bodyState.dateKey !== todayKey()) void loadBody();
    }, 60_000);

    return () => clearInterval(tick);
  });

  function handleCheckinFields(patch: Record<string, unknown>): void {
    setBodyFields(patch as Parameters<typeof setBodyFields>[0]);
  }

  function handleBiometricsFields(patch: Record<string, unknown>): void {
    setBodyFields(patch as Parameters<typeof setBodyFields>[0]);
  }

  function handleWorkoutChange(blocks: RoutineBlock[]): void {
    updateDayBlocks('workout', blocks);
  }

  function handleStretchChange(section: Exclude<RoutineSectionKey, 'workout'>, blocks: RoutineBlock[]): void {
    updateDayBlocks(section, blocks);
  }

  function handlePlanUpdate(
    weekday: import('../lib/db/types').Weekday,
    section: RoutineSectionKey,
    blocks: RoutineBlock[]
  ): void {
    updatePlanBlocks(weekday, section, blocks);
  }

  function openNoteModal(dateKey: string): void {
    const log = bodyState.logs.find((l) => l.date === dateKey);
    noteDateKey = dateKey;
    noteText = log?.body.note ?? '';
    noteModalOpen = true;
  }

  async function saveNote(): Promise<void> {
    if (!noteDateKey) return;
    await saveDayNote(noteDateKey, noteText);
    noteModalOpen = false;
    noteDateKey = null;
    noteText = '';
  }

  function getStretchBlocks(section: StretchGroup): RoutineBlock[] {
    return routine?.stretches[section] ?? [];
  }

  function blockCountLabel(blocks: RoutineBlock[]): string {
    const usable = blocks.filter((block) => block.items.length > 0);
    const done = usable.filter((block) =>
      block.items.every((item) => block.checked?.[item.itemId])
    ).length;
    return `${done}/${usable.length}`;
  }

  function stretchCountLabel(section: StretchGroup): string {
    return blockCountLabel(getStretchBlocks(section));
  }

  function fixedBlocks(key: FixedStretchKey): RoutineBlock[] {
    return bodyState.log?.body.fixedStretches?.[key] ?? [];
  }

  function fixedCountLabel(key: FixedStretchKey): string {
    return blockCountLabel(fixedBlocks(key));
  }

  const workoutSets = $derived(
    bodyState.log ? workoutSetCounts(bodyState.log) : { done: 0, total: 0 }
  );
  const stretchSets = $derived(
    bodyState.log ? stretchSetCounts(bodyState.log) : { done: 0, total: 0 }
  );

  const noteLog = $derived(
    noteDateKey ? (bodyState.logs.find((entry) => entry.date === noteDateKey) ?? null) : null
  );
  const noteRoutineStats = $derived(routineCompletion(noteLog?.body.routine));
  const noteStretchStats = $derived(
    stretchCompletion(noteLog?.body.routine, noteLog?.body.fixedStretches)
  );
  const noteHabitStats = $derived(habitLogStats(bodyState.habits, noteLog?.habits));
  const noteMetrics = $derived.by(() => {
    const body = noteLog?.body;
    const optional = (value: string | number | undefined, suffix = ''): string =>
      value === undefined ? '—' : `${value}${suffix}`;
    return [
      { label: 'Energy', value: optional(body?.energy) },
      { label: 'Focus', value: optional(body?.focus) },
      { label: 'Stress', value: optional(body?.stress) },
      { label: 'Sleep', value: body?.sleepHours === undefined ? '—' : `${body.sleepHours}h` },
      { label: 'Wake', value: optional(body?.wakeState) },
      { label: 'Weight', value: body?.weight === undefined ? '—' : `${body.weight} kg` }
    ];
  });
</script>

<section class="space-y-4 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  <header class="flex items-center justify-between gap-3">
    <div class="min-w-0">
      <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400">Body</p>
      <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-50 truncate">
        {formatHeaderDateKey(bodyState.dateKey)}
      </h1>
    </div>
    <button
      type="button"
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-slate-300 transition-transform active:scale-90"
      aria-label="Weekly plan"
      onclick={() => (weekDrawerOpen = true)}
    >
      <Icon name="calendar" size={20} />
    </button>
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

    <BiometricsPanel
      log={bodyState.log!}
      {lastWeight}
      onFields={handleBiometricsFields}
    />

    <div class="rounded-2xl border border-white/5 bg-surface-1">
      <div class="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <h2 class="text-sm font-semibold text-slate-200">Workout</h2>
        <span class="text-[11px] tabular-nums text-slate-500">
          {`${workoutSets.done}/${workoutSets.total}`}
        </span>
      </div>
      <div class="p-3">
        <RoutineSection
          title="Workout"
          blocks={routine?.workout ?? []}
          editable={isToday}
          showChecks={isToday}
          showHeader={false}
          customExercises={bodyState.customExercises}
          onChange={handleWorkoutChange}
          onToggle={isToday ? (blockId: string) => toggleDayBlock('workout', blockId) : undefined}
          onCreateCustom={createCustomExercise}
          emptyHint="No workout yet. Add exercises or a superset."
        />
      </div>
    </div>

    <div class="space-y-3">
      {#each STRETCH_GROUPS as group (group)}
        <div class="rounded-2xl border border-white/5 bg-surface-1">
          <div class="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <h2 class="text-sm font-semibold text-slate-200">Stretches · {STRETCH_GROUP_LABELS[group]}</h2>
            <span class="text-[11px] tabular-nums text-slate-500">
              {stretchCountLabel(group)}
            </span>
          </div>
          <div class="p-3">
            <RoutineSection
              title={`Stretches · ${STRETCH_GROUP_LABELS[group]}`}
              blocks={getStretchBlocks(group)}
              editable={isToday}
              showChecks={isToday}
              showHeader={false}
              customExercises={bodyState.customExercises}
              onChange={(blocks) => handleStretchChange(group, blocks)}
              onToggle={isToday ? (blockId: string) => toggleDayBlock(group, blockId) : undefined}
              onCreateCustom={createCustomExercise}
              emptyHint="No stretches in this sub-group."
            />
          </div>
        </div>
      {/each}

      {#each FIXED_STRETCH_GROUPS as group (group.key)}
        <div class="rounded-2xl border border-sky-400/15 bg-surface-1">
          <div class="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <h2 class="text-sm font-semibold text-slate-200">Stretches · {group.label}</h2>
            <span class="text-[11px] tabular-nums text-slate-500">
              {fixedCountLabel(group.key)}
            </span>
          </div>
          <div class="p-3">
            <RoutineSection
              title={`Stretches · ${group.label}`}
              blocks={fixedBlocks(group.key)}
              editable={isToday}
              showChecks={isToday}
              showHeader={false}
              customExercises={bodyState.customExercises}
              onChange={(blocks) => updateDayBlocks(group.key, blocks)}
              onToggle={isToday ? (blockId: string) => toggleDayBlock(group.key, blockId) : undefined}
              onCreateCustom={createCustomExercise}
              emptyHint="Add the stretches you do every day."
            />
          </div>
        </div>
      {/each}

      <p class="px-1 text-[11px] leading-5 text-slate-500">
        Wake-up and Bedtime routines appear every day automatically and count toward Stretches.
        Today's Stretches total: {stretchSets.done}/{stretchSets.total} sets.
      </p>
    </div>

    <ConsistencyHeatmap
      logs={bodyState.logs}
      habits={bodyState.habits}
      days={90}
      onSelect={openNoteModal}
    />

    <WeightCurve logs={bodyState.logs} days={7} />
  {/if}
</section>

<WeekDrawer
  open={weekDrawerOpen}
  plan={bodyState.plan}
  todayRoutine={routine}
  customExercises={bodyState.customExercises}
  onClose={() => (weekDrawerOpen = false)}
  onUpdateBlocks={handlePlanUpdate}
  onSyncToday={syncTodayFromTemplate}
  onCreateCustom={createCustomExercise}
/>

{#if noteModalOpen}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Edit note">
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Close note"
      onclick={() => { noteModalOpen = false; noteDateKey = null; noteText = ''; }}
    ></button>
    <div class="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-surface-1 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15"></div>
      <div class="flex items-center justify-between gap-3">
        <h2 class="min-w-0 truncate text-base font-semibold text-slate-100">{noteDateKey ? formatHeaderDateKey(noteDateKey) : 'Today'}</h2>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close note"
          onclick={() => { noteModalOpen = false; noteDateKey = null; noteText = ''; }}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div class="mt-3 rounded-xl border border-white/5 bg-surface-2/50 p-3">
        <p class="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Snapshot</p>
        <div class="mt-2 grid grid-cols-3 gap-2">
          {#each noteMetrics as metric (metric.label)}
            <div class="rounded-lg bg-surface-1/70 px-2 py-1.5">
              <p class="text-[10px] uppercase tracking-wide text-slate-500">{metric.label}</p>
              <p class="mt-0.5 text-xs font-semibold tabular-nums text-slate-200">{metric.value}</p>
            </div>
          {/each}
        </div>
        <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
          <span>
            Habits: {noteHabitStats.total > 0 ? `${noteHabitStats.done}/${noteHabitStats.total}` : '—'}
          </span>
          <span>
            Workout: {noteRoutineStats.total > 0 ? `${noteRoutineStats.done}/${noteRoutineStats.total}` : '—'}
          </span>
          <span>
            Stretches: {noteStretchStats.total > 0 ? `${noteStretchStats.done}/${noteStretchStats.total}` : '—'}
          </span>
        </div>
        {#if !noteLog}
          <p class="mt-2 text-[11px] text-slate-500">No data was logged on this date.</p>
        {/if}
      </div>

      <p class="mt-3 text-xs font-medium text-slate-400">Note</p>
      <textarea
        class="mt-3 w-full h-32 rounded-xl border border-white/10 bg-surface-2 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60 resize-none"
        placeholder="Add a note for this day&hellip;"
        bind:value={noteText}
      ></textarea>
      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="flex-1 min-h-11 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
          onclick={() => { noteModalOpen = false; noteDateKey = null; noteText = ''; }}
        >
          Cancel
        </button>
        <button
          type="button"
          class="flex-1 min-h-11 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98]"
          onclick={saveNote}
        >
          Save
        </button>
      </div>
    </div>
  </div>
{/if}