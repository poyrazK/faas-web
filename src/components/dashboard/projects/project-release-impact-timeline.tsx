import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase } from '../primitives';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectActivationTransition } from './project-activation-transition';
import { ProjectChangeTimeline } from './project-release-change-timeline';
import { ProjectFlagPublicationReview } from './project-release-flag-publications';
import { ProjectConfigPublicationReview } from './project-release-config-publications';
import { ProjectGatewayEditReview } from './project-release-gateway-edits';
import { ProjectSealedVariableChangesReview } from './project-release-sealed-variable-changes';
import { ProjectTimelinePagination } from './project-timeline-pagination';

type Comparison = {
  scope: ProjectActivationScope;
  diff: ProjectReleaseActivationDiff;
};

export function ProjectReleaseImpactTimeline({ scope, diff }: Comparison) {
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  return (
    <section className="my-4 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Activation timeline review</h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((previous) => !previous)}
        >
          {open ? 'Hide timeline review' : 'Review intervening changes'}
        </Button>
      </div>
      <div id={bodyId} hidden={!open}>
        {open && <TimelineReview scope={scope} diff={diff} />}
      </div>
    </section>
  );
}

function TimelineReview({ scope, diff }: Comparison) {
  const [cursors, setCursors] = useState<string[]>([]);
  const against = diff.against_activation?.id;
  const query = useProjectReleaseActivationDiff(scope, diff.activation.id, {
    against,
    before: cursors.at(-1),
    review: 'timeline',
  });
  const response = query.data;
  const page = response?.impact_timeline;
  const next = page?.next_before;
  const matches = matchesProjectReleaseActivationDiff(scope, response, diff.activation.id, against);
  if (matches && response?.change_timeline) {
    return (
      <ProjectChangeTimeline
        key={`${diff.activation.id}:${against}`}
        scope={scope}
        activation={diff.activation.id}
        against={against}
      />
    );
  }
  let content;
  if (query.isPending) {
    content = <InlinePhase phase="loading" loadingMessage="Reviewing activation timeline…" />;
  } else if (query.isError) {
    content = <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  } else if (!matches) {
    content = (
      <p role="alert" className="text-sm text-destructive">
        The review response does not match this comparison.
      </p>
    );
  } else if (!page) {
    content = (
      <p className="text-sm text-muted-foreground">This server did not return timeline evidence.</p>
    );
  } else {
    content = (
      <>
        {page.baseline_membership === 'unavailable' && (
          <p className="text-sm text-muted-foreground">
            The selected baseline has no full membership record for restoration checks.
          </p>
        )}
        {page.items.length === 0 && (
          <p className="text-sm text-muted-foreground">No transitions on this page.</p>
        )}
        <ol className="divide-y">
          {page.items.map((item) => (
            <li key={item.activation.id} className="py-2">
              <ProjectActivationTransition scope={scope} item={item} />
            </li>
          ))}
        </ol>
      </>
    );
  }
  return (
    <div className="mt-2 space-y-2">
      {content}
      <ProjectTimelinePagination
        label="reviewed activations"
        onNewer={
          cursors.length > 0 ? () => setCursors((previous) => previous.slice(0, -1)) : undefined
        }
        onOlder={
          matches && next && !query.isError
            ? () => setCursors((previous) => [...previous, next])
            : undefined
        }
      />
      <ProjectFlagPublicationReview scope={scope} diff={diff} />
      <ProjectGatewayEditReview scope={scope} diff={diff} />
      <ProjectConfigPublicationReview scope={scope} diff={diff} />
      <ProjectSealedVariableChangesReview scope={scope} diff={diff} />
    </div>
  );
}
