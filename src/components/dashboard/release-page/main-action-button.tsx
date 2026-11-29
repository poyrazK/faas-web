import { Button } from '@/components/ui/button';
import { AdvanceCanaryButton } from '../deployment-actions';
import { RollbackStatus, useRollbackFlow } from '../rollback-status';
import { ReleaseCachePreflight } from './cache-preflight';
import { chooseMainAction } from './main-action';
import { releaseName } from './release-header';
import type { ReleaseContext } from './release-page';
import type { RolloutGroup } from './rollout-popup';

/**
 * The header's one action plus More. Rollbacks run here, through the same
 * confirmation and status flow the release summary used, so the page offers
 * each destructive action once.
 */
export function ReleaseMainAction({
  ctx,
  accountId,
  onOpenRollout,
}: {
  ctx: ReleaseContext;
  accountId: string;
  onOpenRollout: (focus?: RolloutGroup) => void;
}) {
  const action = chooseMainAction(ctx.deployment, ctx.summary);
  const rollback = useRollbackFlow(ctx.slug);
  const cache = ctx.deployment.canary_cache_preparation;
  const cacheHeld = cache?.state === 'failed' && cache.policy === 'hold' && !cache.prestaged;
  const cacheNeedsAttention =
    action?.kind === 'advance-canary' &&
    !cacheHeld &&
    ctx.deployment.canary_cache_preflight?.routes.some(
      (route) => route.result === 'needs_attention'
    );
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => onOpenRollout(cacheNeedsAttention ? 'now' : undefined)}
        >
          {cacheNeedsAttention ? 'Review cache check' : 'More'}
        </Button>
        {action?.kind === 'retry' && (
          <Button size="sm" onClick={() => onOpenRollout('recover')}>
            Retry
          </Button>
        )}
        {action?.kind === 'promote' &&
          ['', 'default', 'production'].includes(ctx.deployment.scope ?? '') && (
            <ReleaseCachePreflight
              slug={ctx.slug}
              deployment={ctx.deployment.id}
              accountId={accountId}
            />
          )}
        {action?.kind === 'promote' && (
          <Button size="sm" onClick={() => onOpenRollout('move')}>
            Promote
          </Button>
        )}
        {action?.kind === 'advance-canary' &&
          (cacheHeld ? (
            <Button size="sm" onClick={() => onOpenRollout('now')}>
              {cache.recovery_action === 'regular_refresh' ? 'View rollout' : 'Review cache hold'}
            </Button>
          ) : (
            <AdvanceCanaryButton deployment={ctx.deployment} slug={ctx.slug} />
          ))}
        {action?.kind === 'rollback-to-this' && (
          <Button
            size="sm"
            variant="destructive"
            busy={rollback.isPending}
            onClick={() => void rollback.start(ctx.deployment.id, releaseName(ctx.deployment))}
          >
            Roll back to this release
          </Button>
        )}
        {action?.kind === 'rollback-to' && (
          <Button
            size="sm"
            variant="destructive"
            busy={rollback.isPending}
            onClick={() => void rollback.start(action.targetId, action.targetLabel)}
          >
            Roll back to {action.targetLabel}
          </Button>
        )}
      </div>
      {rollback.operation && (
        <RollbackStatus
          slug={ctx.slug}
          operation={rollback.operation}
          targetLabel={rollback.operationLabel}
        />
      )}
    </div>
  );
}
