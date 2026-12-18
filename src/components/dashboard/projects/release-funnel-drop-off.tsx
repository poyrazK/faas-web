import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError, errorMessage } from '@/lib/api/errors';
import {
  useCreateReleaseRecovery,
  useReleaseFunnelDropOff,
  useReleaseFunnelDropOffAccounts,
  type FunnelPeriodComparison,
  type FunnelReleaseComparisonEvidence,
  type ReleaseFunnelDropOffAccountQuery,
  type ReleaseFunnelDropOffComparison,
  type ReleaseFunnelDropOffQuery,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults } from './account-drilldown-results';
import { FunnelAccountTimeline } from './funnel-accounts';
import { funnelSegmentLabel } from './funnel-period-segments';
import { reportField } from './product-report-controls';
import { dropOffPathLabel } from './saved-account-cohort-details';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const signedPoints = new Intl.NumberFormat(undefined, {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 1,
});
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const periods = { before: 'Before release', after: 'After release' } as const;
type Period = keyof typeof periods;
type PathSelection = { period: Period; event: string; accounts: number };

function firstStep({ current, previous }: FunnelPeriodComparison) {
  let selected = 1;
  let largestDrop = 0;
  for (let index = 1; index < current.steps.length; index++) {
    const before = previous.steps[index];
    const after = current.steps[index];
    if (!previous.steps[index - 1]?.units || !current.steps[index - 1]?.units || !before) continue;
    const drop = before.conversion_from_previous - after.conversion_from_previous;
    if (drop > largestDrop) {
      selected = index;
      largestDrop = drop;
    }
  }
  return selected;
}

