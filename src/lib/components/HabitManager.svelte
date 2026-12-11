<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, fly } from 'svelte/transition';
  import { sortHabits } from '../db/habits';
  import type { Habit, HabitSlot, HabitType } from '../db/types';
  import { SLOT_LABELS, SLOT_ORDER } from '../habit-slots';
  import {
    archiveHabit,
    createHabit,
    moveHabit,
    todayState,
    updateHabit,
    type HabitDraft
  } from '../state/today.svelte';
  import Icon from './Icon.svelte';

  let {
    open = false,
    editHabit = null,
    onClose
  }: {
    open?: boolean;
    /** When set while opening, the sheet jumps straight into that habit's form. */
    editHabit?: Habit | null;
    onClose: () => void;
  } = $props();

  type View = 'list' | 'form';

  const TYPE_OPTIONS: { value: HabitType; label: string }[] = [
    { value: 'check', label: 'Check' },
    { value: 'counter', label: 'Counter' },
    { value: 'avoid', label: 'Avoid' }
  ];

  const TYPE_LABELS: Record<HabitType, string> = {
    check: 'Check',
    counter: 'Counter',
    avoid: 'Avoid'
  };

  const TYPE_HINTS: Record<HabitType, string> = {
    check: 'Single tap marks it done for the day.',
    counter: 'Tap + or − to count up to a daily target.',
    avoid: 'Clean by default. Hold the card to log a relapse.'
  };

  const SLOT_OPTIONS: { value: HabitSlot; label: string }[] = SLOT_ORDER.map((slot) => ({
    value: slot,
    label: SLOT_LABELS[slot]
  }));

  let view = $state<View>('list');
  let editing = $state<Habit | null>(null);
  let busy = $state(false);
  let formError = $state<string | null>(null);

  let name = $state('');
  let type = $state<HabitType>('check');
  let target = $state(1);
  let slot = $state<HabitSlot>('any');
  let priority = $state<1 | 2>(1);

  const activeHabits = $derived(sortHabits(todayState.allHabits.filter((habit) => habit.active)));
  const archivedHabits = $derived(
    sortHabits(todayState.allHabits.filter((habit) => !habit.active))
  );
  const valid = $derived(
    name.trim().length > 0 && (type !== 'counter' || (target >= 1 && target <= 999))
  );

  $effect(() => {
    if (!open) {
      view = 'list';
      editing = null;
      formError = null;
    }
  });

  $effect(() => {
    if (open && editHabit) startEdit(editHabit);
  });

  $effect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  });

  function startCreate(): void {
    editing = null;
    name = '';
    type = 'check';
    target = 1;
    slot = 'any';
    priority = 1;
    formError = null;
    view = 'form';
  }

  function startEdit(habit: Habit): void {
    editing = habit;
    name = habit.name;
    type = habit.type;
    target = Math.max(1, habit.target ?? 1);
    slot = habit.slot;
    priority = habit.priority === 2 ? 2 : 1;
    formError = null;
    view = 'form';
  }

  function cancelForm(): void {
    view = 'list';
    editing = null;
    formError = null;
  }

  async function submit(): Promise<void> {
    if (!valid || busy) return;

    busy = true;
    formError = null;
    const draft: HabitDraft = {
      name: name.trim(),
      type,
      target: type === 'counter' ? target : undefined,
      slot,
      priority
    };

    try {
      if (editing) await updateHabit(editing, draft);
      else await createHabit(draft);
      view = 'list';
      editing = null;
    } catch (cause) {
      formError = cause instanceof Error ? cause.message : String(cause);
    } finally {
      busy = false;
    }
  }

  function canMove(habit: Habit, direction: 'up' | 'down'): boolean {
    const siblings = activeHabits.filter((entry) => entry.slot === habit.slot);
    const index = siblings.findIndex((entry) => entry.id === habit.id);
    return direction === 'up' ? index > 0 : index >= 0 && index < siblings.length - 1;
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (open && event.key === 'Escape') onClose();
  }}
/>

