import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import { useReleaseDiffActivations } from '@/lib/api/deployment-detail';
import type { components } from '@/lib/api/schema';
import { InlinePhase, queryPhase } from '../primitives';
import { sameDeploymentId } from './panels';

type Side = components['schemas']['ReleaseDiffActivationSide'];

function label(side: Side) {
  return side.revision ? `v${side.revision}` : side.deployment_id.slice(0, 8);
}

export function ReleaseActivationPicker({
  deploymentId,
  selected,
  explicit,
  onSelect,
}: {
  deploymentId: string;
  selected?: string;
  explicit: boolean;
  onSelect: (activation?: string) => void;
}) {
  const history = useReleaseDiffActivations(deploymentId);
  const pages = history.data?.pages ?? [];
  const target = pages[0]?.target;
  const rows = pages.flatMap((page) => page.items);
  const phase = queryPhase({ error: history.error, loading: history.isPending });
  const loadOlder = () => void history.fetchNextPage().catch(() => undefined);

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-border/60 p-3">
      {explicit && (
        <Button
          className="self-start"
          type="button"
          size="xs"
          variant="outline"
          onClick={() => onSelect()}
        >
          Use default comparison
        </Button>
      )}
      {target && rows.length > 0 && (
        <ul
          aria-label="Project activation history"
          className="max-h-60 overflow-y-auto overscroll-contain"
        >
          {rows.map(
            ({
              activation,
              baseline,
              baseline_status,
              baseline_retained,
              reactivation,
              recorded_at,
              serving_before,
            }) => {
              const prior = baseline
                ? label(baseline)
                : baseline_status === 'split'
                  ? `${serving_before?.length ?? 0} prior releases`
                  : 'No prior release';
              return (
                <li key={activation.id} className="border-b border-border/50 last:border-0">
                  <button
                    type="button"
                    aria-pressed={sameDeploymentId(activation.id, selected)}
                    onClick={() => onSelect(activation.id)}
                    className="flex w-full flex-wrap items-baseline justify-between gap-x-2 rounded-md px-2 py-2 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand aria-pressed:bg-muted"
                  >
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono">
                        {prior} → {label(target)}
                      </span>
                      <span className="text-muted-foreground">
                        {activation.environment} · {reactivation ? 'Reactivation' : 'Activation'}
                      </span>
                      {baseline_status === 'unavailable' && (
                        <span className="text-muted-foreground">
                          {baseline_retained ? 'Retained comparison' : 'Baseline unavailable'}
                        </span>
                      )}
                    </span>
                    <Timestamp
                      value={recorded_at}
                      mode="absolute"
                      className="text-muted-foreground"
                    />
                  </button>
                </li>
              );
            }
          )}
        </ul>
      )}
      {phase !== 'ready' ? (
        <InlinePhase
          phase={phase}
          error={history.error}
          loadingMessage="Loading activations…"
          onRetry={history.isFetchNextPageError ? loadOlder : () => void history.refetch()}
        />
      ) : rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No recorded project activations.</p>
      ) : null}
      {history.hasNextPage && (
        <Button
          type="button"
          className="self-start"
          size="xs"
          variant="outline"
          busy={history.isFetchingNextPage}
          onClick={loadOlder}
        >
          Load older activations
        </Button>
      )}
    </div>
  );
}
