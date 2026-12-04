import { useId, useState } from 'react';
import { Timestamp } from '@/components/ui/timestamp';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase } from '../primitives';
import {
  ProjectEnvironmentConfigChanges,
  ProjectReleaseEnvironmentConfig,
} from './project-release-environment-config';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectTimelinePagination } from './project-timeline-pagination';

export function ProjectConfigPublicationReview({
  scope,
  diff,
}: {
  scope: ProjectActivationScope;
  diff: ProjectReleaseActivationDiff;
}) {
  const title = useId();
  const [cursors, setCursors] = useState<number[]>([]);
  const against = diff.against_activation?.id;
  const query = useProjectReleaseActivationDiff(scope, diff.activation.id, {
    against,
    review: 'timeline',
    configBefore: cursors.at(-1),
  });
  const response = query.data;
  const page = response?.impact_timeline?.config_publications;
  const matches = matchesProjectReleaseActivationDiff(scope, response, diff.activation.id, against);
  const next = page?.next_before;
  if (cursors.length === 0 && (!page || !matches)) return null;

  return (
    <section aria-labelledby={title} className="space-y-2 border-t pt-3">
      <h4 id={title} className="text-sm font-medium">
        Environment configuration publications
      </h4>
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading configuration publications…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !page ? (
        <p role="alert" className="text-sm text-destructive">
          The configuration publication response is unavailable for this comparison.
        </p>
      ) : (
        <>
          {response?.environment_config && cursors.length === 0 && (
            <ProjectReleaseEnvironmentConfig config={response.environment_config} heading="h5" />
          )}
          {page.coverage === 'unavailable' && (
            <p className="text-sm text-muted-foreground">
              Environment configuration history is unavailable.
            </p>
          )}
          {page.coverage === 'partial' && (
            <p className="text-sm text-muted-foreground">
              Environment configuration history is partial.
            </p>
          )}
          {page.coverage === 'complete' && page.items.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No environment configuration publications on this page.
            </p>
          )}
          {page.items.length > 0 && (
            <ol className="divide-y">
              {page.items.map((item) => (
                <li key={item.version} className="space-y-1 py-2">
                  <h5 className="text-sm font-medium">
                    Version {item.version} · <Timestamp value={item.published_at} mode="absolute" />
                  </h5>
                  <ProjectEnvironmentConfigChanges
                    changes={item.changes}
                    coverage={item.coverage}
                  />
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <ProjectTimelinePagination
        label="configuration publications"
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
