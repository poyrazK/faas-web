import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FIELD } from '@/components/ui/field';
import { Timestamp } from '@/components/ui/timestamp';
import { CopyableId } from '@/components/ui/copyable-id';
import { ApiError, errorMessage } from '@/lib/api/errors';
import {
  usePlanRestoreDrill,
  useRestoreDrillHistory,
  useRestoreDrillStatus,
  useStartRestoreDrill,
  type RestoreDrillRun,
  type StartRestoreDrill,
} from '@/lib/api/postgres-restore-drills';
import { Sheet } from './kit/sheet';

const TABLE = /^[a-z_][a-z_0-9]{0,62}\.[a-z_][a-z_0-9]{0,62}$/;
const STEP = {
  restore: 'Restoring the temporary copy',
  check: 'Running the read-only SQL check',
  cleanup: 'Removing the temporary copy',
  complete: 'Drill finished',
} as const;

function DrillReceipt({ run }: { run: RestoreDrillRun }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">{STEP[run.step]}</p>
      <p>
        SQL check:{' '}
        {run.status === 'passed' ? 'Passed' : run.status === 'failed' ? 'Not passed' : 'Pending'}
        {run.expect_table ? (
          <span>
            {' '}
            · <code>{run.expect_table}</code>
          </span>
        ) : null}
      </p>
      <p>
        Cleanup:{' '}
        {run.cleaned_at
          ? 'Confirmed'
          : run.step === 'complete'
            ? 'No removal confirmation recorded'
            : 'Not confirmed yet'}
        {run.cleaned_at && (
          <>
            {' '}
            · <Timestamp value={run.cleaned_at} mode="absolute" />
          </>
        )}
      </p>
      <p className="text-muted-foreground">
        Restore point: <Timestamp value={run.point_in_time} mode="absolute" />
        {run.checked_at && (
          <>
            {' '}
            · Checked <Timestamp value={run.checked_at} mode="absolute" />
          </>
        )}
      </p>
      {run.status === 'failed' && run.code && (
        <p className="text-muted-foreground">
          Result: <code>{run.code}</code>
        </p>
      )}
      {run.matches_current_source === false && (
        <p className="text-muted-foreground">
          This run is for an earlier version of the source database.
        </p>
      )}
      <CopyableId value={run.run_id} label="restore drill ID" />
    </div>
  );
}

