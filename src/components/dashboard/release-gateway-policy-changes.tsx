import { Timestamp } from '@/components/ui/timestamp';
import type { components } from '@/lib/api/schema';

type GatewayPolicy = components['schemas']['ReleaseDiffRoutePolicy'];
type GatewayRule = components['schemas']['ReleaseDiffRouteRule'];

const gatewayFieldLabels: Record<string, string> = {
  kind: 'Rule type',
  priority: 'Priority',
  enabled: 'Enabled state',
  path_match: 'Path',
  methods: 'Methods',
  host_match: 'Host matching',
  header_conditions: 'Header conditions',
  validation_mode: 'Validation mode',
  action: 'Rule settings',
};

function gatewayRuleRoute(rule: GatewayRule) {
  return [...(rule.match_methods ?? []), rule.match_path || 'All paths'].join(' ');
}

export function ReleaseGatewayPolicyChanges({
  policy,
  showSnapshots = true,
}: {
  policy: GatewayPolicy;
  showSnapshots?: boolean;
}) {
  const CountLabel = showSnapshots ? 'h4' : 'p';
  return (
    <div className="space-y-2 text-xs">
      {showSnapshots && (
        <dl className="grid gap-x-2 gap-y-1 sm:grid-cols-[auto_1fr]">
          {(['baseline', 'target'] as const).map((side) => {
            const capturedAt = policy[side].captured_at;
            return (
              <div className="contents" key={side}>
                <dt className="capitalize text-muted-foreground">{side}</dt>
                <dd>
                  {capturedAt ? (
                    <Timestamp value={capturedAt} mode="absolute" />
                  ) : (
                    'Snapshot unavailable'
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {policy.status === 'unavailable' && (
        <p>{showSnapshots ? 'Historical policy unavailable.' : 'Policy details unavailable.'}</p>
      )}
      {policy.status === 'complete' && policy.change_count === 0 && <p>No policy changes.</p>}
      {policy.unknown_count > 0 && (
        <p>
          Comparison incomplete for {policy.unknown_count}{' '}
          {policy.unknown_count === 1 ? 'rule' : 'rules'}.
        </p>
      )}
      {policy.change_count > 0 && (
        <>
          <CountLabel className="font-medium">
            {policy.change_count} {policy.change_count === 1 ? 'rule changed' : 'rules changed'}
          </CountLabel>
          <ul className="space-y-1 border-l border-border pl-3">
            {policy.changes.map(({ rule_id, change, before, after, changed_fields }) => {
              const rule = after ?? before;
              if (!rule) return null;
              const route = gatewayRuleRoute(rule);
              const priorRoute = before ? gatewayRuleRoute(before) : route;
              const previousRate = before?.requests_per_second;
              const rate = after?.requests_per_second;
              return (
                <li key={rule_id} className="flex flex-wrap gap-x-2 [overflow-wrap:anywhere]">
                  <span className="capitalize">
                    {change} {rule.kind.replaceAll('_', ' ')}
                  </span>
                  <span className="font-mono">
                    {priorRoute === route ? route : `${priorRoute} → ${route}`}
                  </span>
                  {changed_fields && (
                    <span className="text-muted-foreground">
                      {changed_fields
                        .map((field) => gatewayFieldLabels[field] ?? field.replaceAll('_', ' '))
                        .join(', ')}
                    </span>
                  )}
                  {before && after && before.enabled !== after.enabled && (
                    <span>{after.enabled ? 'Enabled' : 'Disabled'}</span>
                  )}
                  {before && after && before.priority !== after.priority && (
                    <span>
                      Priority {before.priority} → {after.priority}
                    </span>
                  )}
                  {previousRate !== undefined && rate !== undefined && rate !== previousRate && (
                    <span>
                      Rate limit {previousRate} → {rate} requests/sec
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {policy.truncated && (
            <p className="text-muted-foreground">
              Showing the first {policy.changes.length} changes.
            </p>
          )}
        </>
      )}
    </div>
  );
}
