import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import type { ChartMarker } from '@/components/dashboard/kit/chart';
import { resolveAppSlug } from '@/components/dashboard/release-page/resolve-app';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import {
  useTrendReleaseSet,
  type ReleaseActivation,
  type Scope,
} from '@/lib/api/product-analytics';
import { useApps } from '@/lib/api/queries';
import { useOrgApps } from '@/lib/api/workspace-apps';
import { environmentName, shortId } from './environment-words';
import { reportField } from './product-report-controls';
import {
  releaseKind,
  TrendReleaseComparison,
  type TrendReleaseSettings,
} from './trend-release-comparison';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

export type TrendReleaseBucket = { label: string; activations: ReleaseActivation[] };

export type TrendReleaseOverlay = {
  activations: ReleaseActivation[];
  open: (buckets: TrendReleaseBucket[]) => void;
};

type TrendWindow = {
  from: number;
  until: number;
  width: number;
  weekly: boolean;
  buckets: { start: number }[];
  period?: string;
};

export function trendReleaseMarkers(
  overlay: TrendReleaseOverlay | undefined,
  ...windows: TrendWindow[]
): ChartMarker[] | undefined {
  if (!overlay?.activations.length) return;
  const byIndex = new Map<number, TrendReleaseBucket[]>();
  for (const window of windows) {
    const first = window.buckets[0];
    if (!first) continue;
    const grouped = new Map<number, ReleaseActivation[]>();
    for (const activation of overlay.activations) {
      const at = Date.parse(activation.recorded_at);
      if (!(at >= window.from && at < window.until)) continue;
      const index = Math.floor((at - first.start) / window.width);
      const entries = grouped.get(index) ?? [];
      entries.push(activation);
      grouped.set(index, entries);
    }
    for (const [index, activations] of grouped) {
      const label = [
        window.period,
        `${window.weekly ? 'Week of ' : ''}${date.format(window.buckets[index].start)}`,
      ]
        .filter(Boolean)
        .join(' · ');
      const buckets = byIndex.get(index) ?? [];
      buckets.push({ label, activations });
      byIndex.set(index, buckets);
    }
  }
  return [...byIndex]
    .sort(([a], [b]) => a - b)
    .map(([index, buckets]) => {
      const count = buckets.reduce((total, bucket) => total + bucket.activations.length, 0);
      return {
        index,
        count,
        label: `${count} release ${count === 1 ? 'change' : 'changes'} · ${buckets.map(({ label }) => label).join(' and ')}`,
        onSelect: () => overlay.open(buckets),
      };
    });
}

export function ProjectReleaseDrawer({
  scope,
  buckets,
  settings,
  onClose,
}: {
  scope: Scope;
  buckets: TrendReleaseBucket[];
  settings?: TrendReleaseSettings;
  onClose: () => void;
}) {
  const entries = buckets.flatMap(({ label, activations }) =>
    activations.map((activation) => ({ label, activation }))
  );
  const [selected, setSelected] = useState(entries[0].activation.id);
  const [showComparison, setShowComparison] = useState(false);
  const { activation } = entries.find(({ activation }) => activation.id === selected) ?? entries[0];
  const details = useTrendReleaseSet(scope, activation.release_id);
  const personalApps = useApps({ enabled: !scope.organization }, scope.accountId);
  const orgApps = useOrgApps(scope.organization ?? null);

  return (
    <Modal
      open
      placement="right"
      title="Release details"
      description={environmentName(scope.environment)}
      onClose={onClose}
    >
      <div className="grid gap-4 text-sm">
        {entries.length > 1 && (
          <label className={reportField}>
            Release change
            <Select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {entries.map(({ label, activation }) => (
                <option key={activation.id} value={activation.id}>
                  {label} · {releaseKind(activation)} ·{' '}
                  {timestamp.format(Date.parse(activation.recorded_at))} UTC ·{' '}
                  {shortId(activation.release_id)}
                </option>
              ))}
            </Select>
          </label>
        )}
        <dl className="grid gap-2">
          <div>
            <dt className="font-medium">{releaseKind(activation)}</dt>
            <dd className="text-muted-foreground">
              <time dateTime={activation.recorded_at}>
                {timestamp.format(Date.parse(activation.recorded_at))} UTC
              </time>
            </dd>
          </div>
          <div>
            <dt className="font-medium">Project release</dt>
            <dd>
              <code className="break-all">{activation.release_id}</code>
            </dd>
          </div>
          {activation.rollback_source_release_id && (
            <div>
              <dt className="font-medium">Restored release</dt>
              <dd>
                <code className="break-all">{activation.rollback_source_release_id}</code>
              </dd>
            </div>
          )}
        </dl>
        {settings && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            aria-expanded={showComparison}
            onClick={() => setShowComparison((open) => !open)}
          >
            Compare around this release
          </Button>
        )}
        {settings && showComparison && (
          <TrendReleaseComparison
            key={activation.id}
            scope={scope}
            activation={activation}
            settings={settings}
          />
        )}
        {details.isPending && <LoadingState message="Loading release workloads…" />}
        {details.isError && (
          <ErrorState error={details.error} onRetry={() => void details.refetch()} />
        )}
        {details.data && (
          <section className="grid gap-2">
            <h3 className="font-medium">Workload deployments</h3>
            {details.data.members?.length ? (
              <ul className="grid gap-2">
                {details.data.members.map(({ app_id, deployment_id }) => {
                  const app = resolveAppSlug(app_id, personalApps.data, orgApps.data?.apps);
                  return (
                    <li key={app_id}>
                      <Link
                        to="/dashboard/releases/$deploymentId"
                        params={{ deploymentId: deployment_id }}
                        className="break-all text-brand underline-offset-4 hover:underline"
                        title={deployment_id}
                      >
                        {app ?? 'Deployment'} {shortId(deployment_id)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                No workload deployments were recorded for this release.
              </p>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}
