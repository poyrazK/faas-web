import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { RouteTimingComparison } from './route-timing-comparison';
import { ApiError } from '@/lib/api/errors';
import {
  useReleaseDecisions,
  useRouteLatencyInvestigation,
  type AppReleaseChange,
  type ObservationRange,
  type ReleaseObservation,
} from '@/lib/api/release-analytics';
import type { RouteHealthHistoryEntry } from '@/lib/api/route-health';
import { metricValue, utcLabel } from './analytics-data';
import { debuggerSearch } from './metric-story';
import { canonicalDeploymentID } from './debug-search';
import type { DetailMethod } from './metric-detail-search';
import { InlinePhase } from './primitives';
import { SavedCanaryImpact } from './saved-canary-impact';

const MAX_TIMELINE_MS = 7 * 24 * 3_600_000;
const LABELS: Readonly<Record<string, string>> = {
  'deploy.rollout_started': 'Rollout started',
  'deploy.traffic_changed': 'Traffic changed',
  'deploy.canary_step_advanced': 'Canary advanced',
  'deploy.rollout_completed': 'Rollout completed',
  'deploy.rollout_aborted': 'Rollout aborted',
  'deploy.rolled_back': 'Rollback recorded',
};

const formatRange = ({ from, until }: ObservationRange) =>
  `${utcLabel(from)} – ${utcLabel(until)} UTC`;
const number = new Intl.NumberFormat('en');

export function releaseTimelineRange(range: ObservationRange | undefined) {
  if (!range) return undefined;
  const until = Date.parse(range.until);
  const from = Date.parse(range.from);
  if (!(from < until)) return undefined;
  return from < until - MAX_TIMELINE_MS
    ? { from: new Date(until - MAX_TIMELINE_MS).toISOString(), until: range.until }
    : range;
}

function withinRange(timestamp: string, range: ObservationRange) {
  const at = Date.parse(timestamp);
  return at >= Date.parse(range.from) && at < Date.parse(range.until);
}

export type ReleaseChange = AppReleaseChange & {
  key: string;
  label: string;
  deployment_id: string;
};

