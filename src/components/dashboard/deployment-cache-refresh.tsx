import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatPercent } from '@/lib/usage-format';
import { errorMessage } from '@/lib/api/errors';
import { useDeploymentCacheRefresh } from '@/lib/api/cache-refresh';
import { cacheRefreshFailureDetails, cacheRefreshStateLabel } from './cache-refresh-dialog';
import { Panel } from './primitives';

export function DeploymentCacheRefresh({
  slug,
  deploymentId,
  accountId,
  pollFrom,
  receiptId,
  onViewLatest,
}: {
  slug: string;
  deploymentId: string;
  accountId: string;
  pollFrom?: string;
  receiptId?: string;
  onViewLatest?: () => void;
}) {
  const { receipt, undo, retry } = useDeploymentCacheRefresh(
    slug,
    deploymentId,
    accountId,
    pollFrom,
    receiptId
  );
  const [confirmUndo, setConfirmUndo] = useState<string>();
  const result = receipt.data;
  if (!result) {
    if (!receiptId) return null;
    return (
      <div id="production-cache-refresh">
        <Panel title="Production cache refresh">
          {receipt.isPending ? (
            <p role="status">Reading the refresh receipt…</p>
          ) : receipt.isError ? (
            <p role="alert">{errorMessage(receipt.error)}</p>
          ) : (
            <p>This refresh receipt is unavailable.</p>
          )}
          <Button type="button" variant="link" onClick={onViewLatest}>
            View latest attempt
          </Button>
        </Panel>
      </div>
    );
  }
  const paths = result.paths ?? [result.path];
  const snapshot = result.undo;
  const ruleId = result.rule_id;
  const undoing = Boolean(result.restored_from_receipt_id);
  const activity = result.first_minute;
  const hitRate =
    activity?.state === 'estimated' && activity.eligible_gets
      ? (100 * (activity.fresh_hits ?? 0)) / activity.eligible_gets
      : undefined;
  const confirmationSeconds =
    result.prepared_at && result.cutover_at && result.confirmed_at
      ? Math.max(
          0,
          Math.round((Date.parse(result.confirmed_at) - Date.parse(result.cutover_at)) / 1000)
        )
      : undefined;

  return (
    <div id="production-cache-refresh">
      <Panel title="Production cache refresh">
        <div className="space-y-2 text-sm" aria-live="polite">
          <p className="font-medium">
            {undoing && result.state === 'active'
              ? 'Previous cache responses restored'
              : cacheRefreshStateLabel[result.state]}
          </p>
          <p className="break-all text-muted-foreground">{result.host}</p>
          <ul aria-label="Cache routes" className="font-mono">
            {paths.map((path) => (
              <li key={path}>{path}</li>
            ))}
          </ul>
          {result.failed_path && (
            <p>
              Failed route <code>{result.failed_path}</code>
            </p>
          )}
          {result.reason && (
            <p>
              {cacheRefreshFailureDetails[result.reason] ??
                'Gregale could not confirm the replacement.'}
            </p>
          )}
          {result.gateway_progress && (
            <p>
              {result.gateway_progress.applied_gateways} of{' '}
              {result.gateway_progress.serving_gateways} serving gateways confirmed
            </p>
          )}
          {result.prepared_at && (
            <p>
              Responses prepared before promotion.
              {confirmationSeconds !== undefined &&
                ` All serving gateways confirmed ${confirmationSeconds} s after production cutover.`}
            </p>
          )}
          {activity && (
            <div className="space-y-1">
              <p className="font-medium">First minute after promotion</p>
              {activity.state === 'collecting' && <p>Collecting gateway activity…</p>}
              {activity.state === 'unavailable' && <p>First-minute activity is unavailable.</p>}
              {hitRate !== undefined && (
                <p>
                  Estimated {formatPercent(hitRate)} fresh cache hit rate across{' '}
                  {activity.eligible_gets?.toLocaleString()} eligible GET responses, with{' '}
                  {(activity.app_wakes ?? 0).toLocaleString()} request-triggered app wakes.
                </p>
              )}
            </div>
          )}
          {result.woke_app && <p>This refresh woke the app.</p>}
          {result.retry_of_receipt_id && <p>This is a retry of an earlier refresh.</p>}
          {result.retry_available && (
            <div className="space-y-2">
              <p>
                Retry all of these routes for this deployment.
                {result.allow_wake && ' The saved plan can wake the app.'}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={retry.isPending}
                onClick={() => retry.mutate(result.id, { onSuccess: onViewLatest })}
              >
                {retry.isPending ? 'Retrying…' : 'Retry refresh'}
              </Button>
            </div>
          )}
          {retry.isError && <p role="alert">{errorMessage(retry.error)}</p>}
          {receiptId && (
            <Button type="button" variant="link" onClick={onViewLatest}>
              View latest attempt
            </Button>
          )}
          {snapshot &&
            ruleId &&
            (confirmUndo === result.id ? (
              <div className="space-y-2">
                <p>
                  Restore the saved responses from <code>{snapshot.release_id}</code>?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={undo.isPending}
                    onClick={() =>
                      undo.mutate({ ruleId, receiptId: result.id }, { onSuccess: onViewLatest })
                    }
                  >
                    Restore saved responses
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setConfirmUndo(undefined)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="outline" onClick={() => setConfirmUndo(result.id)}>
                Undo cache publish
              </Button>
            ))}
          {undo.isError && <p role="alert">{errorMessage(undo.error)}</p>}
        </div>
      </Panel>
    </div>
  );
}
