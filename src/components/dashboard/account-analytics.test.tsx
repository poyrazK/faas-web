import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withRouter } from '@/test/router';
import { ApiError } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import type { ProjectScope } from '@/lib/project-scope';
import { Route } from '@/routes/dashboard.analytics';
import {
  AccountAnalytics,
  AnalyticsWindowSelector,
  type AccountAnalyticsSearch,
} from './account-analytics';

// No project chosen by default (lib/project-scope.ts); the scope cases set one.
const NO_PROJECT: ProjectScope = {
  project: null,
  label: '',
  appSlugs: null,
  settled: true,
  choices: [],
};
const scope = vi.hoisted(() => ({ current: null as unknown as ProjectScope }));
vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => scope.current,
}));

const navigate = vi.hoisted(() => vi.fn());
const inspect = vi.hoisted(() => vi.fn());
vi.mock('./metric-inspector', () => ({ useMetricInspector: () => inspect }));
const slowRoutes = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/execution-analytics', () => ({ useSlowRoutes: slowRoutes }));
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigate,
}));

const hooks = vi.hoisted(() => ({
  useAccountSlo: vi.fn(),
  useAppsMetrics: vi.fn(),
  useAppAnalytics: vi.fn(),
  useAppAnalyticsTimeseries: vi.fn(),
  useAppSlo: vi.fn(),
  useAppsSlo: vi.fn(),
  useAppWakeTimeline: vi.fn(),
  // The awake-time and dependency panels are covered in their own tests.
  useRouteAwake: () => ({ isPending: true, error: null, refetch: vi.fn() }),
  useDependencyLatency: () => ({ isPending: true, error: null, refetch: vi.fn() }),
}));
// Network-backed hooks are the boundary; all panels and controls remain real.
vi.mock('@/lib/api/queries', async (original) => ({
  ...(await original<object>()),
  ...hooks,
}));
// The health panel sits behind its capability gate, and app-health.test.tsx covers it.
vi.mock('./app-health', () => ({ AppHealthPanel: () => null }));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ account: { plan: 'hobby' }, loading: false }),
}));

const stamp = '2026-09-08T10:00:00Z';
const slowRoutesData: components['schemas']['SlowRoutesResponse'] = {
  from: '2026-09-08T09:00:00Z',
  until: stamp,
  budget_ms: 500,
  window_clamped: false,
  ingestion_pending: false,
  sample_truncated: false,
  represented_requests: 1000,
  more_routes: false,
  routes: [],
};

const account: components['schemas']['AccountSLOResponse'] = {
  window: '24h',
  source: 'prometheus',
  as_of: stamp,
  requests_total: 10001,
  error_rate_pct: 1.25,
  cold_boot_rate_pct: 2.75,
  request_duration: { p50_ms: 12, p95_ms: 53, p99_ms: 104 },
  throttled_total: 17,
  wake_queue_p95_ms: null,
  wake_queue_sample_status: 'unavailable',
  instance_hours: 2,
  gb_hours: 1,
};
const metric = (count: number, errorRate: number): components['schemas']['AppMetricsResponse'] => ({
  app_id: String(count),
  range: '24h',
  source: 'prometheus',
  as_of: stamp,
  request_count: count,
  error_rate_pct: errorRate,
  cold_start_pct: errorRate,
  latency_p50_ms: errorRate,
  latency_p95_ms: errorRate * 2,
  latency_p99_ms: errorRate * 3,
  wake_p95_ms: 30,
});
const apps: components['schemas']['AppsMetricsResponse'] = {
  range: '24h',
  source: 'prometheus',
  as_of: stamp,
  apps: { alpha: metric(40, 9), beta: metric(800, 2) },
};
const analytics: components['schemas']['RequestAnalyticsResponse'] = {
  slug: 'alpha',
  since: '24h',
  from: stamp,
  until: stamp,
  as_of: stamp,
  window_clamped: false,
  requests: 31,
  error_requests: 2,
  error_rate_pct: 6.45,
  cold_boots: 3,
  p50_ms: 10,
  p95_ms: 20,
  p99_ms: 30,
  group_by: 'route',
  groups: [
    {
      value: '/orders',
      method: 'GET',
      requests: 31,
      error_requests: 2,
      error_rate_pct: 6.45,
      cold_boots: 3,
      p50_ms: 10,
      p95_ms: 20,
      p99_ms: 30,
    },
  ],
  groups_limit: 50,
  groups_truncated: false,
  routes: [],
  routes_limit: 50,
  routes_truncated: false,
  dependencies_truncated: false,
};
const ready = (data: unknown) => ({ data, isPending: false, error: null, refetch: vi.fn() });
const failed = (error: unknown) => ({ data: undefined, isPending: false, error, refetch: vi.fn() });
const pending = () => ({ data: undefined, isPending: true, error: null, refetch: vi.fn() });

