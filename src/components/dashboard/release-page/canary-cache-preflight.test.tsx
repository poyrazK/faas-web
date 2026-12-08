import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Deployment } from '@/lib/api/queries';
import { CanaryCachePreflight } from './canary-cache-preflight';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api, unwrap: (data: Promise<unknown>) => data }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ account: { id: 'acct' } }) }));

const plan = { enabled: true, version: 'plan-1', canary_preparation_policy: 'hold' };
const result = {
  deployment_id: 'canary',
  plan_version: plan.version,
  host: 'shop.example.test',
  checked_at: '2026-11-29T09:00:00Z',
  routes: [
    {
      path: '/api/pricing',
      result: 'needs_attention',
      reason: 'sets_cookie',
      http_status: 200,
    },
  ],
} satisfies NonNullable<Deployment['canary_cache_preflight']>;
const deployment: Deployment = {
  id: 'canary',
  app_id: 'app',
  image_digest: 'sha256:1',
  kind: 'github',
  status: 'live',
  scope: 'production',
  created_at: '2026-11-29T08:58:00Z',
  rollout_state: 'rolling_out',
  canary_total_steps: 4,
  traffic_percent: 1,
  canary_cache_preflight: result,
};

it('shows the saved route warning and reruns the same canary against the current plan', async () => {
  api.GET.mockResolvedValue(plan);
  api.POST.mockResolvedValue({
    ...result,
    checked_at: '2026-11-29T09:01:00Z',
    routes: [{ path: '/api/pricing', result: 'eligible', http_status: 200 }],
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <CanaryCachePreflight slug="shop" deployment={deployment} />
    </QueryClientProvider>
  );
  expect(screen.getByText('/api/pricing')).toBeInTheDocument();
  expect(screen.getByText(/the response sets a cookie/i)).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Rerun cache check' }));
  expect(await screen.findByText(/eligible for cache refresh/i)).toBeInTheDocument();
  expect(api.POST).toHaveBeenCalledWith(
    '/v1/apps/{slug}/deployments/{deployment}/cache-preflight',
    {
      params: { path: { slug: 'shop', deployment: 'canary' }, query: { plan_version: 'plan-1' } },
    }
  );

  act(() => {
    client.setQueryData(['apps', 'shop', 'cache-refresh-plan', 'acct'], {
      ...plan,
      version: 'plan-2',
    });
  });
  expect(await screen.findByText(/checks the saved GET routes/i)).toBeInTheDocument();
  expect(screen.queryByText(/eligible for cache refresh/i)).toBeNull();
});
