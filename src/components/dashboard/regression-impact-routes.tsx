import type { RegressionImpactResponse } from '@/lib/api/execution-analytics';
import { analyticsGroupWords, utcLabel } from './analytics-data';
import { calculateBudgetImpact, formatCountRange } from './latency-impact';
import { useMetricInspector } from './metric-inspector';

const number = new Intl.NumberFormat();
const STATUS = {
  regression: 'Increase',
  uncertain: 'Uncertain increase',
  insufficient_baseline: 'Baseline unavailable',
  incomplete_telemetry: 'Incomplete telemetry',
} as const;

export function RegressionImpactRoutes({
  data,
  budget,
}: {
  data: RegressionImpactResponse;
  budget: number;
}) {
  const inspect = useMetricInspector();
  return (
    <>
      <p className="text-xs text-muted-foreground">
        Previous {utcLabel(data.previous_from, true)} – {utcLabel(data.current_from, true)} UTC
        {' · '}Latest {utcLabel(data.current_from, true)} – {utcLabel(data.until, true)} UTC
      </p>
      <p className="text-xs text-muted-foreground">
        {number.format(data.compared_routes)} routes compared
        {data.insufficient_baselines > 0 &&
          ` · ${number.format(data.insufficient_baselines)} without a baseline`}
        {data.incomplete_telemetry > 0 &&
          ` · ${number.format(data.incomplete_telemetry)} with incomplete request data`}
      </p>
      {data.routes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {data.compared_routes > 0
            ? 'No estimated increases in over-budget requests for the compared routes.'
            : 'No routes have comparable hourly rollups in these windows.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-label="Regression impact ranking"
            className="w-full text-left text-xs tabular-nums"
          >
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Route
                </th>
                <th scope="col" className="pr-4 text-right font-medium">
                  Observed breaches
                </th>
                <th scope="col" className="pr-4 text-right font-medium">
                  Expected breaches
                </th>
                <th scope="col" className="text-right font-medium">
                  Estimated increase
                </th>
              </tr>
            </thead>
            <tbody>
              {data.routes.map((row) => {
                const { app, route, method, status } = row;
                const label = analyticsGroupWords('route', route, method).label;
                const impact =
                  status === 'regression' || status === 'uncertain'
                    ? calculateBudgetImpact(row.previous, row.current)
                    : null;
                return (
                  <tr key={JSON.stringify([app, method, route])} className="border-t border-border">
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
                            since: data.current_from,
                            until: data.until,
                            comparisonUntil: data.until,
                            budgetMs: budget,
                          })
                        }
                      >
                        {label}
                      </button>
                      <span className="mt-0.5 block text-muted-foreground">{app}</span>
                    </th>
                    <td className="pr-4 text-right">
                      {impact ? formatCountRange(impact.observed) : '—'}
                    </td>
                    <td className="pr-4 text-right">
                      {impact ? formatCountRange(impact.expected) : '—'}
                    </td>
                    <td className="text-right">
                      {impact && (
                        <span className="font-medium">{formatCountRange(impact.change, true)}</span>
                      )}
                      {status !== 'regression' && (
                        <span className="block text-muted-foreground">{STATUS[status]}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data.routes.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Increases rank by their lower bound. Expected breaches use the previous breach rate at the
          latest traffic volume.
          {data.more_routes && ' Showing the first 25 routes.'}
        </p>
      )}
    </>
  );
}
