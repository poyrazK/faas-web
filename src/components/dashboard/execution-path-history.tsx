import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import {
  useAppExecutionPathHistory,
  type ExecutionPathHistoryStats,
  type ExecutionPathHistoryWindow,
} from '@/lib/api/execution-analytics';
import { metricValue, utcLabel } from './analytics-data';
import { TimeChart, type ChartSeries } from './kit/chart';
import {
  calculateLatencyImpact,
  formatCountRange,
  type CountRange,
  type LatencyImpact,
} from './latency-impact';
import type { MetricDetailRequest } from './metric-detail-search';
import { debuggerSearch } from './metric-story';
import { SegmentedControl } from './tabs';

const PATHS = {
  warm: { label: 'Warm', color: 'green' },
  snapshot_restore: { label: 'Snapshot restore', color: 'blue' },
  fresh_boot: { label: 'Fresh boot', color: 'orange' },
  unknown: { label: 'Unknown path', color: 'grey' },
} satisfies ChartSeries;
const LATENCY_SERIES = {
  total: { label: 'All requests', color: 'purple' },
  ...PATHS,
} satisfies ChartSeries;
const VIEWS = [
  { key: 'share', label: 'Request share' },
  { key: 'p95', label: 'p95 latency' },
] as const;
const MIN_RESTORE_REQUESTS = 20;

type Scope = {
  slug: string;
  route: string;
  method: NonNullable<MetricDetailRequest['method']>;
  budget: number;
  comparisonUntil?: string;
};

type Path = keyof typeof PATHS;
function share(requests: number, total: number) {
  return total > 0 ? (requests / total) * 100 : null;
}

const percent = (value: number) => metricValue('cold_rate', value);
const p95 = (value: number | null | undefined) => metricValue('p95', value);
const count = (value: number) => value.toLocaleString();

function breachCount(stats: ExecutionPathHistoryStats | undefined) {
  if (!stats) return '—';
  const { over_budget_min: min, over_budget_max: max } = stats;
  return min === max ? count(min) : `${count(min)}–${count(max)}`;
}

export function ExecutionPathHistory(scope: Scope) {
  const [open, setOpen] = useState(Boolean(scope.comparisonUntil));
  return (
    <details
      open={open}
      className="border-t border-border pt-4"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Execution-path trends</summary>
      {open && <HistoryBody key={`${scope.slug}:${scope.method}:${scope.route}`} {...scope} />}
    </details>
  );
}