function Harness({ initial = {} }: { initial?: AccountAnalyticsSearch }) {
  const [search, setSearch] = useState(initial);
  return (
    <>
      <AnalyticsWindowSelector search={search} setSearch={setSearch} />
      <AccountAnalytics search={search} />
      <output aria-label="URL search">{JSON.stringify(search)}</output>
    </>
  );
}
const searchState = () =>
  JSON.parse(screen.getByLabelText('URL search').textContent!) as AccountAnalyticsSearch;
const accountRegion = () => screen.getByRole('region', { name: 'Account overview' });
const appsRegion = () => screen.getByRole('region', { name: 'Apps' });

beforeEach(() => {
  slowRoutes.mockReset().mockReturnValue({
    isPending: false,
    error: null,
    data: slowRoutesData,
    refetch: vi.fn(),
  });
  vi.clearAllMocks();
  scope.current = NO_PROJECT;
  hooks.useAccountSlo.mockReturnValue(ready(account));
  hooks.useAppsMetrics.mockReturnValue(ready(apps));
  hooks.useAppAnalytics.mockReturnValue(ready(analytics));
  hooks.useAppAnalyticsTimeseries.mockReturnValue(
    ready({
      slug: 'alpha',
      since: '24h',
      from: stamp,
      until: stamp,
      as_of: stamp,
      window_clamped: false,
      bucket: '1h',
      points: [],
    })
  );
  hooks.useAppSlo.mockReturnValue(ready({ ...account, app_id: 'a', app_slug: 'alpha' }));
  hooks.useAppsSlo.mockImplementation((slugs: string[]) =>
    slugs.map((slug) =>
      ready({ ...account, app_slug: slug, throttled_total: slug === 'alpha' ? 5 : 7 })
    )
  );
  hooks.useAppWakeTimeline.mockReturnValue(
    ready({
      app: { app_id: 'a', slug: 'alpha' },
      wake_count_24h: 4,
      wake_count_with_meta: 4,
      at_capacity_count: 0,
      at_capacity_pct: 0,
      trigger_histogram: {},
      trigger_class_histogram: {},
      rows: [],
      as_of: stamp,
    })
  );
});

