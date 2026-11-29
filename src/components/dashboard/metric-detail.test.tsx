import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { withRouter } from '@/test/router';
import MetricDetail from './metric-detail';
import type { MetricDetailRequest } from './metric-detail-search';

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
  series: vi.fn(),
  slo: vi.fn(),
  rollup: vi.fn(),
  instances: vi.fn(),
  apps: vi.fn(),
  usage: vi.fn(),
  retry: vi.fn(),
  releaseActivity: vi.fn(),
  executionPaths: vi.fn(),
  releaseDecisions: vi.fn(),
  routeInvestigation: vi.fn(),
}));
const scope = vi.hoisted(() => ({
  current: { project: null, label: '', appSlugs: null, settled: true, choices: [] } as {
    project: string | null;
    label: string;
    appSlugs: Set<string> | null;
    settled: boolean;
    choices: never[];
  },
}));
vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => scope.current,
}));
vi.mock('@/lib/api/queries', () => ({
  useAppAnalytics: mocks.summary,
  useAppAnalyticsTimeseries: mocks.series,
  useAccountSlo: mocks.slo,
  useAppsMetrics: mocks.rollup,
  useInstances: mocks.instances,
  useApps: mocks.apps,
}));
vi.mock('@/lib/api/org-billing', () => ({ useWorkspaceUsageSummary: mocks.usage }));
vi.mock('@/lib/api/release-analytics', () => ({
  useAppReleaseActivity: mocks.releaseActivity,
  useReleaseDecisions: mocks.releaseDecisions,
  useRouteLatencyInvestigation: mocks.routeInvestigation,
}));

vi.mock('@/lib/api/execution-analytics', () => ({
  useAppExecutionPaths: mocks.executionPaths,
}));

const point = {
  start: '2026-11-02T00:00:00Z',
  requests: 100,
  error_requests: 5,
  error_rate_pct: 5,
  cold_boots: 2,
  p50_ms: 10,
  p95_ms: 50,
  p99_ms: 90,
};
/** 24 complete hours: 40 an hour, then 80 an hour, busiest at 20:00. */
const day = Array.from({ length: 24 }, (_, h) => ({
  ...point,
  start: `2026-11-02T${String(h).padStart(2, '0')}:00:00Z`,
  requests: h === 20 ? 172 : h < 12 ? 40 : 80,
  error_requests: 0,
  error_rate_pct: 0,
}));
const summary = {
  ...point,
  from: point.start,
  until: '2026-11-03T00:00:00Z',
  groups: [
    { ...point, value: '/orders', method: 'GET', requests: 75 },
    { ...point, value: '/health', method: 'GET', requests: 25 },
  ],
  groups_limit: 50,
  groups_truncated: false,
};
const request: MetricDetailRequest = { metric: 'requests', app: 'api', since: '24h' };
const ready = (data: unknown) => ({
  data,
  error: null,
  isPending: false,
  isSuccess: true,
  refetch: mocks.retry,
});

async function show(ui: React.ReactNode) {
  const view = render(withRouter(ui));
  await screen.findByRole('group', { name: 'Time window' });
  return view;
}

beforeEach(() => {
  vi.clearAllMocks();
  scope.current = { project: null, label: '', appSlugs: null, settled: true, choices: [] };
  mocks.summary.mockReturnValue(ready(summary));
  mocks.series.mockReturnValue(ready({ ...summary, points: [point] }));
  mocks.releaseActivity.mockReturnValue(ready(undefined));
  mocks.executionPaths.mockReturnValue(ready(undefined));
});

