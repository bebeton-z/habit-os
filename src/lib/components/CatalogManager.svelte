<script lang="ts">
  import {
    EXERCISES,
    EXERCISE_CATEGORIES,
    searchExercises,
    type Exercise,
    type ExerciseCategory
  } from '../data/exercises';
  import type { ExerciseMode } from '../db/types';
  import { isExerciseHidden } from '../state/catalog.svelte';
  import type { CustomExerciseDraft } from '../state/body.svelte';
  import Icon from './Icon.svelte';

  let {
    open = false,
    customExercises,
    onClose,
    onCreateCustom,
    onDeleteCustom,
    onToggleHidden
  }: {
    open?: boolean;
    customExercises: Exercise[];
    onClose: () => void;
    onCreateCustom: (draft: CustomExerciseDraft) => Promise<Exercise>;
    onDeleteCustom: (exercise: Exercise) => Promise<void>;
    onToggleHidden: (exercise: Exercise, hidden: boolean) => Promise<void>;
  } = $props();

  type CategoryFilter = ExerciseCategory | 'All';
  const FILTERS: CategoryFilter[] = ['All', ...EXERCISE_CATEGORIES];

  let query = $state('');
  let category = $state<CategoryFilter>('All');
  let view = $state<'list' | 'create'>('list');
  let busy = $state(false);
  let error = $state<string | null>(null);

  let name = $state('');
  let customCategory = $state<ExerciseCategory>('Home');
  let mode = $state<ExerciseMode>('reps');
  let weight = $state('');

  const pool = $derived([...EXERCISES, ...customExercises]);
  const filtered = $derived(searchExercises(pool, query, category));
  const hiddenCount = $derived(pool.filter((exercise) => isExerciseHidden(exercise.exerciseId)).length);

  $effect(() => {
    if (!open) {
      query = '';
      category = 'All';
      view = 'list';
      error = null;
      name = '';
      customCategory = 'Home';
      mode = 'reps';
      weight = '';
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

  async function submit(): Promise<void> {
    if (!name.trim() || busy) return;
    busy = true;
    error = null;
    try {
      const parsedWeight = Number.parseFloat(weight.replace(',', '.'));
      await onCreateCustom({
        name,
        category: customCategory,
        equipment: '',
        primaryMuscles: [],
        mode,
        weightKg:
          Number.isFinite(parsedWeight) && parsedWeight > 0 && parsedWeight < 500
            ? Math.round(parsedWeight * 10) / 10
            : null
      });
      name = '';
      weight = '';
      view = 'list';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      busy = false;
    }
  }

  async function toggle(exercise: Exercise): Promise<void> {
    try {
      await onToggleHidden(exercise, !isExerciseHidden(exercise.exerciseId));
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function remove(exercise: Exercise): Promise<void> {
    try {
      await onDeleteCustom(exercise);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }
</script>

{#if open}
  <div class="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Exercise catalog">
    <button
      type="button"
      class="absolute inset-0 bg-black/75 backdrop-blur-sm"
      aria-label="Close catalog"
      onclick={onClose}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-white/10 bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/15"></div>

      <div class="flex items-center justify-between gap-3 px-5 pt-2">
        <div class="min-w-0">
          <h2 class="text-base font-semibold text-slate-100">
            {view === 'create' ? 'New custom exercise' : 'Exercise catalog'}
          </h2>
          <p class="mt-0.5 text-[11px] text-slate-500">
            {view === 'create'
              ? 'Saved to this device only.'
              : `${pool.length} exercises · ${hiddenCount} hidden`}
          </p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
          aria-label="Close catalogue"
          onclick={onClose}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {#if view === 'create'}
        <form
          class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5 pt-2"
          onsubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label class="block">
            <span class="text-xs font-medium text-slate-400">Name</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              bind:value={name}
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
                  class="min-h-11 rounded-xl border px-1 text-xs font-medium transition-colors {mode ===
                  option.value
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  aria-pressed={mode === option.value}
                  onclick={() => (mode = option.value as ExerciseMode)}
                >
                  {option.label}
                </button>
              {/each}
            </div>
          </div>

          <label class="mt-4 block">
            <span class="text-xs font-medium text-slate-400">Weight (kg)</span>
            <input
              class="mt-1.5 h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
              type="text"
              inputmode="decimal"
              bind:value={weight}
              maxlength={6}
              autocomplete="off"
              placeholder="Optional, leave empty for bodyweight"
            />
          </label>

          {#if error}
            <p class="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {error}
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
              disabled={!name.trim() || busy}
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
          {#if error}
            <p class="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          {/if}

          <ul class="space-y-1.5">
            {#each filtered as exercise (exercise.exerciseId)}
              {@const hidden = isExerciseHidden(exercise.exerciseId)}
              <li
                class="flex min-h-14 items-center gap-2 rounded-xl border border-white/5 bg-surface-2/60 px-3 py-2 {hidden
                  ? 'opacity-60'
                  : ''}"
              >
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-1.5">
                    <span class="truncate text-sm font-medium text-slate-100">{exercise.name}</span>
                    {#if exercise.isCustom}
                      <span class="shrink-0 rounded bg-white/10 px-1 py-0.5 text-[9px] uppercase tracking-wide text-slate-300">
                        Custom
                      </span>
                    {/if}
                    {#if hidden}
                      <span class="shrink-0 rounded bg-white/10 px-1 py-0.5 text-[9px] uppercase tracking-wide text-slate-400">
                        Hidden
                      </span>
                    {/if}
                  </span>
                  <span class="mt-0.5 block truncate text-[11px] text-slate-400">
                    {exercise.category} · {exercise.equipment}
                  </span>
                </span>

                <button
                  type="button"
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
                  aria-label={hidden ? `Show ${exercise.name}` : `Hide ${exercise.name}`}
                  onclick={() => void toggle(exercise)}
                >
                  <Icon name={hidden ? 'eyeOff' : 'eye'} size={18} />
                </button>

                {#if exercise.isCustom}
                  <button
                    type="button"
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-300 transition-transform active:scale-90"
                    aria-label={`Delete ${exercise.name}`}
                    onclick={() => void remove(exercise)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                {/if}
              </li>
            {/each}
          </ul>
        </div>

        <div class="shrink-0 border-t border-white/5 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent/5 text-sm font-semibold text-emerald-200 transition-transform active:scale-[0.98]"
            onclick={() => (view = 'create')}
          >
            <Icon name="plus" size={18} />
            Create custom exercise
          </button>
          <p class="mt-2 text-center text-[11px] leading-4 text-slate-500">
            Hiding keeps every past log and existing block intact.
          </p>
        </div>
      {/if}
    </div>
  </div>
{/if}
