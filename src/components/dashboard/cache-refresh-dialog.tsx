import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  cacheRefreshInProgress,
  type CacheRefreshReceipt,
  useCacheRefresh,
} from '@/lib/api/cache-refresh';
import { ruleAction } from '@/lib/api/edge-rules';
import { errorMessage } from '@/lib/api/errors';
import { CacheRefreshRecheck } from './cache-refresh-recheck';
import type { components } from '@/lib/api/schema';
import { FIELD } from '@/components/ui/field';
import { formatRelative } from '@/lib/mock-data';

type Rule = components['schemas']['EdgeRuleResponse'];
type CacheAction = components['schemas']['EdgeRuleCacheAction'];
const maxAdditionalRoutes = 4;

function matchesHost(pattern: string, host: string) {
  const value = pattern.toLowerCase();
  return (
    value === '@app' ||
    value === '*' ||
    value === host ||
    (value.startsWith('*.') && host.endsWith(value.slice(1)))
  );
}

function hostname(appURL?: string) {
  try {
    return appURL ? new URL(appURL).hostname : '';
  } catch {
    return '';
  }
}

export function canRefreshOnPublish(rule: Rule) {
  const action = ruleAction(rule) as CacheAction | undefined;
  return (
    rule.kind === 'cache' &&
    rule.enabled &&
    !rule.expired &&
    rule.mode !== 'log' &&
    /^\/(?!\/)[a-z0-9._~!$&'()+,\-/:;=@]*$/i.test(rule.match_path) &&
    !rule.match_path.split('/').some((segment) => segment === '.' || segment === '..') &&
    !rule.match_path.includes('//') &&
    !rule.match &&
    !Object.keys(rule.match_headers ?? {}).length &&
    (!rule.match_methods?.length || rule.match_methods.includes('GET')) &&
    (action?.max_age_seconds ?? 0) > 0 &&
    !action?.vary_on?.length &&
    (!action?.methods?.length || action.methods.includes('GET'))
  );
}

export const cacheRefreshStateLabel: Record<CacheRefreshReceipt['state'], string> = {
  queued: 'Queued',
  waiting_for_app: 'Waiting for a running instance',
  refreshing: 'Fetching the new response',
  publishing: 'Applying across serving gateways',
  active: 'Applied across serving gateways',
  failed: 'Refresh unsuccessful',
};

export const cacheRefreshFailureDetails: Record<string, string> = {
  route_unavailable: 'Gregale could not use a ready instance for this route.',
  gateway_unavailable: 'Grouped refresh needs support from every serving gateway.',
  wake_failed: 'Gregale could not start an instance for this refresh.',
  response_ineligible:
    'The origin did not return a complete cacheable 200 response within 128 KiB.',
  policy_changed: 'The rule or a recent cache change superseded this refresh.',
  expired: 'The refresh ran out of time waiting for an eligible instance.',
  interrupted: 'The refresh worker stopped before it could confirm a replacement.',
  preparation_expired:
    'The prepared responses expired before all gateways confirmed them. The saved refresh plan will run again.',
  replacement_unavailable: 'The replacement expired or a newer cache change superseded it.',
  release_version_missing: 'The origin response needs an X-Content-Version header.',
  release_version_invalid: 'The origin response needs one valid X-Content-Version value.',
  release_version_mismatch: 'The origin returned a different release ID.',
  deployment_superseded: 'The production deployment or its refresh plan changed.',
};

export function CacheRefreshDialog({
  slug,
  accountId,
  rule,
  availableRules = [],
  appURL,
  onClose,
}: {
  slug: string;
  accountId: string;
  rule: Rule;
  availableRules?: Rule[];
  appURL?: string;
  onClose: () => void;
}) {
  const form = useId();
  const hostInput = useId();
  const releaseInput = useId();
  const releaseHelp = useId();
  const [host, setHost] = useState(
    /^[a-z0-9][a-z0-9.-]*$/i.test(rule.match_host) ? rule.match_host : ''
  );
  const [allowWake, setAllowWake] = useState(false);
  const [releaseID, setReleaseID] = useState('');
  const [retainPrevious, setRetainPrevious] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const targetHost = host.trim().toLowerCase() || hostname(appURL);
  const candidates = availableRules.filter(
    (candidate) =>
      candidate.id !== rule.id &&
      candidate.match_path !== rule.match_path &&
      canRefreshOnPublish(candidate) &&
      matchesHost(candidate.match_host, targetHost)
  );
  const additional = candidates.filter((candidate) => selected.includes(candidate.id));
  const selectedPaths = new Set(additional.map((candidate) => candidate.match_path));
  const group = additional.length > 0;

  const requestKey = useRef<string | undefined>(undefined);
  const undoKey = useRef<{ id: string; key: string } | undefined>(undefined);
  const { receipt, refresh } = useCacheRefresh(slug, rule.id, accountId);
  const result = receipt.data;
  const undo = result?.undo;
  const canUndo = result?.state === 'active' && undo;
  const restoring = Boolean(result?.restored_from_receipt_id);
  const expectedRelease = result?.expected_release_id;
  const observedRelease = result?.observed_release_id;
  const mismatch =
    result?.reason === 'release_version_mismatch' && expectedRelease && observedRelease;

  const pending = cacheRefreshInProgress(result?.state);
  const unavailable = receipt.isPending || receipt.isError;
  const canSubmit = !unavailable && !pending && !refresh.isPending;
  const progress = result?.gateway_progress;
  const secondsToApply = result?.confirmed_at
    ? Math.max(
        0,
        Math.round((Date.parse(result.confirmed_at) - Date.parse(result.created_at)) / 1000)
      )
    : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    requestKey.current ??= crypto.randomUUID();
    refresh.mutate(
      {
        body: {
          host: host.trim() || undefined,
          allow_wake: allowWake,
          ...(group ? { additional_rule_ids: additional.map((candidate) => candidate.id) } : {}),
          ...(releaseID ? { expected_release_id: releaseID } : {}),
          ...(releaseID && retainPrevious ? { retain_previous: true } : {}),
        },
        idempotencyKey: requestKey.current,
      },
      {
        onSuccess: () => {
          requestKey.current = undefined;
        },
      }
    );
  }

  function undoPublish() {
    if (!canUndo || !result || !canSubmit || confirmUndo !== result.id) return;
    if (Date.parse(canUndo.expires_at) <= Date.now()) {
      void receipt.refetch();
      return;
    }
    if (undoKey.current?.id !== result.id) {
      undoKey.current = { id: result.id, key: crypto.randomUUID() };
    }
    refresh.mutate(
      { body: { undo_receipt_id: result.id }, idempotencyKey: undoKey.current.key },
      { onSuccess: () => setConfirmUndo(undefined) }
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Refresh on publish"
      description={rule.match_path}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" form={form} disabled={!canSubmit}>
            {refresh.isPending
              ? refresh.variables?.body.undo_receipt_id
                ? 'Requesting undo…'
                : 'Requesting refresh…'
              : group
                ? `Refresh ${additional.length + 1} routes`
                : 'Refresh response'}
          </Button>
        </>
      }
    >
      <form id={form} className="space-y-4" onSubmit={submit}>
        <p className="text-sm text-muted-foreground">
          Each selected route keeps its normal cache expiry while Gregale checks every replacement.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={hostInput} className="text-sm font-medium">
            Hostname
          </label>
          <input
            id={hostInput}
            value={host}
            className={FIELD}
            placeholder="App’s Gregale hostname"
            disabled={!canSubmit}
            spellCheck={false}
            onChange={(event) => {
              requestKey.current = undefined;
              refresh.reset();
              setHost(event.target.value);
              setSelected([]);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={releaseInput} className="text-sm font-medium">
            Expected release ID{' '}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id={releaseInput}
            aria-describedby={releaseHelp}
            value={releaseID}
            className={FIELD}
            maxLength={128}
            disabled={!canSubmit}
            spellCheck={false}
            onChange={(event) => {
              requestKey.current = undefined;
              refresh.reset();
              setReleaseID(event.target.value);
            }}
          />
          <p id={releaseHelp} className="text-xs text-muted-foreground">
            Each origin response must return this ID in its X-Content-Version header.
          </p>
        </div>
        {candidates.length > 0 && (
          <fieldset disabled={!canSubmit} className="space-y-2">
            <legend className="text-sm font-medium">Additional routes</legend>
            <p className="text-xs text-muted-foreground">
              Choose up to four more routes on this hostname. All selected routes apply together.
            </p>
            <div className="max-h-36 space-y-2 overflow-y-auto">
              {candidates.map((candidate) => {
                const checked = selected.includes(candidate.id);
                return (
                  <label key={candidate.id} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={checked}
                      disabled={
                        !checked &&
                        (additional.length >= maxAdditionalRoutes ||
                          selectedPaths.has(candidate.match_path))
                      }
                      onChange={(event) => {
                        requestKey.current = undefined;
                        refresh.reset();
                        setSelected(
                          event.target.checked
                            ? [...selected, candidate.id]
                            : selected.filter((id) => id !== candidate.id)
                        );
                      }}
                    />
                    <span className="break-all font-mono text-xs">{candidate.match_path}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        {releaseID && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={retainPrevious}
              disabled={!canSubmit}
              onChange={(event) => {
                requestKey.current = undefined;
                refresh.reset();
                setRetainPrevious(event.target.checked);
              }}
            />
            <span>
              Keep the previous verified release for undo
              <span className="block text-xs text-muted-foreground">
                Available when the previous verified responses are still in cache.
              </span>
            </span>
          </label>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={allowWake}
            disabled={!canSubmit}
            onChange={(event) => {
              requestKey.current = undefined;
              refresh.reset();
              setAllowWake(event.target.checked);
            }}
          />
          <span>Allow this refresh to wake a parked app</span>
        </label>
        {receipt.isPending && (
          <p className="text-sm text-muted-foreground">Reading the latest receipt…</p>
        )}
        {receipt.isError && (
          <p className="text-sm" role="alert">
            {errorMessage(receipt.error)}{' '}
            <button type="button" className="underline" onClick={() => void receipt.refetch()}>
              Retry
            </button>
          </p>
        )}
        {refresh.isError && (
          <p role="alert" className="text-sm">
            {errorMessage(refresh.error)}
          </p>
        )}
        {result && (
          <div aria-live="polite" className="space-y-1 rounded-md border border-border p-3 text-sm">
            <p className="font-medium">
              {restoring && result.state === 'active'
                ? 'Restored across serving gateways'
                : restoring && result.state === 'failed'
                  ? 'Undo unsuccessful'
                  : cacheRefreshStateLabel[result.state]}
            </p>
            {result.paths?.length ? (
              <>
                <p className="break-all font-mono text-xs text-muted-foreground">{result.host}</p>
                <ul
                  aria-label="Selected routes"
                  className="font-mono text-xs text-muted-foreground"
                >
                  {result.paths.map((path) => (
                    <li key={path} className="break-all">
                      {path}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="break-all font-mono text-xs text-muted-foreground">
                {result.host}
                {result.path}
              </p>
            )}
            {mismatch ? (
              <p>
                <code>{result.failed_path || result.path}</code> returned release{' '}
                <code>{observedRelease}</code>. Expected <code>{expectedRelease}</code>.
              </p>
            ) : (
              <>
                {result.failed_path && (
                  <p>
                    Failed route <code>{result.failed_path}</code>
                  </p>
                )}
                {expectedRelease && (
                  <p>
                    {restoring
                      ? result.state === 'active'
                        ? 'Restored release'
                        : 'Release to restore'
                      : result.state === 'active'
                        ? 'Verified release'
                        : 'Expected release'}{' '}
                    <code>{expectedRelease}</code>
                  </p>
                )}
                {result.reason && (
                  <p>
                    {cacheRefreshFailureDetails[result.reason] ??
                      'Gregale could not confirm the replacement.'}
                  </p>
                )}
              </>
            )}
            {progress && (
              <p>
                {progress.applied_gateways} of {progress.serving_gateways} serving gateways
                confirmed
              </p>
            )}
            {secondsToApply !== undefined && <p>Applied in {secondsToApply.toLocaleString()} s</p>}
            {result.woke_app && <p>This refresh woke the app.</p>}
            {result.state === 'active' && !result.woke_app && !restoring && (
              <p>This refresh used a running instance.</p>
            )}
            {restoring && result.state === 'active' && (
              <p>Restored from cache without waking the app.</p>
            )}
            {result.state === 'active' && result.confirmed_at && expectedRelease && (
              <CacheRefreshRecheck
                key={result.id}
                slug={slug}
                accountId={accountId}
                ruleId={rule.id}
                receipt={result}
                disabled={!canSubmit}
              />
            )}
            {canUndo && (
              <div className="mt-2 space-y-2 border-t border-border pt-2">
                <p>
                  Previous release <code>{undo.release_id}</code> was cached{' '}
                  {formatRelative(Date.parse(undo.published_at))}. Undo expires at{' '}
                  <time dateTime={undo.expires_at}>
                    {new Date(undo.expires_at).toLocaleTimeString()}
                  </time>
                  .
                </p>
                {confirmUndo === result.id ? (
                  <>
                    <p>Restore all routes shown above from this snapshot without waking the app?</p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={refresh.isPending}
                        onClick={() => setConfirmUndo(undefined)}
                      >
                        Cancel
                      </Button>
                      <Button type="button" disabled={!canSubmit} onClick={undoPublish}>
                        Restore {undo.release_id}
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canSubmit}
                    onClick={() => setConfirmUndo(result.id)}
                  >
                    Undo last cache publish
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
