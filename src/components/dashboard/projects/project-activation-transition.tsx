import { Timestamp } from '@/components/ui/timestamp';
import type { ProjectActivationScope } from '@/lib/api/project-release-activations';
import type { components } from '@/lib/api/schema';
import { ProjectImpactResults } from './project-release-impact';

type Transition = components['schemas']['ProjectReleaseImpactTimelineTransition'];

export function ProjectActivationTransition({
  scope,
  item,
}: {
  scope: ProjectActivationScope;
  item: Transition;
}) {
  const event = item.activation;
  const kind = event.rollback_source_release_id ? 'Rollback' : 'Activation';
  const findings = item.impact.finding_count;
  return (
    <details open={Boolean(findings || item.restored_workloads?.length)}>
      <summary className="cursor-pointer text-sm font-medium">
        <h4 className="inline">
          {kind} <span title={event.id}>{event.release_id.slice(0, 8)}</span> ·{' '}
          <Timestamp value={event.recorded_at} mode="absolute" />
          {' · '}
          {findings > 0
            ? `${findings} ${findings === 1 ? 'finding' : 'findings'}`
            : item.impact.coverage === 'complete'
              ? 'No findings'
              : `Evidence ${item.impact.coverage}`}
        </h4>
      </summary>
      {item.membership !== 'complete' && (
        <p className="mt-2 text-xs text-muted-foreground">Workload membership {item.membership}.</p>
      )}
      <ProjectImpactResults
        scope={scope}
        diff={item}
        impact={item.impact}
        restoredWorkloads={item.restored_workloads ?? []}
      />
    </details>
  );
}