export function releaseChanges(events: AppReleaseChange[], range?: ObservationRange) {
  const found = new Map<string, ReleaseChange>();
  if (!range) return [];
  for (const event of events) {
    const label = Object.hasOwn(LABELS, event.kind) ? LABELS[event.kind] : undefined;
    const deployment = canonicalDeploymentID(event.deployment_id);
    if (event.source !== 'deployment' || !label || !deployment || !withinRange(event.at, range))
      continue;
    const key = `${event.at}|${deployment}|${event.kind}`;
    found.set(key, { ...event, deployment_id: deployment, key, label });
  }
  return [...found.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Markers use the chart's bucket-start coordinates. Nearby events share one control. */
export function releaseMarkerGroups(events: ReleaseChange[], first?: string, last?: string) {
  if (!first || !last) return [];
  const start = Date.parse(first);
  const span = Date.parse(last) - start;
  const groups = new Map<number, { position: number; events: ReleaseChange[] }>();
  for (const event of events) {
    const position =
      span > 0 ? Math.min(1, Math.max(0, (Date.parse(event.at) - start) / span)) : 0.5;
    const cell = Math.round(position * 10);
    const group = groups.get(cell);
    if (group) group.events.push(event);
    else groups.set(cell, { position, events: [event] });
  }
  return [...groups.values()].sort((a, b) => a.position - b.position);
}

type RouteFinding = RouteHealthHistoryEntry['report']['routes'][number];
type RouteFilter = { route: string; method: DetailMethod };
const findingLabel = (finding: RouteFinding) => `${finding.method} ${finding.path}`;

function sameRoute(finding: RouteFinding, filter: RouteFilter) {
  return (
    finding.method === filter.method &&
    (finding.path === filter.route || findingLabel(finding) === filter.route)
  );
}

export function ReleaseEvidence({
  slug,
  release,
  range,
  comparisonRange,
  filter,
}: {
  slug: string;
  release: ReleaseChange;
  range: ObservationRange;
  comparisonRange: ObservationRange;
  filter?: RouteFilter;
}) {
  const history = useReleaseDecisions(slug, release.deployment_id);
  const [chosen, setChosen] = useState<string>();
  const entries = (history.data?.pages.flatMap((page) => page.entries) ?? []).filter(
    (entry) =>
      canonicalDeploymentID(entry.report.deployment_id) === release.deployment_id &&
      withinRange(entry.checked_at, range)
  );
  const entry =
    entries.find((record) => record.id === chosen) ??
    entries.find((record) => Date.parse(record.checked_at) <= Date.parse(release.at)) ??
    entries.at(-1);
  const oldestPage = history.data?.pages.at(-1);
  const oldest = oldestPage?.entries.at(-1);
  const canLoadOlder =
    history.hasNextPage && (!oldest || Date.parse(oldest.checked_at) >= Date.parse(range.from));

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {release.summary} · <time dateTime={release.at}>{utcLabel(release.at)} UTC</time>
      </p>
      {history.isPending && (
        <InlinePhase phase="loading" loadingMessage="Reading saved rollout decisions…" />
      )}
      {history.isError && !history.data && (
        <InlinePhase phase="error" error={history.error} onRetry={() => void history.refetch()} />
      )}
      {history.isSuccess && !entry && (
        <p className="text-xs text-muted-foreground">
          {canLoadOlder
            ? 'The loaded decisions are outside this chart range.'
            : 'No saved rollout decision for this deployment in the chart range.'}
        </p>
      )}
      {entry && (
        <>
          {Date.parse(entry.checked_at) > Date.parse(release.at) && (
            <p className="text-xs text-muted-foreground">
              This rollout decision was recorded after the selected event.
            </p>
          )}
          {entries.length > 1 && (
            <Select
              aria-label="Saved rollout decision"
              className="h-8 w-full sm:w-auto"
              value={entry.id}
              onChange={(event) => setChosen(event.target.value)}
            >
              {entries.map((record) => (
                <option key={record.id} value={record.id}>
                  {utcLabel(record.checked_at)} UTC · {record.decision.status.replaceAll('_', ' ')}
                </option>
              ))}
            </Select>
          )}
          <SavedComparison
            key={entry.id}
            slug={slug}
            entry={entry}
            filter={filter}
            comparisonRange={comparisonRange}
          />
        </>
      )}
      {canLoadOlder && (
        <Button
          size="xs"
          variant="outline"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          {history.isFetchingNextPage ? 'Loading decisions…' : 'Load older decisions'}
        </Button>
      )}
      {history.isFetchNextPageError && (
        <p role="alert" className="text-xs text-status-warning">
          Could not load older decisions.
        </p>
      )}
    </div>
  );
}

function SavedComparison({
  slug,
  entry,
  filter,
  comparisonRange,
}: {
  slug: string;
  entry: RouteHealthHistoryEntry;
  filter?: RouteFilter;
  comparisonRange: ObservationRange;
}) {
  const [selectedRoute, setSelectedRoute] = useState<string>();
  const [selectedWindow, setSelectedWindow] = useState<string>();
  const [showSamples, setShowSamples] = useState(false);
  const findings = entry.report.routes;
  const finding = filter
    ? findings.find((item) => sameRoute(item, filter))
    : (findings.find((item) => findingLabel(item) === selectedRoute) ??
      findings.find((item) => item.status === 'regressed') ??
      findings[0]);
  const pooled = finding?.evidence_window === 'pooled' && Boolean(finding.pooled_windows?.length);
  const windows = (pooled ? finding?.pooled_windows : finding?.windows) ?? [];
  const observation = windows.find((window) => window.start === selectedWindow) ?? windows.at(-1);
  const stable = canonicalDeploymentID(entry.report.stable_deployment_id);
  const candidate = canonicalDeploymentID(entry.report.deployment_id);
  const comparable = stable && candidate && stable !== candidate;
  const route =
    finding && (filter ?? { route: findingLabel(finding), method: finding.method as DetailMethod });
  return (
    <section aria-label="Saved rollout comparison" className="space-y-3">
      <p className="text-sm">
        <strong className="capitalize">{entry.decision.status.replaceAll('_', ' ')}</strong>
        {' · '}
        {entry.traffic_percent}% → {entry.requested_traffic_percent}% traffic
        {' · '}
        <time dateTime={entry.checked_at}>{utcLabel(entry.checked_at)} UTC</time>
        <span className="block text-xs text-muted-foreground">{entry.decision.reason}</span>
      </p>
      {!filter && findings.length > 1 && (
        <Select
          aria-label="Route in rollout decision"
          className="h-8 w-full sm:w-auto"
          value={finding && findingLabel(finding)}
          onChange={(event) => {
            setSelectedRoute(event.target.value);
            setSelectedWindow(undefined);
          }}
        >
          {findings.map((item) => (
            <option key={findingLabel(item)} value={findingLabel(item)}>
              {findingLabel(item)} · {item.status}
            </option>
          ))}
        </Select>
      )}
      {finding && (
        <p className="text-xs">
          <span className="font-mono">{findingLabel(finding)}</span> · {finding.reason}
        </p>
      )}
      {entry.canary_impact && <SavedCanaryImpact impact={entry.canary_impact} filter={route} />}
      {finding?.evidence_window === 'synthetic' && (
        <p className="text-xs text-muted-foreground">
          This decision used synthetic probes. The table shows observed application traffic.
        </p>
      )}
      {!finding ? (
        <p className="text-xs text-muted-foreground">
          This decision has no saved evidence for the selected route.
        </p>
      ) : !comparable || !observation || !route ? (
        <p className="text-xs text-muted-foreground">
          A stable and canary comparison is unavailable for this decision.
        </p>
      ) : (
        <>
          {windows.length > 1 && (
            <Select
              aria-label="Rollout observation window"
              className="h-8 w-full sm:w-auto"
              value={observation.start}
              onChange={(event) => setSelectedWindow(event.target.value)}
            >
              {windows.map((window) => (
                <option key={window.start} value={window.start}>
                  {formatRange({ from: window.start, until: window.end })}
                </option>
              ))}
            </Select>
          )}
          <ObservationComparison
            slug={slug}
            entry={entry}
            observation={observation}
            filter={route}
          />
          {route.method !== 'OTHER' && (
            <div className="space-y-2">
              <Button
                size="xs"
                variant="outline"
                aria-expanded={showSamples}
                onClick={() => setShowSamples(!showSamples)}
              >
                {showSamples ? 'Hide rollout request evidence' : 'View rollout request evidence'}
              </Button>
              {showSamples && (
                <>
                  <RouteTimingComparison
                    slug={slug}
                    route={findingLabel(finding)}
                    method={route.method}
                    affected={{
                      label: 'Canary',
                      deployment: candidate,
                      from: observation.start,
                      until: observation.end,
                    }}
                    reference={{
                      label: 'Stable',
                      deployment: stable,
                      from: observation.start,
                      until: observation.end,
                    }}
                  />
                  <RolloutLatencySamples
                    slug={slug}
                    stable={stable}
                    candidate={candidate}
                    method={route.method}
                    path={finding.path}
                    observation={observation}
                  />
                </>
              )}
            </div>
          )}
          <Button asChild size="xs" variant="outline">
            <Link
              to="/dashboard/apps/$appSlug"
              params={{ appSlug: slug }}
              search={{
                tab: 'Debugger',
                debugView: 'compare',
                debugSource: stable,
                debugMirror: candidate,
                debugRoute: findingLabel(finding),
                debugFrom: comparisonRange.from,
                debugUntil: comparisonRange.until,
              }}
            >
              Compare latency in the selected chart range
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}

function RolloutLatencySamples({
  slug,
  stable,
  candidate,
  method,
  path,
  observation,
}: {
  slug: string;
  stable: string;
  candidate: string;
  method: Exclude<DetailMethod, 'OTHER'>;
  path: string;
  observation: ReleaseObservation;
}) {
  const { data, isPending, isError } = useRouteLatencyInvestigation(slug, candidate, method, path);
  if (isPending)
    return <InlinePhase phase="loading" loadingMessage="Reading rollout request evidence…" />;
  const samePair =
    canonicalDeploymentID(data?.report.deployment_id) === candidate &&
    canonicalDeploymentID(data?.report.stable_deployment_id) === stable;
  const window = data?.windows.find(
    (entry) =>
      Date.parse(entry.start) === Date.parse(observation.start) &&
      Date.parse(entry.end) === Date.parse(observation.end)
  );
  if (isError || data?.evidence_status !== 'observed' || !samePair || !window) {
    return (
      <p className="text-xs text-muted-foreground">
        Retained request evidence is unavailable for this saved rollout window.
      </p>
    );
  }
  const dependency = window.diagnostics?.dependencies.find(
    (item) =>
      item.status === 'compared' &&
      (item.p95_delta_ms ?? 0) > 0 &&
      item.stable.p95_ms !== undefined &&
      item.candidate.p95_ms !== undefined
  );
  const examples = [
    { label: 'Canary', sample: window.candidate.examples[0], deployment: candidate },
    { label: 'Stable', sample: window.stable.examples[0], deployment: stable },
  ];
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground">
        Retained rollout samples · {formatRange({ from: window.start, until: window.end })}
      </p>
      {dependency && (
        <p>
          {dependency.kind ?? dependency.type.replaceAll('_', ' ')} span p95 in these samples rose
          from {metricValue('p95', dependency.stable.p95_ms)} to{' '}
          {metricValue('p95', dependency.candidate.p95_ms)}.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {examples.map(
          ({ label, sample, deployment }) =>
            sample && (
              <Link
                key={label}
                to="/dashboard/apps/$appSlug"
                params={{ appSlug: slug }}
                search={{
                  ...debuggerSearch('p95', '1h', `${method} ${path}`, {
                    from: window.start,
                    until: window.end,
                    method,
                  }),
                  request: sample.telemetry_id,
                  debugDeployment: deployment,
                }}
                className="text-brand underline underline-offset-2"
              >
                {label} example · {metricValue('p95', sample.latency_ms)}
              </Link>
            )
        )}
        {examples.every(({ sample }) => !sample) &&
          'No request examples remain for this rollout window.'}
      </div>
    </div>
  );
}

function ObservationComparison({
  slug,
  entry,
  observation,
  filter,
}: {
  slug: string;
  entry: RouteHealthHistoryEntry;
  observation: ReleaseObservation;
  filter: RouteFilter;
}) {
  const range = { from: observation.start, until: observation.end };
  const rows = [
    { label: 'Stable', id: entry.report.stable_deployment_id, data: observation.stable },
    { label: 'Canary', id: entry.report.deployment_id, data: observation.candidate },
  ];
  const latencyMinimum = entry.policy.minimum_latency_requests;
  const enoughRequests = rows.every(({ data }) => data.requests >= entry.policy.minimum_requests);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Saved observation · {formatRange(range)}</p>
      {!enoughRequests && (
        <p className="text-xs text-status-warning">
          Insufficient traffic for a reliable comparison.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[375px] text-left text-xs tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col">Deployment</th>
              <th scope="col">Requests</th>
              <th scope="col">5xx rate</th>
              <th scope="col">Warm p95</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ label, id, data }) => {
              const latencyRequests = data.latency_requests ?? data.requests;
              const qualifiedLatency =
                latencyRequests >= latencyMinimum && data.p95_latency_ms != null;
              const search = {
                ...debuggerSearch('requests', '1h', filter.route, {
                  ...range,
                  method: filter.method,
                }),
                debugDeployment: canonicalDeploymentID(id),
              };
              return (
                <tr key={id}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {label} ·{' '}
                    <span title={id} className="font-mono">
                      {id.slice(0, 8)}
                    </span>
                    <div className="flex flex-wrap gap-x-2 text-brand">
                      <Link
                        to="/dashboard/apps/$appSlug"
                        params={{ appSlug: slug }}
                        search={search}
                      >
                        Inspect {label.toLowerCase()} requests
                      </Link>
                      <Link
                        to="/dashboard/apps/$appSlug"
                        params={{ appSlug: slug }}
                        search={{ ...search, debugFilter: 'cold' }}
                      >
                        Inspect {label.toLowerCase()} cold requests
                      </Link>
                    </div>
                  </th>
                  <td className="pr-3">{number.format(data.requests)}</td>
                  <td className="pr-3">
                    {data.requests
                      ? `${(data.error_rate * 100).toFixed(2)}% (${number.format(data.server_errors)})`
                      : '—'}
                  </td>
                  <td>
                    {qualifiedLatency ? `${Math.round(data.p95_latency_ms!)} ms` : '—'}
                    {data.latency_requests != null && (
                      <span className="block text-muted-foreground">
                        {number.format(data.latency_requests)} latency samples
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function releaseTimelineUnavailable(error: unknown) {
  return error instanceof ApiError && error.code === 'change_timeline_unavailable';
}
