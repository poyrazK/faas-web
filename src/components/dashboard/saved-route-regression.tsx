import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Select } from '@/components/ui/field';
import { useSavedRouteRegression } from '@/lib/api/route-monitor-incidents';
import type { components } from '@/lib/api/schema';
import { metricValue, utcLabel } from './analytics-data';
import { calculateSavedRegressionAttribution, formatCountRange } from './latency-impact';
import { debuggerSearch } from './metric-story';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { rollbackReason } from './route-regression-outcomes';
import { RegressionCustomers } from './regression-customer-impact';
import { EXECUTION_PATH_LABELS, RegressionAttributionPanel } from './regression-attribution';

type Evidence = components['schemas']['RouteRegressionEvidence'];
type Rollback = components['schemas']['RouteRegressionRollback'];
type Sample = components['schemas']['RouteRegressionPathSample'];

const count = new Intl.NumberFormat(undefined);
const rollbackStatus: Record<Rollback['status'], string> = {
  waiting: 'Waiting for data',
  recovered: 'Recovered',
  still_regressed: 'Still regressed',
  inconclusive: 'Inconclusive',
};

export function SavedRegressionLink({ slug, incident }: { slug: string; incident: string }) {
  const search = new URLSearchParams({
    tab: 'Metrics',
    inspect: 'p95',
    inspectApp: slug,
    inspectRegression: incident,
  });
  return (
    <a
      href={`/dashboard/apps/${encodeURIComponent(slug)}?${search}`}
      className="ml-2 whitespace-nowrap text-xs text-brand underline underline-offset-2"
    >
      Saved incident
    </a>
  );
}

export function SavedRouteRegression({ slug, incident }: { slug: string; incident: string }) {
  const query = useSavedRouteRegression(slug, incident);
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  return (
    <PlanGated error={query.error} feature="Production route monitoring">
      {phase !== 'ready' || !query.data ? (
        <InlinePhase
          phase={phase}
          error={query.error}
          loadingMessage="Loading saved regression…"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SavedComparison key={incident} slug={slug} evidence={query.data} />
      )}
    </PlanGated>
  );
}

function SavedComparison({ slug, evidence }: { slug: string; evidence: Evidence }) {
  const events = [evidence.first, ...evidence.updates];
  const [selection, select] = useState(evidence.first.saved_at);
  const selected = events.find((snapshot) => snapshot.saved_at === selection) ?? evidence.first;
  const incident = selected.incident;
  const latest = events[events.length - 1].incident;
  const baselineDeployment = incident.baseline_deployment_id ?? evidence.deployment_id;
  const route = `${incident.method} ${incident.path}`;
  const status = evidence.rollback
    ? rollbackStatus[evidence.rollback.status]
    : evidence.superseded_at
      ? 'Superseded'
      : latest.status === 'recovered'
        ? 'Recovered'
        : 'Open';
  const baselinePaths = evidence.first.baseline_paths;
  const impact =
    baselinePaths && selected.current_paths
      ? calculateSavedRegressionAttribution(
          {
            requests: incident.baseline.requests,
            breaches: { min: incident.baseline.breach_min, max: incident.baseline.breach_max },
            cohorts: baselinePaths,
          },
          {
            requests: incident.current.requests,
            breaches: { min: incident.current.breach_min, max: incident.current.breach_max },
            cohorts: selected.current_paths,
          }
        )
      : null;
  return (
    <section aria-label="Saved route regression" className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">{route}</h3>
        <p className="text-xs text-muted-foreground">
          {status} · {metricValue('p95', incident.budget_ms)} budget
          {evidence.superseded_at &&
            ` · Serving or monitor scope changed ${utcLabel(evidence.superseded_at, true)} UTC`}
        </p>
      </div>
      <label className="flex w-fit items-center gap-2 text-xs text-muted-foreground">
        Saved comparison
        <Select value={selected.saved_at} onChange={(event) => select(event.target.value)}>
          {events.map((snapshot, i) => (
            <option value={snapshot.saved_at} key={snapshot.saved_at}>
              {i === 0
                ? Date.parse(snapshot.saved_at) === Date.parse(snapshot.incident.opened_at)
                  ? 'Opening'
                  : 'First saved'
                : snapshot.incident.status === 'recovered'
                  ? 'Recovery'
                  : 'Impact update'}{' '}
              · {utcLabel(snapshot.saved_at, true)} UTC
            </option>
          ))}
        </Select>
      </label>
      <p className="text-sm tabular-nums">
        {formatCountRange({ min: incident.current.breach_min, max: incident.current.breach_max })}{' '}
        observed · {formatCountRange({ min: incident.expected_min, max: incident.expected_max })}{' '}
        expected · {formatCountRange({ min: incident.excess_min, max: incident.excess_max }, true)}{' '}
        estimated excess
      </p>
      <ul className="space-y-2">
        {[
          { label: 'Baseline', deployment: baselineDeployment, window: incident.baseline },
          { label: 'Affected', deployment: evidence.deployment_id, window: incident.current },
        ].map(({ label, deployment, window }) => (
          <li key={label} className="text-xs text-muted-foreground">
            {label} · Release <span title={deployment}>{deployment.slice(0, 8)}</span> ·{' '}
            {utcLabel(window.from, true)} – {utcLabel(window.until, true)} UTC ·{' '}
            <Link
              to="/dashboard/apps/$appSlug"
              params={{ appSlug: slug }}
              search={{
                ...debuggerSearch('p95', '1h', route, {
                  from: window.from,
                  until: window.until,
                  method: incident.method,
                  budgetMs: incident.budget_ms,
                }),
                debugDeployment: deployment,
              }}
              className="text-brand underline underline-offset-2"
            >
              Open {label.toLowerCase()} requests
            </Link>
          </li>
        ))}
      </ul>
      {evidence.customer_impact && (
        <RegressionCustomers slug={slug} incident={incident.id} impact={evidence.customer_impact} />
      )}
      {evidence.rollback && (
        <RollbackVerification evidence={evidence} rollback={evidence.rollback} />
      )}
      <RegressionAttributionPanel
        impact={impact}
        pending={false}
        unavailable="No reconciled execution-path counts were saved for both windows."
      />
    </section>
  );
}

