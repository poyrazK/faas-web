import type {
  ExecutionPathHistoryStats,
  ExecutionPathHistoryWindow,
  RequestExecutionPaths,
} from '@/lib/api/execution-analytics';

export type CountRange = { min: number; max: number };

type Cohort = ExecutionPathHistoryWindow['paths'][number];
type PathImpact = {
  path: Cohort['path'];
  trafficMix: CountRange;
  breachRate: CountRange;
};

type ImpactBreakdown = {
  paths: PathImpact[];
  trafficMix: CountRange;
  breachRate: CountRange;
};

export type LatencyImpact = {
  observed: CountRange;
  expected: CountRange;
  change: CountRange;
  breakdown?: ImpactBreakdown;
};

const ZERO = { min: 0, max: 0 };
const overBudget = (stats: ExecutionPathHistoryStats): CountRange => ({
  min: stats.over_budget_min,
  max: stats.over_budget_max,
});

function scale(counts: CountRange, numerator: number, denominator: number): CountRange {
  const a = (counts.min * numerator) / denominator;
  const b = (counts.max * numerator) / denominator;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

function difference(a: CountRange, b: CountRange): CountRange {
  return { min: a.min - b.max, max: a.max - b.min };
}

function sum(counts: CountRange[]): CountRange {
  return counts.reduce(
    (total, count) => ({ min: total.min + count.min, max: total.max + count.max }),
    ZERO
  );
}

function hasCoverage(window: ExecutionPathHistoryWindow) {
  return (
    window.telemetry_complete === true &&
    window.path_coverage_complete &&
    window.total.requests > 0 &&
    window.path_requests === window.total.requests &&
    window.paths.reduce((total, path) => total + path.requests, 0) === window.total.requests
  );
}

export function calculateBudgetImpact(
  previous: ExecutionPathHistoryStats,
  current: ExecutionPathHistoryStats
) {
  const observed = overBudget(current);
  const expected = scale(overBudget(previous), current.requests, previous.requests);
  return { observed, expected, change: difference(observed, expected) };
}

function pathContributions(
  baseline: CountRange,
  latest: CountRange,
  baselinePathRequests: number,
  latestPathRequests: number,
  baselineTotal: number,
  latestTotal: number
) {
  // Hold the baseline breach rate fixed while moving between traffic shares.
  const trafficMix = scale(
    baseline,
    latestPathRequests * baselineTotal - baselinePathRequests * latestTotal,
    baselinePathRequests * baselineTotal
  );
  const breachRate = difference(latest, scale(baseline, latestPathRequests, baselinePathRequests));
  return { trafficMix, breachRate };
}

export function calculateLatencyImpact(
  previous: ExecutionPathHistoryWindow,
  current: ExecutionPathHistoryWindow
): LatencyImpact | null {
  if (!hasCoverage(previous) || !hasCoverage(current)) return null;

  const previousRequests = previous.total.requests;
  const currentRequests = current.total.requests;
  const impact = calculateBudgetImpact(previous.total, current.total);
  const priorPaths = new Map(previous.paths.map((row) => [row.path, row]));
  const latestPaths = new Map(current.paths.map((row) => [row.path, row]));
  for (const row of current.paths) {
    if (row.requests > 0 && !priorPaths.get(row.path)?.requests) return impact;
  }

  const paths = previous.paths
    .filter((row) => row.requests > 0)
    .map((before) => {
      const after = latestPaths.get(before.path);
      const latestRequests = after?.requests ?? 0;
      return {
        path: before.path,
        ...pathContributions(
          overBudget(before),
          after ? overBudget(after) : ZERO,
          before.requests,
          latestRequests,
          previousRequests,
          currentRequests
        ),
      };
    });
  return {
    ...impact,
    breakdown: {
      paths,
      trafficMix: sum(paths.map((path) => path.trafficMix)),
      breachRate: sum(paths.map((path) => path.breachRate)),
    },
  };
}

type RegressionSample = {
  requests: number;
  breaches: CountRange;
  data: RequestExecutionPaths;
};

export type RegressionPathImpact = {
  path: Cohort['path'];
  baselineShare: number;
  currentShare: number;
  excess: CountRange;
  contributions?: Omit<PathImpact, 'path'>;
};

export type RegressionAttribution = {
  change: CountRange;
  paths: RegressionPathImpact[];
};

type RegressionCohort = { requests: number; breaches: CountRange };
type SavedRegressionSample = {
  requests: number;
  breaches: CountRange;
  cohorts: Pick<RequestExecutionPaths['cohorts'][number], 'path' | 'requests' | 'over_budget'>[];
};

function regressionCohorts({ requests, breaches, cohorts: samples }: SavedRegressionSample) {
  if (
    !Number.isSafeInteger(requests) ||
    requests <= 0 ||
    !Number.isSafeInteger(breaches.min) ||
    !Number.isSafeInteger(breaches.max) ||
    breaches.min < 0 ||
    breaches.min > breaches.max ||
    breaches.max > requests
  ) {
    return undefined;
  }
  const cohorts = new Map<Cohort['path'], RegressionCohort>();
  let counted = 0;
  let over = 0;
  for (const cohort of samples) {
    if (
      cohorts.has(cohort.path) ||
      !Number.isSafeInteger(cohort.requests) ||
      !Number.isSafeInteger(cohort.over_budget) ||
      cohort.requests < 0 ||
      cohort.over_budget < 0 ||
      cohort.over_budget > cohort.requests
    ) {
      return undefined;
    }
    counted += cohort.requests;
    over += cohort.over_budget;
    // A bucket can straddle the budget. At least the remaining definite
    // breaches belong here even if every other cohort reaches its upper bound.
    cohorts.set(cohort.path, {
      requests: cohort.requests,
      breaches: {
        min: Math.max(0, breaches.min - (breaches.max - cohort.over_budget)),
        max: cohort.over_budget,
      },
    });
  }
  return counted === requests && over === breaches.max ? cohorts : undefined;
}

export function calculateRegressionAttribution(
  previous: RegressionSample,
  current: RegressionSample,
  budget: number
): RegressionAttribution | null {
  const valid = ({ data }: RegressionSample) =>
    data.telemetry_complete === true &&
    !data.window_clamped &&
    !data.truncated &&
    data.budget_ms === budget;
  if (!valid(previous) || !valid(current)) return null;
  return calculateSavedRegressionAttribution(
    { ...previous, cohorts: previous.data.cohorts },
    { ...current, cohorts: current.data.cohorts }
  );
}

export function calculateSavedRegressionAttribution(
  previous: SavedRegressionSample,
  current: SavedRegressionSample
): RegressionAttribution | null {
  const before = regressionCohorts(previous);
  const after = regressionCohorts(current);
  if (!before || !after) return null;

  const paths: RegressionPathImpact[] = [];
  for (const path of ['warm', 'snapshot_restore', 'fresh_boot', 'unknown'] as const) {
    const baseline = before.get(path);
    const latest = after.get(path);
    const baselineRequests = baseline?.requests ?? 0;
    const currentRequests = latest?.requests ?? 0;
    if (!baselineRequests && !currentRequests) continue;

    const baselineBreaches = baseline?.breaches ?? ZERO;
    const currentBreaches = latest?.breaches ?? ZERO;
    paths.push({
      path,
      baselineShare: baselineRequests / previous.requests,
      currentShare: currentRequests / current.requests,
      excess: difference(
        currentBreaches,
        scale(baselineBreaches, current.requests, previous.requests)
      ),
      ...(path !== 'unknown' && baselineRequests > 0
        ? {
            contributions: pathContributions(
              baselineBreaches,
              currentBreaches,
              baselineRequests,
              currentRequests,
              previous.requests,
              current.requests
            ),
          }
        : {}),
    });
  }
  return {
    change: difference(
      current.breaches,
      scale(previous.breaches, current.requests, previous.requests)
    ),
    paths,
  };
}

const estimatedCount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const signedCount = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

export function formatCountRange({ min, max }: CountRange, signed = false) {
  const format = signed ? signedCount : estimatedCount;
  if (min === max) return format.format(min);
  // Keep displayed bounds conservative when the volume adjustment yields fractions.
  return `${format.format(Math.floor(min * 10) / 10)} to ${format.format(Math.ceil(max * 10) / 10)}`;
}