it('opens a nearby rollout from a warm-request spike and preserves the route in comparison links', async () => {
  const canary = '11111111-1111-1111-1111-111111111111';
  const stable = '22222222-2222-2222-2222-222222222222';
  const from = '2026-11-02T10:05:00Z';
  const until = '2026-11-02T10:06:00Z';
  const at = '2026-11-02T10:07:00Z';
  const decoded = {
    start: from,
    end: until,
    stable: { requests: 200, server_errors: 1, error_rate: 0.005, p95_latency_ms: 110 },
    candidate: { requests: 75, server_errors: 6, error_rate: 0.08, p95_latency_ms: 410 },
  };
  const spikeFrom = '2026-11-02T10:00:00.000Z';
  const spikeUntil = '2026-11-02T11:00:00.000Z';
  mocks.series.mockReturnValue(
    ready({
      ...summary,
      points: day.map((bucket, hour) => (hour === 10 ? { ...bucket, p95_ms: 620 } : bucket)),
    })
  );
  mocks.executionPaths.mockReturnValue(
    ready({
      from: spikeFrom,
      until: spikeUntil,
      budget_ms: 500,
      telemetry_complete: true,
      window_clamped: false,
      truncated: false,
      cohorts: [{ path: 'warm', requests: 40, p95_ms: 620, over_budget: 24, observed_wakes: 0 }],
    })
  );
  mocks.releaseActivity.mockReturnValue(
    ready({
      events: [
        {
          at,
          source: 'deployment',
          kind: 'deploy.canary_step_advanced',
          deployment_id: canary,
          summary: 'Canary advanced',
        },
        {
          at,
          source: 'deployment',
          kind: 'deploy.created',
          deployment_id: stable,
          summary: 'Deployment created',
        },
      ],
      truncated: false,
      unavailable_sources: [],
    })
  );
  mocks.releaseDecisions.mockReturnValue(
    ready({
      pages: [
        {
          entries: [
            {
              id: 'decision',
              checked_at: at,
              traffic_percent: 10,
              requested_traffic_percent: 25,
              decision: { status: 'blocked', reason: 'Server errors exceeded the threshold.' },
              policy: { minimum_requests: 50, minimum_latency_requests: 50 },
              report: {
                deployment_id: canary,
                stable_deployment_id: stable,
                routes: [
                  { method: 'GET', path: '/orders', reason: 'Healthy', windows: [] },
                  { method: 'POST', path: '/orders', reason: '5xx increased', windows: [decoded] },
                ],
              },
            },
          ],
        },
      ],
    })
  );
  const change = vi.fn();
  const telemetryId = '33333333-3333-3333-3333-333333333333';
  mocks.routeInvestigation.mockReturnValue(
    ready({
      report: { deployment_id: canary, stable_deployment_id: stable },
      evidence_status: 'observed',
      windows: [
        {
          start: from,
          end: until,
          candidate: { examples: [{ telemetry_id: telemetryId, latency_ms: 510 }] },
          stable: { examples: [] },
          diagnostics: {
            dependencies: [
              {
                kind: 'postgres',
                status: 'compared',
                p95_delta_ms: 165,
                stable: { p95_ms: 15 },
                candidate: { p95_ms: 180 },
              },
            ],
          },
        },
      ],
    })
  );
  await show(
    <MetricDetail
      request={{ ...request, metric: 'p95', route: 'POST /orders', method: 'POST' }}
      onChange={change}
    />
  );
  expect(mocks.releaseActivity).toHaveBeenCalledWith('api', {
    from: summary.from,
    until: summary.until,
  });
  expect(screen.queryByRole('button', { name: /Deployment created/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Canary advanced.*10:07 UTC/ })).toBeInTheDocument();
  screen.getByRole('group', { name: /Explore Response time p95/ }).focus();
  await userEvent.keyboard(`{Home}${'{ArrowRight}'.repeat(10)}{Enter}`);
  expect(screen.getByText(/About 24 of those ran on warm instances/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Inspect nearby rollout' }));
  expect(change).not.toHaveBeenCalled();
  expect(mocks.releaseDecisions).toHaveBeenCalledWith('api', canary);
  const comparison = screen.getByRole('region', { name: 'Saved rollout comparison' });
  expect(within(comparison).getByText('Server errors exceeded the threshold.')).toBeInTheDocument();
  expect(within(comparison).getByText('8.00% (6)')).toBeInTheDocument();
  expect(within(comparison).getByText('410 ms')).toBeInTheDocument();
  for (const [label, deployment] of [
    ['stable', stable],
    ['canary', canary],
  ]) {
    const href = within(comparison)
      .getByRole('link', { name: `Inspect ${label} requests` })
      .getAttribute('href')!;
    expect(Object.fromEntries(new URL(href, 'https://example.test').searchParams)).toMatchObject({
      debugFrom: from,
      debugUntil: until,
      debugRequestRoute: 'POST /orders',
      debugMethod: 'POST',
      debugDeployment: deployment,
    });
  }
  const chartLink = within(comparison)
    .getByRole('link', { name: 'Compare latency in the selected chart range' })
    .getAttribute('href')!;
  expect(Object.fromEntries(new URL(chartLink, 'https://example.test').searchParams)).toMatchObject(
    {
      debugFrom: spikeFrom,
      debugUntil: spikeUntil,
      debugRoute: 'POST /orders',
      debugSource: stable,
      debugMirror: canary,
    }
  );
  await userEvent.click(
    within(comparison).getByRole('button', { name: 'View rollout request evidence' })
  );
  expect(mocks.routeInvestigation).toHaveBeenCalledWith('api', canary, 'POST', '/orders');
  expect(
    within(comparison).getByText(/postgres span p95 in these samples rose from 15 ms to 180 ms/)
  ).toBeInTheDocument();
  const example = within(comparison).getByRole('link', { name: 'Canary example · 510 ms' });
  expect(
    Object.fromEntries(new URL(example.getAttribute('href')!, 'https://example.test').searchParams)
  ).toMatchObject({
    request: telemetryId,
    debugFrom: from,
    debugUntil: until,
    debugDeployment: canary,
    debugRequestRoute: 'POST /orders',
    debugMethod: 'POST',
  });
});

it('reads a live window up to now and changes it in place', async () => {
  const change = vi.fn();
  await show(<MetricDetail request={request} onChange={change} />);
  expect(mocks.summary).toHaveBeenCalledWith('api', '24h', 'route', undefined);
  expect(mocks.series).toHaveBeenCalledWith(
    'api',
    '24h',
    expect.objectContaining({ until: undefined, bucket: '5m' })
  );
  expect(screen.getByText(/All routes · Last 24 hours/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
  expect(screen.queryByText(/end exclusive/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '7d' }));
  expect(change).toHaveBeenCalledWith({ ...request, since: '7d', until: undefined });
});

it('turns an old exact window into a live one when a preset is picked', async () => {
  const change = vi.fn();
  const exact = { ...request, since: summary.from, until: summary.until };
  await show(<MetricDetail request={exact} onChange={change} />);
  expect(screen.getByText(/02 Nov, 00:00 – 03 Nov, 00:00 UTC/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '24h' }));
  expect(change).toHaveBeenCalledWith({ ...exact, since: '24h', until: undefined });
});

it('answers first: the figure, a verdict, the change and the busiest hour', async () => {
  mocks.series.mockReturnValue(ready({ ...summary, points: day }));
  await show(<MetricDetail request={request} onChange={vi.fn()} />);
  expect(screen.getByText('Busier than earlier')).toBeInTheDocument();
  // 12 complete hours each side: 12 × 40 before, 11 × 80 + 172 after.
  expect(screen.getByText(/1,052 in the last 12 hours, up from 480 before\./)).toBeInTheDocument();
  expect(screen.getByText(/Busiest: 02 Nov, 20:00 UTC, 172 that hour\./)).toBeInTheDocument();
});

it('shows each source’s share and focuses a route without losing the window', async () => {
  const change = vi.fn();
  await show(<MetricDetail request={request} onChange={change} />);
  const sources = screen.getByRole('list', { name: 'Where they came from' });
  expect(within(sources).getByText('75 · 75%')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /GET \/orders/ }));
  expect(change).toHaveBeenCalledWith({ ...request, route: '/orders', method: 'GET' });
});

