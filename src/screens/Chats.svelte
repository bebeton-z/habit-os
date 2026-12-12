<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import ChatMessage from '../lib/components/ChatMessage.svelte';
  import ChatComposer from '../lib/components/ChatComposer.svelte';
  import { QUICK_CHIPS } from '../lib/ai/chips';
  import { goTo } from '../lib/state/app.svelte';
  import { aiState } from '../lib/state/ai.svelte';
  import {
    activeThread,
    chatsState,
    closeThread,
    createThread,
    loadChats,
    openThread,
    removeThread,
    renameThread,
    resumeQueuedMessages,
    retryMessage,
    sendMessage,
    THREAD_TYPE_DESCRIPTIONS,
    THREAD_TYPE_LABELS
  } from '../lib/state/chats.svelte';
  import type { Thread, ThreadType } from '../lib/db/types';

  type DialogKind = 'new' | 'rename' | 'delete';

  const THREAD_TYPES: ThreadType[] = ['habits', 'body', 'weekly_brief'];

  const TYPE_DOT: Record<ThreadType, string> = {
    habits: 'bg-emerald-400',
    body: 'bg-amber-400',
    weekly_brief: 'bg-cyan-400'
  };

  const TYPE_LABEL_TONE: Record<ThreadType, string> = {
    habits: 'text-emerald-300',
    body: 'text-amber-300',
    weekly_brief: 'text-cyan-300'
  };

  let dialog = $state<DialogKind | null>(null);
  let titleDraft = $state('');

  const thread = $derived(activeThread());
  const hasKey = $derived(aiState.apiKey.trim().length > 0);
  const chips = $derived(thread ? QUICK_CHIPS[thread.type] : []);

  let endOfMessages = $state<HTMLDivElement | null>(null);

  // Space kept clear at the bottom by the fixed composer + bottom navigation.
  const COMPOSER_RESERVE = 190;

  // Scrolls only as far as needed, so a short thread never hides its header.
  $effect(() => {
    const marker = endOfMessages;
    if (!marker) return;
    if (chatsState.messages.length === 0 && !chatsState.sending) return;

    const rect = marker.getBoundingClientRect();
    const visibleBottom = window.innerHeight - COMPOSER_RESERVE;
    if (rect.bottom > visibleBottom) {
      window.scrollBy({ top: rect.bottom - visibleBottom, behavior: 'auto' });
    }
  });

  onMount(() => {
    void loadChats();
    const handleOnline = (): void => {
      void resumeQueuedMessages();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  });

  function previewFor(entry: Thread): string {
    return chatsState.previews[entry.threadId] ?? '';
  }

  function formatWhen(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function openNewDialog(): void {
    dialog = 'new';
  }

  function openRenameDialog(): void {
    if (!thread) return;
    titleDraft = thread.title;
    dialog = 'rename';
  }

  function closeDialog(): void {
    dialog = null;
  }

  async function chooseType(type: ThreadType): Promise<void> {
    dialog = null;
    await createThread(type);
  }

  async function submitRename(): Promise<void> {
    if (!thread) return;
    await renameThread(thread.threadId, titleDraft);
    dialog = null;
  }

  async function confirmDelete(): Promise<void> {
    if (!thread) return;
    await removeThread(thread.threadId);
    dialog = null;
  }

  function handleSend(text: string, audit: boolean, titleHint?: string): void {
    void sendMessage(text, audit, titleHint);
  }
</script>

<section class="pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
  {#if thread}
    <header class="flex items-center gap-1">
      <button
        type="button"
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
        aria-label="Back to chats"
        onclick={closeThread}
      >
        <Icon name="chevronLeft" size={20} />
      </button>
      <div class="min-w-0 flex-1">
        <p
          class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] {TYPE_LABEL_TONE[
            thread.type
          ]}"
        >
          <span class="h-2 w-2 rounded-full {TYPE_DOT[thread.type]}"></span>
          {THREAD_TYPE_LABELS[thread.type]} · AI coach
        </p>
        <h1 class="mt-0.5 truncate text-lg font-semibold tracking-tight text-slate-50">
          {thread.title}
        </h1>
      </div>
      <button
        type="button"
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-transform active:scale-90"
        aria-label="Rename chat"
        onclick={openRenameDialog}
      >
        <Icon name="pencil" size={18} />
      </button>
      <button
        type="button"
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-transform active:scale-90"
        aria-label="Delete chat"
        onclick={() => (dialog = 'delete')}
      >
        <Icon name="trash" size={18} />
      </button>
    </header>

    {#if chatsState.loadingMessages}
      <div class="mt-4 space-y-3">
        <div class="ml-auto h-16 w-3/4 animate-pulse rounded-2xl bg-surface-2"></div>
        <div class="h-24 w-4/5 animate-pulse rounded-2xl bg-surface-2"></div>
      </div>
    {:else if chatsState.messages.length === 0}
      <div class="mt-4 rounded-2xl border border-white/5 bg-surface-1 p-4">
        <h2 class="text-sm font-semibold text-slate-200">Your coach is ready</h2>
        <p class="mt-1.5 text-sm leading-6 text-slate-400">
          Ask anything about {THREAD_TYPE_LABELS[thread.type].toLowerCase()}. Tap a quick chip to
          run an audit, or type a question. Only the data in scope for this chat is shared.
        </p>
      </div>
    {/if}

    <div class="mt-4 space-y-3">
      {#each chatsState.messages as message (message.messageId)}
        <ChatMessage {message} onRetry={(messageId) => void retryMessage(messageId)} />
      {/each}

      {#if chatsState.sending}
        <div class="flex justify-start">
          <div class="flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/5 bg-surface-2 px-3.5 py-3 text-xs text-slate-400">
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-accent"></span>
            Coach is reading your log…
          </div>
        </div>
      {/if}

      {#if chatsState.error}
        <div class="rounded-xl border border-red-400/20 bg-red-500/10 p-3">
          <p class="text-xs leading-5 text-red-200">{chatsState.error}</p>
          <div class="mt-2 flex flex-wrap gap-2">
            {#if chatsState.retryMessageId}
              <button
                type="button"
                class="flex min-h-11 items-center gap-1.5 rounded-lg bg-red-400/15 px-3 text-xs font-semibold text-red-200 transition-transform active:scale-[0.98]"
                onclick={() => void retryMessage(chatsState.retryMessageId ?? '')}
              >
                <Icon name="refresh" size={14} />
                Retry
              </button>
            {/if}
            {#if chatsState.needsKey}
              <button
                type="button"
                class="flex min-h-11 items-center gap-1.5 rounded-lg bg-white/5 px-3 text-xs font-semibold text-slate-200 transition-transform active:scale-[0.98]"
                onclick={() => goTo('settings')}
              >
                <Icon name="gear" size={14} />
                Settings
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <div bind:this={endOfMessages} class="h-px" aria-hidden="true"></div>
    <div class="h-[12rem]" aria-hidden="true"></div>

    <ChatComposer
      chips={chips}
      {hasKey}
      sending={chatsState.sending}
      onSend={handleSend}
      onOpenSettings={() => goTo('settings')}
    />
  {:else}
    <header class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-400">
          AI coach
        </p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-50">Chats</h1>
        <p class="mt-2 text-sm leading-6 text-slate-400">
          Private coaching conversations grounded in your own logs. Everything is stored on this
          device.
        </p>
      </div>
      <button
        type="button"
        class="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-semibold text-slate-950 transition-transform active:scale-95"
        onclick={openNewDialog}
      >
        <Icon name="plus" size={16} />
        New
      </button>
    </header>

    {#if !hasKey}
      <div class="mt-4 rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-4">
        <div class="flex items-start gap-3">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300"
          >
            <Icon name="chats" size={18} />
          </span>
          <div class="min-w-0">
            <h2 class="text-sm font-semibold text-slate-100">Connect your coach</h2>
            <p class="mt-1 text-sm leading-6 text-slate-400">
              Paste your own Gemini API key in Settings to start chatting. The key stays on this
              device.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-cyan-400/15 text-sm font-semibold text-cyan-200 transition-transform active:scale-[0.99]"
          onclick={() => goTo('settings')}
        >
          <Icon name="gear" size={16} />
          Open Settings
        </button>
      </div>
    {/if}

    {#if chatsState.loadingThreads}
      <div class="mt-4 space-y-2">
        <div class="h-[72px] animate-pulse rounded-2xl bg-surface-1"></div>
        <div class="h-[72px] animate-pulse rounded-2xl bg-surface-1"></div>
      </div>
    {:else if chatsState.threads.length === 0}
      <div class="mt-4 rounded-2xl border border-white/5 bg-surface-1 p-5">
        <h2 class="text-sm font-semibold text-slate-200">No chats yet</h2>
        <p class="mt-1.5 text-sm leading-6 text-slate-400">
          Start a Habits chat for consistency, a Body chat for training and recovery, or a Weekly
          Brief for the full picture.
        </p>
        <button
          type="button"
          class="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-2 px-4 text-sm font-medium text-slate-200 transition-transform active:scale-[0.99]"
          onclick={openNewDialog}
        >
          <Icon name="plus" size={16} />
          New chat
        </button>
      </div>
    {:else}
      <ul class="mt-4 space-y-2">
        {#each chatsState.threads as entry (entry.threadId)}
          <li class="flex min-w-0 items-center gap-1 rounded-2xl border border-white/5 bg-surface-1 pr-1">
            <button
              type="button"
              class="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left transition-transform active:scale-[0.99]"
              onclick={() => void openThread(entry.threadId)}
            >
              <span class="h-2.5 w-2.5 shrink-0 rounded-full {TYPE_DOT[entry.type]}"></span>
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline justify-between gap-2">
                  <span class="truncate text-sm font-medium text-slate-100">{entry.title}</span>
                  <span class="shrink-0 text-[10px] text-slate-500">
                    {formatWhen(entry.updatedAt)}
                  </span>
                </span>
                <span class="mt-1 block truncate text-xs text-slate-400">
                  {#if previewFor(entry)}
                    {previewFor(entry)}
                  {:else}
                    {THREAD_TYPE_LABELS[entry.type]} · no messages yet
                  {/if}
                </span>
              </span>
            </button>
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-transform active:scale-90"
              aria-label="Rename {entry.title}"
              onclick={() => {
                void openThread(entry.threadId).then(() => openRenameDialog());
              }}
            >
              <Icon name="pencil" size={16} />
            </button>
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-transform active:scale-90"
              aria-label="Delete {entry.title}"
              onclick={() => {
                void openThread(entry.threadId).then(() => (dialog = 'delete'));
              }}
            >
              <Icon name="trash" size={16} />
            </button>
          </li>
        {/each}
      </ul>
    {/if}

    {#if chatsState.error}
      <p class="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-300" role="alert">
        {chatsState.error}
      </p>
    {/if}
  {/if}
</section>

{#if dialog === 'new'}
  <div
    class="fixed inset-0 z-40 flex items-end justify-center px-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))]"
  >
    <button
      type="button"
      class="absolute inset-0 bg-black/70"
      aria-label="Close"
      onclick={closeDialog}
    ></button>
    <div
      class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-surface-1 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="New chat"
    >
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-slate-100">New chat</h2>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 active:scale-90"
          aria-label="Close"
          onclick={closeDialog}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <p class="mt-1 text-xs leading-5 text-slate-400">Choose what your coach can see.</p>
      <div class="mt-3 space-y-2">
        {#each THREAD_TYPES as type (type)}
          <button
            type="button"
            class="flex min-h-16 w-full items-center gap-3 rounded-xl border border-white/5 bg-surface-2 px-3 py-2 text-left transition-transform active:scale-[0.99]"
            onclick={() => void chooseType(type)}
          >
            <span class="h-2.5 w-2.5 shrink-0 rounded-full {TYPE_DOT[type]}"></span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-slate-100">
                {THREAD_TYPE_LABELS[type]}
              </span>
              <span class="mt-0.5 block text-xs leading-5 text-slate-400">
                {THREAD_TYPE_DESCRIPTIONS[type]}
              </span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
        {/each}
      </div>
    </div>
  </div>
{:else if dialog === 'rename'}
  <div
    class="fixed inset-0 z-40 flex items-end justify-center px-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))]"
  >
    <button
      type="button"
      class="absolute inset-0 bg-black/70"
      aria-label="Close"
      onclick={closeDialog}
    ></button>
    <div
      class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-surface-1 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Rename chat"
    >
      <h2 class="text-sm font-semibold text-slate-100">Rename chat</h2>
      <input
        type="text"
        class="mt-3 min-h-12 w-full rounded-xl border border-white/10 bg-surface-2 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-accent/60"
        placeholder="Chat title"
        maxlength={60}
        bind:value={titleDraft}
      />
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          class="min-h-11 flex-1 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-300 transition-transform active:scale-[0.99]"
          onclick={closeDialog}
        >
          Cancel
        </button>
        <button
          type="button"
          class="min-h-11 flex-[1.4] rounded-xl bg-accent text-sm font-semibold text-slate-950 transition-transform active:scale-[0.99] disabled:opacity-40"
          disabled={titleDraft.trim().length === 0}
          onclick={() => void submitRename()}
        >
          Save
        </button>
      </div>
    </div>
  </div>
{:else if dialog === 'delete'}
  <div
    class="fixed inset-0 z-40 flex items-end justify-center px-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))]"
  >
    <button
      type="button"
      class="absolute inset-0 bg-black/70"
      aria-label="Close"
      onclick={closeDialog}
    ></button>
    <div
      class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-surface-1 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Delete chat"
    >
      <h2 class="text-sm font-semibold text-slate-100">Delete this chat?</h2>
      <p class="mt-1.5 text-sm leading-6 text-slate-400">
        Every message in this conversation is removed from this device. Your habits, workouts, and
        daily logs are not affected.
      </p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          class="min-h-11 flex-1 rounded-xl border border-white/10 bg-surface-2 text-sm font-medium text-slate-300 transition-transform active:scale-[0.99]"
          onclick={closeDialog}
        >
          Keep chat
        </button>
        <button
          type="button"
          class="min-h-11 flex-1 rounded-xl bg-red-500/20 text-sm font-semibold text-red-200 transition-transform active:scale-[0.99]"
          onclick={() => void confirmDelete()}
        >
          Delete
        </button>
      </div>
    </div>
  </div>
{/if}
