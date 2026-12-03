import type { components } from '@/lib/api/schema';

type ConfigDiff = components['schemas']['ProjectReleaseEnvironmentConfigDiff'];
type ConfigChange = components['schemas']['ProjectReleaseEnvironmentConfigChange'];
type WorkloadConfigDiff = components['schemas']['ProjectReleaseWorkloadConfigDiff'];
type WorkloadConfigSummary = components['schemas']['ProjectReleaseWorkloadConfigSummary'];
type EffectiveConfigSummary = components['schemas']['ProjectReleaseEffectiveConfigSummary'];
type EffectiveConfigKey = components['schemas']['ProjectReleaseEffectiveConfigKey'];

const changeLabels = {
  added: 'Added',
  removed: 'Removed',
  changed: 'Changed',
} satisfies Record<ConfigChange['kind'], string>;

const effectiveChangeLabels = {
  ...changeLabels,
  source_changed: 'Same value, new source',
  masked: 'Shared change masked by workload override',
  unknown: 'Evidence unavailable',
} satisfies Record<EffectiveConfigKey['kind'], string>;

const effectiveOriginLabels = {
  app: 'Workload override',
  project_environment: 'Shared environment',
} satisfies Record<NonNullable<EffectiveConfigKey['to_origin']>, string>;

export function ProjectReleaseEnvironmentConfig({
  config,
  heading: Heading = 'h4',
}: {
  config: ConfigDiff;
  heading?: 'h4' | 'h5';
}) {
  return (
    <div className="space-y-1">
      <Heading className="text-sm font-medium">Published environment configuration</Heading>
      {config.baseline && config.target && (
        <p className="text-xs text-muted-foreground">
          Version {config.baseline.version} → {config.target.version}
        </p>
      )}
      <ProjectEnvironmentConfigChanges changes={config.changes} coverage={config.coverage} />
    </div>
  );
}

export function ProjectEnvironmentConfigChanges({
  changes,
  coverage,
}: Pick<ConfigDiff, 'changes' | 'coverage'>) {
  if (coverage === 'unavailable') {
    return <p className="text-sm text-muted-foreground">Variable changes are unavailable.</p>;
  }
  if (changes.length === 0) {
    return <p className="text-sm text-muted-foreground">No plain environment variable changes.</p>;
  }
  return (
    <ul className="space-y-1 text-sm">
      {changes.map(({ key, kind }) => (
        <li key={key} className="flex flex-wrap items-baseline gap-x-2">
          <code className="break-all">{key}</code>
          <span className="text-muted-foreground">{changeLabels[kind]}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProjectWorkloadConfigChanges({ diff }: { diff: WorkloadConfigDiff }) {
  if (diff.coverage === 'unavailable') {
    return (
      <p className="text-sm text-muted-foreground">
        Workload configuration evidence is unavailable.
      </p>
    );
  }
  return (
    <div className="space-y-1">
      {diff.coverage === 'partial' && (
        <p className="text-xs text-muted-foreground">
          Some configuration revisions are unavailable.
        </p>
      )}
      <ProjectEnvironmentConfigChanges changes={diff.changes} coverage="complete" />
      {diff.change_count > diff.changes.length && (
        <p className="text-xs text-muted-foreground">
          Showing {diff.changes.length} of {diff.change_count} changed keys.
        </p>
      )}
    </div>
  );
}

export function ProjectWorkloadConfigNetChanges({ summary }: { summary: WorkloadConfigSummary }) {
  return (
    <div className="space-y-1">
      <h5 className="text-sm font-medium">Workload configuration</h5>
      {summary.workloads.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {summary.coverage === 'unavailable'
            ? 'Workload configuration evidence is unavailable.'
            : 'No workload configuration changes.'}
        </p>
      )}
      {summary.workloads.map((workload) => (
        <details key={workload.app_id} className="text-sm">
          <summary className="cursor-pointer break-words">
            {workload.app_slug} ·{' '}
            {workload.coverage === 'unavailable'
              ? 'Evidence unavailable'
              : `${workload.change_count} changed ${workload.change_count === 1 ? 'key' : 'keys'}`}
            {workload.coverage === 'partial' && ' · Partial evidence'}
          </summary>
          <div className="mt-1">
            {workload.from_revision !== undefined && workload.to_revision !== undefined && (
              <p className="text-xs text-muted-foreground">
                Revision {workload.from_revision} → {workload.to_revision}
              </p>
            )}
            <ProjectWorkloadConfigChanges diff={workload} />
          </div>
        </details>
      ))}
    </div>
  );
}

export function ProjectEffectiveConfigChanges({ summary }: { summary: EffectiveConfigSummary }) {
  return (
    <section aria-label="Effective plain configuration by workload" className="space-y-1">
      <h5 className="text-sm font-medium">Effective plain configuration by workload</h5>
      {summary.workloads.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {summary.coverage === 'unavailable'
            ? 'Comparison unavailable.'
            : 'No workloads to compare.'}
        </p>
      )}
      {summary.workloads.map((workload) => {
        if (workload.coverage === 'unavailable') {
          return (
            <p key={workload.app_id} className="text-sm">
              {workload.app_slug} · Comparison unavailable
            </p>
          );
        }
        const total =
          workload.changed_count +
          workload.source_change_count +
          workload.masked_count +
          workload.unknown_count;
        if (total === 0) {
          return (
            <p key={workload.app_id} className="text-sm">
              {workload.app_slug} · No effective changes
            </p>
          );
        }
        return (
          <details key={workload.app_id} className="text-sm">
            <summary className="cursor-pointer break-words">
              {workload.app_slug} · {workload.changed_count} changed
              {workload.masked_count > 0 && ` · ${workload.masked_count} masked`}
              {workload.source_change_count > 0 &&
                ` · ${workload.source_change_count} source changes`}
              {workload.unknown_count > 0 && ` · ${workload.unknown_count} unknown`}
            </summary>
            <ul className="mt-1 space-y-1">
              {workload.keys.map((key) => (
                <li key={key.key} className="break-words">
                  <code>{key.key}</code> · {effectiveChangeLabels[key.kind]}
                  {key.kind !== 'unknown' && (
                    <span className="block text-xs text-muted-foreground">
                      {key.from_origin ? effectiveOriginLabels[key.from_origin] : 'Unset'}
                      {key.to_origin !== key.from_origin &&
                        ` → ${key.to_origin ? effectiveOriginLabels[key.to_origin] : 'Unset'}`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {total > workload.keys.length && (
              <p className="mt-1 text-xs text-muted-foreground">
                Showing {workload.keys.length} of {total} keys.
              </p>
            )}
          </details>
        );
      })}
    </section>
  );
}
