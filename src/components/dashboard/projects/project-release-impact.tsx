import { useId, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase } from '../primitives';
import { ReleaseFeatureFlagChanges } from '../release-feature-flag-changes';
import { sameDeploymentId } from '../release-page/panels';
import { ProjectReleaseEnvironmentConfig } from './project-release-environment-config';

type Workload = ProjectReleaseActivationDiff['workloads'][number];
type Impact = NonNullable<ProjectReleaseActivationDiff['impact']>;
type WorkloadImpact = Impact['workloads'][number];
type WorkloadDiff = Pick<
  ProjectReleaseActivationDiff,
  'activation' | 'against_activation' | 'workloads'
>;

type Comparison = {
  scope: ProjectActivationScope;
  diff: WorkloadDiff;
};

const evidenceLabels = {
  complete: 'Complete',
  partial: 'Partial',
  unavailable: 'Unavailable',
  not_applicable: 'Not applicable',
} satisfies Record<WorkloadImpact['coverage']['api_contract'], string>;

const checks = {
  api_contract: 'API contract',
  runtime_postgres: 'Runtime PostgreSQL',
  migration_postgres: 'Migration PostgreSQL',
  release_task: 'Release task',
} satisfies Record<keyof WorkloadImpact['coverage'], string>;

export function ProjectWorkloadDiffLink({
  scope,
  diff,
  row,
  label,
}: Comparison & { row: Workload; label: string }) {
  if (!row.diff_available || !row.app_slug || !row.to) return null;
  return (
    <Link
      to="/dashboard/apps/$appSlug/releases/$deploymentId"
      params={{ appSlug: row.app_slug, deploymentId: row.to.deployment_id }}
      search={{
        panel: 'changes',
        ...(diff.against_activation
          ? { against: row.from?.deployment_id }
          : { activation: diff.activation.id }),
        project: scope.slug,
      }}
      aria-label={label}
      className="whitespace-nowrap text-brand underline underline-offset-4"
    >
      View diff
    </Link>
  );
}

export function ProjectReleaseImpact({ scope, diff }: Comparison) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <section className="my-4 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Changes to review</h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((previous) => !previous)}
        >
          {open ? 'Hide review' : 'Review impact'}
        </Button>
      </div>
      <div id={bodyId} hidden={!open}>
        {open && <ImpactReview scope={scope} diff={diff} />}
      </div>
    </section>
  );
}

function ImpactReview({ scope, diff }: Comparison) {
  const against = diff.against_activation?.id;
  const query = useProjectReleaseActivationDiff(scope, diff.activation.id, {
    against,
    review: 'impact',
  });
  if (query.isPending) {
    return <InlinePhase phase="loading" loadingMessage="Reviewing recorded changes…" />;
  }
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const result = query.data;
  if (!matchesProjectReleaseActivationDiff(scope, result, diff.activation.id, against)) {
    return (
      <p role="alert" className="mt-2 text-sm text-destructive">
        The review response does not match this comparison.
      </p>
    );
  }
  const impact = result.impact;
  if (!impact) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        This server did not return review evidence.
      </p>
    );
  }
  return (
    <>
      <ProjectImpactResults scope={scope} diff={result} impact={impact} />
      {result.environment_config && (
        <section className="mt-3 border-t pt-2">
          <ProjectReleaseEnvironmentConfig config={result.environment_config} />
        </section>
      )}
      {result.feature_flags && (
        <section className="mt-3 space-y-2 border-t pt-2">
          <h4 className="text-sm font-medium">Feature flags at the selected activations</h4>
          <ReleaseFeatureFlagChanges flags={result.feature_flags} />
        </section>
      )}
    </>
  );
}

export function matchesProjectReleaseActivationDiff(
  scope: ProjectActivationScope,
  result: ProjectReleaseActivationDiff | undefined,
  activation: string,
  against?: string
) {
  return (
    result?.project === scope.slug &&
    result.environment === scope.environment &&
    sameDeploymentId(result.activation.id, activation) &&
    (against
      ? sameDeploymentId(result.against_activation?.id, against)
      : result.against_activation === undefined)
  );
}

