<script lang="ts">
  let {
    label,
    value,
    min = 1,
    max = 10,
    color = '#10b981',
    onValue
  }: {
    label: string;
    value: number | undefined;
    min?: number;
    max?: number;
    color?: string;
    onValue: (value: number) => void;
  } = $props();

  const display = $derived(value === undefined ? '—' : String(value));
  const fallback = $derived(Math.round((min + max) / 2));
  const current = $derived(Math.min(max, Math.max(min, value ?? fallback)));
  const fillPct = $derived(((current - min) / Math.max(1, max - min)) * 100);

  function handle(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    onValue(Number(input.value));
  }
</script>

<div class="rounded-xl border border-white/10 bg-surface-2 px-3 py-2">
  <div class="flex items-baseline justify-between">
    <span class="text-xs font-medium text-slate-300">{label}</span>
    <span class="text-base font-semibold tabular-nums" style={`color:${color}`}>{display}</span>
  </div>
  <input
    type="range"
    min={min}
    max={max}
    step="1"
    value={value ?? fallback}
    aria-label={label}
    class="mt-0.5 h-11 w-full cursor-pointer bg-transparent"
    style={`--slider-color:${color};--slider-fill:${fillPct}%`}
    oninput={handle}
  />
  <div class="flex justify-between text-[10px] tabular-nums text-slate-500">
    <span>{min}</span>
    <span>{max}</span>
  </div>
</div>
