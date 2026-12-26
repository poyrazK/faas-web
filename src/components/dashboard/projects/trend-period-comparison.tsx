import { useState } from 'react';
import { TimeChart, type ChartSeries } from '@/components/dashboard/kit/chart';
import type {
  EventPairMetric,
  EventFilters,
  EventSeries,
  Scope,
  TrendPeriodComparison as Comparison,
  TrendPeriodSeries,
} from '@/lib/api/product-analytics';
import { TrendAccountDrawer, type TrendAccountSelection } from './trend-accounts';
import {
  trendChartData,
  trendChange,
  trendMetricLabels,
  trendPercentage,
  trendRatio,
} from './product-trend-chart';
import { TrendCohortCaption } from './trend-cohort-caption';
import { trendReleaseMarkers, type TrendReleaseOverlay } from './trend-release-markers';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const count = new Intl.NumberFormat();
function total(series: EventSeries) {
  return series.points.reduce((sum, point) => sum + point.events, 0);
}

function periodData(period: TrendPeriodSeries, measure: 'events' | 'units') {
  const data = trendChartData(period.events, measure, '', []);
  const other = period.comparison_events;
  const otherPoints = new Map(other?.points.map((point) => [Date.parse(point.start), point]));
  return {
    series: period.events,
    ...data,
    groups: [
      { key: 'primary', event: period.events.event, points: data.points },
      ...(other ? [{ key: 'comparison', event: other.event, points: otherPoints }] : []),
    ],
    rows: data.buckets.map((bucket) => {
      const first = bucket[measure];
      const second = otherPoints.get(bucket.start)?.[measure] ?? 0;
      return { ...bucket, first, second, ratio: trendRatio(first, second) };
    }),
  };
}

type Period = ReturnType<typeof periodData>;
type Row = Period['rows'][number];

