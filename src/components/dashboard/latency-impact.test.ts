import { describe, expect, it } from 'vitest';
import type {
  ExecutionPathHistoryWindow,
  RequestExecutionPaths,
} from '@/lib/api/execution-analytics';
import { calculateLatencyImpact, calculateRegressionAttribution } from './latency-impact';

type Cohort = ExecutionPathHistoryWindow['paths'][number];

const cohort = (path: Cohort['path'], requests: number, min: number, max = min): Cohort => ({
  path,
  requests,
  over_budget_min: min,
  over_budget_max: max,
});

function window(paths: Cohort[]): ExecutionPathHistoryWindow {
  const total = paths.reduce(
    (sum, path) => ({
      requests: sum.requests + path.requests,
      over_budget_min: sum.over_budget_min + path.over_budget_min,
      over_budget_max: sum.over_budget_max + path.over_budget_max,
    }),
    { requests: 0, over_budget_min: 0, over_budget_max: 0 }
  );
  return {
    from: '2026-11-25T12:00:00Z',
    until: '2026-11-26T12:00:00Z',
    paths,
    total,
    path_requests: total.requests,
    path_coverage_complete: true,
    telemetry_complete: true,
  };
}

describe('calculateLatencyImpact', () => {
  const baseline = window([cohort('warm', 9000, 0), cohort('snapshot_restore', 1000, 200)]);

  it('separates an equivalent increase in restore mix and restore breach rate', () => {
    const mix = window([cohort('warm', 8500, 0), cohort('snapshot_restore', 1500, 300)]);
    const rate = window([cohort('warm', 9000, 0), cohort('snapshot_restore', 1000, 300)]);

    expect(calculateLatencyImpact(baseline, mix)).toMatchObject({
      change: { min: 100, max: 100 },
      breakdown: { trafficMix: { min: 100, max: 100 }, breachRate: { min: 0, max: 0 } },
    });
    expect(calculateLatencyImpact(baseline, rate)).toMatchObject({
      change: { min: 100, max: 100 },
      breakdown: { trafficMix: { min: 0, max: 0 }, breachRate: { min: 100, max: 100 } },
    });
  });

  it('scales the baseline to the latest traffic and reconciles the two contributions', () => {
    const latest = window([cohort('warm', 18_000, 0), cohort('snapshot_restore', 4000, 1000)]);
    const impact = calculateLatencyImpact(baseline, latest);
    expect(impact).toMatchObject({
      observed: { min: 1000, max: 1000 },
      expected: { min: 440, max: 440 },
      change: { min: 560, max: 560 },
      breakdown: { trafficMix: { min: 360, max: 360 }, breachRate: { min: 200, max: 200 } },
    });

    const higherVolume = window([cohort('warm', 9900, 0), cohort('snapshot_restore', 1100, 220)]);
    expect(calculateLatencyImpact(baseline, higherVolume)?.change).toEqual({ min: 0, max: 0 });
  });

  it('keeps valid histogram bounds when the baseline cohort loses share', () => {
    const before = window([cohort('warm', 900, 0), cohort('snapshot_restore', 100, 20, 30)]);
    const after = window([cohort('warm', 950, 0), cohort('snapshot_restore', 50, 40, 50)]);
    expect(calculateLatencyImpact(before, after)).toMatchObject({
      expected: { min: 20, max: 30 },
      change: { min: 10, max: 30 },
      breakdown: { trafficMix: { min: -15, max: -10 }, breachRate: { min: 25, max: 40 } },
    });
  });

  it('preserves the route total when a newly active path has no baseline', () => {
    const latest = window([
      cohort('warm', 8900, 0),
      cohort('snapshot_restore', 1000, 200),
      cohort('fresh_boot', 100, 40),
    ]);
    const impact = calculateLatencyImpact(baseline, latest);
    expect(impact?.change).toEqual({ min: 40, max: 40 });
    expect(impact?.breakdown).toBeUndefined();
  });

  it('accounts for a path that stopped receiving traffic', () => {
    const latest = window([cohort('warm', 10_000, 0)]);
    expect(calculateLatencyImpact(baseline, latest)).toMatchObject({
      change: { min: -200, max: -200 },
      breakdown: { trafficMix: { min: -200, max: -200 }, breachRate: { min: 0, max: 0 } },
    });
  });

  it('requires verified telemetry and complete path counts in both windows', () => {
    expect(
      calculateLatencyImpact({ ...baseline, telemetry_complete: undefined }, baseline)
    ).toBeNull();
    expect(
      calculateLatencyImpact(baseline, { ...baseline, path_coverage_complete: false })
    ).toBeNull();
    expect(
      calculateLatencyImpact(baseline, { ...baseline, paths: baseline.paths.slice(1) })
    ).toBeNull();
    expect(calculateLatencyImpact(baseline, window([]))).toBeNull();
  });
});

describe('calculateRegressionAttribution', () => {
  const response = (cohorts: RequestExecutionPaths['cohorts']): RequestExecutionPaths => ({
    from: '2026-11-29T08:00:00Z',
    until: '2026-11-29T08:15:00Z',
    window_clamped: false,
    truncated: false,
    budget_ms: 555,
    telemetry_complete: true,
    cohorts,
  });
  const path = (
    path: RequestExecutionPaths['cohorts'][number]['path'],
    requests: number,
    over: number
  ) => ({
    path,
    requests,
    over_budget: over,
    p95_ms: 600,
    observed_wakes: 0,
  });
  const before = {
    data: response([path('warm', 100, 10)]),
    requests: 100,
    breaches: { min: 8, max: 10 },
  };
  const after = {
    data: response([path('warm', 100, 15), path('fresh_boot', 20, 10), path('unknown', 20, 5)]),
    requests: 140,
    breaches: { min: 24, max: 30 },
  };

  it('bounds known effects and leaves unknown and newly active paths unattributed', () => {
    const report = calculateRegressionAttribution(before, after, 555);
    expect(report?.change.min).toBe(10);
    expect(report?.change.max).toBeCloseTo(18.8);
    expect(report?.paths[0]?.contributions?.trafficMix.min).toBe(-4);
    expect(report?.paths[0]?.contributions?.trafficMix.max).toBeCloseTo(-3.2);
    expect(report?.paths[0]?.contributions?.breachRate).toEqual({ min: -1, max: 7 });
    expect(report?.paths.slice(1)).toMatchObject([
      { path: 'fresh_boot', excess: { min: 4, max: 10 } },
      { path: 'unknown', excess: { min: 0, max: 5 } },
    ]);
    expect(report?.paths[1]?.contributions).toBeUndefined();
    expect(report?.paths[2]?.contributions).toBeUndefined();
  });

  it('requires reconciled request and breach counts and complete telemetry for the budget', () => {
    expect(calculateRegressionAttribution(before, { ...after, requests: 141 }, 555)).toBeNull();
    expect(
      calculateRegressionAttribution(before, { ...after, breaches: { min: 20, max: 29 } }, 555)
    ).toBeNull();
    expect(
      calculateRegressionAttribution(
        before,
        { ...after, data: { ...after.data, truncated: true } },
        555
      )
    ).toBeNull();
    expect(
      calculateRegressionAttribution(
        { ...before, data: { ...before.data, telemetry_complete: false } },
        after,
        555
      )
    ).toBeNull();
    expect(calculateRegressionAttribution(before, after, 500)).toBeNull();
  });
});
