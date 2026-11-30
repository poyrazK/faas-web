import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { CacheDeployPlanDialog } from './cache-deploy-plan';
import { DeploymentCacheRefresh } from './deployment-cache-refresh';

const api = vi.hoisted(() => ({ GET: vi.fn(), PUT: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api, unwrap: (data: Promise<unknown>) => data }));

vi.mock('@/lib/api/notification-channels', () => ({
  useNotificationChannels: () => ({
    data: [
      { id: 'launch-email', name: 'launch-team', kind: 'email' },
      { id: 'incident-channel', name: 'oncall', kind: 'pagerduty' },
    ],
  }),
}));

const rule = (id: string, path: string): components['schemas']['EdgeRuleResponse'] => ({
  id,
  account_id: 'acct',
  app_id: 'shop',
  kind: 'cache',
  enabled: true,
  priority: 100,
  match_path: path,
  match_host: '@app',
  match_methods: ['GET'],
  match_headers: {},
  action: { max_age_seconds: 60 },
  created_at: '2026-11-27T00:00:00Z',
  updated_at: '2026-11-27T00:00:00Z',
});

it('saves failure notifications with the automatic group and keeps wakes disabled by default', async () => {
  api.GET.mockResolvedValue({ enabled: false });
  api.PUT.mockImplementation(async (_path, request) => request.body);
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheDeployPlanDialog
        slug="shop"
        accountId="acct"
        rules={[rule('pricing', '/api/pricing'), rule('plans', '/api/plans')]}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
  await user.click(await screen.findByRole('checkbox', { name: /\/api\/pricing/ }));
  await user.click(screen.getByRole('checkbox', { name: /\/api\/plans/ }));
  await user.click(screen.getByRole('checkbox', { name: /keep an eligible previous snapshot/i }));
  const refill = screen.getByRole('checkbox', { name: /refresh hot routes after a wake/i });
  expect(refill).not.toBeChecked();
  await user.click(refill);
  await user.click(screen.getByRole('checkbox', { name: /launch-team/i }));
  expect(screen.queryByRole('checkbox', { name: /oncall/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save plan' }));
  expect(api.PUT).toHaveBeenLastCalledWith('/v1/apps/{slug}/cache-refresh-plan', {
    params: { path: { slug: 'shop' } },
    body: {
      enabled: true,
      host: undefined,
      rule_ids: ['pricing', 'plans'],
      allow_wake: false,
      retain_previous: true,
      refill_after_wake: true,
      notification_channel_ids: ['launch-email'],
    },
  });
});

it('saves the final canary cache failure policy', async () => {
  api.GET.mockResolvedValue({
    enabled: true,
    rule_ids: ['pricing'],
    canary_preparation_policy: 'hold',
  });
  api.PUT.mockImplementation(async (_path, request) => request.body);
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheDeployPlanDialog
        slug="shop"
        accountId="acct"
        rules={[rule('pricing', '/api/pricing')]}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
  const policy = await screen.findByRole('combobox', { name: 'Final canary step' });
  expect(policy).toHaveValue('hold');
  await user.selectOptions(policy, 'regular_refresh');
  await user.click(screen.getByRole('button', { name: 'Save plan' }));
  expect(api.PUT).toHaveBeenLastCalledWith(
    '/v1/apps/{slug}/cache-refresh-plan',
    expect.objectContaining({
      body: expect.objectContaining({ canary_preparation_policy: 'regular_refresh' }),
    })
  );
});

it('confirms undo using the deployment receipt and its primary rule', async () => {
  const receipt = {
    id: 'published-cache',
    rule_id: 'pricing',
    deployment_id: 'production-deploy',
    host: 'shop.example.com',
    paths: ['/api/pricing', '/api/plans'],
    state: 'active',
    undo: {
      release_id: 'previous-deploy',
      published_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
  };
  api.GET.mockResolvedValue(receipt);
  api.POST.mockResolvedValue({
    ...receipt,
    id: 'undo-cache',
    restored_from_receipt_id: 'previous-publish',
    undo: undefined,
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeploymentCacheRefresh slug="shop" deploymentId="production-deploy" accountId="acct" />
    </QueryClientProvider>
  );
  expect(await screen.findByText('Applied across serving gateways')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Cache routes' })).toHaveTextContent('/api/plans');
  await user.click(screen.getByRole('button', { name: 'Undo cache publish' }));
  await user.click(screen.getByRole('button', { name: 'Restore saved responses' }));
  expect(api.POST).toHaveBeenLastCalledWith('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', {
    params: { path: { slug: 'shop', id: 'pricing' } },
    headers: { 'Idempotency-Key': expect.any(String) },
    body: { undo_receipt_id: 'published-cache' },
  });
  expect(await screen.findByText('Previous cache responses restored')).toBeInTheDocument();
});

it('retries the exact failed receipt shown by a notification link', async () => {
  const latest = vi.fn();
  const failed = {
    id: 'failed-attempt',
    state: 'failed',
    reason: 'response_ineligible',
    failed_path: '/api/plans',
    host: 'shop.example.com',
    paths: ['/api/pricing', '/api/plans'],
    allow_wake: true,
    retry_available: true,
  };
  api.GET.mockResolvedValue(failed);
  api.POST.mockResolvedValue({
    ...failed,
    id: 'retried-attempt',
    state: 'queued',
    retry_available: false,
    retry_of_receipt_id: failed.id,
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeploymentCacheRefresh
        slug="shop"
        deploymentId="production-deploy"
        accountId="acct"
        receiptId="failed-attempt"
        onViewLatest={latest}
      />
    </QueryClientProvider>
  );
  const retry = await screen.findByRole('button', { name: 'Retry refresh' });
  expect(api.GET).toHaveBeenCalledWith('/v1/apps/{slug}/deployments/{deployment}/cache-refresh', {
    params: {
      path: { slug: 'shop', deployment: 'production-deploy' },
      query: { receipt_id: failed.id },
    },
    signal: expect.any(AbortSignal),
  });
  expect(screen.getByText(/the saved plan can wake the app/i)).toBeInTheDocument();
  await user.click(retry);
  expect(api.POST).toHaveBeenLastCalledWith(
    '/v1/apps/{slug}/deployments/{deployment}/cache-refresh',
    {
      params: { path: { slug: 'shop', deployment: 'production-deploy' } },
      headers: { 'Idempotency-Key': expect.any(String) },
      body: { receipt_id: failed.id },
    }
  );
  expect(latest).toHaveBeenCalledOnce();
});
