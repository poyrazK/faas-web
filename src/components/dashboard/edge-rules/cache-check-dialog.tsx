import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  useCheckEdgeRuleCache,
  useInspectEdgeRuleCache,
  type CacheCheckMethod,
  type CacheCheckResult,
} from '@/lib/api/cache-check';
import { useCreateCacheSavedCheck } from '@/lib/api/cache-saved-checks';
import { ruleAction } from '@/lib/api/edge-rules';
import { errorMessage } from '@/lib/api/errors';
import type { EdgeRule } from '@/lib/api/queries';
import { CacheInspection } from './cache-inspection-result';
import { INPUT, SelectField } from './fields';

const labels: Record<CacheCheckResult['outcome'], string> = {
  hit: 'Hit',
  miss: 'Miss',
  stale: 'Stale',
  bypassed: 'Bypassed',
  unconfirmed: 'Unconfirmed',
};

const reasons: Record<NonNullable<CacheCheckResult['reason']>, string> = {
  credentials: 'The gateway detected credentials and skipped the shared cache.',
  request_ineligible: 'The request did not meet the cache requirements.',
  response_cache_control: 'The response’s Cache-Control prevents shared caching.',
  different_rule: 'Another cache rule matched this request.',
  no_cache_decision: 'The selected rule did not report a cache decision for this request.',
};

const descriptions: Record<CacheCheckResult['outcome'], string> = {
  hit: 'Gregale served a fresh cached response.',
  miss: 'The gateway had no usable cached copy. Test again to check whether the response was stored.',
  stale: 'Gregale served a cached response past its fresh window.',
  bypassed: 'The gateway skipped the shared cache.',
  unconfirmed: 'Gregale did not confirm a cache decision for this rule.',
};

function cacheCheckTarget(value: string) {
  const input = value.trim();
  // Preserve the raw path and query for the gateway's cache key, including
  // parameter ordering and an explicit empty query.
  const parts = /^https:\/\/([^/?#]+)([^#]*)$/i.exec(input);
  if (!parts || /[\s\\]/u.test(input)) throw new Error('Enter the full HTTPS URL for this app.');
  const parsed = new URL(input);
  if (!parsed.hostname || parsed.username || parsed.password || parsed.port)
    throw new Error('Use the app’s HTTPS hostname without credentials or a port.');
  const path = parts[2].startsWith('/') ? parts[2] : `/${parts[2]}`;
  return { host: parsed.hostname, path };
}

function cacheCheckMethods(rule: EdgeRule): CacheCheckMethod[] {
  const methods = (ruleAction(rule) as { methods?: string[] } | undefined)?.methods ?? [];
  return (['GET', 'HEAD'] as const).filter(
    (method) =>
      (!rule.match_methods?.length || rule.match_methods.includes(method)) &&
      (!methods.length || methods.includes(method))
  );
}

export function CacheCheckDialog({
  slug,
  rule,
  appURL,
  onClose,
}: {
  slug: string;
  rule: EdgeRule;
  appURL?: string;
  onClose: () => void;
}) {
  const methods = cacheCheckMethods(rule);
  const [inspecting, setInspecting] = useState(false);
  const [method, setMethod] = useState<CacheCheckMethod>(methods[0] ?? 'GET');
  const [url, setURL] = useState(() => {
    const host = /^[a-z0-9][a-z0-9.-]*$/i.test(rule.match_host)
      ? `https://${rule.match_host}`
      : (appURL?.replace(/\/$/, '') ?? '');
    const path =
      rule.match_path.startsWith('/') && !/[?*[\]\\]/u.test(rule.match_path) ? rule.match_path : '';
    return host + path;
  });
  const [validation, setValidation] = useState('');
  const check = useCheckEdgeRuleCache(slug, rule.id);
  const inspect = useInspectEdgeRuleCache(slug, rule.id);
  const save = useCreateCacheSavedCheck(slug, rule.account_id);
  const pending = inspecting ? inspect.isPending || save.isPending : check.isPending;
  const error = inspecting ? inspect.error || save.error : check.error;
  const formID = useId();
  const inputID = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (inspecting && !methods.includes('GET'))) return;
    setValidation('');
    try {
      const target = cacheCheckTarget(url);
      if (inspecting) inspect.mutate(target);
      else check.mutate({ ...target, method });
    } catch (failure) {
      setValidation(errorMessage(failure));
    }
  }

  function clearResult() {
    setValidation('');
    check.reset();
    inspect.reset();
    save.reset();
  }

  const result = check.data;
  return (
    <Modal
      open
      onClose={onClose}
      title={inspecting ? 'Inspect cache without waking' : 'Test this URL'}
      description={
        inspecting
          ? 'Inspect the anonymous GET variant with no request headers. The app stays parked.'
          : 'Gregale sends one anonymous request through the gateway. A cache miss can wake the app.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            form={formID}
            disabled={
              pending || !(inspecting ? methods.includes('GET') : methods.length) || !url.trim()
            }
          >
            {inspecting
              ? inspect.isPending
                ? 'Inspecting…'
                : 'Inspect cache'
              : pending
                ? 'Testing…'
                : 'Run cache test'}
          </Button>
        </>
      }
    >
      <form id={formID} onSubmit={submit} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={inputID} className="label-mono text-muted-foreground">
            Request URL
          </label>
          <input
            id={inputID}
            className={INPUT}
            value={url}
            placeholder="https://api.example.com/api/pricing"
            spellCheck={false}
            disabled={pending}
            aria-invalid={validation ? true : undefined}
            onChange={(event) => {
              clearResult();
              setURL(event.target.value);
            }}
          />
        </div>
        {!inspecting && methods.length > 1 && (
          <fieldset disabled={pending}>
            <SelectField
              label="Method"
              value={method}
              options={methods.map((value) => ({ label: value, value }))}
              onChange={(value) => {
                clearResult();
                setMethod(value);
              }}
            />
          </fieldset>
        )}
        {methods.includes('GET') && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => {
              clearResult();
              setInspecting(!inspecting);
            }}
          >
            {inspecting ? 'Switch to live test' : 'Inspect cache without waking'}
          </Button>
        )}
        {(validation || error) && (
          <p role="alert" className="text-sm text-status-critical">
            {validation || errorMessage(error)}
          </p>
        )}
        {inspecting && inspect.data && (
          <div className="space-y-2">
            <CacheInspection result={inspect.data} />
            {save.isSuccess ? (
              <p role="status" className="text-sm text-muted-foreground">
                Saved to cache checks.
              </p>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  if (inspect.variables)
                    save.mutate({ rule_id: rule.id, inspection: inspect.variables });
                }}
              >
                {save.isPending ? 'Saving…' : 'Save this check'}
              </Button>
            )}
          </div>
        )}
        {!inspecting && result && (
          <div role="status" className="space-y-2 rounded-md border border-border p-3 text-sm">
            <p className="font-medium">
              {labels[result.outcome]} · HTTP {result.status}
            </p>
            {result.age_seconds !== undefined && <p>Response age {result.age_seconds} seconds</p>}
            <p className="text-muted-foreground">
              {result.reason ? reasons[result.reason] : descriptions[result.outcome]}
            </p>
          </div>
        )}
      </form>
    </Modal>
  );
}
