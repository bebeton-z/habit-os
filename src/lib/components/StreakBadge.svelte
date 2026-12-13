<script lang="ts">
  /**
   * Hand-drawn streak flame. Crisp at 12–16 px: one solid silhouette plus a
   * light core, inside a compact pill that never clips large numbers.
   */
  let {
    streak,
    size = 'md',
    label
  }: {
    streak: number;
    size?: 'sm' | 'md';
    label?: string;
  } = $props();

  const active = $derived(streak > 0);
  const pill = $derived(
    size === 'sm' ? 'h-7 gap-1 pl-1.5 pr-2.5' : 'h-8 gap-1.5 pl-2 pr-3'
  );
  const iconSize = $derived(size === 'sm' ? 13 : 15);
  const textSize = $derived(size === 'sm' ? 'text-[11px]' : 'text-xs');
</script>

<span
  class="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border {active
    ? 'border-emerald-400/30 bg-emerald-400/10'
    : 'border-line bg-surface-2'} {pill}"
  role="img"
  aria-label={label ?? `${streak} day streak`}
>
  <svg
    width={iconSize}
    height={iconSize}
    viewBox="0 0 24 24"
    aria-hidden="true"
    class={active ? 'text-emerald-400' : 'text-slate-500'}
  >
    <path
      d="M12 2.4C12.6 5 14.4 6.8 15.8 8.5C17.6 10.5 18.3 12.2 18.3 14.3A6.3 6.3 0 0 1 5.7 14.3C5.7 12.4 6.5 10.8 7.8 9.2C8.2 10.4 9 11.1 9.9 11.1C11.1 11.1 11.7 10.1 11.4 8.3C11.1 6.6 11.1 4.7 12 2.4Z"
      fill="currentColor"
    />
    <path
      d="M12 13.1C13.3 14.2 14 15.2 14 16.2A2 2 0 0 1 10 16.2C10 15.2 10.7 14.2 12 13.1Z"
      fill="#ffffff"
      fill-opacity="0.55"
    />
  </svg>
  <span
    class="{textSize} font-semibold leading-none tabular-nums {active
      ? 'text-emerald-200'
      : 'text-slate-400'}">{streak}</span
  >
</span>
