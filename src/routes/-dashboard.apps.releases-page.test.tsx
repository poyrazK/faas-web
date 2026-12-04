import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route as ReleasePageRoute } from './dashboard.apps.$appSlug_.releases.$deploymentId';
import { spyApi } from '@/test/api';
import type { ReleaseDiff } from '@/lib/api/deployment-detail';
import type { components } from '@/lib/api/schema';
import { validateDebugSearch } from '@/components/dashboard/debug-search';

const fixtures = vi.hoisted(() => ({
  hiddenCapabilities: [] as string[],
  buildRead: 'ready' as 'ready' | 'pending' | 'error',
  summary: undefined as Record<string, unknown> | undefined,
  app: { id: 'app-1', slug: 'alpha' } as { id: string; slug: string; project_id?: string },
  deployment: {} as Record<string, unknown>,
  build: {
    id: 'build-1',
    deployment_id: 'dep-1',
    kind: 'github',
    source_bytes: 2048,
    status: 'succeeded',
    duration_seconds: 42,
    enqueued_at: '2026-11-21T10:00:00Z',
  } as Record<string, unknown>,
}));

vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => ({ project: null, label: '', appSlugs: null, settled: true, choices: [] }),
}));
vi.mock('@/lib/api/capabilities', async (original) => ({
  ...(await original<typeof import('@/lib/api/capabilities')>()),
  useCapabilityRegistry: () => ({ query: { data: undefined }, phase: 'loading' }),
  useCapabilityAccess: (capability: string) => ({
    access: fixtures.hiddenCapabilities.includes(capability) ? 'hidden' : 'on',
    refresh: () => {},
  }),
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ account: { plan: 'pro' }, loading: false }) }));
vi.mock('@/lib/api/queries', async (original) => {
  const actual = await original<object>();
  const ok = (data: unknown) => ({ data, isPending: false, error: null, refetch: vi.fn() });
  return {
    ...actual,
    useApp: () => ok(fixtures.app),
    useApps: () => ok([fixtures.app]),
    useBuild: (id: string) =>
      !id || fixtures.buildRead === 'ready'
        ? ok(id ? fixtures.build : undefined)
        : {
            data: undefined,
            isPending: fixtures.buildRead === 'pending',
            error: fixtures.buildRead === 'error' ? new Error('Build read failed') : null,
            refetch: vi.fn(),
          },
    useDeploymentSummary: () => ok(fixtures.summary),
    useDeploymentPreviewUrl: () => ok({ url: '' }),
  };
});

function deployment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'dep-1',
    app_id: 'app-1',
    revision: 14,
    kind: 'github',
    status: 'active',
    traffic_percent: 100,
    build_id: 'build-1',
    image_digest: 'sha256:aaaa',
    created_at: '2026-11-21T10:00:00Z',
    min_instances: 0,
    ...overrides,
  };
}

