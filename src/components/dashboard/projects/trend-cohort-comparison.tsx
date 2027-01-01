import { useState } from 'react';
import { TimeChart, type ChartSeries } from '@/components/dashboard/kit/chart';
import type {
  EventFilters,
  CohortComparisonMetric,
  Scope,
  TrendComparison,
} from '@/lib/api/product-analytics';
import { trendChartData } from './product-trend-chart';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';
import { TrendAccountDrawer, type TrendAccountSelection } from './trend-accounts';
import { trendReleaseMarkers, type TrendReleaseOverlay } from './trend-release-markers';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

export function TrendCohortComparisonChart({
  comparison,
  metric,
  scope,
  where,
  releaseOverlay,
  requestedFrom,
}: {
  comparison: TrendComparison;
  metric: CohortComparisonMetric;
  scope?: Scope;
  where?: EventFilters;
  releaseOverlay?: TrendReleaseOverlay;
  requestedFrom?: string;
}) {
  const [accountSelection, setAccountSelection] = useState<TrendAccountSelection>();
  const { primary, comparison: other } = comparison;
  const plot = trendChartData(primary, 'units', '', []);
  const { from, until, weekly, width, buckets, points } = plot;
  const primaryLabel = primary.cohort ? liveCohortName(primary.cohort.key) : 'Primary cohort';
  const otherLabel = other.cohort ? liveCohortName(other.cohort.key) : 'Comparison cohort';
  const lines = [
    {
      key: 'primary',
      label: primaryLabel === otherLabel ? (primary.cohort?.key ?? primaryLabel) : primaryLabel,
      cohort: primary.cohort,
      points,
      color: 'blue',
    },
    {
      key: 'comparison',
      label: primaryLabel === otherLabel ? (other.cohort?.key ?? otherLabel) : otherLabel,
      cohort: other.cohort,
      points: new Map(other.points.map((point) => [Date.parse(point.start), point])),
      color: 'purple',
    },
  ] as const;
  const chart: ChartSeries = Object.fromEntries(
    lines.map(({ key, label, color }) => [key, { label, color }])
  );
  const format =
    metric === 'cohort_percent'
      ? (value: number) => percent.format(value)
      : (value: number) => count.format(value);
  const valueAt = ({ cohort, points }: (typeof lines)[number], start: number) => {
    const units = points.get(start)?.units ?? 0;
    return metric === 'units' ? units : cohort?.members ? units / cohort.members : null;
  };
  const data = buckets.map((bucket) => ({
    ...bucket,
    primary: valueAt(lines[0], bucket.start),
    comparison: valueAt(lines[1], bucket.start),
  }));
  const canInspect = Boolean(scope && lines.every(({ cohort }) => cohort));

  function inspect(start: number, group: string) {
    if (!canInspect) return;
    setAccountSelection({
      title: `Accounts · ${weekly ? 'Week of ' : ''}${date.format(start)}`,
      request: {
        ...(where ? { where } : {}),
        event: primary.event,
        from: start <= from ? primary.from : new Date(start).toISOString(),
        until: start + width > until ? primary.until : new Date(start + width).toISOString(),
      },
      groups: lines.map(({ key, label, cohort, points }) => {
        const point = points.get(start);
        return {
          key,
          label,
          units: point?.units ?? 0,
          events: point?.events ?? 0,
          cohort: cohort
            ? { cohort: cohort.key, cohort_refreshed_at: cohort.refreshed_at }
            : undefined,
        };
      }),
      initialGroup: group,
    });
  }

  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-medium">
          {metric === 'cohort_percent' ? 'Percentage of each cohort' : 'Unique accounts'}
          {' · '}
          {weekly ? 'Weekly' : 'Daily'}
        </p>
        {scope && (
          <p className="text-xs text-muted-foreground">
            <time dateTime={primary.from}>{date.format(from)}</time> –{' '}
            <time dateTime={primary.until}>{date.format(until)}</time> UTC
          </p>
        )}
        {requestedFrom && from > Date.parse(requestedFrom) + 1000 && (
          <p role="status" className="text-xs text-muted-foreground">
            Lookback shortened to match available event history.
          </p>
        )}
        {lines.map(({ key, cohort }) => cohort && <TrendCohortCaption key={key} cohort={cohort} />)}
      </div>
      <TimeChart
        data={data}
        x="label"
        series={chart}
        markers={trendReleaseMarkers(releaseOverlay, plot)}
        kind="line"
        format={format}
        className={scope ? 'h-64' : 'h-48'}
        pickNearest
        pickLabel={weekly ? 'a week' : 'a day'}
        onPick={
          canInspect
            ? (index) => {
                const bucket = buckets[index];
                if (bucket) inspect(bucket.start, 'primary');
              }
            : undefined
        }
      />
      {canInspect && (
        <details className="rounded-lg border border-border text-sm">
          <summary className="cursor-pointer px-3 py-2 font-medium">View comparison data</summary>
          <div className="max-h-72 overflow-auto border-t border-border">
            <table className="w-full text-left tabular-nums">
              <caption className="sr-only">
                {weekly ? 'Weekly' : 'Daily'} cohort comparison data
              </caption>
              <thead className="sticky top-0 bg-card text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {weekly ? 'Week starting' : 'Day'}
                  </th>
                  {lines.map(({ key, label }) => (
                    <th
                      key={key}
                      scope="col"
                      className="break-all px-3 py-2 text-right font-medium"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((bucket) => (
                  <tr key={bucket.start} className="border-t border-border">
                    <th scope="row" className="px-3 py-2 font-medium">
                      {bucket.label}
                    </th>
                    {lines.map(({ key, label }) => (
                      <td key={key} className="px-3 py-2 text-right">
                        {bucket[key] == null ? (
                          '—'
                        ) : (
                          <button
                            type="button"
                            aria-label={`View ${label} accounts for ${bucket.label}, ${format(bucket[key])}`}
                            className="rounded px-1 underline-offset-2 hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                            onClick={() => inspect(bucket.start, key)}
                          >
                            {format(bucket[key])}
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {scope && accountSelection && (
        <TrendAccountDrawer
          scope={scope}
          selection={accountSelection}
          onClose={() => setAccountSelection(undefined)}
        />
      )}
    </>
  );
}
