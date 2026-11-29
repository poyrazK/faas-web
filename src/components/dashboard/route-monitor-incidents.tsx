import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import {
  useRouteMonitorIncident,
  useRouteMonitorIncidents,
  type RouteMonitorFinding,
  type RouteMonitorIncident,
} from '@/lib/api/route-monitor-incidents';
import { metricValue, utcLabel } from './analytics-data';
import { canonicalDeploymentID } from './debug-search';
import type { MetricDetailRequest } from './metric-detail-search';
import { useMetricInspector } from './metric-inspector';
import { debuggerSearch } from './metric-story';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { RouteTimingComparison } from './route-timing-comparison';

const statuses = { open: 'Open', recovered: 'Recovered', superseded: 'Superseded' } as const;

export function RecentRouteMonitorIncidents({ slug }: { slug: string }) {
  const inspect = useMetricInspector();
  const result = useRouteMonitorIncidents(slug);
  const phase = queryPhase({ error: result.error, loading: result.isPending });
  return (
    <section aria-label="Recent route monitor incidents" className="space-y-2">
      <h3 className="label-mono text-muted-foreground">Recent route monitor incidents</h3>
      <PlanGated error={result.error} feature="Production route monitoring">
        {phase !== 'ready' ? (
          <InlinePhase phase={phase} error={result.error} onRetry={() => void result.refetch()} />
        ) : result.data?.incidents.length ? (
          <ul className="space-y-2">
            {result.data.incidents.map((incident) => (
              <li key={incident.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span>{statuses[incident.status]}</span>
                <time dateTime={incident.opened_at} className="text-xs text-muted-foreground">
                  {utcLabel(incident.opened_at, true)} UTC
                </time>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    inspect({ metric: 'p95', app: slug, incident: incident.id, since: '24h' })
                  }
                  aria-label={`Investigate incident opened ${utcLabel(incident.opened_at, true)} UTC`}
                >
                  Investigate
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">No saved incidents for this app.</p>
        )}
      </PlanGated>
    </section>
  );
}

type Observation = {
  id: string;
  label: string;
  phase: 'Opening' | 'Escalation' | 'Recovery';
  windows: RouteMonitorFinding['windows'];
  selection: MetricDetailRequest;
  evidence: RouteMonitorIncident['evidence'];
};

function incidentObservations(incident: RouteMonitorIncident, slug: string) {
  const observations: Observation[] = [];
  const add = (
    finding: RouteMonitorFinding,
    phase: Observation['phase'],
    latency: boolean,
    evidence: Observation['evidence'] = []
  ) => {
    const { method, path, max_p95_ms: budgetMs } = finding.route;
    const windows = finding.evidence_window === 'pooled' ? finding.pooled_windows : finding.windows;
    const last = windows?.at(-1);
    if (!windows?.length || !last) return;
    // Only combine saved windows when every intervening instant was observed.
    const contiguous = windows
      .slice(1)
      .every((window, index) => Date.parse(window.start) === Date.parse(windows[index].end));
    const exactWindows = contiguous ? windows : [last];
    const since = exactWindows[0].start;
    const until = last.end;
    const route = `${method} ${path}`;
    if (!(Date.parse(since) < Date.parse(until))) return;
    observations.push({
      id: JSON.stringify([phase, route, since, until, latency]),
      label: `${phase} · ${route}`,
      phase,
      windows: exactWindows,
      evidence: evidence.filter(
        (item) =>
          item.signal === 'latency' &&
          item.method === method &&
          item.path === path &&
          !item.customer_group_by
      ),
      selection: {
        app: slug,
        incident: incident.id,
        metric: latency ? 'p95' : 'errors',
        route,
        method,
        since,
        until,
        budgetMs: latency ? budgetMs : undefined,
      },
    });
  };
  const opening = incident.opening_report.routes.filter((finding) => finding.status === 'violated');
  for (const finding of opening) {
    add(finding, 'Opening', finding.latency_status === 'violated', incident.evidence);
  }
  for (const escalation of incident.escalations ?? []) {
    for (const signal of escalation.signals) {
      add(signal.finding, 'Escalation', signal.signal === 'latency', escalation.evidence);
    }
  }
  if (incident.status === 'recovered') {
    for (const finding of incident.recovery_report?.routes ?? []) {
      const related = observations.filter(
        ({ selection }) =>
          selection.method === finding.route.method &&
          selection.route === `${finding.route.method} ${finding.route.path}`
      );
      if (related.length)
        add(
          finding,
          'Recovery',
          related.some(({ selection }) => selection.metric === 'p95')
        );
    }
  }
  return observations;
}

export function RouteMonitorIncidentDetail({
  slug,
  incident,
  request,
  onChange,
  children,
}: {
  slug: string;
  incident: string;
  request: MetricDetailRequest;
  onChange: (selection: MetricDetailRequest) => void;
  children: (selection: MetricDetailRequest) => ReactNode;
}) {
  const result = useRouteMonitorIncident(slug, incident);
  const phase = queryPhase({ error: result.error, loading: result.isPending });
  const saved = phase === 'ready' ? result.data : undefined;
  const observations = saved ? incidentObservations(saved, slug) : [];
  const routeOptions = observations.filter(
    ({ selection }) => request.route === selection.route && request.method === selection.method
  );
  const current =
    routeOptions.find(
      ({ selection }) =>
        request.metric === selection.metric &&
        request.since === selection.since &&
        request.until === selection.until
    ) ??
    routeOptions[0] ??
    observations.find(({ selection }) => selection.metric === 'p95') ??
    observations[0];
  const recovery =
    current &&
    observations.find(
      ({ phase, selection }) =>
        phase === 'Recovery' &&
        selection.route === current.selection.route &&
        selection.metric === current.selection.metric
    );
  const recoveredWindow = recovery !== current ? recovery?.windows.at(-1) : undefined;
  const baseline = canonicalDeploymentID(saved?.baseline?.deployment_id);
  const deployment = canonicalDeploymentID(saved?.deployment_id);
  const affected =
    current?.phase === 'Recovery'
      ? routeOptions.find(
          (item) => item.phase !== 'Recovery' && item.selection.metric === current.selection.metric
        )
      : current;
  const selection = affected?.selection;
  const recoveryDeployment = canonicalDeploymentID(
    saved?.recovery_report?.deployment_id ?? saved?.deployment_id
  );
  const reference =
    recovery?.selection.until && recoveryDeployment
      ? {
          label: 'Recovery',
          from: recovery.selection.since,
          until: recovery.selection.until,
          deployment: recoveryDeployment,
        }
      : baseline && baseline !== deployment && selection?.until
        ? {
            label: 'Previous healthy deployment',
            from: selection.since,
            until: selection.until,
            deployment: baseline,
          }
        : undefined;

  return (
    <PlanGated error={result.error} feature="Production route monitoring">
      {phase !== 'ready' && (
        <InlinePhase
          phase={phase}
          error={result.error}
          loadingMessage="Reading the incident…"
          onRetry={() => void result.refetch()}
        />
      )}
      {saved && (
        <div className="space-y-5">
          <section
            aria-label="Saved incident evidence"
            className="space-y-3 border-b border-border pb-4"
          >
            <p className="text-sm">
              <strong>{statuses[saved.status]}</strong> · Opened {utcLabel(saved.opened_at, true)}{' '}
              UTC
              {saved.closed_at && ` · Closed ${utcLabel(saved.closed_at, true)} UTC`}
            </p>
            {current ? (
              <>
                {observations.length > 1 && (
                  <Select
                    aria-label="Incident observation"
                    value={current.id}
                    onChange={(event) => {
                      const choice = observations.find(({ id }) => id === event.target.value);
                      if (choice) onChange(choice.selection);
                    }}
                  >
                    {observations.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label} · {utcLabel(entry.selection.since)} UTC
                      </option>
                    ))}
                  </Select>
                )}
                <div className="space-y-1 text-xs text-muted-foreground">
                  {current.selection.budgetMs !== undefined && (
                    <p>Monitor p95 limit {metricValue('p95', current.selection.budgetMs)}</p>
                  )}
                  {current.windows.map((window) => (
                    <p key={window.start}>
                      {utcLabel(window.start)} – {utcLabel(window.end)} UTC ·{' '}
                      {metricValue('requests', window.observed.requests)} observed requests ·{' '}
                      {current.selection.metric === 'p95'
                        ? `p95 ${metricValue('p95', window.observed.p95_latency_ms)}`
                        : `${metricValue('errors', window.observed.server_errors)} server errors`}
                    </p>
                  ))}
                  {recoveredWindow && current.selection.metric === 'p95' && (
                    <p>
                      Recovery at {utcLabel(recoveredWindow.end)} UTC ·{' '}
                      {metricValue('requests', recoveredWindow.observed.requests)} observed requests
                      · p95 {metricValue('p95', recoveredWindow.observed.p95_latency_ms)}
                    </p>
                  )}
                </div>
                {baseline &&
                  deployment &&
                  baseline !== deployment &&
                  current.phase !== 'Recovery' &&
                  current.selection.until && (
                    <Button asChild size="xs" variant="outline">
                      <Link
                        to="/dashboard/apps/$appSlug"
                        params={{ appSlug: slug }}
                        search={{
                          tab: 'Debugger',
                          debugView: 'compare',
                          debugSource: baseline,
                          debugMirror: deployment,
                          debugRoute: current.selection.route,
                          debugFrom: current.selection.since,
                          debugUntil: current.selection.until,
                        }}
                      >
                        Compare with previous healthy deployment
                      </Link>
                    </Button>
                  )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No saved route observation windows.</p>
            )}
          </section>
          {selection?.metric === 'p95' &&
            deployment &&
            selection.route &&
            selection.method &&
            selection.until && (
              <>
                <RouteTimingComparison
                  slug={slug}
                  route={selection.route}
                  method={selection.method}
                  budget={selection.budgetMs}
                  affected={{
                    label: 'Incident',
                    from: selection.since,
                    until: selection.until,
                    deployment,
                  }}
                  reference={reference}
                />
                <IncidentDependencies slug={slug} observation={affected} deployment={deployment} />
              </>
            )}
          {current &&
            children(
              routeOptions.length
                ? { ...request, metric: current.selection.metric }
                : current.selection
            )}
        </div>
      )}
    </PlanGated>
  );
}

function IncidentDependencies({
  slug,
  observation,
  deployment,
}: {
  slug: string;
  observation?: Observation;
  deployment: string;
}) {
  const route = observation?.selection.route;
  const method = observation?.selection.method;
  const samples =
    observation?.evidence.flatMap((entry) =>
      entry.windows
        .filter((sample) =>
          observation.windows.some(
            (window) =>
              Date.parse(window.start) === Date.parse(sample.start) &&
              Date.parse(window.end) === Date.parse(sample.end)
          )
        )
        .flatMap((sample) =>
          (sample.diagnostics?.dependencies ?? [])
            .filter((dependency) => dependency.candidate.p95_ms !== undefined)
            .map((dependency) => ({ sample, dependency }))
        )
    ) ?? [];
  if (!samples.length) return null;
  return (
    <section aria-label="Recorded dependency spans" className="space-y-2">
      <h3 className="text-sm font-semibold">Recorded dependency spans</h3>
      <ul className="space-y-1 text-xs text-muted-foreground">
        {samples.map(({ sample, dependency }) => {
          const { kind, type, candidate } = dependency;
          const example = candidate.examples[0];
          return (
            <li
              key={`${sample.start}|${type}|${kind ?? ''}`}
              className="flex flex-wrap gap-x-3 gap-y-1"
            >
              <span>
                {kind ?? type.replaceAll('_', ' ')} · p95 {metricValue('p95', candidate.p95_ms)}
                {' · '}
                {metricValue('requests', candidate.span_samples)} sampled spans ·{' '}
                {utcLabel(sample.start)} UTC
              </span>
              {example && (
                <Link
                  to="/dashboard/apps/$appSlug"
                  params={{ appSlug: slug }}
                  search={{
                    ...debuggerSearch('p95', '1h', route, {
                      from: sample.start,
                      until: sample.end,
                      method,
                    }),
                    request: example.telemetry_id,
                    debugDeployment: deployment,
                  }}
                  className="text-brand underline underline-offset-2"
                >
                  View dependency trace
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
