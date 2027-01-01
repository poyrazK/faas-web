import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { PlanGated } from '@/components/dashboard/plan-gated';
import { Select } from '@/components/ui/field';
import { errorMessage } from '@/lib/api/errors';
import {
  useSavedAccountCohorts,
  type SavedAccountCohort,
  type Scope,
} from '@/lib/api/product-analytics';
import { reportPanel } from './product-report-controls';
import { retentionSegmentLabel } from './retention-regression-alert';

const statuses = {
  all: 'All statuses',
  target_missed: 'Target missed',
  open: 'Open',
  target_met: 'Target met',
  completed: 'Completed',
  unavailable: 'Result unavailable',
};
type Filter = keyof typeof statuses;
type Status = Exclude<Filter, 'all'>;

const count = new Intl.NumberFormat();
const rate = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const targetRate = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function followUpStatus(result: SavedAccountCohort['retention_follow_up_result']): Status {
  if (!result) return 'open';
  if (result.status === 'unavailable' || result.target_verdict === 'unavailable')
    return 'unavailable';
  return result.target_verdict ?? 'completed';
}

function priority(status: Status) {
  return status === 'target_missed' ? 0 : status === 'open' ? 1 : 2;
}

export function RetentionFollowUpInbox({ scope }: { scope: Scope }) {
  const cohorts = useSavedAccountCohorts(scope, true, true);
  const [filter, setFilter] = useState<Filter>('all');
  if (cohorts.isPending) return <LoadingState message="Loading retention follow-ups…" />;
  if (cohorts.isError && !cohorts.data) {
    return (
      <PlanGated error={cohorts.error} feature="Product analytics">
        <ErrorState error={cohorts.error} onRetry={() => void cohorts.refetch()} />
      </PlanGated>
    );
  }

  const rows = (cohorts.data?.cohorts ?? []).flatMap((cohort) => {
    const source = cohort.source.retention_follow_up;
    if (!source) return [];
    const result = cohort.retention_follow_up_result;
    const status = followUpStatus(result);
    const cutoff = result
      ? Date.parse(result.until)
      : Date.parse(source.alert_at) + source.follow_up_days * 86_400_000;
    return [{ cohort, source, result, status, cutoff }];
  });
  const visible = rows
    .filter(
      ({ status }) =>
        filter === 'all' ||
        filter === status ||
        (filter === 'completed' && (status === 'target_met' || status === 'target_missed'))
    )
    .sort(
      (a, b) =>
        priority(a.status) - priority(b.status) ||
        (a.status === 'open' ? a.cutoff - b.cutoff : b.cutoff - a.cutoff) ||
        a.cohort.name.localeCompare(b.cohort.name)
    );
  const retentionSearch = {
    tab: 'analytics',
    analyticsView: 'retention',
    env: scope.environment === 'production' ? undefined : scope.environment,
    analyticsOrg: scope.organization,
    analyticsAccount: scope.organization ? undefined : scope.accountId,
  } as const;
  return (
    <section className={reportPanel} aria-label="Retention follow-ups inbox">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold">Retention follow-ups</h2>
        {rows.length > 0 && (
          <label className="grid gap-1 text-sm font-medium">
            Status
            <Select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}>
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      {cohorts.isError && (
        <p role="alert" className="text-sm text-status-critical">
          {errorMessage(cohorts.error)}
        </p>
      )}
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {rows.length === 0
            ? 'No retention follow-ups in this environment.'
            : 'No follow-ups match this status.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table
            aria-label="Retention follow-ups"
            className="w-full text-left text-sm tabular-nums"
          >
            <thead className="bg-muted/40">
              <tr>
                <th scope="col" className="px-3 py-2">
                  Cohort
                </th>
                <th scope="col" className="px-3 py-2">
                  Report and segment
                </th>
                <th scope="col" className="px-3 py-2">
                  Cutoff (UTC)
                </th>
                <th scope="col" className="px-3 py-2">
                  Returns
                </th>
                <th scope="col" className="px-3 py-2">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map(({ cohort, source, result, status, cutoff }) => {
                const target = result?.target_return_rate_bps ?? source.target_return_rate_bps;
                return (
                  <tr key={cohort.id} className="align-top">
                    <th scope="row" className="break-words px-3 py-2.5 font-medium">
                      <Link
                        className="text-brand hover:underline"
                        to="/dashboard/projects/$projectSlug"
                        params={{ projectSlug: scope.slug }}
                        search={{ ...retentionSearch, retentionCohort: cohort.id }}
                      >
                        {cohort.name}
                      </Link>
                    </th>
                    <td className="break-words px-3 py-2.5">
                      <span className="block">{source.report_name || source.report_key}</span>
                      <span className="block text-xs text-muted-foreground">
                        {source.segment_property} ·{' '}
                        {retentionSegmentLabel({
                          kind: source.segment_kind,
                          value: source.segment_value,
                        })}
                      </span>
                      {cohort.retention_alert_available === false ? (
                        <span className="block text-xs text-muted-foreground">
                          Source alert unavailable
                        </span>
                      ) : (
                        <Link
                          className="text-xs text-brand hover:underline"
                          to="/dashboard/projects/$projectSlug"
                          params={{ projectSlug: scope.slug }}
                          search={{
                            ...retentionSearch,
                            report: source.report_key,
                            retentionAlert: source.alert_id,
                          }}
                          aria-label={'Open source alert for ' + cohort.name}
                        >
                          Source alert
                        </Link>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <time dateTime={new Date(cutoff).toISOString()}>{date.format(cutoff)}</time>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {result?.returned === undefined ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <>
                          {count.format(result.returned)} / {count.format(result.accounts)}
                          {result.accounts > 0 && (
                            <span className="block text-xs text-muted-foreground">
                              {rate.format(result.returned / result.accounts)}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={
                          status === 'target_missed'
                            ? 'font-medium text-status-critical'
                            : 'font-medium'
                        }
                      >
                        {status === 'open' && cutoff <= cohorts.dataUpdatedAt
                          ? 'Awaiting closeout'
                          : statuses[status]}
                      </span>
                      {target !== undefined && (
                        <span className="block text-xs text-muted-foreground">
                          {targetRate.format(target / 10_000)} target
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
