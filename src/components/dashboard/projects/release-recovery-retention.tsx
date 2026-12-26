import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { Select } from '@/components/ui/field';
import {
  useFixRetentionSnapshot,
  useReleaseRecoveryValidationRetention,
  useSaveFixRetentionSnapshot,
  type FixRetentionDays,
  type FixRetentionEvidence,
  type FixRetentionSnapshot,
  type FixRetentionSource,
  type Scope,
} from '@/lib/api/product-analytics';
import { DrilldownAccountLabel } from './account-drilldown-results';
import { shortId } from './environment-words';
import { FixRetentionTarget } from './fix-retention-target';
import { funnelSegmentLabel } from './funnel-period-segments';
import { PinAnalyticsDashboardCard } from './pin-analytics-dashboard-card';
import { reportField, reportPanel } from './product-report-controls';
import { dropOffPathLabel } from './saved-account-cohort-details';

const followUpDays = [1, 3, 7] as const;
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const points = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const utc = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function ReleaseRecoveryRetention({
  scope,
  source,
  shareUrl,
  onSaved,
  onNew,
}: {
  scope: Scope;
  source: FixRetentionSource;
  shareUrl?: string;
  onSaved: (days: FixRetentionDays) => void;
  onNew: () => void;
}) {
  return (
    <section className={reportPanel} aria-label="Before and after fix retention">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Before and after fix retention</h2>
        <div className="flex flex-wrap items-center gap-2">
          {shareUrl && (
            <CopyIconButton text={shareUrl} label="saved fix retention comparison link" />
          )}
          <Button variant="outline" size="sm" onClick={onNew}>
            New retention report
          </Button>
        </div>
      </div>
      <Link
        className="w-fit text-sm text-brand hover:underline"
        to="/dashboard/projects/$projectSlug"
        params={{ projectSlug: scope.slug }}
        search={{
          tab: 'analytics',
          analyticsView: 'release-reviews',
          report: source.review,
          releaseRecovery: source.recovery,
          env: scope.environment === 'production' ? undefined : scope.environment,
          analyticsOrg: scope.organization,
          analyticsAccount: scope.organization ? undefined : scope.accountId,
        }}
      >
        Open source recovery report
      </Link>
      {source.savedDays ? (
        <SavedReleaseRecoveryRetention scope={scope} source={source} days={source.savedDays} />
      ) : (
        <LiveReleaseRecoveryRetention scope={scope} source={source} onSaved={onSaved} />
      )}
    </section>
  );
}

function SavedReleaseRecoveryRetention({
  scope,
  source,
  days,
}: {
  scope: Scope;
  source: FixRetentionSource;
  days: FixRetentionDays;
}) {
  const query = useFixRetentionSnapshot(scope, source, days);
  if (query.isPending) return <LoadingState message="Loading saved fix retention comparison…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const result = query.data;
  return (
    <>
      <p className="text-sm font-medium">
        Saved {days}-day comparison · Captured{' '}
        <time dateTime={result.captured_at}>{utc.format(new Date(result.captured_at))} UTC</time>
      </p>
      <PinAnalyticsDashboardCard
        scope={scope}
        card={{
          fix_retention: {
            review: source.review,
            recovery: source.recovery,
            activation: source.activation,
            segment: source.segment,
            follow_up_days: days,
          },
        }}
      />
      <ReleaseRecoveryRetentionResults result={result} activation={source.activation} />
      <p className="text-sm text-muted-foreground">{overlapLabel(result.overlap)}</p>
    </>
  );
}

function LiveReleaseRecoveryRetention({
  scope,
  source,
  onSaved,
}: {
  scope: Scope;
  source: FixRetentionSource;
  onSaved: (days: FixRetentionDays) => void;
}) {
  const [days, setDays] = useState<FixRetentionDays>(7);
  const query = useReleaseRecoveryValidationRetention(scope, source, days);
  const save = useSaveFixRetentionSnapshot(scope, source);
  const result = query.data?.pages[0];
  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <label className={reportField}>
          Follow-up duration
          <Select
            value={days}
            disabled={save.isPending}
            onChange={(event) => {
              save.reset();
              setDays(followUpDays.find((days) => String(days) === event.target.value) ?? 7);
            }}
          >
            {followUpDays.map((days) => (
              <option key={days} value={days}>
                {days === 1 ? '1 day' : `${days} days`}
              </option>
            ))}
          </Select>
        </label>
        <Button
          size="sm"
          variant="outline"
          disabled={query.isFetching || save.isPending}
          onClick={() => {
            save.reset();
            void query.refetch();
          }}
        >
          Refresh comparison
        </Button>
        {result?.captured_at && (
          <Button size="sm" variant="outline" onClick={() => onSaved(days)}>
            {result.saved_baseline_differs
              ? 'Open original saved comparison'
              : 'Open saved comparison'}
          </Button>
        )}
        {result?.save_hash && !query.isError && (
          <Button
            size="sm"
            busy={save.isPending}
            disabled={query.isFetching}
            onClick={() => {
              if (result.save_hash) {
                save.mutate(
                  { days, save_hash: result.save_hash, as_of: result.as_of },
                  {
                    onSuccess: () => onSaved(days),
                  }
                );
              }
            }}
          >
            Save comparison
          </Button>
        )}
      </div>
      {query.isPending && <LoadingState message="Comparing fix retention…" />}
      {query.isError && !query.isFetchNextPageError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {save.isError && <ErrorState error={save.error} />}
      {result && <ReleaseRecoveryRetentionResults result={result} activation={source.activation} />}
      {result &&
        (result.overlap > 0 ? (
          <details className="grid gap-2 rounded-lg border border-border p-3 text-sm">
            <summary className="cursor-pointer font-medium">{overlapLabel(result.overlap)}</summary>
            <ul className="mt-2 divide-y divide-border">
              {query.data?.pages
                .flatMap((page) => page.overlap_accounts)
                .map((account) => (
                  <li key={account.customer_id} className="py-2">
                    <DrilldownAccountLabel account={account} />
                  </li>
                ))}
            </ul>
            {query.isFetchNextPageError && (
              <ErrorState error={query.error} onRetry={() => void query.fetchNextPage()} />
            )}
            {query.hasNextPage && !query.isFetchNextPageError && (
              <Button
                variant="outline"
                size="sm"
                disabled={query.isFetching}
                onClick={() => void query.fetchNextPage()}
              >
                Load more accounts
              </Button>
            )}
          </details>
        ) : (
          <p className="text-sm text-muted-foreground">No accounts appear in both groups.</p>
        ))}
    </>
  );
}

