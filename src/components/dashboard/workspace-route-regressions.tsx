import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import {
  useWorkspaceRouteRegressions,
  type WorkspaceRouteRegression,
  type WorkspaceRouteRegressionFilters,
  type WorkspaceRouteRegressionOutcome,
} from '@/lib/api/route-monitor-incidents';
import { metricValue, utcLabel } from './analytics-data';
import { formatCountRange } from './latency-impact';
import { PlanGated } from './plan-gated';
import { InlinePhase, queryPhase } from './primitives';
import { rollbackReason } from './route-regression-outcomes';
import { CustomerImpactSummary } from './regression-customer-impact';
import { RegressionTiming } from './route-monitor-regressions';
import { SavedRegressionLink } from './saved-route-regression';

const pageSize = 25;
const outcomeLabels: Record<WorkspaceRouteRegressionOutcome, string> = {
  open: 'Open',
  waiting: 'Awaiting rollback verification',
  still_regressed: 'Still regressed',
  recovered: 'Recovered',
  inconclusive: 'Inconclusive',
  superseded: 'Superseded',
};

export function WorkspaceRouteRegressions({ project }: { project: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="surface space-y-3 rounded-[1.25rem] bg-card p-4"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Regressions</summary>
      {open && <WorkspaceRegressionsBody key={project} project={project} />}
    </details>
  );
}

