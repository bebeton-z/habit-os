<script lang="ts">
  import {
    EXERCISES,
    EXERCISE_CATEGORIES,
    searchExercises,
    type Exercise,
    type ExerciseCategory
  } from '../data/exercises';
  import type { CustomExerciseDraft } from '../state/body.svelte';
  import type { ExerciseMode } from '../db/types';
  import { isExerciseHidden } from '../state/catalog.svelte';
  import Icon from './Icon.svelte';

  let {
    open = false,
    title = 'Add exercise',
    customExercises,
    multi = false,
    onClose,
    onPick,
    onCreateCustom
  }: {
    open?: boolean;
    title?: string;
    customExercises: Exercise[];
    multi?: boolean;
    onClose: () => void;
    onPick: (exercises: Exercise[]) => void;
    onCreateCustom: (draft: CustomExerciseDraft) => Promise<Exercise>;
  } = $props();

  type CategoryFilter = ExerciseCategory | 'All';

  const FILTERS: CategoryFilter[] = ['All', ...EXERCISE_CATEGORIES];

  let query = $state('');
  let category = $state<CategoryFilter>('All');
  let selected = $state<string[]>([]);
  let view = $state<'list' | 'custom'>('list');
  let busy = $state(false);
  let formError = $state<string | null>(null);

  let customName = $state('');
  let customCategory = $state<ExerciseCategory>('Home');
  let customEquipment = $state('');
  let customMuscles = $state('');
  let customMode = $state<ExerciseMode>('reps');
  let customWeight = $state('');

  const pool = $derived(
    [...EXERCISES, ...customExercises].filter(
      (exercise) => !isExerciseHidden(exercise.exerciseId) && exercise.hidden !== true
    )
  );
  const filtered = $derived(searchExercises(pool, query, category));
  const selectedExercises = $derived(
    selected
      .map((id) => pool.find((exercise) => exercise.exerciseId === id))
      .filter((exercise): exercise is Exercise => exercise !== undefined)
  );

  $effect(() => {
    if (!open) {
      query = '';
      category = 'All';
      selected = [];
      view = 'list';
      formError = null;
      customName = '';
      customEquipment = '';
      customMuscles = '';
      customMode = 'reps';
      customWeight = '';
    }
  });

  $effect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  });

  function toggleSelected(exercise: Exercise): void {
    if (!multi) {
      onPick([exercise]);
      return;
    }
    selected = selected.includes(exercise.exerciseId)
      ? selected.filter((id) => id !== exercise.exerciseId)
      : [...selected, exercise.exerciseId];
  }

  function confirmSelection(): void {
    if (selectedExercises.length < 2) return;
    onPick(selectedExercises);
  }

  async function submitCustom(): Promise<void> {
    if (!customName.trim() || busy) return;
    busy = true;
    formError = null;
    try {
      const parsedWeight = Number.parseFloat(customWeight.replace(',', '.'));
      const exercise = await onCreateCustom({
        name: customName,
        category: customCategory,
        equipment: customEquipment,
        primaryMuscles: customMuscles
          .split(',')
          .map((muscle) => muscle.trim())
          .filter(Boolean),
        mode: customMode,
        weightKg:
          Number.isFinite(parsedWeight) && parsedWeight > 0 && parsedWeight < 500
            ? Math.round(parsedWeight * 10) / 10
            : null
      });
      customName = '';
      customEquipment = '';
      customMuscles = '';
      customMode = 'reps';
      customWeight = '';
      view = 'list';
      query = '';
      if (multi) selected = [...selected, exercise.exerciseId];
      else onPick([exercise]);
    } catch (cause) {
      formError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      busy = false;
    }
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-[70]"
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <button
      type="button"
      class="absolute inset-0 bg-black/75 backdrop-blur-sm"
      aria-label="Close exercise picker"
      onclick={onClose}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-white/10 bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/15"></div>

      <div class="flex items-center justify-between gap-3 px-5 pt-2">
        <h2 class="text-base font-semibold text-slate-100">
          {view === 'custom' ? 'Custom exercise' : title}
        </h2>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close"
          onclick={onClose}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {#if view === 'custom'}
        <form
          class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5 pt-2"
          onsubmit={(event) => {
            event.preventDefault();
            void submitCustom();
          }}
        >
          <label class="block">
            <span class="text-xs font-medium text-slate-400">Name</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              bind:value={customName}
              maxlength={60}
              autocomplete="off"
              placeholder="e.g. Band pull-apart"
            />
          </label>

          <div class="mt-4">
            <p class="text-xs font-medium text-slate-400">Category</p>
            <div class="mt-1.5 grid grid-cols-3 gap-1.5">
              {#each EXERCISE_CATEGORIES as option (option)}
                <button
                  type="button"
                  class="min-h-11 rounded-xl border px-1 text-xs font-medium transition-colors {customCategory ===
                  option
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  onclick={() => (customCategory = option)}
                >
                  {option}
                </button>
              {/each}
            </div>
          </div>

          <div class="mt-4">
            <p class="text-xs font-medium text-slate-400">Tracking</p>
            <div class="mt-1.5 grid grid-cols-2 gap-1.5">
              {#each [{ value: 'reps', label: 'Reps' }, { value: 'time', label: 'Time' }] as option (option.value)}
                <button
                  type="button"
                  class="min-h-11 rounded-xl border px-1 text-xs font-medium transition-colors {customMode ===
                  option.value
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  aria-pressed={customMode === option.value}
                  onclick={() => (customMode = option.value as ExerciseMode)}
                >
                  {option.label}
                </button>
              {/each}
            </div>
            <span class="mt-1 block text-[11px] text-slate-500">
              {customMode === 'time' ? 'Sets are timed in seconds.' : 'Sets are counted in reps.'}
            </span>
          </div>

          <label class="mt-4 block">
            <span class="text-xs font-medium text-slate-400">Weight (kg)</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              inputmode="decimal"
              bind:value={customWeight}
              maxlength={6}
              autocomplete="off"
              placeholder="Optional, leave empty for bodyweight"
            />
          </label>

          <label class="mt-4 block">
            <span class="text-xs font-medium text-slate-400">Equipment</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              bind:value={customEquipment}
              maxlength={40}
              autocomplete="off"
              placeholder="e.g. Resistance band"
            />
          </label>

          <label class="mt-4 block">
            <span class="text-xs font-medium text-slate-400">Primary muscles</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              bind:value={customMuscles}
              maxlength={80}
              autocomplete="off"
              placeholder="e.g. Back, Shoulders"
            />
            <span class="mt-1 block text-[11px] text-slate-500">Separate several muscles with commas.</span>
          </label>

          {#if formError}
            <p class="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {formError}
            </p>
          {/if}

          <div class="mt-auto flex gap-2 pt-6">
            <button
              type="button"
              class="min-h-12 flex-1 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
              onclick={() => (view = 'list')}
            >
              Back
            </button>
            <button
              type="submit"
              class="min-h-12 flex-1 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
              disabled={!customName.trim() || busy}
            >
              {busy ? 'Saving…' : 'Create exercise'}
            </button>
          </div>
        </form>
      {:else}
        <div class="px-5 pt-2">
          <div class="relative">
            <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">
              <Icon name="search" size={18} />
            </span>
            <input
              class="h-12 w-full rounded-xl border border-white/10 bg-surface-2 pl-10 pr-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="search"
              bind:value={query}
              autocomplete="off"
              placeholder="Search name, muscle, or equipment"
              aria-label="Search exercises"
            />
          </div>

          <div class="mt-2 flex flex-wrap gap-1.5">
            {#each FILTERS as filter (filter)}
              <button
                type="button"
                class="min-h-10 rounded-full border px-3 text-xs font-medium transition-colors {category ===
                filter
                  ? 'border-accent/60 bg-accent/10 text-emerald-200'
                  : 'border-white/10 bg-surface-2 text-slate-300'}"
                aria-pressed={category === filter}
                onclick={() => (category = filter)}
              >
                {filter}
              </button>
            {/each}
          </div>
        </div>

        <div class="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3">
          {#if filtered.length === 0}
            <p class="py-8 text-center text-sm text-slate-400">
              No exercises match "{query.trim()}". Create a custom exercise below.
            </p>
          {:else}
            <ul class="space-y-1.5">
              {#each filtered as exercise (exercise.exerciseId)}
                <li>
                  <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-transform active:scale-[0.99] {selected.includes(
                      exercise.exerciseId
                    )
                      ? 'border-accent/60 bg-accent/10'
                      : 'border-white/5 bg-surface-2/60'}"
                    aria-pressed={multi ? selected.includes(exercise.exerciseId) : undefined}
                    onclick={() => toggleSelected(exercise)}
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-medium text-slate-100">
                        {exercise.name}
                        {#if exercise.isCustom}
                          <span class="ml-1 rounded bg-white/10 px-1 py-0.5 text-[9px] uppercase tracking-wide text-slate-300">
                            Custom
                          </span>
                        {/if}
                      </span>
                      <span class="mt-0.5 block truncate text-[11px] text-slate-400">
                        {exercise.category} · {exercise.equipment}{#if exercise.primaryMuscles.length}{' · '}{exercise.primaryMuscles.join(', ')}{/if}
                      </span>
                    </span>
                    {#if multi}
                      <span
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors {selected.includes(
                          exercise.exerciseId
                        )
                          ? 'border-accent bg-accent text-slate-950'
                          : 'border-white/20 text-transparent'}"
                      >
                        <Icon name="check" size={16} />
                      </span>
                    {:else}
                      <span class="shrink-0 text-slate-500">
                        <Icon name="plus" size={18} />
                      </span>
                    {/if}
                  </button>
                </li>
              {/each}
            </ul>
          {/if}

          <button
            type="button"
            class="mt-2 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent/5 px-3 text-sm font-semibold text-emerald-200 transition-transform active:scale-[0.99]"
            onclick={() => (view = 'custom')}
          >
            <Icon name="plus" size={18} />
            Create custom exercise
          </button>
        </div>

        {#if multi}
          <div
            class="shrink-0 border-t border-white/5 bg-surface-1 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
          >
            <button
              type="button"
              class="min-h-12 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
              disabled={selectedExercises.length < 2}
              onclick={confirmSelection}
            >
              Create superset ({selectedExercises.length})
            </button>
            <p class="mt-1.5 text-center text-[11px] text-slate-500">
              Select 2 or more exercises to group them.
            </p>
          </div>
        {/if}
      {/if}
    </div>
  </div>
{/if}
