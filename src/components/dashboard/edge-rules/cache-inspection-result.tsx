import { cachedVersionComparison, type CacheInspectResult } from '@/lib/api/cache-check';

const inspectionLabels: Record<CacheInspectResult['state'], string> = {
  fresh: 'Fresh',
  stale: 'Stale',
  missing: 'Missing',
  unavailable: 'Unavailable',
};

const inspectionReasons: Record<NonNullable<CacheInspectResult['reason']>, string> = {
  request_policy: 'The current route or response policy prevents cache inspection for this URL.',
  rule_mismatch: 'The gateway did not match the selected rule for this URL.',
  routing_unavailable: 'Gregale could not verify a single production deployment for this URL.',
  prepared_cache_unavailable: 'The gateway could not verify the prepared cache entry.',
  shared_cache_unavailable: 'Gregale could not read the shared cache. Try again.',
  cache_changed: 'The cache changed during inspection. Try again.',
  gateway_unavailable: 'A gateway could not complete the inspection.',
};

const versionLabels = {
  match: 'Version matches',
  mismatch: 'Version mismatch',
  unknown: 'Version unknown',
};

export function CacheInspection({
  result,
  expectedContentVersion,
}: {
  result: CacheInspectResult;
  expectedContentVersion?: string;
}) {
  const version = cachedVersionComparison(result, expectedContentVersion);
  const remaining = result.fresh_for_seconds;
  const tier = result.tier === 'shared' ? 'Shared cache' : 'Gateway cache';
  return (
    <div role="status" className="space-y-2 rounded-md border border-border p-3 text-sm">
      <p className="font-medium">
        {inspectionLabels[result.state]}
        {result.tier && ` · ${tier}`}
      </p>
      {version && (
        <p className="break-all">
          <span className="font-medium">{versionLabels[version]}</span>
          {result.content_version ? (
            <>
              {' '}
              · <code>{result.content_version}</code>
            </>
          ) : null}
        </p>
      )}
      {result.age_seconds !== undefined && <p>Response age {result.age_seconds} seconds</p>}
      {result.state === 'fresh' && remaining !== undefined && (
        <p>
          {remaining === 0 ? 'Less than 1 second' : `${remaining} seconds`} of freshness remaining
        </p>
      )}
      {result.state === 'stale' && <p>The freshness window has ended.</p>}
      {result.state === 'missing' && (
        <p>
          {result.tier === 'shared'
            ? 'Checked this gateway and the shared cache.'
            : 'Checked this gateway.'}
        </p>
      )}
      {result.reason && <p className="text-muted-foreground">{inspectionReasons[result.reason]}</p>}
    </div>
  );
}
