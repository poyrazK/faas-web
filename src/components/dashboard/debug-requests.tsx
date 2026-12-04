import { Pill, ResourceTable, type Column } from '@/components/dashboard/resource-table';
import {
  DEBUG_REQUEST_SAMPLE_LIMIT,
  useDebugRequests,
  useDebugRegressions,
  useScopedDebugRequests,
} from '@/lib/api/queries';
import { formatRelative } from '@/lib/mock-data';
import { DebugGate } from './debug-gate';
import { DebugExport } from './debug-export';
import { DebugRequestLookup } from './debug-request-lookup';
import {
  WINDOWS,
  QUICK_FILTERS,
  SLOW_MS,
  WINDOW_LABELS,
  matchesRegression,
  type DebugRequestScope,
  type DebugSelection,
} from './debug-search';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import type { components } from '@/lib/api/schema';
import { sameDeploymentId } from './release-page/panels';
import { samePerformanceInterval } from './release-page/performance-search';
import { HelpTip } from './kit/help-tip';
import { windowWords } from './debug-words';

/**
 * One row per gateway-served request (ADR-127 PR-A).
 *
 * `route` is the template, not the expanded URL, so two requests to
 * /orders/1 and /orders/2 aggregate rather than filling the table — that is
 * the API's choice and the column header says so.
 *
 * `cold_boot` gets its own column because it is the platform's signature
 * cost: a slow request that woke the app is a different problem from a slow
 * request that did not, and the number alone cannot tell them apart.
 */

/**
 * Only `received_at` and `cold_boot` are guaranteed: a row can be a collapsed
 * latency bucket rather than one request, so it may carry no request id, no
 * status, and only a bucket bound for latency. Missing values render as "—"
 * and never count toward a filter they cannot satisfy.
 */
interface Row {
  id: string;
  requestId?: string;
  route: string;
  method: string;
  status?: number;
  latency?: number;
  cold: boolean;
  received: string;
  count: number;
  deployment?: string;
  trace: string;
}

/** Only windows the plan actually retains — the server clamps silently. */
export { WINDOWS } from './debug-search';

function statusColor(status: number): string {
  if (status >= 500) return 'var(--status-critical)';
  if (status >= 400) return 'var(--status-warning)';
  return 'var(--status-good)';
}