export function projectReleaseDeploymentLabel(side?: Workload['to']) {
  if (!side) return '—';
  return side.revision ? `v${side.revision}` : side.deployment_id.slice(0, 8);
}

export function ProjectImpactResults({
  scope,
  diff,
  impact,
  restoredWorkloads,
}: Comparison & {
  impact: Impact;
  restoredWorkloads?: NonNullable<ProjectReleaseActivationDiff['restored_workloads']>;
}) {
  const workloads = new Map(diff.workloads.map((row) => [row.app_id, row]));
  const restored = new Set(restoredWorkloads?.map((row) => row.app_id));
  const WorkloadHeading = restoredWorkloads ? 'h5' : 'h4';
  const countLabel = impact.finding_count === 1 ? '1 finding' : `${impact.finding_count} findings`;
  const emptyLabel = {
    complete: 'No findings for this comparison.',
    partial: 'No findings in the available evidence. Coverage is partial.',
    unavailable: 'Review evidence is unavailable.',
  }[impact.coverage];
  return (
    <div className="mt-2 space-y-2 text-sm">
      <p role={restoredWorkloads ? undefined : 'status'} className="text-muted-foreground">
        {impact.finding_count > 0
          ? `${countLabel} · Evidence ${evidenceLabels[impact.coverage].toLowerCase()}`
          : emptyLabel}
      </p>
      {impact.workloads.map((row) => {
        const workload = workloads.get(row.app_id);
        const name = workload?.app_slug || row.app_id.slice(0, 8);
        return (
          <div key={row.app_id} className="space-y-2 border-t pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <WorkloadHeading className="font-medium">
                {name}
                {restoredWorkloads && workload && (
                  <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                    {projectReleaseDeploymentLabel(workload.from)} →{' '}
                    {projectReleaseDeploymentLabel(workload.to)}
                  </span>
                )}
              </WorkloadHeading>
              {workload && (
                <ProjectWorkloadDiffLink
                  scope={scope}
                  diff={diff}
                  row={workload}
                  label={`Review workload diff for ${name}`}
                />
              )}
            </div>
            {restored.has(row.app_id) && <p>Back at selected baseline</p>}
            <WorkloadFindings row={row} />
            <dl className="grid gap-2 text-xs sm:grid-cols-2">
              {Object.entries(checks).map(([key, label]) => (
                <div key={key} className="flex flex-wrap items-baseline gap-x-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{evidenceLabels[row.coverage[key as keyof typeof checks]]}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function WorkloadFindings({ row }: { row: WorkloadImpact }) {
  const breaking = row.api_breaking ?? [];
  return (
    <>
      {row.api_breaking_count > 0 && (
        <details open={breaking.length <= 3}>
          <summary className="cursor-pointer font-medium">
            Breaking API changes ({row.api_breaking_count})
          </summary>
          <ul className="mt-1 space-y-1 pl-4">
            {breaking.map((finding, index) => (
              <li key={index} className="break-words">
                <code>
                  {[finding.method, finding.path].filter(Boolean).join(' ') || 'API contract'}
                </code>
                {' · '}
                {finding.kind.replaceAll('_', ' ')}
              </li>
            ))}
          </ul>
          {breaking.length < row.api_breaking_count && (
            <p className="mt-1 pl-4 text-xs text-muted-foreground">
              Showing {breaking.length} of {row.api_breaking_count} changes
            </p>
          )}
        </details>
      )}
      {Boolean(row.postgres_switches?.length) && (
        <ul className="space-y-1">
          {row.postgres_switches?.map((change) => {
            const from = change.from.database_name || change.from.database_id;
            const to = change.to.database_name || change.to.database_id;
            return (
              <li key={`${change.scope}:${change.key}`} className="break-words">
                PostgreSQL {change.scope} <code>{change.key}</code> ·{' '}
                {from === to ? change.from.database_id : from}
                {' → '}
                {from === to ? change.to.database_id : to}
              </li>
            );
          })}
        </ul>
      )}
      {row.release_task_status === 'failed' && <p>Release task failed</p>}
      {row.release_task_status === 'timed_out' && <p>Release task timed out</p>}
    </>
  );
}
