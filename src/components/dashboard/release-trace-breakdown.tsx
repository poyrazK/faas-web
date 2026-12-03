import { useEffect, useId, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useSavedPerformanceComparison } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import type { DebugRequestScope } from './debug-search';
import { sameDeploymentId } from './release-page/panels';
import {
  samePerformanceInterval,
  savedPerformanceRequest,
  type SavedPerformance,
} from './release-page/performance-search';

type Comparison = components['schemas']['DebugCompareResponse'];
type Coverage = components['schemas']['DebugCompareTraceCoverage'];
type Occurrences = components['schemas']['DebugCompareTraceOccurrences'];
type Pattern = components['schemas']['DebugCompareTracePattern'];

const labels: Record<Pattern['kind'], string> = {
  postgresql: 'Postgres',
  other_database: 'Other database',
  outbound_http: 'Outbound HTTP',
};

export function ReleaseTraceBreakdown({
  slug,
  baselineId,
  targetId,
  route,
  threshold,
  performance,
  onObserved,
  onClose,
}: {
  slug: string;
  baselineId: string;
  targetId: string;
  route: string;
  threshold: number;
  performance: SavedPerformance;
  onObserved?: (comparison: Comparison) => void;
  onClose: () => void;
}) {
  const query = useSavedPerformanceComparison(slug, {
    ...savedPerformanceRequest(baselineId, targetId, performance),
    route,
    trace_breakdown: true,
  });
  const title = useId();
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const result = query.data;
  const trace = result?.trace_breakdown;
  const verified =
    result &&
    trace &&
    sameDeploymentId(result.source, baselineId) &&
    sameDeploymentId(result.mirror, targetId) &&
    result.route_filter === route &&
    trace.route === route &&
    result.slow_request_threshold_ms === threshold &&
    trace.slow_request_threshold_ms === threshold &&
    matchesTraceWindows(result, performance);
  useEffect(() => {
    if (verified && result && query.isSuccess) onObserved?.(result);
  }, [onObserved, query.isSuccess, result, verified]);
  const scope = (
    deploymentId: string,
    window: SavedPerformance['windows']['baseline']
  ): DebugRequestScope => ({
    deploymentId,
    route,
    from: window.start,
    until: window.end,
    minLatencyMs: threshold,
    ...(performance.mode === 'rollout' && { warmOnly: true }),
  });

  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-labelledby={title}
      className="space-y-2 rounded-md border border-border p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={title} className="font-medium [overflow-wrap:anywhere]">
          Trace breakdown · {route}
        </h3>
        <Button type="button" size="xs" variant="outline" onClick={onClose}>
          Close breakdown
        </Button>
      </div>
      {query.isPending ? (
        <p role="status">Reading retained traces…</p>
      ) : query.isError ? (
        <div className="flex items-center gap-2">
          <p role="status">{query.error.message}</p>
          <Button type="button" size="xs" variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : verified && trace ? (
        <ReleaseTraceEvidence
          slug={slug}
          trace={trace}
          baselineScope={scope(baselineId, performance.windows.baseline)}
          targetScope={scope(targetId, performance.windows.target ?? performance.windows.baseline)}
        />
      ) : (
        <p role="status" className="text-muted-foreground">
          Trace breakdown is unavailable for these comparison windows.
        </p>
      )}
    </section>
  );
}

export function ReleaseTraceEvidence({
  slug,
  trace,
  baselineScope,
  targetScope,
}: {
  slug: string;
  trace: components['schemas']['DebugCompareTraceBreakdown'];
  baselineScope?: DebugRequestScope;
  targetScope?: DebugRequestScope;
}) {
  return (
    <>
      <p className="text-muted-foreground">
        Up to {trace.sample_limit} newest individually retained requests per release, recorded at ≥{' '}
        {trace.slow_request_threshold_ms.toLocaleString()} ms.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <TraceCoverage label="Baseline" coverage={trace.baseline} />
        <TraceCoverage label="Target" coverage={trace.target} />
      </div>
      {trace.patterns.length === 0 ? (
        <p role="status" className="text-muted-foreground">
          {trace.baseline.usable_traces + trace.target.usable_traces === 0
            ? 'No usable critical paths in this sample.'
            : 'No database or outbound HTTP patterns on the sampled critical paths.'}
        </p>
      ) : (
        <table aria-label="Critical path patterns" className="w-full text-left">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col">On the recorded critical path</th>
              <th scope="col">Baseline</th>
              <th scope="col">Target</th>
            </tr>
          </thead>
          <tbody>
            {trace.patterns.map((pattern) => (
              <tr key={pattern.kind} className="border-t border-border">
                <th scope="row" className="py-1 pr-2 font-medium">
                  {labels[pattern.kind]}
                </th>
                {(['baseline', 'target'] as const).map((side) => {
                  const scope = side === 'baseline' ? baselineScope : targetScope;
                  return (
                    <TracePatternCell
                      key={side}
                      label={`View ${side} ${labels[pattern.kind]} example`}
                      occurrences={pattern[side]}
                      usable={trace[side].usable_traces}
                      slug={slug}
                      scope={scope}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function matchesTraceWindows(result: Comparison, performance: SavedPerformance) {
  const expected = performance.windows;
  if (performance.mode === 'rollout') {
    return Boolean(
      !result.before_after &&
      result.rollout_stage?.stage?.id === performance.stageId &&
      result.rollout_stage?.window &&
      !result.rollout_stage.window.retention_clamped &&
      samePerformanceInterval(result.rollout_stage.window, expected.baseline)
    );
  }
  if (result.rollout_stage) return false;
  if (performance.mode === 'manual' || performance.mode === 'cutover') {
    const pair = result.before_after;
    return Boolean(
      pair?.source === (performance.mode === 'manual' ? 'manual' : 'recorded_handoff') &&
      pair.baseline_window &&
      pair.target_window &&
      !pair.baseline_window.retention_clamped &&
      !pair.target_window.retention_clamped &&
      expected.target &&
      samePerformanceInterval(pair.baseline_window, expected.baseline) &&
      samePerformanceInterval(pair.target_window, expected.target)
    );
  }
  return Boolean(
    !result.before_after &&
    !result.retention_clamped &&
    result.window_start &&
    result.window_end &&
    samePerformanceInterval(
      { start: result.window_start, end: result.window_end },
      expected.baseline
    )
  );
}

function TraceCoverage({ label, coverage }: { label: string; coverage: Coverage }) {
  return (
    <p>
      <span className="font-medium">{label}</span> · {coverage.usable_traces} usable traces /{' '}
      {coverage.inspected_requests} inspected
      <span className="block text-muted-foreground">
        {coverage.retained_slow_requests.toLocaleString()} retained slow requests
        {coverage.sample_truncated && ' · Sample capped'}
      </span>
    </p>
  );
}

function TracePatternCell({
  label,
  occurrences,
  usable,
  slug,
  scope,
}: {
  label: string;
  occurrences: Occurrences;
  usable: number;
  slug: string;
  scope?: DebugRequestScope;
}) {
  return (
    <td className="py-1 pr-2">
      {usable > 0 ? `${occurrences.traces}/${usable} traces` : '—'}
      {usable > 0 && occurrences.traces > 0 && occurrences.example_request_id && scope && (
        <Link
          className="block text-brand underline underline-offset-2"
          to="/dashboard/apps/$appSlug"
          params={{ appSlug: slug }}
          search={{
            tab: 'Debugger',
            debugView: 'requests',
            request: occurrences.example_request_id,
            debugRequestScope: scope,
          }}
          aria-label={label}
        >
          View example
        </Link>
      )}
    </td>
  );
}