it('translates route buckets and keeps the exact backend key for drill-down', async () => {
  const change = vi.fn();
  const detail = { ...request, metric: 'error_rate' as const };
  mocks.summary.mockReturnValue(
    ready({
      ...summary,
      groups: [
        { ...summary.groups[0], value: 'GET /logo.png' },
        { ...summary.groups[1], value: '__route_other__' },
      ],
    })
  );
  function DrillDown() {
    const [current, setCurrent] = useState<MetricDetailRequest>(detail);
    return (
      <MetricDetail
        request={current}
        onChange={(next) => {
          change(next);
          setCurrent(next);
        }}
      />
    );
  }
  await show(<DrillDown />);
  const breakdown = screen.getByRole('list', { name: 'Where requests fail' });
  expect(within(breakdown).getByText('GET /logo.png')).toBeInTheDocument();
  expect(within(breakdown).getByText('GET Other routes')).toBeInTheDocument();
  await userEvent.click(within(breakdown).getByRole('button', { name: /^GET \/logo\.png/ }));
  const filtered = { ...detail, route: 'GET /logo.png', method: 'GET' as const };
  expect(change).toHaveBeenCalledWith(filtered);
  expect(await screen.findByText('Only GET /logo.png')).toBeInTheDocument();
  expect(mocks.series).toHaveBeenLastCalledWith(
    'api',
    '24h',
    expect.objectContaining({ route: 'GET /logo.png', method: 'GET' })
  );
});

