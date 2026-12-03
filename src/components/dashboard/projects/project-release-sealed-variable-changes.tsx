import { useId, useState } from 'react';
import { Timestamp } from '@/components/ui/timestamp';
import {
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import type { components } from '@/lib/api/schema';
import { ErrorState, InlinePhase } from '../primitives';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectTimelinePagination } from './project-timeline-pagination';

const operations = {
  added: 'Added',
  rotated: 'Rotated',
  removed: 'Removed',
} satisfies Record<
  components['schemas']['ProjectReleaseSealedVariableChange']['operation'],
  string
>;

export function ProjectSealedVariableChangesReview({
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
    sealedBefore: cursors.at(-1),
  });
  const response = query.data;
  const page = response?.impact_timeline?.sealed_variable_changes;
  const matches = matchesProjectReleaseActivationDiff(scope, response, diff.activation.id, against);
  const next = page?.next_before;
  if (cursors.length === 0 && (!page || !matches)) return null;

  return (
    <section aria-labelledby={title} className="space-y-2 border-t pt-3">
      <h4 id={title} className="text-sm font-medium">
        Sealed variable changes
      </h4>
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading sealed variable changes…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !page ? (
        <p role="alert" className="text-sm text-destructive">
          The sealed variable changes are unavailable for this comparison.
        </p>
      ) : (
        <>
          {page.coverage === 'partial' && (
            <p className="text-sm text-muted-foreground">
              History is partial.
              {page.recording_started_at && (
                <>
                  {' History starts at '}
                  <Timestamp value={page.recording_started_at} mode="absolute" />.
                </>
              )}
            </p>
          )}
          {page.coverage === 'unavailable' && (
            <p className="text-sm text-muted-foreground">Sealed variable history is unavailable.</p>
          )}
          {page.coverage === 'complete' && page.items.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No sealed variable changes on this page.
            </p>
          )}
          {page.items.length > 0 && (
            <ol className="divide-y text-sm">
              {page.items.map((change) => (
                <li key={change.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-2">
                  <code className="break-all">{change.key}</code>
                  <span>{operations[change.operation]}</span>
                  <span className="text-xs text-muted-foreground">
                    <Timestamp value={change.recorded_at} mode="absolute" />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <ProjectTimelinePagination
        label="sealed variable changes"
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
