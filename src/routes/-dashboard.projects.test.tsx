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
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route as Projects } from './dashboard.projects';
import { Route as Index } from './dashboard.projects.index';
import { Route as Detail } from './dashboard.projects.$projectSlug';
import { DashboardShell } from '@/components/dashboard/shell';
import { ApiError } from '@/lib/api/errors';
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
  const get = spyApi('GET').mockImplementation(async (path, init) => {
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
      return ok(
        typeof answer === 'function' ? (answer as (init: unknown) => unknown)(init) : answer
      );
    }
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

it('opens a shared rollback activation and links its workload to the exact comparison', async () => {
  const activation = '00000000-0000-4000-8000-000000000099';
  const deployment = '00000000-0000-4000-8000-000000000039';
  const base = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const event = {
    id: activation,
    release_id: '00000000-0000-4000-8000-000000000100',
    previous_release_id: '00000000-0000-4000-8000-000000000101',
    rollback_source_release_id: '00000000-0000-4000-8000-000000000102',
    recorded_at: '2026-12-02T11:05:00Z',
  };
  extraGet[base] = { items: [event] };
  extraGet[base + '/{activation}'] = {
    project: 'shop',
    environment: 'production',
    activation: event,
    membership: 'complete',
    unchanged_count: 2,
    workloads: [
      {
        app_id: 'api-id',
        app_slug: 'api',
        change: 'changed',
        from: { deployment_id: 'before-id', revision: 42 },
        to: { deployment_id: deployment, revision: 39 },
        diff_available: true,
      },
      {
        app_id: 'cron-id',
        app_slug: 'cron',
        change: 'removed',
        from: { deployment_id: 'cron-deployment-id', revision: 10 },
        diff_available: false,
      },
    ],
  };
  const { get } = await mount('/dashboard/projects/shop?projectActivation=' + activation);
  const table = await screen.findByRole('table', { name: 'Workload changes' });
  expect(within(table).getByRole('row', { name: /api Updated v42 v39/ })).toBeVisible();
  expect(within(table).getByRole('row', { name: /cron Removed v10/ })).toBeVisible();
  const link = within(table).getByRole('link', { name: 'View changes for api' });
  const url = new URL(link.getAttribute('href') ?? '', 'http://localhost');
  expect(url.pathname).toBe('/dashboard/apps/api/releases/' + deployment);
  expect(url.searchParams.get('activation')).toBe(activation);
  expect(url.searchParams.get('panel')).toBe('changes');
  expect(screen.getByText('2 unchanged')).toBeVisible();
  expect(get.mock.calls.some(([path]) => path === base + '/{activation}')).toBe(true);
});

it('compares a selected earlier activation, reviews impact on demand, pages history, and shares both IDs', async () => {
  const user = userEvent.setup();
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
  const event = (suffix: number, hour: string) => ({
    id: `00000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`,
    release_id: `f0000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`,
    recorded_at: `2026-12-02T${hour}:05:00Z`,
  });
  const target = event(101, '11');
  const middle = event(100, '10');
  const baseline = event(99, '09');
  const baseDeployment = '00000000-0000-4000-8000-000000000008';
  const targetDeployment = '00000000-0000-4000-8000-000000000009';
  const base = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const pairs: Array<{
    against_activation?: string;
    intervening_before?: string;
    impact?: boolean;
  }> = [];
  extraGet[base] = { items: [target, middle, baseline] };
  extraGet[base + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: {
        query?: { against_activation?: string; intervening_before?: string; impact?: boolean };
      };
    };
    const common = {
      project: 'shop',
      environment: 'production',
      activation: target,
      membership: 'complete',
    };
    if (!params.query?.against_activation) return { ...common, workloads: [] };
    const query = params.query;
    pairs.push(query);
    return {
      ...common,
      against_activation: baseline,
      unchanged_count: 1,
      ...(query.impact && {
        impact: {
          coverage: 'partial',
          finding_count: 3,
          workloads: [
            {
              app_id: 'worker-id',
              api_breaking_count: 1,
              api_breaking: [{ kind: 'operation_removed', method: 'GET', path: '/legacy' }],
              postgres_switches: [
                {
                  scope: 'runtime',
                  key: 'DB_MAIN',
                  from: { database_id: 'old', database_name: 'shop-old', access: 'write' },
                  to: { database_id: 'new', database_name: 'shop-new', access: 'write' },
                },
              ],
              release_task_status: 'timed_out',
              coverage: {
                api_contract: 'complete',
                runtime_postgres: 'complete',
                migration_postgres: 'unavailable',
                release_task: 'complete',
              },
            },
          ],
        },
      }),
      restored_workloads: [
        { app_id: 'api-id', app_slug: 'api', release: { deployment_id: 'api-old', revision: 40 } },
      ],
      intervening: query.intervening_before
        ? { items: [] }
        : { items: [middle], next_before: 'next-interval' },
      workloads: [
        {
          app_id: 'worker-id',
          app_slug: 'worker',
          change: 'changed',
          from: { deployment_id: baseDeployment, revision: 8 },
          to: { deployment_id: targetDeployment, revision: 9 },
          diff_available: true,
        },
      ],
    };
  };
  const { router } = await mount('/dashboard/projects/shop?projectActivation=' + target.id);
  const select = await screen.findByRole('combobox', { name: /Compare from/ });
  await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(3));
  await user.selectOptions(select, baseline.id);
  expect(await screen.findByRole('heading', { name: 'Back at baseline' })).toBeVisible();
  expect(screen.getByText('api · v40')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Intervening activations' })).toBeVisible();
  const link = screen.getByRole('link', { name: 'View changes for worker' });
  const pair = new URL(link.getAttribute('href') ?? '', 'http://localhost');
  expect(pair.pathname).toBe('/dashboard/apps/worker/releases/' + targetDeployment);
  expect(pair.searchParams.get('against')).toBe(baseDeployment);
  expect(pair.searchParams.has('activation')).toBe(false);
  expect(pairs.some((query) => query.impact)).toBe(false);
  const reviewButton = screen.getByRole('button', { name: 'Review impact' });
  expect(reviewButton).toHaveAttribute('aria-expanded', 'false');
  await user.click(reviewButton);
  expect(await screen.findByText('3 findings · Evidence partial')).toBeVisible();
  expect(screen.getByText('GET /legacy')).toBeVisible();
  expect(screen.getByText(/shop-old → shop-new/)).toBeVisible();
  expect(screen.getByText('Release task timed out')).toBeVisible();
  expect(screen.getByText('Unavailable')).toBeVisible();
  const reviewLink = screen.getByRole('link', { name: 'Review workload diff for worker' });
  expect(reviewLink).toHaveAttribute('href', link.getAttribute('href'));
  expect(pairs).toContainEqual({ against_activation: baseline.id, impact: true });

  await user.click(screen.getByRole('button', { name: 'Copy activation link' }));
  await waitFor(() => expect(clipboard).toHaveBeenCalled());
  const shared = new URL(clipboard.mock.calls[0][0]);
  expect(shared.searchParams.get('projectActivation')).toBe(target.id);
  expect(shared.searchParams.get('projectAgainstActivation')).toBe(baseline.id);
  await user.click(screen.getByRole('link', { name: 'Older intervening activations' }));
  expect(await screen.findByText('No intervening activations on this page.')).toBeVisible();
  expect(router.state.location.search).toMatchObject({
    projectAgainstActivation: baseline.id,
    projectInterveningBefore: 'next-interval',
  });
  expect(pairs).toContainEqual({
    against_activation: baseline.id,
    intervening_before: 'next-interval',
  });
});
it('reviews a rolled-back API break across pages of activation history', async () => {
  const user = userEvent.setup();
  const event = (suffix: string, hour: string) => ({
    id: `00000000-0000-4000-8000-000000000${suffix}`,
    release_id: `f0000000-0000-4000-8000-000000000${suffix}`,
    recorded_at: `2026-12-02T${hour}:00:00Z`,
  });
  const baseline = event('060', '09');
  const change = event('061', '10');
  const rollback = { ...event('062', '11'), rollback_source_release_id: baseline.release_id };
  const stable = { deployment_id: '00000000-0000-4000-8000-000000000008', revision: 8 };
  const candidate = { deployment_id: '00000000-0000-4000-8000-000000000009', revision: 9 };
  const base = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const reviewedPages: Array<string | undefined> = [];
  extraGet[base] = { items: [rollback, change, baseline] };
  extraGet[base + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: {
        query?: {
          against_activation?: string;
          intervening_before?: string;
          impact_timeline?: boolean;
        };
      };
    };
    const query = params.query;
    const endpoint = {
      project: 'shop',
      environment: 'production',
      activation: rollback,
      against_activation: query?.against_activation ? baseline : undefined,
      membership: 'complete',
      workloads: [],
    };
    if (!query?.impact_timeline) return endpoint;
    reviewedPages.push(query.intervening_before);
    const older = query.intervening_before === 'older-impact';
    const transition = {
      activation: older ? change : rollback,
      membership: 'complete',
      workloads: [
        {
          app_id: 'api-id',
          app_slug: 'api',
          change: 'changed',
          from: older ? stable : candidate,
          to: older ? candidate : stable,
          diff_available: true,
        },
      ],
      restored_workloads: older ? [] : [{ app_id: 'api-id', app_slug: 'api', release: stable }],
      impact: {
        coverage: 'partial',
        finding_count: older ? 1 : 0,
        workloads: [
          {
            app_id: 'api-id',
            api_breaking_count: older ? 1 : 0,
            api_breaking: older
              ? [{ kind: 'operation_removed', method: 'GET', path: '/orders' }]
              : [],
            coverage: {
              api_contract: 'complete',
              runtime_postgres: 'unavailable',
              migration_postgres: 'not_applicable',
              release_task: 'not_applicable',
            },
          },
        ],
      },
    };
    return {
      ...endpoint,
      impact_timeline: {
        baseline_membership: 'complete',
        items: [transition],
        next_before: older ? undefined : 'older-impact',
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${rollback.id}&projectAgainstActivation=${baseline.id}`
  );
  expect(await screen.findByText('No verified net workload changes.')).toBeVisible();
  const review = await screen.findByRole('button', { name: 'Review intervening changes' });
  const panel = within(review.closest('section')!);
  expect(reviewedPages).toEqual([]);
  await user.click(review);
  expect(await panel.findByText('Back at selected baseline')).toBeVisible();
  expect(panel.getByText('v9 → v8')).toBeVisible();
  expect(panel.getByText(/Rollback/)).toBeVisible();
  await user.click(panel.getByRole('button', { name: 'Older reviewed activations' }));
  expect(await panel.findByText('GET /orders')).toBeVisible();
  expect(panel.queryByText('Back at selected baseline')).toBeNull();
  const link = panel.getByRole('link', { name: 'Review workload diff for api' });
  const workload = new URL(link.getAttribute('href') ?? '', 'http://localhost');
  expect(workload.pathname).toBe('/dashboard/apps/api/releases/' + candidate.deployment_id);
  expect(workload.searchParams.get('activation')).toBe(change.id);
  expect(reviewedPages).toEqual([undefined, 'older-impact']);
  await user.click(panel.getByRole('button', { name: 'Newer reviewed activations' }));
  expect(await panel.findByText('Back at selected baseline')).toBeVisible();
});

it('reviews feature flag publications independently of the workload history', async () => {
  const user = userEvent.setup();
  const baseline = {
    id: '00000000-0000-4000-8000-000000000081',
    release_id: '10000000-0000-4000-8000-000000000081',
    recorded_at: '2026-12-02T09:00:00Z',
  };
  const target = {
    id: '00000000-0000-4000-8000-000000000082',
    release_id: '10000000-0000-4000-8000-000000000082',
    recorded_at: '2026-12-02T11:00:00Z',
  };
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const cursors: Array<number | undefined> = [];
  extraGet[root] = { items: [target, baseline] };
  const netFlags = {
    status: 'complete',
    baseline: { version: 1 },
    target: { version: 3 },
    change_count: 0,
    changes: [],
  };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: {
        query?: {
          impact?: boolean;
          impact_timeline?: boolean;
          flag_before?: number;
        };
      };
    };
    const query = params.query;
    const base = {
      project: 'shop',
      environment: 'production',
      activation: target,
      against_activation: baseline,
      membership: 'complete',
      workloads: [],
    };
    if (query?.impact) {
      return {
        ...base,
        impact: { coverage: 'complete', finding_count: 0, workloads: [] },
        feature_flags: netFlags,
      };
    }
    if (!query?.impact_timeline) return base;
    cursors.push(query.flag_before);
    const older = query.flag_before === 3;
    const version = older ? 2 : 3;
    return {
      ...base,
      feature_flags: netFlags,
      impact_timeline: {
        baseline_membership: 'complete',
        items: older
          ? []
          : [
              {
                activation: target,
                membership: 'complete',
                workloads: [],
                impact: { coverage: 'complete', finding_count: 0, workloads: [] },
              },
            ],
        flag_publications: {
          coverage: 'complete',
          next_before: older ? undefined : 3,
          items: [
            {
              version,
              published_at: older ? '2026-12-02T09:30:00Z' : '2026-12-02T10:30:00Z',
              restored_from: older ? undefined : 1,
              diff: {
                status: 'complete',
                baseline: { version: version - 1 },
                target: { version },
                change_count: 1,
                changes: [
                  {
                    key: 'checkout',
                    change: 'changed',
                    changed_fields: ['rollout'],
                    rollouts: [
                      {
                        baseline_rule: 1,
                        target_rule: 1,
                        baseline_basis_points: older ? 1000 : 10000,
                        target_basis_points: older ? 10000 : 1000,
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${target.id}&projectAgainstActivation=${baseline.id}`
  );
  expect(await screen.findByText('No verified net workload changes.')).toBeVisible();
  const impact = screen.getByRole('button', { name: 'Review impact' });
  await user.click(impact);
  expect(await within(impact.closest('section')!).findByText('No flag changes.')).toBeVisible();
  expect(cursors).toEqual([]);
  await user.click(screen.getByRole('button', { name: 'Review intervening changes' }));
  const publications = within(
    await screen.findByRole('region', { name: 'Feature flag publications' })
  );
  expect(publications.getByText('No flag changes.')).toBeVisible();
  expect(publications.getByText('checkout')).toBeVisible();
  expect(publications.getByText(/Version 2 → 3/)).toBeVisible();
  expect(publications.getByText('Restored from version 1')).toBeVisible();
  expect(publications.getByText(/rollout 100% → 10%/)).toBeVisible();
  await user.click(publications.getByRole('button', { name: 'Older flag publications' }));
  expect(await publications.findByText(/rollout 10% → 100%/)).toBeVisible();
  expect(screen.getByRole('heading', { name: /Activation .*No findings/ })).toBeVisible();
  expect(cursors).toEqual([undefined, 3]);
});

it('shows both configuration edits when a variable returns to baseline', async () => {
  const user = userEvent.setup();
  const baseline = {
    id: '00000000-0000-4000-8000-000000000071',
    release_id: '10000000-0000-4000-8000-000000000071',
    recorded_at: '2026-12-02T09:00:00Z',
  };
  const target = {
    id: '00000000-0000-4000-8000-000000000072',
    release_id: '10000000-0000-4000-8000-000000000072',
    recorded_at: '2026-12-02T11:00:00Z',
  };
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const netConfig = {
    coverage: 'complete',
    baseline: { version: 1 },
    target: { version: 4 },
    changes: [],
  };
  const versions = [4, 3].map((version) => ({
    version,
    coverage: 'complete',
    published_at: version === 4 ? '2026-12-02T10:30:00Z' : '2026-12-02T09:30:00Z',
    changes: [{ key: 'CHECKOUT_TIMEOUT_MS', kind: 'changed' }],
  }));
  const impact = { coverage: 'complete', finding_count: 0, workloads: [] };
  const cursors: Array<number | undefined> = [];
  extraGet[root] = { items: [target, baseline] };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: { query?: { impact?: boolean; impact_timeline?: boolean; config_before?: number } };
    };
    const query = params.query;
    const base = {
      project: 'shop',
      environment: 'production',
      activation: target,
      against_activation: baseline,
      membership: 'complete',
      workloads: [],
    };
    if (query?.impact) return { ...base, impact, environment_config: netConfig };
    if (!query?.impact_timeline) return base;
    cursors.push(query.config_before);
    const older = query.config_before === 3;
    return {
      ...base,
      environment_config: older ? undefined : netConfig,
      impact_timeline: {
        baseline_membership: 'complete',
        items: older ? [] : [{ activation: target, membership: 'complete', workloads: [], impact }],
        config_publications: {
          coverage: 'complete',
          items: older
            ? [
                {
                  version: 2,
                  coverage: 'complete',
                  published_at: '2026-12-02T09:15:00Z',
                  changes: [],
                },
              ]
            : versions,
          next_before: older ? undefined : 3,
        },
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${target.id}&projectAgainstActivation=${baseline.id}`
  );
  expect(await screen.findByText('No verified net workload changes.')).toBeVisible();
  const review = screen.getByRole('button', { name: 'Review impact' });
  await user.click(review);
  expect(
    await within(review.closest('section')!).findByText('No plain environment variable changes.')
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Review intervening changes' }));
  const publications = within(
    await screen.findByRole('region', { name: 'Environment configuration publications' })
  );
  expect(publications.getByText('Version 1 → 4')).toBeVisible();
  expect(publications.getAllByText('CHECKOUT_TIMEOUT_MS')).toHaveLength(2);
  expect(publications.getAllByText('Changed')).toHaveLength(2);
  expect(publications.getByRole('heading', { name: /^Version 3/ })).toBeVisible();
  expect(publications.getByRole('heading', { name: /^Version 4/ })).toBeVisible();
  await user.click(publications.getByRole('button', { name: 'Older configuration publications' }));
  expect(await publications.findByRole('heading', { name: /^Version 2/ })).toBeVisible();
  expect(screen.getByRole('heading', { name: /Activation .*No findings/ })).toBeVisible();
  expect(cursors).toEqual([undefined, 3]);
});

it('shows changes since the only activation and keeps the window until refresh', async () => {
  const user = userEvent.setup();
  const activation = {
    id: '00000000-0000-4000-8000-000000000121',
    release_id: '10000000-0000-4000-8000-000000000121',
    recorded_at: '2026-12-02T09:00:00Z',
  };
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const firstCutoff = '2026-12-02T10:25:00Z';
  const newCutoff = '2026-12-02T10:35:00Z';
  const requests: Array<[string | undefined, string | undefined, string | undefined]> = [];
  let publishedNewEdit = false;
  extraGet[root] = { items: [activation] };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: {
        query?: {
          since_activation?: boolean;
          change_timeline?: boolean;
          change_through?: string;
          change_kind?: string;
          change_before?: string;
          against_activation?: string;
        };
      };
    };
    const base = {
      project: 'shop',
      environment: 'production',
      activation,
      membership: 'complete',
      workloads: [],
    };
    if (!params.query?.since_activation) return base;
    const query = params.query;
    expect(query.change_timeline).toBe(true);
    expect(query.against_activation).toBeUndefined();
    requests.push([query.change_kind, query.change_before, query.change_through]);
    const through = query.change_through ?? (publishedNewEdit ? newCutoff : firstCutoff);
    const expanded = through === newCutoff;
    const gateway = {
      id: expanded ? '11' : '9',
      kind: 'gateway',
      recorded_at: expanded ? '2026-12-02T10:30:00Z' : '2026-12-02T10:00:00Z',
      gateway: {
        id: expanded ? '11' : '9',
        app_id: '00000000-0000-4000-8000-000000000122',
        app_slug: expanded ? 'payments' : 'checkout',
        rule_id: '00000000-0000-4000-8000-000000000123',
        operation: 'updated',
        recorded_at: expanded ? '2026-12-02T10:30:00Z' : '2026-12-02T10:00:00Z',
        rollout: {
          status: 'observed',
          observed_at: '2026-12-02T10:36:00Z',
          serving: 2,
          caught_up: 1,
          behind: 1,
          unknown: 0,
        },
      },
    };
    const config = {
      id: query.change_before ? '1' : '2',
      kind: 'config',
      recorded_at: '2026-12-02T09:30:00Z',
      config: {
        version: query.change_before ? 1 : 2,
        published_at: '2026-12-02T09:30:00Z',
        coverage: 'complete',
        changes: [{ key: 'CHECKOUT_TIMEOUT_MS', kind: 'added' }],
      },
    };
    const flag = {
      id: '2',
      kind: 'flag',
      recorded_at: '2026-12-02T10:15:00Z',
      flag: {
        version: 2,
        published_at: '2026-12-02T10:15:00Z',
        diff: {
          status: 'complete',
          baseline: { version: 1 },
          target: { version: 2 },
          change_count: 1,
          changes: [
            {
              key: 'checkout-rollout',
              change: 'changed',
              rollouts: [
                {
                  baseline_rule: 1,
                  target_rule: 1,
                  baseline_basis_points: 1000,
                  target_basis_points: 2500,
                },
              ],
            },
          ],
        },
      },
    };
    const restoreAt = '2026-12-02T10:20:00Z';
    const restore = {
      ...flag,
      id: '3',
      recorded_at: restoreAt,
      flag: {
        ...flag.flag,
        version: 3,
        restored_from: 1,
        published_at: restoreAt,
        diff: {
          ...flag.flag.diff,
          baseline: { version: 2 },
          target: { version: 3 },
          changes: [
            {
              ...flag.flag.diff.changes[0],
              rollouts: [
                {
                  baseline_rule: 1,
                  target_rule: 1,
                  baseline_basis_points: 2500,
                  target_basis_points: 1000,
                },
              ],
            },
          ],
        },
      },
    };
    const sealed = {
      id: '00000000-0000-4000-8000-000000000124',
      kind: 'sealed',
      recorded_at: '2026-12-02T10:05:00Z',
      sealed: {
        id: '00000000-0000-4000-8000-000000000124',
        key: 'CHECKOUT_CREDENTIAL',
        operation: 'rotated',
        recorded_at: '2026-12-02T10:05:00Z',
      },
    };
    const workerNet = {
      app_id: 'worker-id',
      app_slug: 'worker',
      scope: 'production',
      coverage: 'complete',
      from_revision: 1,
      to_revision: 3,
      change_count: 0,
      changes: [],
    };
    const workerEdits = [3, 2].map((revision) => ({
      id: `worker-revision-${revision}`,
      kind: 'workload_config',
      recorded_at: `2026-12-02T10:0${revision}:00Z`,
      workload_config: {
        ...workerNet,
        from_revision: revision - 1,
        to_revision: revision,
        change_count: 1,
        changes: [{ key: 'QUEUE_BATCH_SIZE', kind: 'changed' }],
      },
    }));
    const items = query.change_before
      ? [config]
      : [restore, flag, sealed, gateway, config, ...workerEdits];
    return {
      ...base,
      environment_config: expanded
        ? { coverage: 'unavailable', changes: [] }
        : {
            coverage: 'complete',
            baseline: { version: 0 },
            target: { version: 2 },
            changes: config.config.changes,
          },
      feature_flags: {
        status: 'complete',
        baseline: { version: 1 },
        target: { version: expanded ? 4 : 3 },
        change_count: expanded ? 1 : 0,
        changes: expanded ? flag.flag.diff.changes : [],
      },
      sealed_variables: {
        coverage: 'complete',
        recording_started_at: '2026-12-02T08:55:00Z',
        key_count: 2,
        items: [
          {
            key: 'CHECKOUT_CREDENTIAL',
            additions: 0,
            rotations: expanded ? 3 : 2,
            removals: 0,
            latest_operation: 'rotated',
            latest_recorded_at: expanded ? '2026-12-02T10:32:00Z' : sealed.recorded_at,
          },
          {
            key: 'TEMPORARY_CREDENTIAL',
            additions: 1,
            rotations: 0,
            removals: 1,
            latest_operation: 'removed',
            latest_recorded_at: '2026-12-02T09:50:00Z',
            lifecycle: 'added_then_removed',
          },
        ],
      },
      gateway_policy: {
        coverage: 'complete',
        workloads: [
          {
            app_id: gateway.gateway.app_id,
            app_slug: 'checkout',
            baseline_version: 1,
            target_version: expanded ? 4 : 3,
            diff: {
              status: 'complete',
              baseline: {},
              target: {},
              change_count: 1,
              unknown_count: 0,
              changes: [
                {
                  rule_id: gateway.gateway.rule_id,
                  change: 'changed',
                  before: { kind: 'throttle', match_path: '/checkout', requests_per_second: 100 },
                  after: {
                    kind: 'throttle',
                    match_path: '/checkout',
                    requests_per_second: expanded ? 80 : 60,
                  },
                },
              ],
            },
          },
        ],
      },
      change_timeline: {
        through,
        items: items.filter((event) => !query.change_kind || query.change_kind === event.kind),
        effective_config:
          !query.change_kind || ['config', 'workload_config'].includes(query.change_kind)
            ? {
                coverage: 'complete',
                workloads: [
                  {
                    app_id: 'api-id',
                    app_slug: 'api',
                    coverage: 'complete',
                    changed_count: 0,
                    source_change_count: 0,
                    masked_count: 1,
                    unknown_count: 0,
                    keys: [
                      {
                        key: 'REQUEST_TIMEOUT_MS',
                        kind: 'masked',
                        from_origin: 'app',
                        to_origin: 'app',
                      },
                    ],
                  },
                  {
                    app_id: 'worker-id',
                    app_slug: 'worker',
                    coverage: 'complete',
                    changed_count: 1,
                    source_change_count: 0,
                    masked_count: 0,
                    unknown_count: 0,
                    keys: [
                      {
                        key: 'REQUEST_TIMEOUT_MS',
                        kind: 'changed',
                        from_origin: 'project_environment',
                        to_origin: 'project_environment',
                      },
                    ],
                  },
                ],
              }
            : undefined,
        workload_config:
          !query.change_kind || query.change_kind === 'workload_config'
            ? {
                coverage: 'complete',
                workloads: [
                  { ...workerNet, app_id: 'api-id', app_slug: 'api', to_revision: 1 },
                  workerNet,
                ],
              }
            : undefined,
        workload_config_adoption:
          !query.change_kind || query.change_kind === 'workload_config'
            ? {
                status: 'observed',
                observed_at: '2026-12-02T11:40:00Z',
                workloads: [
                  {
                    app_id: 'worker-id',
                    app_slug: 'worker',
                    keys: ['QUEUE_BATCH_SIZE'],
                    key_count: 1,
                    checked_key_count: 1,
                    running: 3,
                    matching: 1,
                    different: 1,
                    unknown: 1,
                  },
                ],
              }
            : undefined,
        sources: [
          { kind: 'gateway', coverage: 'complete' },
          { kind: 'config', coverage: 'complete' },
          { kind: 'flag', coverage: 'complete' },
          { kind: 'sealed', coverage: 'complete' },
        ],
        next_before: !query.change_before && !query.change_kind ? 'older-window' : undefined,
        runtime_config_adoption: query.change_kind
          ? undefined
          : { status: 'observed', latest_version: 2, workloads: [] },
      },
    };
  };

  await mount('/dashboard/projects/shop?tab=releases');
  const trigger = await screen.findByRole('button', { name: 'Changes since last activation' });
  await user.click(trigger);
  const live = within(screen.getByRole('region', { name: 'Changes since last activation' }));
  const net = within(await live.findByRole('region', { name: 'Net changes' }));
  expect(net.getByText('CHECKOUT_TIMEOUT_MS')).toBeVisible();
  expect(net.getByText('Added')).toBeVisible();
  expect(net.getByText('No flag changes.')).toBeVisible();
  expect(net.getByText('Rate limit 100 → 60 requests/sec')).toBeVisible();
  const sealedActivity = () =>
    within(live.getByRole('region', { name: 'Sealed variable activity' }));
  expect(sealedActivity().getByText('Rotated twice')).toBeVisible();
  expect(sealedActivity().getByText('Added then removed')).toBeVisible();
  const history = within(live.getByRole('list', { name: 'Release changes in time order' }));
  await user.click(await live.findByText(/Updated gateway rule · checkout/));
  expect(live.getByText(/1 caught up · 1 behind · 0 unknown/)).toBeVisible();
  await user.click(live.getByText(/Environment configuration version 2/));
  expect(history.getByText('CHECKOUT_TIMEOUT_MS')).toBeVisible();
  expect(live.getByText('Latest published version v2')).toBeVisible();
  await user.click(live.getByText(/Feature flag version 2/));
  expect(history.getByText('Rule 1 rollout 10% → 25%')).toBeVisible();
  await user.click(live.getByText(/Feature flag version 3/));
  expect(history.getByText('Restored from version 1')).toBeVisible();
  expect(history.getByText('CHECKOUT_CREDENTIAL')).toBeVisible();

  publishedNewEdit = true;
  await user.click(live.getByRole('button', { name: 'Older changes' }));
  expect(await live.findByText(/Environment configuration version 1/)).toBeVisible();
  expect(
    within(live.getByRole('region', { name: 'Net changes' })).getByText('Bundle 3')
  ).toBeVisible();
  expect(live.getByText('Rate limit 100 → 60 requests/sec')).toBeVisible();
  expect(sealedActivity().getByText('Rotated twice')).toBeVisible();
  expect(requests.at(-1)).toEqual([undefined, 'older-window', firstCutoff]);
  await user.click(live.getByRole('button', { name: 'Newer changes' }));
  expect(await live.findByText(/Updated gateway rule · checkout/)).toBeVisible();
  expect(requests.at(-1)).toEqual([undefined, undefined, firstCutoff]);
  const filter = live.getByRole('combobox', { name: 'Change type' });
  await user.selectOptions(filter, 'config');
  const effective = within(
    await live.findByRole('region', { name: 'Effective plain configuration by workload' })
  );
  await user.click(effective.getByText('api · 0 changed · 1 masked'));
  expect(
    effective.getByText('Shared change masked by workload override', { exact: false })
  ).toBeVisible();
  expect(effective.getByText('Workload override')).toBeVisible();
  await user.click(effective.getByText('worker · 1 changed'));
  expect(effective.getByText('Shared environment')).toBeVisible();
  expect(requests.at(-1)).toEqual(['config', undefined, firstCutoff]);
  await user.selectOptions(filter, 'workload_config');
  const restoredEdit = await live.findByText(/worker workload configuration revision 3/);
  await user.click(restoredEdit);
  await user.click(live.getByText(/worker workload configuration revision 2/));
  expect(history.getAllByText('QUEUE_BATCH_SIZE')).toHaveLength(2);
  const workloadNet = within(live.getByRole('region', { name: 'Net changes' }));
  expect(workloadNet.getByText('worker · 0 changed keys')).toBeVisible();
  expect(workloadNet.getByText('api · 0 changed keys')).toBeVisible();
  expect(requests.at(-1)).toEqual(['workload_config', undefined, firstCutoff]);
  const adoption = within(live.getByRole('region', { name: 'Workload configuration adoption' }));
  expect(adoption.getByText(/1 matching · 1 different · 1 unknown/)).toBeVisible();
  const beforeRefresh = requests.length;
  await user.click(adoption.getByRole('button', { name: 'Refresh workload evidence' }));
  await waitFor(() => expect(requests).toHaveLength(beforeRefresh + 1));
  expect(requests.at(-1)).toEqual(['workload_config', undefined, firstCutoff]);
  await user.selectOptions(filter, 'flag');
  expect(await live.findByText(/Feature flag version 2/)).toBeVisible();
  expect(
    within(live.getByRole('region', { name: 'Net changes' })).getByText('CHECKOUT_TIMEOUT_MS')
  ).toBeVisible();
  expect(
    within(live.getByRole('list', { name: 'Release changes in time order' })).queryByText(
      'CHECKOUT_CREDENTIAL'
    )
  ).not.toBeInTheDocument();
  expect(sealedActivity().getByText('Rotated twice')).toBeVisible();
  expect(requests.at(-1)).toEqual(['flag', undefined, firstCutoff]);
  await user.selectOptions(filter, 'sealed');
  const sealedHistory = within(
    await live.findByRole('list', { name: 'Release changes in time order' })
  );
  expect(sealedHistory.getByText('CHECKOUT_CREDENTIAL')).toBeVisible();
  expect(live.queryByText(/Feature flag version/)).not.toBeInTheDocument();
  expect(requests.at(-1)).toEqual(['sealed', undefined, firstCutoff]);
  await user.selectOptions(filter, 'gateway');
  expect(await live.findByText(/Updated gateway rule · checkout/)).toBeVisible();
  expect(requests.at(-1)).toEqual(['gateway', undefined, firstCutoff]);
  expect(live.getByText('Rate limit 100 → 60 requests/sec')).toBeVisible();

  await user.click(live.getByRole('button', { name: 'Refresh changes' }));
  expect(await live.findByText(/Updated gateway rule · payments/)).toBeVisible();
  const refreshedNet = within(live.getByRole('region', { name: 'Net changes' }));
  expect(refreshedNet.getByText('Variable changes are unavailable.')).toBeVisible();
  expect(refreshedNet.getByText('Rule 1 rollout 10% → 25%')).toBeVisible();
  expect(refreshedNet.getByText('Rate limit 100 → 80 requests/sec')).toBeVisible();
  expect(sealedActivity().getByText('Rotated 3 times')).toBeVisible();
  expect(requests.at(-1)).toEqual(['gateway', undefined, undefined]);
});

it('shares a pinned organization review and reopens it under a different selected workspace', async () => {
  const user = userEvent.setup();
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
  const org = 'acme-corp';
  const otherOrg = 'other-corp';
  const base =
    '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/release-sets/activations';
  const first = {
    id: '00000000-0000-4000-8000-000000000141',
    release_id: '00000000-0000-4000-8000-000000000151',
    recorded_at: '2026-12-02T08:00:00Z',
  };
  const newer = {
    id: '00000000-0000-4000-8000-000000000142',
    release_id: '00000000-0000-4000-8000-000000000152',
    recorded_at: '2026-12-02T09:01:00Z',
  };
  const cutoff = '2026-12-02T09:00:00.123456Z';
  const refreshedCutoff = '2026-12-02T09:05:00Z';
  let advanced = false;
  extraGet['/v1/orgs'] = {
    orgs: [org, otherOrg].map((slug) => ({ id: slug, slug, name: slug, personal: false })),
  };
  extraGet['/v1/orgs/{organization}/projects/{slug}'] = {
    ...summary,
    workloads: [],
    exclusions: [],
  };
  extraGet[base] = () => ({ items: [advanced ? newer : first] });
  extraGet[base + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: { path: { activation: string }; query: { change_through?: string } };
    };
    const isNewer = params.path.activation === newer.id;
    if (advanced && !isNewer && params.query.change_through !== cutoff) {
      throw new ApiError({ status: 409, code: 'conflict', title: 'Activation changed' });
    }
    return {
      project: 'shop',
      environment: 'staging',
      activation: isNewer ? newer : first,
      membership: 'complete',
      workloads: [],
      change_timeline: {
        through: isNewer ? refreshedCutoff : cutoff,
        items: [],
        sources: [],
      },
      sealed_variables: {
        coverage: 'complete',
        key_count: 1,
        items: [
          {
            key: 'CHECKOUT_CREDENTIAL',
            additions: 0,
            rotations: isNewer ? 3 : 2,
            removals: 0,
            latest_operation: 'rotated',
            latest_recorded_at: isNewer ? '2026-12-02T09:03:00Z' : '2026-12-02T08:59:00Z',
          },
        ],
      },
    };
  };
  setActiveOrg(org);
  const initial = await mount('/dashboard/projects/shop?tab=releases&env=staging');
  await user.click(await screen.findByRole('button', { name: 'Changes since last activation' }));
  expect(await screen.findByText('Rotated twice')).toBeVisible();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Change type' }), 'sealed');
  const copyLink = await screen.findByRole('button', { name: 'Copy review link' });
  clipboard.mockRejectedValueOnce(new Error('Clipboard unavailable'));
  await user.click(copyLink);
  const fallback = await screen.findByRole('textbox', { name: 'Review link' });
  const link = new URL((fallback as HTMLInputElement).value);
  expect(link.pathname).toBe('/dashboard/projects/shop');
  expect(Object.fromEntries(link.searchParams)).toEqual({
    tab: 'releases',
    env: 'staging',
    projectReviewActivation: first.id,
    projectReviewThrough: cutoff,
    projectReviewKind: 'sealed',
    projectReviewWorkspace: `org:${org}`,
  });
  await user.click(copyLink);
  await waitFor(() => expect(clipboard).toHaveBeenLastCalledWith(link.href));
  await user.click(screen.getByRole('button', { name: 'Copy CLI command' }));
  await waitFor(() =>
    expect(clipboard).toHaveBeenLastCalledWith(
      `gregale environment release-sets diff shop staging --org ${org} --since-activation --activation ${first.id} --change-through ${cutoff} --change-kind sealed --json`
    )
  );
  expect(initial.get).toHaveBeenCalledWith(
    base + '/{activation}',
    expect.objectContaining({
      params: expect.objectContaining({
        query: expect.objectContaining({ change_kind: 'sealed' }),
      }),
    })
  );

  cleanup();
  advanced = true;
  setActiveOrg(otherOrg);
  const reopened = await mount(link.pathname + link.search);
  expect(await screen.findByText('Rotated twice')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Change type' })).toHaveValue('sealed');
  expect(screen.getByText('Workspace acme-corp')).toBeVisible();
  expect(reopened.get).toHaveBeenCalledWith(
    base + '/{activation}',
    expect.objectContaining({
      headers: { 'X-Active-Org': org },
      params: {
        path: { organization: org, slug: 'shop', environment: 'staging', activation: first.id },
        query: expect.objectContaining({
          since_activation: true,
          change_through: cutoff,
          change_kind: 'sealed',
        }),
      },
    })
  );
  expect(reopened.get).toHaveBeenCalledWith(
    '/v1/orgs/{organization}/projects/{slug}',
    expect.objectContaining({ params: { path: { organization: org, slug: 'shop' } } })
  );
  await user.click(screen.getByRole('button', { name: 'Refresh changes' }));
  expect(await screen.findByText('Rotated 3 times')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Change type' })).toHaveValue('sealed');
});

it('reopens a personal review with microsecond precision while an organization is selected', async () => {
  const org = 'acme-corp';
  extraGet['/v1/orgs'] = { orgs: [{ id: org, slug: org, name: 'Acme Corp', personal: false }] };
  setActiveOrg(org);
  const activation = {
    id: '00000000-0000-4000-8000-000000000143',
    release_id: '00000000-0000-4000-8000-000000000153',
    recorded_at: '2026-12-02T08:00:00Z',
  };
  const through = '2026-12-02T09:00:00.123456Z';
  const base = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  extraGet[base] = { items: [] };
  extraGet[base + '/{activation}'] = {
    project: 'shop',
    environment: 'production',
    activation,
    membership: 'complete',
    workloads: [],
    change_timeline: { through, items: [], sources: [] },
  };
  const { get } = await mount(
    `/dashboard/projects/shop?projectReviewActivation=${activation.id}` +
      '&projectReviewThrough=2026-12-02T09:00:00.123456000Z&projectReviewWorkspace=personal'
  );
  expect(await screen.findByText('No recorded changes on this page.')).toBeVisible();
  expect(screen.getByText('Workspace Personal')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    base + '/{activation}',
    expect.objectContaining({
      headers: { 'X-Active-Org': '' },
      params: {
        path: { slug: 'shop', environment: 'production', activation: activation.id },
        query: expect.objectContaining({ change_through: through }),
      },
    })
  );
});

it('shows an invalid pinned review link without opening the latest review', async () => {
  const { get } = await mount(
    '/dashboard/projects/shop?projectReviewActivation=00000000-0000-4000-8000-000000000141' +
      '&projectReviewThrough=2026-02-30T09:00:00Z&projectReviewWorkspace=personal'
  );
  expect(
    await screen.findByText('This release review link is incomplete or invalid.')
  ).toBeVisible();
  expect(get.mock.calls.some(([path]) => String(path).includes('/release-sets/activations'))).toBe(
    false
  );
});

it('reviews one ordered change feed and resets its cursor when the kind changes', async () => {
  const user = userEvent.setup();
  const baseline = {
    id: '00000000-0000-4000-8000-000000000041',
    release_id: '10000000-0000-4000-8000-000000000041',
    recorded_at: '2026-12-02T09:00:00Z',
  };
  const target = {
    id: '00000000-0000-4000-8000-000000000042',
    release_id: '10000000-0000-4000-8000-000000000042',
    rollback_source_release_id: baseline.release_id,
    recorded_at: '2026-12-02T11:00:00Z',
  };
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const rollback = {
    id: target.id,
    kind: 'activation',
    recorded_at: target.recorded_at,
    activation: {
      activation: target,
      membership: 'complete',
      workloads: [],
      impact: { coverage: 'complete', finding_count: 0, workloads: [] },
    },
  };
  const rule = {
    id: '9',
    kind: 'gateway',
    recorded_at: '2026-12-02T10:30:00Z',
    gateway: {
      id: '9',
      app_id: '00000000-0000-4000-8000-000000000043',
      app_slug: 'checkout',
      rule_id: '00000000-0000-4000-8000-000000000044',
      operation: 'updated',
      recorded_at: '2026-12-02T10:30:00Z',
    },
  };
  const rotation = {
    id: '00000000-0000-4000-8000-000000000045',
    kind: 'sealed',
    recorded_at: '2026-12-02T10:00:00Z',
    sealed: {
      id: '00000000-0000-4000-8000-000000000045',
      key: 'CHECKOUT_CREDENTIAL',
      operation: 'rotated',
      recorded_at: '2026-12-02T10:00:00Z',
    },
  };
  const requests: Array<[string | undefined, string | undefined]> = [];
  let adoptionReads = 0;
  let gatewayReads = 0;
  extraGet[root] = { items: [target, baseline] };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: {
        query?: { change_timeline?: boolean; change_before?: string; change_kind?: string };
      };
    };
    const query = params.query;
    const base = {
      project: 'shop',
      environment: 'production',
      activation: target,
      against_activation: baseline,
      membership: 'complete',
      workloads: [],
    };
    if (!query?.change_timeline) return base;
    requests.push([query.change_kind, query.change_before]);
    if (query.change_kind === 'config') {
      const current = Math.min(adoptionReads++, 2);
      return {
        ...base,
        change_timeline: {
          sources: [{ kind: 'config', coverage: 'complete' }],
          items: [],
          runtime_config_adoption: {
            status: 'observed',
            observed_at: '2026-12-02T11:30:00Z',
            latest_version: 2,
            workloads: [
              {
                app_id: rule.gateway.app_id,
                app_slug: 'checkout',
                deployment_id: target.release_id,
                running: 3,
                current,
                behind: 2 - current,
                unknown: 1,
                versions: [
                  { version: 2, instances: current },
                  { version: 1, instances: 2 - current },
                ].filter(({ instances }) => instances > 0),
              },
              {
                app_id: baseline.id,
                app_slug: 'worker',
                deployment_id: baseline.release_id,
                running: 0,
                current: 0,
                behind: 0,
                unknown: 0,
                versions: [],
              },
            ],
            version_diffs:
              current < 2
                ? [
                    {
                      from_version: 1,
                      coverage: 'complete',
                      changes: [{ key: 'CHECKOUT_TIMEOUT_MS', kind: 'changed' }],
                    },
                  ]
                : [],
          },
        },
      };
    }
    const filtered = query.change_kind === 'gateway';
    const older = query.change_before === 'older-changes';
    const caughtUp = filtered && gatewayReads++ > 0 ? 3 : 2;
    const edit = {
      ...rule,
      gateway: {
        ...rule.gateway,
        rollout: {
          status: 'observed',
          observed_at: '2026-12-02T11:30:00Z',
          serving: 4,
          caught_up: caughtUp,
          behind: 3 - caughtUp,
          unknown: 1,
        },
      },
    };
    return {
      ...base,
      change_timeline: {
        items: filtered ? [edit] : older ? [rotation] : [rollback, edit],
        sources: filtered
          ? [{ kind: 'gateway', coverage: 'complete' }]
          : [
              { kind: 'activation', coverage: 'complete' },
              { kind: 'gateway', coverage: 'complete' },
              { kind: 'sealed', coverage: 'partial', available_from: '2026-12-02T09:30:00Z' },
            ],
        next_before: filtered || older ? undefined : 'older-changes',
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${target.id}&projectAgainstActivation=${baseline.id}`
  );
  await user.click(await screen.findByRole('button', { name: 'Review intervening changes' }));
  const list = await screen.findByRole('list', { name: 'Release changes in time order' });
  expect(list.children[0]).toHaveTextContent(/Rollback/);
  expect(list.children[1]).toHaveTextContent(/Updated gateway rule/);
  expect(screen.getByText(/Partial · History available from/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Older changes' }));
  expect(await screen.findByText('CHECKOUT_CREDENTIAL')).toBeVisible();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Change type' }), 'gateway');
  expect(await screen.findByText(/Updated gateway rule/)).toBeVisible();
  expect(screen.queryByText('CHECKOUT_CREDENTIAL')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Newer changes' })).not.toBeInTheDocument();
  expect(requests).toEqual([
    [undefined, undefined],
    [undefined, 'older-changes'],
    ['gateway', undefined],
  ]);
  await user.click(screen.getByText(/Updated gateway rule/));
  expect(screen.getByText(/2 caught up · 1 behind · 1 unknown/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Refresh gateway rollout' }));
  expect(await screen.findByText(/3 caught up · 0 behind · 1 unknown/)).toBeVisible();
  expect(requests.at(-1)).toEqual(['gateway', undefined]);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Change type' }), 'config');
  const adoption = within(
    await screen.findByRole('region', { name: 'Runtime configuration adoption' })
  );
  expect(adoption.getByText('Latest published version v2')).toBeVisible();
  expect(adoption.getByText('0 of 3 current · 2 behind · 1 unknown')).toBeVisible();
  expect(adoption.getByText('2 on v1')).toBeVisible();
  expect(adoption.getByText('No running instances')).toBeVisible();
  expect(screen.getByText('No recorded changes on this page.')).toBeVisible();
  await user.click(adoption.getByText('Configuration v1 → v2'));
  expect(adoption.getByText('CHECKOUT_TIMEOUT_MS')).toBeVisible();
  await user.click(adoption.getByRole('button', { name: 'Refresh runtime evidence' }));
  expect(await adoption.findByText('1 of 3 current · 1 behind · 1 unknown')).toBeVisible();
  await user.click(adoption.getByRole('button', { name: 'Refresh runtime evidence' }));
  expect(await adoption.findByText('2 of 3 current · 0 behind · 1 unknown')).toBeVisible();
  expect(adoption.queryByText('Configuration v1 → v2')).not.toBeInTheDocument();
  expect(adoptionReads).toBe(3);
});

it('shows sealed variable rotations and pages them independently', async () => {
  const user = userEvent.setup();
  const baseline = {
    id: '00000000-0000-4000-8000-000000000061',
    release_id: '10000000-0000-4000-8000-000000000061',
    recorded_at: '2026-12-02T09:00:00Z',
  };
  const target = {
    id: '00000000-0000-4000-8000-000000000062',
    release_id: '10000000-0000-4000-8000-000000000062',
    recorded_at: '2026-12-02T11:00:00Z',
  };
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const rotations = ['10:30', '10:00'].map((time, index) => ({
    id: `rotation-${index}`,
    key: 'CHECKOUT_CREDENTIAL',
    operation: 'rotated',
    recorded_at: `2026-12-02T${time}:00Z`,
  }));
  const cursors: Array<string | undefined> = [];
  extraGet[root] = { items: [target, baseline] };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: { query?: { impact_timeline?: boolean; sealed_before?: string } };
    };
    const query = params.query;
    const base = {
      project: 'shop',
      environment: 'production',
      activation: target,
      against_activation: baseline,
      membership: 'complete',
      workloads: [],
    };
    if (!query?.impact_timeline) return base;
    cursors.push(query.sealed_before);
    const older = query.sealed_before === 'sealed-page';
    return {
      ...base,
      impact_timeline: {
        baseline_membership: 'complete',
        items: older
          ? []
          : [
              {
                activation: target,
                membership: 'complete',
                workloads: [],
                impact: { coverage: 'complete', finding_count: 0, workloads: [] },
              },
            ],
        sealed_variable_changes: {
          coverage: 'partial',
          recording_started_at: '2026-12-02T09:15:00Z',
          items: older
            ? [
                {
                  id: 'added',
                  key: 'CHECKOUT_CREDENTIAL',
                  operation: 'added',
                  recorded_at: '2026-12-02T09:30:00Z',
                },
              ]
            : rotations,
          next_before: older ? undefined : 'sealed-page',
        },
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${target.id}&projectAgainstActivation=${baseline.id}`
  );
  expect(await screen.findByText('No verified net workload changes.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Review intervening changes' }));
  const history = within(await screen.findByRole('region', { name: 'Sealed variable changes' }));
  expect(history.getByText(/History is partial/)).toBeVisible();
  expect(history.getAllByText('CHECKOUT_CREDENTIAL')).toHaveLength(2);
  expect(history.getAllByText('Rotated')).toHaveLength(2);
  await user.click(history.getByRole('button', { name: 'Older sealed variable changes' }));
  expect(await history.findByText('Added')).toBeVisible();
  expect(screen.getByRole('heading', { name: /Activation .*No findings/ })).toBeVisible();
  expect(cursors).toEqual([undefined, 'sealed-page']);
});

it('groups gateway versions and shows exact rate changes on an unchanged workload', async () => {
  const user = userEvent.setup();
  const baseline = {
    id: '00000000-0000-4000-8000-000000000091',
    release_id: '10000000-0000-4000-8000-000000000091',
    recorded_at: '2026-11-01T09:00:00Z',
  };
  const target = {
    id: '00000000-0000-4000-8000-000000000092',
    release_id: '10000000-0000-4000-8000-000000000092',
    recorded_at: '2026-12-02T11:00:00Z',
  };
  const rule = '00000000-0000-4000-8000-000000000099';
  const root = '/v1/projects/{slug}/environments/{environment}/release-sets/activations';
  const cursors: Array<string | undefined> = [];
  extraGet[root] = { items: [target, baseline] };
  extraGet[root + '/{activation}'] = (init: unknown) => {
    const { params } = init as {
      params: { query?: { impact_timeline?: boolean; gateway_before?: string } };
    };
    const query = params.query;
    const base = {
      project: 'shop',
      environment: 'production',
      activation: target,
      against_activation: baseline,
      membership: 'complete',
      workloads: [],
    };
    if (!query?.impact_timeline) return base;
    cursors.push(query.gateway_before);
    const older = query.gateway_before === 'older-gateway';
    const edit = (id: string, recorded_at: string, operation = 'updated') => ({
      id,
      app_id: 'payments-id',
      app_slug: 'payments',
      rule_id: rule,
      operation,
      recorded_at,
      rollout: older
        ? { status: 'unavailable', serving: 0, caught_up: 0, behind: 0, unknown: 0 }
        : {
            status: 'observed',
            serving: 3,
            caught_up: 2,
            behind: 0,
            unknown: 1,
            observed_at: '2026-12-02T11:30:00Z',
          },
    });
    const batch = (
      id: string,
      beforeVersion: number,
      afterVersion: number,
      beforeRate: number,
      afterRate: number
    ) => ({
      id,
      app_id: 'payments-id',
      before_version: beforeVersion,
      after_version: afterVersion,
      diff: {
        status: 'complete',
        baseline: {},
        target: {},
        change_count: 1,
        unknown_count: 0,
        changes: [
          {
            rule_id: rule,
            change: 'changed',
            changed_fields: ['action'],
            before: {
              kind: 'throttle',
              match_path: '/payments',
              requests_per_second: beforeRate,
              enabled: true,
              priority: 1,
            },
            after: {
              kind: 'throttle',
              match_path: '/payments',
              requests_per_second: afterRate,
              enabled: true,
              priority: 1,
            },
          },
        ],
      },
    });
    return {
      ...base,
      impact_timeline: {
        baseline_membership: 'complete',
        items: older
          ? []
          : [
              {
                activation: target,
                membership: 'complete',
                workloads: [],
                impact: { coverage: 'complete', finding_count: 0, workloads: [] },
              },
            ],
        gateway_edits: {
          coverage: 'partial',
          retention_cutoff: '2026-11-02T12:00:00Z',
          next_before: older ? undefined : 'older-gateway',
          policy_batches: older
            ? []
            : [batch('9007199254740993', 2, 3, 20, 100), batch('9007199254740992', 1, 2, 100, 20)],
          items: older
            ? [edit('17', '2026-11-02T12:00:00Z', 'created')]
            : [
                {
                  ...edit('9007199254740994', '2026-12-02T10:30:00Z', 'deleted'),
                  rule_id: 'sibling-rule',
                  policy_batch_id: '9007199254740993',
                },
                {
                  ...edit('9007199254740993', '2026-12-02T10:30:00Z'),
                  policy_batch_id: '9007199254740993',
                },
                {
                  ...edit('9007199254740992', '2026-12-02T09:30:00Z'),
                  policy_batch_id: '9007199254740992',
                },
              ],
        },
      },
    };
  };
  await mount(
    `/dashboard/projects/shop?projectActivation=${target.id}&projectAgainstActivation=${baseline.id}`
  );
  expect(await screen.findByText('No verified net workload changes.')).toBeVisible();
  expect(cursors).toEqual([]);
  await user.click(screen.getByRole('button', { name: 'Review intervening changes' }));
  const gateway = within(await screen.findByRole('region', { name: 'Gateway policy edits' }));
  expect(gateway.getByText('Gateway edit history is partial.')).toBeVisible();
  expect(gateway.getByText(/may have been pruned/)).toBeVisible();
  expect(gateway.getAllByText(rule)).toHaveLength(2);
  expect(gateway.getAllByText(/Rule updated/)).toHaveLength(2);
  const matchingCommit = gateway
    .getByRole('heading', { name: 'Policy version 2 → 3' })
    .closest('li')!;
  expect(within(matchingCommit).getByText(/Rule deleted/)).toBeVisible();
  expect(within(matchingCommit).getByText(/Rule updated/)).toBeVisible();
  expect(within(matchingCommit).getByText('Rate limit 20 → 100 requests/sec')).toBeVisible();
  expect(within(matchingCommit).getAllByText(/2 caught up · 0 behind · 1 unknown/)).toHaveLength(2);
  expect(gateway.getByText('Rate limit 100 → 20 requests/sec')).toBeVisible();
  await user.click(gateway.getByRole('button', { name: 'Older gateway edits' }));
  expect(await gateway.findByText(/Rule created/)).toBeVisible();
  expect(gateway.getByText('Policy details unavailable.')).toBeVisible();
  expect(gateway.getByText('Gateway rollout evidence is unavailable.')).toBeVisible();
  expect(screen.getByRole('heading', { name: /Activation .*No findings/ })).toBeVisible();
  expect(cursors).toEqual([undefined, 'older-gateway']);
  await user.click(gateway.getByRole('button', { name: 'Newer gateway edits' }));
  expect(gateway.getAllByText(/Rule updated/)).toHaveLength(2);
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