it('shows an unknown country without exposing the telemetry sentinel', async () => {
  mocks.summary.mockReturnValue(
    ready({
      ...summary,
      groups: [
        { ...point, value: '__unknown__' },
        { ...point, value: 'TR' },
      ],
    })
  );
  await show(
    <MetricDetail
      request={{ ...request, metric: 'error_rate', group: 'country' }}
      onChange={vi.fn()}
    />
  );
  const breakdown = screen.getByRole('list', { name: 'Where requests fail' });
  expect(within(breakdown).getByText('Unknown')).toBeInTheDocument();
  expect(within(breakdown).getByText('TR')).toBeInTheDocument();
  expect(within(breakdown).queryByText('__unknown__')).not.toBeInTheDocument();
});

it('splits by status, country or more, keeping the metric', async () => {
  const change = vi.fn();
  await show(<MetricDetail request={{ ...request, metric: 'p95' }} onChange={change} />);
  await userEvent.click(screen.getByRole('button', { name: 'Status codes' }));
  expect(change).toHaveBeenCalledWith({ ...request, metric: 'p95', group: 'status' });
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'More ways to split' }),
    'referrer_host'
  );
  expect(change).toHaveBeenCalledWith({ ...request, metric: 'p95', group: 'referrer_host' });
});

it('lets the reader pick an hour and read it, with every hour behind details', async () => {
  mocks.series.mockReturnValue(ready({ ...summary, points: day }));
  await show(<MetricDetail request={request} onChange={vi.fn()} />);
  const chart = screen.getByRole('group', { name: /Explore Requests.*Enter picks a bucket/ });
  chart.focus();
  await userEvent.keyboard('{End}{ArrowLeft}{ArrowLeft}{ArrowLeft}{Enter}');
  expect(
    screen.getByText(/02 Nov, 20:00 – 02 Nov, 21:00 UTC · 172 requests · 0 failed/)
  ).toBeInTheDocument();
  await userEvent.click(screen.getByText('Exact window and hourly numbers'));
  expect(await screen.findByRole('table')).toHaveTextContent('Hour starting (UTC)');
  expect(screen.getByText(/two equal groups of complete hours/)).toBeInTheDocument();
});

it('links to the matching requests in the Debugger', async () => {
  await show(
    <MetricDetail
      request={{ ...request, metric: 'error_rate', route: '/orders', method: 'GET' }}
      onChange={vi.fn()}
    />
  );
  const link = screen.getByRole('link', { name: 'Inspect requests' });
  const href = new URL(link.getAttribute('href')!, 'http://x');
  expect(href.pathname).toBe('/dashboard/apps/api');
  expect(Object.fromEntries(href.searchParams)).toMatchObject({
    tab: 'Debugger',
    debugView: 'requests',
    debugWindow: '24h',
    debugFilter: 'failed',
    debugFrom: summary.from,
    debugUntil: summary.until,
    debugRequestRoute: '/orders',
    debugMethod: 'GET',
  });
});

it('clips a five-minute bucket to the exact server window before opening the debugger', async () => {
  const from = '2026-11-02T00:01:00.000Z';
  const until = '2026-11-02T00:09:00.000Z';
  mocks.series.mockReturnValue(
    ready({
      ...summary,
      from,
      until,
      bucket: '5m',
      points: [point, { ...point, start: '2026-11-02T00:05:00Z' }],
    })
  );
  await show(
    <MetricDetail
      request={{ ...request, metric: 'p95', route: '/orders', method: 'POST' }}
      onChange={vi.fn()}
    />
  );
  screen.getByRole('group', { name: /Explore Response time p95/ }).focus();
  await userEvent.keyboard('{End}{Enter}');
  const link = screen.getByRole('link', { name: 'Inspect requests' });
  const params = new URL(link.getAttribute('href')!, 'http://x').searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    debugFrom: '2026-11-02T00:05:00.000Z',
    debugUntil: until,
    debugRequestRoute: '/orders',
    debugMethod: 'POST',
  });
  expect(params.has('debugFilter')).toBe(false);
});

