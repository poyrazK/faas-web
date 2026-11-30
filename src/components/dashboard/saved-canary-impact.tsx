import type { components } from '@/lib/api/schema';
import { metricValue, utcLabel } from './analytics-data';
import { formatCountRange } from './latency-impact';

type Evidence = components['schemas']['RouteHealthCanaryImpactEvidence'];

const unavailable: Record<Exclude<Evidence['status'], 'available'>, string> = {
  settling: 'The decision was saved before a full comparison minute settled.',
  stable_unavailable: 'There was no single stable release to compare against.',
  incomplete_telemetry: 'Telemetry was incomplete for this decision window.',
  sample_limited: 'The matched comparison exceeded its telemetry read limit.',
  capture_unavailable: 'The impact comparison could not be captured at decision time.',
};
const routeStatus: Record<Evidence['routes'][number]['status'], string> = {
  increase: 'Increase',
  no_increase: 'No estimated increase',
  uncertain: 'Uncertain',
  insufficient_samples: 'Insufficient traffic',
};
const count = new Intl.NumberFormat();

export function SavedCanaryImpact({
  impact,
  filter,
}: {
  impact?: Evidence;
  filter?: { method: string; route: string };
}) {
  const routes = impact?.routes.filter(
    (row) =>
      !filter ||
      (row.method === filter.method &&
        (row.path === filter.route || row.method + ' ' + row.path === filter.route))
  );
  return (
    <section aria-label="Saved canary impact" className="space-y-2">
      <h4 className="text-sm font-medium">Saved canary impact</h4>
      {!impact ? (
        <p className="text-xs text-muted-foreground">
          No impact comparison was saved with this decision.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Canary{' '}
            <span title={impact.canary_deployment_id}>
              {impact.canary_deployment_id.slice(0, 8)}
            </span>
            {impact.stable_deployment_id && (
              <>
                {' '}
                · Stable{' '}
                <span title={impact.stable_deployment_id}>
                  {impact.stable_deployment_id.slice(0, 8)}
                </span>
              </>
            )}
            {impact.from && impact.until && (
              <>
                {' '}
                · {utcLabel(impact.from, true)} – {utcLabel(impact.until, true)} UTC
              </>
            )}
          </p>
          {impact.status !== 'available' ? (
            <p className="text-xs text-muted-foreground">{unavailable[impact.status]}</p>
          ) : !routes?.length ? (
            <p className="text-xs text-muted-foreground">
              No saved impact comparison matches this route.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table
                aria-label="Canary impact by route at decision time"
                className="min-w-[32rem] w-full text-left text-xs tabular-nums"
              >
                <thead>
                  <tr className="text-muted-foreground">
                    <th scope="col" className="py-2 pr-3">
                      Route
                    </th>
                    <th scope="col" className="pr-3">
                      Matched traffic
                    </th>
                    <th scope="col" className="pr-3 text-right">
                      Expected breaches
                    </th>
                    <th scope="col" className="text-right">
                      Estimated excess breaches
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {routes.map((row) => (
                    <tr key={row.method + ' ' + row.path} className="border-t border-border">
                      <th scope="row" className="py-2 pr-3 font-medium">
                        {row.method} {row.path}
                        <span className="block font-normal text-muted-foreground">
                          {metricValue('p95', row.budget_ms)} budget
                        </span>
                      </th>
                      <td className="pr-3">
                        {count.format(row.matched_canary_requests)} /{' '}
                        {count.format(row.observed_canary_requests)} canary
                        <span className="block text-muted-foreground">
                          {count.format(row.matched_stable_requests)} stable ·{' '}
                          {row.matched_minute_offsets.length} matched min
                        </span>
                      </td>
                      <td className="pr-3 text-right">
                        {row.expected ? formatCountRange(row.expected) : '—'}
                      </td>
                      <td className="text-right">
                        {row.impact && (
                          <span className="block">{formatCountRange(row.impact, true)}</span>
                        )}
                        <span className="text-muted-foreground">{routeStatus[row.status]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {routes?.some((row) => row.status === 'insufficient_samples') && (
            <p className="text-xs text-muted-foreground">
              Estimates require {count.format(impact.minimum_requests)} matched requests on each
              release.
            </p>
          )}
        </>
      )}
    </section>
  );
}
