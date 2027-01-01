import { useState } from 'react';
import { TimeChart, type ChartSeries } from '@/components/dashboard/kit/chart';
import type {
  EventFilters,
  EventPairMetric,
  Scope,
  TrendComparison,
} from '@/lib/api/product-analytics';
import { trendChartData, trendMetricLabels } from './product-trend-chart';
import { TrendAccountDrawer, type TrendAccountSelection } from './trend-accounts';
import { TrendCohortCaption } from './trend-cohort-caption';
import { trendReleaseMarkers, type TrendReleaseOverlay } from './trend-release-markers';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

export function TrendEventPairChart({
  comparison,
  metric,
  scope,
  where,
  releaseOverlay,
  requestedFrom,
}: {
  comparison: TrendComparison;
  metric: EventPairMetric;
  scope?: Scope;
  where?: EventFilters;
  releaseOverlay?: TrendReleaseOverlay;
  requestedFrom?: string;
}) {
  const [selection, setSelection] = useState<TrendAccountSelection>();
  const { primary, comparison: other } = comparison;
  const ratio = metric === 'event_ratio';
  const measure = metric === 'units' ? 'units' : 'events';
  const plot = trendChartData(primary, measure, '', []);
  const { from, until, weekly, width, buckets, points } = plot;
  const otherPoints = new Map(other.points.map((point) => [Date.parse(point.start), point]));
  const sides = [
    { key: 'primary', event: primary.event, points },
    { key: 'comparison', event: other.event, points: otherPoints },
  ] as const;
  const ratioLabel = `${primary.event} ÷ ${other.event}`;
  const chart: ChartSeries = ratio
    ? { ratio: { label: ratioLabel, color: 'blue' } }
    : {
        primary: { label: primary.event, color: 'blue' },
        comparison: { label: other.event, color: 'purple' },
      };
  const rows = buckets.map((bucket) => {
    const numerator = bucket[measure];
    const denominator = otherPoints.get(bucket.start)?.[measure] ?? 0;
    return {
      ...bucket,
      primary: numerator,
      comparison: denominator,
      ratio: denominator > 0 ? numerator / denominator : null,
    };
  });
  const chartData = ratio
    ? rows.map((row) => ({ ...row, ratio: row.ratio === null ? null : row.ratio * 100 }))
    : rows;
  const markers = trendReleaseMarkers(releaseOverlay, plot);
  const unavailableRatio = ratio && rows.every((row) => row.ratio === null);

  function openAccounts(start: number, group: (typeof sides)[number]['key']) {
    setSelection({
      title: `Accounts · ${weekly ? 'Week of ' : ''}${date.format(start)}`,
      request: {
        ...(where ? { where } : {}),
        event: primary.event,
        from: start <= from ? primary.from : new Date(start).toISOString(),
        until: start + width >= until ? primary.until : new Date(start + width).toISOString(),
        ...(primary.cohort
          ? { cohort: primary.cohort.key, cohort_refreshed_at: primary.cohort.refreshed_at }
          : {}),
      },
      groups: sides.map(({ key, event, points: sidePoints }) => ({
        key,
        label: event,
        event,
        units: sidePoints.get(start)?.units ?? 0,
        events: sidePoints.get(start)?.events ?? 0,
      })),
      initialGroup: group,
    });
  }

  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-medium">
          {ratio ? 'Event ratio' : trendMetricLabels[measure]} · {weekly ? 'Weekly' : 'Daily'}
        </p>
        {ratio && (
          <p className="break-all text-xs text-muted-foreground">
            <code>{ratioLabel}</code>
          </p>
        )}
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
        {primary.cohort && <TrendCohortCaption cohort={primary.cohort} />}
      </div>
      {unavailableRatio && (
        <p className="break-all text-sm text-muted-foreground">
          No <code>{other.event}</code> events in this range. The ratio is unavailable.
        </p>
      )}
      {(!unavailableRatio || !!markers?.length) && (
        <TimeChart
          data={chartData}
          x="label"
          series={chart}
          markers={markers}
          kind="line"
          format={ratio ? (value) => percent.format(value / 100) : undefined}
          className={scope ? 'h-64' : 'h-48'}
          pickNearest
          pickLabel={weekly ? 'a week' : 'a day'}
          onPick={
            scope
              ? (index) => {
                  const row = rows[index];
                  if (row) openAccounts(row.start, 'primary');
                }
              : undefined
          }
        />
      )}
      <details open={Boolean(scope && ratio)} className="rounded-lg border border-border text-sm">
        <summary className="cursor-pointer px-3 py-2 font-medium">
          View event comparison data
        </summary>
        <div className="max-h-72 overflow-auto border-t border-border">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">
              {weekly ? 'Weekly' : 'Daily'} event comparison data
            </caption>
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  {weekly ? 'Week starting' : 'Day'}
                </th>
                {sides.map(({ key, event }) => (
                  <th key={key} scope="col" className="break-all px-3 py-2 text-right font-medium">
                    {event}
                  </th>
                ))}
                {ratio && (
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Ratio
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.start} className="border-t border-border">
                  <th scope="row" className="px-3 py-2 font-medium">
                    {row.label}
                  </th>
                  {sides.map(({ key, event }) => (
                    <td key={key} className="px-3 py-2 text-right">
                      {scope ? (
                        <button
                          type="button"
                          className="rounded px-1 underline-offset-2 hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                          aria-label={`View accounts for ${event}, ${row.label}, ${count.format(row[key])} ${measure === 'units' ? 'accounts' : 'events'}`}
                          onClick={() => openAccounts(row.start, key)}
                        >
                          {count.format(row[key])}
                        </button>
                      ) : (
                        count.format(row[key])
                      )}
                    </td>
                  ))}
                  {ratio && (
                    <td className="px-3 py-2 text-right">
                      {row.ratio === null ? (
                        <span aria-label="Ratio unavailable">—</span>
                      ) : (
                        percent.format(row.ratio)
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {scope && selection && (
        <TrendAccountDrawer
          scope={scope}
          selection={selection}
          onClose={() => setSelection(undefined)}
        />
      )}
    </>
  );
}
