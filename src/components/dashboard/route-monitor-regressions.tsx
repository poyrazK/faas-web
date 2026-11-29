import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SavedRegressionLink } from './saved-route-regression';
import {
  useRouteMonitorRegressionShadow,
  type RouteMonitorRegressionShadow,
  type RouteMonitorRegressionIncident,
} from '@/lib/api/route-monitor-incidents';
import { metricValue, utcLabel } from './analytics-data';
import { formatCountRange } from './latency-impact';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { RouteTimingComparison } from './route-timing-comparison';

const count = new Intl.NumberFormat();

function settledMinutes(from: string) {
  const start = Date.parse(from);
  return Array.from({ length: 15 }, (_, i) => new Date(start + i * 60_000).toISOString());
}

export function RouteMonitorRegressions({
  slug,
  deployment,
}: {
  slug: string;
  deployment?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="space-y-3 border-t border-border pt-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">
        {deployment ? 'Post-promotion regressions' : '15-minute route regressions'}
      </summary>
      {open && (
        <RouteMonitorRegressionBody
          key={JSON.stringify([slug, deployment])}
          slug={slug}
          deployment={deployment}
        />
      )}
    </details>
  );
}

function RouteMonitorRegressionBody({ slug, deployment }: { slug: string; deployment?: string }) {
  const query = useRouteMonitorRegressionShadow(slug);
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  return (
    <PlanGated error={query.error} feature="Production route monitoring">
      {phase !== 'ready' ? (
        <InlinePhase
          phase={phase}
          error={query.error}
          loadingMessage="Loading regression evidence…"
          onRetry={() => void query.refetch()}
        />
      ) : query.data && (!deployment || query.data.deployment_id === deployment) ? (
        <RegressionResults
          slug={slug}
          shadow={query.data}
          postPromotionOnly={Boolean(deployment)}
        />
      ) : (
        <p className="text-xs text-muted-foreground">
          No shadow evaluation has been recorded for this release.
        </p>
      )}
    </PlanGated>
  );
}

function RegressionResults({
  slug,
  shadow,
  postPromotionOnly,
}: {
  slug: string;
  shadow: RouteMonitorRegressionShadow;
  postPromotionOnly: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const incidents = postPromotionOnly
    ? shadow.incidents.filter((incident) => incident.baseline_deployment_id)
    : shadow.incidents;
  const selected = incidents.find((incident) => incident.id === selectedId);
  const unavailable =
    shadow.status === 'incomplete_telemetry'
      ? 'Telemetry was incomplete in the latest comparison.'
      : shadow.status === 'sample_limited'
        ? 'The latest comparison exceeded the retained-row read limit.'
        : shadow.scored_routes === 0
          ? 'The latest window had no routes with comparable samples.'
          : undefined;

  return (
    <div className="space-y-3 pt-2">
      <p className="text-xs text-muted-foreground">
        Shadow evaluation · Settled window ending {utcLabel(shadow.window_until, true)} UTC ·
        Serving release <span title={shadow.deployment_id}>{shadow.deployment_id.slice(0, 8)}</span>
        {unavailable && ` · ${unavailable}`}
      </p>
      {incidents.length ? (
        <div className="overflow-x-auto">
          <table
            className="w-full text-left text-xs tabular-nums"
            aria-label="Route regression impact"
          >
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Route
                </th>
                <th scope="col" className="pr-4 text-right font-medium">
                  Observed
                </th>
                <th scope="col" className="pr-4 text-right font-medium">
                  Expected
                </th>
                <th scope="col" className="text-right font-medium">
                  Estimated excess
                </th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((incident) => (
                <tr key={incident.id} className="border-t border-border">
                  <th scope="row" className="py-2 pr-4 font-medium">
                    <Button
                      size="xs"
                      variant="outline"
                      aria-pressed={selectedId === incident.id}
                      aria-label={`Inspect timing for ${incident.method} ${incident.path}`}
                      onClick={() =>
                        setSelectedId(selectedId === incident.id ? undefined : incident.id)
                      }
                    >
                      {incident.method} {incident.path}
                    </Button>
                    <SavedRegressionLink slug={slug} incident={incident.id} />
                    <span className="mt-1 block font-normal text-muted-foreground">
                      {incident.status === 'open' ? 'Open' : 'Recovered'} ·{' '}
                      {incident.baseline_deployment_id && 'Observed after release · '}
                      {metricValue('p95', incident.budget_ms)} budget · Ends{' '}
                      {utcLabel(incident.current.until, true)} UTC
                    </span>
                  </th>
                  <td className="pr-4 text-right">
                    {formatCountRange({
                      min: incident.current.breach_min,
                      max: incident.current.breach_max,
                    })}
                    <span className="block text-muted-foreground">
                      of {count.format(incident.current.requests)}
                    </span>
                  </td>
                  <td className="pr-4 text-right">
                    {formatCountRange({ min: incident.expected_min, max: incident.expected_max })}
                  </td>
                  <td className="text-right">
                    {formatCountRange({ min: incident.excess_min, max: incident.excess_max }, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !unavailable ? (
        <p className="text-xs text-muted-foreground">
          {postPromotionOnly
            ? 'No post-promotion regressions crossed the impact threshold.'
            : 'No regressions crossed the impact threshold.'}
        </p>
      ) : null}
      {selected && (
        <RegressionTiming slug={slug} deployment={shadow.deployment_id} incident={selected} />
      )}
    </div>
  );
}

export function RegressionTiming({
  slug,
  deployment,
  incident,
}: {
  slug: string;
  deployment: string;
  incident: RouteMonitorRegressionIncident;
}) {
  return (
    <RouteTimingComparison
      slug={slug}
      route={`${incident.method} ${incident.path}`}
      method={incident.method}
      budget={incident.budget_ms}
      affected={{
        label: incident.status === 'open' ? 'Affected requests' : 'Recovery requests',
        from: incident.current.from,
        until: incident.current.until,
        deployment: deployment,
        expectedRequests: incident.current.requests,
        expectedBreaches: { min: incident.current.breach_min, max: incident.current.breach_max },
      }}
      reference={{
        label: incident.baseline_deployment_id
          ? `Baseline release ${incident.baseline_deployment_id.slice(0, 8)}`
          : 'Baseline requests',
        from: incident.baseline.from,
        until: incident.baseline.until,
        deployment: incident.baseline_deployment_id ?? deployment,
        expectedRequests: incident.baseline.requests,
        expectedBreaches: { min: incident.baseline.breach_min, max: incident.baseline.breach_max },
      }}
      matchedMinutes={settledMinutes(incident.current.from)}
      referenceMatchedMinutes={settledMinutes(incident.baseline.from)}
    />
  );
}