export function DebugRequests({ slug, search, onSelect }: { slug: string } & DebugSelection) {
  const scope = search.debugRequestScope;
  const minLatencyMs = scope?.minLatencyMs;
  const scopedRequestLabel = minLatencyMs ? 'slow requests' : '5xx requests';
  const since = search.debugWindow ?? '1h';
  const filter = scope ? 'all' : (search.debugFilter ?? 'all');
  const { data, isPending, error, refetch } = useDebugRequests(scope ? '' : slug, since);
  const scoped = useScopedDebugRequests(
    slug,
    scope && {
      deployment_id: scope.deploymentId,
      route: scope.route,
      from: scope.from,
      until: scope.until,
      ...(minLatencyMs ? { min_latency_ms: minLatencyMs } : { min_status: 500 }),
      exact_route: true,
      ...(scope.warmOnly && { warm_only: true }),
    }
  );
  const regressions = useDebugRegressions(filter === 'regressions' ? slug : '', since);
  const regressionError = filter === 'regressions' ? regressions.error : null;
  const failure = scope
    ? scoped.isFetchNextPageError
      ? null
      : scoped.error
    : (error ?? regressionError);
  const pages = scoped.data?.pages;
  const scopeIssue = scope && pages && requestScopeIssue(scope, pages);
  const requests = scope
    ? scopeIssue
      ? []
      : (pages?.flatMap((page) => page.requests) ?? [])
    : (data?.requests ?? []);
  const loading = scope
    ? scoped.isPending
    : isPending || (filter === 'regressions' && regressions.isPending);

  const rows: Row[] = requests
    .filter((r) => {
      if (filter === 'failed') return r.status !== undefined && r.status >= 400 && r.status < 600;
      if (filter === 'slow') return r.latency_ms !== undefined && r.latency_ms >= SLOW_MS;
      if (filter === 'cold') return r.cold_boot === true;
      if (filter === 'regressions')
        return regressions.data?.regressions.some((item) => matchesRegression(r, item));
      return true;
    })
    .map((r, index) => ({
      id: r.id ?? `${r.received_at}-${index}`,
      requestId:
        scope && ((r.count ?? 1) !== 1 || r.evidence_status === 'summary_only') ? undefined : r.id,
      route: r.route ?? '',
      method: r.method ?? '',
      status: r.status,
      latency: r.latency_ms,
      cold: r.cold_boot,
      received: r.received_at,
      count: r.count ?? 1,
      deployment: r.deployment_id,
      trace: r.trace_id ?? '',
    }));

  const columns: Column<Row>[] = [
    {
      key: 'method',
      label: 'Method',
      width: 'w-24',
      render: (r) => <span className="font-mono text-xs">{r.method}</span>,
    },
    {
      key: 'route',
      label: 'Route template',
      render: (r) => <span className="font-mono text-xs">{r.route}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 'w-24',
      render: (r) =>
        r.status === undefined ? (
          <span className="text-xs text-muted-foreground" title="No status was recorded">
            —
          </span>
        ) : (
          <Pill label={String(r.status)} color={statusColor(r.status)} />
        ),
    },
    {
      key: 'latency',
      label: 'Latency',
      numeric: true,
      width: 'w-28',
      render: (r) =>
        r.latency === undefined ? (
          <span className="text-xs text-muted-foreground" title="No latency was recorded">
            —
          </span>
        ) : (
          <span className="[font-variant-numeric:tabular-nums]">{r.latency} ms</span>
        ),
    },
    {
      key: 'cold',
      label: 'Cold',
      width: 'w-20',
      render: (r) =>
        r.cold ? (
          <Pill label="wake" color="var(--status-serious)" />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'received',
      label: 'When',
      numeric: true,
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {formatRelative(Date.parse(r.received) || 0)}
        </span>
      ),
    },
  ];

  if (scope) {
    columns.push({
      key: 'requestId',
      label: 'Data availability',
      render: (row) =>
        row.requestId ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label={`View request ${row.requestId}`}
            onClick={() => onSelect({ request: row.requestId })}
          >
            View request
          </Button>
        ) : (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {row.count.toLocaleString()} {row.count === 1 ? 'request' : 'requests'} · Summary
          </span>
        ),
    });
  }

  return (
    <DebugGate error={failure}>
      <div className="flex flex-col gap-3">
        {scope ? (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1 text-xs">
              <p className="font-medium">
                {minLatencyMs
                  ? `Slow requests (≥ ${minLatencyMs.toLocaleString()} ms)`
                  : '5xx requests'}{' '}
                · <span className="font-mono [overflow-wrap:anywhere]">{scope.route}</span>
              </p>
              <p className="break-all text-muted-foreground">
                Deployment <span className="font-mono">{scope.deploymentId}</span>
                {scope.warmOnly && ' · Warm rollout requests'}
              </p>
              <p className="break-words text-muted-foreground">
                Window (UTC) <time dateTime={scope.from}>{scope.from}</time> →{' '}
                <time dateTime={scope.until}>{scope.until}</time>
              </p>
              {minLatencyMs && (
                <p className="text-muted-foreground">
                  Grouped rows use the recorded latency bucket’s upper bound.
                </p>
              )}
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() =>
                onSelect({
                  debugRequestScope: undefined,
                  debugFilter: undefined,
                  debugQuery: undefined,
                  request: undefined,
                })
              }
            >
              Clear comparison filters
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <Select
                aria-label="Quick filter"
                value={filter}
                onChange={(e) => onSelect({ debugFilter: e.target.value as typeof filter })}
                className="h-8 w-auto min-w-0 rounded-md border border-border bg-background px-2 text-sm"
              >
                {QUICK_FILTERS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Window"
                value={since}
                onChange={(e) => onSelect({ debugWindow: e.target.value as typeof since })}
                className="h-8 w-auto min-w-0 rounded-md border border-border bg-background px-2 text-sm outline-none focus:border-brand/50"
              >
                {WINDOWS.map((w) => (
                  <option key={w} value={w}>
                    {WINDOW_LABELS[w]}
                  </option>
                ))}
              </Select>
              <HelpTip label="About this list">
                Up to the {DEBUG_REQUEST_SAMPLE_LIMIT} most recent requests in the window. Failed
                means a 4xx or 5xx status; slow means 1,000 ms or more; routes that got worse are
                the ones with an open regression.
              </HelpTip>
            </div>
            {data?.since && data.since !== since && (
              // The server clamps to the plan's retention. Say so rather than
              // labelling the table with a window it did not use.
              <span className="text-xs text-[color:var(--status-warning)]">
                Your plan keeps {windowWords(data.since)}, so that is all this shows
              </span>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-1">
              <DebugRequestLookup onOpen={(request) => onSelect({ request })} />
              <DebugExport slug={slug} since={since} />
            </div>
          </div>
        )}

        {scopeIssue ? (
          <p role="status" className="text-sm text-muted-foreground">
            {scopeIssue}
          </p>
        ) : (
          <ResourceTable
            rows={rows}
            columns={columns}
            initialSort={{ key: 'received', dir: 'desc' }}
            searchKeys={['route', 'method']}
            searchPlaceholder="Filter by route or method…"
            query={search.debugQuery ?? ''}
            onQueryChange={(debugQuery) => onSelect({ debugQuery: debugQuery || undefined })}
            emptyMessage={
              scope
                ? `No retained ${scopedRequestLabel} in this comparison window.`
                : requests.length
                  ? 'No requests match these filters in the loaded sample.'
                  : 'No requests in this window.'
            }
            filteredEmptyMessage="No requests match these filters in the loaded sample."
            minWidth="min-w-[760px]"
            loading={loading}
            error={failure}
            onRetry={() => {
              if (scope) void scoped.refetch();
              else {
                void refetch();
                if (filter === 'regressions') void regressions.refetch();
              }
            }}
            onRowClick={
              scope
                ? undefined
                : (row) => {
                    if (row.requestId) onSelect({ request: row.requestId });
                  }
            }
          />
        )}
        {scope && !scopeIssue && scoped.hasNextPage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={scoped.isFetchingNextPage}
              onClick={() => void scoped.fetchNextPage()}
            >
              {scoped.isFetchingNextPage ? 'Loading requests…' : `Load more ${scopedRequestLabel}`}
            </Button>
            {scoped.isFetchNextPageError && (
              <span role="status" className="text-xs text-muted-foreground">
                More requests could not be loaded.
              </span>
            )}
          </div>
        )}
      </div>
    </DebugGate>
  );
}

function requestScopeIssue(
  scope: DebugRequestScope,
  pages: components['schemas']['DebugTelemetryListResponse'][]
) {
  for (const page of pages) {
    if (page.retention_clamped)
      return 'Part of the comparison window is older than the available request history.';
    const filters = page.filters;
    if (
      !samePerformanceInterval(
        { start: page.window_start, end: page.window_end },
        { start: scope.from, end: scope.until }
      ) ||
      !sameDeploymentId(filters?.deployment_id, scope.deploymentId) ||
      filters?.route !== scope.route ||
      filters.exact_route !== true ||
      filters.min_status !== (scope.minLatencyMs ? undefined : 500) ||
      filters.min_latency_ms !== scope.minLatencyMs ||
      Boolean(filters.warm_only) !== Boolean(scope.warmOnly)
    ) {
      return 'The debugger could not verify the exact request filters and window.';
    }
  }
}
