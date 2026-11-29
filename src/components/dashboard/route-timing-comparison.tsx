import { Link } from '@tanstack/react-router';
import {
  useAppExecutionPaths,
  type RequestExecutionCohort,
  type RequestExecutionPaths,
} from '@/lib/api/execution-analytics';
import { DEFAULT_LATENCY_BUDGET_MS, metricValue, utcLabel } from './analytics-data';
import { debuggerSearch } from './metric-story';
import type { DetailMethod } from './metric-detail-search';
import { calculateRegressionAttribution, type CountRange } from './latency-impact';
import { EXECUTION_PATH_LABELS, RegressionAttributionPanel } from './regression-attribution';

export type RouteTimingScope = {
  label: string;
  from: string;
  until: string;
  deployment: string;
  expectedRequests?: number;
  expectedBreaches?: CountRange;
};

const stages = {
  wake_wait: 'Wake wait',
  guest_execution: 'Guest execution',
} as const;
type Stage = keyof typeof stages;

function exactScope(
  data: RequestExecutionPaths | undefined,
  scope: RouteTimingScope,
  matchedMinutes?: string[]
) {
  return data &&
    !data.window_clamped &&
    data.deployment_id === scope.deployment &&
    Date.parse(data.from) === Date.parse(scope.from) &&
    Date.parse(data.until) === Date.parse(scope.until) &&
    (scope.expectedRequests === undefined ||
      data.cohorts.reduce((total, cohort) => total + cohort.requests, 0) ===
        scope.expectedRequests) &&
    (!matchedMinutes ||
      (data.matched_minutes?.length === matchedMinutes.length &&
        data.matched_minutes.every(
          (minute, index) => Date.parse(minute) === Date.parse(matchedMinutes[index])
        )))
    ? data
    : undefined;
}

