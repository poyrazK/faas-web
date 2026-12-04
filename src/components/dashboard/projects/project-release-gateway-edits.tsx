import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase } from '../primitives';
import { ReleaseGatewayPolicyChanges } from '../release-gateway-policy-changes';
import { ProjectGatewayRolloutEvidence } from './project-gateway-rollout-evidence';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectTimelinePagination } from './project-timeline-pagination';

const operationLabels = {
  created: 'Rule created',
  updated: 'Rule updated',
  deleted: 'Rule deleted',
};

export function ProjectGatewayEditReview({
  scope,
  diff,
}: {
  scope: ProjectActivationScope;
  diff: ProjectReleaseActivationDiff;
}) {
  const title = useId();
  const [cursors, setCursors] = useState<string[]>([]);
  const against = diff.against_activation?.id;
  const query = useProjectReleaseActivationDiff(scope, diff.activation.id, {
    against,
    review: 'timeline',
    gatewayBefore: cursors.at(-1),
  });
  const response = query.data;
  const page = response?.impact_timeline?.gateway_edits;
  const matches = matchesProjectReleaseActivationDiff(scope, response, diff.activation.id, against);
  const next = page?.next_before;
  if (cursors.length === 0 && (!page || !matches)) return null;

  return (
    <section aria-labelledby={title} className="space-y-2 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={title} className="text-sm font-medium">
          Gateway policy edits
        </h4>
        {matches && page?.items.some((edit) => edit.rollout) ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? 'Refreshing gateway rollout…' : 'Refresh gateway rollout'}
          </Button>
        ) : null}
      </div>
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading gateway edits…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !page ? (
        <p role="alert" className="text-sm text-destructive">
          The gateway edit response is unavailable for this comparison.
        </p>
      ) : (
        <>
          {page.coverage === 'unavailable' && (
            <p className="text-sm text-muted-foreground">Gateway edit history is unavailable.</p>
          )}
          {page.coverage === 'partial' && (
            <p className="text-sm text-muted-foreground">Gateway edit history is partial.</p>
          )}
          {page.retention_cutoff && (
            <p className="text-sm text-muted-foreground">
              History before <Timestamp value={page.retention_cutoff} mode="absolute" /> may have
              been pruned.
            </p>
          )}
          {page.coverage === 'complete' && page.items.length === 0 && (
            <p className="text-sm text-muted-foreground">No gateway policy edits on this page.</p>
          )}
          {page.items.length > 0 && <GatewayEditList page={page} />}
        </>
      )}
      <ProjectTimelinePagination
        label="gateway edits"
        onNewer={
          cursors.length > 0 ? () => setCursors((previous) => previous.slice(0, -1)) : undefined
        }
        onOlder={
          matches && next && !query.isError
            ? () => setCursors((previous) => [...previous, next])
            : undefined
        }
      />
    </section>
  );
}

type GatewayEditPage = NonNullable<
  NonNullable<ProjectReleaseActivationDiff['impact_timeline']>['gateway_edits']
>;
type GatewayEdit = GatewayEditPage['items'][number];
type GatewayEditBatch = NonNullable<GatewayEditPage['policy_batches']>[number];

function GatewayEditList({ page }: { page: GatewayEditPage }) {
  const batches = new Map(page.policy_batches?.map((batch) => [batch.id, batch]));
  const groups = new Map<string, { edits: GatewayEdit[]; batch?: GatewayEditBatch }>();
  for (const edit of page.items) {
    const linked = edit.policy_batch_id ? batches.get(edit.policy_batch_id) : undefined;
    const batch = linked?.app_id === edit.app_id ? linked : undefined;
    const key = batch ? `batch-${batch.id}` : `edit-${edit.id}`;
    const group = groups.get(key);
    if (group) {
      group.edits.push(edit);
    } else {
      groups.set(key, { edits: [edit], batch });
    }
  }

  return (
    <ol aria-label="Gateway edits in time order" className="divide-y">
      {Array.from(groups, ([key, { edits, batch }]) => (
        <li key={key} className="space-y-2 py-2 text-sm">
          {batch && (
            <h5 className="font-medium">
              {batch.before_version === undefined
                ? `Policy version ${batch.after_version}`
                : `Policy version ${batch.before_version} → ${batch.after_version}`}
            </h5>
          )}
          {edits.map((edit) => (
            <div key={edit.id} className="space-y-1">
              <p>
                <strong>{edit.app_slug}</strong> · {operationLabels[edit.operation]} ·{' '}
                <Timestamp value={edit.recorded_at} mode="absolute" />
              </p>
              <p className="break-all text-xs text-muted-foreground">
                Rule <code>{edit.rule_id}</code>
              </p>
              <ProjectGatewayRolloutEvidence rollout={edit.rollout} />
            </div>
          ))}
          {batch ? (
            <ReleaseGatewayPolicyChanges policy={batch.diff} showSnapshots={false} />
          ) : (
            <p className="text-xs text-muted-foreground">Policy details unavailable.</p>
          )}
        </li>
      ))}
    </ol>
  );
}
