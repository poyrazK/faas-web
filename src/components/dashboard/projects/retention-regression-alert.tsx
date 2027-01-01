import { useId, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChannelPicker } from '@/components/dashboard/notification-channels';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Timestamp } from '@/components/ui/timestamp';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import {
  compareAnalyticsTimestamps,
  useSavedInsightChannels,
  useSavedRetentionAlert,
  useSaveInsight,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';
import { EntryEventPropertyField, validEntryEventProperty } from './entry-event-property';
import { reportField, reportPanel } from './product-report-controls';
import { SavedRetentionMissedAccountsDrawer } from './retention-accounts';
import { RetentionAlertFollowUps } from './retention-follow-up';

const comparison = 'retention_period_drop';
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function checkpointLabel(period: string | undefined, checkpoint = 7) {
  return `${period === 'week' ? 'Week' : 'Day'} ${checkpoint}`;
}

export function RetentionRegressionAlert({
  scope,
  report,
}: {
  scope: Scope;
  report: SavedInsight;
}) {
  const [editing, setEditing] = useState(false);
  const title = useId();
  const alert = report.alert?.comparison === comparison ? report.alert : undefined;
  const checkpoint = checkpointLabel(report.retention?.period, report.retention?.periods || 7);
  const unit = report.retention?.unit === 'subject' ? 'users' : 'accounts';
  const waiting =
    !report.last_run_at || compareAnalyticsTimestamps(report.last_run_at, report.updated_at) < 0;
  const firing = report.alert_state === 'firing';
  const status = report.last_error
    ? 'Check failed'
    : waiting
      ? 'Waiting for next check'
      : report.last_value === undefined
        ? firing
          ? 'Firing · awaiting eligible cohorts'
          : 'Waiting for eligible cohorts'
        : firing
          ? 'Firing'
          : 'Within threshold';

  return (
    <section aria-labelledby={title} className="grid gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={title} className="text-sm font-semibold">
          Retention regression alert
        </h3>
        {!editing && (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
            {alert ? 'Edit alert' : 'Configure alert'}
          </Button>
        )}
      </div>
      {alert && (
        <div className="grid gap-2 text-sm" aria-live="polite">
          <dl className="grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Latest change</dt>
              <dd>
                {waiting || report.last_value === undefined
                  ? '—'
                  : `${signed.format(-report.last_value * 100)} pp`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last checked</dt>
              <dd>
                <Timestamp value={report.last_run_at} mode="absolute" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd>{status}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            Alert if {checkpoint} retention drops by {number.format(alert.threshold * 100)} pp or
            more, with at least {number.format(alert.min_entrants ?? 0)} eligible {unit} in each
            cohort.
          </p>
          {alert.segment_property && (
            <p className="text-xs text-muted-foreground">
              Break down the drop by <span className="font-medium">{alert.segment_property}</span>.
            </p>
          )}
          {report.last_error && (
            <p className="break-words text-xs text-status-warning">{report.last_error}</p>
          )}
        </div>
      )}
      {editing && (
        <EditRetentionRegressionAlert
          scope={scope}
          report={report}
          onClose={() => setEditing(false)}
        />
      )}
    </section>
  );
}

function EditRetentionRegressionAlert({
  scope,
  report,
  onClose,
}: {
  scope: Scope;
  report: SavedInsight;
  onClose: () => void;
}) {
  const [original] = useState(report);
  const existing = original.alert?.comparison === comparison ? original.alert : undefined;
  const [enabled, setEnabled] = useState(true);
  const [threshold, setThreshold] = useState(
    existing ? String(Number((existing.threshold * 100).toPrecision(15))) : '5'
  );
  const [minimum, setMinimum] = useState(String(existing?.min_entrants ?? 50));
  const [segmentProperty, setSegmentProperty] = useState(existing?.segment_property ?? '');
  const [channelIds, setChannelIds] = useState(original.channel_ids ?? []);
  const channels = useSavedInsightChannels(scope);
  const save = useSaveInsight(scope);
  const id = useId();
  const unit = original.retention?.unit === 'subject' ? 'users' : 'accounts';
  const period = original.retention?.period === 'week' ? 'weekly' : 'daily';
  const checkpoint = checkpointLabel(original.retention?.period, original.retention?.periods || 7);
  const comparisonCohort = Boolean(original.retention?.comparison_cohort);
  const valid =
    !comparisonCohort &&
    Number(threshold) > 0 &&
    Number(threshold) <= 100 &&
    Number.isInteger(Number(minimum)) &&
    Number(minimum) >= 1 &&
    Number(minimum) <= 200_000 &&
    validEntryEventProperty(segmentProperty);
  const hasNotifications = enabled || Boolean(original.digest);
  const available = channelIds.filter((channelId) =>
    channels.data?.some((channel) => channel.id === channelId)
  );
  const changed =
    original.updated_at !== report.updated_at ||
    (save.error instanceof ApiError && save.error.code === 'saved_insight_changed');
  const canSave = !changed && (!enabled || valid) && (!hasNotifications || available.length > 0);
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave || save.isPending) return;
        const { key, name, kind, retention, range_days, digest } = original;
        save.mutate(
          {
            updatedAt: original.updated_at,
            body: {
              key,
              name,
              kind,
              retention,
              range_days,
              ...(digest && { digest }),
              ...(enabled && {
                alert: {
                  comparison,
                  threshold: Number(threshold) / 100,
                  min_entrants: Number(minimum),
                  ...(segmentProperty && { segment_property: segmentProperty }),
                },
              }),
              ...(hasNotifications && { channel_ids: available }),
            },
          },
          { onSuccess: onClose }
        );
      }}
    >
      <p className="text-sm text-muted-foreground">
        Compares {checkpoint} retention for the two latest completed {period} entry cohorts.
      </p>
      {original.alert && !existing && (
        <p className="text-sm text-muted-foreground">
          Saving this alert replaces the report’s fixed threshold rule.
        </p>
      )}
      {comparisonCohort && enabled && (
        <p className="text-sm text-muted-foreground">
          Choose a report with a single cohort to configure this alert.
        </p>
      )}
      <fieldset className="grid gap-3" disabled={save.isPending}>
        {existing && (
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            Enable regression alert
          </label>
        )}
        {enabled && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={reportField}>
              Drop threshold (percentage points)
              <Input
                type="number"
                min="0"
                max="100"
                step="any"
                required
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
              />
            </label>
            <label className={reportField}>
              Minimum eligible {unit} per cohort
              <Input
                type="number"
                min="1"
                max="200000"
                step="1"
                required
                value={minimum}
                onChange={(event) => setMinimum(event.target.value)}
              />
            </label>
            <EntryEventPropertyField
              scope={scope}
              step={original.retention?.start}
              label="Alert breakdown property (optional)"
              value={segmentProperty}
              onChange={setSegmentProperty}
            />
          </div>
        )}
        {hasNotifications && (
          <ChannelPicker
            value={available}
            onChange={setChannelIds}
            idPrefix={id}
            optionsQuery={channels}
            limitNote="A saved report can notify up to five channels."
            emptyAction={
              scope.organization ? (
                <span>Ask a workspace administrator to configure a notification channel.</span>
              ) : undefined
            }
          />
        )}
      </fieldset>
      {(changed || save.error) && (
        <p role="alert" className="text-sm text-status-critical">
          {changed
            ? 'This saved report changed. Close and reopen the alert editor.'
            : errorMessage(save.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!canSave} busy={save.isPending}>
          {enabled ? 'Save alert' : 'Turn off alert'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function RetentionAlertSnapshotView({
  scope,
  report,
  alertId,
}: {
  scope: Scope;
  report: string;
  alertId: string;
}) {
  const saved = useSavedRetentionAlert(scope, report, alertId);
  const [selectedSegment, setSelectedSegment] = useState<number>();
  if (saved.isPending) return <LoadingState message="Loading saved retention comparison…" />;
  if (saved.isError) return <ErrorState error={saved.error} onRetry={() => void saved.refetch()} />;
  const snapshot = saved.data;
  const checkpoint = checkpointLabel(snapshot.period, snapshot.checkpoint);
  const unit = snapshot.unit === 'subject' ? 'users' : 'accounts';
  const selected =
    selectedSegment === undefined ? undefined : snapshot.segments?.rows[selectedSegment];
  return (
    <section className={reportPanel} aria-label="Saved retention alert comparison">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{snapshot.report_name} · Retention alert</h2>
        <Button asChild size="sm" variant="outline">
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: scope.slug }}
            search={(current) => ({
              ...current,
              retentionAlert: undefined,
              retentionFollowUp: undefined,
            })}
          >
            Back to Retention
          </Link>
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {checkpoint} retention dropped <strong>{number.format(snapshot.drop * 100)} pp</strong>.
        Alert threshold {number.format(snapshot.alert.threshold * 100)} pp, with at least{' '}
        {number.format(snapshot.alert.min_entrants ?? 0)} eligible {unit} per cohort.
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table
          aria-label="Retention alert cohorts"
          className="w-full text-left text-sm tabular-nums"
        >
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Entry cohort
              </th>
              <th scope="col" className="px-3 py-2">
                Return rate
              </th>
              <th scope="col" className="px-3 py-2">
                Returned / eligible
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(['previous', 'current'] as const).map((side) => {
              const cohort = snapshot[side];
              return (
                <tr key={side}>
                  <th scope="row" className="px-3 py-2 font-medium">
                    {side === 'previous' ? 'Previous cohort' : 'Latest cohort'}
                    <span className="block whitespace-nowrap text-xs font-normal text-muted-foreground">
                      <time dateTime={cohort.from}>{date.format(new Date(cohort.from))}</time> –{' '}
                      <time dateTime={cohort.until}>{date.format(new Date(cohort.until))}</time> UTC
                    </span>
                  </th>
                  <td className="px-3 py-2">{percent.format(cohort.rate)}</td>
                  <td className="px-3 py-2">
                    {number.format(cohort.returned)} / {number.format(cohort.eligible)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {snapshot.segments && (
        <RetentionAlertBreakdown
          segments={snapshot.segments}
          onOpenSegment={
            snapshot.missed_accounts_captured && snapshot.unit === 'customer'
              ? setSelectedSegment
              : undefined
          }
        />
      )}
      <RetentionAlertFollowUps
        scope={scope}
        report={report}
        alertId={alertId}
        followUps={snapshot.follow_ups ?? []}
      />
      {selectedSegment !== undefined && selected && (
        <SavedRetentionMissedAccountsDrawer
          key={`${alertId}:${selectedSegment}`}
          scope={scope}
          report={report}
          alertId={alertId}
          alertAt={snapshot.occurred_at}
          segment={selectedSegment}
          followUpAvailable={Boolean(snapshot.return_step?.event)}
          canNotifyMissedTarget={Boolean(snapshot.can_notify_missed_target)}
          title={`Accounts that missed ${checkpoint} · ${retentionSegmentLabel(selected)}`}
          onClose={() => setSelectedSegment(undefined)}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Alert triggered <Timestamp value={snapshot.occurred_at} mode="absolute" />
      </p>
    </section>
  );
}

type RetentionAlertSegments = components['schemas']['RetentionAlertSegments'];
type RetentionAlertSegment = RetentionAlertSegments['rows'][number];

export function retentionSegmentLabel(row: Pick<RetentionAlertSegment, 'kind' | 'value'>) {
  if (row.kind === 'missing') return 'No property value';
  if (row.kind === 'other') return 'Other values';
  return row.value || 'Empty value';
}

function SegmentCounts({
  counts,
  drilldown,
}: {
  counts: RetentionAlertSegment['current'];
  drilldown?: { label: string; open: () => void };
}) {
  const missed = counts.eligible - counts.returned;
  return (
    <td className="whitespace-nowrap px-3 py-2">
      {counts.rate === undefined ? '—' : percent.format(counts.rate)}
      <span className="block text-xs text-muted-foreground">
        {number.format(counts.returned)} / {number.format(counts.eligible)}
      </span>
      {drilldown && missed > 0 && (
        <button
          type="button"
          className="mt-1 rounded-sm text-xs font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
          aria-label={`View ${number.format(missed)} missed accounts for ${drilldown.label}`}
          onClick={drilldown.open}
        >
          {number.format(missed)} missed
        </button>
      )}
    </td>
  );
}

function RetentionAlertBreakdown({
  segments,
  onOpenSegment,
}: {
  segments: RetentionAlertSegments;
  onOpenSegment?: (segment: number) => void;
}) {
  const points = (value: number) => `${signed.format(value * 100)} pp`;
  return (
    <div className="grid gap-3 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">Where retention fell</h3>
      <p className="text-sm text-muted-foreground">
        Grouped by <strong className="font-medium text-foreground">{segments.property}</strong> on
        the entry event. Positive contributions add to the drop. Negative contributions offset it.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Retention changes within segments</dt>
          <dd className="text-sm font-medium tabular-nums">{points(segments.within_segment)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Changes in the mix of entrants</dt>
          <dd className="text-sm font-medium tabular-nums">{points(segments.cohort_mix)}</dd>
        </div>
      </dl>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table
          aria-label="Contributions to the retention drop"
          className="w-full text-left text-sm tabular-nums"
        >
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Segment
              </th>
              <th scope="col" className="px-3 py-2">
                Previous cohort
              </th>
              <th scope="col" className="px-3 py-2">
                Latest cohort
              </th>
              <th scope="col" className="px-3 py-2">
                Contribution to drop
              </th>
              <th scope="col" className="px-3 py-2">
                Within segment
              </th>
              <th scope="col" className="px-3 py-2">
                Cohort mix
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {segments.rows.map((row, index) => (
              <tr key={`${row.kind}:${row.value ?? ''}`}>
                <th scope="row" className="max-w-44 break-words px-3 py-2 font-medium">
                  {retentionSegmentLabel(row)}
                </th>
                <SegmentCounts counts={row.previous} />
                <SegmentCounts
                  counts={row.current}
                  drilldown={
                    onOpenSegment && {
                      label: retentionSegmentLabel(row),
                      open: () => onOpenSegment(index),
                    }
                  }
                />
                <td className="whitespace-nowrap px-3 py-2 font-medium">
                  {points(row.contribution)}
                </td>
                <td className="whitespace-nowrap px-3 py-2">{points(row.within_segment)}</td>
                <td className="whitespace-nowrap px-3 py-2">{points(row.cohort_mix)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Cohort counts show returned / eligible.</p>
    </div>
  );
}
