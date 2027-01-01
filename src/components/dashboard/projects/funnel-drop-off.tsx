import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  useFunnelDropOff,
  useFunnelDropOffAccounts,
  useSaveAccountCohort,
  type FunnelDropOffQuery,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults } from './account-drilldown-results';
import { FunnelAccountTimeline } from './funnel-accounts';
import { dropOffPathLabel, SavedAccountCohortDetails } from './saved-account-cohort-details';

const count = new Intl.NumberFormat();
const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function FunnelDropOffDrawer({
  scope,
  request,
  step,
  nextStep,
  funnelName,
  onClose,
}: {
  scope: Scope;
  request: FunnelDropOffQuery;
  step: string;
  nextStep: string;
  funnelName?: string;
  onClose: () => void;
}) {
  const query = useFunnelDropOff(scope, request);
  const [selection, setSelection] = useState<{ event: string; accounts: number } | null>(null);
  const report = query.data;
  return (
    <Modal open placement="right" title={`Drop-off after ${step}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Accounts that missed <code className="break-all">{nextStep}</code> before their conversion
          window closed.
          {report && (
            <>
              {' '}
              Events observed through{' '}
              <time dateTime={report.until}>{time.format(new Date(report.until))}</time>.
            </>
          )}
        </p>
        {report &&
          request.funnel.from &&
          Date.parse(report.from) > Date.parse(request.funnel.from) && (
            <p role="status" className="text-sm text-muted-foreground">
              Paths cover the portion of the report window still retained.
            </p>
          )}
        {selection && report ? (
          <DropOffAccounts
            key={selection.event}
            scope={scope}
            request={request}
            event={selection.event}
            accounts={selection.accounts}
            funnelName={funnelName}
            captureRange={report.truncated ? null : { from: report.from, until: report.until }}
            onBack={() => setSelection(null)}
          />
        ) : (
          <>
            {query.isPending && <LoadingState message="Finding drop-off paths…" />}
            {query.isError && (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            )}
            {report && (
              <>
                {report.truncated && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Partial result. Run a shorter lookback for complete counts.
                  </p>
                )}
                {report.total > 0 ? (
                  <table className="w-full text-left text-sm tabular-nums">
                    <caption className="pb-2 text-left text-sm text-muted-foreground">
                      First subsequent event for {count.format(report.total)}{' '}
                      {report.total === 1 ? 'account' : 'accounts'}
                    </caption>
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th scope="col" className="py-2 pr-3 font-medium">
                          Event
                        </th>
                        <th scope="col" className="py-2 text-right font-medium">
                          Accounts
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.paths.map((path) => (
                        <tr key={path.event} className="border-b border-border">
                          <th scope="row" className="break-all py-2 pr-3 font-medium">
                            {dropOffPathLabel(path.event)}
                          </th>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              aria-label={`View accounts for ${dropOffPathLabel(path.event)}`}
                              onClick={() => setSelection(path)}
                              className="rounded-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                            >
                              {count.format(path.accounts)}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm">
                    No accounts missed the next step with a closed conversion window.
                  </p>
                )}
                {report.open_windows > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {count.format(report.open_windows)}{' '}
                    {report.open_windows === 1
                      ? 'account still had an open conversion window'
                      : 'accounts still had an open conversion window'}
                    .
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function DropOffAccounts({
  scope,
  request,
  event,
  accounts,
  funnelName,
  captureRange,
  onBack,
}: {
  scope: Scope;
  request: FunnelDropOffQuery;
  event: string;
  accounts: number;
  funnelName?: string;
  captureRange: { from: string; until: string } | null;
  onBack: () => void;
}) {
  const query = useFunnelDropOffAccounts(scope, request, event);
  const save = useSaveAccountCohort(scope);
  const [showSave, setShowSave] = useState(false);
  const [name, setName] = useState('');
  const page = query.data?.pages[0];
  const saveRange = page?.truncated ? null : captureRange;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onBack}>
          Back to drop-off paths
        </Button>
        {saveRange && !showSave && !save.data && (
          <Button type="button" size="sm" variant="outline" onClick={() => setShowSave(true)}>
            Save as cohort
          </Button>
        )}
      </div>
      <h3 className="break-all text-sm font-medium">{dropOffPathLabel(event)}</h3>
      {showSave && saveRange && !save.data && (
        <form
          className="flex flex-col gap-2 rounded-md border border-border p-3"
          onSubmit={(submit) => {
            submit.preventDefault();
            if (!name.trim() || save.isPending) return;
            save.mutate({
              name: name.trim(),
              source: {
                funnel: { ...request.funnel, ...saveRange },
                funnel_name: funnelName,
                step: request.step,
                event,
              },
            });
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            Cohort name
            <Input
              value={name}
              maxLength={128}
              required
              onChange={(input) => setName(input.target.value)}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Save the accounts in this path as a fixed group you can select in Retention.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={!name.trim() || save.isPending}>
              {save.isPending ? 'Saving…' : 'Save cohort'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={save.isPending}
              onClick={() => {
                setShowSave(false);
                save.reset();
              }}
            >
              Cancel
            </Button>
          </div>
          {save.isError && <ErrorState error={save.error} />}
        </form>
      )}
      {save.data && (
        <div role="status" className="flex flex-col gap-1 rounded-md border border-border p-3">
          <p className="break-all text-sm font-medium">Saved “{save.data.name}”</p>
          <SavedAccountCohortDetails cohort={save.data} />
        </div>
      )}
      <AccountDrilldownResults
        activity={{ scope }}
        query={query}
        expectedCount={accounts}
        emptyMessage="No accounts match this path."
        renderAccount={(account) => (
          <FunnelAccountTimeline
            account={account}
            asOf={query.data?.pages.at(-1)?.as_of ?? ''}
            missing
            showNextEvent
          />
        )}
      />
    </div>
  );
}
