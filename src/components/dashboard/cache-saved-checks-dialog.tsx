import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  useCacheSavedChecks,
  useRemoveCacheSavedCheck,
  useRunCacheSavedCheck,
  useSetCacheSavedCheckVersion,
  type CacheSavedCheck,
} from '@/lib/api/cache-saved-checks';
import { errorMessage } from '@/lib/api/errors';
import { absoluteTime } from '@/lib/time';
import { CacheGatewayResults } from './cache-gateway-results';
import { CacheInspection } from './edge-rules/cache-inspection-result';
import { InlinePhase, queryPhase } from './primitives';

function SavedCheckResult({ check }: { check: CacheSavedCheck }) {
  const run = check.last_run;
  if (!run) return <p className="text-muted-foreground">Never run</p>;
  return (
    <>
      <p className="text-muted-foreground">
        Last checked{' '}
        <time dateTime={run.checked_at}>{absoluteTime(Date.parse(run.checked_at))}</time>
      </p>
      {run.expected_content_version && (
        <p className="break-all text-muted-foreground">
          Checked against <code>{run.expected_content_version}</code>
        </p>
      )}
      {check.expected_content_version &&
        check.expected_content_version !== run.expected_content_version && (
          <p className="break-all text-muted-foreground">
            Run again to verify <code>{check.expected_content_version}</code>.
          </p>
        )}
      {run.gateways?.length ? (
        <CacheGatewayResults
          gateways={run.gateways}
          expectedContentVersion={run.expected_content_version}
        />
      ) : run.result ? (
        <CacheInspection
          result={run.result}
          expectedContentVersion={run.expected_content_version}
        />
      ) : (
        <div role="status" className="space-y-1 rounded-md border border-border p-3">
          <p className="font-medium">{run.needs_update ? 'Needs update' : 'Unavailable'}</p>
          {run.detail && <p>{run.detail}</p>}
        </div>
      )}
    </>
  );
}

function SavedCheckVersionEditor({
  version = '',
  busy,
  saving,
  onSave,
}: {
  version?: string;
  busy: boolean;
  saving: boolean;
  onSave: (value: string, onSaved: () => void) => void;
}) {
  const inputID = useId();
  const helpID = useId();
  const [draft, setDraft] = useState<string>();
  return (
    <details className="space-y-2">
      <summary className="cursor-pointer font-medium">Edit expected content version</summary>
      {version && (
        <p className="break-all text-muted-foreground">
          Expected version <code>{version}</code>
        </p>
      )}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(draft ?? version, () => setDraft(undefined));
        }}
      >
        <label className="block font-medium" htmlFor={inputID}>
          Expected content version
        </label>
        <input
          id={inputID}
          className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
          aria-describedby={helpID}
          value={draft ?? version}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="pricing-42"
          maxLength={128}
          spellCheck={false}
          disabled={busy}
        />
        <p id={helpID} className="text-xs text-muted-foreground">
          Match the response’s X-Content-Version header. Clear this field to stop comparing
          versions.
        </p>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          disabled={busy || (draft ?? version) === version}
        >
          {saving ? 'Saving version…' : 'Save version'}
        </Button>
      </form>
    </details>
  );
}

export function CacheSavedChecksDialog({
  slug,
  accountId,
  onClose,
}: {
  slug: string;
  accountId: string;
  onClose: () => void;
}) {
  const list = useCacheSavedChecks(slug, accountId);
  const run = useRunCacheSavedCheck(slug, accountId);
  const remove = useRemoveCacheSavedCheck(slug, accountId);
  const version = useSetCacheSavedCheckVersion(slug, accountId);
  const busy = run.isPending || remove.isPending || version.isPending;
  const phase = queryPhase({
    error: list.error,
    loading: list.isPending,
    isEmpty: !list.data?.length,
  });

  return (
    <Modal
      open
      title="Saved cache checks"
      description="Inspect saved URLs while the app stays parked."
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      {phase === 'ready' ? (
        <ul className="space-y-3" aria-label="Saved URLs">
          {list.data?.map((check) => {
            const running = run.isPending && run.variables?.id === check.id;
            const error =
              (run.variables?.id === check.id && run.error) ||
              (remove.variables === check.id && remove.error) ||
              (version.variables?.id === check.id && version.error);
            return (
              <li key={check.id} className="space-y-2 rounded-md border border-border p-3 text-sm">
                <h3 className="break-all font-mono font-medium">
                  https://{check.inspection.host}
                  {check.inspection.path}
                </h3>
                <SavedCheckResult check={check} />
                <SavedCheckVersionEditor
                  version={check.expected_content_version}
                  busy={busy}
                  saving={version.isPending && version.variables?.id === check.id}
                  onSave={(value, onSuccess) => {
                    run.reset();
                    remove.reset();
                    version.mutate({ id: check.id, version: value }, { onSuccess });
                  }}
                />
                {error && (
                  <p role="alert" className="text-status-critical">
                    {errorMessage(error)}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      remove.reset();
                      version.reset();
                      run.mutate({ id: check.id });
                    }}
                  >
                    {running && !run.variables?.allGateways ? 'Running…' : 'Run check'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      remove.reset();
                      version.reset();
                      run.mutate({ id: check.id, allGateways: true });
                    }}
                  >
                    {running && run.variables?.allGateways
                      ? 'Checking gateways…'
                      : 'Check all serving gateways'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      run.reset();
                      version.reset();
                      remove.mutate(check.id);
                    }}
                  >
                    {remove.isPending && remove.variables === check.id ? 'Removing…' : 'Remove'}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <InlinePhase
          phase={phase}
          error={list.error}
          loadingMessage="Reading saved cache checks…"
          emptyMessage="Inspect a URL without waking the app, then choose Save this check."
          onRetry={() => void list.refetch()}
        />
      )}
    </Modal>
  );
}
