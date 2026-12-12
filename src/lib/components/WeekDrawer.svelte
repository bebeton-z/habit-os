<script lang="ts">
  import type { Exercise } from '../data/exercises';
  import type {
    DailyFixedStretches,
    DayTemplate,
    RoutineBlock,
    Weekday,
    WeeklyPlan
  } from '../db/types';
  import { WEEKDAYS, WEEKDAY_SHORT_LABELS, todayKey, weekdayOfKey } from '../date';
  import { countTemplateBlocks, routinesDiffer } from '../routine';
  import {
    estimateBlocksSeconds,
    formatEstimate,
    formatEstimateShort
  } from '../estimate';
  import { historicalSetSeconds } from '../state/body.svelte';
  import type {
    CustomExerciseDraft,
    FixedStretchKey,
    RoutineSectionKey
  } from '../state/body.svelte';
  import Icon from './Icon.svelte';
  import RoutineSection from './RoutineSection.svelte';

  let {
    open = false,
    plan,
    todayRoutine = undefined,
    fixedStretches,
    customExercises,
    onClose,
    onUpdateBlocks,
    onUpdateFixed,
    onSyncToday,
    onCreateCustom
  }: {
    open?: boolean;
    plan: WeeklyPlan;
    /** Today's independent routine copy, used to detect template drift. */
    todayRoutine?: DayTemplate | undefined;
    fixedStretches: DailyFixedStretches;
    customExercises: Exercise[];
    onClose: () => void;
    onUpdateBlocks: (
      weekday: Weekday,
      section: RoutineSectionKey,
      blocks: RoutineBlock[]
    ) => void;
    onUpdateFixed: (kind: FixedStretchKey, blocks: RoutineBlock[]) => void;
    onSyncToday?: () => void;
    onCreateCustom: (draft: CustomExerciseDraft) => Promise<Exercise>;
  } = $props();

  let selected = $state<Weekday>(weekdayOfKey(todayKey()));

  $effect(() => {
    if (open) selected = weekdayOfKey(todayKey());
  });

  $effect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  });

  const template = $derived(plan[selected]);
  const selectedLabel = $derived(
    WEEKDAYS.includes(selected) ? WEEKDAY_SHORT_LABELS[selected] : selected
  );
  const editingToday = $derived(selected === weekdayOfKey(todayKey()));
  const todayDiffers = $derived(
    editingToday && todayRoutine !== undefined && routinesDiffer(todayRoutine, template)
  );
  const dayEstimate = $derived(
    formatEstimate(
      estimateBlocksSeconds([...template.workout, ...template.stretches], historicalSetSeconds)
    )
  );

  function dayEstimateShort(day: DayTemplate): string {
    return formatEstimateShort(
      estimateBlocksSeconds([...day.workout, ...day.stretches], historicalSetSeconds)
    );
  }

  function update(section: RoutineSectionKey, blocks: RoutineBlock[]): void {
    onUpdateBlocks(selected, section, blocks);
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Weekly plan">
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Close weekly plan"
      onclick={onClose}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-white/10 bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/15"></div>

      <div class="flex items-center justify-between gap-3 px-5 pt-2">
        <div class="min-w-0">
          <h2 class="text-base font-semibold text-slate-100">Week (Mon–Sun)</h2>
          <p class="mt-0.5 text-[11px] text-slate-500">
            Today updates from its template until you check a block off. Other days apply once.
          </p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close"
          onclick={onClose}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div class="mt-3 grid shrink-0 grid-cols-7 gap-1 px-4">
        {#each WEEKDAYS as weekday (weekday)}
          {@const count = countTemplateBlocks(plan[weekday])}
          <button
            type="button"
            class="flex min-h-14 flex-col items-center justify-center rounded-xl border text-[11px] font-medium transition-colors {selected ===
            weekday
              ? 'border-accent/60 bg-accent/10 text-emerald-200'
              : 'border-white/5 bg-surface-2/60 text-slate-300'}"
            aria-pressed={selected === weekday}
            onclick={() => (selected = weekday)}
          >
            <span>{WEEKDAY_SHORT_LABELS[weekday]}</span>
            <span class="mt-0.5 text-[10px] tabular-nums text-slate-500">
              {dayEstimateShort(plan[weekday]) || count}
            </span>
          </button>
        {/each}
      </div>

      <div class="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-2">
        <h3 class="px-1 text-sm font-semibold text-slate-200">
          {selectedLabel} template{#if dayEstimate}
            <span class="ml-1 text-[11px] font-medium text-amber-300">{dayEstimate}</span>
          {/if}
        </h3>

        {#if todayDiffers && onSyncToday}
          <div class="mt-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-2.5">
            <p class="text-[11px] leading-4 text-amber-100/90">
              Today's routine differs from this template. You can copy the template over it, or keep
              today's edits.
            </p>
            <button
              type="button"
              class="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400/15 text-xs font-semibold text-amber-200 transition-transform active:scale-[0.98]"
              onclick={onSyncToday}
            >
              <Icon name="refresh" size={14} />
              Sync today from template
            </button>
          </div>
        {/if}

        <div class="mt-3 rounded-2xl border border-white/5 bg-surface-1 p-3">
          <RoutineSection
            title="Workout"
            blocks={template.workout}
            editable
            {customExercises}
            onChange={(blocks) => update('workout', blocks)}
            {onCreateCustom}
            emptyHint="No workout yet. Add exercises or a superset."
          />

          <div class="my-4 border-t border-white/5"></div>

          <RoutineSection
            title="Stretches · Post-workout"
            blocks={template.stretches}
            editable
            {customExercises}
            onChange={(blocks) => update('postWorkout', blocks)}
            {onCreateCustom}
            emptyHint="No post-workout stretches yet."
          />
        </div>

        <div class="mt-3 rounded-2xl border border-sky-400/15 bg-surface-1 p-3">
          <div class="flex items-baseline justify-between gap-2 px-1">
            <h3 class="text-sm font-semibold text-slate-200">Daily routines</h3>
            <span class="text-[10px] uppercase tracking-wide text-slate-500">All 7 days</span>
          </div>
          <p class="mt-1 px-1 text-[11px] leading-4 text-slate-500">
            Wake-up and Bedtime appear every day. Changes apply to future days and never rewrite
            past logs.
          </p>

          <div class="mt-3">
            <RoutineSection
              title="Wake-up (daily)"
              blocks={fixedStretches.wakeUp}
              editable
              {customExercises}
              onChange={(blocks) => onUpdateFixed('wakeUp', blocks)}
              {onCreateCustom}
              emptyHint="Add the stretches you do every morning."
            />
          </div>

          <div class="my-4 border-t border-white/5"></div>

          <RoutineSection
            title="Bedtime (daily)"
            blocks={fixedStretches.bedtime}
            editable
            {customExercises}
            onChange={(blocks) => onUpdateFixed('bedtime', blocks)}
            {onCreateCustom}
            emptyHint="Add the stretches you do every night."
          />
        </div>
      </div>
    </div>
  </div>
{/if}
