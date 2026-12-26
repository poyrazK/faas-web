import { Modal } from '@/components/ui/modal';
import {
  useFunnelAccounts,
  type FunnelAccount,
  type FunnelAccountsRequest,
  type Scope,
} from '@/lib/api/product-analytics';

import {
  AccountDrilldownResults,
  DrilldownAccountLabel,
  drilldownAccountName,
} from './account-drilldown-results';
import { formatFunnelElapsed } from './funnel-step-timing';
const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });

export function FunnelAccountDrawer({
  scope,
  request,
  event,
  cohortName,
  expectedCount,
  onClose,
}: {
  scope: Scope;
  request: Omit<FunnelAccountsRequest, 'after'>;
  event: string;
  cohortName?: string;
  expectedCount: number;
  onClose: () => void;
}) {
  const query = useFunnelAccounts(scope, request);
  const latest = query.data?.pages.at(-1);
  const missing = request.outcome === 'missing_next';
  const timed = request.sort === 'slowest';
  const title = timed
    ? 'Slowest accounts reaching ' + event
    : missing
      ? 'Accounts missing ' + event
      : 'Accounts that reached ' + event;
  const availableFrom =
    latest && request.funnel.from && Date.parse(latest.from) > Date.parse(request.funnel.from);

  return (
    <Modal
      open
      title={cohortName ? `${title} · ${cohortName}` : title}
      description={
        timed
          ? `${request.funnel.steps[request.step - 2].event} to ${event} · Slowest first`
          : undefined
      }
      placement="right"
      onClose={onClose}
    >
      {availableFrom && (
        <p role="status" className="mb-3 text-sm text-muted-foreground">
          Account details cover the portion of the window still retained.
        </p>
      )}
      <AccountDrilldownResults
        activity={{
          scope,
          windowFor: (account, range) => {
            const from = account.events[0]?.at;
            const deadline = account.window_ends_at;
            const until =
              latest?.as_of && Date.parse(latest.as_of) < Date.parse(deadline)
                ? latest.as_of
                : deadline;
            return from && Date.parse(from) < Date.parse(until) ? { from, until } : range;
          },
        }}
        query={query}
        expectedCount={expectedCount}
        emptyMessage="No accounts match this step."
        renderAccount={(account) => (
          <FunnelAccountTimeline account={account} asOf={latest?.as_of ?? ''} missing={missing} />
        )}
      />
    </Modal>
  );
}

export function FunnelAccountTimeline({
  account,
  asOf,
  missing,
  showNextEvent = false,
}: {
  account: FunnelAccount;
  asOf: string;
  missing: boolean;
  showNextEvent?: boolean;
}) {
  const name = drilldownAccountName(account);
  const open = Date.parse(account.window_ends_at) > Date.parse(asOf);
  return (
    <details>
      <summary className="cursor-pointer px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-brand">
        <DrilldownAccountLabel account={account} />
        {account.elapsed_ms != null && (
          <span className="ml-2 text-xs text-muted-foreground tabular-nums">
            <span className="sr-only">Time from previous step </span>
            {formatFunnelElapsed(account.elapsed_ms)}
          </span>
        )}
        {missing && (
          <span className="ml-2 inline-block rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {open ? 'Window open' : 'Window ended'}
          </span>
        )}
      </summary>
      <div className="border-t border-border px-4 py-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <h3 className="text-sm font-medium text-foreground">Matched events</h3>
          {account.breakdown && (
            <span>{account.breakdown === '(none)' ? 'No breakdown value' : account.breakdown}</span>
          )}
        </div>
        <ol
          className="space-y-3 border-l border-border pl-4"
          aria-label={'Matched events for ' + name}
        >
          {account.events.map((event) => (
            <li key={event.step} className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
              <code className="break-all">{event.event}</code>
              <time dateTime={event.at} className="text-xs text-muted-foreground">
                {time.format(new Date(event.at))}
              </time>
            </li>
          ))}
        </ol>
        {showNextEvent && (
          <div className="mt-3 grid gap-1 text-xs text-muted-foreground">
            {account.next_event ? (
              <>
                <h3 className="font-medium text-foreground">Next tracked event</h3>
                <p className="flex flex-wrap justify-between gap-2">
                  <code className="break-all">{account.next_event.event}</code>
                  <time dateTime={account.next_event.at}>
                    {time.format(new Date(account.next_event.at))}
                  </time>
                </p>
              </>
            ) : (
              <p>No further events recorded.</p>
            )}
          </div>
        )}
        {missing && (
          <p className="mt-3 text-xs text-muted-foreground">
            {open ? 'Conversion window ends ' : 'Conversion window ended '}
            <time dateTime={account.window_ends_at}>
              {time.format(new Date(account.window_ends_at))}
            </time>
          </p>
        )}
      </div>
    </details>
  );
}