function overlapLabel(overlap: number) {
  return `${count.format(overlap)} ${overlap === 1 ? 'account appears' : 'accounts appear'} in both groups`;
}

function ReleaseRecoveryRetentionResults({
  result,
  activation,
}: {
  result: FixRetentionEvidence & Pick<FixRetentionSnapshot, 'target' | 'assessment'>;
  activation: string;
}) {
  const { before, after, gap_pp, path, segment } = result;
  const fix = result.release_id ?? activation;
  const pending = before.affected + after.affected - before.eligible - after.eligible;
  return (
    <div className="grid min-w-0 gap-3" aria-live="polite">
      <p className="break-words text-sm text-muted-foreground">
        {result.release_id ? 'Fix release' : 'Fix activation'}{' '}
        <code title={fix}>{shortId(fix)}</code> · <code>{segment.property}</code> ·{' '}
        {funnelSegmentLabel(segment)}
      </p>
      <div className="grid gap-1 break-words text-sm">
        <p>
          Drop-off path <code>{dropOffPathLabel(path)}</code>
        </p>
        <p>
          Return event <code>{result.return.event}</code>
        </p>
        {Object.entries(result.return.where ?? {}).map(([key, value]) => (
          <p key={key} className="text-xs text-muted-foreground">
            Matching {key} = {value}
          </p>
        ))}
        <p className="text-xs text-muted-foreground">
          Follow-up starts at the next event on the drop-off path. For accounts with no next event,
          it starts when the original conversion window closes. Only accounts with a full follow-up
          window count toward the return rate.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table
          aria-label="Fix retention comparison"
          className="w-full text-left text-sm tabular-nums"
        >
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Funnel entry window
              </th>
              <th scope="col" className="px-3 py-2">
                Affected
              </th>
              <th scope="col" className="px-3 py-2">
                Returned / eligible
              </th>
              <th scope="col" className="px-3 py-2">
                Return rate
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(['before', 'after'] as const).map((group) => {
              const { from, until, affected, eligible, returned, rate } = result[group];
              return (
                <tr key={group} className="align-top">
                  <th scope="row" className="px-3 py-2 font-medium">
                    {group === 'before'
                      ? result.full_pre_fix_baseline
                        ? 'Fully pre-fix baseline'
                        : 'Before fix'
                      : 'After fix'}
                    <span className="block text-xs font-normal text-muted-foreground">
                      <time dateTime={from}>{utc.format(new Date(from))}</time> –{' '}
                      <time dateTime={until}>{utc.format(new Date(until))}</time> UTC
                    </span>
                  </th>
                  <td className="whitespace-nowrap px-3 py-2">{count.format(affected)}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {count.format(returned)} / {count.format(eligible)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {rate === undefined
                      ? affected
                        ? 'Pending'
                        : 'No affected accounts'
                      : percent.format(rate)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {result.full_pre_fix_baseline && (
        <p className="text-sm text-muted-foreground">
          The baseline uses an earlier entry window so all baseline follow-up finishes before the
          fix activates.
        </p>
      )}
      {result.target && (
        <FixRetentionTarget target={result.target} assessment={result.assessment} showObserved />
      )}
      {!result.target && gap_pp !== undefined && (
        <p className="text-sm">
          After minus before <strong>{points.format(gap_pp)} pp</strong>
        </p>
      )}
      {pending > 0 && (
        <p className="text-sm text-muted-foreground">
          The gap will be available after both groups finish follow-up, when both have a return
          rate.
        </p>
      )}
      {result.before_crosses_fix && (
        <p className="text-sm text-muted-foreground">
          Some before-fix accounts had follow-up that extended to or past the fix activation.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        As of <time dateTime={result.as_of}>{utc.format(new Date(result.as_of))} UTC</time>
      </p>
    </div>
  );
}
