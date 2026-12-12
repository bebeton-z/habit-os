<script lang="ts">
  import Icon from './Icon.svelte';
  import { renderMarkdown } from '../ai/markdown';
  import type { Message } from '../db/types';

  let {
    message,
    onRetry
  }: {
    message: Message;
    onRetry: (messageId: string) => void;
  } = $props();

  const isUser = $derived(message.role === 'user');
  const time = $derived(
    new Date(message.timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit'
    })
  );
  const statusLabel = $derived(
    message.status === 'queued'
      ? 'Queued'
      : message.status === 'retrying'
        ? 'Sending…'
        : message.status === 'failed'
          ? 'Not sent'
          : ''
  );
</script>

<div class="flex {isUser ? 'justify-end' : 'justify-start'}">
  <div
    class="max-w-[87%] rounded-2xl px-3.5 py-2.5 {isUser
      ? 'rounded-br-md bg-accent/15 text-slate-100'
      : 'rounded-bl-md border border-white/5 bg-surface-2'}"
  >
    {#if isUser}
      <p class="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
    {:else}
      <div class="chat-md break-words text-sm leading-6 text-slate-200">
        {@html renderMarkdown(message.content)}
      </div>
    {/if}

    <div class="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-500">
      <span>{time}</span>
      {#if statusLabel}
        <span
          class="rounded-full px-1.5 py-0.5 {message.status === 'failed'
            ? 'bg-red-500/15 text-red-300'
            : 'bg-white/5 text-slate-400'}"
        >
          {statusLabel}
        </span>
      {/if}
    </div>

    {#if isUser && message.status === 'failed'}
      <button
        type="button"
        class="mt-1 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 text-xs font-medium text-slate-300 transition-transform active:scale-[0.99]"
        onclick={() => onRetry(message.messageId)}
      >
        <Icon name="refresh" size={14} />
        Retry
      </button>
    {/if}
  </div>
</div>
