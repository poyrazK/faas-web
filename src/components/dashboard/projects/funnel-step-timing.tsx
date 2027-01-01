import type { FunnelResult } from '@/lib/api/product-analytics';

const count = new Intl.NumberFormat();
const durationUnits = (
  [
    [86_400_000, 'day'],
    [3_600_000, 'hour'],
    [60_000, 'minute'],
    [1000, 'second'],
    [1, 'millisecond'],
  ] as const
).map(([size, unit]) => ({
  size,
  format: new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }),
}));

export function formatFunnelElapsed(ms: number) {
  if (ms > 0 && ms < 1) return '<1 ms';
  const unit =
    durationUnits.find(({ size }) => ms >= size) ?? durationUnits[durationUnits.length - 1];
  return unit.format.format(ms / unit.size);
}

export function FunnelStepTiming({
  timing,
  unit,
  slowest,
}: {
  timing?: FunnelResult['steps'][number]['timing'];
  unit: FunnelResult['unit'];
  slowest?: { label: string; open: () => void };
}) {
  if (!timing) return null;
  const participant = unit === 'subject' ? 'user' : 'account';

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
      <span>From previous step</span>
      <span>
        Median{' '}
        <strong className="font-medium text-foreground">
          {formatFunnelElapsed(timing.p50_ms)}
        </strong>
      </span>
      <span>
        90th percentile{' '}
        <strong className="font-medium text-foreground">
          {formatFunnelElapsed(timing.p90_ms)}
        </strong>
      </span>
      <span>
        {count.format(timing.samples)} {participant}
        {timing.samples === 1 ? '' : 's'}
      </span>
      {slowest && (
        <button
          type="button"
          aria-label={slowest.label}
          className="rounded-sm text-left font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
          onClick={slowest.open}
        >
          View slowest accounts
        </button>
      )}
    </div>
  );
}