it('sends an old one-app analytics link to that app’s Metrics', async () => {
  const root = createRootRoute();
  const analyticsRoute = Route.update({
    id: '/dashboard/analytics',
    path: '/dashboard/analytics',
    getParentRoute: () => root,
  } as never);
  const app = createRoute({
    getParentRoute: () => root,
    path: '/dashboard/apps/$appSlug',
    component: () => <h1>App page</h1>,
  });
  const router = createRouter({
    routeTree: root.addChildren([analyticsRoute, app]),
    history: createMemoryHistory({
      initialEntries: [
        '/dashboard/analytics?app=alpha&window=7d&group=route&route=%2Forders&method=GET',
      ],
    }),
  });
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('heading', { name: 'App page' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/dashboard/apps/alpha');
  expect(router.state.location.search).toEqual({
    tab: 'Metrics',
    analyticsSince: '7d',
    analyticsGroup: 'route',
    analyticsRoute: '/orders',
    analyticsMethod: 'GET',
  });
});

describe('AccountAnalytics', () => {
  it('shows server-wide scalars and derives rounded errors without summing apps', async () => {
    render(<Harness />);
    const overview = within(accountRegion());
    expect(await overview.findByText('10K')).toBeInTheDocument();
    expect(await overview.findByText('125')).toBeInTheDocument();
    for (const value of ['1.25%', '2.75%', '12 ms', '53 ms', '104 ms', '17']) {
      expect(await overview.findByText(value)).toBeInTheDocument();
    }
    expect(overview.queryByRole('img')).not.toBeInTheDocument();
  });

  it('uses the cross-app result as one searchable table sorted by requests', async () => {
    render(<Harness />);
    const table = within(appsRegion());
    const rows = table.getAllByRole('button').filter((el) => el.tagName === 'TR');
    expect(rows[0]).toHaveTextContent('beta');
    expect(rows[1]).toHaveTextContent('alpha');
    expect(hooks.useAppsMetrics).toHaveBeenCalledTimes(1);
    await userEvent.click(table.getByRole('button', { name: '5xx rate' }));
    expect(table.getAllByRole('button').filter((el) => el.tagName === 'TR')[0]).toHaveTextContent(
      'alpha'
    );
    await userEvent.type(table.getByRole('searchbox'), 'BET');
    expect(table.queryByText('alpha')).not.toBeInTheDocument();
    expect(table.getByText('beta')).toBeInTheDocument();
  });

  it.each([
    'Requests',
    '5xx rate',
    'Cold start request rate',
    'p50',
    'p95',
    'p99',
    'Wake p95 (fleet)',
  ])('allows sorting the %s numeric column', async (label) => {
    render(<Harness />);
    const button = within(appsRegion()).getByRole('button', { name: label });
    await userEvent.click(button);
    expect(button.closest('th')).toHaveAttribute(
      'aria-sort',
      label === 'Requests' ? 'ascending' : 'descending'
    );
  });

  it('opens an app metric in place from its row', async () => {
    render(<Harness />);
    await userEvent.click(within(appsRegion()).getByRole('button', { name: /alpha/ }));
    expect(inspect).toHaveBeenCalledWith({ metric: 'requests', app: 'alpha', since: '24h' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('uses one 24h/7d control for both reads', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: '7d' }));
    expect(searchState()).toEqual({ window: '7d' });
    expect(hooks.useAccountSlo).toHaveBeenLastCalledWith('7d', { enabled: true });
    expect(hooks.useAppsMetrics).toHaveBeenLastCalledWith('7d');
  });

  it('shows degraded nullable apps telemetry with its source reason', () => {
    hooks.useAppsMetrics.mockReturnValue(
      ready({ ...apps, apps: null, source: 'degraded: prometheus timeout' })
    );
    render(<Harness />);
    expect(within(appsRegion()).getByText(/degraded: prometheus timeout/)).toBeInTheDocument();
    expect(within(appsRegion()).queryByText('No apps in this window.')).not.toBeInTheDocument();
    expect(hooks.useAppAnalytics).not.toHaveBeenCalled();
  });

  it('renders unavailable account tiles for degraded telemetry', () => {
    hooks.useAccountSlo.mockReturnValue(
      ready({ ...account, source: 'degraded: prometheus timeout' })
    );
    render(<Harness />);
    expect(within(accountRegion()).getByText(/degraded: prometheus timeout/)).toBeInTheDocument();
    expect(within(accountRegion()).getAllByText('—')).toHaveLength(8);
  });

  it('shows account loading independently from an already available app table', () => {
    hooks.useAccountSlo.mockReturnValue(pending());
    render(<Harness />);
    expect(within(accountRegion()).getByText('Loading account analytics…')).toBeInTheDocument();
    expect(within(appsRegion()).getByText('beta')).toBeInTheDocument();
  });

  it('shows apps loading independently from account figures and does not mount disabled app queries', async () => {
    hooks.useAppsMetrics.mockReturnValue(pending());
    render(<Harness />);
    expect(within(appsRegion()).getByText('Loading…')).toBeInTheDocument();
    expect(await within(accountRegion()).findByText('10K')).toBeInTheDocument();
    expect(hooks.useAppAnalytics).not.toHaveBeenCalled();
    expect(hooks.useAppSlo).not.toHaveBeenCalled();
  });

  it('shows empty reads without fabricating zero tiles or mounting disabled app queries', () => {
    hooks.useAccountSlo.mockReturnValue(ready(undefined));
    hooks.useAppsMetrics.mockReturnValue(ready({ ...apps, apps: {} }));
    render(<Harness />);
    expect(within(accountRegion()).getAllByText('—')).toHaveLength(8);
    expect(screen.getByText('No account analytics are available yet.')).toBeInTheDocument();
    expect(screen.getByText('No apps in this window.')).toBeInTheDocument();
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
    expect(hooks.useAppAnalytics).not.toHaveBeenCalled();
  });

  it.each(['account', 'apps'] as const)(
    'prioritizes a %s error over stale data and pending',
    (scope) => {
      const hook = scope === 'account' ? hooks.useAccountSlo : hooks.useAppsMetrics;
      hook.mockReturnValue({
        ...pending(),
        data: scope === 'account' ? account : apps,
        error: new Error('Telemetry failed'),
      });
      render(<Harness />);
      const region = within(scope === 'account' ? accountRegion() : appsRegion());
      expect(region.getByRole('alert')).toHaveTextContent('Telemetry failed');
      expect(region.queryByText('Loading…')).not.toBeInTheDocument();
      if (scope === 'account') expect(region.getAllByText('—')).toHaveLength(8);
    }
  );

  it('renders unreachable separately from empty', () => {
    hooks.useAppsMetrics.mockReturnValue(
      failed(new ApiError({ status: 503, code: 'http_503', title: 'Unavailable' }))
    );
    render(<Harness />);
    expect(within(appsRegion()).getByText(/Could not reach the API/)).toBeInTheDocument();
    expect(within(appsRegion()).queryByText('No apps in this window.')).not.toBeInTheDocument();
  });

  it.each(['account', 'apps'] as const)('renders the %s plan gate by code', async (scope) => {
    const hook = scope === 'account' ? hooks.useAccountSlo : hooks.useAppsMetrics;
    hook.mockReturnValue(
      failed(
        new ApiError({
          status: 403,
          code: 'plan_per_app_metrics_not_allowed',
          title: 'Upgrade',
          detail: 'Analytics require a paid plan.',
        })
      )
    );
    render(withRouter(<Harness />));
    expect(await screen.findByText('Analytics require a paid plan.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not turn a billing 402 into an upgrade gate', () => {
    hooks.useAppsMetrics.mockReturnValue(
      failed(new ApiError({ status: 402, code: 'billing_past_due', title: 'Invoice overdue' }))
    );
    render(<Harness />);
    expect(within(appsRegion()).getByRole('alert')).toHaveTextContent('Invoice overdue');
  });
});

describe('AccountAnalytics in a project', () => {
  const project = (apps: string[] | null, settled = true): ProjectScope => ({
    project: 'acme-shop',
    label: 'acme-shop',
    appSlugs: apps && new Set(apps),
    settled,
    choices: [],
  });
  const appRows = () =>
    within(appsRegion())
      .getAllByRole('button')
      .filter((el) => el.tagName === 'TR');

  const tile = (label: string) =>
    within(accountRegion()).getByRole('button', { name: `View ${label} details` });

  it('ranks only the project’s apps and totals them, weighted by traffic', () => {
    scope.current = project(['alpha']);
    render(<Harness />);
    expect(appRows()).toHaveLength(1);
    expect(appRows()[0]).toHaveTextContent('alpha');
    expect(
      within(screen.getByRole('region', { name: 'Top apps by requests' })).queryByText('beta')
    ).not.toBeInTheDocument();
    expect(tile('Requests')).toHaveTextContent('40');
    expect(tile('Requests')).toHaveTextContent('Across 1 app in acme-shop');
    // The account summary is not read inside a project, and never shown as its totals.
    expect(hooks.useAccountSlo).toHaveBeenLastCalledWith('24h', { enabled: false });
    expect(within(accountRegion()).queryByText('10K')).not.toBeInTheDocument();
    expect(screen.queryByText(/not limited to/)).not.toBeInTheDocument();
  });

  it('weights rates by each app’s traffic and names the slowest app instead of a p95', () => {
    scope.current = project(['alpha', 'beta']);
    render(<Harness />);
    expect(tile('Requests')).toHaveTextContent('840');
    expect(tile('Errors')).toHaveTextContent('20'); // 3.6 + 16
    // An average of 9% and 2% would read 5.50%.
    expect(tile('Error rate')).toHaveTextContent('2.33%');
    const slowest = within(accountRegion()).getByRole('button', {
      name: 'View response time details by app',
    });
    expect(slowest).toHaveTextContent('18 ms');
    expect(slowest).toHaveTextContent('alpha');
    expect(within(accountRegion()).getByText('Throttled requests').parentElement).toHaveTextContent(
      '12'
    );
    expect(hooks.useAppsSlo).toHaveBeenLastCalledWith(['alpha', 'beta'], '24h', true);
  });

  it('opens the project’s add-up view from a tile', async () => {
    scope.current = project(['alpha']);
    render(<Harness />);
    await userEvent.click(tile('Requests'));
    expect(inspect).toHaveBeenCalledWith({ metric: 'requests', since: '24h', source: 'rollup' });
  });

  it('shows no totals when one of the project’s apps has no figures', () => {
    hooks.useAppsMetrics.mockReturnValue(
      ready({ ...apps, apps: { ...apps.apps, beta: { ...metric(0, 0), source: 'degraded: x' } } })
    );
    scope.current = project(['alpha', 'beta']);
    render(<Harness />);
    expect(
      within(accountRegion()).getByText(
        '1 app’s figures are unavailable, so acme-shop’s totals aren’t shown.'
      )
    ).toBeInTheDocument();
    expect(tile('Requests')).toHaveTextContent('—');
  });

  it('names the project when none of its apps has figures', () => {
    scope.current = project(['gamma']);
    render(<Harness />);
    expect(within(appsRegion()).getByText('No acme-shop apps in this window.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Top apps by requests' })).not.toBeInTheDocument();
  });

  it('keeps every app and the account totals without a project', async () => {
    render(<Harness />);
    expect(appRows()).toHaveLength(2);
    expect(await within(accountRegion()).findByText('10K')).toBeInTheDocument();
    expect(hooks.useAppsSlo).toHaveBeenLastCalledWith([], '24h', false);
  });

  it('shows no app while membership loads', () => {
    scope.current = project(null, false);
    render(<Harness />);
    expect(within(appsRegion()).queryByText('alpha')).not.toBeInTheDocument();
    expect(within(appsRegion()).queryByText('beta')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Top apps by requests' })).not.toBeInTheDocument();
  });
});

it('keeps the project and opens both slow-route views with the effective window', async () => {
  const user = userEvent.setup();
  scope.current = {
    ...NO_PROJECT,
    project: 'store',
    label: 'Store',
    appSlugs: new Set(['checkout']),
  };
  const data = {
    ...slowRoutesData,
    budget_ms: 250,
    sample_truncated: true,
    routes: [
      {
        app: 'checkout',
        route: 'POST /orders',
        method: 'POST' as const,
        requests: 300,
        over_budget: 180,
        over_budget_after_wake: 132,
        over_budget_unknown: 8,
        observed_wakes: 4,
        breach_rate_pct: 60,
      },
    ],
  };
  slowRoutes.mockReturnValue({ isPending: false, error: null, data, refetch: vi.fn() });
  render(withRouter(<AccountAnalytics search={{}} />));
  const panel = within(await screen.findByRole('region', { name: 'Slow routes' }));
  await user.selectOptions(panel.getByLabelText('Slow routes window'), '1h');
  await user.selectOptions(panel.getByLabelText('Latency budget'), '250');
  expect(slowRoutes).toHaveBeenLastCalledWith('1h', 250, 'store');
  expect(panel.getByText(/high traffic limited coverage/i)).toBeInTheDocument();
  expect(panel.getByText('60.00%')).toBeInTheDocument();
  expect(panel.getByText('8 unknown')).toBeInTheDocument();
  await user.click(panel.getByRole('button', { name: 'Inspect POST /orders in checkout' }));
  expect(inspect).toHaveBeenCalledWith({
    metric: 'p95',
    app: 'checkout',
    route: 'POST /orders',
    method: 'POST',
    group: 'route',
    since: data.from,
    until: data.until,
    budgetMs: 250,
  });
  const debuggerLink = panel.getByRole('link', {
    name: 'Open Debugger for POST /orders in checkout',
  });
  const search = new URL(debuggerLink.getAttribute('href')!, 'https://example.com').searchParams;
  expect(Object.fromEntries(search)).toMatchObject({
    tab: 'Debugger',
    debugView: 'requests',
    debugFrom: data.from,
    debugUntil: data.until,
    debugRequestRoute: 'POST /orders',
    debugMethod: 'POST',
  });
});

it('opens the workspace regression ranking and pins the route comparison', async () => {
  const user = userEvent.setup();
  const previous = '2026-09-06T10:00:00Z';
  const current = '2026-09-07T10:00:00Z';
  const stats = (requests: number, min: number, max = min) => ({
    requests,
    over_budget_min: min,
    over_budget_max: max,
  });
  const data: components['schemas']['SlowRoutesResponse'] = {
    ...slowRoutesData,
    budget_ms: 750,
    regression_impact: {
      previous_from: previous,
      current_from: current,
      until: stamp,
      compared_routes: 3,
      insufficient_baselines: 1,
      incomplete_telemetry: 1,
      more_routes: false,
      routes: [
        {
          app: 'checkout',
          route: '/checkout',
          method: 'POST',
          status: 'regression',
          previous: stats(50_000, 250),
          current: stats(100_000, 800, 820),
        },
        {
          app: 'reports',
          route: '/reports',
          method: 'GET',
          status: 'regression',
          previous: stats(100, 10),
          current: stats(100, 20),
        },
        {
          app: 'checkout',
          route: '/ambiguous',
          method: 'GET',
          status: 'uncertain',
          previous: stats(100, 10),
          current: stats(100, 8, 23),
        },
        {
          app: 'checkout',
          route: '/new',
          method: 'GET',
          status: 'insufficient_baseline',
          previous: stats(0, 0),
          current: stats(200, 20),
        },
        {
          app: 'checkout',
          route: '/partial',
          method: 'GET',
          status: 'incomplete_telemetry',
          previous: stats(100, 10),
          current: stats(100, 20),
        },
      ],
    },
  };
  slowRoutes.mockImplementation((view) => ({
    isPending: false,
    error: null,
    data: view === 'regression_impact' ? data : slowRoutesData,
    refetch: vi.fn(),
  }));
  render(withRouter(<AccountAnalytics search={{}} />));
  const panel = within(await screen.findByRole('region', { name: 'Slow routes' }));
  await user.click(panel.getByRole('button', { name: 'Regression impact' }));
  const table = within(panel.getByRole('table', { name: 'Regression impact ranking' }));
  expect(slowRoutes).toHaveBeenLastCalledWith('regression_impact', 500, null);

  const [checkout, reports, ambiguous, noBaseline, incomplete] = table.getAllByRole('row').slice(1);
  expect(within(checkout).getByText('800 to 820')).toBeVisible();
  expect(within(checkout).getByText('500')).toBeVisible();
  expect(within(checkout).getByText('+300 to +320')).toBeVisible();
  expect(within(reports).getByText('+10')).toBeVisible();
  expect(within(ambiguous).getByText('-2 to +13')).toBeVisible();
  expect(within(ambiguous).getByText('Uncertain increase')).toBeVisible();
  expect(within(noBaseline).getByText('Baseline unavailable')).toBeVisible();
  expect(within(incomplete).getByText('Incomplete telemetry')).toBeVisible();

  await user.click(table.getByRole('button', { name: 'Inspect POST /checkout in checkout' }));
  expect(inspect).toHaveBeenLastCalledWith({
    metric: 'p95',
    app: 'checkout',
    route: '/checkout',
    method: 'POST',
    group: 'route',
    since: current,
    until: stamp,
    comparisonUntil: stamp,
    budgetMs: 750,
  });
  await user.click(panel.getByRole('button', { name: 'Recent breaches' }));
  expect(slowRoutes).toHaveBeenLastCalledWith('6h', 500, null);
});
