import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Select } from '@/components/ui/field';
import { useSlowRoutes } from '@/lib/api/execution-analytics';
import { useProjectScope } from '@/lib/project-scope';
import {
  DEFAULT_LATENCY_BUDGET_MS,
  LATENCY_BUDGETS_MS,
  metricValue,
  utcLabel,
} from './analytics-data';
import { useMetricInspector } from './metric-inspector';
import { debuggerSearch } from './metric-story';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { RegressionImpactRoutes } from './regression-impact-routes';
import { SegmentedControl } from './tabs';

const VIEWS = [
  { key: 'recent', label: 'Recent breaches' },
  { key: 'regression_impact', label: 'Regression impact' },
] as const;

const number = new Intl.NumberFormat('en');

export function SlowRoutes() {
  const inspect = useMetricInspector();
  const { project } = useProjectScope();
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('recent');
  const [since, setSince] = useState<'1h' | '6h'>('6h');
  const [budget, setBudget] = useState(DEFAULT_LATENCY_BUDGET_MS);
  const query = useSlowRoutes(view === 'recent' ? since : view, budget, project);
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  const data = phase === 'ready' ? query.data : undefined;

  return (
    <section aria-label="Slow routes" className="surface space-y-3 rounded-[1.25rem] bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Slow routes</h2>
        <div className="flex flex-wrap items-center gap-2">
          {view === 'recent' && (
            <Select
              aria-label="Slow routes window"
              value={since}
              onChange={(event) => setSince(event.target.value === '1h' ? '1h' : '6h')}
            >
              <option value="1h">Last hour</option>
              <option value="6h">Last 6 hours</option>
            </Select>
          )}
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Latency budget
            <Select value={budget} onChange={(event) => setBudget(Number(event.target.value))}>
              {LATENCY_BUDGETS_MS.map((ms) => (
                <option key={ms} value={ms}>
                  {metricValue('p95', ms)}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </div>
      <SegmentedControl label="Slow routes view" options={VIEWS} value={view} onChange={setView} />
      <PlanGated error={query.error} feature="Slow routes">
        {phase !== 'ready' && (
          <InlinePhase
            phase={phase}
            error={query.error}
            loadingMessage="Loading slow routes…"
            onRetry={() => void query.refetch()}
          />
        )}
        {data &&
          view === 'regression_impact' &&
          (data.regression_impact ? (
            <RegressionImpactRoutes data={data.regression_impact} budget={data.budget_ms} />
          ) : (
            <p role="status" className="text-xs text-muted-foreground">
              Regression impact is unavailable.
            </p>
          ))}
        {data && view === 'recent' && (
          <>
            <p className="text-xs text-muted-foreground">
              {number.format(data.represented_requests)} retained production requests ·{' '}
              {utcLabel(data.from, true)} – {utcLabel(data.until, true)} UTC
            </p>
            {data.sample_truncated && (
              <p role="status" className="text-xs text-status-warning">
                High traffic limited coverage to the newest 5,000 aggregates per app and 50,000
                across this view.
              </p>
            )}
            {data.ingestion_pending && (
              <p className="text-xs text-muted-foreground">
                Recent request data may still be arriving.
              </p>
            )}
            {data.routes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {data.represented_requests
                  ? 'No retained routes exceeded the latency budget in this window.'
                  : 'No retained requests for named routes in this window.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-xs tabular-nums">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 pr-4 font-medium">
                        Route
                      </th>
                      <th scope="col" className="pr-4 text-right font-medium">
                        Approx. over budget
                      </th>
                      <th scope="col" className="pr-4 text-right font-medium">
                        Breach rate
                      </th>
                      <th scope="col" className="pr-4 text-right font-medium">
                        Requests
                      </th>
                      <th scope="col" className="pr-4 text-right font-medium">
                        After a wake
                      </th>
                      <th scope="col" className="pr-4 text-right font-medium">
                        Observed wakes
                      </th>
                      <th scope="col" className="text-right font-medium">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.routes.map((row) => {
                      const { app, route, method } = row;
                      const label = route.startsWith('/') ? `${method} ${route}` : route;
                      return (
                        <tr
                          key={JSON.stringify([app, method, route])}
                          className="border-t border-border"
                        >
                          <th scope="row" className="py-2.5 pr-4 font-medium">
                            <button
                              type="button"
                              aria-label={`Inspect ${label} in ${app}`}
                              className="font-mono underline underline-offset-2"
                              onClick={() =>
                                inspect({
                                  metric: 'p95',
                                  app,
                                  route,
                                  method,
                                  group: 'route',
                                  since: data.from,
                                  until: data.until,
                                  budgetMs: data.budget_ms,
                                })
                              }
                            >
                              {label}
                            </button>
                            <span className="mt-0.5 block text-muted-foreground">{app}</span>
                          </th>
                          <td className="pr-4 text-right">{number.format(row.over_budget)}</td>
                          <td className="pr-4 text-right">{row.breach_rate_pct.toFixed(2)}%</td>
                          <td className="pr-4 text-right">{number.format(row.requests)}</td>
                          <td className="pr-4 text-right">
                            {row.over_budget_unknown === row.over_budget
                              ? '—'
                              : number.format(row.over_budget_after_wake)}
                            {row.over_budget_unknown > 0 && (
                              <span className="mt-0.5 block text-muted-foreground">
                                {number.format(row.over_budget_unknown)} unknown
                              </span>
                            )}
                          </td>
                          <td className="pr-4 text-right">
                            {row.over_budget_unknown === row.over_budget
                              ? '—'
                              : number.format(row.observed_wakes)}
                          </td>
                          <td className="text-right">
                            <Link
                              to="/dashboard/apps/$appSlug"
                              params={{ appSlug: app }}
                              aria-label={`Open Debugger for ${label} in ${app}`}
                              search={debuggerSearch('p95', since, route, {
                                from: data.from,
                                until: data.until,
                                method,
                                budgetMs: data.budget_ms,
                              })}
                              className="underline underline-offset-2"
                            >
                              Debugger
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {!!data.routes.length && (
              <p className="text-xs text-muted-foreground">
                After a wake counts over-budget requests that waited for a restore or boot.{' '}
                {data.more_routes && 'Showing the 25 routes with the most represented breaches.'}
              </p>
            )}
          </>
        )}
      </PlanGated>
    </section>
  );
}
