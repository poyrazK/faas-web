import { useState } from 'react';
import { Select } from '@/components/ui/field';
import { useCanaryImpact, type CanaryImpactResponse } from '@/lib/api/route-health';
import {
  analyticsGroupWords,
  DEFAULT_LATENCY_BUDGET_MS,
  LATENCY_BUDGETS_MS,
  metricValue,
  utcLabel,
} from './analytics-data';
import { formatCountRange } from './latency-impact';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { RouteTimingComparison } from './route-timing-comparison';

type Scope = { slug: string; deploymentId: string };
type ImpactRoute = CanaryImpactResponse['routes'][number];

const number = new Intl.NumberFormat();
const statuses: Record<Exclude<CanaryImpactResponse['status'], 'available'>, string> = {
  inactive: 'Impact is available during an active canary step with shared production traffic.',
  production_only: 'Canary impact is available for production rollouts.',
  stable_unavailable: 'A single serving stable deployment is needed for the comparison.',
  settling: 'Waiting for a full minute of this step to settle.',
  incomplete_telemetry: 'The settled window has incomplete or unverified request telemetry.',
  sample_limited: 'The comparison exceeded the 50,000 retained-row read limit.',
};

export function CanaryImpact(scope: Scope) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="border-t border-border pt-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Canary impact</summary>
      {open && <CanaryImpactBody key={scope.deploymentId} {...scope} />}
    </details>
  );
}

function CanaryImpactBody({ slug, deploymentId }: Scope) {
  const [budget, setBudget] = useState(DEFAULT_LATENCY_BUDGET_MS);
  const [selected, setSelected] = useState<Pick<ImpactRoute, 'route' | 'method'>>();
  const query = useCanaryImpact(slug, deploymentId, budget);
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  const data = query.data;
  const timing = data?.routes.find(
    (row) => row.route === selected?.route && row.method === selected.method
  );

  return (
    <div className="space-y-3 pt-3">
      <label className="flex w-fit items-center gap-2 text-xs text-muted-foreground">
        Canary latency budget
        <Select value={budget} onChange={(event) => setBudget(Number(event.target.value))}>
          {LATENCY_BUDGETS_MS.map((ms) => (
            <option key={ms} value={ms}>
              {metricValue('p95', ms)}
            </option>
          ))}
        </Select>
      </label>
      <PlanGated error={query.error} feature="Canary impact">
        {phase !== 'ready' || !data ? (
          <InlinePhase
            phase={phase}
            error={query.error}
            loadingMessage="Matching settled canary and stable minutes…"
            onRetry={() => void query.refetch()}
          />
        ) : data.status !== 'available' ? (
          <p role="status" className="text-xs text-muted-foreground">
            {statuses[data.status]}
          </p>
        ) : (
          <>
            {data.from && data.until && (
              <p className="text-xs text-muted-foreground">
                Settled step window · {utcLabel(data.from, true)} – {utcLabel(data.until, true)} UTC
              </p>
            )}
            {data.routes.length ? (
              <div className="overflow-x-auto">
                <table
                  aria-label="Canary budget impact by route"
                  className="w-full text-left text-xs tabular-nums"
                >
                  <thead className="text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-1.5 pr-3 font-medium">
                        Route
                      </th>
                      <th scope="col" className="pr-3 text-right font-medium">
                        Canary breaches
                      </th>
                      <th scope="col" className="pr-3 text-right font-medium">
                        Stable breaches
                      </th>
                      <th scope="col" className="pr-3 text-right font-medium">
                        Expected on canary
                      </th>
                      <th scope="col" className="text-right font-medium">
                        Estimated impact
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.routes.map((row) => {
                      const label = analyticsGroupWords('route', row.route, row.method).label;
                      return (
                        <tr
                          key={JSON.stringify([row.method, row.route])}
                          className="border-t border-border"
                        >
                          <th scope="row" className="py-2.5 pr-3 font-medium">
                            {row.matched_minutes.length > 0 ? (
                              <button
                                type="button"
                                aria-label={`Inspect matched timing for ${label}`}
                                className="font-mono underline underline-offset-2"
                                aria-pressed={timing === row}
                                onClick={() =>
                                  setSelected(
                                    timing === row
                                      ? undefined
                                      : { route: row.route, method: row.method }
                                  )
                                }
                              >
                                {label}
                              </button>
                            ) : (
                              <span className="font-mono">{label}</span>
                            )}
                            <span className="mt-0.5 block text-muted-foreground">
                              {row.matched_minutes.length} matched min
                              {row.canary.requests < row.observed_canary_requests &&
                                ` · ${number.format(row.canary.requests)} of ${number.format(row.observed_canary_requests)} canary requests matched`}
                            </span>
                          </th>
                          <td className="pr-3 text-right">
                            <BreachSample stats={row.canary} />
                          </td>
                          <td className="pr-3 text-right">
                            <BreachSample stats={row.stable} />
                          </td>
                          <td className="pr-3 text-right">
                            {row.expected ? formatCountRange(row.expected) : '—'}
                          </td>
                          <td className="text-right">
                            {row.impact ? (
                              <>
                                {formatCountRange(row.impact, true)}
                                {row.status === 'uncertain' && (
                                  <span className="block text-muted-foreground">Uncertain</span>
                                )}
                              </>
                            ) : (
                              'Insufficient samples'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No canary requests were observed in the settled step window.
              </p>
            )}
            {data.routes.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Expected breaches apply each matched minute’s stable breach rate to its canary
                traffic. Estimates need {data.minimum_requests} matched requests on each side.
                {data.more_routes && ' Showing the first 25 routes.'}
              </p>
            )}
            {timing?.matched_minutes.length &&
            data.from &&
            data.until &&
            data.stable_deployment_id ? (
              <RouteTimingComparison
                slug={slug}
                route={timing.route}
                method={timing.method}
                budget={data.budget_ms}
                matchedMinutes={timing.matched_minutes}
                affected={{
                  label: 'Canary',
                  from: data.from,
                  until: data.until,
                  deployment: data.canary_deployment_id,
                }}
                reference={{
                  label: 'Stable',
                  from: data.from,
                  until: data.until,
                  deployment: data.stable_deployment_id,
                }}
              />
            ) : null}
          </>
        )}
      </PlanGated>
    </div>
  );
}

function BreachSample({ stats }: { stats: ImpactRoute['canary'] }) {
  if (stats.requests === 0) return '—';
  return (
    <>
      {formatCountRange({ min: stats.over_budget_min, max: stats.over_budget_max })}
      <span className="block text-muted-foreground">of {number.format(stats.requests)}</span>
    </>
  );
}
