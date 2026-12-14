<script lang="ts">
  import type { Exercise } from '../data/exercises';
  import type { ExerciseItem, ExerciseMode, RoutineBlock } from '../db/types';
  import {
    blockName,
    createBlock,
    isBlockComplete,
    itemDetailLabel,
    itemMode
  } from '../routine';
  import type { CustomExerciseDraft } from '../state/body.svelte';
  import ExercisePicker from './ExercisePicker.svelte';
  import Icon from './Icon.svelte';

  let {
    title,
    blocks,
    editable = false,
    showChecks = false,
    customExercises,
    onChange,
    onStep,
    setCounts,
    onStartSession,
    onToggleSkip,
    isSkipped,
    onCreateCustom,
    showHeader = true,
    emptyHint = 'No exercises yet.'
  }: {
    title: string;
    blocks: RoutineBlock[];
    editable?: boolean;
    showChecks?: boolean;
    showHeader?: boolean;
    customExercises: Exercise[];
    onChange: (blocks: RoutineBlock[]) => void;
    /** Steps one block by one set; enables the stepped main button. */
    onStep?: (blockId: string, delta: 1 | -1) => void;
    /** Completed / planned sets for a block, shown on the main button. */
    setCounts?: (block: RoutineBlock) => { done: number; total: number };
    onStartSession?: (itemId: string) => void;
    /** Skips / un-skips one exercise for the selected day. */
    onToggleSkip?: (itemId: string) => void;
    /** Current skipped state of one exercise, for this date. */
    isSkipped?: (itemId: string) => boolean;
    onCreateCustom: (draft: CustomExerciseDraft) => Promise<Exercise>;
    emptyHint?: string;
  } = $props();

  function itemSkipped(itemId: string): boolean {
    return isSkipped?.(itemId) === true;
  }

  function blockSkipped(block: RoutineBlock): boolean {
    return block.items.length === 1 && itemSkipped(block.items[0]?.itemId ?? '');
  }

  let pickerOpen = $state(false);
  let pickerMode = $state<'single' | 'superset'>('single');
  let expandedBlockId = $state<string | null>(null);

  function openPicker(mode: 'single' | 'superset'): void {
    pickerMode = mode;
    pickerOpen = true;
  }

  function handlePick(exercises: Exercise[]): void {
    if (exercises.length === 0) {
      pickerOpen = false;
      return;
    }
    const block =
      pickerMode === 'superset' && exercises.length > 1
        ? createBlock(exercises, 'superset')
        : createBlock([exercises[0]!], 'single');
    onChange([...blocks, block]);
    pickerOpen = false;
  }

  function removeBlock(blockId: string): void {
    if (expandedBlockId === blockId) expandedBlockId = null;
    onChange(blocks.filter((block) => block.blockId !== blockId));
  }

  function removeItem(blockId: string, itemId: string): void {
    onChange(
      blocks
        .map((block) => {
          if (block.blockId !== blockId) return block;
          const items = block.items.filter((item) => item.itemId !== itemId);
          return {
            ...block,
            items,
            kind: items.length > 1 ? block.kind : ('single' as const)
          };
        })
        .filter((block) => block.items.length > 0)
    );
  }

  function updateItem(blockId: string, itemId: string, patch: Partial<ExerciseItem>): void {
    onChange(
      blocks.map((block) =>
        block.blockId === blockId
          ? {
              ...block,
              items: block.items.map((item) =>
                item.itemId === itemId ? { ...item, ...patch } : item
              )
            }
          : block
      )
    );
  }

  function stepItem(
    blockId: string,
    itemId: string,
    field: 'sets' | 'reps' | 'durationSec' | 'restSec',
    delta: number
  ): void {
    const block = blocks.find((entry) => entry.blockId === blockId);
    const item = block?.items.find((entry) => entry.itemId === itemId);
    if (!item) return;

    const limits: Record<typeof field, { min: number; max: number }> = {
      sets: { min: 1, max: 20 },
      reps: { min: 1, max: 200 },
      durationSec: { min: 5, max: 900 },
      restSec: { min: 0, max: 600 }
    };
    const current = item[field] ?? 0;
    const next = Math.min(limits[field].max, Math.max(limits[field].min, current + delta));
    updateItem(blockId, itemId, { [field]: next });
  }

  /** Switches between rep-based and timed tracking, keeping sensible defaults. */
  function setMode(blockId: string, itemId: string, mode: ExerciseMode): void {
    const block = blocks.find((entry) => entry.blockId === blockId);
    const item = block?.items.find((entry) => entry.itemId === itemId);
    if (!item || itemMode(item) === mode) return;

    if (mode === 'time') {
      updateItem(blockId, itemId, {
        mode,
        durationSec: item.durationSec ?? 30,
        reps: undefined
      });
    } else {
      updateItem(blockId, itemId, {
        mode,
        reps: item.reps ?? 10,
        durationSec: undefined
      });
    }
  }

  function setWeight(blockId: string, itemId: string, raw: string): void {
    if (raw.trim() === '') {
      updateItem(blockId, itemId, { weightKg: null });
      return;
    }
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= 500) return;
    updateItem(blockId, itemId, { weightKg: Math.round(parsed * 10) / 10 });
  }