export function TrendPeriodComparison({
  comparison,
  metric,
  scope,
  where,
  releaseOverlay,
}: {
  comparison: Comparison;
  metric: EventPairMetric;
  scope?: Scope;
  where?: EventFilters;
  releaseOverlay?: TrendReleaseOverlay;
}) {
  const [selection, setSelection] = useState<TrendAccountSelection>();
  const isRatio = metric === 'event_ratio';
  const measure = metric === 'units' ? 'units' : 'events';
  const current = periodData(comparison.current, measure);
  const previous = periodData(comparison.previous, measure);
  const second = comparison.current.comparison_events?.event;
  const isMultiCount = Boolean(second && !isRatio);
  const showTotals = measure === 'events';
  const summaries = [comparison.current, comparison.previous].map((period) => {
    const numerator = total(period.events);
    const secondTotal = period.comparison_events ? total(period.comparison_events) : undefined;
    return {
      numerator,
      secondTotal,
      value: isRatio ? trendRatio(numerator, secondTotal ?? 0) : numerator,
    };
  });
  const format = (value: number | null) =>
    value === null ? 'Unavailable' : isRatio ? trendPercentage.format(value) : count.format(value);
  const chart: ChartSeries = {
    current: {
      label: isMultiCount ? `Current · ${current.series.event}` : 'Current period',
      color: 'blue',
    },
    previous: {
      label: isMultiCount ? `Previous · ${current.series.event}` : 'Previous period',
      color: 'grey',
    },
  };
  if (isMultiCount) {
    chart.currentSecond = { label: `Current · ${second}`, color: 'purple' };
    chart.previousSecond = { label: `Previous · ${second}`, color: 'pink' };
  }
  const rows = current.rows.map((row, index) => ({ current: row, previous: previous.rows[index] }));
  const plot = rows.map(({ current, previous }) => ({
    label: current.label,
    current: isRatio ? (current.ratio === null ? null : current.ratio * 100) : current.first,
    previous: isRatio ? (previous.ratio === null ? null : previous.ratio * 100) : previous.first,
    currentSecond: current.second,
    previousSecond: previous.second,
  }));

  function open(period: Period, row: Row, group = 'primary') {
    setSelection({
      title: `Accounts · ${period.weekly ? 'Week of ' : ''}${date.format(row.start)}`,
      request: {
        ...(where ? { where } : {}),
        event: period.series.event,
        from: new Date(row.start).toISOString(),
        until: new Date(row.start + period.width).toISOString(),
        ...(period.series.cohort
          ? {
              cohort: period.series.cohort.key,
              cohort_refreshed_at: period.series.cohort.refreshed_at,
            }
          : {}),
      },
      groups: period.groups.map(({ key, event, points }) => ({
        key,
        label: event,
        event,
        events: points.get(row.start)?.events ?? 0,
        units: points.get(row.start)?.units ?? 0,
      })),
      initialGroup: group,
    });
  }

  function values(period: Period, row: Row, label: string) {
    return (
      <div className="grid justify-items-end gap-1">
        <time
          className="text-xs text-muted-foreground"
          dateTime={new Date(row.start).toISOString()}
        >
          {row.label}
        </time>
        {isRatio && <span className="font-medium">{format(row.ratio)}</span>}
        {period.groups.map(({ key, event }, index) => {
          const value = count.format(index === 0 ? row.first : row.second);
          const text = period.groups.length > 1 ? `${event} · ${value}` : value;
          return scope ? (
            <button
              key={key}
              type="button"
              className="rounded px-1 text-right break-all underline-offset-2 hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
              aria-label={`View ${label} accounts for ${event}, ${row.label}, ${value} ${measure === 'units' ? 'accounts' : 'events'}`}
              onClick={() => open(period, row, key)}
            >
              {text}
            </button>
          ) : (
            <span key={key} className="break-all">
              {text}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-sm font-medium">
        {isRatio ? 'Event ratio' : trendMetricLabels[measure]} ·{' '}
        {current.weekly ? 'Complete UTC weeks' : 'Complete UTC days'}
      </p>
      {isRatio && second && (
        <p className="break-all text-xs text-muted-foreground">
          <code>
            {current.series.event} ÷ {second}
          </code>
        </p>
      )}
      {current.series.cohort && <TrendCohortCaption cohort={current.series.cohort} />}
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {(
          [
            ['Current period', current],
            ['Previous period', previous],
          ] as const
        ).map(([label, period], index) => {
          const summary = summaries[index];
          return (
            <div key={label} className="rounded-md border border-border px-3 py-2">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="text-sm">
                {date.formatRange(new Date(period.from), new Date(period.until - 1))} UTC
              </dd>
              {showTotals && (
                <dd className="mt-1 font-semibold break-all tabular-nums">
                  {isMultiCount && `${period.series.event} · `}
                  {format(summary.value)}
                </dd>
              )}
              {showTotals && summary.secondTotal !== undefined && (
                <dd className="text-xs break-all text-muted-foreground tabular-nums">
                  {isRatio ? `${count.format(summary.numerator)} ÷ ` : `${second} · `}
                  {count.format(summary.secondTotal)}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
      {showTotals && (
        <div className="text-sm">
          <p className="break-all">
            {isMultiCount && `${current.series.event} · `}
            Change{' '}
            <strong className="tabular-nums">
              {trendChange(summaries[0].value, summaries[1].value, isRatio)}
            </strong>
          </p>
          {isMultiCount && (
            <p className="break-all">
              {second} · Change{' '}
              <strong className="tabular-nums">
                {trendChange(
                  summaries[0].secondTotal ?? null,
                  summaries[1].secondTotal ?? null,
                  false
                )}
              </strong>
            </p>
          )}
        </div>
      )}
      {comparison.buckets < comparison.requested_buckets && (
        <p role="status" className="text-xs text-muted-foreground">
          Both periods were shortened to {count.format(comparison.buckets)}{' '}
          {current.weekly
            ? comparison.buckets === 1
              ? 'week'
              : 'weeks'
            : comparison.buckets === 1
              ? 'day'
              : 'days'}{' '}
          to match available event history.
        </p>
      )}
      <TimeChart
        data={plot}
        x="label"
        series={chart}
        markers={trendReleaseMarkers(
          releaseOverlay,
          { ...current, period: 'Current period' },
          { ...previous, period: 'Previous period' }
        )}
        kind="line"
        className={scope ? 'h-60' : 'h-44'}
        format={isRatio ? (value) => trendPercentage.format(value / 100) : undefined}
        pickNearest
        pickLabel={current.weekly ? 'a week' : 'a day'}
        onPick={
          scope
            ? (index) => {
                const row = rows[index];
                if (row) open(current, row.current);
              }
            : undefined
        }
      />
      <details open={Boolean(scope)} className="rounded-lg border border-border text-sm">
        <summary className="cursor-pointer px-3 py-2 font-medium">
          View period comparison data
        </summary>
        <div className="max-h-72 overflow-auto border-t border-border">
          <table className="w-full text-right tabular-nums">
            <caption className="sr-only">
              {current.weekly ? 'Weekly' : 'Daily'} period comparison data
            </caption>
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Current
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Previous
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Change
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="border-t border-border align-top" key={row.current.start}>
                  <td className="px-3 py-2">{values(current, row.current, 'current period')}</td>
                  <td className="px-3 py-2">{values(previous, row.previous, 'previous period')}</td>
                  <td className="px-3 py-2">
                    <p className="break-all">
                      {isMultiCount && `${current.series.event} · `}
                      {isRatio
                        ? trendChange(row.current.ratio, row.previous.ratio, true)
                        : trendChange(row.current.first, row.previous.first, false)}
                    </p>
                    {isMultiCount && (
                      <p className="break-all">
                        {second} · {trendChange(row.current.second, row.previous.second, false)}
                      </p>
                    )}
                  </td>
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
    </div>
  );
}
