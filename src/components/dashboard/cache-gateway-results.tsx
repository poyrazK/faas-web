import { cachedVersionComparison } from '@/lib/api/cache-check';
import type { components } from '@/lib/api/schema';
import { absoluteTime } from '@/lib/time';
import { CacheInspection } from './edge-rules/cache-inspection-result';

export function CacheGatewayResults({
  gateways,
  expectedContentVersion,
}: {
  gateways: components['schemas']['CacheSavedCheckGatewayResult'][];
  expectedContentVersion?: string;
}) {
  const states = { fresh: 0, stale: 0, missing: 0, unavailable: 0 };
  const versions = { match: 0, mismatch: 0, unknown: 0 };
  let responded = 0;
  for (const gateway of gateways) {
    states[gateway.result.state] += 1;
    if (gateway.responded) responded += 1;
    const comparison = cachedVersionComparison(gateway.result, expectedContentVersion);
    if (comparison) versions[comparison] += 1;
  }
  const summary = Object.entries(states)
    .filter(([, count]) => count > 0)
    .map(([state, count]) => `${count} ${state}`)
    .join(' · ');
  const allMatch = versions.match > 0 && versions.match === gateways.length;
  const versionSummary = [
    versions.match && `${versions.match} match`,
    versions.mismatch && `${versions.mismatch} version mismatch`,
    versions.unknown && `${versions.unknown} version unknown`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <div role="status">
        <p className="font-medium">{summary}</p>
        {allMatch ? (
          <p>
            {gateways.length} of {gateways.length} gateways match
          </p>
        ) : versionSummary ? (
          <p>{versionSummary}</p>
        ) : null}
        <p className="text-muted-foreground">
          {responded} of {gateways.length} gateways responded
        </p>
      </div>
      <details>
        <summary className="cursor-pointer font-medium">Gateway results</summary>
        <ol className="mt-2 max-h-96 space-y-2 overflow-y-auto">
          {gateways.map((gateway, index) => (
            <li key={index} className="space-y-1">
              <p className="font-medium">Gateway {index + 1}</p>
              <time className="text-muted-foreground" dateTime={gateway.checked_at}>
                {absoluteTime(Date.parse(gateway.checked_at))}
              </time>
              <CacheInspection
                result={gateway.result}
                expectedContentVersion={expectedContentVersion}
              />
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
