import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { SegmentedControl } from '@/components/dashboard/tabs';
import {
  useRetentionAccounts,
  useSavedRetentionMissedAccounts,
  type RetentionAccount,
  type RetentionAccountsRequest,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults, DrilldownAccountLabel } from './account-drilldown-results';
import { SaveRetentionFollowUp } from './retention-follow-up';

const count = new Intl.NumberFormat();
const utcTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

export function SavedRetentionMissedAccountsDrawer({
  scope,
  report,
  alertId,
  alertAt,
  segment,
  title,
  followUpAvailable,
  canNotifyMissedTarget,
  onClose,
}: {
  scope: Scope;
  report: string;
  alertId: string;
  alertAt: string;
  segment: number;
  title: string;
  followUpAvailable: boolean;
  canNotifyMissedTarget: boolean;
  onClose: () => void;
}) {
  const query = useSavedRetentionMissedAccounts(scope, report, alertId, segment);
  const page = query.data?.pages.at(-1);

  return (
    <Modal open title={title} placement="right" onClose={onClose}>
      <AccountDrilldownResults
        activity={{ scope }}
        query={query}
        expectedCount={page?.total ?? 0}
        utc
        emptyMessage="No saved accounts are available for this segment."
        renderAccount={(account) => (
          <p className="px-4 pt-3 text-sm">
            <DrilldownAccountLabel account={account} />
          </p>
        )}
        controls={
          page && (
            <>
              {page.total < page.missed && (
                <p className="text-sm text-muted-foreground">
                  {count.format(page.missed)} accounts missed the checkpoint when this alert fired.
                  Some of those accounts are no longer available.
                </p>
              )}
              {followUpAvailable && page.total > 0 && (
                <SaveRetentionFollowUp
                  scope={scope}
                  report={report}
                  alertId={alertId}
                  alertAt={alertAt}
                  segment={segment}
                  canNotifyMissedTarget={canNotifyMissedTarget}
                />
              )}
            </>
          )
        }
      />
    </Modal>
  );
}

export function RetentionAccountDrawer({
  scope,
  request,
  title,
  eligible,
  returned,
  reviewId,
  onClose,
}: {
  scope: Scope;
  request: Omit<RetentionAccountsRequest, 'after' | 'outcome'>;
  title: string;
  eligible: number;
  returned: number;
  reviewId?: string;
  onClose: () => void;
}) {
  const [outcome, setOutcome] = useState<RetentionAccountsRequest['outcome']>(
    returned > 0 ? 'returned' : 'missed'
  );
  const query = useRetentionAccounts(scope, { ...request, outcome }, reviewId);
  const latest = query.data?.pages.at(-1);
  const currentReturned = latest?.returned ?? returned;
  const currentEligible = latest?.eligible ?? eligible;

  return (
    <Modal open title={title} placement="right" onClose={onClose}>
      <AccountDrilldownResults
        activity={{
          scope,
          windowFor: (account) => ({ from: account.period_from, until: account.period_until }),
        }}
        query={query}
        expectedCount={outcome === 'returned' ? returned : eligible - returned}
        changed={
          latest !== undefined && (eligible !== currentEligible || returned !== currentReturned)
        }
        emptyMessage="No eligible accounts have this outcome."
        renderAccount={(account) => (
          <RetentionAccountTimeline
            account={account}
            firstEvent={request.retention.start.event}
            returnEvent={request.retention.return.event}
          />
        )}
        controls={
          <SegmentedControl
            label="Return outcome"
            value={outcome}
            onChange={setOutcome}
            options={[
              { key: 'returned', label: 'Returned (' + count.format(currentReturned) + ')' },
              {
                key: 'missed',
                label: 'Missed (' + count.format(currentEligible - currentReturned) + ')',
              },
            ]}
          />
        }
      />
    </Modal>
  );
}

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{utcTime.format(new Date(value))} UTC</time>;
}

function RetentionAccountTimeline({
  account,
  firstEvent,
  returnEvent,
}: {
  account: RetentionAccount;
  firstEvent: string;
  returnEvent: string;
}) {
  return (
    <details>
      <summary className="cursor-pointer px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-brand">
        <DrilldownAccountLabel account={account} />
      </summary>
      <dl className="grid gap-3 border-t border-border px-4 py-3 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]">
        <dt className="font-medium">First event</dt>
        <dd>
          <code className="break-all">{firstEvent}</code>{' '}
          <span className="text-xs text-muted-foreground">
            <Timestamp value={account.first_at} />
          </span>
        </dd>
        <dt className="font-medium">Return window</dt>
        <dd className="text-xs text-muted-foreground">
          <Timestamp value={account.period_from} />
          {' – '}
          <Timestamp value={account.period_until} />
        </dd>
        <dt className="font-medium">Return event</dt>
        <dd>
          {account.return_at ? (
            <>
              <code className="break-all">{returnEvent}</code>{' '}
              <span className="text-xs text-muted-foreground">
                <Timestamp value={account.return_at} />
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Missed return window</span>
          )}
        </dd>
      </dl>
    </details>
  );
}
