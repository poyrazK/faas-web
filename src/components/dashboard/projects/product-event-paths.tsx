import { useId, useState } from 'react';
import { NavArrowRight } from 'iconoir-react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { PlanGated } from '@/components/dashboard/plan-gated';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import {
  useEventPathAccounts,
  useEventPaths,
  useProductEvents,
  type EventPathAccount,
  type EventPathBranch,
  type EventPathsRequest,
  type EventPathsResult,
  type Scope,
} from '@/lib/api/product-analytics';
import { cn } from '@/lib/utils';
import { AccountDrilldownResults, DrilldownAccountLabel } from './account-drilldown-results';
import { eventNamePattern, reportField, reportPanel } from './product-report-controls';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const lookbacks = [
  { hours: 1, label: 'Last hour' },
  { hours: 24, label: 'Last 24 hours' },
  { hours: 168, label: 'Last 7 days' },
  { hours: 672, label: 'Last 28 days' },
];
const stepLabels = ['First follow-up', 'Second follow-up', 'Third follow-up'];
const stoppedLabel = 'No further event';

type AccountSelection = { prefix: string[]; terminal: boolean; accounts: number };

export function ProductEventPaths({ scope }: { scope: Scope }) {
  const eventListId = useId();
  const catalog = useProductEvents(scope);
  const [selection, setSelection] = useState<string>();
  const [hours, setHours] = useState(168);
  const [request, setRequest] = useState<EventPathsRequest | null>(null);
  const query = useEventPaths(scope, request);
  const event = selection ?? catalog.data?.events[0]?.name ?? '';
  if (catalog.isPending) return <LoadingState message="Loading product events…" />;
  if (catalog.isError) {
    return (
      <PlanGated error={catalog.error} feature="Product analytics">
        <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      </PlanGated>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className={reportPanel} aria-label="Event paths">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="font-semibold">Event paths</h2>
          <p className="text-sm text-muted-foreground">
            Follow up to three events within 30 minutes of each account’s first match in the
            lookback.
          </p>
        </div>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(submit) => {
            submit.preventDefault();
            const now = Date.now();
            setRequest({
              event,
              from: new Date(now - hours * 3_600_000).toISOString(),
              until: new Date(now).toISOString(),
            });
          }}
        >
          <label className={cn(reportField, 'w-full sm:max-w-72')}>
            Starting event
            <Input
              value={event}
              required
              pattern={eventNamePattern}
              maxLength={64}
              list={eventListId}
              placeholder="export_started"
              onChange={(change) => {
                setSelection(change.target.value);
                setRequest(null);
              }}
            />
            <datalist id={eventListId}>
              {catalog.data.events.map(({ name }) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <label className={reportField}>
            Lookback
            <Select
              value={hours}
              onChange={(change) => {
                setHours(Number(change.target.value));
                setRequest(null);
              }}
            >
              {lookbacks.map(({ hours, label }) => (
                <option value={hours} key={hours}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <Button type="submit" size="sm" busy={query.isFetching} disabled={!event}>
            Run paths
          </Button>
        </form>
      </section>
      {request && query.isPending && <LoadingState message="Finding event paths…" />}
      {request && query.isError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {query.data && (
        <PathResults
          key={query.data.query.event + '/' + query.data.query.until}
          scope={scope}
          report={query.data}
        />
      )}
    </div>
  );
}

function pathColumns(root: EventPathBranch, selected: string[]) {
  const columns: { parent: EventPathBranch; prefix: string[]; active?: string }[] = [];
  let parent = root;
  let prefix: string[] = [];
  for (let index = 0; index < stepLabels.length; index++) {
    if (!parent.children.length && !parent.stopped_accounts && !parent.other_accounts) break;
    const next =
      parent.children.find(({ event }) => event === selected[index]) ?? parent.children[0];
    columns.push({ parent, prefix, active: next?.event });
    if (!next) break;
    parent = next;
    prefix = [...prefix, next.event];
  }
  return columns;
}

function PathResults({ scope, report }: { scope: Scope; report: EventPathsResult }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [accountSelection, setAccountSelection] = useState<AccountSelection>();
  const { root, query } = report;
  const columns = pathColumns(root, selected);
  return (
    <section className={reportPanel} aria-label="Path results">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="break-all font-semibold">After {root.event}</h3>
          <p className="text-xs text-muted-foreground">
            <time dateTime={query.from}>{date.format(new Date(query.from))}</time> –{' '}
            <time dateTime={query.until}>{date.format(new Date(query.until))}</time> UTC
          </p>
        </div>
        {root.accounts > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setAccountSelection({ prefix: [], terminal: false, accounts: root.accounts })
            }
          >
            View {count.format(root.accounts)} {root.accounts === 1 ? 'account' : 'accounts'}
          </Button>
        )}
      </div>
      {report.open_windows > 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {count.format(report.open_windows)}{' '}
          {report.open_windows === 1 ? 'account still has' : 'accounts still have'} an open
          30-minute window.
        </p>
      )}
      {root.accounts === 0 ? (
        <p className="text-sm text-muted-foreground">
          {report.open_windows
            ? 'No accounts have a completed window in this range.'
            : 'No accounts tracked the starting event in this range.'}
        </p>
      ) : (
        <div
          className={cn(
            'grid min-w-0 items-start gap-3',
            columns.length === 2 && 'lg:grid-cols-2',
            columns.length === 3 && 'lg:grid-cols-3'
          )}
        >
          {columns.map(({ parent, prefix, active }, index) => (
            <PathColumn
              key={index}
              parent={parent}
              prefix={prefix}
              active={active}
              index={index}
              onFollow={setSelected}
              onAccounts={setAccountSelection}
            />
          ))}
        </div>
      )}
      {accountSelection && (
        <PathAccountsDrawer
          scope={scope}
          query={query}
          selection={accountSelection}
          onClose={() => setAccountSelection(undefined)}
        />
      )}
    </section>
  );
}

function PathColumn({
  parent,
  prefix,
  active,
  index,
  onFollow,
  onAccounts,
}: {
  parent: EventPathBranch;
  prefix: string[];
  active?: string;
  index: number;
  onFollow: (prefix: string[]) => void;
  onAccounts: (selection: AccountSelection) => void;
}) {
  const rows = parent.children.map((child) => ({
    label: child.event,
    accounts: child.accounts,
    prefix: [...prefix, child.event],
    terminal: false,
  }));
  if (parent.stopped_accounts > 0) {
    rows.push({ label: stoppedLabel, accounts: parent.stopped_accounts, prefix, terminal: true });
  }
  rows.sort((a, b) => b.accounts - a.accounts);
  return (
    <section
      className="min-w-0 space-y-3 rounded-xl border border-border p-3"
      aria-label={stepLabels[index]}
    >
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-1">
        <h4 className="text-sm font-semibold">{stepLabels[index]}</h4>
        <span className="text-xs text-muted-foreground">
          {count.format(parent.accounts)} from previous step
        </span>
      </header>
      <ol className="flex flex-col gap-2">
        {rows.map((row) => {
          const followable = !row.terminal && index < stepLabels.length - 1;
          const picked = followable && row.label === active;
          const ratio = row.accounts / parent.accounts;
          return (
            <li
              key={row.label}
              className={cn(
                'min-w-0 space-y-2 rounded-md border p-2',
                picked ? 'border-brand/40 bg-brand/5' : 'border-border'
              )}
            >
              <div className="flex min-w-0 items-start justify-between gap-2">
                {followable ? (
                  <button
                    type="button"
                    aria-label={'Follow ' + row.label}
                    aria-pressed={picked}
                    onClick={() => onFollow(row.prefix)}
                    className="flex min-w-0 items-center gap-1 rounded-sm text-left text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <code className="break-all">{row.label}</code>
                    <NavArrowRight
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                ) : row.terminal ? (
                  <span className="text-sm text-muted-foreground">{row.label}</span>
                ) : (
                  <code className="min-w-0 break-all text-sm">{row.label}</code>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-label={
                    row.terminal
                      ? 'View accounts that stopped after ' + parent.event
                      : 'View accounts for ' + row.label
                  }
                  onClick={() => onAccounts(row)}
                  className="tabular-nums text-brand"
                >
                  View {count.format(row.accounts)}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <div
                    className={cn(
                      'h-full rounded-full',
                      row.terminal ? 'bg-muted-foreground/60' : 'bg-brand'
                    )}
                    style={{ width: 100 * ratio + '%' }}
                  />
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {percent.format(ratio)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {parent.other_accounts > 0 && (
        <p className="text-xs text-muted-foreground">
          {count.format(parent.other_accounts)}{' '}
          {parent.other_accounts === 1 ? 'account followed' : 'accounts followed'} other next
          events.
        </p>
      )}
    </section>
  );
}

function PathAccountsDrawer({
  scope,
  query,
  selection,
  onClose,
}: {
  scope: Scope;
  query: EventPathsRequest;
  selection: AccountSelection;
  onClose: () => void;
}) {
  const accounts = useEventPathAccounts(scope, {
    query,
    prefix: selection.prefix,
    ...(selection.terminal ? { terminal: true } : {}),
  });
  const names = [query.event, ...selection.prefix, ...(selection.terminal ? [stoppedLabel] : [])];
  return (
    <Modal open placement="right" title="Accounts on this path" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="break-all text-sm text-muted-foreground">{names.join(' → ')}</p>
        <AccountDrilldownResults
          activity={{ scope }}
          query={accounts}
          expectedCount={selection.accounts}
          utc
          emptyMessage="No accounts match this path."
          renderAccount={(account) => <PathAccountActivity account={account} />}
        />
      </div>
    </Modal>
  );
}

function PathAccountActivity({ account }: { account: EventPathAccount }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 text-sm">
      <DrilldownAccountLabel account={account} />
      <p className="text-xs text-muted-foreground">
        Started{' '}
        <time dateTime={account.started_at}>{date.format(new Date(account.started_at))}</time> UTC
      </p>
      <p className="break-all text-xs text-muted-foreground">
        {account.events.length ? account.events.join(' → ') : stoppedLabel}
      </p>
    </div>
  );
}