async function mount(entry = '/dashboard/apps/alpha/releases/dep-1') {
  const root = createRootRoute({ component: Outlet });
  const dashboard = createRoute({
    getParentRoute: () => root,
    path: 'dashboard',
    component: Outlet,
  });
  const page = createRoute({
    getParentRoute: () => dashboard,
    path: 'apps/$appSlug/releases/$deploymentId',
    component: ReleasePageRoute.options.component,
    validateSearch: ReleasePageRoute.options.validateSearch,
  });
  const debuggerPage = createRoute({
    getParentRoute: () => dashboard,
    path: 'apps/$appSlug',
    validateSearch: validateDebugSearch,
  });
  const router = createRouter({
    routeTree: root.addChildren([dashboard.addChildren([page, debuggerPage])]),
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
  return router;
}

beforeEach(() => {
  fixtures.app = { id: 'app-1', slug: 'alpha' };
  fixtures.deployment = deployment();
  fixtures.summary = undefined;
  fixtures.buildRead = 'ready';
  fixtures.hiddenCapabilities = [];
  vi.stubGlobal(
    'EventSource',
    class {
      addEventListener() {}
      close() {}
    }
  );
  routes.clear();
  spyApi('GET').mockImplementation(async (path) => {
    if (path === '/v1/deployments/{id}')
      return { data: fixtures.deployment, response: new Response() } as never;
    if (routes.has(path)) return { data: routes.get(path), response: new Response() } as never;
    return {
      error: { code: 'not_found', status: 404, title: 'Not found' },
      response: new Response(null, { status: 404 }),
    } as never;
  });
});

/** Answers for the reads behind the tiles; anything unlisted is a 404. */
const routes = new Map<string, unknown>();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Release page', () => {
  it('pages through activations and preserves a selected receipt with a pruned baseline', async () => {
    const target = '00000000-0000-4000-8000-000000000039';
    const first = '00000000-0000-4000-8000-000000000081';
    const later = '00000000-0000-4000-8000-000000000082';
    const old = '00000000-0000-4000-8000-000000000038';
    const pruned = '00000000-0000-4000-8000-000000000042';
    const activation = (id: string) => ({
      id,
      release_id: id,
      environment: 'production',
      previous_deployment_id: id === later ? pruned : old,
    });
    fixtures.app.project_id = 'project-1';
    fixtures.deployment = deployment({ id: target, revision: 39 });
    const get = spyApi('GET');
    const fallback = get.getMockImplementation()!;
    get.mockImplementation(async (path, init) => {
      const query = (init as { params?: { query?: { after?: string; activation?: string } } })
        ?.params?.query;
      if (path === '/v1/deployments/{id}/diff/activations') {
        const older = query?.after === 'older-page';
        const page: components['schemas']['ReleaseDiffActivationPage'] = {
          target: { deployment_id: target, revision: 39 },
          next_after: older ? undefined : 'older-page',
          items: [
            {
              activation: activation(older ? first : later),
              recorded_at: older ? '2026-11-21T10:00:00Z' : '2026-11-22T10:00:00Z',
              baseline: { deployment_id: older ? old : pruned, revision: older ? 38 : 42 },
              baseline_status: older ? 'available' : 'unavailable',
              reactivation: !older,
            },
          ],
        };
        return { data: page, response: new Response() } as never;
      }
      if (path === '/v1/deployments/{id}/diff') {
        const missing = query?.activation === later;
        const diff: ReleaseDiff = {
          app: 'alpha',
          baseline: {
            source: 'recorded_at_project_activation',
            project_activation: activation(missing ? later : first),
          },
          from: missing
            ? undefined
            : { deployment_id: old, revision: 38, created_at: '2026-11-20T10:00:00Z' },
          to: { deployment_id: target, revision: 39, created_at: '2026-11-21T10:00:00Z' },
          summary: missing
            ? 'the recorded baseline release is no longer available'
            : 'no changes found',
          code: { changed: false, image_changed: false },
          config: { known: true, variables: [], secrets: [] },
          dependencies: { known: true, added: [], removed: [], changed: [] },
          runtime: [],
          database: { changed: false },
        };
        return { data: diff, response: new Response() } as never;
      }
      return fallback(path, init);
    });
    const user = userEvent.setup();
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
    const path = `/dashboard/apps/alpha/releases/${target}`;
    const router = await mount(`${path}?panel=changes`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    expect(get.mock.calls.some(([url]) => url === '/v1/deployments/{id}/diff/activations')).toBe(
      false
    );
    await user.click(dialog.getByRole('button', { name: 'Choose activation' }));
    const history = within(await dialog.findByRole('list', { name: 'Project activation history' }));
    expect(
      history.getByRole('button', { name: /v42 → v39.*Reactivation.*Baseline unavailable/ })
    ).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Load older activations' }));
    expect(await history.findByRole('button', { name: /v38 → v39/ })).toBeVisible();
    await user.click(history.getByRole('button', { name: /v42 → v39/ }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ activation: later }));
    expect(
      await dialog.findByText(/the recorded baseline release is no longer available/)
    ).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Copy comparison link' }));
    const share = new URL(clipboard.mock.calls[0][0]);
    expect(share.searchParams.get('activation')).toBe(later);
    expect(share.searchParams.get('against')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Choose activation' }));
    await user.click(dialog.getByRole('button', { name: 'Use default comparison' }));
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('activation'));
  });

  it('shows 100% promotions in rollout history and opens the verified traffic windows', async () => {
    const target = 'd2000000-0000-0000-0000-000000000002';
    const baseline = 'd2000000-0000-0000-0000-000000000001';
    const snapshotId = 'd3000000-0000-0000-0000-000000000001';
    const promotionId = 'd5000000-0000-0000-0000-000000000001';
    const stage = {
      id: 'd4000000-0000-0000-0000-000000000001',
      step: 2,
      target_traffic_percent: 50,
      started_at: '2026-11-21T10:15:00Z',
      ended_at: '2026-11-21T11:00:18Z',
    };
    const promotion = {
      id: promotionId,
      scope: 'production',
      last_stage_id: stage.id,
      promoted_at: stage.ended_at,
      baseline_deployment_id: baseline,
      target_deployment_id: target,
    };
    const nextPromotion = (id: string, time: string) => ({ ...promotion, id, promoted_at: time });
    const collection = '/v1/apps/{slug}/release-performance-snapshots';
    fixtures.deployment = deployment({ id: target });
    routes.set(collection, {
      snapshots: [],
      rollout_stages: [{ stage, status: 'captured' }],
      promotions: [
        { promotion, status: 'captured', snapshot_id: snapshotId, evidence_status: 'available' },
        {
          promotion: nextPromotion('d5000000-0000-0000-0000-000000000002', '2026-11-21T13:00:00Z'),
          status: 'promotion_interrupted',
        },
        {
          promotion: nextPromotion('d5000000-0000-0000-0000-000000000003', '2026-11-21T14:00:00Z'),
          status: 'baseline_unavailable',
        },
      ],
    });
    const baselineWindow = {
      start: '2026-11-21T09:30:00Z',
      end: '2026-11-21T10:00:00Z',
      retention_clamped: false,
    };
    const targetWindow = {
      start: '2026-11-21T11:01:00Z',
      end: '2026-11-21T11:31:00Z',
      retention_clamped: false,
    };
    routes.set(`${collection}/{id}`, {
      id: snapshotId,
      baseline_deployment_id: baseline,
      target_deployment_id: target,
      capture_source: 'automatic_promotion',
      promotion_id: promotionId,
      evidence_status: 'available',
      observed_at: targetWindow.end,
      saved_at: targetWindow.end,
      minimum_requests: 100,
      target_evidence_expires_at: '2099-01-01T00:00:00Z',
      trace_breakdowns: [],
      comparison: {
        source: baseline,
        mirror: target,
        server_error_min_requests: 20,
        before_after: {
          source: 'recorded_promotion',
          cutover_at: promotion.promoted_at,
          baseline_window: baselineWindow,
          target_window: targetWindow,
        },
        routes: [
          {
            route: '/checkout',
            source_count: 150,
            mirror_count: 250,
            source_p95_ms: 100,
            mirror_p95_ms: 210,
            source_server_errors: 0,
            mirror_server_errors: 5,
          },
        ],
      },
    });
    await mount(`/dashboard/apps/alpha/releases/${target}?panel=performance-history`);
    const dialog = within(await screen.findByRole('dialog', { name: 'Performance snapshots' }));
    const user = userEvent.setup();
    await user.click(dialog.getByRole('button', { name: 'Canary stages' }));
    const rows = within(
      await dialog.findByRole('list', { name: 'Canary stages in start order' })
    ).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('50% canary');
    expect(rows[1]).toHaveTextContent('100% traffic');
    expect(rows[2]).toHaveTextContent('100% traffic ended before 30 complete minutes');
    expect(rows[3]).toHaveTextContent('30 minutes of verified stable traffic unavailable');
    await user.click(within(rows[1]).getByRole('button', { name: /Open promotion snapshot/ }));
    expect(await dialog.findByRole('heading', { name: '100% promotion snapshot' })).toBeVisible();
    expect(dialog.getByText(baselineWindow.start)).toBeVisible();
    expect(dialog.getByText(targetWindow.start)).toBeVisible();
    expect(dialog.getByText('+110 ms')).toBeVisible();
    const link = dialog.getByRole('link', { name: 'Target 5xx for /checkout' });
    const url = new URL(link.getAttribute('href') ?? '', document.baseURI);
    expect(JSON.parse(url.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
      deploymentId: target,
      route: '/checkout',
      from: targetWindow.start,
      until: targetWindow.end,
      warmOnly: true,
    });
  });

  it('lists repeated canary steps in order and opens short-stage evidence', async () => {
    const target = 'd2000000-0000-0000-0000-000000000002';
    const baseline = 'd2000000-0000-0000-0000-000000000001';
    const id = 'd3000000-0000-0000-0000-000000000001';
    const short = {
      id: 'd4000000-0000-0000-0000-000000000002',
      step: 1,
      target_traffic_percent: 10,
      started_at: '2026-11-21T10:05:00Z',
      ended_at: '2026-11-21T10:05:12Z',
    };
    const collection = '/v1/apps/{slug}/release-performance-snapshots';
    fixtures.deployment = deployment({ id: target });
    routes.set(collection, {
      snapshots: [],
      rollout_stages: [
        {
          stage: {
            ...short,
            id: 'd4000000-0000-0000-0000-000000000001',
            started_at: '2026-11-21T10:00:00Z',
            ended_at: '2026-11-21T10:04:00Z',
          },
          status: 'captured',
          evidence_status: 'insufficient_evidence',
        },
        {
          stage: short,
          status: 'captured',
          evidence_status: 'no_complete_minutes',
          snapshot_id: id,
        },
        {
          stage: {
            id: 'd4000000-0000-0000-0000-000000000003',
            step: 2,
            target_traffic_percent: 50,
            started_at: short.ended_at,
          },
          status: 'in_progress',
        },
      ],
    });
    routes.set(`${collection}/{id}`, {
      id,
      baseline_deployment_id: baseline,
      target_deployment_id: target,
      capture_source: 'automatic_rollout_stage',
      rollout_stage_id: short.id,
      evidence_status: 'no_complete_minutes',
      observed_at: short.ended_at,
      saved_at: short.ended_at,
      comparison: {
        source: baseline,
        mirror: target,
        routes: [],
        rollout_stage: { status: 'no_complete_minutes', stage: short },
      },
      trace_breakdowns: [],
    });
    await mount(`/dashboard/apps/alpha/releases/${target}?panel=performance-history`);
    const dialog = within(await screen.findByRole('dialog', { name: 'Performance snapshots' }));
    const user = userEvent.setup();
    await user.click(dialog.getByRole('button', { name: 'Canary stages' }));
    const history = within(
      await dialog.findByRole('list', { name: 'Canary stages in start order' })
    );
    const [earlier, shorter, current] = history.getAllByRole('listitem');
    expect(earlier).toHaveTextContent(/10% canary.*Insufficient data/);
    expect(shorter).toHaveTextContent(/10% canary.*No complete minute of request data/);
    expect(current).toHaveTextContent(/50% canary.*In progress/);
    expect(spyApi('GET')).toHaveBeenCalledWith(collection, {
      params: { path: { slug: 'alpha' }, query: { deployment_id: target, view: 'rollout_stages' } },
    });
    await user.click(within(shorter).getByRole('button', { name: /Open stage snapshot/ }));
    expect(
      await dialog.findByRole('heading', { name: 'Automatic canary stage snapshot' })
    ).toBeVisible();
    expect(dialog.getByText('No complete minute of request data.')).toBeVisible();
    expect(dialog.queryByRole('table')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Canary stages' }));
    expect(await dialog.findByRole('list', { name: 'Canary stages in start order' })).toBeVisible();
  });

  it('shows the automatic capture wait and opens the saved sparse comparison', async () => {
    const target = 'd2000000-0000-0000-0000-000000000002';
    const baseline = 'd2000000-0000-0000-0000-000000000001';
    const id = 'd3000000-0000-0000-0000-000000000001';
    const handoff_at = '2026-11-21T10:00:12Z';
    const ready_at = '2026-11-21T10:31:30Z';
    const path = `/dashboard/apps/alpha/releases/${target}?panel=performance-history`;
    const collection = '/v1/apps/{slug}/release-performance-snapshots';
    fixtures.deployment = deployment({ id: target });
    routes.set(collection, {
      snapshots: [],
      automatic_capture: { status: 'waiting_for_telemetry', handoff_at, ready_at },
    });
    await mount(path);
    let dialog = within(await screen.findByRole('dialog', { name: 'Performance snapshots' }));
    expect(await dialog.findByText('Waiting for request data')).toBeVisible();
    expect(dialog.getByText(ready_at)).toHaveAttribute('datetime', ready_at);
    expect(dialog.queryByRole('button', { name: 'Open automatic snapshot' })).toBeNull();

    cleanup();
    const summary = {
      id,
      baseline_deployment_id: baseline,
      target_deployment_id: target,
      observed_at: ready_at,
      saved_at: ready_at,
      capture_source: 'automatic_handoff',
      evidence_status: 'insufficient_evidence',
    };
    const window = (start: string, end: string) => ({ start, end, retention_clamped: false });
    const baselineStart = '2026-11-21T09:30:00Z';
    const targetStart = '2026-11-21T10:01:00Z';
    routes.set(collection, {
      snapshots: [summary],
      automatic_capture: {
        status: 'captured',
        snapshot_id: id,
        evidence_status: summary.evidence_status,
      },
    });
    routes.set(`${collection}/{id}`, {
      ...summary,
      minimum_requests: 100,
      trace_breakdowns: [],
      comparison: {
        source: baseline,
        mirror: target,
        before_after: {
          source: 'recorded_handoff',
          cutover_at: handoff_at,
          baseline_window: window(baselineStart, '2026-11-21T10:00:00Z'),
          target_window: window(targetStart, '2026-11-21T10:31:00Z'),
        },
        routes: [
          {
            route: '/checkout',
            source_count: 42,
            mirror_count: 73,
            source_p95_ms: 90,
            mirror_p95_ms: 225,
          },
        ],
      },
    });
    await mount(path);
    dialog = within(await screen.findByRole('dialog', { name: 'Performance snapshots' }));
    await userEvent.click(await dialog.findByRole('button', { name: 'Open automatic snapshot' }));
    expect(
      await dialog.findByRole('heading', { name: 'Automatic performance snapshot' })
    ).toBeVisible();
    expect(dialog.getByText('Insufficient data.')).toBeVisible();
    expect(dialog.getByText(baselineStart)).toBeVisible();
    expect(dialog.getByText(targetStart)).toBeVisible();
    expect(dialog.getByText('Insufficient samples')).toBeVisible();
    expect(dialog.getByText(/42 requests/)).toBeVisible();
    expect(dialog.getByText(/73 requests/)).toBeVisible();
  });

  it('renders the release name, status and traffic', async () => {
    await mount();
    expect(await screen.findByRole('heading', { level: 1, name: 'v14' })).toBeInTheDocument();
    expect(screen.getByText('Live · 100% of traffic')).toBeInTheDocument();
  });

  it('polls while deploying and keeps an open popup open', async () => {
    fixtures.deployment = deployment({ status: 'building', traffic_percent: 0 });
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=details');
    expect(await screen.findByRole('dialog', { name: 'All details' })).toBeInTheDocument();
    expect(screen.getByText('Updating')).toBeInTheDocument();
    fixtures.deployment = deployment();
    await waitFor(() => expect(screen.getByText('Live · 100% of traffic')).toBeInTheDocument(), {
      timeout: 4_000,
    });
    expect(screen.getByRole('dialog', { name: 'All details' })).toBeInTheDocument();
    expect(screen.queryByText('Updating')).not.toBeInTheDocument();
  });

  it('keeps the page and an open popup when one refresh fails', async () => {
    fixtures.deployment = deployment({ status: 'building', traffic_percent: 0 });
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=details');
    expect(await screen.findByRole('dialog', { name: 'All details' })).toBeInTheDocument();
    const get = spyApi('GET');
    const answer = get.getMockImplementation()!;
    let failed = 0;
    get.mockImplementation(async (path, init) => {
      if (path !== '/v1/deployments/{id}') return answer(path, init);
      failed += 1;
      return {
        error: { code: 'internal', status: 500, title: 'Refresh failed' },
        response: new Response(null, { status: 500 }),
      } as never;
    });
    await waitFor(() => expect(failed).toBeGreaterThan(0), { timeout: 4_000 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog', { name: 'All details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'v14' })).toBeInTheDocument();
  });

  it('refuses a release from another app', async () => {
    fixtures.deployment = deployment({ app_id: 'other-app' });
    const streams = vi.fn();
    vi.stubGlobal(
      'EventSource',
      class {
        constructor() {
          streams();
        }
        addEventListener() {}
        close() {}
      }
    );
    await mount();
    expect(await screen.findByText('This release is not part of this app.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Release tiles' })).not.toBeInTheDocument();
    expect(screen.queryByText('Live · 100% of traffic')).not.toBeInTheDocument();
    // Another app's build log is never opened.
    expect(streams).not.toHaveBeenCalled();
  });

  it('shows the failure card first', async () => {
    fixtures.deployment = deployment({
      status: 'failed',
      traffic_percent: 0,
      error_why: 'Port 8080 never opened.',
    });
    await mount();
    const failure = await screen.findByRole('region', { name: 'Failure explanation' });
    const process = screen.getByRole('region', { name: 'Process' });
    expect(within(failure).getByText('Port 8080 never opened.')).toBeInTheDocument();
    expect(
      failure.compareDocumentPosition(process) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('reopens the exact failed-release comparison after another release starts serving', async () => {
    const target = '00000000-0000-0000-0000-000000000014';
    const baseline = '00000000-0000-0000-0000-000000000008';
    let current = '00000000-0000-0000-0000-000000000013';
    fixtures.deployment = deployment({ id: target, status: 'failed', traffic_percent: 0 });
    const get = spyApi('GET');
    const answer = get.getMockImplementation()!;
    get.mockImplementation(async (path, init) => {
      const query = (init as { params?: { query?: { before?: string; against?: string } } })?.params
        ?.query;
      if (path === '/v1/apps/{slug}/deployments') {
        const page = query?.before
          ? { items: [deployment({ id: baseline, revision: 8, status: 'superseded' })] }
          : {
              items: [
                fixtures.deployment,
                deployment({ id: current, revision: 13, status: 'live' }),
              ],
              next_before: 'next-page',
            };
        return { data: page, response: new Response() } as never;
      }
      if (path === '/v1/deployments/{id}/diff') {
        const from = query?.against ?? current;
        const diff: ReleaseDiff = {
          app: 'alpha',
          baseline: { source: query?.against ? 'explicit_pair' : 'inferred_from_history' },
          from: {
            deployment_id: from,
            revision: from === baseline ? 8 : 13,
            created_at: '2026-11-20T10:00:00Z',
          },
          to: { deployment_id: target, revision: 14, created_at: '2026-11-21T10:00:00Z' },
          summary: 'new code (configuration unknown)',
          code: { changed: true, image_changed: false },
          config: {
            known: false,
            note: 'config history does not reach the baseline release',
            variables: [],
            secrets: [],
          },
          dependencies: { known: true, added: [], removed: [], changed: [] },
          runtime: [],
          database: { changed: false },
        };
        return { data: diff, response: new Response() } as never;
      }
      return answer(path, init);
    });

    const user = userEvent.setup();
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
    const route = `/dashboard/apps/alpha/releases/${target}`;
    const router = await mount(`${route}?panel=changes`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    await user.click(dialog.getByRole('button', { name: 'Choose a release' }));
    await user.type(dialog.getByRole('searchbox', { name: 'Find a release' }), 'v8');
    await user.click(await dialog.findByRole('button', { name: 'Load older releases' }));
    await user.click(await dialog.findByRole('button', { name: /v8.*replaced/i }));
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ panel: 'changes', against: baseline })
    );
    const command = `gregale release diff ${target} --against ${baseline} --app alpha`;
    expect(await dialog.findByText(command, { exact: true })).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Copy comparison link' }));
    const saved = new URL(clipboard.mock.calls[0][0]);
    expect(saved.pathname).toBe(route);
    expect(saved.searchParams.get('against')).toBe(baseline);
    expect(saved.searchParams.get('panel')).toBe('changes');

    cleanup();
    get.mockClear();
    current = '00000000-0000-0000-0000-000000000015';
    await mount(`${saved.pathname}${saved.search}`);
    const reopened = within(await screen.findByRole('dialog', { name: 'What changed' }));
    expect(await reopened.findByText(command, { exact: true })).toBeInTheDocument();
    expect(reopened.getByText('Selected by you')).toBeInTheDocument();
    expect(
      reopened.getByText(/config history does not reach the baseline release/)
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      '/v1/deployments/{id}/diff',
      expect.objectContaining({
        params: { path: { id: target }, query: { against: baseline } },
      })
    );
  });

  it('shares a sorted route comparison and reopens its original stage after traffic advances', async () => {
    const target = '00000000-0000-0000-0000-000000000042';
    const baseline = '00000000-0000-0000-0000-000000000041';
    const stage = {
      id: '00000000-0000-0000-0000-000000000010',
      step: 2,
      target_traffic_percent: 10,
      started_at: '2026-11-21T10:00:15Z',
    };
    const window = { start: '2026-11-21T10:01:00Z', end: '2026-11-21T10:20:00Z' };
    const later = {
      ...stage,
      id: '00000000-0000-0000-0000-000000000050',
      step: 3,
      target_traffic_percent: 50,
      started_at: '2026-11-21T10:30:00Z',
    };
    fixtures.deployment = deployment({ id: target, revision: 42, traffic_percent: 10 });
    routes.set('/v1/deployments/{id}/diff', {
      app: 'alpha',
      from: { deployment_id: baseline, revision: 41, created_at: '2026-11-20T10:00:00Z' },
      to: { deployment_id: target, revision: 42, created_at: '2026-11-21T09:00:00Z' },
      summary: 'new code',
      code: { changed: true, image_changed: false },
      config: { known: true, variables: [], secrets: [] },
      dependencies: { known: true, added: [], removed: [], changed: [] },
      runtime: [],
      database: { changed: false },
    } satisfies ReleaseDiff);
    const stats = [
      {
        route: '/api',
        source_count: 200,
        source_p95_ms: 100,
        source_server_errors: 1,
        mirror_count: 200,
        mirror_p95_ms: 400,
        mirror_server_errors: 2,
      },
      {
        route: '/checkout',
        source_count: 2000,
        source_p95_ms: 330,
        source_server_errors: 2,
        source_slow_requests: 0,
        mirror_count: 1200,
        mirror_p95_ms: 180,
        mirror_server_errors: 24,
        mirror_slow_requests: 48,
      },
      {
        route: '/thin',
        source_count: 10,
        source_p95_ms: 1,
        source_server_errors: 0,
        mirror_count: 10,
        mirror_p95_ms: 999,
        mirror_server_errors: 9,
      },
    ];
    let advanced = false;
    let expired = false;
    const requestId = '00000000-0000-0000-0000-000000000099';
    const snapshotId = '00000000-0000-0000-0000-000000000098';
    const pair = { source: baseline, mirror: target };
    const post = spyApi('POST').mockImplementation(async (requestPath, init) => {
      if (requestPath === '/v1/apps/{slug}/release-performance-snapshots') {
        const { comparison, trace_comparisons } = (
          init as {
            body: {
              comparison: Record<string, unknown>;
              trace_comparisons: { trace_breakdown: unknown }[];
            };
          }
        ).body;
        const { snapshot_proof: _proof, ...recorded } = comparison;
        const summary = {
          id: snapshotId,
          baseline_deployment_id: baseline,
          target_deployment_id: target,
          observed_at: window.end,
          saved_at: window.end,
        };
        const item = {
          ...summary,
          comparison: recorded,
          trace_breakdowns: trace_comparisons.map((trace) => trace.trace_breakdown),
          baseline_evidence_expires_at: window.end,
          target_evidence_expires_at: window.end,
        };
        routes.set('/v1/apps/{slug}/release-performance-snapshots/{id}', item);
        routes.set('/v1/apps/{slug}/release-performance-snapshots', { snapshots: [summary] });
        return { data: item, response: new Response(null, { status: 201 }) } as never;
      }
      const body = (
        init as {
          body: {
            windows?: { baseline: typeof window };
            rollout_stage: { id?: string; list?: boolean };
            route?: string;
            trace_breakdown?: boolean;
          };
        }
      ).body;
      if (expired) {
        return {
          error: {
            code: 'release_comparison_window_expired',
            status: 409,
            title: 'Saved telemetry has expired',
          },
          response: new Response(null, { status: 409 }),
        } as never;
      }
      if (body.rollout_stage.list) {
        return {
          data: {
            ...pair,
            routes: [],
            rollout_stage: { status: 'available', stages: advanced ? [later, stage] : [stage] },
          },
          response: new Response(),
        } as never;
      }
      const selected =
        body.rollout_stage.id === stage.id
          ? advanced
            ? { ...stage, ended_at: later.started_at }
            : stage
          : later;
      const effectiveWindow =
        body.windows?.baseline ??
        (advanced ? { start: window.start, end: later.started_at } : window);
      return {
        data: {
          ...pair,
          snapshot_proof: body.trace_breakdown ? 'trace-observed' : 'comparison-observed',
          routes: body.trace_breakdown ? stats.filter((row) => row.route === body.route) : stats,
          ...(body.trace_breakdown && {
            route_filter: body.route,
            trace_breakdown: {
              route: body.route,
              slow_request_threshold_ms: 1000,
              sample_limit: 20,
              baseline: {
                retained_slow_requests: 0,
                inspected_requests: 0,
                usable_traces: 0,
                sample_truncated: false,
              },
              target: {
                retained_slow_requests: 48,
                inspected_requests: 20,
                usable_traces: 15,
                sample_truncated: true,
              },
              patterns: [
                {
                  kind: 'postgresql',
                  baseline: { traces: 0 },
                  target: { traces: 12, example_request_id: requestId },
                },
              ],
            },
          }),
          server_error_min_requests: 20,
          slow_request_threshold_ms: 1000,
          rollout_stage: {
            status: 'available',
            stage: selected,
            minimum_requests: 100,
            window: { ...effectiveWindow, retention_clamped: false },
          },
        },
        response: new Response(),
      } as never;
    });
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
    const user = userEvent.setup();
    const path = `/dashboard/apps/alpha/releases/${target}`;
    await mount(`${path}?panel=changes`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    await user.selectOptions(
      await dialog.findByRole('combobox', { name: 'Comparison mode' }),
      'rollout'
    );
    await dialog.findByRole('option', { name: /10% canary/ });
    await user.click(dialog.getByRole('button', { name: 'Compare performance' }));
    const table = within(await dialog.findByRole('table', { name: 'Route performance' }));
    const sort = dialog.getByRole('combobox', { name: 'Sort routes' });
    await user.selectOptions(sort, 'latency');
    expect(table.getAllByRole('rowheader').map((row) => row.textContent)).toEqual([
      '/api',
      '/checkout',
      '/thin',
    ]);
    await user.selectOptions(sort, 'errors');
    expect(table.getAllByRole('rowheader').map((row) => row.textContent)).toEqual([
      '/checkout',
      '/api',
      '/thin',
    ]);
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Route' }), '/checkout');
    expect(table.getAllByRole('rowheader')).toHaveLength(1);
    await user.click(dialog.getByRole('button', { name: 'Copy performance link' }));
    await waitFor(() => expect(clipboard).toHaveBeenCalledOnce());
    const copied = new URL(clipboard.mock.calls[0][0]);
    expect(copied.searchParams.get('against')).toBe(baseline);
    expect(copied.hash).toBe('#release-performance');
    expect(JSON.parse(copied.searchParams.get('performance') ?? '{}')).toEqual({
      mode: 'rollout',
      route: '/checkout',
      stageId: stage.id,
      sort: 'errors',
      windows: { baseline: window },
    });

    cleanup();
    post.mockClear();
    advanced = true;
    fixtures.deployment = deployment({ id: target, revision: 42, traffic_percent: 50 });
    const entry = `${copied.pathname}${copied.search}${copied.hash}`;
    await mount(entry);
    const reopened = within(await screen.findByRole('dialog', { name: 'What changed' }));
    expect(await reopened.findByRole('rowheader', { name: '/checkout' })).toBeVisible();
    await waitFor(() => expect(document.getElementById('release-performance')).toHaveFocus());
    expect(reopened.queryByRole('rowheader', { name: '/api' })).not.toBeInTheDocument();
    expect(reopened.getByText('Stage 2 · 10% canary')).toBeVisible();
    expect(reopened.getByText(window.end)).toBeVisible();
    expect(reopened.getByRole('combobox', { name: 'Sort routes' })).toHaveValue('errors');
    expect(
      reopened.getByRole('columnheader', { name: 'Slow requests (≥ 1,000 ms)' })
    ).toBeVisible();
    expect(reopened.getByText('0/2,000 (0%)')).toBeVisible();
    expect(reopened.getByText('48/1,200 (4%)')).toBeVisible();
    for (const [side, deploymentId] of [
      ['Baseline', baseline],
      ['Target', target],
    ]) {
      const link = reopened.getByRole('link', { name: `${side} 5xx for /checkout` });
      const destination = new URL(link.getAttribute('href') ?? '', document.baseURI);
      expect(destination.pathname).toBe('/dashboard/apps/alpha');
      expect(destination.searchParams.get('tab')).toBe('Debugger');
      expect(destination.searchParams.get('debugView')).toBe('requests');
      expect(JSON.parse(destination.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
        deploymentId,
        route: '/checkout',
        from: window.start,
        until: window.end,
        warmOnly: true,
      });
      const slow = reopened.getByRole('link', { name: `${side} slow requests for /checkout` });
      const slowDestination = new URL(slow.getAttribute('href') ?? '', document.baseURI);
      expect(slowDestination.pathname).toBe('/dashboard/apps/alpha');
      expect(JSON.parse(slowDestination.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
        deploymentId,
        route: '/checkout',
        from: window.start,
        until: window.end,
        warmOnly: true,
        minLatencyMs: 1000,
      });
    }
    expect(post).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { ...pair, rollout_stage: { id: stage.id }, windows: { baseline: window } },
    });
    const traceButton = reopened.getByRole('button', { name: 'Trace breakdown for /checkout' });
    expect(
      reopened.queryByRole('region', { name: 'Trace breakdown · /checkout' })
    ).not.toBeInTheDocument();
    await user.click(traceButton);
    const trace = within(
      await reopened.findByRole('region', { name: 'Trace breakdown · /checkout' })
    );
    expect(await trace.findByText('12/15 traces')).toBeVisible();
    expect(trace.getByText('48 retained slow requests · Sample capped')).toBeVisible();
    expect(trace.queryByRole('link', { name: /baseline/i })).not.toBeInTheDocument();
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: {
        ...pair,
        rollout_stage: { id: stage.id },
        windows: { baseline: window },
        route: '/checkout',
        trace_breakdown: true,
      },
    });
    const example = new URL(
      trace.getByRole('link', { name: 'View target Postgres example' }).getAttribute('href') ?? '',
      document.baseURI
    );
    expect(example.pathname).toBe('/dashboard/apps/alpha');
    expect(example.searchParams.get('request')).toBe(requestId);
    expect(JSON.parse(example.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
      deploymentId: target,
      route: '/checkout',
      from: window.start,
      until: window.end,
      warmOnly: true,
      minLatencyMs: 1000,
    });
    await user.click(trace.getByRole('button', { name: 'Close breakdown' }));
    expect(traceButton).toHaveFocus();

    await user.click(reopened.getByRole('button', { name: 'Save to release history' }));
    const snapshotLink = await reopened.findByRole('link', { name: 'Open saved snapshot' });
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/release-performance-snapshots', {
      params: { path: { slug: 'alpha' } },
      body: {
        comparison: expect.objectContaining({
          snapshot_proof: 'comparison-observed',
          rollout_stage: expect.objectContaining({
            window: { ...window, retention_clamped: false },
          }),
        }),
        trace_comparisons: [expect.objectContaining({ snapshot_proof: 'trace-observed' })],
      },
    });
    post.mockClear();
    await user.click(snapshotLink);
    const saved = within(await screen.findByRole('dialog', { name: 'Performance snapshots' }));
    expect(
      await saved.findByRole('heading', { name: 'Recorded performance snapshot' })
    ).toBeVisible();
    expect(saved.getAllByText('Request data expired.')).toHaveLength(2);
    expect(saved.getByText('48/1,200 (4%)')).toBeVisible();
    expect(
      saved.queryByRole('link', { name: 'Target slow requests for /checkout' })
    ).not.toBeInTheDocument();
    await user.click(saved.getByText('Recorded trace breakdown · /checkout'));
    expect(saved.getByText('12/15 traces')).toBeVisible();
    expect(
      saved.queryByRole('link', { name: 'View target Postgres example' })
    ).not.toBeInTheDocument();
    await user.click(saved.getByRole('button', { name: 'All snapshots' }));
    expect(await saved.findByRole('button', { name: /Compared with/ })).toBeVisible();
    expect(post).not.toHaveBeenCalled();

    cleanup();
    expired = true;
    await mount(entry);
    const message = await screen.findByText(
      /saved comparison window is older than the available request history/
    );
    await waitFor(() => expect(message).toBeVisible(), { timeout: 3_000 });
    expect(screen.queryByRole('table', { name: 'Route performance' })).not.toBeInTheDocument();
  });

  it('links each side of a paired performance comparison to its own UTC window', async () => {
    const target = '00000000-0000-0000-0000-000000000042';
    const baseline = '00000000-0000-0000-0000-000000000041';
    const windows = {
      baseline: { start: '2026-11-21T08:30:00Z', end: '2026-11-21T09:00:00Z' },
      target: { start: '2026-11-21T10:00:00Z', end: '2026-11-21T10:30:00Z' },
    };
    fixtures.deployment = deployment({ id: target, revision: 42 });
    routes.set('/v1/deployments/{id}/diff', {
      app: 'alpha',
      from: { deployment_id: baseline, revision: 41, created_at: windows.baseline.start },
      to: { deployment_id: target, revision: 42, created_at: windows.target.start },
      summary: 'new code',
      code: { changed: true, image_changed: false },
      config: { known: true, variables: [], secrets: [] },
      dependencies: { known: true, added: [], removed: [], changed: [] },
      runtime: [],
      database: { changed: false },
    } satisfies ReleaseDiff);
    spyApi('POST').mockResolvedValue({
      data: {
        source: baseline,
        mirror: target,
        server_error_min_requests: 20,
        slow_request_threshold_ms: 1000,
        before_after: {
          source: 'manual',
          baseline_window: { ...windows.baseline, retention_clamped: false },
          target_window: { ...windows.target, retention_clamped: false },
        },
        routes: [
          {
            route: 'GET /checkout',
            source_count: 200,
            source_server_errors: 0,
            source_slow_requests: 0,
            mirror_count: 300,
            mirror_server_errors: 12,
            mirror_slow_requests: 48,
          },
        ],
      },
      response: new Response(),
    });
    const performance = encodeURIComponent(JSON.stringify({ mode: 'manual', windows }));
    await mount(
      `/dashboard/apps/alpha/releases/${target}?panel=changes&against=${baseline}&performance=${performance}`
    );
    for (const [side, deploymentId] of [
      ['baseline', baseline],
      ['target', target],
    ] as const) {
      const link = await screen.findByRole('link', {
        name: new RegExp(`${side} 5xx for GET /checkout`, 'i'),
      });
      const destination = new URL(link.getAttribute('href') ?? '', document.baseURI);
      expect(JSON.parse(destination.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
        deploymentId,
        route: 'GET /checkout',
        from: windows[side].start,
        until: windows[side].end,
      });
      const slow = screen.getByRole('link', {
        name: new RegExp(`${side} slow requests for GET /checkout`, 'i'),
      });
      const slowDestination = new URL(slow.getAttribute('href') ?? '', document.baseURI);
      expect(JSON.parse(slowDestination.searchParams.get('debugRequestScope') ?? '{}')).toEqual({
        deploymentId,
        route: 'GET /checkout',
        from: windows[side].start,
        until: windows[side].end,
        minLatencyMs: 1000,
      });
    }
  });

  it('shows both run outcomes and opens run details when the migration command is unchanged', async () => {
    const target = '00000000-0000-0000-0000-000000000042';
    const baseline = '00000000-0000-0000-0000-000000000041';
    const taskId = '00000000-0000-0000-0001-000000000042';
    const started = '2026-11-21T10:00:00Z';
    const finished = '2026-11-21T10:00:09Z';
    fixtures.deployment = deployment({
      id: target,
      revision: 42,
      status: 'failed',
      traffic_percent: 0,
      release: { status: 'failed', started_at: started, finished_at: finished },
    });
    routes.set('/v1/deployments/{id}/diff', {
      app: 'alpha',
      from: { deployment_id: baseline, revision: 41, created_at: started },
      to: { deployment_id: target, revision: 42, created_at: started },
      summary: 'release task failed',
      code: { changed: false, image_changed: false },
      config: { known: true, variables: [], secrets: [] },
      dependencies: { known: true, added: [], removed: [], changed: [] },
      runtime: [],
      database: {
        changed: false,
        from_release_command: 'npm run migrate',
        to_release_command: 'npm run migrate',
        from_run: { status: 'succeeded', task_id: 'task-41' },
        to_run: {
          status: 'failed',
          task_id: taskId,
          started_at: started,
          finished_at: finished,
        },
      },
    } satisfies ReleaseDiff);
    routes.set('/v1/apps/{slug}/tasks/{id}', {
      id: taskId,
      kind: 'release',
      deployment_id: target,
      status: 'failed',
      command: ['npm', 'run', 'migrate'],
      stderr_tail: 'migration stopped at a missing column',
    });
    const page = `/dashboard/apps/alpha/releases/${target}`;
    await mount(`${page}?panel=changes`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    await waitFor(() =>
      expect(dialog.getByText('Command unchanged · v42 release task failed')).toBeVisible()
    );
    expect(dialog.getByText('Succeeded', { exact: true })).toBeVisible();
    expect(dialog.getByText('Failed', { exact: true })).toBeVisible();
    expect(dialog.getByText('Started').querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-11-21T10:00:00.000Z'
    );
    expect(dialog.getByRole('link', { name: 'View v41 release task details' })).toHaveAttribute(
      'href',
      `/dashboard/apps/alpha/releases/${baseline}?panel=release-command`
    );
    const link = dialog.getByRole('link', { name: 'View v42 release task details' });
    expect(link).toHaveAttribute('href', `${page}?panel=release-command`);
    await userEvent.click(link);
    const details = within(await screen.findByRole('dialog', { name: 'Release command' }));
    expect(await details.findByText('migration stopped at a missing column')).toBeVisible();
    expect(spyApi('GET')).toHaveBeenCalledWith(
      '/v1/apps/{slug}/tasks/{id}',
      expect.objectContaining({ params: { path: { slug: 'alpha', id: taskId } } })
    );
  });

  it('reads the exact rollback pair and replaces crossed tasks when the serving release changes', async () => {
    const current = '00000000-0000-0000-0000-000000000042';
    const target = '00000000-0000-0000-0000-000000000039';
    const succeeded = '00000000-0000-0000-0000-000000000040';
    const failed = '00000000-0000-0000-0000-000000000041';
    const started = '2026-11-21T10:00:00Z';
    fixtures.deployment = deployment({ id: current, revision: 42, status: 'live' });
    routes.set('/v1/deployments/{id}/diff', {
      app: 'alpha',
      from: { deployment_id: target, revision: 39, created_at: started },
      to: { deployment_id: current, revision: 42, created_at: started },
      summary: 'new code',
      code: { changed: true, image_changed: true },
      config: { known: true, variables: [], secrets: [] },
      dependencies: { known: true, added: [], removed: [], changed: [] },
      runtime: [],
      database: { changed: false },
    } satisfies ReleaseDiff);
    const get = spyApi('GET');
    const answer = get.getMockImplementation()!;
    let changed = false;
    get.mockImplementation(async (path, init) => {
      if (path !== '/v1/apps/{slug}/rollbacks/preflight') return answer(path, init);
      return {
        response: new Response(null, { status: 409 }),
        error: changed
          ? {
              status: 409,
              code: 'rollback_deployment_changed',
              title: 'Rollback selection changed',
            }
          : {
              status: 409,
              code: 'rollback_crosses_release',
              title: 'Rollback crosses release commands',
              crossed_releases: [
                {
                  deployment_id: succeeded,
                  revision: 40,
                  status: 'succeeded',
                  started_at: started,
                },
                { deployment_id: failed, revision: 41, status: 'failed', started_at: started },
              ],
            },
      } as never;
    });
    const post = spyApi('POST');
    await mount(`/dashboard/apps/alpha/releases/${current}?panel=changes&against=${target}`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    const check = await dialog.findByRole('button', { name: 'Check rollback impact' });
    expect(get).not.toHaveBeenCalledWith('/v1/apps/{slug}/rollbacks/preflight', expect.anything());
    await userEvent.click(check);
    expect(await dialog.findByText('Rollback blocked')).toBeVisible();
    expect(dialog.getByRole('link', { name: 'v40' })).toHaveAttribute(
      'href',
      `/dashboard/apps/alpha/releases/${succeeded}?panel=release-command`
    );
    expect(dialog.getByRole('link', { name: 'v41' })).toBeVisible();
    expect(
      dialog.getByText('A failed or timed-out task may have committed changes.')
    ).toBeVisible();
    expect(get).toHaveBeenCalledWith('/v1/apps/{slug}/rollbacks/preflight', {
      params: {
        path: { slug: 'alpha' },
        query: { expected_current_deployment_id: current, target_deployment_id: target },
      },
    });

    changed = true;
    await userEvent.click(dialog.getByRole('button', { name: 'Check again' }));
    expect(await dialog.findByText('Serving release changed')).toBeVisible();
    expect(
      dialog.getByText('Refresh the comparison against the release that now serves traffic.')
    ).toBeVisible();
    expect(dialog.queryByRole('link', { name: 'v41' })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('previews the database and the replacing release task without starting a rollback', async () => {
    const current = '00000000-0000-0000-0000-000000000042';
    const target = '00000000-0000-0000-0000-000000000041';
    const started = '2026-11-21T10:00:00Z';
    const restorePoint = '2026-11-21T09:59:59Z';
    const previewPath = '/v1/apps/{slug}/database-switches/rollback-preview';
    fixtures.deployment = deployment({ id: current, revision: 42, status: 'live' });
    routes.set('/v1/deployments/{id}/diff', {
      app: 'alpha',
      from: { deployment_id: target, revision: 41, created_at: started },
      to: { deployment_id: current, revision: 42, created_at: started },
      summary: 'new code',
      code: { changed: true, image_changed: true },
      config: { known: true, variables: [], secrets: [] },
      dependencies: { known: true, added: [], removed: [], changed: [] },
      runtime: [],
      database: { changed: false },
    } satisfies ReleaseDiff);
    routes.set('/v1/apps/{slug}/rollbacks/preflight', []);
    routes.set(previewPath, {
      current_deployment_id: current,
      target_deployment_id: target,
      source_database: { id: 'orders-id', name: 'orders' },
      target_name: 'orders-before-v42',
      restore_point: restorePoint,
      undone_releases: [
        { deployment_id: current, revision: 42, status: 'succeeded', started_at: started },
      ],
    });
    const get = spyApi('GET');
    const post = spyApi('POST');
    await mount(`/dashboard/apps/alpha/releases/${current}?panel=changes&against=${target}`);
    const dialog = within(await screen.findByRole('dialog', { name: 'What changed' }));
    expect(get).not.toHaveBeenCalledWith(previewPath, expect.anything());
    await userEvent.click(await dialog.findByRole('button', { name: 'Check rollback impact' }));
    await waitFor(() => expect(dialog.getByText('Rollback preflight passed')).toBeVisible());
    expect(dialog.getByText('This rollback crosses no release tasks.')).toBeVisible();
    expect(dialog.queryByRole('link', { name: 'v42' })).not.toBeInTheDocument();

    await userEvent.click(dialog.getByRole('button', { name: 'Preview database restore' }));
    expect(await dialog.findByText('Database restore preview')).toBeVisible();
    expect(dialog.getByText('orders')).toBeVisible();
    expect(dialog.getByText('orders-before-v42')).toBeVisible();
    expect(dialog.getByText(restorePoint)).toHaveAttribute('datetime', restorePoint);
    expect(dialog.getByRole('link', { name: 'v42' })).toHaveAttribute(
      'href',
      `/dashboard/apps/alpha/releases/${current}?panel=release-command`
    );
    expect(
      dialog.getByText(/Writes after the restore point remain in the original database/)
    ).toBeVisible();
    expect(get).toHaveBeenCalledWith(previewPath, {
      params: {
        path: { slug: 'alpha' },
        query: { expected_current_deployment_id: current, target_deployment_id: target },
      },
    });

    const answer = get.getMockImplementation()!;
    get.mockImplementation(async (path, init) => {
      if (path !== previewPath) return answer(path, init);
      return {
        response: new Response(null, { status: 403 }),
        error: {
          status: 403,
          code: 'managed_postgres_quota_exceeded',
          detail: 'The account has 3 of 3 databases.',
        },
      } as never;
    });
    await userEvent.click(dialog.getByRole('button', { name: 'Preview database restore' }));
    expect(await dialog.findByText('Database restore blocked')).toBeVisible();
    expect(dialog.getByText('The account has 3 of 3 databases.')).toBeVisible();
    expect(dialog.queryByText('orders-before-v42')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('copies full IDs from the facts strip and opens all details', async () => {
    const router = await mount();
    const facts = await screen.findByRole('region', { name: 'Release facts' });
    expect(within(facts).getByRole('button', { name: /deployment ID dep-1/ })).toBeInTheDocument();
    expect(within(facts).getByRole('button', { name: /build ID build-1/ })).toBeInTheDocument();
    expect(
      within(facts).getByRole('button', { name: /image digest sha256:aaaa/ })
    ).toBeInTheDocument();
    await userEvent.click(within(facts).getByRole('button', { name: 'All details' }));
    const dialog = await screen.findByRole('dialog', { name: 'All details' });
    for (const label of ['Kind', 'Error code', 'Build status', 'Source size'])
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ panel: 'details' });
  });

  it.each([
    ['pending', 'Loading build…'],
    ['error', 'Build read failed'],
  ] as const)(
    'says the build is %s in All details instead of saying there is none',
    async (read, text) => {
      fixtures.buildRead = read;
      await mount('/dashboard/apps/alpha/releases/dep-1?panel=details');
      const dialog = await screen.findByRole('dialog', { name: 'All details' });
      expect(within(dialog).getByText(text)).toBeInTheDocument();
      expect(within(dialog).queryByText(/No build is recorded/)).not.toBeInTheDocument();
    }
  );

  it('drops a popup the release does not have', async () => {
    const router = await mount('/dashboard/apps/alpha/releases/dep-1?panel=canary');
    await screen.findByRole('heading', { level: 1, name: 'v14' });
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('panel'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('A release that finishes deploying', () => {
  it('refreshes its tiles and leads with the rollback once it is live', async () => {
    fixtures.deployment = deployment({ status: 'building', traffic_percent: 0 });
    fixtures.summary = {
      deployment: fixtures.deployment,
      previous: null,
      changes: [],
      rollback_target_id: 'dep-0',
      rollback_target_revision: 13,
    };
    await mount();
    const security = await screen.findByRole('group', { name: 'Security' });
    await waitFor(() => expect(security).toHaveTextContent('Scanned after the build'));
    expect(screen.getByRole('group', { name: 'Provenance' })).toHaveTextContent(
      'Recorded when the build finishes'
    );
    expect(screen.queryByRole('button', { name: 'Roll back to v13' })).not.toBeInTheDocument();
    // The build finishes: the scan and provenance now exist.
    routes.set('/v1/deployments/{id}/scan', {
      status: 'complete',
      severity_counts: { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 },
    });
    routes.set('/v1/builds/{id}/provenance', { commit_sha: 'abcdef0123456789' });
    fixtures.deployment = deployment();
    await waitFor(
      () => expect(screen.getByRole('group', { name: 'Security' })).toHaveTextContent('0 critical'),
      { timeout: 4_000 }
    );
    expect(screen.getByRole('group', { name: 'Provenance' })).toHaveTextContent('abcdef0');
    expect(screen.getByRole('button', { name: 'Roll back to v13' })).toBeInTheDocument();
  });
});

describe('Release tiles', () => {
  function tile(name: string) {
    return screen.getByRole('group', { name });
  }

  it('says Not scanned on a 404 and still renders the other tiles', async () => {
    routes.set('/v1/deployments/{id}/diff', { summary: 'new code, 2 config keys' });
    await mount();
    await waitFor(() =>
      expect(within(tile('Security')).getByText('Not scanned')).toBeInTheDocument()
    );
    expect(within(tile('What changed')).getByText('new code, 2 config keys')).toBeInTheDocument();
    for (const name of ['Build output', 'Traffic & rollout', 'Runtime', 'Activity'])
      expect(tile(name)).toBeInTheDocument();
  });

  it('counts critical and high findings and found secrets', async () => {
    routes.set('/v1/deployments/{id}/scan', {
      status: 'complete',
      severity_counts: { critical: 0, high: 1, medium: 0, low: 2, unknown: 0 },
    });
    routes.set('/v1/deployments/{id}/secret-scan', {
      status: 'complete',
      findings: [{ severity: 'high' }, { severity: 'low' }],
    });
    await mount();
    const security = await screen.findByRole('group', { name: 'Security' });
    await waitFor(() => expect(within(security).getByText('0 critical')).toBeInTheDocument());
    expect(within(security).getByText('1 high · 2 secrets found')).toBeInTheDocument();
  });

  it('never says no secrets were found without a secret scan to say so', async () => {
    routes.set('/v1/deployments/{id}/scan', {
      status: 'complete',
      severity_counts: { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 },
    });
    await mount();
    const security = await screen.findByRole('group', { name: 'Security' });
    await waitFor(() => expect(security).toHaveTextContent('0 critical'));
    expect(security).toHaveTextContent('0 high · secrets not scanned');
    expect(security).not.toHaveTextContent(/no secrets found/i);
  });

  it('shows the commit and SBOM, and never claims a signature', async () => {
    routes.set('/v1/builds/{id}/provenance', {
      commit_sha: 'abcdef0123456789',
      sbom_storage_key: 'sbom/build-1.json',
    });
    await mount();
    const provenance = await screen.findByRole('group', { name: 'Provenance' });
    await waitFor(() => expect(within(provenance).getByText('abcdef0')).toBeInTheDocument());
    expect(within(provenance).getByText('SBOM ready')).toBeInTheDocument();
    expect(screen.queryByText(/signed/i)).not.toBeInTheDocument();
  });

  it('leaves out the release command and canary tiles when the release has neither', async () => {
    await mount();
    await screen.findByRole('group', { name: 'Security' });
    expect(screen.queryByRole('group', { name: 'Release command' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Canary health' })).not.toBeInTheDocument();
  });

  it('shows the release command and canary tiles when the release has them', async () => {
    fixtures.deployment = deployment({
      canary_total_steps: 4,
      canary_step: 2,
      release: {
        status: 'succeeded',
        started_at: '2026-11-21T10:00:00Z',
        finished_at: '2026-11-21T10:00:04Z',
      },
    });
    await mount();
    expect(await screen.findByRole('group', { name: 'Canary health' })).toHaveTextContent(
      'Step 2 of 4'
    );
    expect(screen.getByRole('group', { name: 'Release command' })).toHaveTextContent('4s');
  });

  it('says there is nothing to compare when the diff has no summary', async () => {
    routes.set('/v1/deployments/{id}/diff', { summary: '' });
    await mount();
    await waitFor(() =>
      expect(
        within(tile('What changed')).getByText('No earlier release to compare')
      ).toBeInTheDocument()
    );
  });

  it('opens a tile’s popup through the URL', async () => {
    const router = await mount();
    await userEvent.click(await screen.findByRole('button', { name: 'Open Security' }));
    expect(await screen.findByRole('dialog', { name: 'Security' })).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ panel: 'security' });
  });

  it('closes a popup it opened by stepping Back, leaving no duplicate entry', async () => {
    const router = await mount();
    const entries = router.history.length;
    await userEvent.click(await screen.findByRole('button', { name: 'Open Security' }));
    expect(await screen.findByRole('dialog', { name: 'Security' })).toBeInTheDocument();
    expect(router.history.length).toBe(entries + 1);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.search).toEqual({});
    // Forward reopens it: the close was a step back, not a new entry.
    await act(async () => router.history.forward());
    expect(await screen.findByRole('dialog', { name: 'Security' })).toBeInTheDocument();
  });

  it('closes a popup a link opened without leaving the page', async () => {
    const router = await mount('/dashboard/apps/alpha/releases/dep-1?panel=security');
    expect(await screen.findByRole('dialog', { name: 'Security' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/dashboard/apps/alpha/releases/dep-1');
    expect(router.state.location.search).toEqual({});
  });

  it('names the latest audit event on the Activity tile', async () => {
    routes.set('/v1/deployments/{id}/audit', {
      items: [{ kind: 'deploy.created', actor: 'ada@example.test', at: '2026-11-21T10:00:00Z' }],
      limit: 1,
    });
    await mount();
    await waitFor(() => expect(tile('Activity')).toHaveTextContent('Created by ada@example.test'));
  });
});

describe('Release main action and rollout', () => {
  it('leads with one rollback that the What changed popup does not repeat', async () => {
    fixtures.summary = {
      deployment: fixtures.deployment,
      previous: null,
      changes: [],
      rollback_target_id: 'dep-0',
      rollback_target_revision: 13,
    };
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=changes');
    await screen.findByRole('dialog', { name: 'What changed' });
    expect(screen.getAllByRole('button', { name: 'Roll back to v13' })).toHaveLength(1);
  });

  it('leads a failed release with Retry, which opens the recovery controls', async () => {
    fixtures.deployment = deployment({ status: 'failed', traffic_percent: 0 });
    const router = await mount();
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Traffic & rollout' });
    expect(within(dialog).getByRole('heading', { name: 'Recover' })).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ panel: 'rollout' });
  });

  it('groups the rollout controls under plain headings, in order', async () => {
    fixtures.deployment = deployment({ status: 'failed', traffic_percent: 0 });
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=rollout');
    const dialog = await screen.findByRole('dialog', { name: 'Traffic & rollout' });
    const order = ['Now', 'Move traffic', 'Approval', 'Recover', 'Stages', 'Aliases'];
    const headings = within(dialog)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent ?? '');
    expect(headings).toContain('Recover');
    expect(headings.map((h) => order.indexOf(h))).toEqual(
      [...headings.map((h) => order.indexOf(h))].sort((a, b) => a - b)
    );
  });

  it('leaves out groups with nothing to show for an ordinary live release', async () => {
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=rollout');
    const dialog = await screen.findByRole('dialog', { name: 'Traffic & rollout' });
    await waitFor(() =>
      expect(within(dialog).queryByRole('heading', { name: 'Now' })).not.toBeInTheDocument()
    );
    expect(within(dialog).queryByRole('heading', { name: 'Recover' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Recovery is unavailable/)).not.toBeInTheDocument();
  });

  it('leaves out Approval when release approvals are hidden for the account', async () => {
    fixtures.hiddenCapabilities = ['release-approvals'];
    await mount('/dashboard/apps/alpha/releases/dep-1?panel=rollout');
    const dialog = await screen.findByRole('dialog', { name: 'Traffic & rollout' });
    expect(within(dialog).queryByRole('heading', { name: 'Approval' })).not.toBeInTheDocument();
  });

  it('opens the rollout popup from More', async () => {
    await mount();
    await userEvent.click(await screen.findByRole('button', { name: 'More' }));
    expect(await screen.findByRole('dialog', { name: 'Traffic & rollout' })).toBeInTheDocument();
  });
});