{#if open}
  <div class="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Habit manager">
    <button
      type="button"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm"
      aria-label="Close habit manager"
      onclick={onClose}
      transition:fade={{ duration: 160 }}
    ></button>

    <div
      class="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-surface-1 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3"
      transition:fly={{ y: '100%', duration: 260 }}
    >
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15"></div>

      <div class="flex items-center justify-between gap-3">
        <h2 class="text-base font-semibold text-slate-100">
          {view === 'form' ? (editing ? 'Edit habit' : 'New habit') : 'Habits'}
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

      {#if view === 'list'}
        <button
          type="button"
          class="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98]"
          onclick={startCreate}
        >
          <Icon name="plus" size={18} />
          New habit
        </button>

        {#if todayState.error}
          <p class="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
            {todayState.error}
          </p>
        {/if}

        {#if activeHabits.length === 0}
          <p class="mt-4 text-sm leading-6 text-slate-400">
            No active habits yet. Create one above, then it appears on Today.
          </p>
        {:else}
          <ul class="mt-4 space-y-2">
            {#each activeHabits as habit (habit.id)}
              <li
                class="rounded-2xl border border-white/5 bg-surface-2/50 p-3"
                animate:flip={{ duration: 200 }}
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium text-slate-100">{habit.name}</p>
                  <p class="mt-0.5 text-[11px] text-slate-400">
                    {TYPE_LABELS[habit.type]} · {SLOT_LABELS[habit.slot]}{#if habit.type === 'counter'}
                      · target {habit.target ?? 1}{/if}{#if habit.priority === 2}
                      · 2× weight{/if}
                  </p>
                </div>

                <div class="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-1 text-slate-300 transition-transform active:scale-90 disabled:opacity-30"
                    aria-label={`Move ${habit.name} up`}
                    disabled={!canMove(habit, 'up')}
                    onclick={() => void moveHabit(habit, 'up')}
                  >
                    <Icon name="up" size={18} />
                  </button>
                  <button
                    type="button"
                    class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-1 text-slate-300 transition-transform active:scale-90 disabled:opacity-30"
                    aria-label={`Move ${habit.name} down`}
                    disabled={!canMove(habit, 'down')}
                    onclick={() => void moveHabit(habit, 'down')}
                  >
                    <Icon name="down" size={18} />
                  </button>

                  <span class="flex-1"></span>

                  <button
                    type="button"
                    class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-1 text-slate-300 transition-transform active:scale-90"
                    aria-label={`Edit ${habit.name}`}
                    onclick={() => startEdit(habit)}
                  >
                    <Icon name="pencil" size={18} />
                  </button>
                  <button
                    type="button"
                    class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-surface-1 text-slate-300 transition-transform active:scale-90"
                    aria-label={`Archive ${habit.name}`}
                    onclick={() => void archiveHabit(habit, false)}
                  >
                    <Icon name="archive" size={18} />
                  </button>
                </div>
              </li>
            {/each}
          </ul>
        {/if}

        {#if archivedHabits.length > 0}
          <div class="mt-6">
            <h3 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Archived
            </h3>
            <ul class="mt-2 space-y-2">
              {#each archivedHabits as habit (habit.id)}
                <li
                  class="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-surface-1 p-3"
                >
                  <div class="min-w-0">
                    <p class="truncate text-sm text-slate-300">{habit.name}</p>
                    <p class="text-[11px] text-slate-500">
                      {TYPE_LABELS[habit.type]} · {SLOT_LABELS[habit.slot]} · history preserved
                    </p>
                  </div>
                  <button
                    type="button"
                    class="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs font-medium text-slate-200 transition-transform active:scale-95"
                    aria-label={`Restore ${habit.name}`}
                    onclick={() => void archiveHabit(habit, true)}
                  >
                    <Icon name="restore" size={16} />
                    Restore
                  </button>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      {:else}
        <form
          class="mt-3 space-y-4"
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
              placeholder="e.g. Morning walk"
            />
          </label>

          <fieldset>
            <legend class="text-xs font-medium text-slate-400">Type</legend>
            <div class="mt-1.5 grid grid-cols-3 gap-2">
              {#each TYPE_OPTIONS as option (option.value)}
                <button
                  type="button"
                  class="min-h-11 rounded-xl border px-2 text-xs font-medium transition-colors {type ===
                  option.value
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  onclick={() => (type = option.value)}
                >
                  {option.label}
                </button>
              {/each}
            </div>
            <p class="mt-1.5 text-[11px] leading-5 text-slate-500">{TYPE_HINTS[type]}</p>
          </fieldset>

          {#if type === 'counter'}
            <div>
              <p class="text-xs font-medium text-slate-400">Daily target</p>
              <div
                class="mt-1.5 flex items-center justify-between rounded-xl border border-white/10 bg-surface-2 p-2"
              >
                <button
                  type="button"
                  class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                  aria-label="Decrease target"
                  disabled={target <= 1}
                  onclick={() => (target = Math.max(1, target - 1))}
                >
                  <Icon name="minus" size={18} />
                </button>
                <span class="text-xl font-semibold tabular-nums text-slate-100">{target}</span>
                <button
                  type="button"
                  class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                  aria-label="Increase target"
                  disabled={target >= 999}
                  onclick={() => (target = Math.min(999, target + 1))}
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
            </div>
          {/if}

          <fieldset>
            <legend class="text-xs font-medium text-slate-400">Time slot</legend>
            <div class="mt-1.5 grid grid-cols-4 gap-1.5">
              {#each SLOT_OPTIONS as option (option.value)}
                <button
                  type="button"
                  class="min-h-11 rounded-xl border px-1 text-[11px] font-medium transition-colors {slot ===
                  option.value
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  onclick={() => (slot = option.value)}
                >
                  {option.label}
                </button>
              {/each}
            </div>
          </fieldset>

          <fieldset>
            <legend class="text-xs font-medium text-slate-400">Daily weight</legend>
            <div class="mt-1.5 grid grid-cols-2 gap-2">
              {#each [1, 2] as option (option)}
                <button
                  type="button"
                  class="min-h-11 rounded-xl border px-2 text-xs font-medium transition-colors {priority ===
                  option
                    ? 'border-accent/60 bg-accent/10 text-emerald-200'
                    : 'border-white/10 bg-surface-2 text-slate-300'}"
                  aria-pressed={priority === option}
                  onclick={() => (priority = option === 2 ? 2 : 1)}
                >
                  {option}× weight
                </button>
              {/each}
            </div>
            <p class="mt-1.5 text-[11px] leading-5 text-slate-500">
              2× counts twice toward the daily completion ring.
            </p>
          </fieldset>

          {#if formError}
            <p class="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {formError}
            </p>
          {/if}

          <div class="flex gap-2 pt-1">
            <button
              type="button"
              class="min-h-12 flex-1 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-200 transition-transform active:scale-[0.98]"
              onclick={cancelForm}
            >
              Cancel
            </button>
            <button
              type="submit"
              class="min-h-12 flex-1 rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40"
              disabled={!valid || busy}
            >
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>
      {/if}
    </div>
  </div>
{/if}
