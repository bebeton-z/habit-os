<script lang="ts">
  type IconName =
    | 'today'
    | 'body'
    | 'chats'
    | 'settings'
    | 'plus'
    | 'minus'
    | 'check'
    | 'shield'
    | 'pencil'
    | 'archive'
    | 'restore'
    | 'up'
    | 'down'
    | 'close'
    | 'clock'
    | 'refresh'
    | 'filter';

  let {
    name,
    size = 24
  }: {
    name: IconName;
    size?: number;
  } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if name === 'today'}
    <circle cx="12" cy="12" r="4" />
    <path
      d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
    />
  {:else if name === 'body'}
    <path d="M3 12h4l2-5 4 10 2-5h6" />
  {:else if name === 'chats'}
    <path d="M21 12a8 8 0 0 1-8 8H4l2.4-3.2A8 8 0 1 1 21 12Z" />
    <path d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
  {:else if name === 'settings'}
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  {:else if name === 'plus'}
    <path d="M12 5v14M5 12h14" />
  {:else if name === 'minus'}
    <path d="M5 12h14" />
  {:else if name === 'check'}
    <path d="M5 13l4 4L19 7" />
  {:else if name === 'shield'}
    <path d="M12 3l7 3v5.2c0 4.4-2.9 7.6-7 8.8-4.1-1.2-7-4.4-7-8.8V6l7-3Z" />
  {:else if name === 'pencil'}
    <path d="M4 20l4-.8L19.2 8a2 2 0 0 0-2.8-2.8L5.2 16.4 4 20Z" />
    <path d="M13.5 7.5l3 3" />
  {:else if name === 'archive'}
    <path d="M4 6h16M6 6v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6M9 6V4h6v2M10 11h4" />
  {:else if name === 'restore'}
    <path d="M4 9h9a5 5 0 0 1 0 10H8" />
    <path d="M4 9l4-4M4 9l4 4" />
  {:else if name === 'up'}
    <path d="M12 19V5M5 12l7-7 7 7" />
  {:else if name === 'down'}
    <path d="M12 5v14M5 12l7 7 7-7" />
  {:else if name === 'close'}
    <path d="M6 6l12 12M18 6L6 18" />
  {:else if name === 'clock'}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  {:else if name === 'filter'}
    <path d="M4 5h16l-6 7v5l-4 2v-7L4 5Z" />
  {:else}
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <path d="M20 4v5h-5" />
  {/if}
</svg>
