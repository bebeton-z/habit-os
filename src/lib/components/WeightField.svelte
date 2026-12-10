<script lang="ts">
  import { formatShortDateKey } from '../date';

  let {
    value,
    last,
    onValue
  }: {
    value: number | undefined;
    last: { weight: number; date: string } | null;
    onValue: (value: number | undefined) => void;
  } = $props();

  function format(weight: number | undefined): string {
    return weight === undefined ? '' : String(weight);
  }

  // Intentional: the draft only seeds from the incoming value; later changes are
  // synced by the effect below so typing is never clobbered.
  // svelte-ignore state_referenced_locally
  let draft = $state(format(value));
  let focused = $state(false);

  $effect(() => {
    const external = format(value);
    if (!focused && Number.parseFloat(draft.replace(',', '.')) !== value) draft = external;
  });

  function handleInput(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    draft = input.value;
    const parsed = Number.parseFloat(draft.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0 && parsed < 500) {
      onValue(Math.round(parsed * 10) / 10);
    } else if (draft.trim() === '') {
      onValue(undefined);
    }
  }

  function handleFocus(): void {
    focused = true;
  }

  function handleBlur(): void {
    focused = false;
    if (draft.trim() === '') onValue(undefined);
    else draft = format(value);
  }
</script>

<div class="rounded-xl border border-white/10 bg-surface-2 px-3 py-2.5">
  <div class="flex items-center justify-between gap-3">
    <label class="text-xs font-medium text-slate-300" for="weight-input">Weight</label>
    <div class="flex items-center gap-1.5">
      <input
        id="weight-input"
        class="h-11 w-24 rounded-lg border border-white/10 bg-surface-1 px-2 text-right text-base font-semibold tabular-nums text-amber-200 outline-none focus:border-amber-400/60"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        placeholder="—"
        value={draft}
        oninput={handleInput}
        onfocus={handleFocus}
        onblur={handleBlur}
      />
      <span class="text-xs text-slate-400">kg</span>
    </div>
  </div>
  <p class="mt-1 text-[11px] text-slate-500">
    {#if last}
      Last logged: {last.weight} kg · {formatShortDateKey(last.date)}
    {:else}
      No earlier weight logged yet.
    {/if}
  </p>
</div>
