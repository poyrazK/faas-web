import { useEffect, useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import {
  compareAnalyticsTimestamps,
  useTrendReleaseActivations,
  useTrendReleaseComparison,
  type CohortComparisonMetric,
  type EventPairMetric,
  type ReleaseActivation,
  type Scope,
  type TrendPeriodSeries,
  type TrendReleaseRequest,
  type TrendReleaseResult,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { trendChange, trendMetricLabels, trendPercentage, trendRatio } from './product-trend-chart';
import { TrendAccountDrawer, type TrendAccountSelection } from './trend-accounts';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';
import { TrendFilterList } from './trend-property-filters';

const day = 86_400_000;
const count = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

export function releaseKind(activation: ReleaseActivation) {
  return activation.rollback_source_release_id ? 'Rollback' : 'Release activation';
}

export type TrendReleaseSettings = {
  query: Omit<TrendReleaseRequest, 'activation'>;
  metric: EventPairMetric | CohortComparisonMetric;
};

export function TrendReleaseComparison({
  scope,
  activation,
  settings,
}: {
  scope: Scope;
  activation: ReleaseActivation;
  settings: TrendReleaseSettings;
}) {
  const readyAt = Date.parse(activation.recorded_at) + day;
  const [ready, setReady] = useState(() => Date.now() >= readyAt);
  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setReady(true), Math.max(0, readyAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ready, readyAt]);
  const comparison = useTrendReleaseComparison(
    scope,
    { ...settings.query, activation: activation.id },
    ready
  );

  return (
    <section
      aria-label="Before and after the release"
      className="grid min-w-0 gap-3 border-t border-border pt-4"
    >
      <h3 className="font-semibold">Before and after the release</h3>
      {!ready ? (
        <p role="status" className="text-muted-foreground">
          The 24-hour window after this release ends at {date.format(readyAt)} UTC.
        </p>
      ) : (
        <>
          {comparison.isPending && <LoadingState message="Comparing the release windows…" />}
          {comparison.isError && (
            <ErrorState error={comparison.error} onRetry={() => void comparison.refetch()} />
          )}
          {comparison.data && (
            <ReleaseResults scope={scope} result={comparison.data} settings={settings} />
          )}
        </>
      )}
    </section>
  );
}

function periodSummary(period: TrendPeriodSeries) {
  const { events, comparison_events: second } = period;
  return [events, ...(second ? [second] : [])].map((series) => ({
    series,
    events: series.points[0]?.events ?? 0,
    units: series.points[0]?.units ?? 0,
  }));
}

function ReleaseResults({
  scope,
  result,
  settings,
}: {
  scope: Scope;
  result: TrendReleaseResult;
  settings: TrendReleaseSettings;
}) {
  const [selection, setSelection] = useState<TrendAccountSelection>();
  const { metric, query } = settings;
  const before = periodSummary(result.before);
  const after = periodSummary(result.after);
  const isRatio = metric === 'event_ratio';
  const cohortPercent = metric === 'cohort_percent';
  const measure = metric === 'units' || cohortPercent ? 'units' : 'events';
  const value = (item: (typeof before)[number]) =>
    cohortPercent ? trendRatio(item.units, item.series.cohort?.members ?? 0) : item[measure];
  const rate = (items: typeof before) => trendRatio(items[0].events, items[1]?.events ?? 0);
  const percent = (value: number | null) =>
    value === null ? 'Unavailable' : trendPercentage.format(value);
  const format = (item: (typeof before)[number]) =>
    cohortPercent ? percent(value(item)) : count.format(item[measure]);
  const otherReleases = useTrendReleaseActivations(scope, {
    from: result.before.events.from,
    until: result.after.events.until,
  });
  const anchor = result.activation.recorded_at;
  const releases = otherReleases.data?.filter(({ id }) => id !== result.activation.id) ?? [];
  const windows = [
    {
      label: '24 hours before',
      series: result.before.events,
      entries: releases.filter(
        ({ recorded_at }) => compareAnalyticsTimestamps(recorded_at, anchor) < 0
      ),
    },
    {
      label: '24 hours after',
      series: result.after.events,
      entries: releases.filter(
        ({ recorded_at }) => compareAnalyticsTimestamps(recorded_at, anchor) >= 0
      ),
    },
  ];

  function inspect(items: typeof before, index: number, label: string) {
    const { event, from, until } = items[0].series;
    setSelection({
      title: `Accounts · ${label}`,
      request: { event, from, until, ...(query.where ? { where: query.where } : {}) },
      groups: items.map(({ series, events, units }, index) => ({
        key: String(index),
        label:
          query.comparison_cohort && series.cohort
            ? liveCohortName(series.cohort.key)
            : series.event,
        event: series.event,
        ...(series.cohort
          ? {
              cohort: {
                cohort: series.cohort.key,
                cohort_refreshed_at: series.cohort.refreshed_at,
              },
            }
          : {}),
        events,
        units,
      })),
      initialGroup: String(index),
    });
  }

  function drilldown(items: typeof before, index: number, label: string, seriesLabel: string) {
    return (
      <button
        type="button"
        className="rounded text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        aria-label={`View accounts ${label} for ${seriesLabel} · ${format(items[index])}`}
        onClick={() => inspect(items, index, label)}
      >
        {format(items[index])}
      </button>
    );
  }

  return (
    <div className="grid min-w-0 gap-3">
      <dl className="grid gap-2 sm:grid-cols-2">
        {windows.map(({ label, series }) => (
          <div key={label} className="rounded-md border border-border px-3 py-2">
            <dt className="font-medium">{label}</dt>
            <dd className="text-xs text-muted-foreground">
              <time dateTime={series.from}>{date.format(Date.parse(series.from))}</time> –{' '}
              <time dateTime={series.until}>{date.format(Date.parse(series.until))}</time> UTC
            </dd>
          </div>
        ))}
      </dl>
      {query.where && <TrendFilterList filters={query.where} />}
      {!query.comparison_cohort && before[0].series.cohort && (
        <TrendCohortCaption cohort={before[0].series.cohort} />
      )}
      <div className="overflow-auto rounded-md border border-border">
        <table className="w-full text-right tabular-nums">
          <caption className="sr-only">Release metric comparison</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                {cohortPercent ? 'Percentage of cohort' : trendMetricLabels[measure]}
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Before
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                After
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Change
              </th>
            </tr>
          </thead>
          <tbody>
            {isRatio && (
              <tr className="border-t border-border font-semibold">
                <th scope="row" className="px-3 py-2 text-left">
                  Event ratio
                </th>
                <td className="px-3 py-2">{percent(rate(before))}</td>
                <td className="px-3 py-2">{percent(rate(after))}</td>
                <td className="px-3 py-2">{trendChange(rate(after), rate(before), true)}</td>
              </tr>
            )}
            {before.map(({ series }, index) => {
              const label =
                query.comparison_cohort && series.cohort
                  ? `${series.event} · ${liveCohortName(series.cohort.key)}`
                  : series.event;
              return (
                <tr key={index} className="border-t border-border">
                  <th scope="row" className="px-3 py-2 text-left font-normal break-all">
                    {label}
                  </th>
                  <td className="px-3 py-2">{drilldown(before, index, 'before release', label)}</td>
                  <td className="px-3 py-2">{drilldown(after, index, 'after release', label)}</td>
                  <td className="px-3 py-2">
                    {trendChange(value(after[index]), value(before[index]), cohortPercent)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {otherReleases.isPending && <LoadingState message="Loading other releases…" />}
      {otherReleases.isError && (
        <ErrorState error={otherReleases.error} onRetry={() => void otherReleases.refetch()} />
      )}
      {releases.length > 0 && (
        <section aria-label="Other release changes" className="grid gap-2">
          <h4 className="font-medium">Other release changes</h4>
          <div className="grid gap-2 sm:grid-cols-2">
            {windows.map(({ label, entries }) => (
              <div key={label}>
                <p className="font-medium">{label}</p>
                {entries.length > 0 ? (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        {releaseKind(entry)} {shortId(entry.release_id)} ·{' '}
                        <time dateTime={entry.recorded_at}>
                          {date.format(Date.parse(entry.recorded_at))} UTC
                        </time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">No other recorded releases.</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {selection && (
        <TrendAccountDrawer
          scope={scope}
          selection={selection}
          onClose={() => setSelection(undefined)}
        />
      )}
    </div>
  );
}
