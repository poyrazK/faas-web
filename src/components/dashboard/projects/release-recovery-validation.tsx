import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/field';
import { ApiError, errorMessage } from '@/lib/api/errors';
import {
  useReleaseRecoveryValidationAccounts,
  useSaveReleaseRecoveryValidationCohort,
  useScheduleFixRetentionCapture,
  useValidateReleaseRecoveryFix,
  type FixRetentionDays,
  type ReleaseRecoveryDetail,
  type ReleaseRecoveryValidation,
  type ReleaseRetentionCapture,
  type Scope,
} from '@/lib/api/product-analytics';
import { AccountDrilldownResults } from './account-drilldown-results';
import { shortId } from './environment-words';
import { ValidationRetentionLink, type FixRetentionLocation } from './fix-retention-link';
import { FixRetentionTarget } from './fix-retention-target';
import { FunnelAccountTimeline } from './funnel-accounts';
import { funnelSegmentLabel } from './funnel-period-segments';
import {
  RecoveryRetentionHistory,
  type FixRetentionValidation,
} from './release-recovery-retention-history';
import { SavedAccountCohortDetails } from './saved-account-cohort-details';

const number = new Intl.NumberFormat();
const points = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const signedPoints = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

const targetVerdicts = {
  target_met: 'Target met',
  target_missed: 'Target missed',
  insufficient_data: 'Insufficient data',
};

type ValidationAccountsLocation = FixRetentionLocation;

type ValidationSegmentSelection = { index: number; label: string; count: number };
type RetentionSegmentSelection = { index: number; label: string };
const retentionDurations = [1, 3, 7] as const;

export function validationDays(days: number) {
  return days === 1 ? '1 day' : `${number.format(days)} days`;
}

