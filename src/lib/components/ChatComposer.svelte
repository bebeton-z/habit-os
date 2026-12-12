<script lang="ts">
  import Icon from './Icon.svelte';
  import type { QuickChip } from '../ai/chips';

  let {
    chips,
    hasKey,
    sending,
    onSend,
    onOpenSettings
  }: {
    chips: QuickChip[];
    hasKey: boolean;
    sending: boolean;
    onSend: (text: string, audit: boolean, titleHint?: string) => void;
    onOpenSettings: () => void;
  } = $props();

  let draft = $state('');
  let textarea = $state<HTMLTextAreaElement | null>(null);

  const canSend = $derived(hasKey && !sending && draft.trim().length > 0);

  function resize(): void {
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 112)}px`;
  }

  function submit(): void {
    if (!canSend) return;
    const text = draft.trim();
    draft = '';
    if (textarea) {
      textarea.style.height = 'auto';
    }
    onSend(text, false);
  }

  function runChip(chip: QuickChip): void {
    if (!hasKey || sending) return;
    onSend(chip.prompt, true, chip.label);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }
</script>

<div
  class="fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom))] z-10 border-t border-white/5 bg-surface-0/95 backdrop-blur"
>
  <div class="mx-auto w-full max-w-md px-4 pb-2 pt-2">
    <div class="flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none]">
      {#each chips as chip (chip.label)}
        <button
          type="button"
          class="flex min-h-11 shrink-0 items-center rounded-full border border-white/10 bg-surface-2 px-3 text-xs font-medium text-slate-300 transition-transform active:scale-[0.97] disabled:opacity-40"
          disabled={!hasKey || sending}
          onclick={() => runChip(chip)}
        >
          {chip.label}
        </button>
      {/each}
    </div>

    {#if !hasKey}
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-3 text-left"
        onclick={onOpenSettings}
      >
        <span class="text-xs leading-5 text-amber-200/90">
          Add your Gemini API key in Settings to chat.
        </span>
        <span class="flex items-center gap-1.5 shrink-0 text-xs font-semibold text-amber-300">
          <Icon name="gear" size={16} />
          Settings
        </span>
      </button>
    {:else}
      <div class="flex items-end gap-2">
        <textarea
          bind:this={textarea}
          bind:value={draft}
          rows={1}
          placeholder="Ask your coach…"
          autocomplete="off"
          enterkeyhint="send"
          class="min-h-12 max-h-28 flex-1 resize-none rounded-2xl border border-white/10 bg-surface-2 px-3 py-3 text-sm leading-5 text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
          oninput={resize}
          onkeydown={handleKeydown}
        ></textarea>
        <button
          type="button"
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-slate-950 transition-transform active:scale-95 disabled:opacity-40"
          aria-label="Send message"
          disabled={!canSend}
          onclick={submit}
        >
          <Icon name="send" size={20} />
        </button>
      </div>
    {/if}
  </div>
</div>
