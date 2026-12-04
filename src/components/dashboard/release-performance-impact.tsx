import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/errors';
import {
  useCompareDeployments,
  useSavedPerformanceComparison,
  useSaveReleasePerformanceSnapshot,
} from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import { formatPercent } from '@/lib/usage-format';
import { DebugGate } from './debug-gate';
import {
  WINDOWS,
  isDebugLatencyThreshold,
  validateDebugRequestScope,
  type DebugRequestScope,
} from './debug-search';
import { InlinePhase, queryPhase } from './primitives';
import { ReleaseTraceBreakdown } from './release-trace-breakdown';
import { sameDeploymentId } from './release-page/panels';
import {
  samePerformanceInterval,
  savedPerformanceRequest,
  type PerformanceMode,
  type PerformanceSort,
  type SavedPerformance,
} from './release-page/performance-search';

type Comparison = components['schemas']['DebugCompareResponse'];
type BeforeAfterRequest = components['schemas']['DebugCompareBeforeAfterRequest'];
type EvidenceWindow = components['schemas']['DebugCompareWindow'];
type RolloutEvidence = NonNullable<Comparison['rollout_stage']>;
type RecordedStage = components['schemas']['DebugCompareRolloutStage'];
type RouteStats = Comparison['routes'][number];

const PERFORMANCE_WINDOWS = ['30m', ...WINDOWS];
const ROUTES_PER_PAGE = 20;
const MODES: Record<PerformanceMode, string> = {
  shared: 'Same window',
  cutover: 'Before/after cutover',
  manual: 'Manual windows',
  rollout: 'Compare during rollout',
};

