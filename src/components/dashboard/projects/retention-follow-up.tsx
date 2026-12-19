import { useEffect, useId, useState } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import type { components } from '@/lib/api/schema';
import {
  useRetentionFollowUp,
  useSaveRetentionFollowUpCohort,
  type DashboardRetentionFollowUp,
  type RetentionFollowUpSelection,
  type Scope,
} from '@/lib/api/product-analytics';
import { PinAnalyticsDashboardCard } from './pin-analytics-dashboard-card';
import { FollowUpTarget } from './retention-follow-up-target';
import { RetentionFollowUpTrend, retentionFollowUpTrendPoints } from './retention-follow-up-trend';

const projectRoute = getRouteApi('/dashboard/projects/$projectSlug');

const dayMs = 86_400_000;
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const points = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function RetentionFollowUpStatus({ scope, cohortId }: { scope: Scope; cohortId: string }) {
  const followUp = useRetentionFollowUp(scope, cohortId);
  if (followUp.isPending) return <LoadingState message="Loading follow-up…" />;
  if (followUp.isError) {
    return <ErrorState error={followUp.error} onRetry={() => void followUp.refetch()} />;
  }

  return <RetentionFollowUpResult progress={followUp.data} />;
}

type RetentionFollowUpProgress = components['schemas']['RetentionFollowUpProgress'];
type RetentionAlertFollowUp = components['schemas']['RetentionAlertFollowUp'];

function RetentionFollowUpResult({ progress }: { progress: RetentionFollowUpProgress }) {
  const windowLabel =
    progress.status === 'observing'
      ? 'Follow-up ends'
      : progress.status === 'complete'
        ? 'Follow-up ended'
        : 'Window end';
  return (
    <div className="grid gap-1 text-xs text-muted-foreground">
      {progress.returned === undefined ? (
        <p role="status">
          {progress.finalized_at
            ? 'Event history was unavailable at closeout.'
            : 'The follow-up window starts outside available event history.'}
        </p>
      ) : (
        <p role="status" className="text-sm font-medium tabular-nums text-foreground">
          {count.format(progress.returned)} of {count.format(progress.accounts)} accounts returned
          {progress.finalized_at && progress.accounts > 0 && (
            <> ({percent.format(progress.returned / progress.accounts)})</>
          )}
        </p>
      )}
      {!progress.finalized_at && (
        <p>
          {windowLabel}{' '}
          <time dateTime={progress.until}>{date.format(new Date(progress.until))}</time> UTC
        </p>
      )}
      {progress.available !== undefined && progress.available < progress.accounts && (
        <p>
          {count.format(progress.available)} saved accounts{' '}
          {progress.finalized_at ? 'were available at closeout' : 'are available for measurement'}.
        </p>
      )}
      <FollowUpTarget target={progress.target_return_rate_bps} verdict={progress.target_verdict} />
      {progress.finalized_at ? (
        <p>
          Saved{' '}
          <time dateTime={progress.finalized_at}>
            {date.format(new Date(progress.finalized_at))}
          </time>{' '}
          UTC. {progress.returned === undefined ? 'Window cutoff' : 'Measurement cutoff'}{' '}
          <time dateTime={progress.observed_until}>
            {date.format(new Date(progress.observed_until))}
          </time>{' '}
          UTC.
        </p>
      ) : progress.status === 'complete' ? (
        <p>Closeout pending.</p>
      ) : null}
    </div>
  );
}