export function PostgresRestoreDrill({
  id,
  name,
  org,
  ready,
}: {
  id: string;
  name: string;
  org: string | null;
  ready: boolean;
}) {
  const [open, setOpen] = useState(false);
  const enabled = open && ready;
  const target = { id, org };
  const plan = usePlanRestoreDrill(target);
  const start = useStartRestoreDrill(target);
  const history = useRestoreDrillHistory(target, enabled);
  const [point, setPoint] = useState('');
  const [table, setTable] = useState('');
  const [request, setRequest] = useState<StartRestoreDrill>();
  const [selected, setSelected] = useState<string>();
  const [formError, setFormError] = useState('');
  const status = useRestoreDrillStatus(target, selected ?? request?.run_id, enabled);
  const historyRun = history.data?.items?.find(
    (item) => item.run_id === (selected ?? request?.run_id)
  );
  const receipt = status.data ?? (!selected ? start.data : undefined);
  const run = receipt
    ? { ...receipt, matches_current_source: historyRun?.matches_current_source }
    : historyRun;
  const submitting = start.isPending || plan.isPending;
  const expectedTable = table.trim() || undefined;
  // A planned restore without a provider-confirmed timestamp cannot be started here.
  const planned = plan.data;
  const reviewedPoint = planned?.point_in_time;
  const canStart =
    planned?.status === 'ready' &&
    Boolean(reviewedPoint && Number.isFinite(Date.parse(reviewedPoint))) &&
    (planned.expect_table || undefined) === expectedTable &&
    (!point || Date.parse(point) === Date.parse(reviewedPoint ?? ''));
  const rejected =
    start.error instanceof ApiError &&
    start.error.status >= 400 &&
    start.error.status < 500 &&
    ![408, 409, 425, 429].includes(start.error.status);

  function reset() {
    setSelected(undefined);
    setRequest(undefined);
    setFormError('');
    start.reset();
    plan.reset();
  }

  function submitPlan(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || submitting || request) return;
    setSelected(undefined);
    setFormError('');
    const time = point ? Date.parse(point) : undefined;
    if (time !== undefined && (!Number.isFinite(time) || time >= Date.now())) {
      setFormError('Pick a restore point in the past.');
      return;
    }
    if (expectedTable && !TABLE.test(expectedTable)) {
      setFormError('Use an unquoted lowercase schema.table name, such as public.orders.');
      return;
    }
    plan.mutate({
      ...(time !== undefined ? { point_in_time: new Date(time).toISOString() } : {}),
      ...(expectedTable ? { expect_table: expectedTable } : {}),
    });
  }

  const content = (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Gregale restores a temporary database copy, checks it with read-only SQL, then removes it.
        Your source database, app bindings and traffic stay in place. This checks database recovery,
        not whether an older app release can boot.
      </p>
      {!request && !selected && (
        <form className="space-y-3" onSubmit={submitPlan}>
          <label className="block space-y-1.5 text-sm">
            <span>Restore point (optional, local time)</span>
            <input
              className={FIELD}
              type="datetime-local"
              value={point}
              disabled={submitting}
              onChange={(event) => {
                setPoint(event.target.value);
                setFormError('');
                plan.reset();
              }}
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span>Table to check (optional)</span>
            <input
              className={FIELD}
              value={table}
              placeholder="public.orders"
              maxLength={127}
              disabled={submitting}
              onChange={(event) => {
                setTable(event.target.value);
                setFormError('');
                plan.reset();
              }}
            />
          </label>
          {formError && (
            <p role="alert" className="text-sm">
              {formError}
            </p>
          )}
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={!enabled || submitting}
            busy={plan.isPending}
          >
            Review restore plan
          </Button>
        </form>
      )}
      {plan.error && (
        <p role="alert" className="text-sm">
          {errorMessage(plan.error)}
        </p>
      )}
      {planned && !request && !selected && (
        <section
          aria-label="Restore plan"
          className="space-y-2 border-t border-border pt-4 text-sm"
        >
          <p>{planned.detail}</p>
          {reviewedPoint && (
            <p>
              Restore point: <Timestamp value={reviewedPoint} mode="absolute" />
            </p>
          )}
          {planned.branch_capacity && (
            <p>
              {planned.branch_capacity.available} of {planned.branch_capacity.limit} temporary
              branch slots available
            </p>
          )}
          {canStart && reviewedPoint && (
            <>
              <p className="text-muted-foreground">
                Uses one temporary branch slot and standard branch billing. Copy expiry is{' '}
                {planned.copy_ttl_seconds / 60} minutes; cleanup runs separately.
              </p>
              <Button
                size="sm"
                disabled={!enabled || submitting}
                onClick={() => {
                  const body = {
                    run_id: crypto.randomUUID(),
                    point_in_time: reviewedPoint,
                    ...(expectedTable ? { expect_table: expectedTable } : {}),
                  };
                  setRequest(body);
                  start.mutate(body);
                }}
              >
                Start isolated drill
              </Button>
            </>
          )}
        </section>
      )}
      {(request || selected) && (
        <section aria-label="Drill progress" className="space-y-3 border-t border-border pt-4">
          {run ? (
            <DrillReceipt run={run} />
          ) : (
            <p role="status" className="text-sm">
              Waiting for a drill receipt…
            </p>
          )}
          {status.error && !start.isPending && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">The latest receipt could not be read.</p>
              <Button
                size="sm"
                variant="ghost"
                disabled={!enabled || status.isFetching}
                onClick={() => void status.refetch()}
              >
                Check status again
              </Button>
            </div>
          )}
          {start.error && request && !run && (
            <>
              <p role="alert" className="text-sm">
                {errorMessage(start.error)}
              </p>
              {!rejected && (
                <>
                  <p className="text-sm text-muted-foreground">
                    The start wasn’t confirmed. A retry uses the same run ID and restore point.
                  </p>
                  <CopyableId value={request.run_id} label="restore drill ID" />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!enabled || submitting}
                    onClick={() => start.mutate(request)}
                  >
                    Retry same drill
                  </Button>
                </>
              )}
            </>
          )}
          {(selected || run?.step === 'complete' || (rejected && !run)) && (
            <Button size="sm" variant="ghost" disabled={submitting} onClick={reset}>
              Back to plan
            </Button>
          )}
        </section>
      )}
      <section
        aria-label="Recent restore drills"
        className="space-y-2 border-t border-border pt-4 text-sm"
      >
        <h3 className="font-medium">Recent restore drills</h3>
        {history.error ? (
          <p className="text-muted-foreground">Drill history is unavailable.</p>
        ) : history.isPending ? (
          <p className="text-muted-foreground">Reading drill history…</p>
        ) : !history.data?.items?.length ? (
          <p className="text-muted-foreground">No restore drills recorded.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.data.items.map((item) => (
              <li
                key={item.run_id}
                className="flex flex-wrap items-center justify-between gap-1 py-1"
              >
                <span>
                  <Timestamp value={item.created_at} mode="absolute" /> · {item.status}
                  {item.step === 'cleanup' ? ' · cleanup pending' : ''}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={Boolean(request) || submitting}
                  onClick={() => setSelected(item.run_id)}
                >
                  View drill <span className="sr-only">{item.run_id}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
  return (
    <>
      <Button size="sm" variant="ghost" disabled={!ready} onClick={() => setOpen(true)}>
        Rehearse a restore…
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Rehearse a restore of ${name}`}>
        {content}
      </Sheet>
    </>
  );
}
