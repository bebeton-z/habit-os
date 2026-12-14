<script lang="ts">
  type IconName =
    | 'today'
    | 'body'
    | 'stats'
    | 'chats'
    | 'settings'
    | 'gear'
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
    | 'filter'
    | 'calendar'
    | 'search'
    | 'flame'
    | 'trash'
    | 'chevronDown'
    | 'chevronUp'
    | 'chevronLeft'
    | 'chevronRight'
    | 'note'
    | 'weight'
    | 'dumbbell'
    | 'stretch'
    | 'play'
    | 'pause'
    | 'skip'
    | 'eye'
    | 'eyeOff'
    | 'timer'
    | 'send';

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
  {:else if name === 'stats'}
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  {:else if name === 'gear'}
    <circle cx="12" cy="12" r="3" />
    <path
      d="M12 2.8l1.1 2.2 2.4-.6.5 2.4 2.2 1.1-1.2 2.1 1.2 2.1-2.2 1.1-.5 2.4-2.4-.6L12 21.2l-1.1-2.2-2.4.6-.5-2.4-2.2-1.1 1.2-2.1-1.2-2.1 2.2-1.1.5-2.4 2.4.6L12 2.8Z"
    />
  {:else if name === 'play'}
    <path d="M8 5l11 7-11 7V5Z" />
  {:else if name === 'skip'}
    <path d="M5 5l9 7-9 7V5Z" />
    <path d="M18 5v14" />
  {:else if name === 'pause'}
    <path d="M9 5v14M15 5v14" />
  {:else if name === 'eye'}
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
    <circle cx="12" cy="12" r="2.6" />
  {:else if name === 'eyeOff'}
    <path d="M3 3l18 18" />
    <path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.4 3.9M6.3 8.4A16.6 16.6 0 0 0 2 12s3.5 6 10 6a9.7 9.7 0 0 0 3.6-.7" />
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
  {:else if name === 'calendar'}
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 10h18" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  {:else if name === 'flame'}
    <path d="M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3.5 2-5 .5 1.5 1.5 2 2.5 2 1.5 0 2-1.5 1.5-7Z" />
  {:else if name === 'trash'}
    <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  {:else if name === 'chevronDown'}
    <path d="M6 9l6 6 6-6" />
  {:else if name === 'chevronUp'}
    <path d="M6 15l6-6 6 6" />
  {:else if name === 'chevronLeft'}
    <path d="M15 6l-6 6 6 6" />
  {:else if name === 'chevronRight'}
    <path d="M9 6l6 6-6 6" />
  {:else if name === 'note'}
    <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4" />
  {:else if name === 'weight'}
    <path d="M4 5h16v14H4zM7 15h10M9 9h.01M15 9h.01M12 9h.01" />
  {:else if name === 'dumbbell'}
    <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />
  {:else if name === 'stretch'}
    <circle cx="12" cy="4" r="2" />
    <path d="M12 6v6M12 9l-4 3M12 9l4 3M12 12l-2 7M12 12l2 7" />
  {:else if name === 'timer'}
    <circle cx="12" cy="13" r="8" />
    <path d="M12 13V9M9 2h6" />
  {:else if name === 'send'}
    <path d="M4 12l16-8-5.5 16-3.2-6.3L4 12Z" />
    <path d="M11.3 13.7L20 4" />
  {:else}
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <path d="M20 4v5h-5" />
  {/if}
</svg>
