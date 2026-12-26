import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api/errors';
import {
  compareAnalyticsTimestamps,
  useFunnelReleaseActivations,
  useReleaseRecoveries,
  useReleaseRecovery,
  useReleaseRecoveryAccounts,
  useReleaseRecoveryValidationSetup,
  useSetReleaseRecoveryFix,
  type FunnelReleaseComparisonEvidence,
  type ReleaseRecovery as Recovery,
  type ReleaseRecoveryDetail,
  type ReleaseRecoveryOutcome,
  type ReleaseRecoveryValidationTarget,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults, DrilldownAccountLabel } from './account-drilldown-results';
import { shortId } from './environment-words';
import { funnelSegmentLabel } from './funnel-period-segments';
import { reportField } from './product-report-controls';
import {
  RecoveryFixValidation,
  RecoveryValidationHistory,
  validationDays,
} from './release-recovery-validation';
import { dropOffPathLabel } from './saved-account-cohort-details';
import { releaseKind } from './trend-release-comparison';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const stamp = (value: string) => date.format(new Date(value)) + ' UTC';

type RecoveryAccountSelection = {
  activation: string;
  observedUntil: string;
  outcome: ReleaseRecoveryOutcome;
  expectedCount: number;
  heading: string;
};

export function ReleaseRecoveryReports({
  scope,
  review,
  evidence,
  selected,
  onSelect,
}: {
  scope: Scope;
  review: string;
  evidence: FunnelReleaseComparisonEvidence;
  selected?: string;
  onSelect: (id: string) => void;
}) {
  const list = useReleaseRecoveries(scope, review);
  return (
    <section
      aria-label="Recovery tracking"
      className="grid min-w-0 gap-3 border-t border-border pt-4"
    >
      <h3 className="text-sm font-semibold">Recovery tracking</h3>
      {list.isPending && <LoadingState message="Loading recovery reports…" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
      {list.data?.recoveries.length === 0 && !selected && (
        <p className="text-sm text-muted-foreground">
          Open an after-release drop-off path and save its accounts as a recovery cohort.
        </p>
      )}
      {Boolean(list.data?.recoveries.length) && (
        <ul className="flex flex-wrap gap-2" aria-label="Recovery reports">
          {list.data?.recoveries.map((recovery) => (
            <li key={recovery.id} className="max-w-full">
              <Button
                size="sm"
                variant={selected === recovery.id ? 'default' : 'outline'}
                className="h-auto min-h-8 max-w-full whitespace-normal break-all text-left"
                aria-pressed={selected === recovery.id}
                onClick={() => onSelect(recovery.id)}
              >
                {recovery.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <RecoveryReport
          key={selected}
          scope={scope}
          review={review}
          id={selected}
          evidence={evidence}
        />
      )}
    </section>
  );
}

function RecoveryReport({
  scope,
  review,
  id,
  evidence,
}: {
  scope: Scope;
  review: string;
  id: string;
  evidence: FunnelReleaseComparisonEvidence;
}) {
  const query = useReleaseRecovery(scope, review, id);
  if (query.isPending) return <LoadingState message="Loading recovery report…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <RecoveryEvidence scope={scope} review={review} recovery={query.data} evidence={evidence} />
  );
}

function RecoveryEvidence({
  scope,
  review,
  recovery,
  evidence,
}: {
  scope: Scope;
  review: string;
  recovery: ReleaseRecoveryDetail;
  evidence: FunnelReleaseComparisonEvidence;
}) {
  const [editing, setEditing] = useState(false);
  const [accountSelection, setAccountSelection] = useState<RecoveryAccountSelection>();
  const { fix, progress } = recovery;
  const counts = progress?.counts;
  const remainingLabel = progress?.status === 'complete' ? 'Did not recover' : 'Still waiting';
  const canOpenAccounts =
    fix &&
    progress &&
    progress.accounts_available !== false &&
    compareAnalyticsTimestamps(progress.observed_until, progress.from) > 0;
  const selected =
    canOpenAccounts && accountSelection?.activation === fix.id ? accountSelection : undefined;
  function openAccounts(outcome: ReleaseRecoveryOutcome, expectedCount: number, heading: string) {
    if (!canOpenAccounts) return;
    setAccountSelection(
      selected?.outcome === outcome
        ? undefined
        : {
            activation: fix.id,
            observedUntil: progress.observed_until,
            outcome,
            expectedCount,
            heading,
          }
    );
  }
  const segment =
    recovery.segment_index === undefined
      ? undefined
      : evidence.comparison.segments?.rows[recovery.segment_index];
  return (
    <section
      aria-label="Recovery report"
      className="grid min-w-0 gap-3 rounded-lg border border-border p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h4 className="break-all text-base font-semibold">{recovery.name}</h4>
          <p className="text-sm text-muted-foreground">
            {count.format(recovery.accounts)} captured accounts · {dropOffPathLabel(recovery.path)}
            {segment && (
              <>
                {' '}
                · {segment.filter.property} = {funnelSegmentLabel(segment.filter)}
              </>
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            Recovery event <code className="break-all">{recovery.recovery_event}</code>
          </p>
        </div>
        {!editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            {fix
              ? recovery.validation
                ? 'Change fix release'
                : 'Edit fix validation'
              : 'Choose fix release'}
          </Button>
        )}
      </div>
      {editing && (
        <RecoveryFixPicker
          scope={scope}
          review={review}
          recovery={recovery}
          after={evidence.activation.recorded_at}
          onClose={() => setEditing(false)}
        />
      )}
      {fix ? (
        <>
          <p className="text-sm">
            Fix {releaseKind(fix).toLowerCase()} <code>{shortId(fix.release_id)}</code> ·{' '}
            <time dateTime={fix.recorded_at}>{stamp(fix.recorded_at)}</time>
          </p>
          {compareAnalyticsTimestamps(fix.recorded_at, evidence.observation_until) < 0 && (
            <p className="text-xs text-muted-foreground">
              The fix overlaps the original release observation window.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Choose a fix release to start the seven-day measurement.
        </p>
      )}
      {fix && !progress && <LoadingState message="Loading recovery progress…" />}
      {progress && (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            Seven-day window ends <time dateTime={progress.until}>{stamp(progress.until)}</time>
          </p>
          {progress.finalized_at && (
            <div className="grid gap-1" aria-label="Final recovery result">
              {progress.recovery_rate !== undefined && (
                <p className="text-sm font-semibold">
                  {percent.format(progress.recovery_rate)} final recovery rate
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Finalized{' '}
                <time dateTime={progress.finalized_at}>{stamp(progress.finalized_at)}</time>
              </p>
            </div>
          )}
          {progress.status === 'expired' && (
            <p role="status" className="text-sm text-muted-foreground">
              The full recovery window is no longer available in retained events.
            </p>
          )}
          {progress.accounts_available === false && (
            <p className="text-sm text-muted-foreground">
              The final counts are saved. Account activity has expired.
            </p>
          )}
          {counts && (
            <>
              <dl className="flex flex-wrap gap-x-8 gap-y-2" aria-live="polite">
                <div>
                  <dt className="text-xs text-muted-foreground">Recovered</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    <RecoveryCount
                      value={counts.recovered}
                      label="View recovered accounts"
                      expanded={selected?.outcome === 'recovered'}
                      onOpen={
                        canOpenAccounts
                          ? () => openAccounts('recovered', counts.recovered, 'Recovered accounts')
                          : undefined
                      }
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{remainingLabel}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    <RecoveryCount
                      value={counts.remaining}
                      label={
                        progress.status === 'complete'
                          ? 'View accounts that did not recover'
                          : 'View accounts still waiting'
                      }
                      expanded={selected?.outcome === 'remaining'}
                      onOpen={
                        canOpenAccounts
                          ? () => openAccounts('remaining', counts.remaining, remainingLabel)
                          : undefined
                      }
                    />
                  </dd>
                </div>
                {counts.unavailable > 0 && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Removed accounts</dt>
                    <dd className="text-lg font-semibold tabular-nums">
                      {count.format(counts.unavailable)}
                    </dd>
                  </div>
                )}
              </dl>
              {selected && (
                <RecoveryAccountList
                  key={`${selected.activation}/${selected.outcome}/${selected.observedUntil}`}
                  scope={scope}
                  review={review}
                  recovery={recovery.id}
                  selection={selected}
                />
              )}
            </>
          )}
        </div>
      )}
      {fix && (
        <RecoveryFixValidation
          key={`${fix.id}:${recovery.validation_window_days ?? 1}`}
          scope={scope}
          review={review}
          recovery={recovery}
          activation={fix.id}
        />
      )}
      <RecoveryValidationHistory
        scope={scope}
        review={review}
        recovery={recovery.id}
        history={recovery.validation_history}
        current={
          fix && recovery.validation
            ? { activation_id: fix.id, validation: recovery.validation }
            : undefined
        }
        captures={recovery.retention_captures}
      />
    </section>
  );
}

function RecoveryCount({
  value,
  label,
  expanded,
  onOpen,
}: {
  value: number;
  label: string;
  expanded: boolean;
  onOpen?: () => void;
}) {
  return onOpen ? (
    <button
      type="button"
      aria-label={`${label} (${count.format(value)})`}
      aria-expanded={expanded}
      className="cursor-pointer rounded-sm text-brand underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-brand"
      onClick={onOpen}
    >
      {count.format(value)}
    </button>
  ) : (
    count.format(value)
  );
}

function RecoveryAccountList({
  scope,
  review,
  recovery,
  selection,
}: {
  scope: Scope;
  review: string;
  recovery: string;
  selection: RecoveryAccountSelection;
}) {
  const query = useReleaseRecoveryAccounts(
    scope,
    review,
    recovery,
    selection.activation,
    selection.observedUntil,
    selection.outcome
  );
  return (
    <section
      aria-label={selection.heading}
      className="grid min-w-0 gap-3 border-t border-border pt-4"
    >
      <h5 className="text-sm font-semibold">{selection.heading}</h5>
      <AccountDrilldownResults
        query={query}
        expectedCount={selection.expectedCount}
        utc
        emptyMessage="No accounts match this outcome."
        activity={{ scope }}
        renderAccount={(account) => (
          <div className="grid gap-1 px-4 pt-3 text-sm">
            <p>
              <DrilldownAccountLabel account={account} />
            </p>
            {account.recovered_at && (
              <p className="text-xs text-muted-foreground">
                First completion{' '}
                <time dateTime={account.recovered_at}>{stamp(account.recovered_at)}</time>
              </p>
            )}
          </div>
        )}
      />
    </section>
  );
}

type TargetDraft = { enabled: boolean; reduction: string; accounts: string };

function targetDraft(target?: ReleaseRecoveryValidationTarget): TargetDraft {
  return target
    ? {
        enabled: true,
        reduction: String(target.drop_off_reduction_bps / 100),
        accounts: String(target.min_accounts),
      }
    : { enabled: false, reduction: '', accounts: '' };
}

function RecoveryFixPicker({
  scope,
  review,
  recovery,
  after,
  onClose,
}: {
  scope: Scope;
  review: string;
  recovery: Recovery;
  after: string;
  onClose: () => void;
}) {
  const releases = useFunnelReleaseActivations(scope);
  const save = useSetReleaseRecoveryFix(scope, review, recovery.id);
  const [selected, setSelected] = useState(recovery.fix?.id ?? '');
  const [targetOverride, setTargetOverride] = useState<TargetDraft>();
  const [windowOverride, setWindowOverride] = useState<Recovery['validation_window_days']>();
  const preview = useReleaseRecoveryValidationSetup(scope, review, recovery.id, selected);
  const setup = preview.data;
  const history = releases.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const candidates = history.filter(
    (item) => compareAnalyticsTimestamps(item.recorded_at, after) > 0
  );
  const earliest = history.at(-1);
  const loadOlder =
    releases.hasNextPage &&
    (!earliest || compareAnalyticsTimestamps(earliest.recorded_at, after) > 0);
  const sameFix = selected === recovery.fix?.id;
  const locked = setup?.locked || (sameFix && Boolean(recovery.validation));
  const previousTarget = setup?.target ?? (sameFix ? recovery.validation_target : undefined);
  const draft = targetOverride ?? targetDraft(previousTarget);
  const previousWindow = setup?.window_days ?? (sameFix ? recovery.validation_window_days : 1);
  const windowDays = windowOverride ?? previousWindow ?? 1;
  const windowChanged = !locked && windowOverride !== undefined && windowDays !== previousWindow;
  const windowOption = setup?.options.find(({ days }) => days === windowDays);
  const reduction = Number(draft.reduction);
  const reductionBps = Math.round(reduction * 100);
  const accounts = Number(draft.accounts);
  const validTarget =
    locked ||
    !draft.enabled ||
    (reductionBps >= 1 &&
      reductionBps <= 10_000 &&
      Math.abs(reduction * 100 - reductionBps) < 1e-8 &&
      Number.isInteger(accounts) &&
      accounts >= 1 &&
      accounts <= 200_000);
  const target = draft.enabled
    ? { drop_off_reduction_bps: reductionBps, min_accounts: accounts }
    : null;
  const targetChanged =
    !locked &&
    (target
      ? target.drop_off_reduction_bps !== previousTarget?.drop_off_reduction_bps ||
        target.min_accounts !== previousTarget?.min_accounts
      : Boolean(previousTarget));
  const available =
    setup &&
    validTarget &&
    (!windowChanged || windowOption?.available) &&
    (sameFix ? targetChanged || windowChanged : candidates.some(({ id }) => id === selected));
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (available && !save.isPending) {
          save.mutate(
            {
              activation_id: selected,
              ...(targetChanged && { validation_target: target }),
              ...(windowChanged && { validation_window_days: windowDays }),
            },
            { onSuccess: onClose }
          );
        }
      }}
    >
      {releases.isPending && <LoadingState message="Loading release history…" />}
      {releases.isError && !history.length && (
        <ErrorState error={releases.error} onRetry={() => void releases.refetch()} />
      )}
      {releases.isSuccess && candidates.length === 0 && !recovery.fix && (
        <p className="text-sm text-muted-foreground">
          There’s no later release in this environment yet.
        </p>
      )}
      {(candidates.length > 0 || recovery.fix) && (
        <label className={reportField}>
          Fix release
          <Select
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value);
              setTargetOverride(undefined);
              setWindowOverride(undefined);
            }}
          >
            <option value="">Choose a later activation</option>
            {recovery.fix && !candidates.some((item) => item.id === recovery.fix?.id) && (
              <option value={recovery.fix.id} disabled>
                Current fix · {shortId(recovery.fix.release_id)}
              </option>
            )}
            {candidates.map((item) => (
              <option key={item.id} value={item.id}>
                {releaseKind(item)} · {shortId(item.release_id)} · {stamp(item.recorded_at)}
              </option>
            ))}
          </Select>
        </label>
      )}
      {selected && preview.isPending && <LoadingState message="Checking validation windows…" />}
      {preview.isError && (
        <ErrorState error={preview.error} onRetry={() => void preview.refetch()} />
      )}
      {setup && locked && (
        <p className="text-sm text-muted-foreground">
          A saved comparison uses {validationDays(windowDays)} per period.
        </p>
      )}
      {setup && !locked && (
        <div className="grid gap-2">
          <label className={reportField}>
            Validation window per period
            <Select
              value={windowDays}
              onChange={(event) => {
                const option = setup.options.find(
                  ({ days }) => days === Number(event.target.value)
                );
                setWindowOverride(option?.days);
              }}
            >
              {setup.options.map(({ days, available }) => (
                <option key={days} value={days} disabled={!available}>
                  {validationDays(days)}
                  {available ? '' : ' · Retained history unavailable'}
                </option>
              ))}
            </Select>
          </label>
          {windowOption?.available ? (
            <p className="text-xs text-muted-foreground">
              Validation can run after{' '}
              <time dateTime={windowOption.ready_at}>{stamp(windowOption.ready_at)}</time>.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Retained events don’t cover this full comparison window.
            </p>
          )}
        </div>
      )}
      {setup && !locked && (
        <fieldset className="grid gap-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(event) => setTargetOverride({ ...draft, enabled: event.target.checked })}
            />
            Set a success target
          </label>
          {draft.enabled && (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className={reportField}>
                Target drop-off reduction (percentage points)
                <Input
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
                  required
                  value={draft.reduction}
                  onChange={(event) =>
                    setTargetOverride({ ...draft, reduction: event.target.value })
                  }
                />
              </label>
              <label className={reportField}>
                Minimum accounts per period
                <Input
                  type="number"
                  min="1"
                  max="200000"
                  step="1"
                  required
                  value={draft.accounts}
                  onChange={(event) =>
                    setTargetOverride({ ...draft, accounts: event.target.value })
                  }
                />
              </label>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Counts use accounts that reached the measured step. The target locks when validation
                is saved.
              </p>
            </div>
          )}
        </fieldset>
      )}
      {save.isError && (
        <p role="alert" className="text-sm text-status-critical">
          {errorMessage(save.error)}
        </p>
      )}
      {releases.isFetchNextPageError && (
        <p role="alert" className="text-sm text-status-critical">
          {errorMessage(releases.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {(candidates.length > 0 || recovery.fix) && (
          <Button size="sm" type="submit" disabled={!available} busy={save.isPending}>
            {sameFix
              ? 'Save validation settings'
              : recovery.fix
                ? 'Update fix release'
                : 'Start tracking'}
          </Button>
        )}
        {loadOlder && (
          <Button
            size="sm"
            type="button"
            variant="outline"
            busy={releases.isFetchingNextPage}
            onClick={() => void releases.fetchNextPage()}
          >
            Load older releases
          </Button>
        )}
        <Button size="sm" type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
