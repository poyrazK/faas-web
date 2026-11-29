import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AwakeRoutesPanel, DependencyLatencyPanel } from './app-observability';

const hooks = vi.hoisted(() => ({
  useRouteAwake: vi.fn(),
  useRouteAdvice: vi.fn(),
  useCreateEdgeRule: vi.fn(),
  useDependencyLatency: vi.fn(),
}));
vi.mock('@/lib/api/queries', () => hooks);
hooks.useRouteAdvice.mockReturnValue({ data: undefined });

const ok = <T,>(data: T) => ({ data, isPending: false, error: null, refetch: vi.fn() });

async function mount(node: ReactNode) {
  const root = createRootRoute({ component: () => <>{node}</> });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
}

describe('AwakeRoutesPanel', () => {
  it('ranks routes by awake share and names a periodic probe', async () => {
    hooks.useRouteAwake.mockReturnValue(
      ok({
        slug: 'api',
        awake_share: 0.95,
        gb_hours: 40,
        wakes: 37,
        window_clamped: false,
        routes: [
          {
            method: 'GET',
            route: '/health',
            requests: 10080,
            wakes: 2,
            awake_seconds: 1,
            awake_share: 0.62,
            gb_hours: 26,
            pattern: 'periodic',
            interval_seconds: 60,
            if_removed: { awake_seconds_saved: 1, gb_hours_saved: 1, wakes_change: 1 },
            suggestion: { kind: 'exclude', message: 'An uptime probe keeps the app awake.' },
          },
        ],
      })
    );
    await mount(<AwakeRoutesPanel slug="api" since="7d" />);
    expect(screen.getByText(/^Awake/, { selector: 'p' })).toHaveTextContent(
      'Awake 95% of the window'
    );
    const row = screen.getByRole('row', { name: /GET \/health/ });
    expect(within(row).getByText('62%')).toBeInTheDocument();
    expect(within(row).getByText('every ~60 s')).toBeInTheDocument();
    expect(within(row).getByText('An uptime probe keeps the app awake.')).toBeInTheDocument();
  });

  it('ranks cache drafts by awake time saved and retries only unsuccessful host writes', async () => {
    const user = userEvent.setup();
    const route = (path: string, secondsSaved: number) => ({
      method: 'GET',
      route: path,
      requests: 1000,
      awake_share: 0.5,
      wakes: 1,
      gb_hours: 1,
      if_removed: { awake_seconds_saved: secondsSaved },
    });
    hooks.useRouteAwake.mockReturnValue(
      ok({
        awake_share: 1,
        gb_hours: 3,
        wakes: 2,
        routes: [route('/catalog', 7200), route('/api/pricing', 14400)],
      })
    );
    const draft = (match_host: string, match_path: string) => ({
      match_host,
      match_path,
      kind: 'cache',
      enabled: false,
      action: { max_age_seconds: 60, stale_if_error_seconds: 300 },
    });
    const suggestion = (path: string, hosts: string[]) => ({
      method: 'GET',
      route: path,
      kind: 'cache',
      rules: hosts.map((host) => draft(host, path)),
      evidence: {
        requests: 1000,
        anonymous_requests: 985,
        content_repeats: 198,
        content_changes: 2,
        safe_max_age_seconds: 300,
      },
    });
    hooks.useRouteAdvice.mockReturnValue(
      ok({
        suggestions: [
          suggestion('/catalog', ['api.gregale.dev']),
          suggestion('/api/pricing', ['api.gregale.dev', 'api.example.test']),
        ],
      })
    );
    const mutateAsync = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('Try again'))
      .mockResolvedValueOnce({});
    hooks.useCreateEdgeRule.mockReturnValue({ mutateAsync });
    await mount(<AwakeRoutesPanel slug="api" since="7d" accountId="acct" cacheAdviceEnabled />);
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('GET /api/pricing');
    await user.click(within(rows[1]).getByRole('button', { name: 'Review cache rule' }));
    const dialog = screen.getByRole('dialog', { name: 'Review cache rule' });
    expect(within(dialog).getByText('2 of 200 compared')).toBeInTheDocument();
    expect(within(dialog).getByText('300 s')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save disabled drafts' }));
    expect(await within(dialog).findByText('Try again')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Retry failed drafts' }));
    await waitFor(() =>
      expect(within(dialog).getByRole('status')).toHaveTextContent('ready to enable')
    );
    expect(mutateAsync).toHaveBeenCalledTimes(3);
    expect(mutateAsync.mock.calls[0][0]).toEqual(
      expect.objectContaining({ slug: 'api', enabled: false, match_host: 'api.gregale.dev' })
    );
    expect(mutateAsync.mock.calls[2][0]).toEqual(mutateAsync.mock.calls[1][0]);
    hooks.useRouteAdvice.mockReset().mockReturnValue({ data: undefined });
  });

  it('says when nothing kept the app awake', async () => {
    hooks.useRouteAwake.mockReturnValue(
      ok({ slug: 'api', awake_share: 0, gb_hours: 0, wakes: 0, routes: [] })
    );
    await mount(<AwakeRoutesPanel slug="api" since="7d" />);
    expect(screen.getByText('No requests kept this app awake in the window.')).toBeInTheDocument();
  });
});

describe('DependencyLatencyPanel', () => {
  it('flags a p95 regression against the baseline and admits sampling', async () => {
    hooks.useDependencyLatency.mockReturnValue(
      ok({
        complete: false,
        dependencies: [
          {
            type: 'app_dependency',
            kind: 'postgres',
            name: 'postgres orders',
            calls: 12400,
            error_calls: 3,
            error_rate_pct: 0.02,
            p50_ms: 160,
            p95_ms: 412,
            p99_ms: 660,
            p95_delta_ms: 272,
            regression: true,
            failure_regression: false,
          },
        ],
        edges: [],
      })
    );
    await mount(<DependencyLatencyPanel slug="api" since="24h" />);
    const row = screen.getByRole('row', { name: /postgres orders/ });
    expect(within(row).getByText('412 ms')).toBeInTheDocument();
    expect(within(row).getByText('+272 ms')).toBeInTheDocument();
    expect(screen.getByText(/Sampled: trace caps were reached/)).toBeInTheDocument();
  });
});
