import { Pill, ResourceTable, type Column } from '@/components/dashboard/resource-table';
import {
  DEBUG_REQUEST_SAMPLE_LIMIT,
  useDebugRequests,
  useDebugRegressions,
  type DebugRequestFilters,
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
  type DebugSelection,
} from './debug-search';
import { Select } from '@/components/ui/field';
import { HelpTip } from './kit/help-tip';
import { windowWords } from './debug-words';
import { metricValue, utcLabel } from './analytics-data';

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
  const since = search.debugWindow ?? '1h';
  const filter = search.debugFilter ?? 'all';
  const fixedWindow =
    search.debugFrom && search.debugUntil
      ? { from: search.debugFrom, until: search.debugUntil }
      : undefined;
  const route = search.debugRequestRoute;
  const budget = search.debugBudgetMs;
  const scoped = Boolean(
    fixedWindow || route || search.debugMethod || search.debugDeployment || budget
  );
  const minLatency = Math.max(
    budget === undefined ? 0 : budget + 1,
    filter === 'slow' ? SLOW_MS : 0
  );
  const filters: DebugRequestFilters | undefined = scoped
    ? {
        ...fixedWindow,
        method: search.debugMethod,
        deployment_id: search.debugDeployment,
        ...(filter === 'failed' ? { min_status: 400 } : {}),
        ...(minLatency ? { min_latency_ms: minLatency } : {}),
        ...(filter === 'cold' ? { cold_boot: true } : {}),
      }
    : undefined;
  const { data, isPending, error, refetch } = useDebugRequests(slug, since, route, filters);
  const regressions = useDebugRegressions(filter === 'regressions' ? slug : '', since);
  const regressionError = filter === 'regressions' ? regressions.error : null;

  const rows: Row[] = (data?.requests ?? [])
    .filter((r) => {
      if (minLatency && (r.latency_ms === undefined || r.latency_ms < minLatency)) return false;
      if (filter === 'failed') return r.status !== undefined && r.status >= 400 && r.status < 600;
      if (filter === 'cold') return r.cold_boot === true;
      if (filter === 'regressions')
        return regressions.data?.regressions.some((item) => matchesRegression(r, item));
      return true;
    })
    .map((r, index) => ({
      id: r.id ?? `${r.received_at}-${index}`,
      requestId: r.id,
      route: r.route ?? '',
      method: r.method ?? '',
      status: r.status,
      latency: r.latency_ms,
      cold: r.cold_boot,
      received: r.received_at,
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

  return (
    <DebugGate error={error ?? regressionError}>
      <div className="flex flex-col gap-3">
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
              value={fixedWindow ? 'fixed' : since}
              onChange={(e) => {
                if (e.target.value !== 'fixed') {
                  onSelect({
                    debugWindow: e.target.value as typeof since,
                    debugFrom: undefined,
                    debugUntil: undefined,
                  });
                }
              }}
              className="h-8 w-auto min-w-0 rounded-md border border-border bg-background px-2 text-sm outline-none focus:border-brand/50"
            >
              {fixedWindow && <option value="fixed">Selected range</option>}
              {WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {WINDOW_LABELS[w]}
                </option>
              ))}
            </Select>
            <HelpTip label="About this list">
              Up to the {DEBUG_REQUEST_SAMPLE_LIMIT} most recent requests in the window. Failed
              means a 4xx or 5xx status; slow means 1,000 ms or more; routes that got worse are the
              ones with an open regression.
            </HelpTip>
          </div>
          {data &&
            (data.retention_clamped || (!fixedWindow && data.since && data.since !== since)) && (
              // The server clamps to the plan's retention. Say so rather than
              // labelling the table with a window it did not use.
              <span className="text-xs text-[color:var(--status-warning)]">
                {fixedWindow
                  ? 'The start of this range was shortened to your plan’s retention limit.'
                  : `Your plan keeps ${windowWords(data.since)}, so that is all this shows`}
              </span>
            )}
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <DebugRequestLookup onOpen={(request) => onSelect({ request })} />
            {(!fixedWindow || data) && (
              <DebugExport slug={slug} since={since} route={route} filters={filters} />
            )}
          </div>
        </div>

        {scoped && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {fixedWindow && (
              <span>
                {utcLabel(data?.window_start ?? fixedWindow.from, true)} –{' '}
                {utcLabel(data?.window_end ?? fixedWindow.until, true)} UTC
              </span>
            )}
            {(route || search.debugMethod) && (
              <>
                <span className="font-mono break-all">
                  {search.debugMethod &&
                    !route?.startsWith(`${search.debugMethod} `) &&
                    `${search.debugMethod} `}
                  {route}
                </span>
                <button
                  type="button"
                  className="text-brand underline"
                  onClick={() => onSelect({ debugRequestRoute: undefined, debugMethod: undefined })}
                >
                  Clear route filter
                </button>
              </>
            )}
            {search.debugDeployment && (
              <>
                <span className="font-mono" title={search.debugDeployment}>
                  Deployment {search.debugDeployment.slice(0, 8)}
                </span>
                <button
                  type="button"
                  className="text-brand underline"
                  onClick={() => onSelect({ debugDeployment: undefined })}
                >
                  Clear deployment filter
                </button>
              </>
            )}
            {budget !== undefined && (
              <>
                <span>Over {metricValue('p95', budget)}</span>
                <button
                  type="button"
                  className="text-brand underline"
                  onClick={() => onSelect({ debugBudgetMs: undefined })}
                >
                  Clear latency budget
                </button>
              </>
            )}
          </div>
        )}
        {scoped && data?.next_cursor && (
          <p className="text-xs text-muted-foreground">
            Showing the {DEBUG_REQUEST_SAMPLE_LIMIT} most recent matching retained rows.
          </p>
        )}

        <ResourceTable
          rows={rows}
          columns={columns}
          initialSort={{ key: 'received', dir: 'desc' }}
          searchKeys={['route', 'method']}
          searchPlaceholder="Filter by route or method…"
          query={search.debugQuery ?? ''}
          onQueryChange={(debugQuery) => onSelect({ debugQuery: debugQuery || undefined })}
          emptyMessage={
            data?.requests.length
              ? 'No requests match these filters in the loaded sample.'
              : scoped
                ? 'No retained requests match this range and filters.'
                : 'No requests in this window.'
          }
          filteredEmptyMessage="No requests match these filters in the loaded sample."
          minWidth="min-w-[760px]"
          loading={isPending || (filter === 'regressions' && regressions.isPending)}
          error={error ?? regressionError}
          onRetry={() => {
            void refetch();
            if (filter === 'regressions') void regressions.refetch();
          }}
          onRowClick={(r) => {
            // A collapsed bucket has no request to open evidence for.
            if (r.requestId) onSelect({ request: r.requestId });
          }}
        />
      </div>
    </DebugGate>
  );
}
