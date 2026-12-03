import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useReleasePerformanceSnapshot, useReleasePerformanceSnapshots } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import { isDebugLatencyThreshold, validateDebugRequestScope } from '../debug-search';
import { PerformanceRow } from '../release-performance-impact';
import { ReleaseTraceEvidence } from '../release-trace-breakdown';
import { sameDeploymentId, type ReleasePageSearch } from './panels';
import { parseUTCInterval } from './performance-search';

type Snapshot = components['schemas']['ReleasePerformanceSnapshot'];
type AutomaticCapture = components['schemas']['ReleasePerformanceCaptureStatus'];
type StageCapture = components['schemas']['ReleasePerformanceRolloutStageCapture'];
type PromotionCapture = components['schemas']['ReleasePerformancePromotionCapture'];

const noCompleteMinutes = 'No complete telemetry minute';

export function ReleasePerformanceSnapshots({
  slug,
  deploymentId,
}: {
  slug: string;
  deploymentId: string;
}) {
  const search = useSearch({ strict: false }) as ReleasePageSearch;
  const navigate = useNavigate();
  const [showStages, setShowStages] = useState(false);
  const select = (performanceSnapshot?: string) =>
    void navigate({
      to: '.',
      search: ((current: ReleasePageSearch) => ({ ...current, performanceSnapshot })) as never,
      state: true,
      replace: true,
      resetScroll: false,
    });
  return search.performanceSnapshot ? (
    <SnapshotDetail
      slug={slug}
      deploymentId={deploymentId}
      id={search.performanceSnapshot}
      onBack={() => select()}
      backLabel={showStages ? 'Canary stages' : 'All snapshots'}
    />
  ) : (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Performance history view">
        <Button
          type="button"
          size="xs"
          variant={!showStages ? 'secondary' : 'ghost'}
          aria-pressed={!showStages}
          onClick={() => setShowStages(false)}
        >
          All snapshots
        </Button>
        <Button
          type="button"
          size="xs"
          variant={showStages ? 'secondary' : 'ghost'}
          aria-pressed={showStages}
          onClick={() => setShowStages(true)}
        >
          Canary stages
        </Button>
      </div>
      {showStages ? (
        <RolloutStageHistory slug={slug} deploymentId={deploymentId} onSelect={select} />
      ) : (
        <SnapshotList slug={slug} deploymentId={deploymentId} onSelect={select} />
      )}
    </div>
  );
}