it('updates execution paths for the picked interval and preserves its wake link', async () => {
  const from = '2026-11-02T00:05:00.000Z';
  const until = '2026-11-02T00:10:00.000Z';
  const wake = '11111111-1111-1111-1111-111111111111';
  mocks.series.mockReturnValue(
    ready({
      ...summary,
      until,
      bucket: '5m',
      telemetry_complete: true,
      as_of: '2026-11-02T00:15:00.000Z',
      points: [
        { ...point, p95_ms: 180 },
        { ...point, start: from, p95_ms: 620 },
      ],
    })
  );
  mocks.executionPaths.mockReturnValue(
    ready({
      from,
      until,
      window_clamped: false,
      truncated: false,
      budget_ms: 500,
      telemetry_complete: true,
      cohorts: [
        {
          path: 'snapshot_restore',
          requests: 80,
          p95_ms: 620,
          over_budget: 3,
          p95_wake_wait_ms: 480,
          observed_wakes: 1,
          example_wake_id: wake,
        },
        { path: 'unknown', requests: 2, p95_ms: 100, over_budget: 0, observed_wakes: 0 },
      ],
    })
  );
  function Inspect() {
    const [current, setCurrent] = useState<MetricDetailRequest>({
      ...request,
      metric: 'p95',
      route: 'POST /orders',
      method: 'POST',
    });
    return <MetricDetail request={current} onChange={setCurrent} />;
  }
  await show(<Inspect />);
  screen.getByRole('group', { name: /Explore Response time p95/ }).focus();
  await userEvent.keyboard('{End}{Enter}');
  const panel = within(screen.getByRole('region', { name: 'Latency by execution path' }));
  const row = within(panel.getByRole('row', { name: /Snapshot restore/ }));
  expect(row.getByRole('cell', { name: '80' })).toBeInTheDocument();
  expect(row.getByRole('cell', { name: '480 ms' })).toBeInTheDocument();
  expect(panel.getByRole('row', { name: /Unknown/ })).toBeInTheDocument();
  expect(
    panel.getByText(/Selected p95 was 620 ms. The previous bucket was 180 ms/)
  ).toBeInTheDocument();
  expect(
    panel.getByText(
      /About 3 of 82 retained requests exceeded 500 ms. About 3 of those ran after a snapshot restore/
    )
  ).toBeInTheDocument();
  const breaches = panel.getByRole('link', { name: 'Inspect requests over budget' });
  const breachParams = new URL(breaches.getAttribute('href')!, 'https://example.com').searchParams;
  expect(Object.fromEntries(breachParams)).toMatchObject({
    debugBudgetMs: '500',
    debugFrom: from,
    debugUntil: until,
    debugRequestRoute: 'POST /orders',
    debugMethod: 'POST',
  });
  const link = row.getByRole('link', { name: 'Inspect a snapshot restore wake' });
  const params = new URL(link.getAttribute('href')!, 'https://example.com').searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    wake,
    debugFrom: from,
    debugUntil: until,
    debugRequestRoute: 'POST /orders',
    debugMethod: 'POST',
  });
  await userEvent.selectOptions(panel.getByLabelText('Latency budget'), '250');
  expect(mocks.executionPaths).toHaveBeenLastCalledWith(
    'api',
    { from, until },
    250,
    'POST /orders',
    'POST'
  );
  await userEvent.click(screen.getByRole('button', { name: 'Use selected window' }));
  expect(mocks.series).toHaveBeenLastCalledWith(
    'api',
    from,
    expect.objectContaining({ until, route: 'POST /orders', method: 'POST' })
  );
});

it('uses whole-window metrics for a route outside the app breakdown', async () => {
  mocks.series.mockReturnValue(
    ready({
      ...summary,
      points: [
        { ...point, p95_ms: 50 },
        { ...point, start: '2026-11-02T01:00:00Z', p95_ms: 99 },
      ],
      window_totals: { ...point, requests: 133, p95_ms: 57 },
    })
  );
  await show(
    <MetricDetail
      request={{ ...request, metric: 'p95', route: '/rare', method: 'POST' }}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByText('57 ms')).toBeInTheDocument();
  expect(screen.getByText(/Production · POST \/rare/)).toBeInTheDocument();
  expect(mocks.summary).toHaveBeenCalledWith('', '24h', 'route', undefined);
});

