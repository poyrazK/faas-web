import { Link } from '@tanstack/react-router';
import { Select } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { useAppExecutionPaths } from '@/lib/api/execution-analytics';
import type { ObservationRange } from '@/lib/api/release-analytics';
import { LATENCY_BUDGETS_MS, metricValue, utcLabel } from './analytics-data';
import { debuggerSearch } from './metric-story';
import type { MetricDetailRequest } from './metric-detail-search';

const LABELS = {
  warm: 'Warm',
  snapshot_restore: 'Snapshot restore',
  fresh_boot: 'Fresh boot',
  unknown: 'Unknown',
} as const;
const BREACH_CONTEXT = {
  warm: 'ran on warm instances',
  snapshot_restore: 'ran after a snapshot restore',
  fresh_boot: 'ran after a fresh boot',
  unknown: 'had an unknown execution path',
} as const;
const MIN_REQUESTS_FOR_BREAKDOWN = 20;

export function ExecutionPaths({
  slug,
  range,
  route,
  method,
  budget,
  p95Comparison,
  onBudgetChange,
  onCompareRelease,
}: {
  slug: string;
  range: ObservationRange;
  route?: string;
  method?: MetricDetailRequest['method'];
  budget: number;
  p95Comparison?: { previous: number; selected: number };
  onBudgetChange: (budget: number) => void;
  onCompareRelease?: () => void;
}) {
  const { data, isPending, isError } = useAppExecutionPaths(slug, range, budget, route, method);
  const cohorts = Object.keys(LABELS).flatMap(
    (path) => data?.cohorts.filter((row) => row.path === path) ?? []
  );
  const requests = cohorts.reduce((total, row) => total + row.requests, 0);
  const breaches = cohorts.reduce((total, row) => total + row.over_budget, 0);
  const leading = cohorts.reduce<(typeof cohorts)[number] | undefined>(
    (best, row) => (!best || row.over_budget > best.over_budget ? row : best),
    undefined
  );
  const partial =
    data && (data.telemetry_complete !== true || data.truncated || data.window_clamped);
  const majority =
    !partial &&
    requests >= MIN_REQUESTS_FOR_BREAKDOWN &&
    leading &&
    leading.over_budget > breaches / 2
      ? leading
      : undefined;

  return (
    <section
      aria-label="Latency by execution path"
      className="space-y-3 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-medium">Latency by execution path</h3>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Latency budget
          <Select value={budget} onChange={(event) => onBudgetChange(Number(event.target.value))}>
            {[...new Set([...LATENCY_BUDGETS_MS, budget])]
              .sort((a, b) => a - b)
              .map((ms) => (
                <option key={ms} value={ms}>
                  {metricValue('p95', ms)}
                </option>
              ))}
          </Select>
        </label>
      </div>
      {p95Comparison && (
        <p className="text-sm">
          Selected p95 was {metricValue('p95', p95Comparison.selected)}. The previous bucket was{' '}
          {metricValue('p95', p95Comparison.previous)}.
        </p>
      )}
      {isPending && <p className="text-xs text-muted-foreground">Loading execution paths…</p>}
      {isError && <p className="text-xs text-status-warning">Execution paths are unavailable.</p>}
      {data && (
        <>
          <p className="text-xs text-muted-foreground">
            Retained requests · {utcLabel(data.from, true)} – {utcLabel(data.until, true)} UTC
            {data.window_clamped
              ? ' · Window shortened to available coverage (up to six hours)'
              : ''}
          </p>
          {data.truncated && (
            <p className="text-xs text-status-warning">
              High traffic limited this breakdown to the newest 50,000 retained aggregates.
            </p>
          )}
          {data.telemetry_complete !== true && (
            <p role="status" className="text-xs text-status-warning">
              {data.telemetry_complete === false
                ? 'Some request data is missing or still arriving.'
                : 'Request data coverage for this window is unknown.'}
            </p>
          )}
          {requests > 0 && requests < MIN_REQUESTS_FOR_BREAKDOWN && (
            <p role="status" className="text-xs text-muted-foreground">
              Only {metricValue('requests', requests)} retained requests. Treat this breakdown as a
              small sample.
            </p>
          )}
          {breaches > 0 && (
            <p className="text-sm" aria-live="polite">
              About {metricValue('requests', breaches)} of {metricValue('requests', requests)}{' '}
              retained requests exceeded {metricValue('p95', data.budget_ms)}.
              {majority &&
                ` About ${metricValue('requests', majority.over_budget)} of those ${BREACH_CONTEXT[majority.path]}.`}
            </p>
          )}
          {requests > 0 && breaches === 0 && (
            <p className="text-sm">
              No retained requests exceeded {metricValue('p95', data.budget_ms)}.
            </p>
          )}
          {cohorts.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No retained requests for this selection.
            </p>
          ) : (
            <details open className="overflow-x-auto">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                Execution path breakdown
              </summary>
              <table className="w-full whitespace-nowrap text-left text-xs tabular-nums">
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Path
                    </th>
                    <th scope="col" className="pr-4 text-right font-medium">
                      Requests
                    </th>
                    <th scope="col" className="pr-4 text-right font-medium">
                      p95 latency
                    </th>
                    <th scope="col" className="pr-4 text-right font-medium">
                      Approx. over budget
                    </th>
                    <th scope="col" className="pr-4 text-right font-medium">
                      p95 wake wait
                    </th>
                    <th scope="col" className="text-right font-medium">
                      Observed wakes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cohorts.map((row) => (
                    <tr key={row.path} className="border-t border-border">
                      <th scope="row" className="py-2.5 pr-4 font-medium">
                        {LABELS[row.path]}
                      </th>
                      <td className="pr-4 text-right">{metricValue('requests', row.requests)}</td>
                      <td className="pr-4 text-right">{metricValue('p95', row.p95_ms)}</td>
                      <td className="pr-4 text-right">
                        {metricValue('requests', row.over_budget)}
                      </td>
                      <td className="pr-4 text-right">
                        {row.p95_wake_wait_ms === undefined
                          ? '—'
                          : metricValue('p95', row.p95_wake_wait_ms)}
                      </td>
                      <td className="text-right">
                        {row.example_wake_id ? (
                          <Link
                            to="/dashboard/apps/$appSlug"
                            params={{ appSlug: slug }}
                            search={{
                              ...debuggerSearch('p95', '1h', route, {
                                from: data.from,
                                until: data.until,
                                method,
                              }),
                              wake: row.example_wake_id,
                            }}
                            className="underline underline-offset-2"
                            aria-label={`Inspect a ${LABELS[row.path].toLowerCase()} wake`}
                          >
                            {metricValue('requests', row.observed_wakes)}
                          </Link>
                        ) : (
                          metricValue('requests', row.observed_wakes || null)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-muted-foreground">
                Requests can share one wake. Unknown includes older requests and requests without a
                reliably recorded wake.
              </p>
            </details>
          )}
        </>
      )}
      {((data && breaches > 0) || onCompareRelease) && (
        <div className="flex flex-wrap gap-2">
          {data && breaches > 0 && (
            <Button asChild size="xs" variant="outline">
              <Link
                to="/dashboard/apps/$appSlug"
                params={{ appSlug: slug }}
                search={debuggerSearch('p95', '1h', route, {
                  from: data.from,
                  until: data.until,
                  method,
                  budgetMs: data.budget_ms,
                })}
              >
                Inspect requests over budget
              </Link>
            </Button>
          )}
          {onCompareRelease && (
            <Button size="xs" variant="outline" onClick={onCompareRelease}>
              Inspect nearby rollout
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
