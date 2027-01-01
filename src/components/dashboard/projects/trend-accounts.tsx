import { useState } from 'react';
import { Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import {
  useEventAccounts,
  type EventAccount,
  type EventAccountsRequest,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults, DrilldownAccountLabel } from './account-drilldown-results';
import { reportField } from './product-report-controls';

const count = new Intl.NumberFormat();
const time = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

type Group = {
  key: string;
  label: string;
  event?: string;
  where?: EventAccountsRequest['where'];
  cohort?: Pick<EventAccountsRequest, 'cohort' | 'cohort_refreshed_at'>;
  units: number;
  events: number;
};

export type TrendAccountSelection = {
  title: string;
  request: Pick<
    EventAccountsRequest,
    'event' | 'from' | 'until' | 'cohort' | 'cohort_refreshed_at' | 'where'
  >;
  groups: Group[];
  initialGroup: string;
};

export function TrendAccountDrawer({
  scope,
  selection,
  onClose,
}: {
  scope: Scope;
  selection: TrendAccountSelection;
  onClose: () => void;
}) {
  const [groupKey, setGroupKey] = useState(selection.initialGroup);
  const group = selection.groups.find(({ key }) => key === groupKey) ?? selection.groups[0];
  const request = {
    ...selection.request,
    event: group.event ?? selection.request.event,
    ...group.cohort,
    ...(group.where ? { where: { ...selection.request.where, ...group.where } } : {}),
  };
  const query = useEventAccounts(scope, request);
  const page = query.data?.pages.at(-1);

  return (
    <Modal open placement="right" title={selection.title} onClose={onClose}>
      <AccountDrilldownResults
        activity={{ scope }}
        query={query}
        expectedCount={group.units}
        changed={page !== undefined && page.events !== group.events}
        utc
        emptyMessage="No accounts sent matching events in this period."
        renderAccount={(account) => <AccountActivity account={account} />}
        controls={
          <>
            <p className="text-sm">
              <code className="break-all">{request.event}</code>
              {page && (
                <span className="ml-2 text-muted-foreground">
                  {count.format(page.events)} matching {page.events === 1 ? 'event' : 'events'}
                </span>
              )}
            </p>
            {selection.groups.length > 1 && (
              <label className={reportField}>
                Series
                <Select value={group.key} onChange={(change) => setGroupKey(change.target.value)}>
                  {selection.groups.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </label>
            )}
          </>
        }
      />
    </Modal>
  );
}

function AccountActivity({ account }: { account: EventAccount }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <DrilldownAccountLabel account={account} />
        </div>
        <span className="tabular-nums">
          {count.format(account.events)} {account.events === 1 ? 'event' : 'events'}
        </span>
      </div>
      <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <dt>First event</dt>
        <dd>
          <time dateTime={account.first_at}>{time.format(new Date(account.first_at))}</time> UTC
        </dd>
        <dt>Last event</dt>
        <dd>
          <time dateTime={account.last_at}>{time.format(new Date(account.last_at))}</time> UTC
        </dd>
      </dl>
    </div>
  );
}
