import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { TimeChart } from '@/components/dashboard/kit/chart';
import { SegmentedControl } from '@/components/dashboard/tabs';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import {
  useEventTrend,
  useLiveAnalyticsCohorts,
  useTrendCohortComparison,
  useTrendEventPair,
  useTrendPeriods,
  useTrendReleaseActivations,
  type CohortComparisonMetric,
  type EventFilters,
  type EventPairMetric,
  type EventSeries,
  type EventTrendMetric,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';
import { reportField, reportPanel, SaveProductReport } from './product-report-controls';
import {
  trendChartData,
  trendMetricLabels as metricLabels,
  trendValueLabel as valueLabel,
} from './product-trend-chart';
import { TrendAccountDrawer, type TrendAccountSelection } from './trend-accounts';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';
import { TrendCohortComparisonChart } from './trend-cohort-comparison';
import { TrendEventPairChart } from './trend-event-pair-chart';
import { TrendPeriodComparison } from './trend-period-comparison';
import { maxEventFilters, TrendPropertyFilters } from './trend-property-filters';
import {
  trendReleaseMarkers,
  ProjectReleaseDrawer,
  type TrendReleaseBucket,
  type TrendReleaseOverlay,
} from './trend-release-markers';

const count = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

const maxValues = 5;

export function ProductEventTrends({
  scope,
  report,
  initialCohort,
  eventNames,
  refreshingCatalog,
  onRefreshCatalog,
  savingAvailable,
  onReport,
}: {
  scope: Scope;
  report?: SavedInsight;
  initialCohort?: string;
  eventNames: string[];
  refreshingCatalog: boolean;
  onRefreshCatalog: () => void;
  savingAvailable: boolean;
  onReport: (key: string) => void;
}) {
  const saved = report?.events;
  const [selection, setSelection] = useState(saved?.event ?? eventNames[0] ?? '');
  const [interval, setInterval] = useState<'day' | 'week'>(
    saved?.interval === 'week' ? 'week' : 'day'
  );
  const initialRange = report?.range_days ?? 28;
  const [rangeDays, setRangeDays] = useState(initialRange);
  const [metric, setMetric] = useState<EventTrendMetric>(
    saved?.trend?.metric === 'units' || saved?.trend?.metric === 'cohort_percent'
      ? 'units'
      : 'events'
  );
  const [comparisonMetric, setComparisonMetric] = useState<CohortComparisonMetric>(
    saved?.trend?.metric === 'cohort_percent' ? 'cohort_percent' : 'units'
  );
  const [pairMetric, setPairMetric] = useState<EventPairMetric>(
    saved?.trend?.metric === 'event_ratio' || saved?.trend?.metric === 'units'
      ? saved.trend.metric
      : 'events'
  );
  const [comparisonEvent, setComparisonEvent] = useState(saved?.trend?.comparison_event ?? '');
  const [comparePrevious, setComparePrevious] = useState(
    Boolean(saved?.trend?.compare_previous_period)
  );
  const [showReleases, setShowReleases] = useState(false);
  const [releaseBuckets, setReleaseBuckets] = useState<TrendReleaseBucket[]>();
  const [breakdown, setProperty] = useState(saved?.trend?.property ?? '');
  const [filters, setFilters] = useState<EventFilters>(saved?.where ?? {});
  const filterCount = Object.keys(filters).length;
  const where = filterCount ? filters : undefined;
  const filterKey = JSON.stringify(where);
  const canBreakDown = filterCount < maxEventFilters;
  const property = canBreakDown && !Object.hasOwn(filters, breakdown) ? breakdown : '';
  const [cohort, setCohort] = useState(
    report ? (saved?.trend?.cohort ?? '') : (initialCohort ?? '')
  );
  const [comparisonCohort, setComparisonCohort] = useState(saved?.trend?.comparison_cohort ?? '');
  const [values, setValues] = useState<string[] | undefined>(
    saved?.trend ? (saved.trend.values ?? []) : undefined
  );
  const event = selection || eventNames[0] || '';
  const comparingEvents = Boolean(comparisonEvent && comparisonEvent !== event);
  const comparing = !comparePrevious && !comparingEvents && Boolean(cohort && comparisonCohort);
  const comparingAny = comparePrevious || comparingEvents || comparing;
  const freshOnMount = Boolean(report);
  const cohortList = useLiveAnalyticsCohorts(scope);
  const cohorts = cohortList.data?.cohorts ?? [];
  const activeCohort = cohorts.find(({ key }) => key === cohort);
  const activeComparison = cohorts.find(({ key }) => key === comparisonCohort);
  const cohortPending = [activeCohort, comparing ? activeComparison : undefined].some(
    (entry) => entry && !entry.refreshed_at && !entry.refresh_error
  );
  const requestedEvent = cohortPending ? '' : event;
  const trendOptions = {
    freshOnMount,
    where,
    cohort: cohort || undefined,
    cohortVersion: activeCohort?.refreshed_at,
  };
  const singleEvent = comparingAny ? '' : requestedEvent;
  const trend = useEventTrend(scope, singleEvent, interval, rangeDays, trendOptions);
  const split = useEventTrend(scope, singleEvent, interval, rangeDays, {
    ...trendOptions,
    property,
    values,
  });
  const result = property ? split : trend;
  const comparison = useTrendCohortComparison(scope, {
    event: comparing ? requestedEvent : '',
    interval,
    rangeDays,
    cohort,
    comparisonCohort,
    cohortVersion: activeCohort?.refreshed_at,
    comparisonVersion: activeComparison?.refreshed_at,
    freshOnMount,
    where,
  });
  const eventPair = useTrendEventPair(scope, {
    event: comparingEvents && !comparePrevious ? requestedEvent : '',
    comparisonEvent,
    interval,
    rangeDays,
    cohort,
    cohortVersion: activeCohort?.refreshed_at,
    freshOnMount,
    where,
  });
  const periods = useTrendPeriods(scope, {
    event: comparePrevious ? requestedEvent : '',
    comparisonEvent: comparingEvents ? comparisonEvent : '',
    interval,
    rangeDays,
    cohort,
    cohortVersion: activeCohort?.refreshed_at,
    where,
  });
  const visibleResult = comparePrevious
    ? periods
    : comparingEvents
      ? eventPair
      : comparing
        ? comparison
        : result;
  const plotted = comparePrevious
    ? periods.data?.current.events
    : comparingEvents
      ? eventPair.data?.comparison.primary
      : comparing
        ? comparison.data?.comparison.primary
        : result.data?.series;
  const releaseRange =
    showReleases && plotted
      ? {
          from: (comparePrevious && periods.data?.previous.events.from) || plotted.from,
          until: plotted.until,
        }
      : undefined;
  const releaseHistory = useTrendReleaseActivations(scope, releaseRange);
  const releaseOverlay =
    releaseRange && releaseHistory.data
      ? { activations: releaseHistory.data, open: setReleaseBuckets }
      : undefined;
  const properties = trend.data?.series.property_keys ?? [];
  const observed = split.data?.series.property_series ?? [];
  const byValue = new Map(observed.map((series) => [series.value, series]));
  const selected = values
    ? values.map((value) => byValue.get(value) ?? { value, points: [] })
    : observed.slice(0, 3);
  const options = [...observed, ...selected.filter((series) => !byValue.has(series.value))];
  const lookbacks = [...new Set([7, 28, 90, initialRange])]
    .filter((days) => !comparePrevious || interval !== 'week' || days >= 7)
    .sort((a, b) => a - b);

  return (
    <section className={reportPanel} aria-label="Event trends">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{report?.name || report?.key || 'Event trends'}</h2>
        <Button
          size="sm"
          variant="outline"
          disabled={
            refreshingCatalog ||
            trend.isFetching ||
            split.isFetching ||
            comparison.isFetching ||
            eventPair.isFetching ||
            periods.isFetching
          }
          onClick={() => {
            onRefreshCatalog();
            void cohortList.refetch();
            if (releaseRange) void releaseHistory.refetch();
            if (comparing && requestedEvent) void comparison.refetch();
            if (comparePrevious && requestedEvent) void periods.refetch();
            if (comparingEvents && !comparePrevious && requestedEvent) void eventPair.refetch();
            if (singleEvent) void trend.refetch();
            if (singleEvent && property) void split.refetch();
          }}
        >
          Refresh
        </Button>
      </div>
      {!event ? (
        <p className="text-sm text-muted-foreground">No tracked events in the last seven days.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label className={reportField}>
              Event
              <Select
                value={event}
                onChange={(change) => {
                  const selected = change.target.value;
                  setSelection(selected);
                  if (selected === comparisonEvent) setComparisonEvent('');
                  setProperty('');
                  setValues(undefined);
                }}
              >
                {!eventNames.includes(event) && <option value={event}>{event}</option>}
                {eventNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </label>
            <label className={reportField}>
              Compare events
              <Select
                value={comparisonEvent}
                onChange={(change) => setComparisonEvent(change.target.value)}
              >
                <option value="">No comparison</option>
                {comparisonEvent && !eventNames.includes(comparisonEvent) && (
                  <option value={comparisonEvent}>{comparisonEvent}</option>
                )}
                {eventNames
                  .filter((name) => name !== event)
                  .map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
              </Select>
            </label>
            <label className={reportField}>
              Interval
              <Select
                value={interval}
                onChange={(change) => {
                  const selected = change.target.value === 'week' ? 'week' : 'day';
                  setInterval(selected);
                  if (comparePrevious && selected === 'week' && rangeDays < 7) setRangeDays(7);
                }}
              >
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
              </Select>
            </label>
            <label className={reportField}>
              Lookback
              <Select
                value={rangeDays}
                onChange={(change) => setRangeDays(Number(change.target.value))}
              >
                {lookbacks.map((days) => {
                  const size = comparePrevious && interval === 'week' ? Math.floor(days / 7) : days;
                  const unit = comparePrevious && interval === 'week' ? 'week' : 'day';
                  return (
                    <option key={days} value={days}>
                      Last {size} {comparePrevious ? 'complete ' : ''}
                      {unit}
                      {size === 1 ? '' : 's'}
                    </option>
                  );
                })}
              </Select>
            </label>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className={reportField}>
              Cohort
              <Select
                value={cohort}
                onChange={(change) => {
                  const key = change.target.value;
                  setCohort(key);
                  if (!key || key === comparisonCohort) setComparisonCohort('');
                  setValues(undefined);
                }}
              >
                <option value="">All accounts</option>
                {cohort && !activeCohort && (
                  <option value={cohort}>{liveCohortName(cohort)}</option>
                )}
                {cohorts.map(({ key }) => (
                  <option key={key} value={key}>
                    {liveCohortName(key)}
                  </option>
                ))}
              </Select>
            </label>
            {cohort && !comparingEvents && !comparePrevious && (
              <label className={reportField}>
                Compare cohorts
                <Select
                  value={comparisonCohort}
                  onChange={(change) => setComparisonCohort(change.target.value)}
                >
                  <option value="">No comparison</option>
                  {comparisonCohort && !activeComparison && (
                    <option value={comparisonCohort}>{liveCohortName(comparisonCohort)}</option>
                  )}
                  {cohorts
                    .filter(({ key }) => key !== cohort)
                    .map(({ key }) => (
                      <option key={key} value={key}>
                        {liveCohortName(key)}
                      </option>
                    ))}
                </Select>
              </label>
            )}
            {!comparingAny && (
              <label className={reportField}>
                Break down by
                <Select
                  value={property}
                  disabled={!canBreakDown || (!property && properties.length === 0)}
                  onChange={(change) => {
                    setProperty(change.target.value);
                    setValues(undefined);
                  }}
                >
                  <option value="">Overall</option>
                  {property && !properties.includes(property) && (
                    <option value={property}>{property}</option>
                  )}
                  {properties
                    .filter((key) => !Object.hasOwn(filters, key))
                    .map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                </Select>
              </label>
            )}
            {comparingEvents ? (
              <SegmentedControl
                label="Trend metric"
                value={pairMetric}
                onChange={setPairMetric}
                options={[
                  { key: 'events', label: 'Total events' },
                  { key: 'units', label: 'Unique accounts' },
                  { key: 'event_ratio', label: 'Event ratio' },
                ]}
              />
            ) : comparing ? (
              <SegmentedControl
                label="Trend metric"
                value={comparisonMetric}
                onChange={setComparisonMetric}
                options={[
                  { key: 'units', label: 'Unique accounts' },
                  { key: 'cohort_percent', label: 'Percentage of cohort' },
                ]}
              />
            ) : (
              <SegmentedControl
                label="Trend metric"
                value={metric}
                onChange={setMetric}
                options={[
                  { key: 'events', label: 'Total events' },
                  { key: 'units', label: 'Unique accounts' },
                ]}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            <label className="flex w-fit items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={comparePrevious}
                onChange={(change) => {
                  const checked = change.target.checked;
                  if (checked && interval === 'week' && rangeDays < 7) setRangeDays(7);
                  setComparePrevious(checked);
                }}
              />
              Compare to previous period
            </label>
            <label className="flex w-fit items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={showReleases}
                onChange={(change) => {
                  setShowReleases(change.target.checked);
                  setReleaseBuckets(undefined);
                }}
              />
              Show releases
            </label>
          </div>
          <TrendPropertyFilters
            filters={filters}
            properties={properties}
            onChange={(next) => {
              setFilters(next);
              setValues(undefined);
            }}
          />
          {!comparingAny && !!options.length && property && (
            <fieldset className="min-w-0 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-medium">Property values</legend>
              <p className="mb-2 text-xs text-muted-foreground">
                Choose up to five. An account can appear under multiple values.
              </p>
              <div className="grid max-h-44 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {options.map(({ value }) => {
                  const checked = selected.some((item) => item.value === value);
                  return (
                    <label
                      key={value}
                      className="flex min-w-0 items-start gap-2 rounded px-1 py-1 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && selected.length >= maxValues}
                        className="mt-0.5 size-4 shrink-0 accent-brand focus-visible:outline-2 focus-visible:outline-brand"
                        onChange={() => {
                          const current = selected.map((item) => item.value);
                          setValues(
                            checked ? current.filter((item) => item !== value) : [...current, value]
                          );
                        }}
                      />
                      <span className="break-all">{valueLabel(value)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {!comparingAny && property && result.isSuccess && options.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No values for this property in the selected range.
            </p>
          )}
          {cohortPending && (
            <p role="status" className="text-sm text-muted-foreground">
              {comparing
                ? 'A cohort is waiting for its first refresh.'
                : 'This cohort is waiting for its first refresh.'}
            </p>
          )}
          {visibleResult.isPending && !cohortPending && (
            <LoadingState message="Loading event trend…" />
          )}
          {visibleResult.isError && (
            <ErrorState error={visibleResult.error} onRetry={() => void visibleResult.refetch()} />
          )}
          {releaseRange && releaseHistory.isPending && (
            <LoadingState message="Loading release markers…" />
          )}
          {releaseRange && releaseHistory.isError && (
            <ErrorState
              error={releaseHistory.error}
              onRetry={() => void releaseHistory.refetch()}
            />
          )}
          {releaseOverlay && releaseOverlay.activations.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No recorded project release changes in this range.
            </p>
          )}
          {comparePrevious && periods.data && (
            <div className="border-t border-border pt-4">
              <TrendPeriodComparison
                key={[event, comparisonEvent, interval, rangeDays, cohort, filterKey].join('/')}
                comparison={periods.data}
                metric={comparingEvents ? pairMetric : metric}
                scope={scope}
                where={where}
                releaseOverlay={releaseOverlay}
              />
            </div>
          )}
          {!comparePrevious && comparingEvents && eventPair.data && (
            <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-4">
              <TrendEventPairChart
                key={[event, comparisonEvent, interval, rangeDays, cohort, filterKey].join('/')}
                comparison={eventPair.data.comparison}
                metric={pairMetric}
                requestedFrom={eventPair.data.requestedFrom}
                scope={scope}
                where={where}
                releaseOverlay={releaseOverlay}
              />
            </div>
          )}
          {comparing && comparison.data && (
            <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-4">
              <TrendCohortComparisonChart
                key={[event, interval, rangeDays, cohort, comparisonCohort, filterKey].join('/')}
                comparison={comparison.data.comparison}
                metric={comparisonMetric}
                requestedFrom={comparison.data.requestedFrom}
                scope={scope}
                where={where}
                releaseOverlay={releaseOverlay}
              />
            </div>
          )}
          {!comparingAny && result.data && (
            <TrendResults
              key={[event, interval, rangeDays, property, cohort, filterKey].join('/')}
              scope={scope}
              metric={metric}
              property={property}
              selected={selected}
              where={where}
              releaseOverlay={releaseOverlay}
              {...result.data}
            />
          )}
          {showReleases && releaseBuckets && (
            <ProjectReleaseDrawer
              scope={scope}
              buckets={releaseBuckets}
              settings={{
                query: {
                  event,
                  ...(where ? { where } : {}),
                  ...(cohort ? { cohort } : {}),
                  ...(comparingEvents ? { comparison_event: comparisonEvent } : {}),
                  ...(comparing ? { comparison_cohort: comparisonCohort } : {}),
                },
                metric: comparingEvents ? pairMetric : comparing ? comparisonMetric : metric,
              }}
              onClose={() => setReleaseBuckets(undefined)}
            />
          )}
          <SaveProductReport
            scope={scope}
            definition={
              savingAvailable && visibleResult.isSuccess
                ? {
                    kind: 'events',
                    range_days: rangeDays,
                    events: {
                      event,
                      interval,
                      ...(where ? { where } : {}),
                      trend: {
                        metric: comparingEvents
                          ? pairMetric
                          : comparing
                            ? comparisonMetric
                            : metric,
                        ...(cohort ? { cohort } : {}),
                        ...(comparing ? { comparison_cohort: comparisonCohort } : {}),
                        ...(comparingEvents ? { comparison_event: comparisonEvent } : {}),
                        ...(comparePrevious ? { compare_previous_period: true } : {}),
                        ...(!comparingAny && property
                          ? { property, values: selected.map((series) => series.value) }
                          : {}),
                      },
                    },
                  }
                : null
            }
            placeholder="Weekly export adoption"
            onSave={(item) => onReport(item.key)}
          />
        </>
      )}
    </section>
  );
}

function TrendResults({
  scope,
  series,
  metric,
  requestedFrom,
  property,
  selected,
  where,
  releaseOverlay,
}: {
  scope: Scope;
  series: EventSeries;
  metric: EventTrendMetric;
  requestedFrom: string;
  property: string;
  selected: NonNullable<EventSeries['property_series']>;
  where?: EventFilters;
  releaseOverlay?: TrendReleaseOverlay;
}) {
  const [accountSelection, setAccountSelection] = useState<TrendAccountSelection>();
  const plot = trendChartData(series, metric, property, selected);
  const { from, until, weekly, width, points, values, chart, buckets } = plot;
  const markers = trendReleaseMarkers(releaseOverlay, plot);
  const columns = property
    ? [{ key: 'overall', label: 'Overall', color: 'grey' as const }, ...values]
    : [
        { key: 'events', label: metricLabels.events },
        { key: 'units', label: metricLabels.units },
      ];

  function inspectAccounts(start: number, group = 'overall') {
    const total = points.get(start);
    setAccountSelection({
      title: `Accounts · ${weekly ? 'Week of ' : ''}${date.format(start)}`,
      request: {
        event: series.event,
        ...(where ? { where } : {}),
        from: start <= from ? series.from : new Date(start).toISOString(),
        until: start + width > until ? series.until : new Date(start + width).toISOString(),
        ...(series.cohort
          ? { cohort: series.cohort.key, cohort_refreshed_at: series.cohort.refreshed_at }
          : {}),
      },
      groups: [
        { key: 'overall', label: 'Overall', units: total?.units ?? 0, events: total?.events ?? 0 },
        ...values.map((value) => {
          const point = value.points.get(start);
          return {
            key: value.key,
            label: `${property} = ${value.label}`,
            where: { [property]: value.value },
            units: point?.units ?? 0,
            events: point?.events ?? 0,
          };
        }),
      ],
      initialGroup: group,
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-4">
      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        {series.cohort && <TrendCohortCaption cohort={series.cohort} />}
        <p>
          <time dateTime={series.from}>{date.format(from)}</time> –{' '}
          <time dateTime={series.until}>{date.format(until)}</time> UTC
          {weekly && ' · Weeks start Monday'}
        </p>
        {from > Date.parse(requestedFrom) + 1000 && (
          <p role="status">Lookback shortened to match available event history.</p>
        )}
      </div>
      {series.points.length === 0 && (
        <p className="text-sm">
          No <code className="break-all">{series.event}</code> events in this range.
        </p>
      )}
      {(series.points.length > 0 || !!markers?.length) && (
        <>
          <TimeChart
            data={buckets.map((bucket) => ({ ...bucket, ...bucket.values }))}
            x="label"
            series={chart}
            markers={markers}
            kind={property ? 'line' : 'area'}
            className="h-64"
            onPick={(index) => {
              const bucket = buckets[index];
              if (bucket) inspectAccounts(bucket.start);
            }}
            pickNearest
            pickLabel={weekly ? 'a week' : 'a day'}
          />
          <p className="text-xs text-muted-foreground">Select a period to see its accounts.</p>
          <details className="rounded-lg border border-border text-sm">
            <summary className="cursor-pointer px-3 py-2 font-medium">View trend data</summary>
            <div className="max-h-72 overflow-auto border-t border-border">
              <table className="w-full text-left tabular-nums">
                <caption className="sr-only">
                  {weekly ? 'Weekly' : 'Daily'} event trend data
                  {property && ' for ' + metricLabels[metric].toLowerCase()}
                </caption>
                <thead className="sticky top-0 bg-card text-muted-foreground">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-3 py-2 font-medium">
                      {weekly ? 'Week starting' : 'Day'}
                    </th>
                    {columns.map(({ key, label }) => (
                      <th
                        key={key}
                        scope="col"
                        className="min-w-20 max-w-44 break-all px-3 py-2 text-right font-medium"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {buckets.map((bucket) => (
                    <tr key={bucket.start} className="border-b border-border last:border-b-0">
                      <th scope="row" className="px-3 py-2 font-medium">
                        <time dateTime={new Date(bucket.start).toISOString()}>
                          {date.format(bucket.start)}
                        </time>
                        {bucket.partial && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            Partial
                          </span>
                        )}
                      </th>
                      {columns.map(({ key, label }) => (
                        <td key={key} className="px-3 py-2 text-right">
                          <button
                            type="button"
                            aria-label={`View ${property ? label : 'Overall'} accounts for ${bucket.label}${!property ? `, ${label.toLowerCase()}` : ''}`}
                            className="rounded px-1 underline-offset-2 hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                            onClick={() =>
                              inspectAccounts(bucket.start, property ? key : 'overall')
                            }
                          >
                            {count.format(
                              key === 'events' || key === 'units' || key === 'overall'
                                ? bucket[key]
                                : bucket.values[key]
                            )}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      {accountSelection && (
        <TrendAccountDrawer
          scope={scope}
          selection={accountSelection}
          onClose={() => setAccountSelection(undefined)}
        />
      )}
    </div>
  );
}
