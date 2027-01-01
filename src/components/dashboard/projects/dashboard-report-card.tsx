import { Link } from '@tanstack/react-router';
import { TimeChart } from '@/components/dashboard/kit/chart';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import {
  useDashboardReport,
  type EventSeries,
  type FunnelResult,
  type RetentionResult,
  type SavedInsight,
  type Scope,
  type TrendSettings,
} from '@/lib/api/product-analytics';
import { trendChartData, trendMetricLabels } from './product-trend-chart';
import { TrendCohortCaption } from './trend-cohort-caption';
import { TrendCohortComparisonChart } from './trend-cohort-comparison';
import { TrendEventPairChart } from './trend-event-pair-chart';
import { TrendPeriodComparison } from './trend-period-comparison';
import { FunnelCohortResults } from './funnel-cohort-results';
import { FunnelStepTiming } from './funnel-step-timing';
import { RetentionComparisonResults } from './retention-comparison-results';
import { TrendFilterList } from './trend-property-filters';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });

export function dashboardReportType(report: SavedInsight) {
  if (report.kind === 'events' && report.events?.trend) return 'Trend';
  if (report.kind === 'funnel' && report.funnel) return 'Funnel';
  if (report.kind === 'retention' && report.retention) return 'Retention';
}

export function DashboardReportCard({ scope, report }: { scope: Scope; report: SavedInsight }) {
  const run = useDashboardReport(scope, report.key);
  const name = report.name || report.key;
  const view =
    report.kind === 'events' ? 'trends' : report.kind === 'retention' ? 'retention' : undefined;
  const result = run.data;
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{dashboardReportType(report)}</p>
          <h3 className="break-words font-semibold">{name}</h3>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: scope.slug }}
            search={(current) => ({
              ...current,
              tab: 'analytics',
              analyticsView: view,
              report: report.key,
              env: scope.environment === 'production' ? undefined : scope.environment,
              analyticsOrg: scope.organization,
              analyticsAccount:
                !scope.organization &&
                (view === 'trends' || view === 'retention' || report.kind === 'funnel')
                  ? scope.accountId
                  : undefined,
            })}
            aria-label={'Open ' + name + ' report'}
          >
            Open report
          </Link>
        </Button>
      </header>
      {report.events?.where && Object.keys(report.events.where).length > 0 && (
        <TrendFilterList filters={report.events.where} />
      )}
      {run.isPending && <LoadingState message="Running report…" />}
      {run.isError && <ErrorState error={run.error} onRetry={() => void run.refetch()} />}
      {result && (
        <>
          {!result.period_comparison && (
            <p className="text-xs text-muted-foreground">
              <time dateTime={result.from}>{date.format(new Date(result.from))}</time> –{' '}
              <time dateTime={result.until}>{date.format(new Date(result.until))}</time> UTC
            </p>
          )}
          {result.events && report.events?.trend && (
            <>
              {result.period_comparison ? (
                <TrendPeriodComparison
                  comparison={result.period_comparison}
                  metric={
                    report.events.trend.metric === 'cohort_percent'
                      ? 'units'
                      : report.events.trend.metric
                  }
                />
              ) : result.comparison_events && report.events.trend.comparison_event ? (
                <TrendEventPairChart
                  comparison={{ primary: result.events, comparison: result.comparison_events }}
                  metric={
                    report.events.trend.metric === 'cohort_percent'
                      ? 'events'
                      : report.events.trend.metric
                  }
                />
              ) : result.comparison_events ? (
                <TrendCohortComparisonChart
                  comparison={{ primary: result.events, comparison: result.comparison_events }}
                  metric={
                    report.events.trend.metric === 'cohort_percent' ? 'cohort_percent' : 'units'
                  }
                />
              ) : (
                <>
                  {result.events.cohort && <TrendCohortCaption cohort={result.events.cohort} />}
                  <TrendPreview series={result.events} settings={report.events.trend} />
                </>
              )}
            </>
          )}
          {result.funnel &&
            (result.funnel.cohort ? (
              <FunnelCohortResults data={{ ...result.funnel, cohort: result.funnel.cohort }} />
            ) : (
              <FunnelPreview data={result.funnel} />
            ))}
          {result.retention &&
            (result.retention.comparison ? (
              <RetentionComparisonResults comparison={result.retention.comparison} />
            ) : (
              <>
                {result.retention.cohort && <TrendCohortCaption cohort={result.retention.cohort} />}
                <RetentionPreview data={result.retention} />
              </>
            ))}
        </>
      )}
    </>
  );
}