it('describes warm-request breaches and withholds that conclusion when telemetry is incomplete', async () => {
  const coverage = {
    from: summary.from,
    until: summary.until,
    budget_ms: 500,
    window_clamped: false,
    truncated: false,
    cohorts: [
      { path: 'warm', requests: 62, p95_ms: 750, over_budget: 50, observed_wakes: 0 },
      { path: 'snapshot_restore', requests: 8, p95_ms: 560, over_budget: 6, observed_wakes: 2 },
    ],
  };
  mocks.executionPaths.mockReturnValue(ready({ ...coverage, telemetry_complete: true }));
  const detail = (
    <MetricDetail
      request={{ ...request, metric: 'p95', route: '/orders', method: 'POST' }}
      onChange={vi.fn()}
    />
  );
  const view = await show(detail);
  expect(screen.getByText(/About 50 of those ran on warm instances/)).toBeInTheDocument();
  view.unmount();
  mocks.executionPaths.mockReturnValue(ready({ ...coverage, telemetry_complete: false }));
  await show(detail);
  expect(screen.queryByText(/ran on warm instances/)).not.toBeInTheDocument();
  expect(
    screen.getByText(/Some request telemetry is missing or still arriving/)
  ).toBeInTheDocument();
  expect(screen.getByText(/About 56 of 70 retained requests exceeded 500 ms/)).toBeInTheDocument();
});

it('zooms with the keyboard and preserves the route and exact bounds', async () => {
  const change = vi.fn();
  const focused = { ...request, route: '/orders', method: 'GET' as const };
  mocks.series.mockReturnValue(ready({ ...summary, points: day }));
  await show(<MetricDetail request={focused} onChange={change} />);
  screen.getByRole('group', { name: /Explore Requests/ }).focus();
  await userEvent.keyboard('{Home}{ArrowRight}{Shift>}{ArrowRight}{/Shift}{Enter}');
  expect(change).toHaveBeenCalledWith({
    ...focused,
    since: '2026-11-02T01:00:00.000Z',
    until: '2026-11-02T03:00:00.000Z',
  });
});

it('grades an error rate and says how many failed', async () => {
  await show(<MetricDetail request={{ ...request, metric: 'error_rate' }} onChange={vi.fn()} />);
  expect(screen.getByText('High')).toBeInTheDocument();
  expect(screen.getByText(/5 of 100 requests returned 4xx or 5xx\./)).toBeInTheDocument();
});

it('offers a longer window when there was no traffic, and retries failed history', async () => {
  mocks.series.mockReturnValue(ready({ ...summary, points: [{ ...point, requests: 0 }] }));
  const view = await show(<MetricDetail request={request} onChange={vi.fn()} />);
  expect(
    screen.getByText(/No requests in the last 24 hours\. Try a longer window/)
  ).toBeInTheDocument();
  view.unmount();
  mocks.series.mockReturnValue({
    ...ready({ ...summary, points: [point] }),
    error: new Error('History failed'),
  });
  await show(<MetricDetail request={request} onChange={vi.fn()} />);
  expect(screen.queryByText(/Try a longer window/)).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: /Explore Requests/ })).not.toBeInTheDocument();
  expect(screen.getByText('History failed')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(mocks.retry).toHaveBeenCalledOnce();
});

it('says when history is limited or still counting, without inventing a route total', async () => {
  mocks.series.mockReturnValue(
    ready({ ...summary, points: [point], telemetry_complete: false, window_clamped: true })
  );
  await show(
    <MetricDetail
      request={{ ...request, metric: 'p95', route: '/not-in-top-groups', method: 'POST' }}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByText(/plan keeps a limited history/)).toBeInTheDocument();
  expect(screen.getByText(/Telemetry is incomplete/)).toBeInTheDocument();
  expect(screen.getByText(/Only chart buckets are available/)).toBeInTheDocument();
  // Its hours have traffic, so the answer must not claim there were none.
  expect(screen.queryByText(/No requests in this window/)).not.toBeInTheDocument();
  expect(screen.getByText('—')).toBeInTheDocument();
});

const rollupApp = (request_count: number, rate: number) => ({
  source: 'prometheus',
  request_count,
  error_rate_pct: rate,
  cold_start_pct: rate,
  latency_p95_ms: 40,
});

