import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { useWorkspaceRouteRegressions } from '@/lib/api/route-monitor-incidents';
import { useReleaseDecisions } from '@/lib/api/release-analytics';
import { utcLabel } from '../analytics-data';
import { InlinePhase, queryPhase } from '../primitives';
import { PlanGated } from '../plan-gated';
import { rollbackReason } from '../route-regression-outcomes';
import { SavedCanaryImpact } from '../saved-canary-impact';
import { SavedRegressionLink } from '../saved-route-regression';

const outcomes = {
  open: 'Open',
  waiting: 'Awaiting rollback verification',
  still_regressed: 'Still regressed after rollback',
  recovered: 'Recovered',
  inconclusive: 'Inconclusive',
  superseded: 'Superseded',
};

type ReleaseScope = { slug: string; deployment: string };

export function ReleaseDecisionHistory({
  slug,
  deployment,
  hasCanary,
}: ReleaseScope & { hasCanary: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="space-y-3 border-t border-border pt-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Saved release evidence</summary>
      {open && (
        <div key={deployment} className="space-y-4 pt-2">
          {hasCanary && <SavedDecisions slug={slug} deployment={deployment} />}
          <SavedReleaseRegressions slug={slug} deployment={deployment} />
        </div>
      )}
    </details>
  );
}

function SavedDecisions({ slug, deployment }: ReleaseScope) {
  const history = useReleaseDecisions(slug, deployment);
  const [selected, setSelected] = useState<string>();
  const entries = history.data?.pages.flatMap((page) => page.entries) ?? [];
  const entry = entries.find((row) => row.id === selected) ?? entries[0];
  const phase = queryPhase({ error: history.error, loading: history.isPending });
  return (
    <div className="space-y-2">
      {phase !== 'ready' && !entry ? (
        <InlinePhase
          phase={phase}
          error={history.error}
          loadingMessage="Reading saved rollout decisions…"
          onRetry={() => void history.refetch()}
        />
      ) : entry ? (
        <>
          <label className="flex w-fit flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Rollout decision
            <Select value={entry.id} onChange={(event) => setSelected(event.target.value)}>
              {entries.map((row) => (
                <option key={row.id} value={row.id}>
                  {utcLabel(row.checked_at, true)} UTC · {row.decision.status.replaceAll('_', ' ')}{' '}
                  · {row.traffic_percent}% → {row.requested_traffic_percent}%
                </option>
              ))}
            </Select>
          </label>
          <p className="text-xs text-muted-foreground">{entry.decision.reason}</p>
          <SavedCanaryImpact impact={entry.canary_impact} />
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          No rollout decisions were saved for this release.
        </p>
      )}
      {history.hasNextPage && (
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

function SavedReleaseRegressions({ slug, deployment }: ReleaseScope) {
  const [offset, setOffset] = useState(0);
  const query = useWorkspaceRouteRegressions(null, {
    app: slug,
    affected_release: deployment,
    offset: offset || undefined,
  });
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  const findings = (query.data?.findings ?? []).filter(
    (row) => row.app === slug && row.deployment_id === deployment
  );
  return (
    <section
      aria-label="Saved release regressions"
      className="space-y-2 border-t border-border pt-3"
    >
      <h4 className="text-sm font-medium">Saved release regressions</h4>
      <PlanGated error={query.error} feature="Production route monitoring">
        {phase !== 'ready' ? (
          <InlinePhase
            phase={phase}
            error={query.error}
            loadingMessage="Reading saved release regressions…"
            onRetry={() => void query.refetch()}
          />
        ) : findings.length ? (
          <ul className="space-y-2 text-xs">
            {findings.map(({ incident, rollback, outcome }) => (
              <li key={incident.id}>
                <span className="font-medium">
                  {incident.method} {incident.path}
                </span>
                <SavedRegressionLink slug={slug} incident={incident.id} />
                <p className="text-muted-foreground">
                  {rollback?.status === 'recovered'
                    ? 'Recovered after rollback'
                    : outcomes[outcome ?? incident.status]}
                  {rollback?.follow_up_pending &&
                    rollback.status !== 'waiting' &&
                    ' · Checking customer recovery'}
                </p>
                {rollback?.reason && (
                  <p className="text-muted-foreground">{rollbackReason[rollback.reason]}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">No saved regressions for this release.</p>
        )}
        {phase === 'ready' && (offset > 0 || query.data?.more) && (
          <nav aria-label="Release regression pages" className="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset(offset - 25)}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={!query.data?.more}
              onClick={() => setOffset(offset + 25)}
            >
              Next
            </Button>
          </nav>
        )}
      </PlanGated>
    </section>
  );
}
