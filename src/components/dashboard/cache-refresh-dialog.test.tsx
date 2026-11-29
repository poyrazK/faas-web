import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { CacheRefreshDialog } from './cache-refresh-dialog';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api, unwrap: (data: Promise<unknown>) => data }));

it('requests a wake-free refresh and shows the confirmed publish receipt', async () => {
  const createdAt = '2026-11-26T18:00:00Z';
  const queued = {
    id: 'receipt',
    host: 'shop.example.test',
    path: '/api/pricing',
    state: 'queued',
    allow_wake: false,
    woke_app: false,
    created_at: createdAt,
  };
  let latest: unknown;
  api.GET.mockImplementation(async () => {
    if (latest) return latest;
    throw new ApiError({ title: 'No receipt', code: 'not_found', status: 404 });
  });
  api.POST.mockImplementation(async () => {
    latest = { ...queued, state: 'waiting_for_app' };
    return queued;
  });
  const rule = {
    id: 'pricing',
    kind: 'cache',
    enabled: true,
    match_path: '/api/pricing',
    match_host: 'shop.example.test',
  } as components['schemas']['EdgeRuleResponse'];

  const user = userEvent.setup();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <CacheRefreshDialog slug="shop" accountId="acct" rule={rule} onClose={() => {}} />
    </QueryClientProvider>
  );

  const action = screen.getByRole('button', { name: 'Refresh response' });
  await waitFor(() => expect(action).toBeEnabled());
  expect(screen.getByRole('checkbox', { name: /allow this refresh to wake/i })).not.toBeChecked();
  await user.click(action);

  expect(api.POST).toHaveBeenCalledWith('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', {
    params: { path: { slug: 'shop', id: 'pricing' } },
    headers: { 'Idempotency-Key': expect.any(String) },
    body: { host: 'shop.example.test', allow_wake: false },
  });
  expect(await screen.findByText('Waiting for a running instance')).toBeInTheDocument();
  expect(action).toBeDisabled();
  latest = { ...queued, state: 'active', confirmed_at: '2026-11-26T18:00:07Z' };
  await client.invalidateQueries({ queryKey: ['apps', 'shop', 'edge-rules', 'cache-refresh'] });
  expect(await screen.findByText('Applied across serving gateways')).toBeInTheDocument();
  expect(screen.getByText('Applied in 7 s')).toBeInTheDocument();
});

it('queues routes together and shows the route with a mismatched release ID', async () => {
  const makeRule = (id: string, path: string, host = 'shop.example.test') =>
    ({
      id,
      kind: 'cache',
      enabled: true,
      match_path: path,
      match_host: host,
      action: { max_age_seconds: 60 },
    }) as components['schemas']['EdgeRuleResponse'];
  const primary = makeRule('pricing', '/api/pricing');
  const plans = makeRule('plans', '/api/plans');
  const foreign = makeRule('foreign', '/api/foreign', 'other.example.test');
  const failed = {
    id: 'group-receipt',
    host: 'shop.example.test',
    path: '/api/pricing',
    paths: ['/api/pricing', '/api/plans'],
    failed_path: '/api/plans',
    state: 'failed',
    reason: 'release_version_mismatch',
    expected_release_id: 'pricing-42',
    observed_release_id: 'pricing-41',
    allow_wake: false,
    woke_app: false,
    created_at: '2026-11-26T19:00:00Z',
  };
  let latest: unknown;
  api.GET.mockImplementation(async () => {
    if (latest) return latest;
    throw new ApiError({ title: 'No receipt', code: 'not_found', status: 404 });
  });
  api.POST.mockImplementation(async () => {
    latest = failed;
    return {
      ...failed,
      state: 'queued',
      reason: undefined,
      failed_path: undefined,
      observed_release_id: undefined,
    };
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheRefreshDialog
        slug="shop"
        accountId="acct"
        rule={primary}
        availableRules={[primary, plans, foreign]}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
  const plansChoice = screen.getByRole('checkbox', { name: '/api/plans' });
  await waitFor(() => expect(plansChoice).toBeEnabled());
  expect(screen.queryByRole('checkbox', { name: '/api/foreign' })).toBeNull();
  await user.click(plansChoice);
  await user.type(screen.getByRole('textbox', { name: /expected release ID/i }), 'pricing-42');
  await user.click(screen.getByRole('checkbox', { name: /keep the previous verified release/i }));
  await user.click(screen.getByRole('button', { name: 'Refresh 2 routes' }));
  expect(api.POST).toHaveBeenLastCalledWith('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', {
    params: { path: { slug: 'shop', id: 'pricing' } },
    headers: { 'Idempotency-Key': expect.any(String) },
    body: {
      host: 'shop.example.test',
      allow_wake: false,
      additional_rule_ids: ['plans'],
      expected_release_id: 'pricing-42',
      retain_previous: true,
    },
  });
  expect(await screen.findByText('Refresh unsuccessful')).toBeInTheDocument();
  expect(screen.getByText('returned release', { exact: false })).toHaveTextContent(
    '/api/plans returned release pricing-41. Expected pricing-42.'
  );
  expect(screen.getByRole('list', { name: 'Selected routes' })).toHaveTextContent('/api/pricing');
});

it('restores the previous confirmed group and shows the undo receipt', async () => {
  const current = {
    id: 'current-publish',
    host: 'shop.example.test',
    path: '/api/pricing',
    paths: ['/api/pricing', '/api/plans'],
    state: 'active',
    allow_wake: false,
    woke_app: false,
    expected_release_id: 'pricing-42',
    created_at: new Date().toISOString(),
    undo: {
      release_id: 'pricing-41',
      published_at: new Date(Date.now() - 60_000).toISOString(),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
  };
  let latest: unknown = current;
  api.GET.mockImplementation(async () => latest);
  api.POST.mockImplementation(async () => {
    latest = {
      ...current,
      id: 'restore-receipt',
      expected_release_id: 'pricing-41',
      restored_from_receipt_id: 'previous-publish',
      undo: undefined,
    };
    return {
      ...current,
      id: 'restore-receipt',
      restored_from_receipt_id: 'previous-publish',
      state: 'publishing',
      undo: undefined,
    };
  });
  const rule = {
    id: 'pricing',
    kind: 'cache',
    enabled: true,
    match_path: '/api/pricing',
    match_host: 'shop.example.test',
  } as components['schemas']['EdgeRuleResponse'];
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheRefreshDialog slug="shop" accountId="acct" rule={rule} onClose={() => {}} />
    </QueryClientProvider>
  );

  const postCount = api.POST.mock.calls.length;
  const undo = await screen.findByRole('button', { name: 'Undo last cache publish' });
  await user.click(undo);
  expect(api.POST).toHaveBeenCalledTimes(postCount);
  await user.click(screen.getByRole('button', { name: 'Restore pricing-41' }));
  expect(api.POST).toHaveBeenLastCalledWith('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', {
    params: { path: { slug: 'shop', id: 'pricing' } },
    headers: { 'Idempotency-Key': expect.any(String) },
    body: { undo_receipt_id: 'current-publish' },
  });
  expect(await screen.findByText('Restored across serving gateways')).toBeInTheDocument();
  expect(screen.getByText('Restored from cache without waking the app.')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Selected routes' })).toHaveTextContent('/api/plans');
  expect(screen.queryByRole('button', { name: 'Undo last cache publish' })).toBeNull();
});
