import { useId, useState } from 'react';
import { ChannelPicker } from '@/components/dashboard/notification-channels';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Timestamp } from '@/components/ui/timestamp';
import { ApiError, errorMessage } from '@/lib/api/errors';
import {
  compareAnalyticsTimestamps,
  useSavedInsightChannels,
  useSaveInsight,
  type SavedInsight,
  type SavedInsightAlert,
  type Scope,
} from '@/lib/api/product-analytics';
import { reportField } from './product-report-controls';
import { EntryEventPropertyField, validEntryEventProperty } from './entry-event-property';

const regressionComparison = 'previous_period_drop';
type FixedComparison = Exclude<
  SavedInsightAlert['comparison'],
  typeof regressionComparison | 'retention_period_drop'
>;
const comparisons: Record<FixedComparison, string> = {
  lt: 'Below',
  lte: 'At or below',
  gt: 'Above',
  gte: 'At or above',
};
function fixedComparison(value?: SavedInsightAlert['comparison']): FixedComparison {
  return value && value !== regressionComparison && value !== 'retention_period_drop'
    ? value
    : 'lt';
}

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 6 });
const count = new Intl.NumberFormat();
const points = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 });
const signedPoints = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

export function FunnelConversionAlert({ scope, report }: { scope: Scope; report: SavedInsight }) {
  const [editing, setEditing] = useState(false);
  const titleId = useId();
  const alert = report.alert;
  const regression = alert?.comparison === regressionComparison;
  const waiting =
    !report.last_run_at || compareAnalyticsTimestamps(report.last_run_at, report.updated_at) < 0;
  const firing = report.alert_state === 'firing';
  let status = 'Within threshold';
  if (firing)
    status =
      regression && report.last_value === undefined
        ? 'Firing · awaiting eligible periods'
        : 'Firing';
  else if (waiting) status = 'Waiting for next check';
  else if (report.last_error) status = 'Check failed';
  else if (report.last_value === undefined)
    status = regression ? 'Waiting for eligible periods' : 'No conversion data';

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4" aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="text-sm font-semibold">
          Conversion alert
        </h3>
        {!editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            {report.alert ? 'Edit alert' : 'Configure alert'}
          </Button>
        )}
      </div>
      {alert && (
        <div className="flex flex-col gap-2 text-sm" aria-live="polite">
          <dl className="grid gap-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">
                {alert.comparison === regressionComparison
                  ? 'Alert when conversion drops by'
                  : 'Alert when conversion is'}
              </dt>
              <dd>
                {alert.comparison === regressionComparison
                  ? `${points.format(alert.threshold * 100)} pp or more`
                  : `${comparisons[fixedComparison(alert.comparison)]} ${percent.format(alert.threshold)}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                {regression ? 'Latest change' : 'Latest conversion'}
              </dt>
              <dd>
                {report.last_value === undefined || (regression && waiting)
                  ? '—'
                  : regression
                    ? `${signedPoints.format(-report.last_value * 100)} pp`
                    : percent.format(report.last_value)}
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
              <dd className={firing ? 'text-status-warning' : undefined}>{status}</dd>
            </div>
          </dl>
          {regression && (
            <p className="text-xs text-muted-foreground">
              Compared with the previous period, with at least{' '}
              {count.format(alert.min_entrants ?? 0)} entrants in each.
              {alert.segment_property && (
                <>
                  {' '}
                  Saved comparisons show segments by <code>{alert.segment_property}</code>.
                </>
              )}
            </p>
          )}
          {report.last_error && (
            <p className="break-words text-xs text-status-warning">{report.last_error}</p>
          )}
        </div>
      )}
      {editing && (
        <EditFunnelAlert scope={scope} report={report} onClose={() => setEditing(false)} />
      )}
    </section>
  );
}

function EditFunnelAlert({
  scope,
  report,
  onClose,
}: {
  scope: Scope;
  report: SavedInsight;
  onClose: () => void;
}) {
  const [original] = useState(report);
  const [enabled, setEnabled] = useState(true);
  const existing = original.alert;
  const [regression, setRegression] = useState(existing?.comparison === regressionComparison);
  const [comparison, setComparison] = useState<FixedComparison>(
    fixedComparison(existing?.comparison)
  );
  const existingThreshold = existing
    ? String(Number((existing.threshold * 100).toPrecision(15)))
    : '';
  const [threshold, setThreshold] = useState(
    existing?.comparison !== regressionComparison ? existingThreshold : ''
  );
  const [dropThreshold, setDropThreshold] = useState(
    existing?.comparison === regressionComparison ? existingThreshold : '5'
  );
  const [minEntrants, setMinEntrants] = useState(String(existing?.min_entrants ?? 100));
  const [segmentProperty, setSegmentProperty] = useState(existing?.segment_property ?? '');
  const [channelIDs, setChannelIDs] = useState(original.channel_ids ?? []);
  const id = useId();
  const channels = useSavedInsightChannels(scope);
  const save = useSaveInsight(scope);
  const hasNotifications = enabled || Boolean(original.digest);
  const availableIDs = channelIDs.filter((id) =>
    channels.data?.some((channel) => channel.id === id)
  );
  const changed =
    original.updated_at !== report.updated_at ||
    (save.error instanceof ApiError && save.error.code === 'saved_insight_changed');
  const enteredThreshold = regression ? dropThreshold : threshold;
  const rate = Number(enteredThreshold);
  const validThreshold =
    enteredThreshold.trim() !== '' && Number.isFinite(rate) && rate >= 0 && rate <= 100;
  const entrants = Number(minEntrants);
  const canCompare = !original.funnel?.comparison_cohort;
  const validRegression =
    canCompare &&
    rate > 0 &&
    Number.isInteger(entrants) &&
    entrants >= 1 &&
    entrants <= 200_000 &&
    validEntryEventProperty(segmentProperty);
  const canSave =
    !changed &&
    (!enabled || (validThreshold && (!regression || validRegression))) &&
    (!hasNotifications || availableIDs.length > 0);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave || save.isPending) return;
        const { key, name, kind, funnel, range_days, digest } = original;
        const alert: SavedInsightAlert = regression
          ? {
              comparison: regressionComparison,
              threshold: rate / 100,
              min_entrants: entrants,
              ...(segmentProperty && { segment_property: segmentProperty }),
            }
          : { comparison, threshold: rate / 100 };
        save.mutate(
          {
            updatedAt: original.updated_at,
            body: {
              key,
              name,
              kind,
              funnel,
              range_days,
              ...(digest && { digest }),
              ...(enabled && { alert }),
              ...(hasNotifications && { channel_ids: availableIDs }),
            },
          },
          { onSuccess: onClose }
        );
      }}
    >
      <p className="text-sm text-muted-foreground">
        {regression
          ? `The alert compares two ${original.range_days ?? 7}-day entry periods with the full conversion window.`
          : 'The alert checks overall conversion using this saved funnel’s lookback and filters.'}
      </p>
      <fieldset disabled={save.isPending || changed} className="flex min-w-0 flex-col gap-3">
        {original.alert && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            Alert enabled
          </label>
        )}
        {enabled && (
          <label className={reportField}>
            Alert condition
            <Select
              value={regression ? 'previous' : 'fixed'}
              onChange={(event) => setRegression(event.target.value === 'previous')}
            >
              <option value="fixed">Conversion crosses a fixed threshold</option>
              <option value="previous" disabled={!canCompare}>
                Conversion drops from the previous period
              </option>
            </Select>
            {!canCompare && (
              <span className="text-xs text-muted-foreground">
                Previous-period alerts support one cohort at a time.
              </span>
            )}
          </label>
        )}
        {enabled && regression && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={reportField}>
              Conversion drop threshold (percentage points)
              <Input
                type="number"
                min={0}
                max={100}
                step="any"
                required
                value={dropThreshold}
                onChange={(event) => setDropThreshold(event.target.value)}
              />
            </label>
            <label className={reportField}>
              Minimum entrants per period
              <Input
                type="number"
                min={1}
                max={200_000}
                step={1}
                required
                value={minEntrants}
                onChange={(event) => setMinEntrants(event.target.value)}
              />
            </label>
            <EntryEventPropertyField
              scope={scope}
              step={original.funnel?.steps[0]}
              label="Alert breakdown property (optional)"
              value={segmentProperty}
              onChange={setSegmentProperty}
            />
          </div>
        )}
        {enabled && !regression && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={reportField}>
              Notify when conversion is
              <Select
                value={comparison}
                onChange={(event) => setComparison(event.target.value as typeof comparison)}
              >
                {Object.entries(comparisons).map(([op, label]) => (
                  <option key={op} value={op}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
            <label className={reportField}>
              Conversion threshold (%)
              <Input
                type="number"
                min={0}
                max={100}
                step="any"
                required
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
              />
            </label>
          </div>
        )}
        {hasNotifications && (
          <>
            <ChannelPicker
              value={availableIDs}
              onChange={setChannelIDs}
              idPrefix={id}
              optionsQuery={channels}
              limitNote="A saved funnel can notify up to five channels."
              emptyAction={
                scope.organization ? (
                  <span>Ask a workspace administrator to configure a notification channel.</span>
                ) : undefined
              }
            />
            {original.digest && (
              <p className="text-xs text-muted-foreground">
                These channels also receive the funnel’s {original.digest} digest where supported.
              </p>
            )}
            {channels.data && availableIDs.length < channelIDs.length && (
              <p className="text-xs text-status-warning">
                Some previously selected channels are unavailable.
              </p>
            )}
          </>
        )}
      </fieldset>
      {(changed || save.error) && (
        <p role="alert" className="text-sm text-status-critical">
          {changed
            ? 'This saved funnel changed. Close and reopen the alert editor.'
            : errorMessage(save.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!canSave || save.isPending}>
          {save.isPending ? 'Saving…' : enabled ? 'Save alert' : 'Turn off alert'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={save.isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
