import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  useRecheckAllCacheRefreshRoutes,
  useRecheckCacheRefresh,
  type CacheRefreshReceipt,
} from '@/lib/api/cache-refresh';
import { useSaveCacheCheckFromReceipt } from '@/lib/api/cache-saved-checks';
import { errorMessage } from '@/lib/api/errors';
import { absoluteTime } from '@/lib/time';
import { CacheGatewayResults } from './cache-gateway-results';
import { SelectField } from './edge-rules/fields';

export function CacheRefreshRecheck({
  slug,
  accountId,
  ruleId,
  receipt,
  disabled,
}: {
  slug: string;
  accountId: string;
  ruleId: string;
  receipt: CacheRefreshReceipt;
  disabled: boolean;
}) {
  const paths = receipt.paths?.length ? receipt.paths : [receipt.path];
  const [path, setPath] = useState(receipt.path);
  const recheck = useRecheckCacheRefresh(slug, ruleId);
  const recheckAll = useRecheckAllCacheRefreshRoutes(slug, ruleId);
  const save = useSaveCacheCheckFromReceipt(slug, ruleId, accountId);
  const busy = disabled || recheck.isPending || recheckAll.isPending || save.isPending;
  const confirmation = save.data?.confirmation_required ? save.data.check : undefined;
  const result = recheck.data;
  const group = recheckAll.data;

  return (
    <div className="space-y-2 border-t border-border pt-2">
      {paths.length > 1 && (
        <fieldset disabled={busy}>
          <SelectField
            label="Route to recheck"
            value={path}
            options={paths.map((value) => ({ value, label: value }))}
            onChange={(value) => {
              setPath(value);
              recheck.reset();
              save.reset();
            }}
          />
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => recheck.mutate({ receiptId: receipt.id, path })}
        >
          {recheck.isPending ? 'Checking gateways…' : 'Recheck cached release'}
        </Button>
        {paths.length > 1 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              recheck.reset();
              recheckAll.mutate(receipt.id);
            }}
          >
            {recheckAll.isPending ? 'Checking all routes…' : 'Recheck all published routes'}
          </Button>
        )}
        {!confirmation && !save.isSuccess && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => save.mutate({ receiptId: receipt.id, body: { path } })}
          >
            {save.isPending ? 'Saving check…' : 'Save route as a cache check'}
          </Button>
        )}
      </div>
      {confirmation && (
        <div className="space-y-2 rounded-md border border-border p-3">
          <p>This route already has a saved check.</p>
          <p className="break-all">
            Saved version{' '}
            {confirmation.expected_content_version ? (
              <code>{confirmation.expected_content_version}</code>
            ) : (
              'Unset'
            )}
            {' · '}
            Published version <code>{receipt.expected_release_id}</code>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() =>
                save.mutate({
                  receiptId: receipt.id,
                  body: {
                    path,
                    confirm_update: {
                      check_id: confirmation.id,
                      expected_content_version: confirmation.expected_content_version ?? '',
                    },
                  },
                })
              }
            >
              Update expected version
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => save.reset()}
            >
              Keep saved version
            </Button>
          </div>
        </div>
      )}
      {save.isSuccess && !confirmation && <p role="status">Saved to cache checks.</p>}
      {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
      {recheckAll.isError && <p role="alert">{errorMessage(recheckAll.error)}</p>}
      {recheck.isError && <p role="alert">{errorMessage(recheck.error)}</p>}
      {result && (
        <>
          <p className="break-all text-muted-foreground">
            <code>
              {result.host}
              {result.path}
            </code>{' '}
            checked against <code>{result.expected_content_version}</code> at{' '}
            <time dateTime={result.checked_at}>{absoluteTime(Date.parse(result.checked_at))}</time>
          </p>
          <CacheGatewayResults
            gateways={result.gateways}
            expectedContentVersion={result.expected_content_version}
          />
        </>
      )}
      {group && (
        <section aria-label="Grouped cache recheck" className="space-y-2">
          <p className="break-all text-muted-foreground">
            <code>{group.host}</code> checked against <code>{group.expected_content_version}</code>{' '}
            at <time dateTime={group.checked_at}>{absoluteTime(Date.parse(group.checked_at))}</time>
          </p>
          <ul className="space-y-3" aria-label="Published routes">
            {group.routes.map((route) => (
              <li key={route.path} className="space-y-1">
                <h3 className="font-mono font-medium break-all">{route.path}</h3>
                {route.gateways?.length ? (
                  <CacheGatewayResults
                    gateways={route.gateways}
                    expectedContentVersion={group.expected_content_version}
                  />
                ) : (
                  <div role="status" className="rounded-md border border-border p-3">
                    <p className="font-medium">Unavailable</p>
                    {route.detail && <p>{route.detail}</p>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
