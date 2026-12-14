<script lang="ts">
  import Icon from './lib/components/Icon.svelte';
  import { appState, goTo, type Screen } from './lib/state/app.svelte';
  import { sessionState } from './lib/state/session.svelte';
  import { tabSwipe } from './lib/actions/tabSwipe';
  import Today from './screens/Today.svelte';
  import Body from './screens/Body.svelte';
  import Stats from './screens/Stats.svelte';
  import Chats from './screens/Chats.svelte';
  import Settings from './screens/Settings.svelte';
  import QuickCheckin from './lib/components/QuickCheckin.svelte';
  import SessionTimer from './lib/components/SessionTimer.svelte';

  interface Tab {
    id: Screen;
    label: string;
  }

  const tabs: Tab[] = [
    { id: 'today', label: 'Today' },
    { id: 'body', label: 'Body' },
    { id: 'stats', label: 'Stats' },
    { id: 'chats', label: 'Chats' }
  ];

  const TAB_ORDER: Screen[] = tabs.map((tab) => tab.id);

  /** Direction of the last horizontal tab change (drives the slide-in). */
  let direction = $state<'none' | 'forward' | 'back'>('none');

  function moveTab(delta: 1 | -1): void {
    const index = TAB_ORDER.indexOf(appState.screen);
    if (index < 0) return;
    const next = TAB_ORDER[index + delta];
    if (!next) return;
    direction = delta > 0 ? 'forward' : 'back';
    goTo(next);
  }

  function selectTab(screen: Screen): void {
    direction = 'none';
    goTo(screen);
  }

  /** No swiping while a sheet or a session is open, or on Settings. */
  function swipeBlocked(): boolean {
    return sessionState.open || !TAB_ORDER.includes(appState.screen);
  }
</script>

<div
  class="min-h-dvh overflow-x-clip bg-surface-0"
  use:tabSwipe={{ onSwipe: moveTab, blocked: swipeBlocked }}
>
  <main
    class="mx-auto w-full max-w-md px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-0"
  >
    {#key appState.screen}
      <div
        class="tab-pane {direction === 'back'
          ? 'tab-pane-back'
          : direction === 'forward'
            ? 'tab-pane-forward'
            : ''}"
      >
        {#if appState.screen === 'today'}
          <Today />
        {:else if appState.screen === 'body'}
          <Body />
        {:else if appState.screen === 'stats'}
          <Stats />
        {:else if appState.screen === 'chats'}
          <Chats />
        {:else}
          <Settings />
        {/if}
      </div>
    {/key}
  </main>

  <nav
    class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface-1/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    aria-label="Primary"
  >
    <div class="mx-auto flex w-full max-w-md items-stretch px-2">
      {#each tabs as tab (tab.id)}
        <button
          type="button"
          class="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors {appState.screen ===
          tab.id
            ? 'text-accent'
            : 'text-slate-400 active:text-slate-200'}"
          aria-current={appState.screen === tab.id ? 'page' : undefined}
          onclick={() => selectTab(tab.id)}
        >
          <Icon name={tab.id} size={22} />
          <span>{tab.label}</span>
        </button>
      {/each}
    </div>
  </nav>
</div>

<QuickCheckin />
<SessionTimer />