function WorkspaceRegressionsBody({ project }: { project: string | null }) {
  const [filters, setFilters] = useState<WorkspaceRouteRegressionFilters>({});
  const [offset, setOffset] = useState(0);
  const [selectedID, setSelectedID] = useState<string>();
  const result = useWorkspaceRouteRegressions(project, { ...filters, offset: offset || undefined });
  const phase = queryPhase({ error: result.error, loading: result.isPending });
  const findings = result.data?.findings ?? [];
  const selected = findings.find(({ incident }) => incident.id === selectedID);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new FormData(event.currentTarget);
    const value = (name: string) => String(params.get(name) ?? '').trim() || undefined;
    setFilters({
      app: value('app'),
      route: value('route'),
      release: value('release'),
      outcome: value('outcome') as WorkspaceRouteRegressionOutcome | undefined,
    });
    changePage(0);
  }

  function changePage(next: number) {
    setOffset(next);
    setSelectedID(undefined);
  }

  return (
    <PlanGated error={result.error} feature="Production route monitoring">
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Saved incidents · Unresolved regressions first
        </p>
        <form
          aria-label="Filter saved regressions"
          onSubmit={applyFilters}
          className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            App
            <Input type="search" name="app" maxLength={128} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Route
            <Input type="search" name="route" maxLength={256} placeholder="POST /checkout" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Release
            <Input type="search" name="release" maxLength={36} placeholder="Release ID or prefix" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Outcome
            <Select name="outcome">
              <option value="">All outcomes</option>
              {Object.entries(outcomeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <Button type="submit" size="sm" variant="outline" className="w-fit">
            Apply filters
          </Button>
        </form>
        {phase !== 'ready' ? (
          <InlinePhase
            phase={phase}
            error={result.error}
            loadingMessage="Loading workspace regressions…"
            onRetry={() => void result.refetch()}
          />
        ) : findings.length ? (
          <div className="overflow-x-auto">
            <table
              aria-label="Workspace regression impact"
              className="w-full min-w-[36rem] text-left text-xs tabular-nums"
            >
              <thead>
                <tr className="text-muted-foreground">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    App and route
                  </th>
                  <th scope="col" className="pr-4 font-medium">
                    Outcome
                  </th>
                  <th scope="col" className="pr-4 text-right font-medium">
                    Observed
                  </th>
                  <th scope="col" className="pr-4 text-right font-medium">
                    Expected
                  </th>
                  <th scope="col" className="text-right font-medium">
                    Estimated excess
                  </th>
                </tr>
              </thead>
              <tbody>
                {findings.map((finding) => (
                  <FindingRow
                    key={finding.incident.id}
                    finding={finding}
                    selected={selectedID === finding.incident.id}
                    onSelect={() =>
                      setSelectedID(
                        selectedID === finding.incident.id ? undefined : finding.incident.id
                      )
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            No saved regressions match this scope and filters.
          </p>
        )}
        {phase === 'ready' && (offset > 0 || result.data?.more) && (
          <nav aria-label="Regression history pages" className="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={offset === 0}
              onClick={() => changePage(offset - pageSize)}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={!result.data?.more}
              onClick={() => changePage(offset + pageSize)}
            >
              Next
            </Button>
          </nav>
        )}
        {selected && <RegressionTiming slug={selected.app} {...workspaceFindingTiming(selected)} />}
      </div>
    </PlanGated>
  );
}

function workspaceFindingTiming(finding: WorkspaceRouteRegression) {
  const { incident, rollback } = finding;
  const comparison = rollback?.comparison;
  if (finding.outcome === 'still_regressed' && rollback && comparison?.impact) {
    return {
      deployment: rollback.deployment_id,
      incident: {
        ...incident,
        ...comparison.impact,
        current: comparison.window,
        baseline_deployment_id: incident.baseline_deployment_id ?? finding.deployment_id,
      },
    };
  }
  return { deployment: finding.deployment_id, incident };
}

function FindingRow({
  finding,
  selected,
  onSelect,
}: {
  finding: WorkspaceRouteRegression;
  selected: boolean;
  onSelect: () => void;
}) {
  const { app, rollback } = finding;
  const { deployment, incident } = workspaceFindingTiming(finding);
  const outcome = finding.outcome ?? incident.status;
  const isPostRollback = deployment === rollback?.deployment_id && outcome === 'still_regressed';
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-2 pr-4 font-medium">
        <Button
          size="xs"
          variant="outline"
          aria-pressed={selected}
          aria-label={`Inspect timing for ${app} ${incident.method} ${incident.path}`}
          onClick={onSelect}
        >
          {app} · {incident.method} {incident.path}
        </Button>
        <SavedRegressionLink slug={app} incident={incident.id} />
        <span className="mt-1 block font-normal text-muted-foreground">
          {isPostRollback
            ? 'After rollback · '
            : incident.baseline_deployment_id && 'Observed after release · '}
          <span title={deployment}>Release {deployment.slice(0, 8)}</span> ·{' '}
          {metricValue('p95', incident.budget_ms)} budget · Ends{' '}
          {utcLabel(incident.current.until, true)} UTC
        </span>
      </th>
      <td className="pr-4">
        {outcome === 'recovered' && rollback?.status === 'recovered'
          ? 'Recovered after rollback'
          : outcomeLabels[outcome]}
        {rollback?.follow_up_pending && rollback.status !== 'waiting' && (
          <span className="mt-1 block text-muted-foreground">Checking customer recovery</span>
        )}
        {finding.customer_impact && (
          <span className="mt-1 block max-w-64 text-muted-foreground">
            <CustomerImpactSummary impact={finding.customer_impact} />
          </span>
        )}
        {rollback?.reason && (
          <span className="mt-1 block max-w-64 text-muted-foreground">
            {rollbackReason[rollback.reason]}
          </span>
        )}
        {finding.updated_at && (
          <span className="mt-1 block text-muted-foreground">
            Updated {utcLabel(finding.updated_at, true)} UTC
          </span>
        )}
      </td>
      <td className="pr-4 text-right">
        {formatCountRange({ min: incident.current.breach_min, max: incident.current.breach_max })}
      </td>
      <td className="pr-4 text-right">
        {formatCountRange({ min: incident.expected_min, max: incident.expected_max })}
      </td>
      <td className="text-right">
        {formatCountRange({ min: incident.excess_min, max: incident.excess_max }, true)}
      </td>
    </tr>
  );
}
