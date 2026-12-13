<script lang="ts">
  import type { DailyLog } from '../db/types';
  import { addDaysToKey, todayKey } from '../date';

  let {
    logs,
    days = 7
  }: {
    logs: DailyLog[];
    days?: number;
  } = $props();

  const today = $derived(todayKey());
  const start = $derived(addDaysToKey(today, -(days - 1)));

  const byDate = $derived(new Map(logs.map((log) => [log.date, log])));

  interface DataPoint {
    date: string;
    /** Whole days since `start`, so sparse points keep their real spacing. */
    offset: number;
    value: number;
  }

  const rawPoints = $derived.by(() => {
    const points: DataPoint[] = [];
    for (let offset = 0; offset < days; offset += 1) {
      const date = addDaysToKey(start, offset);
      const log = byDate.get(date);
      if (log && typeof log.body.weight === 'number') {
        points.push({ date, offset, value: log.body.weight });
      }
    }
    return points;
  });

  /** Trailing 7-calendar-day mean, computed over the available entries. */
  const movingAvg = $derived.by(() => {
    const result: DataPoint[] = [];
    for (const point of rawPoints) {
      const windowStart = addDaysToKey(point.date, -6);
      let sum = 0;
      let count = 0;
      for (const entry of rawPoints) {
        if (entry.date < windowStart || entry.date > point.date) continue;
        sum += entry.value;
        count += 1;
      }
      if (count > 0) result.push({ ...point, value: sum / count });
    }
    return result;
  });

  const allValues = $derived([
    ...rawPoints.map((p) => p.value),
    ...movingAvg.map((p) => p.value)
  ]);
  const minVal = $derived(allValues.length > 0 ? Math.min(...allValues) : 0);
  const maxVal = $derived(allValues.length > 0 ? Math.max(...allValues) : 0);
  const range = $derived(maxVal - minVal || 1);
  const padding = $derived(range * 0.15);
  const scaleMin = $derived(minVal - padding);
  const scaleMax = $derived(maxVal + padding);

  const width = 320;
  const height = 120;
  const xStep = $derived(width / Math.max(1, days - 1));

  function x(pos: number): number {
    return pos * xStep;
  }

  function y(val: number): number {
    return height - ((val - scaleMin) / (scaleMax - scaleMin)) * height;
  }

  const rawPath = $derived.by(() => {
    if (rawPoints.length < 2) return '';
    return rawPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(p.offset)} ${y(p.value)}`)
      .join(' ');
  });

  const avgPath = $derived.by(() => {
    if (movingAvg.length < 2) return '';
    return movingAvg
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(p.offset)} ${y(p.value)}`)
      .join(' ');
  });

  const latestWeight = $derived.by(() => {
    const last = rawPoints[rawPoints.length - 1];
    return last ? last.value : null;
  });
  const latestAvg = $derived.by(() => {
    const last = movingAvg[movingAvg.length - 1];
    return last ? last.value : null;
  });
  const lastPoint = $derived.by(() => {
    const last = rawPoints[rawPoints.length - 1];
    return last ?? null;
  });
</script>

{#if rawPoints.length === 0}
  <section class="rounded-2xl border border-white/5 bg-surface-1 p-5 text-center">
    <p class="text-sm text-slate-400">No weight data yet. Log your weight in the Night check-in.</p>
  </section>
{:else}
  <section class="rounded-2xl border border-white/5 bg-surface-1 p-5">
    <div class="flex items-baseline justify-between gap-2">
      <h2 class="text-sm font-semibold text-slate-200">Weight trend (7-day avg)</h2>
      <div class="flex items-center gap-3 text-[11px]">
        <span class="flex items-center gap-1 text-amber-300">
          <span class="h-1.5 w-1.5 rounded-full bg-amber-400"></span>
          Current: {latestWeight?.toFixed(1) ?? '—'} kg
        </span>
        <span class="flex items-center gap-1 text-sky-300">
          <span class="h-1.5 w-1.5 rounded-full bg-sky-400"></span>
          7-day avg: {latestAvg?.toFixed(1) ?? '—'} kg
        </span>
      </div>
    </div>

    {#if rawPoints.length < 2}
      <div class="mt-3 flex h-[120px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/10 bg-surface-2/30 px-4 text-center">
        <p class="text-xs leading-5 text-slate-500">
          Log your weight on at least two days to draw the trend line.
        </p>
        <p class="text-sm font-semibold text-amber-300">
          {latestWeight?.toFixed(1) ?? '—'} kg today
        </p>
      </div>
    {:else}
    <div class="mt-3 relative" style="width: 100%; height: 120px;">
      <svg viewBox="0 0 320 120" preserveAspectRatio="none" class="w-full h-full">
        <defs>
          <linearGradient id="avg-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
          </linearGradient>
        </defs>

        <path
          d={avgPath}
          fill="none"
          stroke="url(#avg-gradient)"
          stroke-width="24"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d={avgPath}
          fill="none"
          stroke="#38bdf8"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-dasharray="4 4"
        />

        <g stroke-linecap="round" stroke-linejoin="round">
          {#each rawPoints as p (p.date)}
            <circle
              cx={x(p.offset)}
              cy={y(p.value)}
              r="4"
              fill="#fbbf24"
              stroke="var(--color-surface-1)"
              stroke-width="2"
            />
          {/each}
        </g>

        {#if lastPoint}
          <text
            x={x(lastPoint.offset)}
            y={y(lastPoint.value) - 12}
            font-size="10"
            fill="#fbbf24"
            text-anchor="end"
            font-weight="600"
          >
            {lastPoint.value.toFixed(1)} kg
          </text>
        {/if}
      </svg>

      <div class="absolute bottom-0 left-0 right-0 flex justify-between text-[10px] text-slate-500 px-1">
        {#each Array.from({ length: days }) as _, i (i)}
          <span class="w-[calc(100%/6)] text-center">
            {i === 0 ? `${days - 1}d ago` : i === days - 1 ? 'Today' : ''}
          </span>
        {/each}
      </div>
    </div>
    {/if}
  </section>
{/if}