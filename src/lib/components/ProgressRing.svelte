<script lang="ts">
  let {
    percent,
    size = 88,
    stroke = 8
  }: {
    percent: number;
    size?: number;
    stroke?: number;
  } = $props();

  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const clamped = $derived(Math.max(0, Math.min(100, percent)));
  const offset = $derived(circumference * (1 - clamped / 100));
  const rounded = $derived(Math.round(clamped));
</script>

<div
  class="relative flex shrink-0 items-center justify-center"
  style={`width:${size}px;height:${size}px`}
  role="img"
  aria-label={`${rounded}% of today's habits complete`}
>
  <svg viewBox="0 0 100 100" width={size} height={size} class="block">
    <circle
      cx="50"
      cy="50"
      r={radius}
      fill="none"
      stroke="rgba(255,255,255,0.08)"
      stroke-width={stroke}
    />
    <circle
      cx="50"
      cy="50"
      r={radius}
      fill="none"
      stroke="#10b981"
      stroke-width={stroke}
      stroke-linecap="round"
      stroke-dasharray={circumference}
      stroke-dashoffset={offset}
      transform="rotate(-90 50 50)"
      style="transition: stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1);"
    />
  </svg>

  <div class="absolute inset-0 flex flex-col items-center justify-center">
    <span class="text-lg font-semibold leading-none tabular-nums text-slate-100">
      {rounded}<span class="text-xs text-emerald-400">%</span>
    </span>
    <span class="mt-0.5 text-[9px] uppercase tracking-widest text-slate-500">done</span>
  </div>
</div>
