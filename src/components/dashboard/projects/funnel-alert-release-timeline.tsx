import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  compareAnalyticsTimestamps,
  type FunnelAlertSnapshot,
  type ReleaseActivation,
  type Scope,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { FunnelAlertReleaseComparison } from './funnel-alert-release-comparison';
import { releaseKind } from './trend-release-comparison';
import { ProjectReleaseDrawer, type TrendReleaseBucket } from './trend-release-markers';

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

function ReleaseTime({ value }: { value: string }) {
  return <time dateTime={value}>{date.format(new Date(value))} UTC</time>;
}

type SelectedRelease =
  | { kind: 'deployments'; bucket: TrendReleaseBucket }
  | { kind: 'comparison'; activation: ReleaseActivation };

export function FunnelAlertReleaseTimeline({
  scope,
  report,
  alert,
  timeline,
}: {
  scope: Scope;
  report: string;
  alert: FunnelAlertSnapshot;
  timeline: NonNullable<FunnelAlertSnapshot['release_timeline']>;
}) {
  const { comparison } = alert;
  const title = useId();
  const [selected, setSelected] = useState<SelectedRelease>();
  const windows = [
    {
      label: 'Previous entry period',
      from: comparison.previous.from,
      until: comparison.previous.until,
    },
    {
      label: 'Current entry period',
      from: comparison.current.from,
      until: comparison.current.until,
    },
    { label: 'Conversion follow-up', from: comparison.current.until, until: timeline.until },
  ];
  const groups = windows.map(({ label, from, until }) => ({
    label,
    activations: timeline.activations.filter(
      ({ recorded_at }) =>
        compareAnalyticsTimestamps(recorded_at, from) >= 0 &&
        compareAnalyticsTimestamps(recorded_at, until) < 0
    ),
  }));

  return (
    <section aria-labelledby={title} className="grid min-w-0 gap-3 border-t border-border pt-4">
      <div className="grid gap-1">
        <h3 id={title} className="text-sm font-semibold">
          Release timeline
        </h3>
        <p className="text-xs text-muted-foreground">
          <ReleaseTime value={timeline.from} /> – <ReleaseTime value={timeline.until} />
        </p>
      </div>
      {timeline.truncated && (
        <p className="text-xs text-muted-foreground">
          Showing the {timeline.activations.length} most recent release changes in this window.
        </p>
      )}
      {timeline.activations.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No release changes were recorded in this window.
        </p>
      )}
      {groups.map(
        ({ label, activations }) =>
          activations.length > 0 && (
            <div className="grid gap-1" key={label}>
              <h4 className="text-xs font-medium text-muted-foreground">{label}</h4>
              <ol
                aria-label={label}
                className="divide-y divide-border rounded-md border border-border"
              >
                {activations.map((activation) => (
                  <li
                    key={activation.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                  >
                    <div className="grid gap-1">
                      <span className="font-medium">
                        {releaseKind(activation)} ·{' '}
                        <code title={activation.release_id}>{shortId(activation.release_id)}</code>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        <ReleaseTime value={activation.recorded_at} />
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Compare funnel around ${releaseKind(activation).toLowerCase()} ${shortId(activation.release_id)}`}
                        onClick={() => setSelected({ kind: 'comparison', activation })}
                      >
                        Compare funnel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`View deployments for ${releaseKind(activation).toLowerCase()} ${shortId(activation.release_id)}`}
                        onClick={() =>
                          setSelected({
                            kind: 'deployments',
                            bucket: { label, activations: [activation] },
                          })
                        }
                      >
                        View deployments
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )
      )}
      {selected?.kind === 'deployments' && (
        <ProjectReleaseDrawer
          scope={scope}
          buckets={[selected.bucket]}
          onClose={() => setSelected(undefined)}
        />
      )}
      {selected?.kind === 'comparison' && (
        <FunnelAlertReleaseComparison
          scope={scope}
          report={report}
          alert={alert}
          activation={selected.activation}
          onClose={() => setSelected(undefined)}
        />
      )}
    </section>
  );
}
