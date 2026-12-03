import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import type { components } from '@/lib/api/schema';
import { ProjectEnvironmentConfigChanges } from './project-release-environment-config';

type Adoption = components['schemas']['ProjectReleaseConfigAdoption'];
type WorkloadAdoption = components['schemas']['ProjectReleaseWorkloadConfigAdoption'];

export function ProjectRuntimeConfigAdoption({
  adoption,
  refreshing,
  onRefresh,
}: {
  adoption: Adoption;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const title = useId();
  const latestVersion = adoption.latest_version;
  return (
    <section aria-labelledby={title} className="space-y-2 rounded-md border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={title} className="font-medium">
          Runtime configuration adoption
        </h4>
        <Button type="button" size="sm" variant="outline" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : 'Refresh runtime evidence'}
        </Button>
      </div>
      {adoption.status === 'inactive_release' ? (
        <p className="text-muted-foreground">
          Runtime counts are available for the active release graph.
        </p>
      ) : adoption.status === 'unavailable' ? (
        <p className="text-muted-foreground">Runtime adoption evidence is unavailable.</p>
      ) : (
        <div className="space-y-2" aria-live="polite">
          {latestVersion !== undefined && <p>Latest published version v{latestVersion}</p>}
          {adoption.observed_at && (
            <p className="text-xs text-muted-foreground">
              Observed at <Timestamp value={adoption.observed_at} mode="absolute" />
            </p>
          )}
          {adoption.workloads.length > 0 ? (
            <ul aria-label="Observed configuration versions by workload" className="divide-y">
              {adoption.workloads.map((workload) => {
                const hasProgress =
                  latestVersion !== undefined &&
                  workload.current !== undefined &&
                  workload.behind !== undefined;
                const counts = hasProgress
                  ? [
                      `${workload.current} of ${workload.running} current`,
                      `${workload.behind} behind`,
                    ]
                  : workload.versions.map(
                      ({ instances, version }) => `${instances} on v${version}`
                    );
                const olderVersions = workload.versions
                  .filter(({ version }) => latestVersion !== undefined && version < latestVersion)
                  .map(({ instances, version }) => `${instances} on v${version}`);
                if (workload.unknown > 0) counts.push(`${workload.unknown} unknown`);
                return (
                  <li key={workload.app_id} className="py-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-medium">{workload.app_slug}</span>
                      <span className="text-muted-foreground">
                        {workload.running > 0 ? counts.join(' · ') : 'No running instances'}
                      </span>
                    </div>
                    {hasProgress && olderVersions.length > 0 && (
                      <p className="text-xs text-muted-foreground">{olderVersions.join(' · ')}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground">The active release graph has no workloads.</p>
          )}
          {latestVersion !== undefined &&
            adoption.version_diffs?.map((diff) => (
              <details key={diff.from_version} className="border-t pt-2">
                <summary className="cursor-pointer font-medium">
                  Configuration v{diff.from_version} → v{latestVersion}
                </summary>
                <div className="mt-2">
                  <ProjectEnvironmentConfigChanges
                    changes={diff.changes}
                    coverage={diff.coverage}
                  />
                </div>
              </details>
            ))}
        </div>
      )}
    </section>
  );
}

export function ProjectWorkloadConfigAdoption({
  adoption,
  refreshing,
  onRefresh,
}: {
  adoption: WorkloadAdoption;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const title = useId();
  return (
    <section aria-labelledby={title} className="space-y-2 rounded-md border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={title} className="font-medium">
          Workload configuration adoption
        </h4>
        <Button type="button" size="sm" variant="outline" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : 'Refresh workload evidence'}
        </Button>
      </div>
      {adoption.status === 'inactive_release' ? (
        <p className="text-muted-foreground">
          Runtime counts are available for the active release graph.
        </p>
      ) : adoption.status === 'unavailable' ? (
        <p className="text-muted-foreground">Workload adoption evidence is unavailable.</p>
      ) : (
        <div className="space-y-2" aria-live="polite">
          {adoption.observed_at && (
            <p className="text-xs text-muted-foreground">
              Observed at <Timestamp value={adoption.observed_at} mode="absolute" />
            </p>
          )}
          {adoption.workloads.length === 0 ? (
            <p className="text-muted-foreground">
              No workloads with recorded keys are in the active graph.
            </p>
          ) : (
            <ul aria-label="Current input comparison by workload" className="divide-y">
              {adoption.workloads.map((workload) => (
                <li key={workload.app_id} className="py-1">
                  <details>
                    <summary className="cursor-pointer break-words">
                      <span className="font-medium">{workload.app_slug}</span> ·{' '}
                      {workload.running === 0
                        ? 'No running instances'
                        : `${workload.matching} matching · ${workload.different} different · ${workload.unknown} unknown`}
                    </summary>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {workload.checked_key_count} of {workload.key_count} recorded keys checked
                    </p>
                    <ul className="flex flex-wrap gap-x-2 text-xs">
                      {workload.keys.map((key) => (
                        <li key={key}>
                          <code className="break-all">{key}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
