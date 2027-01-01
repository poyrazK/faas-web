import { useRef, useState, type ReactNode } from 'react';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import type { AccountActivityWindow, Scope } from '@/lib/api/product-analytics';
import { AccountActivityTimeline } from './account-activity-timeline';

const count = new Intl.NumberFormat();
const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
const utcTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

type AccountRow = { customer_id: string; name?: string; external_ref?: string };
type AccountPage<Account> = {
  accounts: Account[];
  from: string;
  until: string;
  total: number;
  truncated?: boolean;
};

export function drilldownAccountName(account: AccountRow) {
  return account.name || account.external_ref || account.customer_id;
}

export function DrilldownAccountLabel({ account }: { account: AccountRow }) {
  const name = drilldownAccountName(account);
  return (
    <>
      <span className="ml-1 break-all font-medium">{name}</span>
      {account.external_ref && account.external_ref !== name && (
        <span className="ml-2 break-all font-mono text-xs text-muted-foreground">
          {account.external_ref}
        </span>
      )}
    </>
  );
}

export function AccountDrilldownResults<Account extends AccountRow>({
  query,
  expectedCount,
  changed = false,
  utc = false,
  emptyMessage,
  renderAccount,
  activity,
  controls,
}: {
  query: UseInfiniteQueryResult<{ pages: AccountPage<Account>[] }, unknown>;
  expectedCount: number;
  changed?: boolean;
  utc?: boolean;
  emptyMessage: string;
  renderAccount: (account: Account) => ReactNode;
  controls?: ReactNode;
  activity: {
    scope: Scope;
    windowFor?: (account: Account, reportWindow: AccountActivityWindow) => AccountActivityWindow;
  };
}) {
  const [selection, setSelection] = useState<{ account: Account; window: AccountActivityWindow }>();
  const activityTrigger = useRef<HTMLButtonElement>(null);
  const page = query.data?.pages.at(-1);
  if (!page) {
    return (
      <div className="flex flex-col gap-4">
        {controls}
        {query.isPending ? (
          <LoadingState message="Loading accounts…" />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }
  const accounts = query.data?.pages.flatMap((current) => current.accounts) ?? [];
  const formatter = utc ? utcTime : time;

  return (
    <>
      <div hidden={Boolean(selection)} className={selection ? 'hidden' : 'flex flex-col gap-4'}>
        {controls}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {count.format(accounts.length)} of {count.format(page.total)}{' '}
          {page.total === 1 ? 'account' : 'accounts'}
        </p>
        <p className="-mt-2 text-xs text-muted-foreground">
          <time dateTime={page.from}>{formatter.format(new Date(page.from))}</time>
          {' – '}
          <time dateTime={page.until}>{formatter.format(new Date(page.until))}</time>
          {utc && ' UTC'}
        </p>
        {(changed || page.total !== expectedCount) && (
          <p role="status" className="text-xs text-muted-foreground">
            The count changed since the report ran. This list reflects the latest matching events.
          </p>
        )}
        {page.truncated && (
          <p role="status" className="text-xs text-muted-foreground">
            Partial result. Run a shorter lookback for complete counts.
          </p>
        )}
        {accounts.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {accounts.map((account) => (
              <li key={account.customer_id}>
                {renderAccount(account)}
                <div className="flex justify-end px-4 pb-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={'View activity for ' + drilldownAccountName(account)}
                    onClick={(event) => {
                      activityTrigger.current = event.currentTarget;
                      const window = { from: page.from, until: page.until };
                      setSelection({
                        account,
                        window: activity.windowFor?.(account, window) ?? window,
                      });
                    }}
                  >
                    View activity
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        )}
        {query.isFetchNextPageError && (
          <p role="alert" className="text-sm text-status-critical">
            Could not load more accounts.
          </p>
        )}
        {query.hasNextPage && (
          <Button
            className="w-fit"
            size="sm"
            variant="outline"
            busy={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Load more accounts
          </Button>
        )}
      </div>
      {selection && (
        <AccountActivityTimeline
          scope={activity.scope}
          customer={selection.account.customer_id}
          label={<DrilldownAccountLabel account={selection.account} />}
          window={selection.window}
          onBack={() => {
            setSelection(undefined);
            requestAnimationFrame(() => activityTrigger.current?.focus());
          }}
        />
      )}
    </>
  );
}