export function RouteTimingComparison({
  slug,
  method,
  route,
  affected,
  reference,
  matchedMinutes,
  referenceMatchedMinutes = matchedMinutes,
  budget = DEFAULT_LATENCY_BUDGET_MS,
}: {
  slug: string;
  method: DetailMethod;
  route: string;
  affected: RouteTimingScope;
  reference?: RouteTimingScope;
  matchedMinutes?: string[];
  referenceMatchedMinutes?: string[];
  budget?: number;
}) {
  const minuteScope = matchedMinutes ? ([matchedMinutes] as const) : [];
  const current = useAppExecutionPaths(
    slug,
    affected,
    budget,
    route,
    method,
    affected.deployment,
    ...minuteScope
  );
  const baseline = useAppExecutionPaths(
    slug,
    reference,
    budget,
    route,
    method,
    reference?.deployment,
    ...(referenceMatchedMinutes ? ([referenceMatchedMinutes] as const) : [])
  );
  const affectedData = exactScope(current.data, affected, matchedMinutes);
  const referenceData = reference && exactScope(baseline.data, reference, referenceMatchedMinutes);
  const attributionEnabled =
    affected.expectedBreaches !== undefined && reference?.expectedBreaches !== undefined;
  const impact =
    affectedData &&
    referenceData &&
    affected.expectedRequests !== undefined &&
    reference?.expectedRequests !== undefined &&
    affected.expectedBreaches &&
    reference.expectedBreaches
      ? calculateRegressionAttribution(
          {
            data: referenceData,
            requests: reference.expectedRequests,
            breaches: reference.expectedBreaches,
          },
          {
            data: affectedData,
            requests: affected.expectedRequests,
            breaches: affected.expectedBreaches,
          },
          budget
        )
      : null;
  const sides = [
    {
      scope: affected,
      data: affectedData,
      pending: current.isPending,
    },
    ...(reference
      ? [
          {
            scope: reference,
            data: referenceData,
            pending: baseline.isPending,
          },
        ]
      : []),
  ];
  const rows = Object.entries(EXECUTION_PATH_LABELS).flatMap(([path, label]) => {
    const cohorts = sides.map(({ data }) => data?.cohorts.find((row) => row.path === path));
    if (!cohorts.some((row) => row && row.requests > 0)) return [];
    return (Object.keys(stages) as Stage[])
      .filter(
        (stage) =>
          stage === 'guest_execution' || path === 'snapshot_restore' || path === 'fresh_boot'
      )
      .map((stage) => ({ path, label, stage, cohorts }));
  });

  return (
    <>
      {attributionEnabled && (
        <>
          <RegressionAttributionPanel
            impact={impact}
            pending={current.isPending || baseline.isPending}
          />
          <Link
            to="/dashboard/apps/$appSlug"
            params={{ appSlug: slug }}
            search={{
              ...debuggerSearch('p95', '1h', route, {
                from: affected.from,
                until: affected.until,
                method,
                budgetMs: budget,
              }),
              debugDeployment: affected.deployment,
            }}
            className="text-xs text-brand underline underline-offset-2"
          >
            Open affected window in Debugger
          </Link>
        </>
      )}
      <section
        aria-label="Measured latency stages"
        className="space-y-3 border-t border-border pt-4"
      >
        <h3 className="text-sm font-semibold">Measured latency stages</h3>
        {matchedMinutes && matchedMinutes === referenceMatchedMinutes && (
          <p className="text-xs text-muted-foreground">
            Timing for {matchedMinutes.length} matched minutes.
          </p>
        )}
        {sides.map(({ scope, data, pending }) => (
          <p key={scope.label} className="text-xs text-muted-foreground">
            {scope.label} · {utcLabel(scope.from, true)} – {utcLabel(scope.until, true)} UTC
            {pending
              ? ' · Loading measurements…'
              : !data
                ? ' · Exact-window measurements unavailable'
                : !data.cohorts.some(({ requests }) => requests > 0)
                  ? ' · No retained requests'
                  : data.truncated
                    ? ' · Limited to the newest 50,000 stored rows'
                    : data.telemetry_complete !== true &&
                      ' · Request data coverage is incomplete or unknown'}
          </p>
        ))}
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Execution path
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Stage
                  </th>
                  {sides.map(({ scope }) => (
                    <th key={scope.label} scope="col" className="py-2 pr-4 font-medium">
                      {scope.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ path, label, stage, cohorts }) => (
                  <tr key={`${path}|${stage}`} className="border-t border-border">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {label}
                    </th>
                    <td className="py-2 pr-4">{stages[stage]}</td>
                    {sides.map(({ scope }, i) => (
                      <td key={scope.label} className="py-2 pr-4">
                        <TimingCell
                          slug={slug}
                          route={route}
                          method={method}
                          scope={scope}
                          stage={stage}
                          cohort={cohorts[i]}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}

function TimingCell({
  slug,
  route,
  method,
  scope,
  stage,
  cohort,
}: {
  slug: string;
  route: string;
  method: DetailMethod;
  scope: RouteTimingScope;
  stage: Stage;
  cohort?: RequestExecutionCohort;
}) {
  const timing = cohort?.[stage];
  return timing && cohort ? (
    <div className="space-y-0.5">
      <p>
        <strong>{metricValue('p95', timing.p95_ms)}</strong> p95
      </p>
      <p className="text-muted-foreground">
        {metricValue('requests', timing.measured_requests)} of{' '}
        {metricValue('requests', cohort.requests)} measured
      </p>
      <Link
        to="/dashboard/apps/$appSlug"
        params={{ appSlug: slug }}
        search={{
          ...debuggerSearch('p95', '1h', route, { from: scope.from, until: scope.until, method }),
          request: timing.example_request_id,
          debugDeployment: scope.deployment,
        }}
        aria-label={`View ${scope.label.toLowerCase()} ${stages[stage].toLowerCase()} request near p95`}
        className="text-brand underline underline-offset-2"
      >
        View request near p95
      </Link>
    </div>
  ) : (
    <span className="text-muted-foreground">
      {cohort ? `0 of ${metricValue('requests', cohort.requests)} measured` : '—'}
    </span>
  );
}
