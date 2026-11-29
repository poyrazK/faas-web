import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { withRouter } from '@/test/router';
import { RouteLatencyMonitor } from './route-latency-monitor';

const calls = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: calls.get, PUT: calls.put },
  unwrap: <T,>(value: T) => value,
}));

it('updates only the chosen route limit, with the current revision and an alert link', async () => {
  const user = userEvent.setup();
  const current = {
    app_id: 'shop',
    enabled: true,
    revision: 4,
    customer_group_by: 'consumer',
    on_violation: 'rollback',
    routes: [
      { method: 'GET', path: '/health', max_p95_ms: 250 },
      { method: 'POST', path: '/checkout', max_5xx_rate_bps: 50 },
    ],
  };
  calls.get.mockResolvedValue(current);
  calls.put.mockImplementation((_path, options) =>
    Promise.resolve({ ...current, revision: 5, routes: options.body.routes })
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    withRouter(
      <QueryClientProvider client={queryClient}>
        <RouteLatencyMonitor slug="shop" route="POST /checkout" method="POST" budget={500} />
      </QueryClientProvider>
    )
  );
  expect(calls.get).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'Set a route p95 limit' }));
  const limit = await screen.findByRole('spinbutton', { name: 'Route p95 limit (ms)' });
  expect(limit).toHaveValue(500);
  await user.clear(limit);
  await user.type(limit, '650');
  await user.click(screen.getByRole('button', { name: 'Save p95 limit' }));
  expect(calls.put).toHaveBeenCalledWith('/v1/apps/{slug}/route-monitor', {
    params: { path: { slug: 'shop' } },
    body: {
      enabled: true,
      expected_revision: 4,
      customer_group_by: 'consumer',
      on_violation: 'rollback',
      routes: [
        { method: 'GET', path: '/health', max_p95_ms: 250 },
        { method: 'POST', path: '/checkout', max_5xx_rate_bps: 50, max_p95_ms: 650 },
      ],
    },
  });
  expect(await screen.findByText('Saved p95 limit 650 ms.')).toBeInTheDocument();
  const alert = screen.getByRole('link', { name: 'Set up an incident alert' });
  expect(
    Object.fromEntries(new URL(alert.getAttribute('href')!, 'https://example.com').searchParams)
  ).toMatchObject({ tab: 'Alerts', routeMonitorAlert: 'true' });
});