</script>

<section aria-label={title}>
  {#if showHeader}
    <div class="mb-2 flex items-center justify-between px-1">
      <h3 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">{title}</h3>
      {#if blocks.length > 0}
        <span class="text-[11px] tabular-nums text-slate-500">
          {blocks.filter((block) => isBlockComplete(block)).length}/{blocks.length}
        </span>
      {/if}
    </div>
  {/if}

  {#if blocks.length === 0}
    <p class="rounded-xl border border-dashed border-white/10 px-3 py-3 text-xs text-slate-500">
      {emptyHint}
    </p>
  {:else}
    <ul class="space-y-2">
      {#each blocks as block (block.blockId)}
        {@const complete = isBlockComplete(block)}
        {@const expanded = expandedBlockId === block.blockId}
        {@const progress = setCounts ? setCounts(block) : { done: 0, total: 0 }}
        {@const skipped = blockSkipped(block)}
        <li
          class="overflow-hidden rounded-2xl border transition-colors {complete
            ? 'border-accent/40 bg-accent/10'
            : skipped
              ? 'border-white/5 bg-surface-1/70'
              : 'border-white/5 bg-surface-1'}"
        >
          <div class="flex items-center gap-2 p-2.5">
            {#if showChecks}
              {#if onStep}
                <button
                  type="button"
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform active:scale-90 {complete
                    ? 'border-accent bg-accent text-slate-950'
                    : 'border-white/20 text-slate-200'}"
                  aria-label={`Log one set of ${blockName(block)}. ${progress.done} of ${progress.total} sets complete`}
                  onclick={() => onStep(block.blockId, 1)}
                >
                  {#if complete}
                    <Icon name="check" size={18} />
                  {:else}
                    <span class="text-[10px] font-bold tabular-nums">
                      {progress.done}/{progress.total}
                    </span>
                  {/if}
                </button>
              {:else}
                <span
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors {complete
                    ? 'border-accent bg-accent text-slate-950'
                    : 'border-white/20 text-transparent'}"
                  aria-label={`${blockName(block)}${complete ? ', completed' : ', not completed'}`}
                >
                  <Icon name="check" size={18} />
                </span>
              {/if}
            {:else}
              <span
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-amber-300"
              >
                <Icon name="dumbbell" size={18} />
              </span>
            {/if}

            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-1.5">
                <span
                  class="truncate text-sm font-medium {skipped
                    ? 'text-slate-400 line-through'
                    : 'text-slate-100'}">{blockName(block)}</span
                >
                {#if block.kind === 'superset'}
                  <span
                    class="shrink-0 rounded bg-amber-400/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-300"
                  >
                    Superset
                  </span>
                {/if}
                {#if skipped}
                  <span
                    class="shrink-0 rounded bg-white/10 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400"
                  >
                    Skipped
                  </span>
                {/if}
              </p>
              <p class="mt-0.5 truncate text-[11px] text-slate-400">
                {block.items.map((item) => itemDetailLabel(item)).join('  |  ')}
              </p>
            </div>

            {#if onStartSession && block.items[0]}
              <button
                type="button"
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-emerald-300 transition-transform active:scale-90"
                aria-label={`Start ${blockName(block)} session`}
                onclick={() => onStartSession?.(block.items[0]!.itemId)}
              >
                <Icon name="play" size={16} />
              </button>
            {/if}

            {#if onToggleSkip && block.items.length === 1 && block.items[0]}
              <button
                type="button"
                class="flex h-11 shrink-0 items-center justify-center rounded-xl border px-2 text-[11px] font-semibold transition-transform active:scale-90 {skipped
                  ? 'border-white/10 bg-surface-2 text-slate-300'
                  : 'border-white/10 bg-surface-1 text-slate-400'}"
                aria-label={`${skipped ? 'Undo Skip' : 'Skip Exercise'}: ${blockName(block)}`}
                onclick={() => onToggleSkip?.(block.items[0]!.itemId)}
              >
                <Icon name={skipped ? 'restore' : 'skip'} size={15} />
              </button>
            {/if}

            {#if editable}
              <button
                type="button"
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
                aria-expanded={expanded}
                aria-label={`Edit ${blockName(block)}`}
                onclick={() => (expandedBlockId = expanded ? null : block.blockId)}
              >
                <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={18} />
              </button>
            {/if}
          </div>

          {#if editable && expanded}
            <div class="border-t border-white/5 px-2.5 pb-2.5">
              {#if onStep}
                <div class="mt-2 flex items-center gap-2 rounded-xl bg-surface-2/60 p-1.5">
                  <button
                    type="button"
                    class="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-surface-1 text-xs font-semibold text-slate-200 transition-transform active:scale-95 disabled:opacity-30"
                    aria-label={`Remove one set from ${blockName(block)}`}
                    disabled={progress.done <= 0}
                    onclick={() => onStep(block.blockId, -1)}
                  >
                    <Icon name="minus" size={15} />
                    Undo set
                  </button>
                  <span class="w-16 shrink-0 text-center text-xs font-semibold tabular-nums text-slate-400">
                    {progress.done}/{progress.total}
                  </span>
                  <button
                    type="button"
                    class="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-accent/30 bg-accent/10 text-xs font-semibold text-emerald-200 transition-transform active:scale-95 disabled:opacity-30"
                    aria-label={`Add one set to ${blockName(block)}`}
                    disabled={progress.total === 0}
                    onclick={() => onStep(block.blockId, 1)}
                  >
                    <Icon name="plus" size={15} />
                    Add set
                  </button>
                </div>
              {/if}

              {#each block.items as item (item.itemId)}
                <div class="mt-2 rounded-xl bg-surface-2/60 p-2">
                  <div class="flex items-center justify-between gap-2">
                    <p
                      class="min-w-0 flex-1 truncate text-xs font-medium {itemSkipped(item.itemId)
                        ? 'text-slate-500 line-through'
                        : 'text-slate-200'}"
                    >
                      {item.name}
                    </p>
                    {#if onToggleSkip}
                      <button
                        type="button"
                        class="flex h-11 shrink-0 items-center rounded-lg px-2 text-[11px] font-medium text-slate-300 transition-transform active:scale-95"
                        aria-label={`${itemSkipped(item.itemId) ? 'Undo Skip' : 'Skip Exercise'}: ${item.name}`}
                        onclick={() => onToggleSkip?.(item.itemId)}
                      >
                        {itemSkipped(item.itemId) ? 'Undo Skip' : 'Skip'}
                      </button>
                    {/if}
                    <button
                      type="button"
                      class="flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-rose-300 transition-transform active:scale-95"
                      aria-label={`Remove ${item.name}`}
                      onclick={() => removeItem(block.blockId, item.itemId)}
                    >
                      <Icon name="trash" size={15} />
                      Remove
                    </button>
                  </div>

                  <div class="mt-1 space-y-1">
                    <div class="flex items-center gap-1">
                      <span class="w-12 text-[11px] text-slate-400">Type</span>
                      <div class="flex flex-1 rounded-lg border border-white/10 bg-surface-1 p-0.5">
                        {#each [{ value: 'reps', label: 'Reps' }, { value: 'time', label: 'Time' }] as option (option.value)}
                          <button
                            type="button"
                            class="min-h-9 flex-1 rounded-md text-[11px] font-semibold transition-colors {itemMode(
                              item
                            ) === option.value
                              ? 'bg-accent/20 text-emerald-200'
                              : 'text-slate-400'}"
                            aria-pressed={itemMode(item) === option.value}
                            onclick={() =>
                              setMode(
                                block.blockId,
                                item.itemId,
                                option.value as ExerciseMode
                              )}
                          >
                            {option.label}
                          </button>
                        {/each}
                      </div>
                    </div>

                    <div class="flex items-center gap-1">
                      <span class="w-12 text-[11px] text-slate-400">Sets</span>
                      <button
                        type="button"
                        class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                        aria-label="Fewer sets"
                        disabled={item.sets <= 1}
                        onclick={() => stepItem(block.blockId, item.itemId, 'sets', -1)}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                      <span class="flex-1 text-center text-sm font-semibold tabular-nums text-slate-100">
                        {item.sets}
                      </span>
                      <button
                        type="button"
                        class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                        aria-label="More sets"
                        disabled={item.sets >= 20}
                        onclick={() => stepItem(block.blockId, item.itemId, 'sets', 1)}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </div>

                    {#if itemMode(item) === 'time'}
                      <div class="flex items-center gap-1">
                        <span class="w-12 text-[11px] text-slate-400">Duration</span>
                        <button
                          type="button"
                          class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                          aria-label="Less time"
                          disabled={(item.durationSec ?? 0) <= 5}
                          onclick={() => stepItem(block.blockId, item.itemId, 'durationSec', -15)}
                        >
                          <Icon name="minus" size={16} />
                        </button>
                        <span class="flex-1 text-center text-sm font-semibold tabular-nums text-slate-100">
                          {item.durationSec ?? 0}s
                        </span>
                        <button
                          type="button"
                          class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                          aria-label="More time"
                          disabled={(item.durationSec ?? 0) >= 900}
                          onclick={() => stepItem(block.blockId, item.itemId, 'durationSec', 15)}
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </div>
                    {:else}
                      <div class="flex items-center gap-1">
                        <span class="w-12 text-[11px] text-slate-400">Reps</span>
                        <button
                          type="button"
                          class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                          aria-label="Fewer reps"
                          disabled={(item.reps ?? 0) <= 1}
                          onclick={() => stepItem(block.blockId, item.itemId, 'reps', -1)}
                        >
                          <Icon name="minus" size={16} />
                        </button>
                        <span class="flex-1 text-center text-sm font-semibold tabular-nums text-slate-100">
                          {item.reps ?? 0}
                        </span>
                        <button
                          type="button"
                          class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                          aria-label="More reps"
                          disabled={(item.reps ?? 0) >= 200}
                          onclick={() => stepItem(block.blockId, item.itemId, 'reps', 1)}
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </div>
                    {/if}

                    <div class="flex items-center gap-1">
                      <span class="w-12 text-[11px] text-slate-400">Rest</span>
                      <button
                        type="button"
                        class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                        aria-label="Less rest"
                        disabled={item.restSec <= 0}
                        onclick={() => stepItem(block.blockId, item.itemId, 'restSec', -15)}
                      >
                        <Icon name="minus" size={16} />
                      </button>
                      <span class="flex-1 text-center text-sm font-semibold tabular-nums text-slate-100">
                        {item.restSec}s
                      </span>
                      <button
                        type="button"
                        class="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-surface-1 text-slate-200 transition-transform active:scale-90 disabled:opacity-30"
                        aria-label="More rest"
                        disabled={item.restSec >= 600}
                        onclick={() => stepItem(block.blockId, item.itemId, 'restSec', 15)}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </div>

                    <div class="flex items-center gap-1">
                      <span class="w-12 text-[11px] text-slate-400">Weight</span>
                      <input
                        class="h-11 flex-1 rounded-lg border border-white/10 bg-surface-1 px-2 text-right text-sm tabular-nums text-amber-200 outline-none focus:border-amber-400/60"
                        type="text"
                        inputmode="decimal"
                        autocomplete="off"
                        placeholder="Optional"
                        value={item.weightKg ?? ''}
                        onchange={(event) =>
                          setWeight(
                            block.blockId,
                            item.itemId,
                            (event.currentTarget as HTMLInputElement).value
                          )}
                      />
                      <span class="w-6 text-[11px] text-slate-400">kg</span>
                    </div>
                  </div>
                </div>
              {/each}

              <button
                type="button"
                class="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/5 text-xs font-medium text-rose-300 transition-transform active:scale-[0.99]"
                onclick={() => removeBlock(block.blockId)}
              >
                <Icon name="trash" size={15} />
                Delete block
              </button>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#if editable}
    <div class="mt-2 flex gap-2">
      <button
        type="button"
        class="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-surface-2 px-2 text-xs font-medium text-slate-200 transition-transform active:scale-[0.98]"
        onclick={() => openPicker('single')}
      >
        <Icon name="plus" size={15} />
        Add exercise
      </button>
      <button
        type="button"
        class="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-2 text-xs font-semibold text-amber-200 transition-transform active:scale-[0.98]"
        onclick={() => openPicker('superset')}
      >
        <Icon name="plus" size={15} />
        Create a superset
      </button>
    </div>
  {/if}
</section>

<ExercisePicker
  open={pickerOpen}
  title={pickerMode === 'superset' ? 'Select superset exercises' : `Add to ${title}`}
  {customExercises}
  multi={pickerMode === 'superset'}
  onClose={() => (pickerOpen = false)}
  onPick={handlePick}
  {onCreateCustom}
/>