function TrendPreview({ series, settings }: { series: EventSeries; settings: TrendSettings }) {
  if (series.points.length === 0) {
    return <p className="text-sm text-muted-foreground">No events in this range.</p>;
  }
  const values = new Map(series.property_series?.map((line) => [line.value, line]));
  const selected = (settings.values ?? []).map(
    (value) => values.get(value) ?? { value, points: [] }
  );
  const metric =
    settings.metric === 'units' || settings.metric === 'cohort_percent' ? 'units' : 'events';
  const { buckets, chart } = trendChartData(series, metric, settings.property ?? '', selected);
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {trendMetricLabels[metric]} · {series.interval === 'week' ? 'Weekly' : 'Daily'}
        {settings.property && ' · ' + settings.property}
      </p>
      <TimeChart
        data={buckets.map((bucket) => ({ ...bucket, ...bucket.values }))}
        x="label"
        series={chart}
        kind={settings.property ? 'line' : 'area'}
        className="h-48"
      />
    </>
  );
}

function FunnelPreview({ data }: { data: FunnelResult }) {
  const final = data.steps.at(-1);
  if (!data.steps[0]?.units || !final) {
    return (
      <p className="text-sm text-muted-foreground">No one entered this funnel in this range.</p>
    );
  }
  return (
    <>
      <p className="text-sm">
        <strong className="text-lg tabular-nums">
          {percent.format(final.conversion_from_first)}
        </strong>{' '}
        completed the funnel
      </p>
      {data.truncated && <p className="text-xs text-muted-foreground">Partial result</p>}
      <ol className="grid gap-2 text-sm">
        {data.steps.map((step, index) => (
          <li key={index} className="grid gap-1">
            <div className="flex min-w-0 justify-between gap-2">
              <code className="min-w-0 break-all">{step.event}</code>
              <span className="tabular-nums">{count.format(step.units)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted" aria-hidden="true">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: 100 * step.conversion_from_first + '%' }}
              />
            </div>
            <FunnelStepTiming timing={step.timing} unit={data.unit} />
          </li>
        ))}
      </ol>
    </>
  );
}

function RetentionPreview({ data }: { data: RetentionResult }) {
  const { eligible, returned, rates } = data.overall;
  const unit = data.period === 'week' ? 'Week' : 'Day';
  if (!eligible.some((units) => units > 0)) {
    return (
      <p className="text-sm text-muted-foreground">No completed retention periods in this range.</p>
    );
  }
  const buckets = rates.map((rate, index) => ({
    label: unit + ' ' + (index + 1),
    rate: eligible[index] > 0 ? rate : null,
  }));
  return (
    <>
      {eligible[0] > 0 && (
        <p className="text-sm">
          <strong className="text-lg tabular-nums">{percent.format(rates[0])}</strong> returned in{' '}
          {unit.toLowerCase()} 1{' · '}
          {count.format(returned[0])} of {count.format(eligible[0])}
        </p>
      )}
      {data.truncated && <p className="text-xs text-muted-foreground">Partial result</p>}
      <TimeChart
        data={buckets}
        x="label"
        series={{ rate: { label: 'Retention rate', color: 'purple' } }}
        kind="line"
        format={(value) => percent.format(value)}
        className="h-40"
      />
    </>
  );
}