function SnapshotList({
  slug,
  deploymentId,
  onSelect,
}: {
  slug: string;
  deploymentId: string;
  onSelect: (id: string) => void;
}) {
  const query = useReleasePerformanceSnapshots(slug, deploymentId);
  const snapshots = query.data?.pages.flatMap((page) => page.snapshots) ?? [];
  if (query.isPending) return <p role="status">Loading saved comparisons…</p>;
  if (!query.data && query.error) {
    return <SnapshotLoadError message={query.error.message} onRetry={() => void query.refetch()} />;
  }
  const capture = query.data?.pages[0]?.automatic_capture;
  return (
    <div className="space-y-3 text-sm">
      {capture && <AutomaticCaptureStatus capture={capture} onSelect={onSelect} />}
      {snapshots.length === 0 && !capture && (
        <p>No saved performance snapshots for this release.</p>
      )}
      {snapshots.length > 0 && (
        <ul aria-label="Saved performance snapshots" className="divide-y divide-border">
          {snapshots.map((snapshot) => (
            <li key={snapshot.id}>
              <button
                type="button"
                className="flex w-full flex-wrap justify-between gap-2 py-2 text-left hover:text-brand"
                onClick={() => onSelect(snapshot.id)}
              >
                <span>
                  Compared with{' '}
                  <span className="font-mono" title={snapshot.baseline_deployment_id}>
                    {snapshot.baseline_deployment_id.slice(0, 8)}
                  </span>
                  {snapshot.capture_source === 'automatic_handoff' && ' · Automatic'}
                  {snapshot.capture_source === 'automatic_rollout_stage' &&
                    ' · Automatic canary stage'}
                  {snapshot.capture_source === 'automatic_promotion' && ' · 100% promotion'}
                  {snapshot.evidence_status === 'insufficient_evidence' &&
                    ' · Insufficient evidence'}
                  {snapshot.evidence_status === 'no_complete_minutes' && ` · ${noCompleteMinutes}`}
                </span>
                <span className="text-muted-foreground">
                  Saved <time dateTime={snapshot.saved_at}>{snapshot.saved_at}</time>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.isFetchNextPageError && <p role="status">{query.error?.message}</p>}
      {query.hasNextPage && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading snapshots…' : 'Load more snapshots'}
        </Button>
      )}
    </div>
  );
}

const stageStatus: Record<StageCapture['status'] | PromotionCapture['status'], string> = {
  in_progress: 'In progress',
  waiting_for_telemetry: 'Waiting for telemetry',
  pending_capture: 'Capture pending',
  captured: 'Captured',
  telemetry_expired: 'Telemetry expired before capture',
  unavailable: 'Automatic capture unavailable',
  baseline_unavailable: '30 minutes of verified stable traffic unavailable',
  promotion_interrupted: '100% traffic ended before 30 complete minutes',
};

function RolloutStageHistory({
  slug,
  deploymentId,
  onSelect,
}: {
  slug: string;
  deploymentId: string;
  onSelect: (id: string) => void;
}) {
  const query = useReleasePerformanceSnapshots(slug, deploymentId, 'rollout_stages');
  const entries = (query.data?.pages ?? [])
    .flatMap((page) => [...(page.rollout_stages ?? []), ...(page.promotions ?? [])])
    .sort((left, right) => {
      const a = 'stage' in left ? left.stage.started_at : left.promotion.promoted_at;
      const b = 'stage' in right ? right.stage.started_at : right.promotion.promoted_at;
      return a.replace(/Z$/, '').localeCompare(b.replace(/Z$/, ''));
    });
  if (query.isPending) return <p role="status">Loading canary stages…</p>;
  if (!query.data && query.error) {
    return <SnapshotLoadError message={query.error.message} onRetry={() => void query.refetch()} />;
  }
  if (entries.length === 0) return <p>No rollout history was recorded for this release.</p>;
  return (
    <div className="space-y-3 text-sm">
      <ol aria-label="Canary stages in start order" className="divide-y divide-border">
        {entries.map((entry) => {
          const { status, evidence_status, snapshot_id, ready_at } = entry;
          const isStage = 'stage' in entry;
          const id = isStage ? entry.stage.id : entry.promotion.id;
          const started = isStage ? entry.stage.started_at : entry.promotion.promoted_at;
          const ended = isStage ? entry.stage.ended_at : entry.promotion.full_traffic_ended_at;
          const title = isStage
            ? `Stage ${entry.stage.step} · ${entry.stage.target_traffic_percent}% canary`
            : '100% traffic';
          const label =
            evidence_status === 'no_complete_minutes'
              ? noCompleteMinutes
              : evidence_status === 'insufficient_evidence'
                ? 'Insufficient evidence'
                : stageStatus[status];
          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={started}>{started}</time>
                  {ended && (
                    <>
                      {' '}
                      → <time dateTime={ended}>{ended}</time>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">
                  {label}
                  {status === 'waiting_for_telemetry' && ready_at && (
                    <>
                      {' '}
                      until <time dateTime={ready_at}>{ready_at}</time>
                    </>
                  )}
                </span>
                {snapshot_id && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onSelect(snapshot_id)}
                  >
                    {isStage ? 'Open stage snapshot' : 'Open promotion snapshot'}
                    <span className="sr-only"> started at {started}</span>
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {query.isFetchNextPageError && <p role="status">{query.error?.message}</p>}
      {query.hasNextPage && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading stages…' : 'Load more stages'}
        </Button>
      )}
    </div>
  );
}

function AutomaticCaptureStatus({
  capture,
  onSelect,
}: {
  capture: AutomaticCapture;
  onSelect: (id: string) => void;
}) {
  switch (capture.status) {
    case 'waiting_for_telemetry':
      return (
        <div role="status" className="space-y-1 rounded-md border border-border p-3">
          <p className="font-medium">Waiting for telemetry</p>
          <p className="text-muted-foreground">
            Gregale captures 30 minutes before and after the full traffic handoff.
            {capture.ready_at && (
              <>
                {' '}
                The target window settles at{' '}
                <time dateTime={capture.ready_at}>{capture.ready_at}</time>.
              </>
            )}
          </p>
        </div>
      );
    case 'pending_capture':
      return <p role="status">Telemetry has settled. Automatic capture is pending.</p>;
    case 'telemetry_expired':
      return (
        <p role="status">Telemetry expired before the automatic snapshot could be captured.</p>
      );
    case 'unavailable':
      return <p role="status">Automatic capture is unavailable for this app.</p>;
    case 'captured':
      return capture.snapshot_id ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onSelect(capture.snapshot_id!)}
          >
            Open automatic snapshot
          </Button>
          {capture.evidence_status === 'insufficient_evidence' && (
            <span className="text-muted-foreground">Insufficient evidence</span>
          )}
        </div>
      ) : null;
  }
}

function SnapshotDetail({
  slug,
  deploymentId,
  id,
  onBack,
  backLabel,
}: {
  slug: string;
  deploymentId: string;
  id: string;
  onBack: () => void;
  backLabel: string;
}) {
  const query = useReleasePerformanceSnapshot(slug, id);
  return (
    <div className="space-y-3 text-sm">
      <Button type="button" size="xs" variant="outline" onClick={onBack}>
        {backLabel}
      </Button>
      {query.isPending ? (
        <p role="status">Loading performance snapshot…</p>
      ) : query.error ? (
        <SnapshotLoadError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : query.data &&
        sameDeploymentId(query.data.id, id) &&
        sameDeploymentId(query.data.target_deployment_id, deploymentId) ? (
        <SnapshotEvidence slug={slug} snapshot={query.data} />
      ) : (
        <p role="status">This snapshot belongs to a different release.</p>
      )}
    </div>
  );
}

function SnapshotEvidence({ slug, snapshot }: { slug: string; snapshot: Snapshot }) {
  const [routeLimit, setRouteLimit] = useState(20);
  const [now] = useState(() => Date.now());
  const comparison = snapshot.comparison;
  const rollout = comparison.rollout_stage;
  const beforeAfter = comparison.before_after;
  const promotion = snapshot.capture_source === 'automatic_promotion';
  const noWindow = snapshot.evidence_status === 'no_complete_minutes';
  const before = parseUTCInterval(
    rollout?.window ??
      beforeAfter?.baseline_window ?? { start: comparison.window_start, end: comparison.window_end }
  );
  const after = beforeAfter ? parseUTCInterval(beforeAfter.target_window) : before;
  const threshold = isDebugLatencyThreshold(comparison.slow_request_threshold_ms)
    ? comparison.slow_request_threshold_ms
    : undefined;
  const errors = comparison.server_error_min_requests ?? 0;
  const sides = {
    baseline: {
      deploymentId: snapshot.baseline_deployment_id,
      window: before,
      expiry: snapshot.baseline_evidence_expires_at,
    },
    target: {
      deploymentId: snapshot.target_deployment_id,
      window: after,
      expiry: snapshot.target_evidence_expires_at,
    },
  };
  const scope = (side: keyof typeof sides, route: string, minLatencyMs?: number) => {
    const { deploymentId, window, expiry } = sides[side];
    if (window && expiry && Date.parse(expiry) > now)
      return validateDebugRequestScope({
        deploymentId,
        route,
        from: window.start,
        until: window.end,
        warmOnly: Boolean(rollout) || promotion,
        minLatencyMs,
      });
  };
  return (
    <>
      <div>
        <h3 className="font-semibold">
          {promotion
            ? '100% promotion snapshot'
            : snapshot.capture_source === 'automatic_handoff'
              ? 'Automatic performance snapshot'
              : snapshot.capture_source === 'automatic_rollout_stage'
                ? 'Automatic canary stage snapshot'
                : 'Recorded performance snapshot'}
        </h3>
        {snapshot.capture_source === 'automatic_handoff' && beforeAfter?.cutover_at && (
          <p>
            Full traffic handoff{' '}
            <time dateTime={beforeAfter.cutover_at}>{beforeAfter.cutover_at}</time>
          </p>
        )}
        {promotion && beforeAfter?.cutover_at && (
          <>
            <p>
              Promoted to 100% at{' '}
              <time dateTime={beforeAfter.cutover_at}>{beforeAfter.cutover_at}</time>
            </p>
            <p className="text-muted-foreground">Warm requests at 100% traffic on each release.</p>
          </>
        )}
        <p>
          Observed <time dateTime={snapshot.observed_at}>{snapshot.observed_at}</time>
        </p>
        <p>
          Saved <time dateTime={snapshot.saved_at}>{snapshot.saved_at}</time>
        </p>
        <p className="text-xs text-muted-foreground">
          Snapshot ID <code className="break-all">{snapshot.id}</code>
        </p>
      </div>
      {snapshot.evidence_status === 'insufficient_evidence' && (
        <p>
          <strong>Insufficient evidence.</strong>
          {snapshot.minimum_requests !== undefined && (
            <>
              {' '}
              A route needs {snapshot.minimum_requests.toLocaleString()} requests in each window to
              compare p95.
            </>
          )}
        </p>
      )}
      {rollout?.stage && (
        <div>
          <p>
            Stage {rollout.stage.step} · {rollout.stage.target_traffic_percent}% canary
            {!noWindow && ' · Warm rollout requests'}
          </p>
          {snapshot.rollout_stage_id && rollout.stage.ended_at && (
            <p className="text-xs text-muted-foreground">
              <time dateTime={rollout.stage.started_at}>{rollout.stage.started_at}</time> →{' '}
              <time dateTime={rollout.stage.ended_at}>{rollout.stage.ended_at}</time>
            </p>
          )}
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {(['baseline', 'target'] as const).map((side) => {
          const { deploymentId, window, expiry } = sides[side];
          return (
            <div key={side} className="rounded-md border border-border p-2 text-xs">
              <p className="font-medium capitalize">{side}</p>
              <p className="font-mono break-all">{deploymentId}</p>
              {window && (
                <p className="break-words text-muted-foreground">
                  <time dateTime={window.start}>{window.start}</time> →{' '}
                  <time dateTime={window.end}>{window.end}</time> UTC
                </p>
              )}
              {!noWindow && (
                <p className="text-muted-foreground">
                  {expiry
                    ? Date.parse(expiry) <= now
                      ? 'Request evidence expired.'
                      : `Request evidence retained until ${expiry}.`
                    : 'Request evidence is unavailable on the current plan.'}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {noWindow ? (
        <p className="font-medium">{noCompleteMinutes}.</p>
      ) : comparison.routes.length === 0 ? (
        <p>No requests were recorded in the comparison windows.</p>
      ) : (
        <div className="overflow-x-auto text-xs">
          <table
            aria-label="Recorded route performance"
            className="w-full border-collapse text-left"
          >
            <thead>
              <tr>
                <th scope="col">Route</th>
                <th scope="col">Baseline p95</th>
                <th scope="col">Target p95</th>
                <th scope="col">p95 change</th>
                {errors > 0 && <th scope="col">5xx responses</th>}
                {threshold !== undefined && (
                  <th scope="col">Slow requests (≥ {threshold.toLocaleString()} ms)</th>
                )}
              </tr>
            </thead>
            <tbody>
              {comparison.routes.slice(0, routeLimit).map((row) => (
                <PerformanceRow
                  key={row.route}
                  row={row}
                  minimum={snapshot.minimum_requests ?? rollout?.minimum_requests}
                  serverErrorMinimum={errors}
                  slowRequestThreshold={threshold}
                  slug={slug}
                  baselineScope={scope('baseline', row.route)}
                  targetScope={scope('target', row.route)}
                />
              ))}
            </tbody>
          </table>
          {routeLimit < comparison.routes.length && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setRouteLimit((limit) => limit + 20)}
            >
              Show more routes ({routeLimit} of {comparison.routes.length})
            </Button>
          )}
        </div>
      )}
      {snapshot.trace_breakdowns.map((trace) => (
        <details key={trace.route} className="space-y-2 rounded-md border border-border p-2">
          <summary className="cursor-pointer font-medium">
            Recorded trace breakdown · {trace.route}
          </summary>
          <ReleaseTraceEvidence
            slug={slug}
            trace={trace}
            baselineScope={scope('baseline', trace.route, trace.slow_request_threshold_ms)}
            targetScope={scope('target', trace.route, trace.slow_request_threshold_ms)}
          />
        </details>
      ))}
    </>
  );
}

function SnapshotLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status">{message}</p>
      <Button type="button" variant="outline" size="xs" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