function RollbackVerification({ evidence, rollback }: { evidence: Evidence; rollback: Rollback }) {
  const { first } = evidence;
  const { incident } = first;
  const post = rollback.comparison;
  const columns = [
    {
      label: 'Opening baseline',
      deployment: incident.baseline_deployment_id ?? evidence.deployment_id,
      from: incident.baseline.from,
      until: incident.baseline.until,
      window: incident.baseline,
      paths: first.baseline_paths,
    },
    {
      label: 'Regressed release',
      deployment: evidence.deployment_id,
      from: incident.current.from,
      until: incident.current.until,
      window: incident.current,
      impact: incident,
      paths: first.current_paths,
    },
    {
      label: 'After rollback',
      deployment: rollback.deployment_id,
      from: post?.window.from ?? rollback.from,
      until: post?.window.until ?? rollback.until,
      window: post?.window,
      impact: post?.impact,
      paths: post?.paths,
    },
  ];
  const paths = (Object.keys(EXECUTION_PATH_LABELS) as Sample['path'][]).filter((path) =>
    columns.some((column) => column.paths?.some((sample) => sample.path === path))
  );
  const rows = [
    {
      label: 'Release',
      cells: columns.map(({ deployment }) => (
        <span title={deployment}>{deployment.slice(0, 8)}</span>
      )),
    },
    {
      label: 'Window (UTC)',
      cells: columns.map(({ from, until }) => utcLabel(from, true) + ' – ' + utcLabel(until, true)),
    },
    {
      label: 'Observed breaches / requests',
      cells: columns.map(({ window }) =>
        window
          ? formatCountRange({ min: window.breach_min, max: window.breach_max }) +
            ' / ' +
            count.format(window.requests)
          : '—'
      ),
    },
    {
      label: 'Estimated excess breaches',
      cells: columns.map(({ impact }) =>
        impact ? formatCountRange({ min: impact.excess_min, max: impact.excess_max }, true) : '—'
      ),
    },
    ...paths.map((path) => ({
      label: EXECUTION_PATH_LABELS[path],
      cells: columns.map(({ paths: samples }) => {
        const cohort = samples?.find((sample) => sample.path === path);
        return cohort
          ? count.format(cohort.over_budget) + ' / ' + count.format(cohort.requests)
          : samples
            ? '0 / 0'
            : '—';
      }),
    })),
  ];
  return (
    <section aria-label="Rollback verification" className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">
        Rollback verification · {rollbackStatus[rollback.status]}
      </h3>
      <p className="text-xs text-muted-foreground">
        Cutover {utcLabel(rollback.cutover_at, true)} UTC
        {rollback.checked_at && ' · Checked ' + utcLabel(rollback.checked_at, true) + ' UTC'}
      </p>
      {rollback.status === 'waiting' && (
        <p className="text-xs text-muted-foreground">
          {rollback.checks?.length
            ? 'Waiting for another settled window.'
            : 'Waiting for the first full post-rollback window to settle.'}
        </p>
      )}
      {rollback.follow_up_pending && rollback.status !== 'waiting' && (
        <p className="text-xs text-muted-foreground">
          Checking customer recovery in the next settled window.
        </p>
      )}
      {rollback.reason && (
        <p className="text-xs text-muted-foreground">{rollbackReason[rollback.reason]}</p>
      )}
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[28rem] text-left text-xs tabular-nums"
          aria-label="Release window comparison"
        >
          <thead>
            <tr className="text-muted-foreground">
              <th aria-label="Measure" scope="col" />
              {columns.map(({ label }) => (
                <th className="py-2 pr-3" key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, cells }) => (
              <tr className="border-t border-border" key={label}>
                <th className="py-2 pr-3" scope="row">
                  {label}
                </th>
                {columns.map((column, i) => (
                  <td className="pr-3" key={column.label}>
                    {cells[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {paths.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Each execution path shows over-budget requests / total requests.
        </p>
      )}
      {!!rollback.checks?.length && <RollbackChecks rollback={rollback} />}
    </section>
  );
}

function RollbackChecks({ rollback }: { rollback: Rollback }) {
  return (
    <div className="space-y-1 pt-2">
      <h4 className="text-xs font-semibold">Verification checks</h4>
      <ol aria-label="Verification checks" className="space-y-1 text-xs text-muted-foreground">
        {rollback.checks?.map((check) => {
          const windows = check.until
            ? Math.round((Date.parse(check.until) - Date.parse(rollback.from)) / 900_000)
            : 0;
          const recovery = check.customer_recovery;
          return (
            <li
              key={check.checked_at + (check.until ?? '')}
              className="border-t border-border pt-1"
            >
              <p>
                <span className="font-medium text-foreground">{rollbackStatus[check.status]}</span>
                {check.requests !== undefined &&
                  ' · ' +
                    count.format(check.requests) +
                    ' requests across ' +
                    windows +
                    (windows === 1 ? ' window' : ' windows')}
                {' · '}
                {utcLabel(check.until ?? check.checked_at, true)} UTC
              </p>
              {check.reason && <p>{rollbackReason[check.reason]}</p>}
              {recovery && (
                <p>
                  Customers · {count.format(recovery.recovered)} recovered ·{' '}
                  {count.format(recovery.still_affected)} still affected
                  {' · '}
                  {count.format(recovery.unverified)} unverified
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