export function ReleasePerformanceImpact({
  slug,
  baselineId,
  baselineLabel,
  targetId,
  targetLabel,
  saved,
  renderShare,
}: {
  slug: string;
  baselineId: string;
  baselineLabel: string;
  targetId: string;
  targetLabel: string;
  saved?: SavedPerformance;
  renderShare?: (performance: SavedPerformance) => ReactNode;
}) {
  const [replay, setReplay] = useState(saved);
  const [mode, setMode] = useState<PerformanceMode>(saved?.mode ?? 'shared');
  const [route, setRoute] = useState(saved?.route ?? '');
  const [sort, setSort] = useState<PerformanceSort>(saved?.sort ?? 'route');
  const section = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = section.current;
    if (replay && target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: 'start' });
    }
  }, [replay]);
  const [since, setSince] = useState('1h');
  const [windowEnd, setWindowEnd] = useState('');
  const [baselineEnd, setBaselineEnd] = useState('');
  const [targetEnd, setTargetEnd] = useState('');
  const [stageId, setStageId] = useState('');
  const [displayLimit, setDisplayLimit] = useState(ROUTES_PER_PAGE);
  const [traceSelection, setTraceSelection] = useState<{ key: string; route: string }>();
  const observedTraces = useRef<{
    key: string;
    responses: Record<string, Comparison>;
  } | null>(null);
  const saveSnapshot = useSaveReleasePerformanceSnapshot(slug, targetId);
  const traceTrigger = useRef<HTMLButtonElement>(null);
  const until = mode === 'shared' ? utcEnd(windowEnd) : undefined;
  const baselineUntil = mode === 'manual' ? utcEnd(baselineEnd) : undefined;
  const targetUntil = mode === 'manual' ? utcEnd(targetEnd) : undefined;
  const beforeAfter: BeforeAfterRequest | undefined =
    mode === 'shared' || mode === 'rollout'
      ? undefined
      : mode === 'cutover'
        ? {}
        : {
            baseline_until: baselineUntil,
            target_until: targetUntil,
          };
  const stageHistory = useCompareDeployments(slug);
  const options =
    matchesPair(stageHistory.data, baselineId, targetId) &&
    stageHistory.data.rollout_stage?.status === 'available'
      ? (stageHistory.data.rollout_stage.stages ?? [])
      : [];
  const selectedStage = options.find((stage) => stage.id === stageId) ?? options[0];
  const loadStages = () =>
    stageHistory.mutate({ source: baselineId, mirror: targetId, rollout_stage: { list: true } });
  const invalidSelection =
    (mode === 'shared' && !!windowEnd && !until) ||
    (mode === 'manual' && (!baselineUntil || !targetUntil)) ||
    (mode === 'rollout' && (!selectedStage || stageHistory.isPending));
  const compare = useCompareDeployments(slug);
  const savedRequest = replay && savedPerformanceRequest(baselineId, targetId, replay);
  const savedComparison = useSavedPerformanceComparison(slug, savedRequest);
  const request = compare.variables;
  const isSelection =
    !invalidSelection &&
    (mode === 'rollout'
      ? request?.rollout_stage?.id === selectedStage?.id
      : request?.since === since &&
        request.until === until &&
        !request.rollout_stage &&
        !!request.before_after === !!beforeAfter &&
        request.before_after?.baseline_until === baselineUntil &&
        request.before_after?.target_until === targetUntil);
  const error = replay ? savedComparison.error : isSelection ? compare.error : null;
  const pending = replay ? savedComparison.isPending : compare.isPending;
  const data = replay ? savedComparison.data : isSelection ? compare.data : undefined;
  const matched = matchesPair(data, baselineId, targetId) ? data : undefined;
  const serverErrorMinimum = matched?.server_error_min_requests ?? 0;
  const slowThreshold = matched?.slow_request_threshold_ms;
  const slowRequestThreshold = isDebugLatencyThreshold(slowThreshold) ? slowThreshold : undefined;
  const effectiveBeforeAfter = replay ? savedRequest?.before_after : beforeAfter;
  const effectiveStage = replay?.stageId ?? selectedStage?.id;
  let window =
    matched && !effectiveBeforeAfter && mode !== 'rollout'
      ? comparisonWindow(matched, replay ? undefined : until)
      : undefined;
  let windowPair =
    matched && effectiveBeforeAfter ? pairedWindows(matched, effectiveBeforeAfter) : undefined;
  let rollout =
    matched && mode === 'rollout' && effectiveStage
      ? rolloutEvidence(matched, effectiveStage)
      : undefined;
  if (replay) {
    const { baseline, target } = replay.windows;
    if (window && !samePerformanceInterval(window, baseline)) window = undefined;
    if (
      windowPair &&
      (!target ||
        !samePerformanceInterval(windowPair.baseline_window, baseline) ||
        !samePerformanceInterval(windowPair.target_window, target))
    )
      windowPair = undefined;
    if (rollout?.window && !samePerformanceInterval(rollout.window, baseline)) rollout = undefined;
  }
  const effectiveWindow = window ?? rollout?.window ?? windowPair?.baseline_window;
  const allRoutes =
    effectiveWindow && matched
      ? matched.routes.filter((row) => (row.source_count ?? 0) > 0 || (row.mirror_count ?? 0) > 0)
      : [];
  const rows = allRoutes.filter((row) => !route || row.route === route);
  if (sort !== 'route')
    sortPerformanceRoutes(rows, sort, rollout?.minimum_requests ?? 1, serverErrorMinimum);
  const performance = effectiveWindow && {
    mode,
    windows: {
      baseline: { start: effectiveWindow.start, end: effectiveWindow.end },
      ...(windowPair && {
        target: { start: windowPair.target_window.start, end: windowPair.target_window.end },
      }),
    },
    ...(rollout?.stage && { stageId: rollout.stage.id }),
    ...(route && { route }),
    ...(sort !== 'route' && { sort }),
  };
  const traceScopeKey = JSON.stringify([
    slug,
    baselineId,
    targetId,
    mode,
    performance?.windows,
    performance?.stageId,
    slowRequestThreshold,
  ]);
  const traceRoute =
    traceSelection?.key === traceScopeKey && rows.some((row) => row.route === traceSelection.route)
      ? traceSelection.route
      : undefined;
  const recordTrace = (response: Comparison) => {
    const route = response.trace_breakdown?.route;
    if (!route || !response.snapshot_proof) return;
    if (observedTraces.current?.key !== traceScopeKey) {
      observedTraces.current = { key: traceScopeKey, responses: {} };
    }
    observedTraces.current.responses[route] = response;
  };
  const canSaveSnapshot = Boolean(performance && matched?.snapshot_proof);
  const currentSave = saveSnapshot.variables?.comparison.snapshot_proof === matched?.snapshot_proof;
  const expired =
    replay && error instanceof ApiError && error.code === 'release_comparison_window_expired';

  return (
    <div
      id="release-performance"
      ref={section}
      tabIndex={replay ? -1 : undefined}
      className="space-y-3"
    >
      {replay ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span>Saved comparison · {MODES[mode]}</span>
          {replay.route && !effectiveWindow && <span className="font-mono">{replay.route}</span>}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setReplay(undefined);
              setSince(mode === 'shared' ? '1h' : '30m');
              if (mode === 'rollout') loadStages();
            }}
          >
            Choose another window
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (invalidSelection || compare.isPending) return;
            setDisplayLimit(ROUTES_PER_PAGE);
            compare.mutate({
              source: baselineId,
              mirror: targetId,
              ...(mode === 'rollout' && selectedStage
                ? { rollout_stage: { id: selectedStage.id } }
                : {
                    since,
                    ...(until && { until }),
                    ...(beforeAfter && { before_after: beforeAfter }),
                  }),
            });
          }}
        >
          <label className="flex flex-col gap-1 text-xs">
            Comparison mode
            <Select
              value={mode}
              onChange={(event) => {
                const next = event.target.value as PerformanceMode;
                setMode(next);
                setSince(next === 'shared' ? '1h' : '30m');
                if (next === 'rollout') loadStages();
              }}
            >
              {Object.entries(MODES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          {mode === 'rollout' ? (
            <label className="flex flex-col gap-1 text-xs">
              Rollout stage
              <Select
                value={selectedStage?.id ?? ''}
                onChange={(event) => setStageId(event.target.value)}
                disabled={options.length === 0 || stageHistory.isPending}
              >
                {options.length === 0 && <option value="">No stages loaded</option>}
                {options.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stageLabel(stage)} · {stage.started_at}
                  </option>
                ))}
              </Select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-xs">
              Window
              <Select value={since} onChange={(event) => setSince(event.target.value)}>
                {PERFORMANCE_WINDOWS.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {mode === 'shared' && (
            <WindowEnd
              label="Window end (UTC, optional)"
              value={windowEnd}
              onChange={setWindowEnd}
            />
          )}
          {mode === 'manual' && (
            <>
              <WindowEnd
                label="Baseline window end (UTC)"
                value={baselineEnd}
                onChange={setBaselineEnd}
              />
              <WindowEnd
                label="Target window end (UTC)"
                value={targetEnd}
                onChange={setTargetEnd}
              />
            </>
          )}
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={invalidSelection || compare.isPending}
          >
            Compare performance
          </Button>
        </form>
      )}
      {!replay && mode === 'rollout' && (
        <DebugGate error={stageHistory.error}>
          <InlinePhase
            phase={queryPhase({ error: stageHistory.error, loading: stageHistory.isPending })}
            error={stageHistory.error}
            loadingMessage="Reading recorded rollout stages…"
            onRetry={loadStages}
          />
          {stageHistory.isSuccess && options.length === 0 && (
            <p role="status" className="text-xs text-muted-foreground">
              No recorded rollout stages are available for this release pair.
            </p>
          )}
        </DebugGate>
      )}
      <DebugGate error={error}>
        {expired ? (
          <p role="status" className="text-xs text-muted-foreground">
            The saved comparison window is older than the available request history. Choose another
            window to compare.
          </p>
        ) : (
          (replay || isSelection) && (
            <InlinePhase
              phase={queryPhase({ error, loading: pending })}
              error={error}
              loadingMessage="Reading release performance…"
              onRetry={replay && error ? () => void savedComparison.refetch() : undefined}
            />
          )
        )}
        {!replay &&
          mode === 'cutover' &&
          error instanceof ApiError &&
          error.code === 'release_cutover_unavailable' && (
            <Button type="button" size="xs" variant="outline" onClick={() => setMode('manual')}>
              Choose manual windows
            </Button>
          )}
        {data && !window && !windowPair && !rollout && (
          <p role="status" className="text-xs text-muted-foreground">
            Performance data is unavailable for this comparison.
          </p>
        )}
        {rollout && (
          <div role="status" className="space-y-1 text-xs text-muted-foreground">
            {rollout.stage && <p>{stageLabel(rollout.stage)}</p>}
            {rollout.window && (
              <WindowSummary
                label="Stage comparison window (UTC)"
                window={rollout.window}
                rollout
              />
            )}
            {rollout.status !== 'available' && <p>{rolloutMessage(rollout)}</p>}
          </div>
        )}
        {effectiveWindow && (
          <div className="space-y-2 text-xs">
            {window && (
              <div role="status">
                <WindowSummary label="Window (UTC)" window={window} />
              </div>
            )}
            {windowPair && (
              <div role="status" className="space-y-1">
                {windowPair.cutover_at && (
                  <p className="break-words text-muted-foreground">
                    Recorded full traffic handoff (UTC){' '}
                    <time dateTime={windowPair.cutover_at}>{windowPair.cutover_at}</time>
                  </p>
                )}
                <WindowSummary label="Baseline window (UTC)" window={windowPair.baseline_window} />
                <WindowSummary label="Target window (UTC)" window={windowPair.target_window} />
              </div>
            )}
            {(allRoutes.length > 0 || route || (performance && renderShare) || canSaveSnapshot) && (
              <div className="flex flex-wrap items-end gap-3">
                {(allRoutes.length > 0 || route) && (
                  <>
                    <label className="flex min-w-0 flex-col gap-1 text-xs">
                      Route
                      <Select
                        value={route}
                        onChange={(event) => {
                          setRoute(event.target.value);
                          setDisplayLimit(ROUTES_PER_PAGE);
                        }}
                      >
                        <option value="">All routes</option>
                        {route && !allRoutes.some((row) => row.route === route) && (
                          <option value={route}>{route}</option>
                        )}
                        {allRoutes.map((row) => (
                          <option key={row.route} value={row.route}>
                            {row.route}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      Sort routes
                      <Select
                        value={sort}
                        onChange={(event) => {
                          setSort(event.target.value as PerformanceSort);
                          setDisplayLimit(ROUTES_PER_PAGE);
                        }}
                      >
                        <option value="route">Route name</option>
                        <option value="errors" disabled={serverErrorMinimum <= 0}>
                          Largest 5xx increase
                        </option>
                        <option value="latency">Largest p95 regression</option>
                      </Select>
                    </label>
                  </>
                )}
                {performance && renderShare?.(performance)}
                {canSaveSnapshot && matched && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={saveSnapshot.isPending}
                    onClick={() =>
                      saveSnapshot.mutate({
                        comparison: matched,
                        trace_comparisons:
                          observedTraces.current?.key === traceScopeKey
                            ? Object.values(observedTraces.current.responses)
                            : undefined,
                      })
                    }
                  >
                    {saveSnapshot.isPending ? 'Saving snapshot…' : 'Save to release history'}
                  </Button>
                )}
                {currentSave && saveSnapshot.isError && (
                  <p role="status">{saveSnapshot.error.message}</p>
                )}
                {currentSave && saveSnapshot.data && (
                  <Link
                    to="/dashboard/apps/$appSlug/releases/$deploymentId"
                    params={{ appSlug: slug, deploymentId: targetId }}
                    search={{
                      panel: 'performance-history',
                      performanceSnapshot: saveSnapshot.data.id,
                    }}
                    className="text-brand underline underline-offset-2"
                  >
                    Open saved snapshot
                  </Link>
                )}
              </div>
            )}
            {rows.length === 0 && route ? (
              <p>
                No retained requests for <span className="font-mono">{route}</span> in this
                comparison.
              </p>
            ) : rows.length === 0 && !rollout ? (
              <p>
                No retained samples for either release{' '}
                {window ? 'in this window' : 'in the selected windows'}.
              </p>
            ) : (
              rows.length > 0 && (
                <div className="overflow-x-auto">
                  <table
                    aria-label="Route performance"
                    className="w-full border-collapse text-left"
                  >
                    <thead className="text-muted-foreground">
                      <tr>
                        <th scope="col" className="py-1 pr-3">
                          Route
                        </th>
                        <th scope="col" className="py-1 pr-3">
                          {baselineLabel} · baseline p95
                        </th>
                        <th scope="col" className="py-1 pr-3">
                          {targetLabel} · target p95
                        </th>
                        <th scope="col" className="py-1 pr-3">
                          p95 change
                        </th>
                        {serverErrorMinimum > 0 && (
                          <th scope="col" className="py-1">
                            5xx responses
                          </th>
                        )}
                        {slowRequestThreshold !== undefined && (
                          <th scope="col" className="py-1 pl-3">
                            Slow requests (≥ {slowRequestThreshold.toLocaleString()} ms)
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {rows.slice(0, displayLimit).map((row) => (
                        <PerformanceRow
                          key={row.route}
                          row={row}
                          minimum={rollout?.minimum_requests}
                          serverErrorMinimum={serverErrorMinimum}
                          slowRequestThreshold={slowRequestThreshold}
                          onTraceBreakdown={(trigger) => {
                            traceTrigger.current = trigger;
                            setTraceSelection({ key: traceScopeKey, route: row.route });
                          }}
                          slug={slug}
                          baselineScope={validateDebugRequestScope({
                            deploymentId: baselineId,
                            route: row.route,
                            from: effectiveWindow.start,
                            until: effectiveWindow.end,
                            warmOnly: mode === 'rollout',
                          })}
                          targetScope={validateDebugRequestScope({
                            deploymentId: targetId,
                            route: row.route,
                            from: (windowPair?.target_window ?? effectiveWindow).start,
                            until: (windowPair?.target_window ?? effectiveWindow).end,
                            warmOnly: mode === 'rollout',
                          })}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
            {performance && traceRoute && slowRequestThreshold !== undefined && (
              <ReleaseTraceBreakdown
                key={JSON.stringify([traceScopeKey, traceRoute])}
                slug={slug}
                baselineId={baselineId}
                targetId={targetId}
                route={traceRoute}
                threshold={slowRequestThreshold}
                performance={performance}
                onObserved={recordTrace}
                onClose={() => {
                  setTraceSelection(undefined);
                  traceTrigger.current?.focus();
                }}
              />
            )}
            {displayLimit < rows.length && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => setDisplayLimit((limit) => limit + ROUTES_PER_PAGE)}
              >
                Show more routes ({displayLimit} of {rows.length})
              </Button>
            )}
          </div>
        )}
      </DebugGate>
    </div>
  );
}

function sortPerformanceRoutes(
  rows: RouteStats[],
  sort: Exclude<PerformanceSort, 'route'>,
  minimumLatency: number,
  minimumErrors: number
) {
  const score = (row: RouteStats): number => {
    const baseline = row.source_count ?? 0;
    const target = row.mirror_count ?? 0;
    if (sort === 'latency') {
      if (
        baseline >= minimumLatency &&
        target >= minimumLatency &&
        row.source_p95_ms != null &&
        row.mirror_p95_ms != null
      ) {
        return row.mirror_p95_ms - row.source_p95_ms;
      }
    } else if (minimumErrors > 0 && baseline >= minimumErrors && target >= minimumErrors) {
      const before = representedRequestRate(row.source_server_errors, baseline);
      const after = representedRequestRate(row.mirror_server_errors, target);
      if (before !== undefined && after !== undefined) return after - before;
    }
    return -Infinity;
  };
  rows.sort((a, b) => score(b) - score(a) || a.route.localeCompare(b.route));
}

function matchesPair(
  data: Comparison | undefined,
  baseline: string,
  target: string
): data is Comparison {
  return Boolean(
    data && sameDeploymentId(data.source, baseline) && sameDeploymentId(data.mirror, target)
  );
}

function comparisonWindow(data: Comparison, until?: string) {
  const { window_start: start, window_end: end, retention_clamped: retentionClamped } = data;
  if (
    !start ||
    !end ||
    typeof retentionClamped !== 'boolean' ||
    data.route_filter ||
    data.before_after ||
    data.rollout_stage
  )
    return;
  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  if (!(startTime < endTime) || (until && endTime !== Date.parse(until))) return;
  return { start, end, retention_clamped: retentionClamped };
}

function utcEnd(value: string): string | undefined {
  const timestamp = Date.parse(`${value}Z`);
  return value && Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
}

function WindowEnd({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      {label}
      <Input
        type="datetime-local"
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={(!!value && !utcEnd(value)) || undefined}
      />
    </label>
  );
}

function WindowSummary({
  label,
  window,
  rollout,
}: {
  label: string;
  window: EvidenceWindow;
  rollout?: boolean;
}) {
  return (
    <p className="break-words text-muted-foreground">
      {label} <time dateTime={window.start}>{window.start}</time> →{' '}
      <time dateTime={window.end}>{window.end}</time>
      {window.retention_clamped && ' · Plan retention shortened this window.'}
      {window.settling_clamped &&
        (rollout
          ? ' · Only settled minutes are shown.'
          : ' · Request data for the target is still arriving.')}
    </p>
  );
}

function pairedWindows(data: Comparison, requested: BeforeAfterRequest) {
  const view = data.before_after;
  if (!view?.baseline_window || !view.target_window || data.route_filter || data.rollout_stage)
    return;
  const before = view.baseline_window;
  const after = view.target_window;
  if (
    typeof before.retention_clamped !== 'boolean' ||
    typeof after.retention_clamped !== 'boolean' ||
    !(Date.parse(before.start) < Date.parse(before.end)) ||
    !(Date.parse(after.start) < Date.parse(after.end))
  )
    return;
  if (requested.baseline_until && requested.target_until) {
    return view.source === 'manual' &&
      !view.cutover_at &&
      Date.parse(before.end) === Date.parse(requested.baseline_until) &&
      Date.parse(after.end) === Date.parse(requested.target_until)
      ? view
      : undefined;
  }
  const boundary = Date.parse(view.cutover_at ?? '');
  if (
    view.source === 'recorded_handoff' &&
    Date.parse(before.end) <= boundary &&
    boundary <= Date.parse(after.start)
  )
    return view;
}

function stageLabel(stage: RecordedStage) {
  return `Stage ${stage.step} · ${stage.target_traffic_percent}% canary`;
}

function rolloutEvidence(data: Comparison, stageId: string): RolloutEvidence | undefined {
  const view = data.rollout_stage;
  if (!view || data.before_after || data.route_filter || (view.stage && view.stage.id !== stageId))
    return;
  if (!view.stage && view.status !== 'stage_unavailable' && view.status !== 'history_unavailable')
    return;
  if (view.status === 'available' || view.status === 'insufficient_samples') {
    const stage = view.stage;
    const window = view.window;
    if (!stage || !window || !view.minimum_requests || view.minimum_requests <= 0) return;
    const start = Date.parse(window.start);
    const end = Date.parse(window.end);
    if (
      !(start < end && start >= Date.parse(stage.started_at)) ||
      (stage.ended_at && !(end <= Date.parse(stage.ended_at)))
    )
      return;
  }
  return view;
}

function rolloutMessage(view: RolloutEvidence) {
  switch (view.status) {
    case 'insufficient_samples':
      return `A p95 change needs at least ${view.minimum_requests} requests per release on the same route.`;
    case 'settling':
      return 'Rollout request data is still arriving. Compare again once a complete minute is available.';
    case 'no_complete_minutes':
      return 'The stage ended before a complete minute of request data was available.';
    case 'outside_retention':
      return 'This stage is older than the available request history.';
    default:
      return 'The selected rollout stage could not be verified for this release pair.';
  }
}

export function PerformanceRow({
  row,
  minimum = 1,
  serverErrorMinimum,
  slowRequestThreshold,
  onTraceBreakdown,
  slug,
  baselineScope,
  targetScope,
}: {
  row: Comparison['routes'][number];
  minimum?: number;
  serverErrorMinimum: number;
  slowRequestThreshold?: number;
  onTraceBreakdown?: (trigger: HTMLButtonElement) => void;
  slug: string;
  baselineScope?: DebugRequestScope;
  targetScope?: DebugRequestScope;
}) {
  const baselineCount = Math.max(0, row.source_count ?? 0);
  const targetCount = Math.max(0, row.mirror_count ?? 0);
  const baseline = baselineCount >= minimum ? row.source_p95_ms : null;
  const target = targetCount >= minimum ? row.mirror_p95_ms : null;
  const delta = baseline != null && target != null ? target - baseline : null;
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-1 pr-3 font-mono font-normal [overflow-wrap:anywhere]">
        {row.route}
      </th>
      <td className="whitespace-nowrap py-1 pr-3">{sample(baselineCount, baseline)}</td>
      <td className="whitespace-nowrap py-1 pr-3">{sample(targetCount, target)}</td>
      <td className="py-1 pr-3">
        {baselineCount === 0
          ? 'Missing baseline samples'
          : targetCount === 0
            ? 'Missing target samples'
            : baselineCount < minimum || targetCount < minimum
              ? 'Insufficient samples'
              : delta == null
                ? 'p95 unavailable'
                : `${delta > 0 ? '+' : ''}${delta} ms`}
      </td>
      {serverErrorMinimum > 0 && (
        <ServerErrorComparison
          row={row}
          baselineCount={baselineCount}
          targetCount={targetCount}
          minimum={serverErrorMinimum}
          slug={slug}
          baselineScope={baselineScope}
          targetScope={targetScope}
        />
      )}
      {slowRequestThreshold !== undefined && (
        <SlowRequestComparison
          row={row}
          baselineCount={baselineCount}
          targetCount={targetCount}
          threshold={slowRequestThreshold}
          onTraceBreakdown={onTraceBreakdown}
          slug={slug}
          baselineScope={baselineScope}
          targetScope={targetScope}
        />
      )}
    </tr>
  );
}

function sample(count: number, p95?: number | null): string {
  return `${p95 == null ? '—' : `${p95} ms`} · ${count} requests`;
}

function ServerErrorComparison({
  row,
  baselineCount,
  targetCount,
  minimum,
  slug,
  baselineScope,
  targetScope,
}: {
  row: Comparison['routes'][number];
  baselineCount: number;
  targetCount: number;
  minimum: number;
  slug: string;
  baselineScope?: DebugRequestScope;
  targetScope?: DebugRequestScope;
}) {
  const baselineRate = representedRequestRate(row.source_server_errors, baselineCount);
  const targetRate = representedRequestRate(row.mirror_server_errors, targetCount);
  let change: string;
  if (baselineCount === 0 || targetCount === 0) {
    change = baselineCount === 0 ? 'No baseline requests recorded' : 'No target requests recorded';
  } else if (baselineRate == null || targetRate == null) {
    change = '5xx rate change unavailable';
  } else if (baselineCount < minimum || targetCount < minimum) {
    change = `Low samples · need ${minimum} requests per release`;
  } else {
    const delta = targetRate - baselineRate;
    change =
      delta !== 0 && Math.abs(delta) < 0.005
        ? `<0.01 pp ${delta < 0 ? 'decrease' : 'increase'}`
        : `${delta > 0 ? '+' : ''}${delta.toFixed(2)} pp`;
  }

  return (
    <td className="py-1">
      <RequestShares
        baseline={requestShareLabel(row.source_server_errors, baselineCount, baselineRate)}
        target={requestShareLabel(row.mirror_server_errors, targetCount, targetRate)}
      />
      <span className="text-muted-foreground">{change}</span>
      <div className="flex flex-wrap gap-x-2">
        {baselineRate != null && baselineScope && (
          <RequestEvidenceLink slug={slug} label="Baseline 5xx" scope={baselineScope} />
        )}
        {targetRate != null && targetScope && (
          <RequestEvidenceLink slug={slug} label="Target 5xx" scope={targetScope} />
        )}
      </div>
    </td>
  );
}

function SlowRequestComparison({
  row,
  baselineCount,
  targetCount,
  threshold,
  onTraceBreakdown,
  slug,
  baselineScope,
  targetScope,
}: {
  row: Comparison['routes'][number];
  baselineCount: number;
  targetCount: number;
  threshold: number;
  onTraceBreakdown?: (trigger: HTMLButtonElement) => void;
  slug: string;
  baselineScope?: DebugRequestScope;
  targetScope?: DebugRequestScope;
}) {
  const baselineRate = representedRequestRate(row.source_slow_requests, baselineCount);
  const targetRate = representedRequestRate(row.mirror_slow_requests, targetCount);
  return (
    <td className="py-1 pl-3">
      <RequestShares
        baseline={requestShareLabel(row.source_slow_requests, baselineCount, baselineRate)}
        target={requestShareLabel(row.mirror_slow_requests, targetCount, targetRate)}
      />
      <div className="flex flex-wrap gap-x-2">
        {baselineRate != null && baselineScope && (
          <RequestEvidenceLink
            slug={slug}
            label="Baseline slow requests"
            scope={{ ...baselineScope, minLatencyMs: threshold }}
          />
        )}
        {targetRate != null && targetScope && (
          <RequestEvidenceLink
            slug={slug}
            label="Target slow requests"
            scope={{ ...targetScope, minLatencyMs: threshold }}
          />
        )}
        {onTraceBreakdown &&
          ((baselineRate ?? 0) > 0 || (targetRate ?? 0) > 0) &&
          baselineScope &&
          targetScope && (
            <button
              type="button"
              aria-label={`Trace breakdown for ${row.route}`}
              onClick={(event) => onTraceBreakdown(event.currentTarget)}
              className="text-brand underline underline-offset-2"
            >
              Trace breakdown
            </button>
          )}
      </div>
    </td>
  );
}

function RequestShares({ baseline, target }: { baseline: string; target: string }) {
  return (
    <div className="flex flex-wrap gap-x-1">
      <span className="whitespace-nowrap">
        <span className="sr-only">Baseline </span>
        {baseline}
      </span>
      <span aria-hidden="true">→</span>
      <span className="whitespace-nowrap">
        <span className="sr-only">Target </span>
        {target}
      </span>
    </div>
  );
}

function RequestEvidenceLink({
  slug,
  label,
  scope,
}: {
  slug: string;
  label: string;
  scope: DebugRequestScope;
}) {
  return (
    <Link
      to="/dashboard/apps/$appSlug"
      params={{ appSlug: slug }}
      search={{ tab: 'Debugger', debugView: 'requests', debugRequestScope: scope }}
      className="text-brand underline underline-offset-2"
      aria-label={`${label} for ${scope.route}`}
    >
      {label}
    </Link>
  );
}

function representedRequestRate(count: number | undefined, requests: number): number | undefined {
  if (count == null || !Number.isInteger(count) || count < 0 || requests <= 0 || count > requests)
    return undefined;
  return (count / requests) * 100;
}

function requestShareLabel(count: number | undefined, requests: number, rate: number | undefined) {
  return count == null || rate == null
    ? '—'
    : `${count.toLocaleString()}/${requests.toLocaleString()} (${formatPercent(rate)})`;
}