it('ranks apps for an account figure, with no chart, and opens an app in place', async () => {
  mocks.slo.mockReturnValue(
    ready({
      source: 'prometheus',
      requests_total: 100,
      error_rate_pct: 5,
      cold_boot_rate_pct: 2,
      request_duration: { p50_ms: 10, p95_ms: 50, p99_ms: 90 },
    })
  );
  mocks.rollup.mockReturnValue(ready({ source: 'prometheus', apps: { api: rollupApp(100, 5) } }));
  const change = vi.fn();
  await show(
    <MetricDetail request={{ metric: 'requests', since: '7d', source: 'slo' }} onChange={change} />
  );
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.getByText('Apps, busiest first')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /api/ }));
  expect(change).toHaveBeenCalledWith({
    metric: 'requests',
    since: '7d',
    app: 'api',
    source: undefined,
  });
});

it('names the app behind most failures and links to them', async () => {
  mocks.rollup.mockReturnValue(
    ready({
      source: 'prometheus',
      apps: { checkout: rollupApp(1_000, 4), api: rollupApp(1_000, 1) },
    })
  );
  await show(
    <MetricDetail
      request={{ metric: 'error_rate', since: '24h', source: 'rollup' }}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByText('Worth a look')).toBeInTheDocument();
  expect(
    screen.getByText(/50 of 2,000 requests failed\. checkout had 80% of the failures\./)
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /checkout · 4.00%.*40 failed/ })).toBeInTheDocument();
  const link = screen.getByRole('link', { name: /See failed requests in checkout/ });
  expect(link.getAttribute('href')).toContain('/dashboard/apps/checkout');
});

it('flags one failing app even when the fleet looks healthy', async () => {
  mocks.rollup.mockReturnValue(
    ready({
      source: 'prometheus',
      apps: { billing: rollupApp(100, 20), api: rollupApp(10_000, 0.1) },
    })
  );
  await show(
    <MetricDetail
      request={{ metric: 'error_rate', since: '24h', source: 'rollup' }}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByText('One app needs a look')).toBeInTheDocument();
  expect(screen.queryByText('Healthy')).not.toBeInTheDocument();
});

it('adds up only the project’s apps in the add-up view, rates weighted by traffic', async () => {
  scope.current = {
    project: 'acme-shop',
    label: 'acme-shop',
    appSlugs: new Set(['api', 'img']),
    settled: true,
    choices: [],
  };
  mocks.rollup.mockReturnValue(
    ready({
      source: 'prometheus',
      apps: { api: rollupApp(900, 1), img: rollupApp(100, 10), other: rollupApp(5_000, 50) },
    })
  );
  await show(
    <MetricDetail
      request={{ metric: 'cold_rate', since: '24h', source: 'rollup' }}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByText(/^acme-shop · Last 24 hours/)).toBeInTheDocument();
  // (9 + 10) / 1,000 requests — `other` is outside the project.
  expect(screen.getByText('1.90%')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /other/ })).not.toBeInTheDocument();
});

it('shows memory by app from running instances, with a link to Instances', async () => {
  mocks.usage.mockReturnValue(ready(undefined));
  mocks.apps.mockReturnValue(
    ready([
      { id: 'a1', slug: 'api' },
      { id: 'a2', slug: 'img' },
    ])
  );
  mocks.instances.mockReturnValue(
    ready({
      instances: [
        { app_id: 'a1', state: 'running', ram_mb: 512 },
        { app_id: 'a1', state: 'running', ram_mb: 512 },
        { app_id: 'a2', state: 'running', ram_mb: 256 },
        { app_id: 'a2', state: 'parked', ram_mb: 256 },
      ],
    })
  );
  render(
    withRouter(<MetricDetail request={{ metric: 'memory', since: '24h' }} onChange={vi.fn()} />)
  );
  expect(await screen.findByText(/Held by 3 running instances/)).toBeInTheDocument();
  expect(screen.getByText('1,280')).toBeInTheDocument();
  const apps = screen.getByRole('list', { name: 'Apps using the most memory' });
  expect(within(apps).getAllByRole('listitem')[0]).toHaveTextContent('api1,024 MB');
  expect(screen.getByRole('link', { name: /See instances/ })).toHaveAttribute(
    'href',
    '/dashboard/instances'
  );
});