export function InvestigateReleaseDropOff({
  scope,
  review,
  reportName,
  evidence,
  onRecovery,
}: {
  scope: Scope;
  review: string;
  reportName: string;
  evidence: FunnelReleaseComparisonEvidence;
  onRecovery: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (
    evidence.comparison.current.unit !== 'customer' ||
    evidence.comparison.current.steps.length < 2
  ) {
    return null;
  }
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Investigate drop-offs
      </Button>
      {open && (
        <ReleaseDropOffDrawer
          scope={scope}
          review={review}
          reportName={reportName}
          evidence={evidence}
          onRecovery={(id) => {
            setOpen(false);
            onRecovery(id);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ReleaseDropOffDrawer({
  scope,
  review,
  reportName,
  evidence,
  onClose,
  onRecovery,
}: {
  scope: Scope;
  review: string;
  reportName: string;
  evidence: FunnelReleaseComparisonEvidence;
  onClose: () => void;
  onRecovery: (id: string) => void;
}) {
  const { comparison } = evidence;
  const steps = comparison.current.steps;
  const [step, setStep] = useState(() => firstStep(comparison));
  const [segmentIndex, setSegmentIndex] = useState<number>();
  const [selection, setSelection] = useState<PathSelection>();
  const request = { step, segment_index: segmentIndex };
  const result = useReleaseFunnelDropOff(scope, review, request);

  return (
    <Modal
      open
      placement="right"
      width="max-w-4xl"
      title="Investigate drop-offs"
      description={reportName}
      onClose={onClose}
    >
      <div className="grid min-w-0 gap-4">
        {selection ? (
          <ReleaseDropOffAccounts
            key={JSON.stringify(selection)}
            scope={scope}
            review={review}
            request={request}
            selection={selection}
            onBack={() => setSelection(undefined)}
            onRecovery={onRecovery}
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={reportField}>
                Funnel step
                <Select value={step} onChange={(event) => setStep(Number(event.target.value))}>
                  {steps.slice(0, -1).map((from, index) => (
                    <option key={index} value={index + 1}>
                      {index + 1}. {from.event} → {steps[index + 1].event}
                    </option>
                  ))}
                </Select>
              </label>
              {comparison.segments && comparison.segments.rows.length > 0 && (
                <label className={reportField}>
                  Entry segment by {comparison.segments.property}
                  <Select
                    value={segmentIndex ?? ''}
                    onChange={(event) =>
                      setSegmentIndex(
                        event.target.value === '' ? undefined : Number(event.target.value)
                      )
                    }
                  >
                    <option value="">All segments</option>
                    {comparison.segments.rows.map(({ filter }, index) => (
                      <option key={index} value={index}>
                        {funnelSegmentLabel(filter)}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              First event after <code className="break-all">{steps[step - 1].event}</code> for
              accounts that missed <code className="break-all">{steps[step].event}</code> within
              their conversion window.
            </p>
            {result.isPending && <LoadingState message="Comparing drop-off paths…" />}
            {result.isError && (
              <ErrorState error={result.error} onRetry={() => void result.refetch()} />
            )}
            {result.isSuccess && (
              <ReleaseDropOffTable result={result.data} onSelect={setSelection} />
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function ReleaseDropOffTable({
  result,
  onSelect,
}: {
  result: ReleaseFunnelDropOffComparison;
  onSelect: (selection: PathSelection) => void;
}) {
  const sides: Period[] = ['before', 'after'];
  const partial = result.before.truncated || result.after.truncated;
  const paths = new Map<string, Record<Period, number>>([['', { before: 0, after: 0 }]]);
  for (const side of sides) {
    for (const { event, accounts } of result[side].paths) {
      const path = paths.get(event) ?? { before: 0, after: 0 };
      path[side] = accounts;
      paths.set(event, path);
    }
  }
  const rows = [...paths.entries()].sort(
    (a, b) => b[1].before + b[1].after - (a[1].before + a[1].after) || a[0].localeCompare(b[0])
  );
  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-xs text-muted-foreground">
        Analyzed from retained events on{' '}
        <time dateTime={result.analyzed_at}>{date.format(new Date(result.analyzed_at))} UTC</time>.
      </p>
      {partial && (
        <p role="status" className="text-sm text-muted-foreground">
          An analytics limit was reached. Counts and shares describe the included accounts.
        </p>
      )}
      {result.before.total === 0 && result.after.total === 0 ? (
        <p className="text-sm">No drop-offs were found in the available events.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm tabular-nums">
            <caption className="sr-only">Drop-off paths before and after the release</caption>
            <thead className="bg-muted/40 text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Next event
                </th>
                {sides.map((side) => (
                  <th
                    key={side}
                    scope="col"
                    className="whitespace-nowrap px-3 py-2 text-right font-medium"
                  >
                    {periods[side]}
                    <span className="block text-xs font-normal">
                      {count.format(result[side].total)} drop-offs
                    </span>
                  </th>
                ))}
                <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                  Share change
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([event, path]) => {
                const rateBefore = result.before.total
                  ? path.before / result.before.total
                  : undefined;
                const rateAfter = result.after.total ? path.after / result.after.total : undefined;
                const label = dropOffPathLabel(event);
                return (
                  <tr key={event} className="border-t border-border">
                    <th scope="row" className="break-all px-3 py-2 font-medium">
                      {label}
                    </th>
                    {sides.map((side) => {
                      const accounts = path[side];
                      const rate = side === 'before' ? rateBefore : rateAfter;
                      const value =
                        rate === undefined
                          ? '—'
                          : `${count.format(accounts)} · ${percent.format(rate)}`;
                      return (
                        <td key={side} className="whitespace-nowrap px-3 py-2 text-right">
                          {accounts > 0 ? (
                            <button
                              type="button"
                              aria-label={`View ${periods[side].toLowerCase()} accounts for ${label}`}
                              className="rounded-sm text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                              onClick={() => onSelect({ period: side, event, accounts })}
                            >
                              {value}
                            </button>
                          ) : (
                            value
                          )}
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {!partial && rateBefore !== undefined && rateAfter !== undefined
                        ? `${signedPoints.format(100 * (rateAfter - rateBefore))} pp`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReleaseDropOffAccounts({
  scope,
  review,
  request,
  selection,
  onBack,
  onRecovery,
}: {
  scope: Scope;
  review: string;
  request: ReleaseFunnelDropOffQuery;
  selection: PathSelection;
  onBack: () => void;
  onRecovery: (id: string) => void;
}) {
  const accountRequest: ReleaseFunnelDropOffAccountQuery = {
    ...request,
    period: selection.period,
    event: selection.event,
  };
  const query = useReleaseFunnelDropOffAccounts(scope, review, accountRequest);
  const available = query.data?.pages.at(-1);
  return (
    <AccountDrilldownResults
      activity={{
        scope,
        windowFor: (account, range) => {
          const from = account.events[0]?.at;
          return from ? { from, until: account.window_ends_at } : range;
        },
      }}
      query={query}
      expectedCount={selection.accounts}
      utc
      emptyMessage="No accounts match this path."
      controls={
        <div className="grid justify-items-start gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onBack}>
            Back to drop-off paths
          </Button>
          <h3 className="break-all text-sm font-medium">
            {periods[selection.period]} · {dropOffPathLabel(selection.event)}
          </h3>
          {selection.period === 'after' &&
            available &&
            available.total > 0 &&
            !available.truncated && (
              <CaptureRecoveryCohort
                scope={scope}
                review={review}
                request={request}
                selection={selection}
                accounts={available.total}
                refreshing={query.isFetching}
                onRecovery={onRecovery}
                onRefresh={() => void query.refetch()}
              />
            )}
        </div>
      }
      renderAccount={(account) => (
        <FunnelAccountTimeline
          account={account}
          asOf={query.data?.pages.at(-1)?.as_of ?? ''}
          missing
          showNextEvent
        />
      )}
    />
  );
}

function CaptureRecoveryCohort({
  scope,
  review,
  request,
  selection,
  accounts,
  refreshing,
  onRecovery,
  onRefresh,
}: {
  scope: Scope;
  review: string;
  request: ReleaseFunnelDropOffQuery;
  selection: PathSelection;
  accounts: number;
  refreshing: boolean;
  onRecovery: (id: string) => void;
  onRefresh: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const capture = useCreateReleaseRecovery(scope, review);
  if (!editing) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
        Track recovery
      </Button>
    );
  }
  const membershipChanged =
    capture.error instanceof ApiError &&
    capture.error.code === 'release_recovery_membership_changed';
  return (
    <form
      className="grid w-full gap-3 rounded-lg border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || refreshing || capture.isPending || membershipChanged) return;
        capture.mutate(
          { ...request, name: name.trim(), event: selection.event, expected_accounts: accounts },
          { onSuccess: (recovery) => onRecovery(recovery.id) }
        );
      }}
    >
      <label className={reportField}>
        Recovery cohort name
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={128}
          required
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Save {count.format(accounts)} matching accounts as a fixed cohort. You can choose the fix
        release later.
      </p>
      {capture.isError && (
        <p role="alert" className="text-sm text-status-critical">
          {errorMessage(capture.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          type="submit"
          disabled={!name.trim() || refreshing || membershipChanged}
          busy={capture.isPending}
        >
          Save recovery cohort
        </Button>
        {membershipChanged && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              capture.reset();
              onRefresh();
            }}
          >
            Refresh accounts
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={capture.isPending}
          onClick={() => {
            setEditing(false);
            capture.reset();
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
