import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { Route as Projects } from './dashboard.projects';
import { Route as Index } from './dashboard.projects.index';
import { Route as Detail } from './dashboard.projects.$projectSlug';
import { DashboardShell } from '@/components/dashboard/shell';
import { ApiError } from '@/lib/api/errors';
import type {
  AnalyticsDashboardCard,
  FixRetentionComparison,
  SavedAccountCohort,
} from '@/lib/api/product-analytics';
import { spyApi } from '@/test/api';
import { bindWorkspaceAccount, setActiveOrg } from '@/lib/workspace';
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    account: { id: 'a', plan: 'free' },
    apiReachable: true,
    refreshAccount: vi.fn(),
    signOut: vi.fn(),
    user: { email: 'test@example.com', initials: 'TE', name: 'Test' },
  }),
}));
const store = vi.hoisted(() => ({
  workflows: [] as { id: string; name: string; runtime: string; state: string }[],
}));
vi.mock('@/lib/store', () => ({
  useData: () => ({ workflows: store.workflows, loading: false, error: null, refresh: vi.fn() }),
}));
vi.mock('@/components/sweep-link', () => ({ useSweepNavigate: () => vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
const summary = {
  id: 'project-1',
  slug: 'shop',
  scan_source: 'compose',
  workload_count: 2,
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-08T00:00:00Z',
  repo_full_name: 'team/shop',
  production_branch: 'main',
};
/** Extra GET answers by path; an Error is answered as that failure. */
const extraGet: Record<string, unknown> = {};
beforeEach(() => {
  vi.restoreAllMocks();
  store.workflows = [];
  for (const key of Object.keys(extraGet)) delete extraGet[key];
  // The detail page's danger zone reads what deleting would touch.
  extraGet['/v1/projects/{slug}/delete-preview'] = {
    project: summary,
    workloads: [],
    domain_count: 0,
    env_count: 0,
    cron_count: 0,
  };
  bindWorkspaceAccount('a');
  setActiveOrg(null);
});
const ok = (data: unknown) => ({ data, response: new Response() }) as never;
async function mount(
  entry: string,
  data: unknown[] = [
    summary,
    {
      ...summary,
      id: 'project-2',
      slug: 'tools',
      repo_full_name: undefined,
      production_branch: undefined,
    },
  ]
) {
  const get = spyApi('GET').mockImplementation(async (path) => {
    if (path === '/v1/projects') return ok(data);
    if (path === '/v1/projects/{slug}')
      return ok({
        ...summary,
        workloads: [
          {
            slug: 'api',
            workload_name: 'web',
            status: 'parked',
            build_status: 'succeeded',
            deployment_status: 'failed',
          },
        ],
        exclusions: [],
      });
    if (path in extraGet) {
      const answer = extraGet[path];
      if (answer instanceof ApiError) throw answer;
      return ok(answer);
    }
    if (path.endsWith('/insights/saved/{key}/alert-history')) return ok({ entries: [] });
    return ok([]);
  });
  const root = createRootRoute({ component: Outlet });
  const dashboard = createRoute({
    getParentRoute: () => root,
    path: 'dashboard',
    component: () => (
      <DashboardShell>
        <Outlet />
      </DashboardShell>
    ),
  });
  const projects = createRoute({
    getParentRoute: () => dashboard,
    path: 'projects',
    component: Projects.options.component,
    validateSearch: Projects.options.validateSearch,
  });
  const index = createRoute({
    getParentRoute: () => projects,
    path: '/',
    component: Index.options.component,
  });
  const detail = createRoute({
    getParentRoute: () => projects,
    path: '$projectSlug',
    component: Detail.options.component,
    validateSearch: Detail.options.validateSearch,
  });
  const router = createRouter({
    routeTree: root.addChildren([dashboard.addChildren([projects.addChildren([index, detail])])]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  await act(async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
  });
  return { router, get };
}
it('opens and reopens a saved funnel alert comparison without running the edited funnel', async () => {
  extraGet['/v1/orgs'] = {
    orgs: [
      {
        id: 'team-org',
        slug: 'team',
        name: 'Team',
        personal: false,
        plan: 'pro',
        status: 'active',
      },
    ],
  };
  setActiveOrg('team');
  const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
  const history = `${base}/insights/saved/{key}/alert-history`;
  const releaseComparisonPath = `${history}/{alert_id}/release-comparison/{activation}`;
  const id = '12345678-1111-4111-a111-000000000001';
  const from = '2026-12-10T08:00:00Z';
  const middle = '2026-12-12T08:00:00Z';
  const until = '2026-12-14T08:00:00Z';
  const entry = { id, transition: 'fired', occurred_at: '2026-12-15T08:00:00Z', drop: 0.05 };
  const previousRelease = {
    id: 'aaaaaaaa-1111-4111-a111-000000000001',
    release_id: 'aaaaaaa1-1111-4111-a111-000000000001',
    recorded_at: from,
  };
  const currentRollback = {
    id: 'bbbbbbbb-1111-4111-a111-000000000002',
    release_id: 'bbbbbbb1-1111-4111-a111-000000000002',
    rollback_source_release_id: previousRelease.release_id,
    recorded_at: middle,
  };
  const laterRelease = {
    id: 'cccccccc-1111-4111-a111-000000000003',
    release_id: 'ccccccc1-1111-4111-a111-000000000003',
    recorded_at: until,
  };
  const deployment = 'dddddddd-1111-4111-a111-000000000004';
  const funnel = (from: string, until: string, converted: number) => ({
    from,
    until,
    unit: 'customer',
    window: '24h',
    truncated: false,
    steps: [
      {
        event: 'export_started',
        units: 100,
        conversion_from_first: 1,
        conversion_from_previous: 1,
      },
      {
        event: 'export_completed',
        units: converted,
        conversion_from_first: converted / 100,
        conversion_from_previous: converted / 100,
      },
    ],
  });
  extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
  extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
  extraGet[`${base}/insights/event-catalog`] = { events: [] };
  extraGet['/v1/orgs/{slug}/apps'] = { apps: [{ id: 'exports-app', slug: 'exports' }] };
  extraGet[`${base}/release-sets/{release}`] = {
    members: [{ app_id: 'exports-app', deployment_id: deployment }],
  };
  extraGet[`${base}/insights/saved`] = {
    insights: [
      {
        key: 'csv-exports',
        name: 'Edited funnel',
        kind: 'funnel',
        range_days: 7,
        funnel: { steps: [{ event: 'new_entry' }, { event: 'new_completion' }] },
      },
    ],
  };
  extraGet[history] = { entries: [entry] };
  extraGet[`${history}/{alert_id}`] = {
    ...entry,
    report_name: 'CSV export funnel',
    release_timeline: {
      from,
      until: entry.occurred_at,
      activations: [previousRelease, currentRollback, laterRelease],
      truncated: false,
    },
    alert: {
      comparison: 'previous_period_drop',
      threshold: 0.05,
      min_entrants: 80,
      segment_property: 'device',
    },
    funnel: {
      steps: [{ event: 'export_started', where: { source: 'web' } }, { event: 'export_completed' }],
    },
    comparison: {
      range_days: 2,
      requested_range_days: 2,
      current: funnel(middle, until, 75),
      previous: funnel(from, middle, 80),
      segments: {
        property: 'device',
        impact: { contribution: -0.05, conversion_rate_effect: -0.05, entrant_mix_effect: 0 },
        rows: [
          {
            filter: { property: 'device', kind: 'value', value: 'mobile' },
            current: { entrants: 40, converted: 24 },
            previous: { entrants: 40, converted: 32 },
            impact: { contribution: -0.08, conversion_rate_effect: -0.08, entrant_mix_effect: 0 },
          },
          {
            filter: { property: 'device', kind: 'value', value: 'desktop' },
            current: { entrants: 60, converted: 51 },
            previous: { entrants: 60, converted: 48 },
            impact: { contribution: 0.03, conversion_rate_effect: 0.03, entrant_mix_effect: 0 },
          },
        ],
      },
    },
  };
  const comparisonEvidence = {
    activation: currentRollback,
    observation_until: until,
    evaluated_at: '2026-12-17T08:00:00Z',
    overlapping_release: previousRelease,
    comparison: {
      range_days: 1,
      requested_range_days: 2,
      previous: funnel(from, '2026-12-11T08:00:00Z', 85),
      current: funnel(middle, '2026-12-13T08:00:00Z', 65),
      segments: {
        property: 'device',
        impact: { contribution: -0.2, conversion_rate_effect: -0.2, entrant_mix_effect: 0 },
        rows: [
          {
            filter: { property: 'device', kind: 'value', value: 'mobile' },
            current: { entrants: 100, converted: 65 },
            previous: { entrants: 100, converted: 85 },
            impact: { contribution: -0.2, conversion_rate_effect: -0.2, entrant_mix_effect: 0 },
          },
        ],
      },
    },
  };
  const reviewId = 'eeeeeeee-1111-4111-a111-000000000005';
  const saveToken = 'server-signed-comparison';
  const review = {
    id: reviewId,
    kind: 'funnel_release_comparison',
    report_name: 'CSV export funnel',
    report_key: 'csv-exports',
    release_id: currentRollback.release_id,
    flag: '',
    config_version: 0,
    created_at: '2026-12-17T09:00:00Z',
    requested_from: from,
    query: { steps: [{ event: 'export_started' }, { event: 'export_completed' }] },
    release_comparison: comparisonEvidence,
  };
  extraGet[releaseComparisonPath] = { ...comparisonEvidence, save_token: saveToken };
  extraGet[`${base}/insights/release-reviews`] = { reviews: [review] };
  extraGet[`${base}/insights/release-reviews/{review}`] = review;
  const post = spyApi('POST').mockImplementation(async (url) =>
    ok(url === releaseComparisonPath ? review : funnel(middle, until, 60))
  );
  const { get, router } = await mount(
    '/dashboard/projects/shop?tab=analytics&analyticsOrg=team&env=staging&report=csv-exports&funnelAlert=' +
      id
  );
  const user = userEvent.setup();
  const snapshot = await screen.findByRole('region', { name: 'Saved funnel comparison' });
  expect(await within(snapshot).findByRole('heading', { name: 'CSV export funnel' })).toBeVisible();
  expect(within(snapshot).getByText('75%')).toBeVisible();
  expect(within(snapshot).getByText('80%')).toBeVisible();
  expect(within(snapshot).getByText('5 pp drop')).toBeVisible();
  expect(within(snapshot).getByText(/80 entrants per period/)).toBeVisible();
  expect(within(snapshot).getByText('source = web')).toBeVisible();
  const table = within(snapshot).getByRole('table', { name: 'Funnel period comparison' });
  expect(table.querySelector(`time[datetime="${from}"]`)).toBeInTheDocument();
  expect(table.querySelector(`time[datetime="${until}"]`)).toBeInTheDocument();
  expect(within(table).getAllByText('100 accounts')).toHaveLength(2);
  expect(within(table).queryByRole('button')).toBeNull();
  const segments = within(snapshot).getByRole('table', { name: 'Funnel segment comparison' });
  const mobile = within(segments).getByRole('rowheader', { name: 'mobile' }).closest('tr')!;
  expect(within(mobile).getAllByText('-8 pp')).toHaveLength(2);
  expect(within(mobile).getByText('0 pp')).toBeVisible();
  expect(within(segments).getByRole('columnheader', { name: 'Entrant mix effect' })).toBeVisible();
  expect(within(segments).queryByRole('button')).toBeNull();
  const timeline = within(snapshot).getByRole('region', { name: 'Release timeline' });
  expect(within(timeline).getByRole('list', { name: 'Previous entry period' })).toHaveTextContent(
    'Release activation · aaaaaaa'
  );
  expect(within(timeline).getByRole('list', { name: 'Current entry period' })).toHaveTextContent(
    'Rollback · bbbbbbb'
  );
  expect(within(timeline).getByRole('list', { name: 'Conversion follow-up' })).toHaveTextContent(
    'Release activation · ccccccc'
  );
  expect(get).not.toHaveBeenCalledWith(`${base}/release-sets/activations`, expect.anything());
  expect(get).not.toHaveBeenCalledWith(`${base}/release-sets/{release}`, expect.anything());
  expect(post).not.toHaveBeenCalled();
  expect(get).toHaveBeenCalledWith(
    `${history}/{alert_id}`,
    expect.objectContaining({
      params: {
        path: {
          organization: 'team',
          slug: 'shop',
          environment: 'staging',
          key: 'csv-exports',
          alert_id: id,
        },
      },
    })
  );

  await user.click(
    within(timeline).getByRole('button', { name: 'View deployments for rollback bbbbbbb' })
  );
  const details = await screen.findByRole('dialog', { name: 'Release details' });
  expect(await within(details).findByRole('link', { name: /^exports ddddddd/ })).toHaveAttribute(
    'href',
    `/dashboard/releases/${deployment}`
  );
  expect(get).toHaveBeenCalledWith(
    `${base}/release-sets/{release}`,
    expect.objectContaining({
      params: {
        path: {
          organization: 'team',
          slug: 'shop',
          environment: 'staging',
          release: currentRollback.release_id,
        },
      },
    })
  );
  await user.keyboard('{Escape}');
  await waitFor(() => expect(details).not.toBeInTheDocument());
  expect(get).not.toHaveBeenCalledWith(releaseComparisonPath, expect.anything());
  await user.click(
    within(timeline).getByRole('button', { name: 'Compare funnel around rollback bbbbbbb' })
  );
  const releaseComparison = await screen.findByRole('dialog', {
    name: 'Funnel before and after release',
  });
  await waitFor(() =>
    expect(within(releaseComparison).getByText(/Overall conversion 85% → 65%/)).toBeVisible()
  );
  expect(within(releaseComparison).getByText(/Largest step change/)).toHaveTextContent(
    'export_started → export_completed'
  );
  expect(within(releaseComparison).getByText(/Another release activation overlaps/)).toBeVisible();
  expect(
    within(releaseComparison).getAllByRole('columnheader', { name: /Before release/ })
  ).toHaveLength(2);
  expect(
    within(releaseComparison).getAllByRole('columnheader', { name: /After release/ })
  ).toHaveLength(2);
  expect(within(releaseComparison).getByText('Both entry periods use 1 day.')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    releaseComparisonPath,
    expect.objectContaining({
      params: {
        path: {
          organization: 'team',
          slug: 'shop',
          environment: 'staging',
          key: 'csv-exports',
          alert_id: id,
          activation: currentRollback.id,
        },
      },
    })
  );
  expect(post).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(releaseComparison).not.toBeInTheDocument());
  await user.click(within(snapshot).getByRole('link', { name: 'Back to funnel' }));
  await waitFor(() => expect(snapshot).not.toBeInTheDocument());
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  const list = await screen.findByRole('region', { name: 'Alert history' });
  await user.click(await within(list).findByRole('link', { name: /Alert fired/ }));
  expect(await screen.findByRole('heading', { name: 'CSV export funnel' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({ funnelAlert: id, analyticsOrg: 'team' });
  expect(post).toHaveBeenCalledTimes(1);

  const reopenedTimeline = await screen.findByRole('region', { name: 'Release timeline' });
  await user.click(
    within(reopenedTimeline).getByRole('button', { name: 'Compare funnel around rollback bbbbbbb' })
  );
  const capture = await screen.findByRole('dialog', { name: 'Funnel before and after release' });
  await waitFor(() =>
    expect(within(capture).getByText(/Overall conversion 85% → 65%/)).toBeVisible()
  );
  await user.click(await within(capture).findByRole('button', { name: 'Save comparison' }));
  expect(post).toHaveBeenLastCalledWith(
    releaseComparisonPath,
    expect.objectContaining({
      params: {
        path: {
          organization: 'team',
          slug: 'shop',
          environment: 'staging',
          key: 'csv-exports',
          alert_id: id,
          activation: currentRollback.id,
        },
      },
      body: { save_token: saveToken },
    })
  );
  const reads = get.mock.calls.filter(([url]) => url === releaseComparisonPath).length;
  await user.click(await within(capture).findByRole('link', { name: 'Open saved review' }));
  const saved = await screen.findByRole('region', { name: 'Saved release review' });
  expect(within(saved).getByText(/Overall conversion 85% → 65%/)).toBeVisible();
  expect(within(saved).getByRole('table', { name: 'Funnel segment comparison' })).toBeVisible();
  expect(within(saved).getByRole('button', { name: 'Copy: release review link' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    analyticsView: 'release-reviews',
    analyticsOrg: 'team',
    env: 'staging',
    report: reviewId,
  });
  expect(get.mock.calls.filter(([url]) => url === releaseComparisonPath)).toHaveLength(reads);
  expect(post).toHaveBeenCalledTimes(2);
});

it('compares a saved funnel around a release without an alert and shares the result', async () => {
  const base = '/v1/projects/{slug}/environments/{environment}';
  const history = `${base}/release-sets/activations`;
  const comparisonPath = `${base}/insights/saved/{key}/release-comparison/{activation}`;
  const recent = {
    id: 'recent-activation',
    release_id: 'recent-release',
    recorded_at: '2026-12-17T08:00:00Z',
  };
  const rollback = {
    id: 'older-activation',
    release_id: 'older-release',
    rollback_source_release_id: 'prior-release',
    recorded_at: '2026-12-14T08:00:00Z',
  };
  const readyAt = '2026-12-19T08:00:00Z';
  const definition = {
    window: '24h',
    steps: [{ event: 'checkout_started', where: { source: 'web' } }, { event: 'order_placed' }],
  };
  const period = (from: string, until: string, converted: number) => ({
    from,
    until,
    unit: 'customer',
    window: '24h',
    truncated: false,
    steps: [
      {
        event: 'checkout_started',
        units: 10,
        conversion_from_first: 1,
        conversion_from_previous: 1,
      },
      {
        event: 'order_placed',
        units: converted,
        conversion_from_first: converted / 10,
        conversion_from_previous: converted / 10,
      },
    ],
  });
  const before = period('2026-12-12T08:00:00Z', '2026-12-13T08:00:00Z', 8);
  const after = period(rollback.recorded_at, '2026-12-15T08:00:00Z', 5);
  const evidence = {
    activation: rollback,
    evaluated_at: '2026-12-18T08:00:00Z',
    observation_until: '2026-12-16T08:00:00Z',
    overlapping_release: { ...recent, recorded_at: before.from },
    comparison: {
      previous: before,
      current: after,
      requested_range_days: 1,
      range_days: 1,
      segments: {
        property: 'device',
        rows: [
          {
            filter: { kind: 'value', property: 'device', value: 'mobile' },
            previous: { entrants: 10, converted: 8 },
            current: { entrants: 10, converted: 5 },
          },
        ],
      },
    },
  };
  const review = {
    id: 'eeeeeeee-1111-4111-a111-000000000006',
    kind: 'funnel_release_comparison',
    report_name: 'Checkout',
    report_key: 'checkout',
    release_id: rollback.release_id,
    flag: '',
    config_version: 0,
    created_at: evidence.evaluated_at,
    requested_from: before.from,
    query: definition,
    release_comparison: evidence,
  };
  const token = 'signed-checkout-comparison';
  extraGet['/v1/projects/{slug}/environments'] = [{ slug: 'staging' }];
  extraGet[`${base}/insights/event-catalog`] = { events: [] };
  extraGet[`${base}/insights/saved`] = {
    insights: [
      {
        key: 'checkout',
        name: 'Checkout',
        kind: 'funnel',
        range_days: 1,
        updated_at: before.from,
        funnel: { ...definition, by: 'property:device' },
      },
    ],
  };
  extraGet[`${base}/insights/events`] = { points: [], property_keys: ['device'] };
  extraGet[history] = { items: [recent], next_before: 'next-activation' };
  extraGet[comparisonPath] = { ready_at: readyAt };
  extraGet[`${base}/insights/release-reviews`] = { reviews: [review] };
  extraGet[`${base}/insights/release-reviews/{review}`] = review;
  const post = spyApi('POST').mockImplementation(async (path) =>
    ok(path === comparisonPath ? review : after)
  );
  const { get, router } = await mount(
    '/dashboard/projects/shop?tab=analytics&env=staging&report=checkout'
  );
  const user = userEvent.setup();
  const open = await screen.findByRole('button', { name: 'Compare around a release' });
  expect(get).not.toHaveBeenCalledWith(history, expect.anything());
  await user.click(open);
  const dialog = within(await screen.findByRole('dialog', { name: 'Compare around a release' }));
  const release = await dialog.findByRole('combobox', { name: 'Release' });
  await user.selectOptions(release, recent.id);
  await user.click(dialog.getByRole('button', { name: 'Compare funnel' }));
  const pending = await dialog.findByText(/The first full day of entries/);
  expect(pending.querySelector('time')).toHaveAttribute('datetime', readyAt);
  expect(dialog.queryByRole('button', { name: 'Save comparison' })).toBeNull();

  extraGet[history] = { items: [rollback] };
  await user.click(dialog.getByRole('button', { name: 'Load older releases' }));
  await dialog.findByRole('option', { name: /^Rollback/ });
  expect(get).toHaveBeenCalledWith(
    history,
    expect.objectContaining({
      params: {
        path: { slug: 'shop', environment: 'staging' },
        query: { before: 'next-activation', limit: 25 },
      },
    })
  );
  await user.selectOptions(release, rollback.id);
  extraGet[comparisonPath] = { ...evidence, funnel: definition, save_token: token };
  await user.click(dialog.getByRole('button', { name: 'Compare funnel' }));
  await waitFor(() => expect(dialog.getByText(/Overall conversion 80% → 50%/)).toBeVisible());
  expect(dialog.getByText(/overlaps this comparison/)).toBeVisible();
  expect(dialog.getByRole('table', { name: 'Funnel segment comparison' })).toBeVisible();
  const path = { slug: 'shop', environment: 'staging', key: 'checkout', activation: rollback.id };
  expect(get).toHaveBeenCalledWith(
    comparisonPath,
    expect.objectContaining({
      params: { path, query: { segment_property: 'device' } },
    })
  );
  await user.click(dialog.getByRole('button', { name: 'Save comparison' }));
  expect(post).toHaveBeenCalledWith(comparisonPath, {
    params: { path },
    body: { save_token: token },
  });
  await user.click(await dialog.findByRole('link', { name: 'Open saved review' }));
  const saved = within(await screen.findByRole('region', { name: 'Saved release review' }));
  expect(saved.getByRole('button', { name: 'Copy: release review link' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    analyticsView: 'release-reviews',
    analyticsAccount: 'a',
    env: 'staging',
    report: review.id,
  });

  const recoveries = `${base}/insights/release-reviews/{review}/recoveries`;
  const cohort = {
    id: '7794ae41-1500-4a11-ade4-d4b53cc1e5f5',
    review_id: review.id,
    name: 'Checkout retry cohort',
    captured_at: review.created_at,
    accounts: 7,
    step: 1,
    path: 'retry_payment',
    recovery_event: 'paid',
  };
  extraGet[recoveries] = { recoveries: [cohort] };
  extraGet[recoveries + '/{recovery}'] = cohort;
  await user.click(saved.getByRole('button', { name: 'Recovery tracking' }));
  await user.click(await saved.findByRole('button', { name: cohort.name }));
  await saved.findByRole('heading', { name: cohort.name });
  await user.click(saved.getByRole('button', { name: 'Copy: recovery report link' }));
  const shared = new URL(await navigator.clipboard.readText());
  expect(shared.pathname).toBe('/dashboard/projects/shop');
  expect(Object.fromEntries(shared.searchParams)).toEqual({
    tab: 'analytics',
    analyticsView: 'release-reviews',
    analyticsAccount: 'a',
    env: 'staging',
    report: review.id,
    releaseRecovery: cohort.id,
  });
  expect(get).toHaveBeenCalledWith(
    recoveries + '/{recovery}',
    expect.objectContaining({
      params: {
        path: { slug: 'shop', environment: 'staging', review: review.id, recovery: cohort.id },
      },
    })
  );
});

it('shows project release markers on a daily trend with no matching events', async () => {
  const base = '/v1/projects/{slug}/environments/{environment}';
  const history = `${base}/release-sets/activations`;
  extraGet['/v1/projects/{slug}/environments'] = [{ slug: 'staging' }];
  extraGet[`${base}/insights/event-catalog`] = {
    events: [{ name: 'feature_used', last_seen: '2026-12-15T12:00:00Z' }],
  };
  extraGet[`${base}/insights/saved`] = { insights: [] };
  extraGet[`${base}/insights/events`] = {
    event: 'feature_used',
    from: '2026-12-14T12:00:00Z',
    until: '2026-12-16T08:00:00Z',
    interval: 'day',
    unit: 'customer',
    points: [],
  };
  extraGet[history] = {
    items: [
      { id: 'after-range', release_id: 'outside-end', recorded_at: '2026-12-16T08:00:00Z' },
      { id: 'day-two', release_id: 'inside-day-two', recorded_at: '2026-12-15T00:00:00Z' },
      { id: 'day-one', release_id: 'inside-day-one', recorded_at: '2026-12-14T12:00:00Z' },
      { id: 'before-range', release_id: 'outside-start', recorded_at: '2026-12-14T11:59:59Z' },
    ],
  };
  extraGet[`${base}/release-sets/{release}`] = { members: [] };
  const { get } = await mount(
    '/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging'
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: 'Show releases' }));
  const markers = await screen.findAllByRole('button', { name: /^1 release change ·/ });
  expect(markers).toHaveLength(2);
  expect(screen.getByRole('img', { name: 'Total events' })).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    history,
    expect.objectContaining({
      params: expect.objectContaining({ path: { slug: 'shop', environment: 'staging' } }),
    })
  );
  await user.click(markers[1]);
  const drawer = screen.getByRole('dialog', { name: 'Release details' });
  await waitFor(() => expect(within(drawer).getByText('inside-day-two')).toBeVisible());
});

it('opens Product analytics in the selected project environment', async () => {
  const catalog = '/v1/projects/{slug}/environments/{environment}/insights/event-catalog';
  const trends = '/v1/projects/{slug}/environments/{environment}/insights/events';
  const reviews = '/v1/projects/{slug}/environments/{environment}/insights/release-reviews';
  extraGet['/v1/projects/{slug}/environments'] = [{ slug: 'staging' }];
  extraGet[catalog] = { events: [{ name: 'feature_used', last_seen: '2026-12-15T12:00:00Z' }] };
  extraGet[trends] = {
    event: 'feature_used',
    interval: 'day',
    unit: 'customer',
    from: '2026-12-14T00:00:00Z',
    until: '2026-12-16T00:00:00Z',
    points: [{ start: '2026-12-15T00:00:00Z', events: 5, units: 2, value: 0 }],
  };
  extraGet['/v1/projects/{slug}/environments/{environment}/insights/saved'] = { insights: [] };
  extraGet[reviews] = { reviews: [] };
  const { router, get } = await mount('/dashboard/projects/shop?env=staging');
  await userEvent.click(await screen.findByRole('link', { name: 'Product analytics' }));
  expect(await screen.findByRole('heading', { name: 'Recent events' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({ tab: 'analytics', env: 'staging' });
  expect(get).toHaveBeenCalledWith(
    catalog,
    expect.objectContaining({
      params: { path: { slug: 'shop', environment: 'staging' } },
    })
  );
  await userEvent.click(screen.getByRole('link', { name: 'Trends' }));
  expect(await screen.findByRole('heading', { name: 'Event trends' })).toBeVisible();
  expect(await screen.findByRole('img', { name: 'Total events' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    tab: 'analytics',
    env: 'staging',
    analyticsView: 'trends',
  });
  expect(get).toHaveBeenCalledWith(
    trends,
    expect.objectContaining({
      params: {
        path: { slug: 'shop', environment: 'staging' },
        query: expect.objectContaining({
          event: 'feature_used',
          interval: 'day',
          unit: 'customer',
        }),
      },
    })
  );
  await userEvent.click(screen.getByRole('link', { name: 'Retention' }));
  expect(await screen.findByRole('heading', { name: 'Account retention' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    tab: 'analytics',
    env: 'staging',
    analyticsView: 'retention',
  });
  await userEvent.click(screen.getByRole('link', { name: 'Paths' }));
  expect(await screen.findByRole('heading', { name: 'Event paths' })).toBeVisible();
  expect(screen.getByLabelText('Starting event')).toHaveValue('feature_used');
  expect(router.state.location.search).toMatchObject({
    tab: 'analytics',
    env: 'staging',
    analyticsView: 'paths',
  });
  await userEvent.click(screen.getByRole('link', { name: 'Release reviews' }));
  expect(await screen.findByRole('heading', { name: 'New release review' })).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    tab: 'analytics',
    env: 'staging',
    analyticsView: 'release-reviews',
  });
  expect(get).toHaveBeenCalledWith(
    reviews,
    expect.objectContaining({
      params: { path: { slug: 'shop', environment: 'staging' } },
    })
  );
});

it('lists each project with its apps, without GitHub or a paid capability gate', async () => {
  await mount('/dashboard/projects');
  const apps = await screen.findByRole('list', { name: 'Apps in shop' });
  expect(within(apps).getByRole('link', { name: 'api' })).toHaveAttribute(
    'href',
    '/dashboard/apps/api'
  );
  expect(screen.getByText(/team\/shop/)).toBeInTheDocument();
  expect(screen.getByText(/not connected to a repository/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open project shop' })).toHaveAttribute(
    'href',
    '/dashboard/projects/shop'
  );
  expect(
    within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
      name: 'Projects',
    })
  ).toHaveAttribute('aria-current', 'page');
});
it('lists apps outside every project as standalone, and only once membership is known', async () => {
  store.workflows = [
    { id: 'api', name: 'api', runtime: 'node24', state: 'running' },
    { id: 'scratch', name: 'scratch', runtime: 'python313', state: 'idle' },
  ];
  await mount('/dashboard/projects');
  const standalone = await screen.findByRole('list', { name: 'Standalone apps' });
  expect(within(standalone).getByRole('link', { name: 'scratch' })).toBeInTheDocument();
  expect(within(standalone).queryByRole('link', { name: 'api' })).not.toBeInTheDocument();
});
it('opens standalone apps as their own workspace, with a count and no repository', async () => {
  store.workflows = [
    { id: 'api', name: 'api', runtime: 'node24', state: 'running' },
    { id: 'scratch', name: 'scratch', runtime: 'python313', state: 'idle' },
  ];
  await mount('/dashboard/projects');
  const card = (await screen.findByRole('heading', { name: /^Standalone/ })).closest('section')!;
  await within(card).findByText('1 app · not from a repository');
  expect(within(card).getByRole('link', { name: 'Open standalone apps' })).toHaveAttribute(
    'href',
    '/dashboard/apps?project=_standalone'
  );
});
it('keeps the standalone way in when every app belongs to a project', async () => {
  store.workflows = [{ id: 'api', name: 'api', runtime: 'node24', state: 'running' }];
  await mount('/dashboard/projects');
  expect(await screen.findByText('Every app belongs to a project.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open standalone apps' })).toBeInTheDocument();
});
it('rewrites a legacy ?environment= link to ?env= and opens the Environments tab', async () => {
  extraGet['/v1/projects/{slug}/environments'] = [];
  const { router } = await mount('/dashboard/projects/shop?environment=staging');
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ env: 'staging', tab: 'environments' })
  );
  expect(router.state.location.search).not.toHaveProperty('environment');
});
it('bounds the project list and expands on request', async () => {
  await mount(
    '/dashboard/projects',
    Array.from({ length: 24 }, (_, i) => ({ ...summary, id: `project-${i}`, slug: `project-${i}` }))
  );
  await screen.findByRole('link', { name: 'Open project project-0' });
  expect(screen.getAllByRole('link', { name: /^Open project / })).toHaveLength(10);
  await userEvent.click(screen.getByRole('button', { name: 'Show 10 more projects' }));
  expect(screen.getAllByRole('link', { name: /^Open project / })).toHaveLength(20);
});
it('offers an import and the standalone way in when nothing is deployed', async () => {
  await mount('/dashboard/projects', []);
  expect(await screen.findByText(/Nothing deployed yet/)).toBeInTheDocument();
  // A new account can still open the full menu (Postgres, storage) before deploying.
  expect(screen.getByRole('link', { name: 'Open standalone apps' })).toHaveAttribute(
    'href',
    '/dashboard/apps?project=_standalone'
  );
  expect(screen.getByText('0 apps · not from a repository')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Import a repository' })).toHaveAttribute(
    'href',
    '/dashboard/apps/new?source=import'
  );
});
it('loads a direct detail URL with actual partial status, not invented Ready', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  await mount('/dashboard/projects/shop');
  // The answer first: what the project is, where it deploys from, what failed.
  expect(await screen.findByRole('heading', { level: 1, name: 'shop' })).toBeInTheDocument();
  expect(screen.getByText('1 app.')).toBeInTheDocument();
  expect(screen.getByText(/Pushes to main in team\/shop deploy it\./)).toBeInTheDocument();
  // What failed is red, not the amber of a deploy that is only under way.
  expect(screen.getByText("web's latest deploy failed")).toHaveClass('text-status-critical');
  // The app is a tile. Its state is what the project reported, since the app
  // itself is not loaded; the failed deploy is named, and nothing is invented.
  const tiles = screen.getByRole('list', { name: 'Apps in shop' });
  expect(within(tiles).getByRole('link', { name: 'api' })).toHaveAttribute(
    'href',
    '/dashboard/apps/api'
  );
  expect(within(tiles).getByText('Parked')).toBeInTheDocument();
  expect(within(tiles).getByText(/deploy failed/)).toBeInTheDocument();
  expect(screen.queryByText('Ready')).not.toBeInTheDocument();
  expect(screen.queryByText(/Every latest deploy is live|Its latest deploy is live/)).toBeNull();
  // Status: a Free account has no request metrics, so it is told once and
  // still gets what is running and the last deploy; unknowns are dashes.
  const status = screen.getByRole('heading', { name: 'Status' }).closest('section')!;
  expect(within(status).getByText('Metrics is available on Hobby and above')).toBeInTheDocument();
  expect(within(status).queryByRole('region', { name: 'Requests' })).not.toBeInTheDocument();
  expect(within(status).getByRole('region', { name: 'Last deploy' })).toHaveTextContent(
    'No deployments yet'
  );
  // Settings and the danger zone are a tab away, not on the front page.
  expect(screen.queryByRole('button', { name: 'Delete project' })).not.toBeInTheDocument();
  const tabs = screen.getByRole('navigation', { name: 'Project sections' });
  expect(within(tabs).getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  expect(within(tabs).getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/dashboard/projects/shop?tab=settings'
  );
  expect(
    within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('shop')
  ).toBeInTheDocument();
  expect(errors.mock.calls.map((call) => String(call[0])).join('\n')).not.toContain('same key');
});
it('shows a read error rather than an empty inventory', async () => {
  const { get, router } = await mount('/dashboard/projects', []);
  get.mockRejectedValue(
    new ApiError({ status: 403, code: 'forbidden', title: 'Projects are not accessible' })
  );
  // Force a new identity to exercise a fresh protected detail read.
  await act(async () => {
    await router.navigate({
      to: '/dashboard/projects/$projectSlug',
      params: { projectSlug: 'denied' },
    });
  });
  expect(await screen.findByText('Projects are not accessible')).toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Project workloads' })).not.toBeInTheDocument();
});
it('keeps the search in the URL across detail and return navigation', async () => {
  await mount('/dashboard/projects');
  await screen.findByRole('list', { name: 'Apps in shop' });
  await userEvent.type(screen.getByLabelText('Search projects and apps'), 'shop');
  await userEvent.click(screen.getByRole('link', { name: 'Open project shop' }));
  // The detail page's own back link, not the sidebar row of the same name.
  const pageBack = await waitFor(() => {
    const link = screen
      .getAllByRole('link', { name: 'All projects' })
      .find((item) => !item.closest('nav[aria-label="Main"]'));
    expect(link).toBeDefined();
    return link;
  });
  expect(pageBack).toHaveAttribute('href', '/dashboard/projects?q=shop');
  await userEvent.click(pageBack!);
  expect(await screen.findByLabelText('Search projects and apps')).toHaveValue('shop');
});

it('edits the source and deletes the project from its page, then returns to the list', async () => {
  // PATCH and DELETE /v1/projects/{slug} (faas server.go:3535, :3613).
  extraGet['/v1/projects/{slug}/delete-preview'] = {
    project: summary,
    workloads: [{ slug: 'api', workload_name: 'web', status: 'parked' }],
    domain_count: 0,
    env_count: 2,
    cron_count: 0,
  };
  const del = spyApi('DELETE').mockResolvedValue({
    data: undefined,
    response: new Response(null, { status: 204 }),
  } as never);
  const { router } = await mount('/dashboard/projects/shop?tab=settings');
  expect(await screen.findByRole('textbox', { name: 'Production branch' })).toHaveValue('main');
  expect(await screen.findByText(/detaches its app, api\./)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Delete project' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByRole('textbox'), 'shop');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete project' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/projects'));
  expect(del).toHaveBeenCalledWith('/v1/projects/{slug}', expect.anything());
});

describe('the selected shared workspace', () => {
  const acme = {
    id: 'org-1',
    slug: 'acme-corp',
    name: 'Acme Corp',
    personal: false,
    plan: 'pro',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  beforeEach(() => {
    extraGet['/v1/orgs'] = { orgs: [acme] };
    setActiveOrg('acme-corp');
  });

  it('places paged release activations and rollbacks on the matching comparison week', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const history = `${base}/release-sets/activations`;
    const release = `${base}/release-sets/{release}`;
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const event = 'export_failed';
    const start = '2026-12-14T00:00:00Z';
    const end = '2026-12-21T00:00:00Z';
    const previousStart = '2026-12-07T00:00:00Z';
    const events = (from: string, until: string) => ({
      event,
      from,
      until,
      interval: 'week',
      unit: 'customer',
      points: [{ start: from, events: 1, units: 1, value: 0 }],
    });
    const current = events(start, end);
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[`${base}/insights/event-catalog`] = { events: [{ name: event, last_seen: start }] };
    extraGet[`${base}/insights/events`] = current;
    extraGet[`${base}/insights/saved`] = { insights: [] };
    spyApi('POST').mockImplementation(async (url) => {
      if (url !== `${base}/insights/events/periods`) throw new Error('Unexpected POST ' + url);
      return ok({
        current: { events: current },
        previous: { events: events(previousStart, start) },
        buckets: 1,
        requested_buckets: 1,
      });
    });

    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging'
    );
    const originalGet = get.getMockImplementation();
    get.mockImplementation(async (url, options) => {
      if (url === history) {
        if ((options as { params: { query: { before?: string } } }).params.query.before) {
          return ok({
            items: [
              { id: 'previous', release_id: 'previous-release', recorded_at: previousStart },
              { id: 'too-old', release_id: 'too-old-release', recorded_at: '2026-12-06T23:59:59Z' },
            ],
            next_before: 'older-than-the-range',
          });
        }
        return ok({
          items: [
            { id: 'too-new', release_id: 'outside-release', recorded_at: end },
            {
              id: 'rollback',
              release_id: 'rollback-release',
              rollback_source_release_id: 'restored-release',
              recorded_at: '2026-12-16T14:00:00Z',
            },
            { id: 'activation', release_id: 'current-release', recorded_at: start },
          ],
          next_before: 'next-page',
        });
      }
      if (url === release)
        return ok({ members: [{ app_id: 'app-1', deployment_id: 'deployment-1' }] });
      return originalGet!(url, options);
    });

    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Interval'), 'week');
    await user.selectOptions(screen.getByLabelText('Lookback'), '7');
    await user.click(screen.getByRole('checkbox', { name: 'Compare to previous period' }));
    await screen.findByRole('table', { name: 'Weekly period comparison data' });
    expect(get.mock.calls.filter(([url]) => url === history)).toHaveLength(0);
    await user.click(screen.getByRole('checkbox', { name: 'Show releases' }));
    const marker = await screen.findByRole('button', {
      name: /3 release changes.*Current period.*Previous period/,
    });
    expect(
      get.mock.calls
        .filter(([url]) => url === history)
        .map(([, options]) => (options as { params: unknown }).params)
    ).toEqual([
      { path, query: { before: undefined, limit: 100 } },
      { path, query: { before: 'next-page', limit: 100 } },
    ]);
    await user.click(marker);
    const drawer = screen.getByRole('dialog', { name: 'Release details' });
    const picker = within(drawer).getByLabelText('Release change');
    expect(within(picker).getAllByRole('option')).toHaveLength(3);
    expect(
      within(picker).getByRole('option', { name: /Previous period.*Release activation/ })
    ).toBeInTheDocument();
    await user.selectOptions(picker, 'activation');
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        release,
        expect.objectContaining({ params: { path: { ...path, release: 'current-release' } } })
      )
    );
    await user.selectOptions(picker, 'rollback');
    expect(within(drawer).getByText('restored-release')).toBeVisible();
    expect(await within(drawer).findByRole('link', { name: /^Deployment / })).toHaveAttribute(
      'href',
      '/dashboard/releases/deployment-1'
    );
    expect(get).toHaveBeenCalledWith(
      release,
      expect.objectContaining({ params: { path: { ...path, release: 'rollback-release' } } })
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());
    await user.click(screen.getByRole('checkbox', { name: 'Show releases' }));
    expect(marker).not.toBeInTheDocument();
  }, 15_000);

  it('compares filtered event ratios around a release and drills into both exact windows', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const [failed, attempted] = ['export_failed', 'export_attempted'];
    const where = { format: 'csv' };
    const from = '2026-11-09T10:30:00.123456Z';
    const anchor = '2026-11-10T10:30:00.123456Z';
    const until = '2026-11-11T10:30:00.123456Z';
    const cohort = {
      key: 'exporters',
      members: 100,
      refreshed_at: '2026-11-12T10:30:00Z',
      truncated: false,
    };
    const activation = {
      id: 'release-activation',
      release_id: 'tested-release',
      recorded_at: anchor,
    };
    const plot = (event: string, from: string, until: string, events: number) => ({
      event,
      from,
      until,
      interval: 'day',
      unit: 'customer',
      cohort,
      points: [{ start: from, events, value: 0, units: 1 }],
    });
    const comparison = {
      activation,
      before: {
        events: plot(failed, from, anchor, 9),
        comparison_events: plot(attempted, from, anchor, 500),
      },
      after: {
        events: plot(failed, anchor, until, 12),
        comparison_events: plot(attempted, anchor, until, 500),
      },
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[`${base}/insights/event-catalog`] = {
      events: [failed, attempted].map((name) => ({ name, last_seen: anchor })),
    };
    extraGet[`${base}/insights/events`] = plot(failed, from, until, 21);
    extraGet[`${base}/cohorts`] = { cohorts: [cohort] };
    extraGet[`${base}/insights/saved`] = { insights: [] };
    extraGet[`${base}/release-sets/{release}`] = { members: [] };
    extraGet[`${base}/release-sets/activations`] = {
      items: [
        { id: 'outside', release_id: 'outside-release', recorded_at: until },
        { id: 'after', release_id: 'after01-sibling', recorded_at: '2026-11-10T19:00:00Z' },
        activation,
        { id: 'before', release_id: 'prior01-sibling', recorded_at: '2026-11-10T10:30:00.123455Z' },
      ],
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === `${base}/insights/events/pair`) {
        return ok({
          primary: plot(failed, from, until, 21),
          comparison: { ...plot(attempted, from, until, 0), points: [] },
        });
      }
      if (url === `${base}/insights/events/release-comparison`) return ok(comparison);
      if (url === `${base}/insights/events/accounts`) {
        const body = (options as { body: { from: string; until: string } }).body;
        return ok({
          from: body.from,
          until: body.until,
          total: 1,
          events: body.from === from ? 9 : 12,
          accounts: [
            {
              customer_id: 'account',
              name: 'CSV exporter',
              events: 1,
              first_at: body.from,
              last_at: body.from,
            },
          ],
        });
      }
      throw new Error('Unexpected POST ' + url);
    });

    await mount('/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging');
    const user = userEvent.setup();
    await screen.findByRole('option', { name: 'Exporters' });
    await user.selectOptions(screen.getByLabelText('Cohort', { exact: true }), cohort.key);
    await user.type(screen.getByLabelText('Property key'), 'format');
    await user.type(screen.getByLabelText('Exact value'), 'csv');
    await user.click(screen.getByRole('button', { name: 'Apply filter' }));
    await user.selectOptions(screen.getByLabelText('Compare events'), attempted);
    await user.click(screen.getByRole('button', { name: 'Event ratio' }));
    await user.click(screen.getByRole('checkbox', { name: 'Show releases' }));
    await user.click(await screen.findByRole('button', { name: /^3 release changes ·/ }));
    const drawer = screen.getByRole('dialog', { name: 'Release details' });
    await user.selectOptions(within(drawer).getByLabelText('Release change'), activation.id);
    await user.click(within(drawer).getByRole('button', { name: 'Compare around this release' }));
    const table = await within(drawer).findByRole('table', { name: 'Release metric comparison' });
    expect(post).toHaveBeenCalledWith(
      `${base}/insights/events/release-comparison`,
      expect.objectContaining({
        params: { path },
        body: {
          activation: activation.id,
          event: failed,
          comparison_event: attempted,
          cohort: cohort.key,
          where,
        },
      })
    );
    expect(within(table).getByText('1.8%')).toBeVisible();
    expect(within(table).getByText('2.4%')).toBeVisible();
    expect(within(table).getByText('+0.6 pp')).toBeVisible();
    const other = await within(drawer).findByRole('region', { name: 'Other release changes' });
    const [beforeReleases, afterReleases] = within(other).getAllByRole('list');
    expect(within(beforeReleases).getByText(/prior01/)).toBeVisible();
    expect(within(afterReleases).getByText(/after01/)).toBeVisible();
    expect(within(other).queryByText(/outside/)).not.toBeInTheDocument();
    for (const [label, fromAt, untilAt] of [
      ['before', from, anchor],
      ['after', anchor, until],
    ]) {
      await user.click(
        within(table).getByRole('button', {
          name: new RegExp(`View accounts ${label} release for ${failed}`),
        })
      );
      const accounts = await screen.findByRole('dialog', { name: `Accounts · ${label} release` });
      const exporter = await within(accounts).findByText('CSV exporter');
      await waitFor(() => expect(exporter).toBeVisible());
      expect(post).toHaveBeenCalledWith(
        `${base}/insights/events/accounts`,
        expect.objectContaining({
          params: { path },
          body: {
            event: failed,
            from: fromAt,
            until: untilAt,
            cohort: cohort.key,
            cohort_refreshed_at: cohort.refreshed_at,
            where,
          },
        })
      );
      await user.keyboard('{Escape}');
      await waitFor(() => expect(accounts).not.toBeVisible());
    }
  }, 15_000);

  it('keeps property filters through period comparisons, drill-downs, and pinned ratios', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const from = '2026-12-14T00:00:00.000Z';
    const until = '2026-12-21T00:00:00.000Z';
    const previousFrom = '2026-12-07T00:00:00.000Z';
    const [failed, attempted] = ['export_failed', 'export_attempted'];
    const where = { format: 'csv', source: 'api:public' };
    const cohort = {
      key: 'exporters',
      members: 50,
      refreshed_at: '2026-12-21T10:30:00Z',
      truncated: false,
    };
    const series = (event: string, from: string, until: string, events: number) => ({
      event,
      from,
      until,
      interval: 'week',
      unit: 'customer',
      cohort,
      points: [{ start: from, events, units: 1, value: 0 }],
    });
    const current = {
      events: series(failed, from, until, 9),
      comparison_events: series(attempted, from, until, 500),
    };
    const previous = {
      events: series(failed, previousFrom, from, 11),
      comparison_events: series(attempted, previousFrom, from, 1000),
    };
    const periods = { current, previous, buckets: 1, requested_buckets: 1 };
    const board = {
      id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      name: 'Reliability',
      report_keys: [],
      revision: 1,
    };
    const key = 'events-week-over-week-exports';
    const name = 'Week over week exports';
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = {
      events: [failed, attempted].map((event) => ({ name: event, last_seen: until })),
    };
    extraGet[base + '/cohorts'] = { cohorts: [cohort] };
    extraGet[base + '/insights/events'] = current.events;
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/dashboards'] = { dashboards: [board] };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key,
      kind: 'events',
      from,
      until,
      ...current,
      period_comparison: periods,
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/insights/events/pair')
        return ok({ primary: current.events, comparison: current.comparison_events });
      if (url === base + '/insights/events/periods') return ok(periods);
      if (url === base + '/insights/events/accounts') {
        const {
          from: first,
          until: last,
          event,
        } = (options as { body: { from: string; until: string; event: string } }).body;
        const isPrevious = first === previousFrom;
        return ok({
          from: first,
          until: last,
          total: 1,
          events: isPrevious ? 1000 : 9,
          accounts: [
            {
              customer_id: event,
              name: isPrevious ? 'Previous exporter' : 'Current exporter',
              first_at: first,
              last_at: first,
              events: 1,
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const saved = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [saved] };
        return ok(saved);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const put = spyApi('PUT').mockImplementation(async (url) => {
      if (url !== base + '/insights/dashboards/{dashboard}')
        throw new Error('Unexpected PUT ' + url);
      const updated = { ...board, report_keys: [key], revision: 2 };
      extraGet[base + '/insights/dashboards'] = { dashboards: [updated] };
      return ok(updated);
    });

    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging'
    );
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Interval'), 'week');
    await user.selectOptions(screen.getByLabelText('Lookback'), '7');
    await user.selectOptions(await screen.findByLabelText('Cohort', { exact: true }), cohort.key);
    for (const [key, value] of Object.entries(where)) {
      await user.type(screen.getByLabelText('Property key'), key);
      await user.type(screen.getByRole('textbox', { name: 'Exact value' }), value);
      await user.click(screen.getByRole('button', { name: 'Apply filter' }));
    }
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        base + '/insights/events',
        expect.objectContaining({
          params: expect.objectContaining({
            query: expect.objectContaining({ where: ['format:csv', 'source:api:public'] }),
          }),
        })
      )
    );
    await user.selectOptions(screen.getByLabelText('Compare events'), attempted);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        base + '/insights/events/pair',
        expect.objectContaining({ body: expect.objectContaining({ where }) })
      )
    );
    await user.click(screen.getByRole('button', { name: 'Event ratio' }));
    await user.click(screen.getByRole('checkbox', { name: 'Compare to previous period' }));
    const table = await screen.findByRole('table', { name: 'Weekly period comparison data' });
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/periods',
      expect.objectContaining({
        params: { path },
        body: {
          event: failed,
          comparison_event: attempted,
          cohort: cohort.key,
          interval: 'week',
          range_days: 7,
          where,
        },
      })
    );
    expect(within(table).getByText('1.8%')).toBeVisible();
    expect(within(table).getByText('1.1%')).toBeVisible();
    expect(within(table).getByText('+0.7 pp')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Total events' }));
    expect(within(table).getByText('export_failed · -2 (-18.2%)')).toBeVisible();
    expect(within(table).getByText('export_attempted · -500 (-50%)')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Event ratio' }));
    for (const [label, event, start, end, account] of [
      ['previous', attempted, previousFrom, from, 'Previous exporter'],
      ['current', failed, from, until, 'Current exporter'],
    ]) {
      await user.click(
        within(table).getByRole('button', {
          name: new RegExp(`View ${label} period accounts for ${event}`),
        })
      );
      const drawer = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
      expect(await within(drawer).findByText(account)).toBeInTheDocument();
      expect(post).toHaveBeenCalledWith(
        base + '/insights/events/accounts',
        expect.objectContaining({
          params: { path },
          body: {
            event,
            from: start,
            until: end,
            cohort: cohort.key,
            cohort_refreshed_at: cohort.refreshed_at,
            where,
          },
        })
      );
      await user.keyboard('{Escape}');
      await waitFor(() => expect(drawer).not.toBeVisible());
    }
    await user.type(screen.getByLabelText('Report name'), name);
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          key,
          range_days: 7,
          events: {
            event: failed,
            interval: 'week',
            where,
            trend: {
              metric: 'event_ratio',
              cohort: cohort.key,
              comparison_event: attempted,
              compare_previous_period: true,
            },
          },
        }),
      })
    );
    expect(screen.getByRole('checkbox', { name: 'Compare to previous period' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Remove format filter' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Dashboards' }));
    await user.selectOptions(await screen.findByLabelText('Open a dashboard'), board.id);
    await user.selectOptions(await screen.findByLabelText('Saved report'), key);
    await user.click(screen.getByRole('button', { name: 'Pin report' }));
    expect(
      await screen.findByRole('img', { name: 'Current period, Previous period' })
    ).toBeVisible();
    expect(
      within(screen.getByRole('list', { name: 'Applied property filters' })).getByText(
        'format = csv'
      )
    ).toBeVisible();
    expect(put).toHaveBeenCalledWith(
      base + '/insights/dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: board.id } },
        body: { revision: 1, report_keys: [key] },
      })
    );
  }, 15_000);

  it('compares two events, distinguishes unavailable ratios from zero, and pins the saved chart', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const from = '2026-12-07T10:00:00.123456Z';
    const until = '2026-12-22T11:00:00.654321Z';
    const firstWeek = '2026-12-07T00:00:00Z';
    const secondWeek = '2026-12-14T00:00:00Z';
    const thirdWeek = '2026-12-21T00:00:00Z';
    const [failed, attempted] = ['export_failed', 'export_attempted'];
    const cohort = {
      key: 'exporters',
      members: 10,
      refreshed_at: '2026-12-22T08:30:00Z',
      truncated: false,
    };
    const series = (event: string, buckets: Array<[string, number, number]>) => ({
      event,
      from,
      until,
      interval: 'week',
      unit: 'customer',
      cohort,
      points: buckets.map(([start, events, units]) => ({ start, events, units, value: 0 })),
    });
    const pair = {
      primary: series(failed, [
        [firstWeek, 2, 1],
        [secondWeek, 1, 1],
      ]),
      comparison: series(attempted, [
        [firstWeek, 8, 4],
        [thirdWeek, 4, 3],
      ]),
    };
    const board = {
      id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      name: 'Export reliability',
      report_keys: [],
      revision: 1,
    };
    const key = 'events-export-failure-rate';
    const name = 'Export failure rate';
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = {
      events: [failed, attempted].map((event) => ({ name: event, last_seen: until })),
    };
    extraGet[base + '/cohorts'] = { cohorts: [cohort] };
    extraGet[base + '/insights/events'] = pair.primary;
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/dashboards'] = { dashboards: [board] };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key,
      kind: 'events',
      from,
      until,
      events: pair.primary,
      comparison_events: pair.comparison,
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/insights/events/pair') return ok(pair);
      if (url === base + '/insights/events/accounts') {
        const { event } = (options as { body: { event: string } }).body;
        return ok({
          from,
          until: secondWeek,
          total: event === failed ? 1 : 4,
          events: event === failed ? 2 : 8,
          accounts: [
            {
              customer_id: event,
              name:
                event === failed
                  ? 'Account with a failed export'
                  : 'Account with an export attempt',
              first_at: from,
              last_at: from,
              events: 2,
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const saved = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [saved] };
        return ok(saved);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const put = spyApi('PUT').mockImplementation(async (url) => {
      if (url !== base + '/insights/dashboards/{dashboard}')
        throw new Error('Unexpected PUT ' + url);
      const updated = { ...board, report_keys: [key], revision: 2 };
      extraGet[base + '/insights/dashboards'] = { dashboards: [updated] };
      return ok(updated);
    });

    await mount('/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging');
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Interval'), 'week');
    await user.selectOptions(await screen.findByLabelText('Cohort', { exact: true }), cohort.key);
    await user.selectOptions(screen.getByLabelText('Compare events'), attempted);
    expect(await screen.findByRole('img', { name: failed + ', ' + attempted })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/pair',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          event: failed,
          comparison_event: attempted,
          interval: 'week',
          cohort: cohort.key,
        }),
      })
    );
    await user.click(screen.getByRole('button', { name: 'Event ratio' }));
    const table = screen.getByRole('table', { name: 'Weekly event comparison data' });
    const rateRow = within(table).getByRole('row', { name: /25%/ });
    expect(within(rateRow).getByText('2')).toBeVisible();
    expect(within(rateRow).getByText('8')).toBeVisible();
    expect(within(table).getByLabelText('Ratio unavailable')).toBeVisible();
    expect(within(table).getByText('0%')).toBeVisible();
    await user.click(
      within(rateRow).getByRole('button', { name: /View accounts for export_attempted/ })
    );
    const drawer = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
    expect(await within(drawer).findByText('Account with an export attempt')).toBeInTheDocument();
    await user.selectOptions(within(drawer).getByLabelText('Series'), 'primary');
    expect(await within(drawer).findByText('Account with a failed export')).toBeInTheDocument();
    for (const event of [attempted, failed]) {
      expect(post).toHaveBeenCalledWith(
        base + '/insights/events/accounts',
        expect.objectContaining({
          params: { path },
          body: {
            event,
            from,
            until: '2026-12-14T00:00:00.000Z',
            cohort: cohort.key,
            cohort_refreshed_at: cohort.refreshed_at,
          },
        })
      );
    }
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());
    await user.type(screen.getByLabelText('Report name'), name);
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          key,
          events: {
            event: failed,
            interval: 'week',
            trend: { metric: 'event_ratio', comparison_event: attempted, cohort: cohort.key },
          },
        }),
      })
    );
    expect(screen.getByLabelText('Compare events')).toHaveValue(attempted);
    expect(screen.getByRole('button', { name: 'Event ratio' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await user.click(screen.getByRole('link', { name: 'Dashboards' }));
    await user.selectOptions(await screen.findByLabelText('Open a dashboard'), board.id);
    await user.selectOptions(await screen.findByLabelText('Saved report'), key);
    await user.click(screen.getByRole('button', { name: 'Pin report' }));
    expect(await screen.findByRole('img', { name: failed + ' ÷ ' + attempted })).toBeVisible();
    expect(put).toHaveBeenCalledWith(
      base + '/insights/dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: board.id } },
        body: { revision: 1, report_keys: [key] },
      })
    );
  }, 15_000);

  it('compares live retention cohorts, drills into eligibility, and pins the saved report', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const from = '2026-11-18T00:00:00Z';
    const until = '2026-12-16T00:00:00Z';
    const asOf = '2026-12-16T12:00:00.123456Z';
    const returnWindow = { from: '2026-12-02T00:00:00Z', until: '2026-12-09T00:00:00Z' };
    const activityRoute = base + '/insights/accounts/{customer}/activity';
    const first = {
      key: 'scheduled-exporters',
      members: 10,
      refreshed_at: '2026-12-16T11:30:00Z',
      truncated: false,
    };
    const second = {
      key: 'active-accounts',
      members: 20,
      refreshed_at: '2026-12-16T11:45:00Z',
      truncated: false,
    };
    const primary = { units: 5, rates: [0.5], eligible: [2], returned: [1] };
    const baseline = { units: 8, rates: [0.25], eligible: [4], returned: [1] };
    const comparison = {
      from,
      until,
      as_of: asOf,
      period: 'week',
      periods: 4,
      primary,
      baseline,
      primary_cohort: first,
      baseline_cohort: second,
      truncated: false,
    };
    const retention = {
      ...comparison,
      unit: 'customer',
      overall: primary,
      cohorts: [],
      cohort: first,
      comparison,
    };
    const query = {
      start: { event: 'setup_completed' },
      return: { event: 'report_viewed' },
      cohort: first.key,
      comparison_cohort: second.key,
      period: 'week',
      periods: 4,
    };
    const reportKey = 'retention-live-export-retention';
    const name = 'Live export retention';
    const board = {
      id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      name: 'Adoption review',
      report_keys: [],
      revision: 1,
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = {
      events: [query.start, query.return].map(({ event }) => ({ name: event, last_seen: from })),
    };
    extraGet[base + '/cohorts'] = { cohorts: [first, second] };
    extraGet[activityRoute] = {
      ...returnWindow,
      events: [
        { id: '8', event: 'export_settings_changed', at: returnWindow.from, properties: {} },
      ],
    };
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/dashboards'] = { dashboards: [board] };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key: reportKey,
      kind: 'retention',
      from,
      until,
      retention,
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/insights/retention') return ok(retention);
      if (url === base + '/insights/retention/accounts') {
        const { retention: selected, outcome } = (
          options as { body: { retention: { cohort: string }; outcome: string } }
        ).body;
        return ok({
          from,
          until,
          eligible: selected.cohort === first.key ? 2 : 4,
          returned: 1,
          truncated: false,
          accounts: [
            {
              customer_id: selected.cohort,
              name:
                selected.cohort === first.key
                  ? 'Shared exporter'
                  : 'Active account that ' + outcome,
              first_at: from,
              period_from: returnWindow.from,
              period_until: returnWindow.until,
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const saved = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [saved] };
        return ok(saved);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const put = spyApi('PUT').mockImplementation(async (url) => {
      if (url !== base + '/insights/dashboards/{dashboard}')
        throw new Error('Unexpected PUT ' + url);
      const updated = { ...board, revision: 2, report_keys: [reportKey] };
      extraGet[base + '/insights/dashboards'] = { dashboards: [updated] };
      return ok(updated);
    });

    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=retention&env=staging'
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('First event'), query.start.event);
    await user.type(screen.getByLabelText('Return event'), query.return.event);
    await user.selectOptions(screen.getByLabelText('Account cohort'), 'live:' + first.key);
    await user.selectOptions(screen.getByLabelText('Compare cohorts'), second.key);
    await user.click(screen.getByRole('button', { name: 'Compare retention' }));
    const table = await screen.findByRole('table', { name: 'Account cohort retention comparison' });
    expect(within(table).getByText('+25 pp')).toBeVisible();
    expect(within(table).getByText('1 of 2')).toBeVisible();
    expect(within(table).getByText('1 of 4')).toBeVisible();
    expect(within(table).getAllByText('Pending')).toHaveLength(6);
    expect(post).toHaveBeenCalledWith(
      base + '/insights/retention',
      expect.objectContaining({ params: { path }, body: expect.objectContaining(query) })
    );

    await user.click(
      within(table).getByRole('button', { name: 'View accounts for Scheduled exporters, week 1' })
    );
    let drawer = await screen.findByRole('dialog');
    await waitFor(() => expect(within(drawer).getByText('Shared exporter')).toBeVisible());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());
    await user.click(
      within(table).getByRole('button', { name: 'View accounts for Active accounts, week 1' })
    );
    drawer = await screen.findByRole('dialog');
    await user.click(within(drawer).getByRole('button', { name: 'Missed (3)' }));
    await waitFor(() =>
      expect(within(drawer).getByText('Active account that missed')).toBeVisible()
    );
    await user.click(
      within(drawer).getByRole('button', { name: 'View activity for Active account that missed' })
    );
    const activity = within(drawer).getByRole('region', { name: 'Account activity' });
    expect(await within(activity).findByText('export_settings_changed')).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      activityRoute,
      expect.objectContaining({
        params: {
          path: { ...path, customer: second.key },
          query: expect.objectContaining(returnWindow),
        },
      })
    );
    await user.click(within(activity).getByRole('button', { name: 'Back to accounts' }));
    expect(within(drawer).getByRole('button', { name: 'Missed (3)' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    for (const [cohort, outcome] of [
      [first, 'returned'],
      [second, 'missed'],
    ] as const) {
      expect(post).toHaveBeenCalledWith(
        base + '/insights/retention/accounts',
        expect.objectContaining({
          params: { path },
          body: expect.objectContaining({
            retention: expect.objectContaining({
              cohort: cohort.key,
              comparison_cohort: undefined,
              from,
              until,
            }),
            cohort_refreshed_at: cohort.refreshed_at,
            as_of: asOf,
            outcome,
            period: 1,
          }),
        })
      );
    }
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());
    await user.type(screen.getByLabelText('Report name'), name);
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          key: reportKey,
          retention: expect.objectContaining(query),
        }),
      })
    );
    await user.click(screen.getByRole('link', { name: 'Dashboards' }));
    await user.selectOptions(await screen.findByLabelText('Open a dashboard'), board.id);
    await user.selectOptions(await screen.findByLabelText('Saved report'), reportKey);
    await user.click(screen.getByRole('button', { name: 'Pin report' }));
    const preview = await screen.findByRole('table', {
      name: 'Account cohort retention comparison',
    });
    expect(within(preview).getByText('+25 pp')).toBeVisible();
    expect(put).toHaveBeenCalledWith(
      base + '/insights/dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: board.id } },
        body: { revision: 1, report_keys: [reportKey] },
      })
    );
    await user.click(screen.getByRole('link', { name: 'Open ' + name + ' report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(screen.getByLabelText('Account cohort')).toHaveValue('live:' + first.key);
    expect(screen.getByLabelText('Compare cohorts')).toHaveValue(second.key);
  }, 15_000);

  it('configures and disables a saved funnel alert without replacing its query or digest', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const channel = { id: 'channel-1', name: 'product-team', kind: 'slack' };
    const definition = {
      key: 'activation',
      name: 'Activation funnel',
      kind: 'funnel',
      range_days: 7,
      funnel: {
        window: '24h',
        steps: [{ event: 'signup' }, { event: 'activated', where: { source: 'self-serve' } }],
      },
      digest: 'weekly',
      channel_ids: [channel.id],
    };
    const alert = { comparison: 'lt', threshold: 0.255 };
    const initialVersion = '2026-12-16T09:00:00.123456Z';
    const savedVersion = '2026-12-16T10:00:00.123457Z';
    const checked = '2026-12-16T10:15:00Z';
    const savedPath = `${base}/insights/saved`;
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[`${base}/insights/event-catalog`] = { events: [] };
    extraGet[`${base}/insights/notification-channels`] = [channel];
    extraGet[`${base}/insights/events`] = { property_keys: ['device', 'signup_source'] };
    extraGet[savedPath] = {
      insights: [{ ...definition, updated_at: initialVersion, alert_state: 'ok' }],
    };
    spyApi('POST').mockResolvedValue(
      ok({ from: initialVersion, until: checked, steps: [], truncated: false })
    );
    const put = spyApi('PUT').mockImplementation(async (_, options) => {
      const { body } = options as { body: { alert?: typeof alert } };
      const report = body.alert
        ? {
            ...definition,
            alert: body.alert,
            updated_at: savedVersion,
            last_run_at: checked,
            last_value: body.alert.comparison === 'previous_period_drop' ? 0.05 : 0.2,
            alert_state: 'firing',
          }
        : { ...definition, updated_at: checked, alert_state: 'ok' };
      extraGet[savedPath] = { insights: [report] };
      return ok(report);
    });

    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&env=staging&report=activation'
    );
    const user = userEvent.setup();
    const panel = within(await screen.findByRole('region', { name: 'Conversion alert' }));
    await user.click(panel.getByRole('button', { name: 'Configure alert' }));
    const slack = await panel.findByRole('checkbox', { name: /product-team/ });
    expect(slack).toBeChecked();
    const threshold = panel.getByLabelText('Conversion threshold (%)');
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.type(threshold, '101');
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.clear(threshold);
    await user.type(threshold, '25.5');
    await user.click(panel.getByRole('button', { name: 'Save alert' }));

    expect(await panel.findByText('Firing')).toBeVisible();
    expect(panel.getByText('Below 25.5%')).toBeVisible();
    expect(panel.getByText('20%')).toBeVisible();
    expect(
      panel.getByText('Last checked').nextElementSibling?.querySelector('time')
    ).toHaveAttribute('datetime', '2026-12-16T10:15:00.000Z');
    expect(get).toHaveBeenCalledWith(
      `${base}/insights/notification-channels`,
      expect.objectContaining({ params: { path } })
    );
    expect(get).not.toHaveBeenCalledWith('/v1/notification-channels', expect.anything());
    expect(put).toHaveBeenNthCalledWith(1, `${savedPath}/{key}`, {
      params: {
        path: { ...path, key: definition.key },
        query: { expected_updated_at: initialVersion },
      },
      body: { ...definition, alert },
    });

    await user.click(panel.getByRole('button', { name: 'Edit alert' }));
    await user.click(panel.getByRole('checkbox', { name: 'Alert enabled' }));
    await user.click(panel.getByRole('button', { name: 'Turn off alert' }));
    expect(await panel.findByRole('button', { name: 'Configure alert' })).toBeVisible();
    expect(put).toHaveBeenNthCalledWith(2, `${savedPath}/{key}`, {
      params: {
        path: { ...path, key: definition.key },
        query: { expected_updated_at: savedVersion },
      },
      body: definition,
    });

    await user.click(panel.getByRole('button', { name: 'Configure alert' }));
    await user.selectOptions(panel.getByLabelText('Alert condition'), 'previous');
    expect(panel.getByLabelText('Conversion drop threshold (percentage points)')).toHaveValue(5);
    const minimum = panel.getByLabelText('Minimum entrants per period');
    expect(minimum).toHaveValue(100);
    await user.clear(minimum);
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.type(minimum, '125');
    const entryProperty = panel.getByLabelText('Alert breakdown property (optional)');
    const suggestions = document.getElementById(entryProperty.getAttribute('list') ?? '');
    await waitFor(() =>
      expect(suggestions?.querySelector('option[value="device"]')).toBeInTheDocument()
    );
    await user.type(entryProperty, 'device.type');
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.clear(entryProperty);
    await user.type(entryProperty, 'device');
    await user.click(panel.getByRole('button', { name: 'Save alert' }));
    expect(await panel.findByText('5 pp or more')).toBeVisible();
    expect(panel.getByText('-5 pp')).toBeVisible();
    expect(panel.getByText(/125 entrants in each/)).toBeVisible();
    expect(panel.getByText('device')).toBeVisible();
    expect(put).toHaveBeenNthCalledWith(3, `${savedPath}/{key}`, {
      params: {
        path: { ...path, key: definition.key },
        query: { expected_updated_at: checked },
      },
      body: {
        ...definition,
        alert: {
          comparison: 'previous_period_drop',
          threshold: 0.05,
          min_entrants: 125,
          segment_property: 'device',
        },
      },
    });
    await user.click(panel.getByRole('button', { name: 'Edit alert' }));
    expect(panel.getByLabelText('Alert breakdown property (optional)')).toHaveValue('device');
  }, 15_000);

  it('reopens a saved retention breach and investigates the accounts that missed the checkpoint', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const savedPath = `${base}/insights/saved`;
    const channel = { id: 'channel-1', name: 'product-team', kind: 'slack' };
    const originalVersion = '2026-12-16T09:00:00.123456Z';
    const checked = '2026-12-16T10:15:00Z';
    const definition = {
      key: 'checkout',
      name: 'Checkout retention',
      kind: 'retention',
      range_days: 28,
      retention: {
        start: { event: 'checkout' },
        return: { event: 'paid' },
        period: 'day',
        periods: 7,
        unit: 'customer',
      },
      digest: 'weekly',
      channel_ids: [channel.id],
    };
    const alert = {
      comparison: 'retention_period_drop',
      threshold: 0.1,
      min_entrants: 50,
      segment_property: 'device',
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[`${base}/insights/event-catalog`] = { events: [] };
    extraGet[`${base}/insights/notification-channels`] = [channel];
    extraGet[savedPath] = {
      insights: [{ ...definition, updated_at: originalVersion, alert_state: 'ok' }],
    };
    extraGet[`${base}/insights/retention`] = {
      from: '2026-12-01T00:00:00Z',
      until: checked,
      unit: 'customer',
      period: 'day',
      periods: 7,
      overall: { units: 0, eligible: [], returned: [], rates: [] },
      cohorts: [],
      truncated: false,
    };
    const put = spyApi('PUT').mockImplementation(async () => {
      const report = {
        ...definition,
        updated_at: checked,
        last_run_at: checked,
        last_value: 0.1,
        alert_state: 'firing',
        alert,
      };
      extraGet[savedPath] = { insights: [report] };
      return ok(report);
    });
    const url =
      '/dashboard/projects/shop?tab=analytics&analyticsOrg=acme-corp&analyticsView=retention&env=staging&report=checkout';
    await mount(url);
    const user = userEvent.setup();
    const panel = within(await screen.findByRole('region', { name: 'Retention regression alert' }));
    await user.click(panel.getByRole('button', { name: 'Configure alert' }));
    expect(await panel.findByRole('checkbox', { name: /product-team/ })).toBeChecked();
    const threshold = panel.getByLabelText('Drop threshold (percentage points)');
    await user.clear(threshold);
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.type(threshold, '10');
    const property = panel.getByLabelText('Alert breakdown property (optional)');
    await user.type(property, 'device.type');
    expect(panel.getByRole('button', { name: 'Save alert' })).toBeDisabled();
    await user.clear(property);
    await user.type(property, 'device');
    await user.click(panel.getByRole('button', { name: 'Save alert' }));
    expect(await panel.findByText(/Day 7 retention drops by 10 pp/)).toBeVisible();
    expect(panel.getByText('device')).toBeVisible();
    expect(put).toHaveBeenCalledWith(`${savedPath}/{key}`, {
      params: {
        path: { ...path, key: 'checkout' },
        query: { expected_updated_at: originalVersion },
      },
      body: { ...definition, alert },
    });

    const id = 'de5181ac-0000-4000-8000-000000000001';
    const historyPath = `${savedPath}/{key}/retention-alert-history/{alert_id}`;
    extraGet[historyPath] = {
      id,
      occurred_at: checked,
      transition: 'fired',
      report_name: definition.name,
      alert,
      period: 'day',
      checkpoint: 7,
      unit: 'customer',
      drop: 0.1,
      missed_accounts_captured: true,
      can_notify_missed_target: true,
      return_step: { event: 'paid', where: { result: 'settled' } },
      current: {
        from: '2026-12-08T00:00:00Z',
        until: '2026-12-09T00:00:00Z',
        eligible: 50,
        returned: 30,
        rate: 0.6,
      },
      previous: {
        from: '2026-12-07T00:00:00Z',
        until: '2026-12-08T00:00:00Z',
        eligible: 50,
        returned: 35,
        rate: 0.7,
      },
      segments: {
        property: 'device',
        within_segment: 0.0875,
        cohort_mix: 0.0125,
        rows: [
          {
            kind: 'value',
            value: 'mobile',
            previous: { eligible: 30, returned: 24, rate: 0.8 },
            current: { eligible: 25, returned: 15, rate: 0.6 },
            contribution: 0.18,
            within_segment: 0.11,
            cohort_mix: 0.07,
          },
          {
            kind: 'value',
            value: 'desktop',
            previous: { eligible: 20, returned: 11, rate: 0.55 },
            current: { eligible: 25, returned: 15, rate: 0.6 },
            contribution: -0.08,
            within_segment: -0.0225,
            cohort_mix: -0.0575,
          },
        ],
      },
    };
    const missedPath = `${historyPath}/segments/{segment}/missed-accounts`;
    const activityPath = `${base}/insights/accounts/{customer}/activity`;
    const account = {
      customer_id: '755af000-0000-4000-8000-000000000001',
      name: 'Mobile customer',
    };
    const checkpoint = { from: '2026-12-15T00:00:00Z', until: '2026-12-16T00:00:00Z' };
    extraGet[missedPath] = {
      ...checkpoint,
      total: 10,
      missed: 10,
      accounts: [account],
      next_cursor: account.customer_id,
    };
    extraGet[activityPath] = {
      ...checkpoint,
      events: [{ id: 'event-1', event: 'checkout_cancelled', at: checkpoint.from, properties: {} }],
    };
    cleanup();
    const { get } = await mount(url + '&retentionAlert=' + id);
    const snapshot = within(
      await screen.findByRole('region', { name: 'Saved retention alert comparison' })
    );
    const cohorts = within(snapshot.getByRole('table', { name: 'Retention alert cohorts' }));
    expect(cohorts.getByText('70%')).toBeVisible();
    expect(cohorts.getByText('60%')).toBeVisible();
    expect(cohorts.getByText('35 / 50')).toBeVisible();
    expect(cohorts.getByText('30 / 50')).toBeVisible();
    expect(snapshot.getByText('10 pp')).toBeVisible();
    expect(snapshot.getByText('+8.75 pp')).toBeVisible();
    expect(snapshot.getByText('+1.25 pp')).toBeVisible();
    const breakdown = within(
      snapshot.getByRole('table', { name: 'Contributions to the retention drop' })
    );
    const mobile = within(breakdown.getByRole('row', { name: /mobile/ }));
    expect(mobile.getByText('24 / 30')).toBeVisible();
    expect(mobile.getByText('80%')).toBeVisible();
    expect(mobile.getByText('+18 pp')).toBeVisible();
    expect(breakdown.getByRole('row', { name: /desktop.*-8 pp/ })).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      historyPath,
      expect.objectContaining({ params: { path: { ...path, key: 'checkout', alert_id: id } } })
    );
    expect(get).not.toHaveBeenCalledWith(`${base}/insights/retention`, expect.anything());
    await user.click(mobile.getByRole('button', { name: 'View 10 missed accounts for mobile' }));
    const modal = within(await screen.findByRole('dialog', { name: /missed Day 7.*mobile/ }));
    expect(await modal.findByText('1 of 10 accounts')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      missedPath,
      expect.objectContaining({
        params: { path: { ...path, key: 'checkout', alert_id: id, segment: 0 }, query: undefined },
      })
    );
    extraGet[missedPath] = {
      ...checkpoint,
      total: 10,
      missed: 10,
      accounts: Array.from({ length: 9 }, (_, index) => ({
        customer_id: `755af000-0000-4000-8000-0000000000${index + 10}`,
        name: `Saved account ${index + 2}`,
      })),
    };
    await user.click(modal.getByRole('button', { name: 'Load more accounts' }));
    expect(await modal.findByText('10 of 10 accounts')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      missedPath,
      expect.objectContaining({
        params: {
          path: { ...path, key: 'checkout', alert_id: id, segment: 0 },
          query: { after: account.customer_id },
        },
      })
    );
    await user.click(modal.getByRole('button', { name: 'View activity for Mobile customer' }));
    expect(await modal.findByText('checkout_cancelled')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      activityPath,
      expect.objectContaining({
        params: {
          path: { ...path, customer: account.customer_id },
          query: expect.objectContaining(checkpoint),
        },
      })
    );
    await user.click(modal.getByRole('button', { name: 'Back to accounts' }));
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-18T10:15:00Z'));
    await user.click(modal.getByRole('button', { name: 'Save as follow-up cohort' }));
    expect(modal.getByLabelText('Follow-up window')).toHaveValue('14');
    const targetField = modal.getByRole('spinbutton', { name: /Return target/ });
    await user.type(targetField, '30');
    const notify = modal.getByRole('checkbox', { name: /Notify if target is missed/ });
    expect(notify).not.toBeChecked();
    await user.click(notify);
    const followUpRoute = `${historyPath}/segments/{segment}/follow-up-cohort`;
    const progressRoute = `${base}/insights/saved-cohorts/{cohort_id}/retention-follow-up`;
    const cohort = {
      id: 'a15d9713-1122-4333-8444-123456789001',
      name: 'Mobile checkout follow-up',
      captured_at: checked,
      accounts: 10,
      source: {
        funnel: { steps: [] },
        step: 0,
        event: null,
        retention_follow_up: {
          report_key: 'checkout',
          report_name: definition.name,
          alert_id: id,
          alert_at: checked,
          segment_index: 0,
          segment_property: 'device',
          segment_kind: 'value',
          segment_value: 'mobile',
          return_step: { event: 'paid', where: { result: 'settled' } },
          follow_up_days: 14,
          target_return_rate_bps: 3000,
          notify_if_target_missed: true,
        },
      },
    };
    extraGet[`${base}/insights/saved-cohorts`] = { cohorts: [cohort] };
    extraGet[progressRoute] = {
      from: checked,
      until: '2026-12-30T10:15:00Z',
      observed_until: '2026-12-18T10:15:00Z',
      status: 'observing',
      accounts: 10,
      available: 10,
      returned: 3,
      target_return_rate_bps: 3000,
    };
    const post = spyApi('POST').mockImplementation(async () => ok(cohort));
    await user.type(modal.getByLabelText('Cohort name'), cohort.name);
    clock.mockReturnValue(Date.parse('2026-12-24T10:15:00Z'));
    await user.selectOptions(modal.getByLabelText('Follow-up window'), '7');
    expect(modal.getByText(/Clear the target to save this cohort/)).toBeVisible();
    expect(modal.getByRole('button', { name: 'Save cohort' })).toBeDisabled();
    clock.mockReturnValue(Date.parse('2026-12-18T10:15:00Z'));
    await user.selectOptions(modal.getByLabelText('Follow-up window'), '14');
    await user.click(modal.getByRole('button', { name: 'Save cohort' }));
    expect(await modal.findByText('3 of 10 accounts returned')).toBeVisible();
    expect(modal.getByText('30% return target')).toBeVisible();
    expect(modal.getByText('Missed-target notifications enabled.')).toBeVisible();
    expect(modal.queryByText('Target met')).not.toBeInTheDocument();
    clock.mockRestore();
    expect(post).toHaveBeenCalledWith(followUpRoute, {
      params: { path: { ...path, key: 'checkout', alert_id: id, segment: 0 } },
      body: {
        name: cohort.name,
        follow_up_days: 14,
        target_return_rate_bps: 3000,
        notify_if_target_missed: true,
      },
    });
    expect(get).toHaveBeenCalledWith(
      progressRoute,
      expect.objectContaining({ params: { path: { ...path, cohort_id: cohort.id } } })
    );
    await user.click(modal.getByRole('link', { name: 'Open saved cohort' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('3 of 10 accounts returned')).toBeVisible();
    expect(screen.getByText('Missed-target notifications enabled.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open source retention alert' })).toHaveAttribute(
      'href',
      expect.stringContaining(`retentionAlert=${id}`)
    );
    const finalized = {
      from: checked,
      until: '2026-12-30T10:15:00Z',
      observed_until: '2026-12-30T10:15:00Z',
      finalized_at: '2026-12-30T10:16:00Z',
      status: 'complete',
      accounts: 10,
      available: 10,
      returned: 4,
      target_return_rate_bps: 3000,
      target_verdict: 'target_met',
    };
    extraGet[progressRoute] = finalized;
    const earlier = {
      ...finalized,
      from: '2026-12-01T10:15:00Z',
      until: '2026-12-15T10:15:00Z',
      observed_until: '2026-12-15T10:15:00Z',
      finalized_at: '2026-12-15T10:16:00Z',
      returned: 2,
      target_verdict: 'target_missed',
    };
    const priorId = 'a15d9713-1122-4333-8444-123456789002';
    const oldestId = 'a15d9713-1122-4333-8444-123456789003';
    const latestId = 'a15d9713-1122-4333-8444-123456789005';
    const finalizedHistory = {
      ...(extraGet[historyPath] as Record<string, unknown>),
      follow_ups: [
        {
          cohort_id: cohort.id,
          name: cohort.name,
          until: finalized.until,
          result: finalized,
          earlier_follow_ups: [
            { cohort_id: priorId, name: 'Previous mobile follow-up', result: earlier },
            {
              cohort_id: oldestId,
              name: 'November mobile follow-up',
              result: {
                ...earlier,
                from: '2026-11-01T10:15:00Z',
                until: '2026-11-15T10:15:00Z',
                observed_until: '2026-11-15T10:15:00Z',
                finalized_at: '2026-11-15T10:16:00Z',
                returned: 5,
                target_verdict: 'target_met',
              },
            },
          ],
          later_follow_ups: [
            {
              cohort_id: latestId,
              name: 'January mobile follow-up',
              result: {
                ...finalized,
                from: '2027-01-04T10:15:00Z',
                until: '2027-01-18T10:15:00Z',
                observed_until: '2027-01-18T10:15:00Z',
                finalized_at: '2027-01-18T10:16:00Z',
                returned: 6,
              },
            },
          ],
        },
      ],
    };
    extraGet[historyPath] = finalizedHistory;
    const boardsPath = `${base}/insights/dashboards`;
    const board = {
      id: 'a15d9713-1122-4333-8444-123456789004',
      name: 'Retention review',
      report_keys: [],
      revision: 1,
    };
    const card = {
      retention_follow_up: {
        report_key: 'checkout',
        alert_id: id,
        cohort_id: cohort.id,
        baseline_cohort_id: oldestId,
      },
    };
    const trendCard = {
      retention_recovery_trend: { report_key: 'checkout', alert_id: id, cohort_id: cohort.id },
    };
    let revision = board.revision;
    extraGet[boardsPath] = { dashboards: [board] };
    put.mockImplementation(async (url, options) => {
      if (url !== boardsPath + '/{dashboard}') throw new Error(`Unexpected PUT ${url}`);
      const { body } = options as { body: { revision: number; cards: AnalyticsDashboardCard[] } };
      expect(body.revision).toBe(revision);
      const updated = { ...board, revision: ++revision, cards: body.cards };
      extraGet[boardsPath] = { dashboards: [updated] };
      return ok(updated);
    });
    // Reopen the saved links after closeout, with a fresh query cache.
    cleanup();
    await mount(url + '&retentionAlert=' + id);
    const followUps = within(await screen.findByRole('region', { name: 'Retention follow-ups' }));
    expect(followUps.getByText('4 of 10 accounts returned (40%)')).toBeVisible();
    expect(followUps.getByText('Target met')).toBeVisible();
    expect(followUps.getByText(/Measurement cutoff/)).toBeVisible();
    const trendButton = followUps.getByRole('button', { name: 'View recovery trend' });
    await user.click(trendButton);
    const trend = within(followUps.getByRole('region', { name: 'Recovery trend' }));
    const chart = within(trend.getByRole('figure', { name: 'Return rate by follow-up cutoff' }));
    const points = chart.getAllByRole('link');
    expect(
      points.map((point) =>
        new URL(point.getAttribute('href')!, 'https://gregale.test').searchParams.get(
          'retentionCohort'
        )
      )
    ).toEqual([oldestId, priorId, cohort.id, latestId]);
    const marker = chart.getByRole<HTMLAnchorElement>('link', {
      name: /Previous mobile follow-up/,
    });
    expect(marker).toHaveAttribute('href', expect.stringContaining('env=staging'));
    expect(marker).toHaveAttribute('href', expect.stringContaining('analyticsOrg=acme-corp'));
    expect(parseFloat(marker.style.left)).toBeCloseTo((30 / 64) * 100);
    expect(marker.style.top).toBe('80%');
    const selected = within(trend.getByRole('group', { name: 'Selected follow-up' }));
    expect(selected.getByText('4 of 10 accounts returned (40%)')).toBeVisible();
    await user.hover(marker);
    expect(selected.getByText('2 of 10 accounts returned (20%)')).toBeVisible();
    expect(selected.getByText('Target missed')).toBeVisible();
    await user.click(trend.getByText('View trend data'));
    const trendData = within(trend.getByRole('table', { name: 'Saved recovery trend data' }));
    expect(
      within(trendData.getByRole('row', { name: /January mobile follow-up/ })).getByText('6 / 10')
    ).toBeVisible();
    await user.click(trendButton);
    await user.click(followUps.getByRole('button', { name: 'Compare follow-ups' }));
    const earlierFollowUp = followUps.getByRole('combobox', { name: 'Earlier follow-up' });
    expect(
      within(earlierFollowUp).queryByRole('option', { name: /January mobile follow-up/ })
    ).not.toBeInTheDocument();
    expect(
      followUps.queryByRole('table', { name: 'Follow-up comparison' })
    ).not.toBeInTheDocument();
    await user.selectOptions(earlierFollowUp, priorId);
    const comparison = within(
      await followUps.findByRole('table', { name: 'Follow-up comparison' })
    );
    expect(
      within(comparison.getByRole('row', { name: /Previous mobile follow-up/ })).getByText('2 / 10')
    ).toBeVisible();
    expect(comparison.getByText('20%')).toBeVisible();
    expect(comparison.getByText('40%')).toBeVisible();
    expect(comparison.getByText('Target missed')).toBeVisible();
    expect(followUps.getByText('+20 pp')).toBeVisible();
    await user.selectOptions(earlierFollowUp, oldestId);
    expect(await comparison.findByText('50%')).toBeVisible();
    expect(followUps.getByText('-10 pp')).toBeVisible();
    await user.click(followUps.getByRole('button', { name: 'Add to dashboard' }));
    await user.selectOptions(
      await followUps.findByLabelText('Dashboard', { exact: true }),
      board.id
    );
    await user.click(followUps.getByRole('button', { name: 'Pin to dashboard' }));
    await user.click(await followUps.findByRole('link', { name: 'Open dashboard' }));
    expect(put).toHaveBeenCalledWith(boardsPath + '/{dashboard}', {
      params: { path: { ...path, dashboard: board.id } },
      body: { revision: 1, cards: [card] },
    });
    const pinned = within(await screen.findByRole('list', { name: 'Pinned reports' }));
    const savedComparison = within(
      await pinned.findByRole('table', { name: 'Follow-up comparison' })
    );
    expect(
      savedComparison.getByRole('row', { name: /November mobile follow-up.*5 \/ 10.*50%/ })
    ).toBeVisible();
    expect(
      savedComparison.getByRole('row', { name: /Mobile checkout follow-up.*4 \/ 10.*40%/ })
    ).toBeVisible();
    expect(pinned.getByText('-10 pp')).toBeVisible();
    expect(savedComparison.getAllByText('Target met')).toHaveLength(2);
    const reopen = pinned.getByRole('link', { name: 'Open saved comparison' });
    const target = new URL(reopen.getAttribute('href')!, window.location.origin);
    expect(target.searchParams.get('analyticsOrg')).toBe(path.organization);
    expect(target.searchParams.get('env')).toBe(path.environment);
    expect(target.searchParams.get('retentionAlert')).toBe(id);
    expect(JSON.parse(target.searchParams.get('retentionFollowUp')!)).toEqual({
      cohort_id: cohort.id,
      baseline_cohort_id: oldestId,
    });
    await user.click(reopen);
    const reopened = within(await screen.findByRole('region', { name: 'Retention follow-ups' }));
    expect(reopened.getByRole('combobox', { name: 'Earlier follow-up' })).toHaveValue(oldestId);
    expect(reopened.getByText('-10 pp')).toBeVisible();
    await user.click(reopened.getByRole('button', { name: 'View recovery trend' }));
    await user.click(reopened.getByRole('button', { name: 'Pin recovery trend to dashboard' }));
    await user.selectOptions(
      await reopened.findByLabelText('Dashboard', { exact: true }),
      board.id
    );
    await user.click(reopened.getByRole('button', { name: 'Pin to dashboard' }));
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    await user.click(await reopened.findByRole('link', { name: 'Open dashboard' }));
    expect(put).toHaveBeenLastCalledWith(boardsPath + '/{dashboard}', {
      params: { path: { ...path, dashboard: board.id } },
      body: { revision: 2, cards: [card, trendCard] },
    });
    const trendPanel = within(
      (await screen.findByRole('heading', { name: 'Retention recovery trend' })).closest('li')!
    );
    const latest = within(trendPanel.getByRole('group', { name: 'Latest closeout' }));
    expect(latest.getByText('60%')).toBeVisible();
    expect(latest.getByText('+20 pp from previous closeout')).toBeVisible();
    expect(latest.getByText('Target met')).toBeVisible();
    const trendChart = within(
      trendPanel.getByRole('figure', { name: 'Return rate by follow-up cutoff' })
    );
    expect(trendChart.getAllByRole('link')).toHaveLength(4);

    const newCloseouts = Array.from({ length: 8 }, (_, index) => {
      const cutoff = Date.parse('2027-01-18T10:15:00Z') + (index + 1) * 14 * 86_400_000;
      const until = new Date(cutoff).toISOString();
      return {
        cohort_id: `a15d9713-1122-4333-8444-12345678910${index}`,
        name: `New mobile follow-up ${index + 1}`,
        result: {
          ...finalized,
          from: new Date(cutoff - 14 * 86_400_000).toISOString(),
          until,
          observed_until: until,
          finalized_at: new Date(cutoff + 60_000).toISOString(),
          returned: index === 7 ? 2 : 7,
          target_verdict: index === 7 ? 'target_missed' : 'target_met',
        },
      };
    });
    const [anchor] = finalizedHistory.follow_ups;
    extraGet[historyPath] = {
      ...finalizedHistory,
      follow_ups: [{ ...anchor, later_follow_ups: [...anchor.later_follow_ups, ...newCloseouts] }],
    };
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(await latest.findByText('20%')).toBeVisible();
    expect(latest.getByText('-50 pp from previous closeout')).toBeVisible();
    expect(latest.getByText('Target missed')).toBeVisible();
    expect(trendChart.getAllByRole('link')).toHaveLength(10);
    expect(
      trendChart.queryByRole('link', { name: /November mobile follow-up/ })
    ).not.toBeInTheDocument();
    expect(trendChart.getByRole('link', { name: /New mobile follow-up 8, 20%/ })).toHaveAttribute(
      'href',
      expect.stringContaining('retentionCohort=' + newCloseouts[7].cohort_id)
    );
    await user.click(trendPanel.getByRole('link', { name: 'Open source alert' }));
    const fromTrend = within(await screen.findByRole('region', { name: 'Retention follow-ups' }));
    await user.click(fromTrend.getByRole('link', { name: cohort.name }));
    expect(await screen.findByText('4 of 10 accounts returned (40%)')).toBeVisible();
    expect(screen.getByText('Target met')).toBeVisible();
  }, 15_000);

  it('prioritizes missed targets and upcoming closeouts in the environment follow-up inbox', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const cohortsPath = `${base}/insights/saved-cohorts`;
    extraGet['/v1/orgs'] = {
      orgs: [
        {
          id: 'org',
          slug: 'acme-corp',
          name: 'Acme',
          personal: false,
          plan: 'pro',
          status: 'active',
        },
      ],
    };
    setActiveOrg(path.organization);
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    const day = 86_400_000;
    const dayAt = (days: number) => new Date(Date.now() + days * day).toISOString();
    const alertId = 'de5181ac-0000-4000-8000-000000000001';
    const sample = (suffix: number, name: string, from: number): SavedAccountCohort => ({
      id: `a15d9713-1122-4333-8444-12345678900${suffix}`,
      name,
      accounts: 80,
      captured_at: dayAt(from),
      retention_alert_available: true,
      source: {
        funnel: { steps: [] },
        step: 0,
        event: null,
        retention_follow_up: {
          report_key: 'checkout',
          report_name: 'Checkout retention',
          alert_id: alertId,
          alert_at: dayAt(from),
          segment_index: 0,
          segment_kind: 'value',
          segment_property: 'device',
          segment_value: 'mobile',
          return_step: { event: 'paid' },
          follow_up_days: 14,
          target_return_rate_bps: 3000,
        },
      },
    });
    const missed = sample(1, 'Missed mobile target', -16);
    missed.retention_follow_up_result = {
      from: dayAt(-16),
      until: dayAt(-2),
      observed_until: dayAt(-2),
      finalized_at: dayAt(-2),
      status: 'complete',
      accounts: 80,
      available: 80,
      returned: 16,
      target_return_rate_bps: 3000,
      target_verdict: 'target_missed',
    };
    const soon = sample(2, 'Closes today', -13);
    const later = sample(3, 'Closes later', -6);
    const unavailable = sample(4, 'Archived billing cohort', -120);
    unavailable.source.retention_follow_up!.report_name = 'Billing retention';
    unavailable.retention_alert_available = false;
    unavailable.retention_follow_up_result = {
      from: dayAt(-120),
      until: dayAt(-106),
      observed_until: dayAt(-106),
      finalized_at: dayAt(-100),
      status: 'unavailable',
      accounts: 80,
      target_return_rate_bps: 3000,
      target_verdict: 'unavailable',
    };
    extraGet[cohortsPath] = {
      cohorts: [
        later,
        unavailable,
        soon,
        missed,
        {
          ...sample(5, 'Ordinary funnel cohort', -2),
          source: { funnel: { steps: [] }, step: 1, event: 'paid' },
        },
      ],
    };
    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=follow-ups&env=staging&analyticsOrg=acme-corp'
    );
    const inbox = within(await screen.findByRole('region', { name: 'Retention follow-ups inbox' }));
    expect(screen.getByRole('link', { name: 'Follow-ups' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    const table = within(inbox.getByRole('table', { name: 'Retention follow-ups' }));
    const rowNames = () => table.getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(rowNames()).toEqual([missed.name, soon.name, later.name, unavailable.name]);
    const missedRow = within(table.getByRole('row', { name: /Missed mobile target/ }));
    expect(missedRow.getByText('16 / 80')).toBeVisible();
    expect(missedRow.getByText('20%')).toBeVisible();
    expect(missedRow.getByText('30% target')).toBeVisible();
    expect(missedRow.getByText('Target missed')).toBeVisible();
    const cohortLink = missedRow.getByRole('link', { name: missed.name });
    const alertLink = missedRow.getByRole('link', { name: 'Open source alert for ' + missed.name });
    for (const link of [cohortLink, alertLink]) {
      const search = new URL(link.getAttribute('href')!, window.location.origin).searchParams;
      expect(search.get('analyticsOrg')).toBe(path.organization);
      expect(search.get('env')).toBe(path.environment);
    }
    expect(cohortLink).toHaveAttribute(
      'href',
      expect.stringContaining(`retentionCohort=${missed.id}`)
    );
    expect(alertLink).toHaveAttribute('href', expect.stringContaining(`retentionAlert=${alertId}`));
    const archivedRow = within(table.getByRole('row', { name: /Archived billing cohort/ }));
    expect(archivedRow.getByText('Billing retention')).toBeVisible();
    expect(archivedRow.getByText('Result unavailable')).toBeVisible();
    expect(archivedRow.getByText('Source alert unavailable')).toBeVisible();
    await userEvent.selectOptions(inbox.getByRole('combobox', { name: 'Status' }), 'open');
    expect(rowNames()).toEqual([soon.name, later.name]);
    expect(get).toHaveBeenCalledWith(cohortsPath, expect.objectContaining({ params: { path } }));
    expect(get).not.toHaveBeenCalledWith(
      `${cohortsPath}/{cohort_id}/retention-follow-up`,
      expect.anything()
    );
  });

  it('compares mature funnel periods and retains the exact entry bounds when opening accounts', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const query = {
      window: '24h',
      unit: 'customer',
      cohort: 'exporters',
      steps: [{ event: 'export_started' }, { event: 'export_completed', where: { format: 'csv' } }],
    };
    const cohort = {
      key: query.cohort,
      members: 500,
      refreshed_at: '2026-12-16T10:00:00Z',
      truncated: false,
    };
    const [start, middle, end] = [
      '2026-12-09T10:30:00.123456Z',
      '2026-12-12T10:30:00.123456Z',
      '2026-12-15T10:30:00.123456Z',
    ];
    const funnel = (
      from: string,
      until: string,
      entered: number,
      converted: number,
      p50: number,
      p90: number
    ) => ({
      from,
      until,
      unit: query.unit,
      window: query.window,
      cohort,
      truncated: false,
      steps: [
        {
          event: 'export_started',
          units: entered,
          conversion_from_first: 1,
          conversion_from_previous: 1,
        },
        {
          event: 'export_completed',
          units: converted,
          conversion_from_first: converted / entered,
          conversion_from_previous: converted / entered,
          timing: { samples: converted, p50_ms: p50, p90_ms: p90 },
        },
      ],
    });
    const current = funnel(middle, end, 100, 75, 120_000, 2_700_000);
    const previous = funnel(start, middle, 80, 64, 60_000, 2_400_000);
    const mobile = { property: 'device', kind: 'value', value: 'mobile' };
    const segments = {
      property: 'device',
      impact: { contribution: -0.05, conversion_rate_effect: -0.0625, entrant_mix_effect: 0.0125 },
      rows: [
        {
          filter: mobile,
          current: { entrants: 40, converted: 24 },
          previous: { entrants: 40, converted: 32 },
          impact: { contribution: -0.16, conversion_rate_effect: -0.09, entrant_mix_effect: -0.07 },
        },
        {
          filter: { property: 'device', kind: 'value', value: 'desktop' },
          current: { entrants: 60, converted: 51 },
          previous: { entrants: 40, converted: 32 },
          impact: {
            contribution: 0.11,
            conversion_rate_effect: 0.0275,
            entrant_mix_effect: 0.0825,
          },
        },
      ],
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[`${base}/insights/event-catalog`] = {
      events: query.steps.map(({ event }) => ({ name: event, last_seen: end })),
    };
    extraGet[`${base}/insights/events`] = { property_keys: ['device', 'plan'] };
    extraGet[`${base}/insights/saved`] = {
      insights: [
        {
          key: 'csv-exports',
          name: 'CSV export funnel',
          kind: 'funnel',
          range_days: 7,
          funnel: query,
        },
      ],
    };
    extraGet[`${base}/cohorts`] = { cohorts: [cohort] };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === `${base}/insights/funnel`) return ok(current);
      if (url === `${base}/insights/funnel/periods`) {
        const { body } = options as { body: { segment_property?: string } };
        return ok({
          current,
          previous,
          range_days: 3,
          requested_range_days: 7,
          ...(body.segment_property && { segments }),
        });
      }
      if (url === `${base}/insights/funnel/accounts`) {
        const {
          funnel: { from, until },
          segment,
          step,
        } = (
          options as {
            body: {
              funnel: { from: string; until: string };
              segment?: typeof mobile;
              step: number;
            };
          }
        ).body;
        const side = from === middle ? current : previous;
        return ok({
          from,
          until,
          as_of: '2026-12-16T10:30:00.123456Z',
          total: segment ? (step === 1 ? 40 : 32) : side.steps[1].units,
          truncated: false,
          accounts: [
            {
              customer_id: 'csv-acct',
              name: 'CSV exporter',
              window_ends_at: '2026-12-16T09:00:00Z',
              events: [
                { step: 1, event: 'export_started', at: '2026-12-15T09:00:00Z' },
                { step: 2, event: 'export_completed', at: '2026-12-15T11:00:00Z' },
              ],
            },
          ],
        });
      }
      throw new Error('Unexpected POST ' + url);
    });

    await mount(
      '/dashboard/projects/shop?tab=analytics&env=staging&report=csv-exports&funnelPeriods=true'
    );
    const user = userEvent.setup();
    expect(
      await screen.findByRole('checkbox', { name: 'Compare to previous period' })
    ).toBeChecked();
    const table = await screen.findByRole('table', { name: 'Funnel period comparison' });
    expect(screen.getByText(/shortened both entry periods to 3 days/)).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      `${base}/insights/funnel/periods`,
      expect.objectContaining({
        params: { path },
        body: { funnel: query, range_days: 7 },
      })
    );
    const completed = within(table)
      .getByRole('rowheader', { name: 'export_completed' })
      .closest('tr')!;
    expect(within(completed).getByText('-5 pp conversion')).toBeVisible();
    expect(within(completed).getByText('Median +1 min')).toBeVisible();
    expect(within(completed).getByText('90th percentile +5 min')).toBeVisible();
    expect(within(completed).getByText('75 accounts', { selector: 'span' })).toBeVisible();
    expect(within(completed).getByText('64 accounts', { selector: 'span' })).toBeVisible();

    for (const [period, side, slowest] of [
      ['Current period', current, false],
      ['Previous period', previous, true],
    ] as const) {
      await user.click(
        within(completed).getByRole('button', {
          name: slowest
            ? /View slowest previous period accounts/
            : /View current period accounts that reached export_completed/,
        })
      );
      const drawer = await screen.findByRole('dialog', {
        name: `${slowest ? 'Slowest accounts reaching' : 'Accounts that reached'} export_completed · ${period}`,
      });
      const account = await within(drawer).findByText('CSV exporter');
      await waitFor(() => expect(account).toBeVisible());
      expect(post).toHaveBeenCalledWith(
        `${base}/insights/funnel/accounts`,
        expect.objectContaining({
          params: { path },
          body: {
            funnel: { ...query, from: side.from, until: side.until },
            step: 2,
            outcome: 'reached',
            full_conversion_window: true,
            cohort_refreshed_at: cohort.refreshed_at,
            ...(slowest ? { sort: 'slowest' } : {}),
          },
        })
      );
      await user.keyboard('{Escape}');
      await waitFor(() => expect(drawer).not.toBeVisible());
    }

    await user.type(screen.getByLabelText('Entry property breakdown (optional)'), 'device');
    await user.click(screen.getByRole('button', { name: 'Compare periods' }));
    const segmentTable = await screen.findByRole('table', { name: 'Funnel segment comparison' });
    expect(post).toHaveBeenCalledWith(
      `${base}/insights/funnel/periods`,
      expect.objectContaining({
        params: { path },
        body: { funnel: query, range_days: 7, segment_property: 'device' },
      })
    );
    const mobileRow = within(segmentTable)
      .getByRole('rowheader', { name: 'mobile' })
      .closest('tr')!;
    expect(mobileRow).toHaveTextContent('60% · 24 converted');
    expect(mobileRow).toHaveTextContent('80% · 32 converted');
    expect(mobileRow).toHaveTextContent('40 entrants · 40% share');
    expect(mobileRow).toHaveTextContent('40 entrants · 50% share');
    expect(within(mobileRow).getByText('-16 pp')).toBeVisible();
    expect(within(mobileRow).getByText('-9 pp')).toBeVisible();
    expect(within(mobileRow).getByText('-7 pp')).toBeVisible();
    for (const [button, step, periodName, period] of [
      ['View current period entrants for mobile', 1, 'Current period', current],
      ['View previous period conversions for mobile', 2, 'Previous period', previous],
    ] as const) {
      await user.click(within(mobileRow).getByRole('button', { name: button }));
      const drawer = await screen.findByRole('dialog', {
        name: `Accounts that reached ${query.steps[step - 1].event} · ${periodName} · mobile`,
      });
      const account = await within(drawer).findByText('CSV exporter');
      await waitFor(() => expect(account).toBeVisible());
      expect(post).toHaveBeenCalledWith(
        `${base}/insights/funnel/accounts`,
        expect.objectContaining({
          params: { path },
          body: {
            funnel: { ...query, from: period.from, until: period.until },
            step,
            outcome: 'reached',
            full_conversion_window: true,
            cohort_refreshed_at: cohort.refreshed_at,
            segment: mobile,
          },
        })
      );
      await user.keyboard('{Escape}');
      await waitFor(() => expect(drawer).not.toBeVisible());
    }
  }, 15_000);

  it('compares live cohorts in a funnel, opens both account lists, and pins the saved comparison', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const from = '2026-12-14T12:00:00.123456Z';
    const until = '2026-12-20T09:00:00.654321Z';
    const first = {
      key: 'new-accounts',
      members: 10,
      refreshed_at: '2026-12-20T08:30:00Z',
      truncated: false,
    };
    const second = {
      key: 'established-accounts',
      members: 15,
      refreshed_at: '2026-12-20T08:45:00Z',
      truncated: false,
    };
    const events = ['export_started', 'export_configured', 'export_completed'];
    const conversion = {
      from: '2026-12-15T09:00:00.123456Z',
      until: '2026-12-16T09:00:00.123456Z',
    };
    const activityRoute = base + '/insights/accounts/{customer}/activity';
    const steps = (units: number[], p50: number, p90: number) =>
      events.map((event, index) => ({
        event,
        units: units[index],
        conversion_from_first: units[index] / units[0],
        conversion_from_previous: units[index] / (units[index - 1] ?? units[0]),
        ...(index ? { timing: { samples: units[index], p50_ms: p50, p90_ms: p90 } } : {}),
      }));
    const funnel = {
      from,
      until,
      unit: 'customer',
      window: '24h',
      truncated: false,
      cohort: first,
      steps: steps([4, 2, 2], 60_000, 120_000),
      comparison: { cohort: second, steps: steps([4, 4, 2], 180_000, 240_000), truncated: false },
    };
    const reportKey = 'funnel-export-cohort-conversion';
    const name = 'Export cohort conversion';
    const board = {
      id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      name: 'Activation review',
      report_keys: [],
      revision: 1,
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = {
      events: events.map((event) => ({ name: event, last_seen: from })),
    };
    extraGet[base + '/cohorts'] = { cohorts: [first, second] };
    extraGet[activityRoute] = {
      ...conversion,
      events: [{ id: '11', event: 'export_failed', at: conversion.from, properties: {} }],
    };
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/dashboards'] = { dashboards: [board] };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key: reportKey,
      kind: 'funnel',
      from,
      until,
      funnel,
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/insights/funnel') return ok(funnel);
      if (url === base + '/insights/funnel/accounts') {
        const { body } = options as { body: { sort?: string; funnel: { cohort: string } } };
        const { cohort } = body.funnel;
        return ok({
          from,
          until,
          as_of: until,
          total: 2,
          truncated: false,
          accounts: [
            {
              customer_id: cohort,
              name: cohort === first.key ? 'One new account' : 'One established account',
              window_ends_at: conversion.until,
              events: [
                { step: 1, event: events[0], at: conversion.from },
                ...(body.sort === 'slowest'
                  ? [{ step: 2, event: events[1], at: '2026-12-15T09:02:00.123456Z' }]
                  : []),
              ],
              ...(body.sort === 'slowest' ? { elapsed_ms: 120_000 } : {}),
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const report = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [report] };
        return ok(report);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const put = spyApi('PUT').mockImplementation(async (url) => {
      if (url !== base + '/insights/dashboards/{dashboard}')
        throw new Error('Unexpected PUT ' + url);
      const updated = { ...board, revision: 2, report_keys: [reportKey] };
      extraGet[base + '/insights/dashboards'] = { dashboards: [updated] };
      return ok(updated);
    });
    const { get } = await mount('/dashboard/projects/shop?tab=analytics&env=staging');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Step 1 event'), events[0]);
    await user.type(screen.getByLabelText('Step 2 event'), events[1]);
    await user.click(screen.getByRole('button', { name: 'Add step' }));
    await user.type(screen.getByLabelText('Step 3 event'), events[2]);
    await user.selectOptions(await screen.findByLabelText('Cohort', { exact: true }), first.key);
    await user.selectOptions(screen.getByLabelText('Compare cohorts'), second.key);
    await user.click(screen.getByRole('button', { name: 'Compare funnels' }));
    const table = await screen.findByRole('table', { name: 'Funnel cohort comparison' });
    const query = {
      cohort: first.key,
      comparison_cohort: second.key,
      window: '24h',
      steps: events.map((event) => ({ event })),
    };
    expect(post).toHaveBeenCalledWith(
      base + '/insights/funnel',
      expect.objectContaining({ params: { path }, body: expect.objectContaining(query) })
    );
    expect(within(table).getByText('+50 pp')).toBeVisible();
    expect(within(table).getByText('-50 pp')).toBeVisible();
    for (const [label, cohort, outcome, step, account] of [
      [
        /View accounts in New accounts missing export_configured/,
        first,
        'missing_next',
        1,
        'One new account',
      ],
      [
        /View accounts in Established accounts that reached export_completed/,
        second,
        'reached',
        3,
        'One established account',
      ],
    ] as const) {
      await user.click(within(table).getByRole('button', { name: label }));
      const drawer = await screen.findByRole('dialog');
      expect(await within(drawer).findByText(account)).toBeInTheDocument();
      if (outcome === 'missing_next') {
        await user.click(
          within(drawer).getByRole('button', { name: 'View activity for ' + account })
        );
        const activity = within(drawer).getByRole('region', { name: 'Account activity' });
        expect(await within(activity).findByText('export_failed')).toBeVisible();
        expect(get).toHaveBeenCalledWith(
          activityRoute,
          expect.objectContaining({
            params: {
              path: { ...path, customer: cohort.key },
              query: expect.objectContaining(conversion),
            },
          })
        );
        await user.click(within(activity).getByRole('button', { name: 'Back to accounts' }));
      }
      expect(post).toHaveBeenCalledWith(
        base + '/insights/funnel/accounts',
        expect.objectContaining({
          params: { path },
          body: expect.objectContaining({
            outcome,
            step,
            cohort_refreshed_at: cohort.refreshed_at,
            funnel: expect.objectContaining({
              from,
              until,
              cohort: cohort.key,
              comparison_cohort: undefined,
            }),
          }),
        })
      );
      await user.keyboard('{Escape}');
      await waitFor(() => expect(drawer).not.toBeVisible());
    }
    const configured = within(table).getByRole('row', { name: /export_configured/ });
    expect(within(configured).getByText('1 min')).toBeVisible();
    expect(within(configured).getByText('4 min')).toBeVisible();
    await user.click(
      within(configured).getByRole('button', {
        name: 'View slowest accounts in New accounts from export_started to export_configured, step 2',
      })
    );
    const slowest = await screen.findByRole('dialog', {
      name: 'Slowest accounts reaching export_configured · New accounts',
    });
    const elapsed = await within(slowest).findByText('2 min');
    await waitFor(() => expect(elapsed).toBeVisible());
    expect(post).toHaveBeenCalledWith(
      base + '/insights/funnel/accounts',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          outcome: 'reached',
          step: 2,
          sort: 'slowest',
          cohort_refreshed_at: first.refreshed_at,
          funnel: expect.objectContaining({
            from,
            until,
            cohort: first.key,
            comparison_cohort: undefined,
          }),
        }),
      })
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(slowest).not.toBeVisible());
    await user.type(screen.getByLabelText('Report name'), name);
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({ key: reportKey, funnel: expect.objectContaining(query) }),
      })
    );
    expect(screen.getByLabelText('Compare cohorts')).toHaveValue(second.key);
    await user.click(screen.getByRole('link', { name: 'Dashboards' }));
    await user.selectOptions(await screen.findByLabelText('Open a dashboard'), board.id);
    await user.selectOptions(await screen.findByLabelText('Saved report'), reportKey);
    await user.click(screen.getByRole('button', { name: 'Pin report' }));
    const preview = await screen.findByRole('table', { name: 'Funnel cohort comparison' });
    expect(within(preview).getByText('+50 pp')).toBeVisible();
    expect(put).toHaveBeenCalledWith(
      base + '/insights/dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: board.id } },
        body: { revision: 1, report_keys: [reportKey] },
      })
    );
    await user.click(screen.getByRole('link', { name: 'Open ' + name + ' report' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(screen.getByLabelText('Cohort', { exact: true })).toHaveValue(first.key);
    expect(screen.getByLabelText('Compare cohorts')).toHaveValue(second.key);
  }, 15_000);

  it('compares both cohorts as percentages, drills by cohort, and pins a saved comparison', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const event = 'scheduled_export_enabled';
    const activityRoute = base + '/insights/accounts/{customer}/activity';
    const from = '2026-12-14T12:00:00.123456Z';
    const until = '2026-12-20T09:00:00.654321Z';
    const start = '2026-12-14T00:00:00Z';
    const first = {
      key: 'frequent-exporters',
      members: 10,
      refreshed_at: '2026-12-20T08:30:00Z',
      truncated: false,
    };
    const second = {
      key: 'occasional-exporters',
      members: 40,
      refreshed_at: '2026-12-20T08:45:00Z',
      truncated: false,
    };
    const series = (cohort: typeof first, units: number) => ({
      event,
      interval: 'week',
      unit: 'customer',
      from,
      until,
      cohort,
      points: [{ start, events: units + 1, units, value: 0 }],
    });
    const comparison = { primary: series(first, 3), comparison: series(second, 6) };
    const board = {
      id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      name: 'Adoption review',
      report_keys: [],
      revision: 1,
    };
    const reportKey = 'events-cohort-adoption';
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = { events: [{ name: event, last_seen: from }] };
    extraGet[base + '/cohorts'] = { cohorts: [first, second] };
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/events'] = comparison.primary;
    extraGet[activityRoute] = {
      from,
      until,
      events: [{ id: '2', event: 'report_viewed', at: from, properties: {} }],
    };
    extraGet[base + '/insights/dashboards'] = { dashboards: [board] };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key: reportKey,
      kind: 'events',
      from,
      until,
      events: comparison.primary,
      comparison_events: comparison.comparison,
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/insights/events/compare') return ok(comparison);
      if (url === base + '/insights/events/accounts') {
        const { cohort } = (options as { body: { cohort: string } }).body;
        const isFirst = cohort === first.key;
        return ok({
          from,
          until,
          total: isFirst ? 3 : 6,
          events: isFirst ? 4 : 7,
          accounts: [
            {
              customer_id: cohort,
              name: isFirst ? 'One frequent account' : 'One occasional account',
              first_at: from,
              last_at: from,
              events: 1,
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const report = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [report] };
        return ok(report);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const put = spyApi('PUT').mockImplementation(async (url) => {
      if (url !== base + '/insights/dashboards/{dashboard}')
        throw new Error('Unexpected PUT ' + url);
      const updated = { ...board, revision: 2, report_keys: [reportKey] };
      extraGet[base + '/insights/dashboards'] = { dashboards: [updated] };
      return ok(updated);
    });
    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging'
    );
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Interval'), 'week');
    await user.selectOptions(await screen.findByLabelText('Cohort', { exact: true }), first.key);
    await user.selectOptions(screen.getByLabelText('Compare cohorts'), second.key);
    expect(
      await screen.findByRole('img', { name: 'Frequent exporters, Occasional exporters' })
    ).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/compare',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          event,
          cohort: first.key,
          comparison_cohort: second.key,
          interval: 'week',
        }),
      })
    );
    await user.click(screen.getByText('View comparison data'));
    const data = screen.getByRole('table', { name: 'Weekly cohort comparison data' });
    expect(within(data).getByText('3')).toBeVisible();
    expect(within(data).getByText('6')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Percentage of cohort' }));
    expect(within(data).getByText('30%')).toBeVisible();
    expect(within(data).getByText('15%')).toBeVisible();
    await user.click(
      within(data).getByRole('button', { name: /View Occasional exporters accounts/ })
    );
    const drawer = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
    expect(await within(drawer).findByText('One occasional account')).toBeInTheDocument();
    await user.click(
      within(drawer).getByRole('button', { name: 'View activity for One occasional account' })
    );
    const activity = within(drawer).getByRole('region', { name: 'Account activity' });
    expect(await within(activity).findByText('report_viewed')).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      activityRoute,
      expect.objectContaining({
        params: {
          path: { ...path, customer: second.key },
          query: expect.objectContaining({ from, until }),
        },
      })
    );
    await user.click(within(activity).getByRole('button', { name: 'Back to accounts' }));
    expect(within(drawer).getByLabelText('Series')).toHaveValue('comparison');
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/accounts',
      expect.objectContaining({
        params: { path },
        body: { event, from, until, cohort: second.key, cohort_refreshed_at: second.refreshed_at },
      })
    );
    await user.selectOptions(within(drawer).getByLabelText('Series'), 'primary');
    expect(await within(drawer).findByText('One frequent account')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/accounts',
      expect.objectContaining({
        params: { path },
        body: { event, from, until, cohort: first.key, cohort_refreshed_at: first.refreshed_at },
      })
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());

    await user.type(screen.getByLabelText('Report name'), 'Cohort adoption');
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name: 'Cohort adoption' })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          key: reportKey,
          events: {
            event,
            interval: 'week',
            trend: {
              metric: 'cohort_percent',
              cohort: first.key,
              comparison_cohort: second.key,
            },
          },
        }),
      })
    );
    expect(screen.getByRole('button', { name: 'Percentage of cohort' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await user.click(screen.getByRole('link', { name: 'Dashboards' }));
    await user.selectOptions(await screen.findByLabelText('Open a dashboard'), board.id);
    await user.selectOptions(await screen.findByLabelText('Saved report'), reportKey);
    await user.click(screen.getByRole('button', { name: 'Pin report' }));
    expect(
      await screen.findByRole('img', { name: 'Frequent exporters, Occasional exporters' })
    ).toBeVisible();
    expect(screen.getByText(/Percentage of each cohort/)).toBeVisible();
    expect(put).toHaveBeenCalledWith(
      base + '/insights/dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: board.id } },
        body: { revision: 1, report_keys: [reportKey] },
      })
    );
  }, 15_000);

  it('creates a live cohort, filters Trends, and keeps its membership in drill-downs and saved reports', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const event = 'scheduled_export_used';
    const key = 'frequent-exporters';
    const from = '2026-12-09T00:00:00Z';
    const until = '2026-12-16T00:00:00Z';
    const refreshed = '2026-12-16T00:02:00.123456Z';
    const definition = {
      key,
      kind: 'did',
      event: 'export_completed',
      min_count: 3,
      within_days: 28,
    };
    const metadata = { key, members: 4, truncated: false, refreshed_at: refreshed };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/cohorts'] = { cohorts: [] };
    extraGet[base + '/insights/event-catalog'] = { events: [{ name: event, last_seen: until }] };
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/events'] = {
      event,
      interval: 'day',
      unit: 'customer',
      from,
      until,
      cohort: metadata,
      points: [{ start: from, events: 2, units: 1, value: 0 }],
    };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url === base + '/cohorts') {
        const cohort = {
          ...definition,
          ...metadata,
          max_members: 10000,
          refresh_requested_at: until,
          created_at: until,
          created_by: 'a',
        };
        extraGet[base + '/cohorts'] = { cohorts: [cohort] };
        return ok(cohort);
      }
      if (url === base + '/insights/events/accounts') {
        return ok({
          from,
          until,
          total: 1,
          events: 2,
          accounts: [
            {
              customer_id: 'abc',
              name: 'A frequent exporter',
              first_at: from,
              last_at: from,
              events: 2,
            },
          ],
        });
      }
      if (url === base + '/insights/saved') {
        const item = (options as { body: object }).body;
        extraGet[base + '/insights/saved'] = { insights: [item] };
        return ok(item);
      }
      throw new Error('Unexpected POST ' + url);
    });
    const { router, get } = await mount('/dashboard/projects/shop?tab=analytics&env=staging');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Cohorts' }));
    await user.type(await screen.findByLabelText('Cohort name'), 'Frequent exporters');
    await user.type(screen.getByLabelText('Event', { exact: true }), 'export_completed');
    const minimum = screen.getByLabelText('Minimum event count');
    await user.clear(minimum);
    await user.type(minimum, '3');
    await user.click(screen.getByRole('button', { name: 'Create cohort' }));
    expect(await screen.findByRole('heading', { name: 'Frequent exporters' })).toBeVisible();
    expect(screen.getByText(/4 accounts.*Last refreshed/)).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/cohorts',
      expect.objectContaining({ params: { path }, body: definition })
    );

    await user.click(screen.getByRole('link', { name: 'Use Frequent exporters in Trends' }));
    expect(router.state.location.search).toMatchObject({
      analyticsView: 'trends',
      analyticsCohort: key,
      env: 'staging',
    });
    expect(await screen.findByLabelText('Cohort', { exact: true })).toHaveValue(key);
    const chart = await screen.findByRole('group', {
      name: /Explore Total events.*Enter picks a day/,
    });
    expect(get).toHaveBeenCalledWith(
      base + '/insights/events',
      expect.objectContaining({
        params: { path, query: expect.objectContaining({ cohort: key, event }) },
      })
    );
    chart.focus();
    await user.keyboard('{Home}{Enter}');
    const drawer = await screen.findByRole('dialog', { name: /Accounts ·/ });
    expect(await within(drawer).findByText('A frequent exporter')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/events/accounts',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({ event, cohort: key, cohort_refreshed_at: refreshed }),
      })
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeVisible());
    await user.type(screen.getByLabelText('Report name'), 'Scheduled usage');
    await user.click(screen.getByRole('button', { name: 'Save report' }));
    expect(await screen.findByRole('heading', { name: 'Scheduled usage' })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + '/insights/saved',
      expect.objectContaining({
        params: { path },
        body: expect.objectContaining({
          events: { event, interval: 'day', trend: { metric: 'events', cohort: key } },
        }),
      })
    );
    expect(screen.getByLabelText('Cohort', { exact: true })).toHaveValue(key);
  }, 15_000);

  it('creates, revises, refreshes, and shares a dashboard with all three saved report types', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const id = 'c98cd541-e499-43cd-ac4c-c6b24d35a50b';
    const event = 'export_completed';
    const from = '2026-12-07T00:00:00Z';
    const until = '2026-12-14T00:00:00Z';
    const name = 'Export adoption';
    const reportName = 'Weekly exporters';
    let board = { id, name, report_keys: [] as string[], revision: 1 };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + 'dashboards'] = { dashboards: [] };
    extraGet[base + 'event-catalog'] = { events: [{ name: event, last_seen: until }] };
    const steps = [{ event: 'export_started' }, { event }];
    extraGet[base + 'saved'] = {
      insights: [
        {
          key: 'exports',
          kind: 'events',
          name: reportName,
          range_days: 7,
          events: {
            event,
            interval: 'week',
            trend: { metric: 'units', property: 'format', values: ['pdf', 'csv'] },
          },
        },
        { key: 'conversion', kind: 'funnel', name: 'Export completion', funnel: { steps } },
        {
          key: 'repeat',
          kind: 'retention',
          name: 'Repeat exporters',
          retention: { start: steps[1], return: steps[1] },
        },
      ],
    };
    const post = spyApi('POST').mockImplementation(async () => {
      extraGet[base + 'dashboards'] = { dashboards: [board] };
      return ok(board);
    });
    const put = spyApi('PUT').mockImplementation(async (_url, options) => {
      const body = (options as { body: { report_keys: string[]; revision: number } }).body;
      expect(body.revision).toBe(board.revision);
      board = { ...board, report_keys: body.report_keys, revision: board.revision + 1 };
      extraGet[base + 'dashboards'] = { dashboards: [board] };
      return ok(board);
    });
    const { router, get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=dashboards&env=staging'
    );
    const existingGet = get.getMockImplementation();
    let latestConversion = 0.6;
    let latestRetention = 0.5;
    const point = { start: from, events: 10, units: 7, value: 0 };
    const events = {
      event,
      from,
      until,
      interval: 'week',
      unit: 'customer',
      points: [point],
      property_series: [{ value: 'pdf', points: [point] }],
    };
    extraGet[base + 'events'] = events;
    get.mockImplementation(async (url, options) => {
      if (url === base + 'saved/{key}/run') {
        const { key } = (options as { params: { path: { key: string } } }).params.path;
        if (key === 'exports') return ok({ key, kind: 'events', from, until, events });
        if (key === 'conversion')
          return ok({
            key,
            kind: 'funnel',
            from,
            until,
            funnel: {
              steps: [
                { event: 'export_started', units: 10, conversion_from_first: 1 },
                { event, units: latestConversion * 10, conversion_from_first: latestConversion },
              ],
            },
          });
        if (key === 'repeat')
          return ok({
            key,
            kind: 'retention',
            from,
            until,
            retention: {
              period: 'week',
              overall: {
                eligible: [10, 0],
                returned: [latestRetention * 10, 0],
                rates: [latestRetention, 0],
              },
            },
          });
        throw new Error('Unknown saved report ' + key);
      }
      return existingGet!(url, options);
    });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Dashboard name'), name);
    await user.click(screen.getByRole('button', { name: 'Create dashboard' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      base + 'dashboards',
      expect.objectContaining({ params: { path }, body: { name } })
    );
    for (const [key, title] of [
      ['exports', reportName],
      ['conversion', 'Export completion'],
      ['repeat', 'Repeat exporters'],
    ]) {
      await user.selectOptions(await screen.findByLabelText('Saved report'), key);
      await user.click(screen.getByRole('button', { name: 'Pin report' }));
      expect(await screen.findByRole('heading', { name: title })).toBeVisible();
    }
    const headings = () =>
      within(screen.getByRole('list', { name: 'Pinned reports' }))
        .getAllByRole('heading')
        .map((heading) => heading.textContent);
    expect(headings()).toEqual([reportName, 'Export completion', 'Repeat exporters']);
    expect(await screen.findByRole('img', { name: 'Overall, pdf, csv' })).toBeVisible();
    expect(await screen.findByText('60%', { selector: 'strong' })).toBeVisible();
    expect(await screen.findByText('50%', { selector: 'strong' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Move Repeat exporters up' }));
    await waitFor(() =>
      expect(headings()).toEqual([reportName, 'Repeat exporters', 'Export completion'])
    );
    expect(put).toHaveBeenLastCalledWith(
      base + 'dashboards/{dashboard}',
      expect.objectContaining({
        params: { path: { ...path, dashboard: id } },
        body: { revision: 4, report_keys: ['exports', 'repeat', 'conversion'] },
      })
    );
    latestConversion = 0.8;
    latestRetention = 0.7;
    await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
    expect(await screen.findByText('80%', { selector: 'strong' })).toBeVisible();
    expect(await screen.findByText('70%', { selector: 'strong' })).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      base + 'saved/{key}/run',
      expect.objectContaining({ params: { path: { ...path, key: 'exports' } } })
    );

    await user.click(screen.getByRole('button', { name: 'Copy: dashboard link' }));
    const link = new URL(await navigator.clipboard.readText());
    expect(link.pathname).toBe('/dashboard/projects/shop');
    expect(Object.fromEntries(link.searchParams)).toEqual({
      tab: 'analytics',
      analyticsView: 'dashboards',
      analyticsOrg: 'acme-corp',
      report: id,
      env: 'staging',
    });
    act(() => setActiveOrg(null));
    await user.click(await screen.findByRole('button', { name: 'Open in Acme Corp' }));
    await waitFor(() =>
      expect(headings()).toEqual([reportName, 'Repeat exporters', 'Export completion'])
    );
    await user.click(screen.getByRole('button', { name: 'Unpin Repeat exporters' }));
    await waitFor(() => expect(headings()).toEqual([reportName, 'Export completion']));
    await user.click(screen.getByRole('link', { name: 'Open Weekly exporters report' }));
    expect(router.state.location.search).toMatchObject({
      analyticsView: 'trends',
      report: 'exports',
      analyticsOrg: 'acme-corp',
      env: 'staging',
    });
    expect(await screen.findByRole('heading', { name: reportName })).toBeVisible();
    expect(get).not.toHaveBeenCalledWith(
      '/v1/projects/{slug}/environments/{environment}/insights/dashboards',
      expect.anything()
    );
  }, 15_000);

  it('keeps a dashboard link to an inaccessible workspace closed', async () => {
    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=dashboards&analyticsOrg=other-company&report=c98cd541-e499-43cd-ac4c-c6b24d35a50b&env=staging'
    );
    expect(
      await screen.findByText('This dashboard belongs to a workspace you cannot access.')
    ).toBeVisible();
    expect(get.mock.calls.some(([path]) => String(path).includes('/insights/'))).toBe(false);
  });

  it('opens a saved follow-up cohort as a retention draft in its source workspace', async () => {
    setActiveOrg(null);
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const from = '2026-12-10T08:00:00Z';
    const until = '2026-12-12T08:00:00Z';
    const missedStep = { event: 'order_placed', where: { plan: 'pro' } };
    const cohort: SavedAccountCohort = {
      id: 'e12c9b32-6f3e-4dc3-809e-4d52ab70cf94',
      name: 'Mobile follow-up',
      accounts: 15,
      captured_at: until,
      source: {
        funnel: { from, until, steps: [{ event: 'checkout_started' }, missedStep] },
        step: 1,
        event: 'retry_payment',
        fix_validation: {
          review_id: '43776b39-b3de-4c7a-a609-1f427114b12d',
          recovery_id: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
          activation_id: '531d9857-7e6e-48dd-9cf3-a76e072515db',
          release_id: 'b2431a3a-18fa-4b6c-b66b-6edbd4f594c3',
          segment: { property: 'device', kind: 'value', value: 'mobile' },
          observation_until: until,
        },
      },
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/event-catalog'] = { events: [] };
    extraGet[base + '/insights/saved'] = { insights: [] };
    extraGet[base + '/insights/saved-cohorts'] = { cohorts: [cohort] };
    extraGet[base + '/cohorts'] = { cohorts: [] };
    const post = spyApi('POST').mockImplementation(async (url, options) => {
      if (url !== base + '/insights/retention') throw new Error('Unexpected POST ' + url);
      const { body } = options as { body: { from: string; until: string } };
      return ok({
        from: body.from,
        until: body.until,
        as_of: body.until,
        unit: 'customer',
        period: 'week',
        periods: 4,
        overall: { units: 0, eligible: [], returned: [], rates: [] },
        cohorts: [],
      });
    });
    const { router, get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=retention&env=staging&analyticsOrg=acme-corp&retentionCohort=' +
        cohort.id
    );
    const user = userEvent.setup();
    const open = await screen.findByRole('button', { name: 'Open in Acme Corp' });
    expect(get.mock.calls.some(([url]) => url.includes('/insights/'))).toBe(false);
    await user.click(open);

    const retention = within(await screen.findByRole('region', { name: 'Retention' }));
    expect(retention.getByLabelText('Account cohort')).toHaveValue(cohort.id);
    expect(retention.getByLabelText(/^Return event/)).toHaveValue(missedStep.event);
    expect(retention.getByText('Matching plan = pro')).toBeVisible();
    expect(retention.getByLabelText('First event')).toHaveValue('');
    expect(retention.getByText(/Post-fix entry window/)).toBeVisible();
    expect(retention.getByText('b2431a3').closest('p')).toHaveTextContent(
      /Fix release.*device.*mobile/
    );
    expect(retention.getByRole('link', { name: 'Open source recovery report' })).toBeVisible();
    expect(post).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledWith(
      base + '/insights/saved-cohorts',
      expect.objectContaining({ params: { path } })
    );

    await user.type(retention.getByLabelText('First event'), 'checkout_started');
    await user.selectOptions(retention.getByLabelText('Lookback'), '14');
    await user.click(retention.getByRole('button', { name: 'Run retention' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        base + '/insights/retention',
        expect.objectContaining({
          params: { path },
          body: expect.objectContaining({
            cohort_id: cohort.id,
            start: { event: 'checkout_started' },
            return: missedStep,
          }),
        })
      )
    );
    const { body } = post.mock.calls[0][1] as { body: { from: string; until: string } };
    expect(Date.parse(body.until) - Date.parse(body.from)).toBe(14 * 86_400_000);

    await user.click(screen.getByRole('button', { name: 'New retention report' }));
    await waitFor(() => expect(router.state.location.search.retentionCohort).toBeUndefined());
    expect(screen.getByLabelText('Account cohort')).toHaveValue('');
  });

  it('saves a completed fix retention comparison and opens its exact link', async () => {
    setActiveOrg(null);
    const source = {
      review: '43776b39-b3de-4c7a-a609-1f427114b12d',
      recovery: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      activation: '531d9857-7e6e-48dd-9cf3-a76e072515db',
      segment: 0,
    };
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const url =
      base + '/insights/release-reviews/{review}/recoveries/{recovery}/validation/retention';
    const result: FixRetentionComparison = {
      segment: { property: 'device', kind: 'value', value: 'mobile' },
      release_id: 'b2431a3a-18fa-4b6c-b66b-6edbd4f594c3',
      path: 'retry_payment',
      return: { event: 'paid', where: { plan: 'pro' } },
      follow_up_days: 7,
      as_of: '2026-12-17T08:00:00Z',
      before: {
        from: '2026-12-03T06:00:00Z',
        until: '2026-12-04T06:00:00Z',
        affected: 10,
        eligible: 10,
        returned: 2,
        rate: 0.2,
      },
      after: {
        from: '2026-12-11T08:00:00Z',
        until: '2026-12-12T08:00:00Z',
        affected: 8,
        eligible: 0,
        returned: 0,
      },
      overlap: 2,
      overlap_accounts: [
        { customer_id: 'af739cd0-65c3-4d24-91cd-73ad81226ec1', name: 'North shop' },
        { customer_id: 'bf739cd0-65c3-4d24-91cd-73ad81226ec1', name: 'West shop' },
      ],
      before_crosses_fix: false,
      full_pre_fix_baseline: true,
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + '/insights/dashboards'] = { dashboards: [] };
    extraGet[url] = result;
    const { get, router } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=retention&env=staging&analyticsOrg=acme-corp&retentionFix=' +
        encodeURIComponent(JSON.stringify(source))
    );
    const user = userEvent.setup();
    const open = await screen.findByRole('button', { name: 'Open in Acme Corp' });
    expect(get.mock.calls.some(([url]) => url.includes('/insights/'))).toBe(false);
    await user.click(open);
    const report = within(
      await screen.findByRole('region', { name: 'Before and after fix retention' })
    );
    expect(report.getByLabelText('Follow-up duration')).toHaveValue('7');
    expect(await report.findByText('Pending')).toBeVisible();
    expect(report.queryByRole('button', { name: 'Save comparison' })).toBeNull();
    expect(report.getByText('Matching plan = pro')).toBeVisible();
    const overlap = report.getByText(/2 accounts appear in both groups/);
    expect(overlap).toBeVisible();
    await user.click(overlap);
    expect(report.getByText('North shop')).toBeVisible();
    const baseline = report.getByRole('rowheader', { name: /Fully pre-fix baseline/ });
    expect(baseline.querySelector('time')).toHaveAttribute('datetime', result.before.from);
    expect(report.getByText(/all baseline follow-up finishes before the fix/)).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      url,
      expect.objectContaining({
        params: {
          path: { ...path, review: source.review, recovery: source.recovery },
          query: { activation_id: source.activation, segment_index: 0, follow_up_days: 7 },
        },
      })
    );

    extraGet[url] = {
      ...result,
      follow_up_days: 3,
      captured_at: '2026-12-17T08:15:00Z',
      saved_baseline_differs: true,
    };
    await user.selectOptions(report.getByLabelText('Follow-up duration'), '3');
    expect(
      await report.findByRole('button', { name: 'Open original saved comparison' })
    ).toBeVisible();

    const saveHash = 'a'.repeat(64);
    const { overlap_accounts, ...evidence } = result;
    const snapshot = {
      ...evidence,
      follow_up_days: 1 as const,
      before: {
        ...result.before,
        from: '2026-12-09T06:00:00Z',
        until: '2026-12-10T06:00:00Z',
      },
      after: { ...result.after, eligible: 8, returned: 4, rate: 0.5 },
      gap_pp: 30,
      captured_at: '2026-12-17T08:15:00Z',
    };
    extraGet[url] = {
      ...result,
      follow_up_days: 1,
      before: snapshot.before,
      after: snapshot.after,
      gap_pp: snapshot.gap_pp,
      save_hash: saveHash,
    };
    const snapshotPath = url + '/snapshot';
    const put = spyApi('PUT').mockImplementation(async (path) => {
      if (path !== snapshotPath) throw new Error(`Unexpected PUT ${path}`);
      extraGet[snapshotPath] = snapshot;
      return ok(snapshot);
    });
    await user.selectOptions(report.getByLabelText('Follow-up duration'), '1');
    expect(await report.findByText('+30 pp')).toBeVisible();
    expect(report.getByRole('row', { name: /After fix/ })).toHaveTextContent('4 / 8');
    expect(get).toHaveBeenCalledWith(
      url,
      expect.objectContaining({
        params: {
          path: { ...path, review: source.review, recovery: source.recovery },
          query: { activation_id: source.activation, segment_index: 0, follow_up_days: 1 },
        },
      })
    );
    await user.click(report.getByRole('button', { name: 'Save comparison' }));
    expect(await screen.findByText(/Saved 1-day comparison/)).toBeVisible();
    expect(put).toHaveBeenCalledWith(snapshotPath, {
      params: {
        path: { ...path, review: source.review, recovery: source.recovery },
        query: { activation_id: source.activation, segment_index: 0, follow_up_days: 1 },
      },
      body: { as_of: result.as_of, save_hash: saveHash },
    });
    expect(router.state.location.search.retentionFix).toEqual({ ...source, savedDays: 1 });
    expect(screen.queryByText(overlap_accounts[0].name!)).toBeNull();
    await user.click(
      screen.getByRole('button', { name: 'Copy: saved fix retention comparison link' })
    );
    const link = new URL(await navigator.clipboard.readText());
    expect(link.pathname).toBe('/dashboard/projects/shop');
    expect(link.searchParams.get('analyticsOrg')).toBe('acme-corp');
    expect(link.searchParams.get('env')).toBe('staging');
    expect(JSON.parse(link.searchParams.get('retentionFix')!)).toEqual({ ...source, savedDays: 1 });

    delete extraGet[url];
    cleanup();
    get.mockClear();
    const reopened = await mount(link.pathname + link.search);
    expect(await screen.findByText('+30 pp')).toBeVisible();
    const savedBaseline = screen.getByRole('rowheader', { name: /Fully pre-fix baseline/ });
    expect(savedBaseline.querySelector('time')).toHaveAttribute('datetime', snapshot.before.from);
    expect(reopened.get).toHaveBeenCalledWith(
      snapshotPath,
      expect.objectContaining({
        params: {
          path: { ...path, review: source.review, recovery: source.recovery },
          query: { activation_id: source.activation, segment_index: 0, follow_up_days: 1 },
        },
      })
    );
    expect(reopened.get.mock.calls.some(([path]) => path === url)).toBe(false);
  });

  it('pins, reorders, and refreshes a saved fix retention comparison on a dashboard', async () => {
    const source = {
      review: '43776b39-b3de-4c7a-a609-1f427114b12d',
      recovery: 'c98cd541-e499-43cd-ac4c-c6b24d35a50b',
      activation: '531d9857-7e6e-48dd-9cf3-a76e072515db',
      segment: 0,
    };
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
    const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
    const url =
      base + '/insights/release-reviews/{review}/recoveries/{recovery}/validation/retention';
    const snapshotPath = url + '/snapshot';
    const dashboardId = 'f57974b6-a182-49b6-a956-9aff406b892b';
    const boardsPath = base + '/insights/dashboards';
    const reportCard = { report_key: 'exports' };
    const fixCard = { fix_retention: { ...source, follow_up_days: 1 } };
    let board = { id: dashboardId, name: 'Fix review', revision: 1, report_keys: ['exports'] };
    const before = {
      from: '2026-12-09T06:00:00Z',
      until: '2026-12-10T06:00:00Z',
      affected: 10,
      eligible: 10,
      returned: 2,
      rate: 0.2,
    };
    const after = {
      from: '2026-12-11T08:00:00Z',
      until: '2026-12-12T08:00:00Z',
      affected: 8,
      eligible: 8,
      returned: 4,
      rate: 0.5,
    };
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[boardsPath] = { dashboards: [board] };
    extraGet[snapshotPath] = {
      segment: { property: 'device', kind: 'value', value: 'mobile' },
      release_id: 'b2431a3a-18fa-4b6c-b66b-6edbd4f594c3',
      path: 'retry_payment',
      return: { event: 'paid' },
      follow_up_days: 1,
      as_of: '2026-12-17T08:00:00Z',
      captured_at: '2026-12-17T08:15:00Z',
      before,
      after,
      overlap: 2,
      gap_pp: 30,
      before_crosses_fix: false,
      full_pre_fix_baseline: true,
      target: { improvement_bps: 500, min_accounts: 50 },
      assessment: { status: 'insufficient_data', observed_improvement_pp: 30 },
    };
    extraGet[base + '/insights/saved'] = {
      insights: [
        {
          key: 'exports',
          name: 'Exports funnel',
          kind: 'funnel',
          funnel: { steps: [{ event: 'exported' }] },
        },
      ],
    };
    extraGet[base + '/insights/saved/{key}/run'] = {
      key: 'exports',
      kind: 'funnel',
      from: before.from,
      until: after.until,
    };
    const put = spyApi('PUT').mockImplementation(async (url, options) => {
      if (url !== boardsPath + '/{dashboard}') throw new Error(`Unexpected PUT ${url}`);
      const { cards } = (options as { body: { cards: (typeof reportCard | typeof fixCard)[] } })
        .body;
      const report_keys = cards.flatMap((card) => ('report_key' in card ? [card.report_key] : []));
      board = { ...board, revision: board.revision + 1, report_keys };
      const updated = cards.length > report_keys.length ? { ...board, cards } : board;
      extraGet[boardsPath] = { dashboards: [updated] };
      return ok(updated);
    });
    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=retention&env=staging&analyticsOrg=acme-corp&retentionFix=' +
        encodeURIComponent(JSON.stringify({ ...source, savedDays: 1 }))
    );
    const user = userEvent.setup();
    await user.selectOptions(
      await screen.findByLabelText('Dashboard', { exact: true }),
      dashboardId
    );
    await user.click(screen.getByRole('button', { name: 'Pin to dashboard' }));
    await user.click(await screen.findByRole('link', { name: 'Open dashboard' }));
    expect(put).toHaveBeenCalledWith(boardsPath + '/{dashboard}', {
      params: { path: { ...path, dashboard: dashboardId } },
      body: { revision: 1, cards: [reportCard, fixCard] },
    });
    const pinned = () => within(screen.getByRole('list', { name: 'Pinned reports' }));
    const title = 'mobile · 1-day fix retention';
    expect(await screen.findByRole('heading', { name: title })).toBeVisible();
    expect(
      pinned()
        .getAllByRole('heading')
        .map((heading) => heading.textContent)
    ).toEqual(['Exports funnel', title]);
    expect(pinned().getByText('4 of 8 eligible accounts')).toBeVisible();
    expect(pinned().getByText('Fully pre-fix baseline')).toBeVisible();
    expect(pinned().getByText('Insufficient data')).toBeVisible();
    expect(pinned().getByText(/Return rate target of 5 pp improvement/)).toBeVisible();
    expect(pinned().getByText('20%', { exact: true })).toBeVisible();
    expect(pinned().getByText('50%', { exact: true })).toBeVisible();
    const sourceLink = new URL(
      pinned().getByRole('link', { name: 'Open saved comparison' }).getAttribute('href')!,
      window.location.origin
    );
    expect(sourceLink.searchParams.get('env')).toBe('staging');
    expect(sourceLink.searchParams.get('analyticsOrg')).toBe('acme-corp');
    expect(JSON.parse(sourceLink.searchParams.get('retentionFix')!)).toEqual({
      ...source,
      savedDays: 1,
    });

    await user.click(pinned().getByRole('button', { name: 'Move ' + title + ' up' }));
    await waitFor(() =>
      expect(
        pinned()
          .getAllByRole('heading')
          .map((heading) => heading.textContent)
      ).toEqual([title, 'Exports funnel'])
    );
    expect(put).toHaveBeenCalledWith(boardsPath + '/{dashboard}', {
      params: { path: { ...path, dashboard: dashboardId } },
      body: { revision: 2, cards: [fixCard, reportCard] },
    });
    get.mockClear();
    await user.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
    await waitFor(() => expect(get.mock.calls.some(([path]) => path === snapshotPath)).toBe(true));
    expect(get.mock.calls.some(([path]) => path === url)).toBe(false);
    expect(pinned().getByText('Observed change +30 pp.')).toBeVisible();

    await user.click(pinned().getByRole('button', { name: 'Unpin ' + title }));
    await waitFor(() => expect(pinned().queryByRole('heading', { name: title })).toBeNull());
    expect(pinned().getByRole('heading', { name: 'Exports funnel' })).toBeVisible();
  }, 45_000);

  it.each(['funnel', 'retention'] as const)(
    'opens a shared organization %s in its own workspace and environment',
    async (kind) => {
      setActiveOrg(null);
      const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
      extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
      extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
      extraGet[base + 'event-catalog'] = { events: [] };
      const steps = [{ event: 'start' }, { event: 'end' }];
      const name = `Activation ${kind}`;
      extraGet[base + 'saved'] = {
        insights: [
          {
            key: 'activation',
            kind,
            name,
            ...(kind === 'funnel'
              ? { funnel: { steps } }
              : {
                  retention: { start: steps[0], return: steps[1], period: 'week' },
                }),
          },
        ],
      };
      const post = spyApi('POST').mockResolvedValue(
        ok({
          from: '2026-12-01T00:00:00Z',
          until: '2026-12-08T00:00:00Z',
          unit: 'customer',
          steps: [],
          period: 'week',
          periods: 4,
          overall: { units: 0, eligible: [], returned: [], rates: [] },
          cohorts: [],
        })
      );
      const { get } = await mount(
        '/dashboard/projects/shop?tab=analytics&analyticsOrg=acme-corp&report=activation&env=staging' +
          (kind === 'retention' ? '&analyticsView=retention' : '')
      );
      await userEvent.click(await screen.findByRole('button', { name: 'Open in Acme Corp' }));
      expect(await screen.findByRole('heading', { name })).toBeVisible();
      const path = { organization: 'acme-corp', slug: 'shop', environment: 'staging' };
      expect(get).toHaveBeenCalledWith(
        base + 'event-catalog',
        expect.objectContaining({ params: { path } })
      );
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          base + kind,
          expect.objectContaining({ params: { path } })
        )
      );
      expect(get).not.toHaveBeenCalledWith(
        '/v1/projects/{slug}/environments/{environment}/insights/event-catalog',
        expect.anything()
      );
    }
  );

  it('copies a scoped trend link and opens it from another workspace', async () => {
    const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
    const event = 'export_completed';
    const name = 'Weekly export adoption';
    const report = 'events-weekly-export-adoption';
    extraGet['/v1/orgs/{organization}/projects/{slug}'] = { ...summary, workloads: [] };
    extraGet['/v1/orgs/{organization}/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + 'event-catalog'] = { events: [] };
    extraGet[base + 'saved'] = {
      insights: [
        {
          key: report,
          name,
          kind: 'events',
          range_days: 14,
          events: { event, interval: 'week', trend: { metric: 'units' } },
        },
      ],
    };
    extraGet[base + 'events'] = {
      event,
      interval: 'week',
      unit: 'customer',
      from: '2026-12-01T00:00:00Z',
      until: '2026-12-08T00:00:00Z',
      points: [],
    };

    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=trends&env=staging'
    );
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Open a trend report'), report);
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Copy: saved trend report link' }));
    const link = new URL(await navigator.clipboard.readText());
    expect(link.pathname).toBe('/dashboard/projects/shop');
    expect(Object.fromEntries(link.searchParams)).toEqual({
      tab: 'analytics',
      analyticsView: 'trends',
      analyticsOrg: 'acme-corp',
      report,
      env: 'staging',
    });

    act(() => setActiveOrg(null));
    await user.click(await screen.findByRole('button', { name: 'Open in Acme Corp' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(screen.getByLabelText('Lookback')).toHaveValue('14');
    expect(get).toHaveBeenCalledWith(
      base + 'events',
      expect.objectContaining({
        params: {
          path: { organization: 'acme-corp', slug: 'shop', environment: 'staging' },
          query: expect.objectContaining({ event, interval: 'week' }),
        },
      })
    );
    expect(get).not.toHaveBeenCalledWith(
      '/v1/projects/{slug}/environments/{environment}/insights/events',
      expect.anything()
    );
  });

  it.each(['analyticsOrg=other-company', 'analyticsAccount=another-owner'])(
    'keeps Trend links to inaccessible workspaces closed (%s)',
    async (scope) => {
      const { get } = await mount(
        '/dashboard/projects/shop?tab=analytics&analyticsView=trends&report=activation&env=staging&' +
          scope
      );
      expect(
        await screen.findByText('This trend report belongs to a workspace you cannot access.')
      ).toBeVisible();
      expect(get.mock.calls.some(([path]) => String(path).includes('/insights/'))).toBe(false);
    }
  );

  it('reopens an owner’s personal trend from an organization workspace', async () => {
    const base = '/v1/projects/{slug}/environments/{environment}/insights/';
    const name = 'Personal export adoption';
    const event = 'export_completed';
    extraGet['/v1/projects/{slug}/environments'] = [{ slug: 'staging' }];
    extraGet[base + 'event-catalog'] = { events: [] };
    extraGet[base + 'saved'] = {
      insights: [
        {
          key: 'exports',
          name,
          kind: 'events',
          events: { event, trend: { metric: 'events', property: 'format' } },
        },
      ],
    };
    extraGet[base + 'events'] = {
      event,
      interval: 'day',
      unit: 'customer',
      from: '2026-12-01T00:00:00Z',
      until: '2026-12-08T00:00:00Z',
      points: [],
      property_series: [{ value: 'pdf', points: [] }],
    };
    const { get } = await mount(
      '/dashboard/projects/shop?tab=analytics&analyticsView=trends&analyticsAccount=a&report=exports&env=staging'
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Open in Personal' }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    expect(await screen.findByRole('checkbox', { name: 'pdf' })).not.toBeChecked();
    expect(get).toHaveBeenCalledWith(
      base + 'events',
      expect.objectContaining({
        params: {
          path: { slug: 'shop', environment: 'staging' },
          query: expect.objectContaining({ event, property: 'format' }),
        },
      })
    );
    await user.click(screen.getByRole('button', { name: 'Copy: saved trend report link' }));
    const link = new URL(await navigator.clipboard.readText());
    expect(link.searchParams.get('analyticsAccount')).toBe('a');
    expect(link.searchParams.get('env')).toBe('staging');
  });

  it('lists its apps even when the account has nothing, linking only apps the account created', async () => {
    store.workflows = [{ id: 'mine', name: 'mine', runtime: 'node22', state: 'idle' }];
    extraGet['/v1/orgs/{slug}/apps'] = {
      apps: [
        {
          id: 'a1',
          slug: 'mine',
          type: 'function',
          runtime: 'node22',
          status: 'active',
          created_at: new Date().toISOString(),
        },
        {
          id: 'a2',
          slug: 'theirs',
          type: 'app',
          status: 'active',
          created_at: '2026-09-01T00:00:00Z',
        },
      ],
    };
    const { get } = await mount('/dashboard/projects', []);
    expect(await screen.findByText('In this workspace')).toBeInTheDocument();
    expect(await screen.findByText('theirs')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'theirs' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'mine' })[0]).toHaveAttribute(
      'href',
      '/dashboard/apps/mine'
    );
    await userEvent.click(screen.getByRole('button', { name: 'About In this workspace' }));
    expect(screen.getByText(/stay with each app's creator/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      '/v1/orgs/{slug}/apps',
      expect.objectContaining({
        params: { path: { slug: 'acme-corp' } },
      })
    );
  });

  it('says when the account may not view the workspace apps', async () => {
    extraGet['/v1/orgs/{slug}/apps'] = new ApiError({
      status: 403,
      code: 'org_role_forbidden',
      title: 'Forbidden',
    });
    await mount('/dashboard/projects', []);
    expect(
      await screen.findByText(/not an active member of Acme Corp with permission to view its apps/)
    ).toBeInTheDocument();
  });

  it('is absent for the personal workspace', async () => {
    setActiveOrg(null);
    const { get } = await mount('/dashboard/projects', []);
    await screen.findByText(/Nothing deployed yet/);
    expect(screen.queryByText('In this workspace')).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/v1/orgs/{slug}/apps', expect.anything());
  });
});