function HistoryBody({ slug, route, method, budget, comparisonUntil }: Scope) {
  const { data, isPending, isError, refetch } = useAppExecutionPathHistory(
    slug,
    route,
    method,
    budget,
    comparisonUntil
  );
  const [view, setView] = useState<'share' | 'p95'>('share');
  const [picked, setPicked] = useState<string>();
  if (isPending)
    return (
      <p role="status" className="pt-3 text-xs">
        Loading hourly execution paths…
      </p>
    );
  if (isError || !data) {
    return (
      <div className="flex items-center gap-3 pt-3 text-xs">
        <p role="status">Execution-path history is unavailable.</p>
        <Button size="xs" variant="outline" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (!data.first_observed_hour) {
    return (
      <p className="pt-3 text-xs text-muted-foreground">
        No execution paths have been recorded for this route in the retained hours yet.
      </p>
    );
  }

  const first = data.first_observed_hour;
  const chart = data.hours.map((hour) => ({
    hour: utcLabel(hour.from, true),
    total: hour.total.p95_ms,
    ...Object.fromEntries(
      hour.paths.map((row) => [
        row.path,
        !hour.path_coverage_complete
          ? null
          : view === 'share'
            ? share(row.requests, hour.total.requests)
            : row.p95_ms,
      ])
    ),
  }));
  const peak = data.hours.reduce(
    (best, hour, i) =>
      (hour.total.p95_ms ?? -1) > (data.hours[best]?.total.p95_ms ?? -1) ? i : best,
    -1
  );
  const lastPicked = data.hours.findIndex((hour) => hour.from === picked);
  const pickedIndex = lastPicked >= 0 ? lastPicked : peak;
  const selected = data.hours[pickedIndex];
  const current = data.current;
  const previous = data.previous;
  const impact = calculateLatencyImpact(previous, current);
  const rows: Array<{ path: Path | 'total'; label: string }> = [
    { path: 'total', label: 'All requests' },
    ...(Object.keys(PATHS) as Path[]).map((path) => ({ path, label: PATHS[path].label })),
  ];

  return (
    <div className="space-y-4 pt-3">
      <p className="text-xs text-muted-foreground">
        Hourly rollups · {utcLabel(data.from, true)} – {utcLabel(data.until, true)} UTC. First
        execution paths recorded in the {utcLabel(first, true)} UTC hour.
      </p>
      <SegmentedControl
        label="Execution-path chart"
        options={VIEWS}
        value={view}
        onChange={setView}
      />
      <TimeChart
        x="hour"
        kind="line"
        series={view === 'share' ? PATHS : LATENCY_SERIES}
        data={chart}
        format={view === 'share' ? percent : p95}
        picked={pickedIndex >= 0 ? pickedIndex : undefined}
        onPick={(index) => setPicked(data.hours[index].from)}
      />
      {selected && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <p className="text-muted-foreground">
            {utcLabel(selected.from, true)} UTC · {count(selected.total.requests)} requests
            {selected.total.p95_ms !== undefined && ` · p95 ${p95(selected.total.p95_ms)}`}
          </p>
          {selected.total.requests > 0 && (
            <Button asChild size="xs" variant="outline">
              <Link
                to="/dashboard/apps/$appSlug"
                params={{ appSlug: slug }}
                search={debuggerSearch('p95', '1h', route, {
                  from: selected.from,
                  until: selected.until,
                  method,
                  budgetMs: selected.total.over_budget_min > 0 ? data.budget_ms : undefined,
                })}
              >
                {selected.total.over_budget_min > 0
                  ? 'Inspect over-budget requests'
                  : 'Inspect retained requests'}
              </Link>
            </Button>
          )}
        </div>
      )}
      <div className="space-y-2">
        <h4 className="text-sm font-medium">24-hour comparison</h4>
        <p className="text-xs text-muted-foreground">
          {utcLabel(previous.from, true)} – {utcLabel(current.from, true)} UTC →{' '}
          {utcLabel(current.from, true)} – {utcLabel(current.until, true)} UTC.
        </p>
        {impact ? (
          <>
            <BudgetImpact impact={impact} budget={data.budget_ms} />
            <RestoreComparison previous={previous} current={current} />
          </>
        ) : (
          <p role="status" className="text-xs text-status-warning">
            The comparison needs requests and verified telemetry in both windows. Path coverage was{' '}
            {count(previous.path_requests)} of {count(previous.total.requests)} requests in the
            previous window and {count(current.path_requests)} of {count(current.total.requests)} in
            the latest.
            {(!previous.path_coverage_complete || !current.path_coverage_complete) &&
              ' Some hours have incomplete execution-path coverage.'}
          </p>
        )}
        <div className="overflow-x-auto">
          <table
            aria-label="Execution path comparison"
            className="w-full min-w-[30rem] text-xs tabular-nums"
          >
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="py-1.5 text-left font-medium">
                  Path
                </th>
                <th scope="col" className="text-right font-medium">
                  Request share
                </th>
                <th scope="col" className="text-right font-medium">
                  p95 latency
                </th>
                <th scope="col" className="text-right font-medium">
                  Over budget ({p95(data.budget_ms)})
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ path, label }) => {
                const before =
                  path === 'total'
                    ? previous.total
                    : previous.paths.find((row) => row.path === path);
                const after =
                  path === 'total' ? current.total : current.paths.find((row) => row.path === path);
                const shareLabel = (
                  stats: ExecutionPathHistoryStats | undefined,
                  window: ExecutionPathHistoryWindow
                ) =>
                  metricValue(
                    'cold_rate',
                    stats && window.path_coverage_complete
                      ? share(stats.requests, window.total.requests)
                      : null
                  );
                return (
                  <tr key={path} className="border-t border-border">
                    <th scope="row" className="py-1.5 text-left font-medium">
                      {label}
                    </th>
                    <td className="text-right">
                      {shareLabel(before, previous)} → {shareLabel(after, current)}
                    </td>
                    <td className="text-right">
                      {p95(before?.p95_ms)} → {p95(after?.p95_ms)}
                    </td>
                    <td className="text-right">
                      {breachCount(before)} → {breachCount(after)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Hours without complete path samples have gaps. Latency is estimated from histograms.
          Budget counts appear as ranges when a bucket spans the budget.
        </p>
      </div>
    </div>
  );
}

function RestoreComparison({
  previous,
  current,
}: {
  previous: ExecutionPathHistoryWindow;
  current: ExecutionPathHistoryWindow;
}) {
  const before = previous.paths.find((row) => row.path === 'snapshot_restore');
  const after = current.paths.find((row) => row.path === 'snapshot_restore');
  if (!before || !after || before.requests + after.requests === 0) return null;
  const beforeShare = share(before.requests, previous.total.requests);
  const afterShare = share(after.requests, current.total.requests);
  if (beforeShare === null || afterShare === null) return null;
  const shareText =
    percent(beforeShare) === percent(afterShare)
      ? `Snapshot restore share held at ${percent(afterShare)}.`
      : `Snapshot restore share ${afterShare > beforeShare ? 'rose' : 'fell'} from ${percent(beforeShare)} to ${percent(afterShare)}.`;
  const latencyText =
    Math.min(before.requests, after.requests) < MIN_RESTORE_REQUESTS ||
    before.p95_ms === undefined ||
    after.p95_ms === undefined
      ? 'The restore cohort needs at least 20 requests in each window for a p95 comparison.'
      : before.p95_ms === after.p95_ms
        ? `Restore p95 held at ${p95(after.p95_ms)}.`
        : `Restore p95 ${after.p95_ms > before.p95_ms ? 'rose' : 'fell'} from ${p95(before.p95_ms)} to ${p95(after.p95_ms)}.`;
  return (
    <p className="text-sm">
      {shareText} {latencyText}
    </p>
  );
}

function budgetImpactHeadline(change: CountRange) {
  if (change.min === 0 && change.max === 0) return 'No estimated change in over-budget requests';
  const request = change.min === change.max && Math.abs(change.min) === 1 ? 'request' : 'requests';
  if (change.min >= 0) return `${formatCountRange(change)} extra ${request} over budget`;
  if (change.max <= 0) {
    return `${formatCountRange({ min: -change.max, max: -change.min })} fewer ${request} over budget`;
  }
  return 'The estimated change spans zero';
}

function BudgetImpact({ impact, budget }: { impact: LatencyImpact; budget: number }) {
  const { change, observed, expected, breakdown } = impact;
  const drivers = breakdown?.paths.flatMap((row) => [
    { label: `${PATHS[row.path].label} share`, value: row.trafficMix },
    { label: `${PATHS[row.path].label} breach rate`, value: row.breachRate },
  ]);
  const leadingDriver =
    change.min > 0
      ? drivers?.find(
          (driver) =>
            driver.value.min > 0 &&
            drivers.every((other) => other === driver || driver.value.min > other.value.max)
        )
      : undefined;

  return (
    <section aria-label="Latency budget impact" className="space-y-2 border-b border-border pb-3">
      <p className="text-xs text-muted-foreground">Estimated budget impact</p>
      <p className="text-sm font-medium tabular-nums">{budgetImpactHeadline(change)}</p>
      <p className="text-xs text-muted-foreground">
        {formatCountRange(observed)} exceeded {p95(budget)} in the latest window. Expected{' '}
        {formatCountRange(expected)} at the previous breach rate and latest traffic volume.
        {change.min < 0 && change.max > 0 && ` Estimated change ${formatCountRange(change, true)}.`}
      </p>
      {leadingDriver && (
        <p className="text-xs">
          Largest estimated contribution came from {leadingDriver.label.toLowerCase()} with{' '}
          {formatCountRange(leadingDriver.value)} extra requests over budget.
        </p>
      )}
      {breakdown ? (
        <>
          <div className="overflow-x-auto">
            <table
              aria-label="Budget impact by execution path"
              className="w-full text-xs tabular-nums"
            >
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1.5 text-left font-medium">
                    Path
                  </th>
                  <th scope="col" className="pl-3 text-right font-medium">
                    Traffic mix
                  </th>
                  <th scope="col" className="pl-3 text-right font-medium">
                    Breach-rate change
                  </th>
                </tr>
              </thead>
              <tbody>
                {breakdown.paths.map((row) => (
                  <tr key={row.path} className="border-t border-border">
                    <th scope="row" className="py-1.5 text-left font-medium">
                      {PATHS[row.path].label}
                    </th>
                    <td className="pl-3 text-right">{formatCountRange(row.trafficMix, true)}</td>
                    <td className="pl-3 text-right">{formatCountRange(row.breachRate, true)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border font-medium">
                <tr>
                  <th scope="row" className="py-1.5 text-left">
                    All paths
                  </th>
                  <td className="pl-3 text-right">
                    {formatCountRange(breakdown.trafficMix, true)}
                  </td>
                  <td className="pl-3 text-right">
                    {formatCountRange(breakdown.breachRate, true)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Traffic mix holds each path’s previous breach rate fixed. Breach-rate change uses each
            path’s latest request count.
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          A path active in the latest window needs a previous breach rate to estimate its
          contribution.
        </p>
      )}
    </section>
  );
}