export function RecoveryFixValidation({
  scope,
  review,
  recovery,
  activation,
}: {
  scope: Scope;
  review: string;
  recovery: ReleaseRecoveryDetail;
  activation: string;
}) {
  const query = useValidateReleaseRecoveryFix(scope, review, recovery.id);
  const result =
    recovery.validation ?? (query.data && 'before' in query.data ? query.data : undefined);
  const pending = query.data && 'ready_at' in query.data ? query.data : undefined;
  const schedule = recovery.validation_schedule;
  const readyAt = pending?.ready_at ?? schedule?.ready_at;
  const run = () => query.mutate(activation);
  return (
    <section aria-label="Fix validation" className="grid min-w-0 gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h5 className="text-sm font-semibold">Fix validation</h5>
        {!result && (
          <Button size="sm" variant="outline" busy={query.isPending} onClick={run}>
            {pending ? 'Check again' : 'Validate fix'}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Comparison window of {validationDays(recovery.validation_window_days ?? 1)} per period.
      </p>
      {recovery.validation_target && (
        <RecoveryValidationTarget
          target={recovery.validation_target}
          assessment={recovery.validation_assessment}
        />
      )}
      {result ? (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            Ready
          </p>
          <RecoveryValidationResults
            result={result}
            captures={recovery.retention_captures}
            minAccounts={recovery.validation_target?.min_accounts}
            location={{ scope, review, recovery: recovery.id, activation }}
          />
        </>
      ) : schedule?.status === 'unavailable' ? (
        <p role="status" className="text-sm text-muted-foreground">
          <span className="font-medium">Unavailable.</span> {schedule.reason}
        </p>
      ) : readyAt || schedule?.status === 'scheduled' ? (
        <p role="status" className="text-sm text-muted-foreground">
          <span className="font-medium">Scheduled.</span>{' '}
          {readyAt && (
            <>
              The post-fix entrants finish their conversion window on{' '}
              <time dateTime={readyAt}>{date.format(new Date(readyAt))} UTC</time>.
            </>
          )}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Compare this drop-off path for entrants before and after the fix.
        </p>
      )}
      {query.isError && <ErrorState error={query.error} />}
    </section>
  );
}

export function RecoveryValidationHistory({
  scope,
  review,
  recovery,
  history,
  current,
  captures,
}: Omit<ValidationAccountsLocation, 'activation'> & {
  history: ReleaseRecoveryDetail['validation_history'];
  current?: FixRetentionValidation;
  captures?: ReleaseRetentionCapture[];
}) {
  if (!history?.length) return null;

  return (
    <section
      aria-label="Fix validation history"
      className="grid min-w-0 gap-3 border-t border-border pt-4"
    >
      <h5 className="text-sm font-semibold">Fix validation history</h5>
      <RecoveryRetentionHistory
        scope={scope}
        review={review}
        recovery={recovery}
        fixes={current ? [current, ...history] : history}
        currentActivation={current?.activation_id}
      />
      <ul className="grid gap-2">
        {history.map(({ activation_id, window_days, validation, target, assessment }) => {
          const { release_id, after } = validation;
          const id = release_id ?? activation_id;
          return (
            <li key={activation_id} className="min-w-0 rounded-lg border border-border">
              <details>
                <summary className="cursor-pointer px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand">
                  <span className="ml-2 inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 align-middle">
                    <span className="font-medium">
                      {release_id ? 'Release' : 'Activation'} <code title={id}>{shortId(id)}</code>
                    </span>
                    <time className="text-muted-foreground" dateTime={after.from}>
                      {date.format(new Date(after.from))} UTC
                    </time>
                    <span className="text-muted-foreground">
                      {validationDays(window_days)} per period
                    </span>
                    <span>
                      {assessment ? targetVerdicts[assessment.status] : 'Comparison saved'}
                    </span>
                  </span>
                </summary>
                <div className="grid min-w-0 gap-3 border-t border-border px-3 py-3">
                  {target && (
                    <RecoveryValidationTarget
                      target={target}
                      assessment={assessment}
                      showVerdict={false}
                    />
                  )}
                  <RecoveryValidationResults
                    result={validation}
                    captures={captures}
                    minAccounts={target?.min_accounts}
                    location={{ scope, review, recovery, activation: activation_id }}
                  />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RecoveryValidationTarget({
  target,
  assessment,
  showVerdict = true,
}: {
  target: NonNullable<ReleaseRecoveryDetail['validation_target']>;
  assessment: ReleaseRecoveryDetail['validation_assessment'];
  showVerdict?: boolean;
}) {
  const observed = assessment?.observed_reduction_pp;
  const verdict = showVerdict && assessment ? targetVerdicts[assessment.status] : undefined;
  return (
    <div className="grid gap-1 rounded-md border border-border p-3 text-sm">
      <p className="font-medium" role={verdict ? 'status' : undefined}>
        {verdict ?? 'Success target'}
      </p>
      <p className="text-muted-foreground">
        Drop-off reduction of at least {points.format(target.drop_off_reduction_bps / 100)}{' '}
        percentage points, with at least {number.format(target.min_accounts)} accounts reaching the
        measured step in each period.
      </p>
      {observed !== undefined && (
        <p className="text-muted-foreground">
          {observed === 0
            ? 'The drop-off rate was unchanged.'
            : `Drop-off ${observed > 0 ? 'fell' : 'rose'} by ${points.format(Math.abs(observed))} percentage points.`}
        </p>
      )}
    </div>
  );
}

function RecoveryValidationResults({
  result,
  captures,
  minAccounts,
  location,
}: {
  result: ReleaseRecoveryValidation;
  captures?: ReleaseRetentionCapture[];
  minAccounts?: number;
  location: ValidationAccountsLocation;
}) {
  const periods = [result.before, result.after];
  const outcomes = [
    {
      label: 'Reached prior step',
      value: (period: typeof result.before) => number.format(period.reached_step),
    },
    {
      label: 'Completed missed step',
      value: (period: typeof result.before) => rate(period.completed, period.reached_step),
    },
    {
      label: 'Followed drop-off path',
      value: (period: typeof result.before) => rate(period.hit_path, period.reached_step),
    },
  ];
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Each period counts distinct entrants outside the recovery cohort. Rates use accounts that
        reached the prior step.
      </p>
      {result.overlapping_release && (
        <p className="text-sm text-muted-foreground">
          Another release activated within this comparison on{' '}
          <time dateTime={result.overlapping_release.recorded_at}>
            {date.format(new Date(result.overlapping_release.recorded_at))} UTC
          </time>
          .
        </p>
      )}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table aria-label="Funnel outcomes before and after the fix" className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-left">
              <th scope="col" className="px-3 py-2">
                Funnel outcome
              </th>
              <th scope="col" className="px-3 py-2">
                Before fix
              </th>
              <th scope="col" className="px-3 py-2">
                After fix
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <th scope="row" className="px-3 py-2 text-left font-medium">
                Entry window
              </th>
              {periods.map((period) => (
                <td key={period.from} className="px-3 py-2 text-xs text-muted-foreground">
                  <time dateTime={period.from}>{date.format(new Date(period.from))}</time> –{' '}
                  <time dateTime={period.until}>{date.format(new Date(period.until))}</time> UTC
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="px-3 py-2 text-left font-medium">
                Funnel entrants
              </th>
              {periods.map((period) => (
                <td key={period.from} className="px-3 py-2 tabular-nums">
                  {number.format(period.entrants)}
                </td>
              ))}
            </tr>
            {outcomes.map(({ label, value }) => (
              <tr key={label}>
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {label}
                </th>
                {periods.map((period) => (
                  <td key={period.from} className="px-3 py-2 tabular-nums">
                    {value(period)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.segments && (
        <RecoveryValidationSegmentResults
          segments={result.segments}
          snapshots={result.retention_snapshots}
          captures={captures?.filter((capture) => capture.activation_id === location.activation)}
          minAccounts={minAccounts}
          location={location}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Saved <time dateTime={result.saved_at}>{date.format(new Date(result.saved_at))} UTC</time>
      </p>
    </>
  );
}

function RecoveryValidationSegmentResults({
  segments,
  snapshots,
  captures = [],
  minAccounts = 1,
  location,
}: {
  segments: NonNullable<ReleaseRecoveryValidation['segments']>;
  snapshots?: ReleaseRecoveryValidation['retention_snapshots'];
  captures?: ReleaseRetentionCapture[];
  minAccounts?: number;
  location: ValidationAccountsLocation;
}) {
  const [selected, setSelected] = useState<ValidationSegmentSelection>();
  const [captureSegment, setCaptureSegment] = useState<RetentionSegmentSelection>();
  const durationsFor = (index: number) =>
    retentionDurations.filter(
      (days) =>
        !snapshots?.[index]?.[days] &&
        !captures.some(
          (capture) => capture.segment_index === index && capture.follow_up_days === days
        )
    );
  return (
    <div className="grid min-w-0 gap-2">
      <h6 className="text-sm font-semibold">
        Drop-off by <code className="break-all">{segments.property}</code>
      </h6>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table aria-label="Drop-off by segment" className="w-full text-left text-sm tabular-nums">
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Segment
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Before fix
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                After fix
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Change
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {segments.rows.map(({ filter, before, after, drop_off_change_pp: change }, index) => (
              <tr key={`${filter.kind}/${filter.value ?? ''}`} className="align-top">
                <th scope="row" className="max-w-48 break-all px-3 py-2 font-medium">
                  {funnelSegmentLabel(filter)}
                </th>
                {[
                  { key: 'before', ...before },
                  { key: 'after', ...after },
                ].map(({ key, hit_path, reached_step }) => (
                  <td key={key} className="whitespace-nowrap px-3 py-2">
                    <span className="block font-medium">
                      {reached_step ? percent.format(hit_path / reached_step) : '—'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {number.format(hit_path)} of {number.format(reached_step)} accounts
                    </span>
                    {key === 'after' && hit_path > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="link"
                        className="mt-1 flex h-auto px-0 py-1"
                        aria-label={`View affected accounts for ${funnelSegmentLabel(filter)}`}
                        onClick={() =>
                          setSelected({ index, label: funnelSegmentLabel(filter), count: hit_path })
                        }
                      >
                        View affected accounts
                      </Button>
                    )}
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="block font-medium">
                    {change === undefined ? '—' : `${signedPoints.format(change)} pp`}
                  </span>
                  {(before.reached_step < minAccounts || after.reached_step < minAccounts) && (
                    <span className="text-xs text-muted-foreground">Insufficient data</span>
                  )}
                  <ValidationRetentionLink
                    location={location}
                    segment={index}
                    label={funnelSegmentLabel(filter)}
                  />
                  {Object.values(snapshots?.[index] ?? {}).map(
                    ({ follow_up_days: savedDays, target, assessment }) => (
                      <div key={savedDays}>
                        <ValidationRetentionLink
                          location={location}
                          segment={index}
                          label={funnelSegmentLabel(filter)}
                          savedDays={savedDays}
                        />
                        {target && (
                          <FixRetentionTarget
                            target={target}
                            assessment={assessment}
                            showObserved
                          />
                        )}
                      </div>
                    )
                  )}
                  {captures
                    .filter(
                      (capture) =>
                        capture.segment_index === index &&
                        !snapshots?.[index]?.[capture.follow_up_days]
                    )
                    .map((capture) => (
                      <RetentionCaptureStatus
                        key={capture.follow_up_days}
                        capture={capture}
                        location={location}
                        label={funnelSegmentLabel(filter)}
                      />
                    ))}
                  {durationsFor(index).length > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="link"
                      className="mt-1 flex h-auto px-0 py-1"
                      aria-label={`Save when ready for ${funnelSegmentLabel(filter)}`}
                      onClick={() =>
                        setCaptureSegment({ index, label: funnelSegmentLabel(filter) })
                      }
                    >
                      Save when ready
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {captureSegment && (
        <RetentionCaptureDialog
          location={location}
          selection={captureSegment}
          durations={durationsFor(captureSegment.index)}
          onClose={() => setCaptureSegment(undefined)}
        />
      )}
      {selected && (
        <RecoveryValidationAccountsDrawer
          key={selected.index}
          location={location}
          selection={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

function RetentionCaptureStatus({
  capture,
  location,
  label,
}: {
  capture: ReleaseRetentionCapture;
  location: ValidationAccountsLocation;
  label: string;
}) {
  const days = capture.follow_up_days;
  if (capture.status === 'ready') {
    return (
      <ValidationRetentionLink
        location={location}
        segment={capture.segment_index}
        label={label}
        savedDays={days}
      />
    );
  }
  return (
    <div role="status" className="mt-1 max-w-64 whitespace-normal text-xs text-muted-foreground">
      <p>
        {capture.status === 'scheduled' ? (
          <>
            <span className="font-medium">{days}-day capture scheduled.</span> Expected{' '}
            <time dateTime={capture.ready_at}>{date.format(new Date(capture.ready_at))} UTC</time>.
          </>
        ) : (
          <>
            <span className="font-medium">{days}-day capture unavailable.</span> {capture.reason}
          </>
        )}
      </p>
      {capture.target && <FixRetentionTarget target={capture.target} />}
    </div>
  );
}

function RetentionCaptureDialog({
  location: { scope, review, recovery, activation },
  selection,
  durations,
  onClose,
}: {
  location: ValidationAccountsLocation;
  selection: RetentionSegmentSelection;
  durations: FixRetentionDays[];
  onClose: () => void;
}) {
  const schedule = useScheduleFixRetentionCapture(scope, {
    review,
    recovery,
    activation,
    segment: selection.index,
  });
  const [choice, setChoice] = useState<FixRetentionDays>();
  const [targetEnabled, setTargetEnabled] = useState(false);
  const [improvement, setImprovement] = useState('');
  const [accounts, setAccounts] = useState('');
  const days = durations.find((duration) => duration === choice) ?? durations.at(-1);
  const improvementBPS = Math.round(Number(improvement) * 100);
  const minAccounts = Number(accounts);
  const targetValid =
    improvementBPS / 100 === Number(improvement) &&
    improvementBPS >= 1 &&
    improvementBPS <= 10_000 &&
    Number.isInteger(minAccounts) &&
    minAccounts >= 1 &&
    minAccounts <= 200_000;
  return (
    <Modal
      open
      onClose={onClose}
      title="Save when ready"
      description={`Save a retention comparison for ${selection.label} when follow-up completes. The baseline uses an earlier entry window so its follow-up finishes before the fix.`}
      footer={
        <Button
          busy={schedule.isPending}
          disabled={days === undefined || (targetEnabled && !targetValid)}
          onClick={() =>
            days !== undefined &&
            schedule.mutate(
              {
                days,
                target: targetEnabled
                  ? {
                      improvement_bps: improvementBPS,
                      min_accounts: minAccounts,
                    }
                  : undefined,
              },
              { onSuccess: onClose }
            )
          }
        >
          Schedule capture
        </Button>
      }
    >
      <label className="grid gap-1 text-sm font-medium">
        Follow-up duration
        <Select
          value={days ?? ''}
          disabled={schedule.isPending || days === undefined}
          onChange={(event) => {
            schedule.reset();
            setChoice(durations.find((duration) => String(duration) === event.target.value));
          }}
        >
          {durations.map((duration) => (
            <option key={duration} value={duration}>
              {validationDays(duration)}
            </option>
          ))}
        </Select>
      </label>
      <fieldset className="mt-4 grid gap-2" disabled={schedule.isPending}>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={targetEnabled}
            onChange={(event) => setTargetEnabled(event.target.checked)}
          />
          Set a retention target
        </label>
        {targetEnabled && (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Return rate improvement (percentage points)
              <Input
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                value={improvement}
                onChange={(event) => setImprovement(event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Minimum eligible accounts per group
              <Input
                type="number"
                min="1"
                max="200000"
                step="1"
                value={accounts}
                onChange={(event) => setAccounts(event.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              The target is fixed when you schedule the capture.
            </p>
          </div>
        )}
      </fieldset>
      {schedule.isError && <ErrorState error={schedule.error} />}
    </Modal>
  );
}

function RecoveryValidationAccountsDrawer({
  location: { scope, review, recovery, activation },
  selection,
  onClose,
}: {
  location: ValidationAccountsLocation;
  selection: ValidationSegmentSelection;
  onClose: () => void;
}) {
  const query = useReleaseRecoveryValidationAccounts(
    scope,
    review,
    recovery,
    activation,
    selection.index
  );
  const page = query.data?.pages.at(-1);
  const asOf = page?.as_of ?? '';
  const unavailable =
    query.error instanceof ApiError &&
    [
      'analytics_range_archived',
      'release_recovery_validation_accounts_changed',
      'release_recovery_validation_segment_not_found',
    ].includes(query.error.code);
  return (
    <Modal
      open
      title={`Post-fix affected accounts · ${selection.label}`}
      placement="right"
      onClose={onClose}
    >
      {unavailable ? (
        <p role="status" className="text-sm text-muted-foreground">
          {errorMessage(query.error)}
        </p>
      ) : (
        <AccountDrilldownResults
          query={query}
          expectedCount={selection.count}
          utc
          emptyMessage="No accounts followed this path."
          controls={
            page &&
            !page.truncated &&
            page.total === selection.count && (
              <SaveValidationCohort
                location={{ scope, review, recovery, activation }}
                selection={selection}
              />
            )
          }
          activity={{
            scope,
            windowFor: (account, range) => {
              const from = account.events[0]?.at;
              return from ? { from, until: account.window_ends_at } : range;
            },
          }}
          renderAccount={(account) => (
            <FunnelAccountTimeline account={account} asOf={asOf} missing showNextEvent />
          )}
        />
      )}
    </Modal>
  );
}

function SaveValidationCohort({
  location: { scope, review, recovery, activation },
  selection,
}: {
  location: ValidationAccountsLocation;
  selection: ValidationSegmentSelection;
}) {
  const save = useSaveReleaseRecoveryValidationCohort(
    scope,
    review,
    recovery,
    activation,
    selection.index
  );
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  if (save.data) {
    return (
      <div role="status" className="grid gap-1 rounded-md border border-border p-3">
        <p className="break-all text-sm font-medium">Saved “{save.data.name}”</p>
        <SavedAccountCohortDetails cohort={save.data} />
        <Button asChild size="sm" variant="outline" className="mt-2 w-fit">
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: scope.slug }}
            search={{
              tab: 'analytics',
              analyticsView: 'retention',
              retentionCohort: save.data.id,
              env: scope.environment === 'production' ? undefined : scope.environment,
              analyticsOrg: scope.organization,
              analyticsAccount: scope.organization ? undefined : scope.accountId,
            }}
          >
            Analyze in Retention
          </Link>
        </Button>
      </div>
    );
  }
  if (!editing) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="w-fit"
        onClick={() => setEditing(true)}
      >
        Save as cohort
      </Button>
    );
  }
  return (
    <form
      className="grid gap-2 rounded-md border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !save.isPending) save.mutate(name.trim());
      }}
    >
      <label className="grid gap-1 text-sm font-medium">
        Cohort name
        <Input
          value={name}
          maxLength={128}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Save all {number.format(selection.count)} affected accounts as a snapshot for Retention.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" busy={save.isPending} disabled={!name.trim()}>
          Save cohort
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={save.isPending}
          onClick={() => {
            setEditing(false);
            save.reset();
          }}
        >
          Cancel
        </Button>
      </div>
      {save.isError && <ErrorState error={save.error} />}
    </form>
  );
}

function rate(accounts: number, eligible: number) {
  return eligible ? `${number.format(accounts)} (${percent.format(accounts / eligible)})` : '—';
}