export function RetentionAlertFollowUps({
  scope,
  report,
  alertId,
  followUps,
}: {
  scope: Scope;
  report: string;
  alertId: string;
  followUps: RetentionAlertFollowUp[];
}) {
  const selection = projectRoute.useSearch({
    select: ({ retentionFollowUp }) => retentionFollowUp,
  });
  const navigate = projectRoute.useNavigate();
  if (followUps.length === 0 && !selection) return null;
  const selected = followUps.find(({ cohort_id }) => cohort_id === selection?.cohort_id);
  const unavailable =
    selection &&
    !selected?.earlier_follow_ups?.some(
      ({ cohort_id }) => cohort_id === selection.baseline_cohort_id
    );
  const selectComparison = (retentionFollowUp?: RetentionFollowUpSelection) =>
    void navigate({
      search: (current) => ({ ...current, retentionFollowUp }),
      replace: true,
      resetScroll: false,
    });
  return (
    <section className="grid gap-3 border-t border-border pt-4" aria-label="Retention follow-ups">
      <h3 className="text-sm font-semibold">Retention follow-ups</h3>
      {unavailable && (
        <p role="status" className="text-sm text-muted-foreground">
          This saved follow-up comparison is unavailable.
        </p>
      )}
      {followUps.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {followUps.map((followUp) => (
            <li key={followUp.cohort_id} className="grid gap-2 px-3 py-2.5">
              <Link
                className="w-fit break-all text-sm font-medium text-brand hover:underline"
                to="/dashboard/projects/$projectSlug"
                params={{ projectSlug: scope.slug }}
                search={{
                  tab: 'analytics',
                  analyticsView: 'retention',
                  retentionCohort: followUp.cohort_id,
                  env: scope.environment === 'production' ? undefined : scope.environment,
                  analyticsOrg: scope.organization,
                  analyticsAccount: scope.organization ? undefined : scope.accountId,
                }}
              >
                {followUp.name}
              </Link>
              {followUp.result ? (
                <>
                  <RetentionFollowUpResult progress={followUp.result} />
                  {followUp.result.finalized_at &&
                    followUp.result.returned !== undefined &&
                    followUp.result.accounts > 0 && (
                      <CompareRetentionFollowUps
                        scope={scope}
                        source={{ report_key: report, alert_id: alertId }}
                        followUp={followUp}
                        baselineId={
                          selected === followUp ? selection?.baseline_cohort_id : undefined
                        }
                        onSelect={(baseline_cohort_id) =>
                          selectComparison(
                            baseline_cohort_id
                              ? { cohort_id: followUp.cohort_id, baseline_cohort_id }
                              : undefined
                          )
                        }
                      />
                    )}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    Pending closeout · Window cutoff{' '}
                    <time dateTime={followUp.until}>{date.format(new Date(followUp.until))}</time>{' '}
                    UTC
                  </p>
                  <FollowUpTarget target={followUp.target_return_rate_bps} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CompareRetentionFollowUps({
  scope,
  source,
  followUp,
  baselineId,
  onSelect,
}: {
  scope: Scope;
  source: Pick<DashboardRetentionFollowUp, 'report_key' | 'alert_id'>;
  followUp: RetentionAlertFollowUp;
  baselineId?: string;
  onSelect: (id?: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pinning, setPinning] = useState<'comparison' | 'trend'>();
  const [showTrend, setShowTrend] = useState(false);
  const trendId = useId();
  const open = editing || Boolean(baselineId);
  const options = followUp.earlier_follow_ups ?? [];
  const earlier = options.find((baseline) => baseline.cohort_id === baselineId);
  const current = followUp.result;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => {
            setEditing(!open);
            setPinning(undefined);
            if (baselineId) onSelect();
          }}
        >
          Compare follow-ups
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={showTrend}
          aria-controls={showTrend ? trendId : undefined}
          onClick={() => {
            setShowTrend(!showTrend);
            setPinning(undefined);
          }}
        >
          View recovery trend
        </Button>
      </div>
      {showTrend && (
        <>
          <RetentionFollowUpTrend
            scope={scope}
            points={retentionFollowUpTrendPoints(followUp)}
            defaultCohortId={followUp.cohort_id}
            id={trendId}
          />
          {pinning === 'trend' ? (
            <PinAnalyticsDashboardCard
              scope={scope}
              card={{ retention_recovery_trend: { ...source, cohort_id: followUp.cohort_id } }}
            />
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => setPinning('trend')}
            >
              Pin recovery trend to dashboard
            </Button>
          )}
        </>
      )}
      {open && (
        <div className="grid gap-3">
          {options.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No earlier finalized follow-up matches this segment, return event, and window.
            </p>
          ) : (
            <label className="grid w-full max-w-sm gap-1 text-sm font-medium">
              Earlier follow-up
              <Select
                value={earlier?.cohort_id ?? ''}
                onChange={(event) => {
                  setEditing(true);
                  setPinning(undefined);
                  onSelect(event.target.value || undefined);
                }}
              >
                <option value="">Choose a follow-up</option>
                {options.map(({ cohort_id, name, result }) => (
                  <option key={cohort_id} value={cohort_id}>
                    {name} · {date.format(new Date(result.until))} UTC
                  </option>
                ))}
              </Select>
            </label>
          )}
          {current && earlier && (
            <>
              <FollowUpComparisonResults
                currentName={followUp.name}
                current={current}
                earlierName={earlier.name}
                earlier={earlier.result}
              />
              {pinning === 'comparison' ? (
                <PinAnalyticsDashboardCard
                  key={earlier.cohort_id}
                  scope={scope}
                  card={{
                    retention_follow_up: {
                      ...source,
                      cohort_id: followUp.cohort_id,
                      baseline_cohort_id: earlier.cohort_id,
                    },
                  }}
                />
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => setPinning('comparison')}
                >
                  Add to dashboard
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function FollowUpComparisonResults({
  currentName,
  current,
  earlierName,
  earlier,
}: {
  currentName: string;
  current: RetentionFollowUpProgress;
  earlierName: string;
  earlier: RetentionFollowUpProgress;
}) {
  if (current.returned === undefined || earlier.returned === undefined || earlier.accounts <= 0)
    return null;
  const currentRate = current.returned / current.accounts;
  const earlierRate = earlier.returned / earlier.accounts;
  const rows = [
    { name: currentName, result: current, returned: current.returned, rate: currentRate },
    { name: earlierName, result: earlier, returned: earlier.returned, rate: earlierRate },
  ];
  return (
    <div className="grid gap-2">
      <p className="text-sm" aria-live="polite">
        Return rate difference{' '}
        <strong className="tabular-nums">
          {points.format((currentRate - earlierRate) * 100)} pp
        </strong>
      </p>
      <div className="overflow-x-auto rounded-md border border-border">
        <table aria-label="Follow-up comparison" className="w-full text-left text-sm tabular-nums">
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Cohort
              </th>
              <th scope="col" className="px-3 py-2">
                Returned / saved
              </th>
              <th scope="col" className="px-3 py-2">
                Return rate
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ name, result, returned, rate }) => (
              <tr key={name}>
                <th scope="row" className="break-words px-3 py-2 font-medium">
                  {name}
                </th>
                <td className="whitespace-nowrap px-3 py-2">
                  {count.format(returned)} / {count.format(result.accounts)}
                  {result.available !== undefined && result.available < result.accounts && (
                    <span className="block text-xs text-muted-foreground">
                      {count.format(result.available)} available at closeout
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {percent.format(rate)}
                  <FollowUpTarget
                    target={result.target_return_rate_bps}
                    verdict={result.target_verdict}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SaveRetentionFollowUp({
  scope,
  report,
  alertId,
  alertAt,
  segment,
  canNotifyMissedTarget,
}: {
  scope: Scope;
  report: string;
  alertId: string;
  alertAt: string;
  segment: number;
  canNotifyMissedTarget: boolean;
}) {
  const save = useSaveRetentionFollowUpCohort(scope, report, alertId, segment);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [days, setDays] = useState('14');
  const [target, setTarget] = useState('');
  const [notifyIfMissed, setNotifyIfMissed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const cutoff = Date.parse(alertAt) + Number(days) * dayMs;
  const targetAvailable = now < cutoff;
  const targetBPS = Math.round(Number(target) * 100);
  const targetValid =
    !target ||
    (targetAvailable &&
      targetBPS >= 1 &&
      targetBPS <= 10_000 &&
      targetBPS / 100 === Number(target));
  useEffect(() => {
    if (!editing || !targetAvailable || save.isSuccess) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(cutoff - now, dayMs));
    return () => window.clearTimeout(timer);
  }, [cutoff, editing, now, save.isSuccess, targetAvailable]);

  if (save.data) {
    return (
      <section
        className="grid gap-2 rounded-lg border border-border p-3"
        aria-label="Saved follow-up cohort"
      >
        <h3 className="break-words text-sm font-medium">{save.data.name}</h3>
        <RetentionFollowUpStatus scope={scope} cohortId={save.data.id} />
        {save.data.source.retention_follow_up?.notify_if_target_missed && (
          <p className="text-xs text-muted-foreground">Missed-target notifications enabled.</p>
        )}
        <Button asChild size="sm" variant="outline" className="w-fit">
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
            Open saved cohort
          </Link>
        </Button>
      </section>
    );
  }
  if (!editing) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="w-fit"
        onClick={() => {
          setNow(Date.now());
          setEditing(true);
        }}
      >
        Save as follow-up cohort
      </Button>
    );
  }
  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const submittedAt = Date.now();
        if (target && submittedAt >= cutoff) {
          setNow(submittedAt);
          return;
        }
        if (name.trim() && targetValid && !save.isPending)
          save.mutate({
            name: name.trim(),
            follow_up_days: Number(days),
            ...(target ? { target_return_rate_bps: targetBPS } : {}),
            ...(target && notifyIfMissed && canNotifyMissedTarget
              ? { notify_if_target_missed: true }
              : {}),
          });
      }}
    >
      <label className="grid gap-1 text-sm font-medium">
        Cohort name
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={128}
          required
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Follow-up window
        <Select
          value={days}
          onChange={(event) => {
            setNow(Date.now());
            setDays(event.target.value);
          }}
        >
          <option value="7">7 days after the alert</option>
          <option value="14">14 days after the alert</option>
          <option value="30">30 days after the alert</option>
        </Select>
      </label>
      {(targetAvailable || target) && (
        <label className="grid gap-1 text-sm font-medium">
          Return target (%){' '}
          <span className="text-xs font-normal text-muted-foreground">Optional</span>
          <Input
            type="number"
            min={0.01}
            max={100}
            step={0.01}
            value={target}
            onChange={(event) => {
              setTarget(event.target.value);
              if (!event.target.value) setNotifyIfMissed(false);
            }}
          />
          {!targetAvailable && (
            <span className="text-xs font-normal text-muted-foreground">
              The window ended. Clear the target to save this cohort.
            </span>
          )}
        </label>
      )}
      {target && targetAvailable && (
        <label className="flex items-start gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="mt-0.5 accent-brand"
            checked={canNotifyMissedTarget && notifyIfMissed}
            disabled={!canNotifyMissedTarget || !targetValid}
            onChange={(event) => setNotifyIfMissed(event.target.checked)}
          />
          <span>
            Notify if target is missed
            <span className="block text-xs font-normal text-muted-foreground">
              {canNotifyMissedTarget
                ? 'Uses the retention alert’s configured channels at closeout.'
                : 'Configure a notification channel on the retention alert to enable this.'}
            </span>
          </span>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          busy={save.isPending}
          disabled={!name.trim() || !targetValid}
        >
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
