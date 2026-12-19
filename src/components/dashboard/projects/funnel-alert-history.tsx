import { useId } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import {
  useSavedFunnelAlert,
  useSavedFunnelAlertHistory,
  type FunnelAlertHistoryEntry,
  type Scope,
} from '@/lib/api/product-analytics';
import { FunnelPeriodResults } from './funnel-period-results';
import { FunnelAlertReleaseTimeline } from './funnel-alert-release-timeline';
import { reportPanel } from './product-report-controls';
import { TrendFilterList } from './trend-property-filters';

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});
const points = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 });
const signed = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const linkStyle =
  'rounded-sm font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand';

const transition = (entry: FunnelAlertHistoryEntry) =>
  entry.transition === 'fired' ? 'Alert fired' : 'Alert recovered';

function AlertTime({ entry }: { entry: FunnelAlertHistoryEntry }) {
  return <time dateTime={entry.occurred_at}>{date.format(new Date(entry.occurred_at))} UTC</time>;
}

export function FunnelAlertHistory({
  scope,
  report,
  selected,
}: {
  scope: Scope;
  report: string;
  selected?: string;
}) {
  const title = useId();
  const history = useSavedFunnelAlertHistory(scope, report);
  const entries = history.data?.pages.flatMap((page) => page.entries) ?? [];
  return (
    <section className={reportPanel} aria-labelledby={title}>
      <h2 id={title} className="font-semibold">
        Alert history
      </h2>
      {history.isPending && <p className="text-sm text-muted-foreground">Loading alert history…</p>}
      {history.isError && (
        <ErrorState
          error={history.error}
          onRetry={() =>
            void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())
          }
        />
      )}
      {history.isSuccess && entries.length === 0 && (
        <p className="text-sm text-muted-foreground">No funnel regression alerts recorded yet.</p>
      )}
      {entries.length > 0 && (
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm"
            >
              <Link
                to="/dashboard/projects/$projectSlug"
                params={{ projectSlug: scope.slug }}
                search={(current) => ({
                  ...current,
                  tab: 'analytics',
                  report,
                  analyticsOrg: scope.organization,
                  analyticsAccount: scope.organization ? undefined : scope.accountId,
                  funnelAlert: entry.id,
                  funnelPeriods: undefined,
                })}
                className={`grid gap-1 ${linkStyle}`}
                aria-current={selected === entry.id ? 'page' : undefined}
              >
                <span>{transition(entry)}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  <AlertTime entry={entry} />
                </span>
              </Link>
              <span className="tabular-nums text-muted-foreground">
                {signed.format(-100 * entry.drop)} pp conversion
              </span>
            </li>
          ))}
        </ul>
      )}
      {history.hasNextPage && !history.isFetchNextPageError && (
        <Button
          size="sm"
          variant="outline"
          className="w-fit"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          {history.isFetchingNextPage ? 'Loading…' : 'Load older alerts'}
        </Button>
      )}
    </section>
  );
}

export function FunnelAlertSnapshotView({
  scope,
  report,
  alertId,
}: {
  scope: Scope;
  report: string;
  alertId: string;
}) {
  const snapshot = useSavedFunnelAlert(scope, report, alertId);
  const alert = snapshot.data;
  return (
    <section aria-label="Saved funnel comparison" className={reportPanel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{alert?.report_name || 'Saved funnel comparison'}</h2>
        <Link
          to="/dashboard/projects/$projectSlug"
          params={{ projectSlug: scope.slug }}
          search={(current) => ({ ...current, funnelAlert: undefined })}
          className={`text-sm ${linkStyle}`}
        >
          Back to funnel
        </Link>
      </div>
      {snapshot.isPending && <LoadingState message="Loading saved comparison…" />}
      {snapshot.isError && (
        <ErrorState error={snapshot.error} onRetry={() => void snapshot.refetch()} />
      )}
      {alert && (
        <>
          <p className="text-sm text-muted-foreground">
            {transition(alert)} · <AlertTime entry={alert} />
          </p>
          <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Current conversion</dt>
              <dd className="font-medium tabular-nums">
                {percent.format(alert.comparison.current.steps.at(-1)?.conversion_from_first ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Previous conversion</dt>
              <dd className="font-medium tabular-nums">
                {percent.format(alert.comparison.previous.steps.at(-1)?.conversion_from_first ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Conversion change</dt>
              <dd className="font-medium tabular-nums">{signed.format(-100 * alert.drop)} pp</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Alert threshold</dt>
              <dd className="font-medium tabular-nums">
                {points.format(100 * alert.alert.threshold)} pp drop
              </dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">
            {count.format(alert.comparison.range_days)} days per period ·{' '}
            {alert.comparison.current.window} conversion window
            {alert.alert.min_entrants !== undefined &&
              ` · At least ${count.format(alert.alert.min_entrants)} entrants per period`}
          </p>
          <FunnelPeriodResults
            scope={scope}
            data={alert.comparison}
            query={alert.funnel}
            showAccounts={false}
          />
          {alert.release_timeline && (
            <FunnelAlertReleaseTimeline
              key={alert.id}
              scope={scope}
              report={report}
              alert={alert}
              timeline={alert.release_timeline}
            />
          )}
          {alert.funnel.steps.some((step) => step.where && Object.keys(step.where).length > 0) && (
            <div className="grid gap-2">
              <h3 className="text-sm font-semibold">Step filters</h3>
              <ol className="grid gap-2 text-sm">
                {alert.funnel.steps.map(({ event, where }, index) =>
                  where && Object.keys(where).length > 0 ? (
                    <li key={index} className="grid gap-1">
                      <span>
                        Step {index + 1} · <code>{event}</code>
                      </span>
                      <TrendFilterList filters={where} />
                    </li>
                  ) : null
                )}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  );
}
