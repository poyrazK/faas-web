import { Timestamp } from '@/components/ui/timestamp';
import type { components } from '@/lib/api/schema';

type Rollout = components['schemas']['ProjectReleaseGatewayRollout'];

export function ProjectGatewayRolloutEvidence({ rollout }: { rollout?: Rollout }) {
  if (!rollout) return null;

  return (
    <div className="text-xs text-muted-foreground" aria-live="polite">
      {rollout.status === 'observed' ? (
        <p>
          Gateways · {rollout.caught_up} caught up · {rollout.behind} behind · {rollout.unknown}{' '}
          unknown
          {rollout.observed_at ? (
            <>
              {' · Observed at '}
              <Timestamp value={rollout.observed_at} mode="absolute" />
            </>
          ) : null}
        </p>
      ) : (
        <p>Gateway rollout details are unavailable.</p>
      )}
    </div>
  );
}
