import { useId, useState } from 'react';
import { Timestamp } from '@/components/ui/timestamp';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase } from '../primitives';
import { ReleaseFeatureFlagChanges } from '../release-feature-flag-changes';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectTimelinePagination } from './project-timeline-pagination';

export function ProjectFlagPublicationReview({
  scope,
  diff,
}: {
  scope: ProjectActivationScope;
  diff: ProjectReleaseActivationDiff;
}) {
  const title = useId();
  const [cursors, setCursors] = useState<number[]>([]);
  const against = diff.against_activation?.id;
  // The first flag page shares the initial activation review's query cache.
  // Later flag requests preserve the user's position in the activation list.
  const query = useProjectReleaseActivationDiff(scope, diff.activation.id, {
    against,
    review: 'timeline',
    flagBefore: cursors.at(-1),
  });
  const response = query.data;
  const page = response?.impact_timeline?.flag_publications;
  const matches = matchesProjectReleaseActivationDiff(scope, response, diff.activation.id, against);
  const next = page?.next_before;
  if (cursors.length === 0 && (!page || !matches)) return null;

  return (
    <section aria-labelledby={title} className="space-y-2 border-t pt-3">
      <h4 id={title} className="text-sm font-medium">
        Feature flag publications
      </h4>
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading flag publications…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !page ? (
        <p role="alert" className="text-sm text-destructive">
          The flag publication response is unavailable for this comparison.
        </p>
      ) : (
        <>
          {response?.feature_flags && cursors.length === 0 && (
            <div className="space-y-1">
              <h5 className="text-xs font-medium">Feature flags at the selected activations</h5>
              <ReleaseFeatureFlagChanges flags={response.feature_flags} />
            </div>
          )}
          {page.coverage === 'unavailable' && (
            <p className="text-sm text-muted-foreground">
              Flag publication history is unavailable.
            </p>
          )}
          {page.coverage === 'partial' && (
            <p className="text-sm text-muted-foreground">Flag publication history is partial.</p>
          )}
          {page.coverage === 'complete' && page.items.length === 0 && (
            <p className="text-sm text-muted-foreground">No flag publications on this page.</p>
          )}
          {page.items.length > 0 && (
            <ol aria-label="Flag publications in version order" className="divide-y">
              {page.items.map((item) => (
                <li key={item.version} className="space-y-1 py-2">
                  <h5 className="text-sm font-medium">
                    {item.diff.baseline.version === undefined
                      ? `Version ${item.version}`
                      : `Version ${item.diff.baseline.version} → ${item.version}`}{' '}
                    · <Timestamp value={item.published_at} mode="absolute" />
                  </h5>
                  {item.restored_from !== undefined && (
                    <p className="text-xs text-muted-foreground">
                      Restored from version {item.restored_from}
                    </p>
                  )}
                  <ReleaseFeatureFlagChanges flags={item.diff} showVersions={false} />
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <ProjectTimelinePagination
        label="flag publications"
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
