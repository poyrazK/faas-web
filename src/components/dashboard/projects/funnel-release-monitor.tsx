import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api/errors';
import {
  useFunnelReleaseMonitor,
  useSavedInsightChannels,
  useSavedInsights,
  useUpdateFunnelReleaseMonitor,
  type FunnelReleaseMonitor,
  type Scope,
} from '@/lib/api/product-analytics';
import { reportField } from './product-report-controls';

export function FunnelReleaseMonitoring({ scope }: { scope: Scope }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Release monitoring
      </Button>
      {open && <FunnelReleaseMonitorDialog scope={scope} onClose={() => setOpen(false)} />}
    </>
  );
}

function FunnelReleaseMonitorDialog({ scope, onClose }: { scope: Scope; onClose: () => void }) {
  const config = useFunnelReleaseMonitor(scope);
  const monitor = config.data?.monitor;
  return (
    <Modal open title="Production release monitoring" onClose={onClose} width="max-w-lg">
      {config.isPending && <LoadingState message="Loading release monitoring…" />}
      {config.isError && <ErrorState error={config.error} onRetry={() => void config.refetch()} />}
      {config.isSuccess && (
        <FunnelReleaseMonitorForm
          key={monitor ? `${monitor.report_key}/${monitor.started_at}` : 'disabled'}
          scope={scope}
          monitor={monitor}
        />
      )}
    </Modal>
  );
}

function FunnelReleaseMonitorForm({
  scope,
  monitor,
}: {
  scope: Scope;
  monitor: FunnelReleaseMonitor | null | undefined;
}) {
  const reports = useSavedInsights(scope, true);
  const channels = useSavedInsightChannels(scope);
  const save = useUpdateFunnelReleaseMonitor(scope);
  const [report, setReport] = useState(monitor?.report_key ?? '');
  const [channel, setChannel] = useState(monitor?.channel_id ?? '');
  const [threshold, setThreshold] = useState(
    monitor ? String(Number((monitor.threshold * 100).toPrecision(15))) : '5'
  );
  const [entrants, setEntrants] = useState(String(monitor?.min_entrants ?? 100));
  const funnels =
    reports.data?.insights.filter((item) => item.kind === 'funnel' && item.funnel) ?? [];
  const destinations = channels.data ?? [];
  const minimum = Number(entrants);
  const points = Number(threshold);
  const valid =
    funnels.some(({ key }) => key === report) &&
    destinations.some(({ id }) => id === channel) &&
    points > 0 &&
    points <= 100 &&
    Number.isInteger(minimum) &&
    minimum >= 1 &&
    minimum <= 200_000;

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !save.isPending) {
          save.mutate({
            report_key: report,
            channel_id: channel,
            threshold: points / 100,
            min_entrants: minimum,
          });
        }
      }}
    >
      <p role="status" className="text-sm font-medium">
        {monitor ? 'Monitoring is active' : 'Monitoring is off'}
      </p>
      <p className="text-sm text-muted-foreground">
        Gregale saves a review after the first full day of entries following a release has had time
        to convert. It sends a notification when the conversion drop meets your threshold and both
        periods meet your minimum. Slack and email channels also get a summary when a recovery
        report for this funnel closes.
      </p>
      {reports.isError && (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      )}
      {channels.isError && (
        <ErrorState error={channels.error} onRetry={() => void channels.refetch()} />
      )}
      {(reports.isPending || channels.isPending) && (
        <LoadingState message="Loading saved funnels and channels…" />
      )}
      {reports.isSuccess && channels.isSuccess && (
        <fieldset disabled={save.isPending} className="grid min-w-0 gap-3">
          <label className={reportField}>
            Saved funnel
            <Select value={report} onChange={(event) => setReport(event.target.value)} required>
              <option value="">Choose a saved funnel</option>
              {funnels.map(({ key, name }) => (
                <option key={key} value={key}>
                  {name || key}
                </option>
              ))}
            </Select>
          </label>
          <label className={reportField}>
            Notification channel
            <Select value={channel} onChange={(event) => setChannel(event.target.value)} required>
              <option value="">Choose a notification channel</option>
              {channel && !destinations.some(({ id }) => id === channel) && (
                <option value={channel} disabled>
                  Channel unavailable
                </option>
              )}
              {destinations.map(({ id, name, kind }) => (
                <option key={id} value={id}>
                  {name} · {kind}
                </option>
              ))}
            </Select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={reportField}>
              Drop threshold (percentage points)
              <Input
                type="number"
                step="any"
                min="0"
                max="100"
                required
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
              />
            </label>
            <label className={reportField}>
              Minimum entrants per period
              <Input
                type="number"
                step="1"
                min="1"
                max="200000"
                required
                value={entrants}
                onChange={(event) => setEntrants(event.target.value)}
              />
            </label>
          </div>
        </fieldset>
      )}
      {save.isError && (
        <p role="alert" className="text-sm text-status-critical">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid} busy={save.isPending && save.variables !== null}>
          {monitor ? 'Save monitoring settings' : 'Enable monitoring'}
        </Button>
        {monitor && (
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending}
            onClick={() => save.mutate(null)}
          >
            Disable monitoring
          </Button>
        )}
      </div>
    </form>
  );
}
