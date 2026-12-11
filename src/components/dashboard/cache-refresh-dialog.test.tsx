import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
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

it('rechecks a selected confirmed route against the receipt version', async () => {
  api.POST.mockClear();
  const receipt = {
    id: 'verified-receipt',
    host: 'shop.example.test',
    path: '/api/pricing',
    paths: ['/api/pricing', '/api/plans'],
    state: 'active',
    expected_release_id: 'pricing-42',
    allow_wake: false,
    woke_app: false,
    created_at: '2026-11-26T19:00:00Z',
    confirmed_at: '2026-11-26T19:00:05Z',
  };
  const checkedAt = '2026-11-26T19:02:00Z';
  const rows = [
    { responded: true, result: { state: 'fresh', tier: 'shared', content_version: 'pricing-42' } },
    { responded: true, result: { state: 'fresh', tier: 'local', content_version: 'pricing-41' } },
    { responded: true, result: { state: 'missing', tier: 'local' } },
    { responded: false, result: { state: 'unavailable', reason: 'gateway_unavailable' } },
  ];
  api.GET.mockResolvedValue(receipt);
  api.POST.mockResolvedValue({
    receipt_id: receipt.id,
    host: receipt.host,
    path: '/api/plans',
    expected_content_version: receipt.expected_release_id,
    checked_at: checkedAt,
    gateways: rows.map((row) => ({ ...row, checked_at: checkedAt })),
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
  const route = await screen.findByRole('combobox', { name: 'Route to recheck' });
  expect(api.POST).not.toHaveBeenCalled();
  await user.selectOptions(route, '/api/plans');
  await user.click(screen.getByRole('button', { name: 'Recheck cached release' }));
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(
    '/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/recheck',
    {
      params: { path: { slug: 'shop', id: 'pricing', receipt_id: receipt.id } },
      body: { path: '/api/plans' },
    }
  );
  expect(await screen.findByText('1 match · 1 version mismatch')).toBeVisible();
  expect(screen.getByText('2 fresh · 1 missing · 1 unavailable')).toBeVisible();
  expect(screen.getByText('3 of 4 gateways responded')).toBeVisible();
  await user.click(screen.getByText('Gateway results'));
  expect(screen.getByText('Version mismatch')).toBeVisible();
  expect(screen.getByText('pricing-41')).toBeVisible();
  await user.selectOptions(route, '/api/pricing');
  expect(screen.queryByText('1 match · 1 version mismatch')).toBeNull();
});

it('rechecks a whole receipt and keeps partial results during a single-route follow-up', async () => {
  api.POST.mockClear();
  const receipt = {
    id: 'grouped-receipt',
    host: 'shop.example.test',
    path: '/api/pricing',
    paths: ['/api/pricing', '/api/plans', '/api/catalog'],
    state: 'active',
    expected_release_id: 'pricing-42',
    allow_wake: false,
    woke_app: false,
    created_at: '2026-11-26T19:00:00Z',
    confirmed_at: '2026-11-26T19:00:05Z',
  };
  const checkedAt = '2026-11-26T19:02:00Z';
  const observed = (version: string) => ({
    checked_at: checkedAt,
    responded: true,
    result: { state: 'fresh', tier: 'shared', content_version: version },
  });
  const target = {
    receipt_id: receipt.id,
    host: receipt.host,
    expected_content_version: receipt.expected_release_id,
    checked_at: checkedAt,
  };
  api.GET.mockResolvedValue(receipt);
  api.POST.mockResolvedValueOnce({
    ...target,
    routes: [
      { path: '/api/pricing', gateways: [observed('pricing-42'), observed('pricing-42')] },
      { path: '/api/plans', gateways: [observed('pricing-42'), observed('pricing-41')] },
      { path: '/api/catalog', detail: 'The cache rule was removed.' },
    ],
  }).mockResolvedValueOnce({
    ...target,
    path: '/api/plans',
    gateways: [observed('pricing-42'), observed('pricing-42')],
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

  await user.click(await screen.findByRole('button', { name: 'Recheck all published routes' }));
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(
    '/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/recheck-all',
    { params: { path: { slug: 'shop', id: 'pricing', receipt_id: receipt.id } } }
  );
  const group = within(await screen.findByRole('region', { name: 'Grouped cache recheck' }));
  expect(group.getByRole('heading', { name: '/api/pricing' })).toBeVisible();
  expect(group.getByText('2 of 2 gateways match')).toBeVisible();
  expect(group.getByText('1 match · 1 version mismatch')).toBeVisible();
  expect(group.getByText('The cache rule was removed.')).toBeVisible();
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Route to recheck' }),
    '/api/plans'
  );
  await user.click(screen.getByRole('button', { name: 'Recheck cached release' }));
  expect(api.POST).toHaveBeenNthCalledWith(
    2,
    '/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/recheck',
    {
      params: { path: { slug: 'shop', id: 'pricing', receipt_id: receipt.id } },
      body: { path: '/api/plans' },
    }
  );
  await waitFor(() => expect(screen.getAllByText('2 of 2 gateways match')).toHaveLength(2));
  expect(group.getByText('1 match · 1 version mismatch')).toBeVisible();
});

it('saves the selected receipt route and lets the customer confirm the version change', async () => {
  api.POST.mockClear();
  const receipt = {
    id: 'verified-receipt',
    host: 'shop.example.test',
    path: '/api/pricing',
    paths: ['/api/pricing', '/api/plans'],
    state: 'active',
    expected_release_id: 'pricing-42',
    allow_wake: false,
    woke_app: false,
    created_at: '2026-11-26T19:00:00Z',
    confirmed_at: '2026-11-26T19:00:05Z',
  };
  const check = {
    id: 'saved-check',
    rule_id: 'plans',
    inspection: { host: receipt.host, path: '/api/plans' },
    expected_content_version: 'pricing-41',
  };
  api.GET.mockResolvedValue(receipt);
  api.POST.mockResolvedValueOnce({ check, confirmation_required: true })
    .mockResolvedValueOnce({ check, confirmation_required: true })
    .mockResolvedValueOnce({
      check: { ...check, expected_content_version: 'pricing-42' },
      confirmation_required: false,
    });
  const rule = {
    id: 'pricing',
    kind: 'cache',
    enabled: true,
    match_path: '/api/pricing',
    match_host: receipt.host,
  } as components['schemas']['EdgeRuleResponse'];
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheRefreshDialog slug="shop" accountId="acct" rule={rule} onClose={() => {}} />
    </QueryClientProvider>
  );

  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Route to recheck' }),
    '/api/plans'
  );
  const endpoint = '/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/save-check';
  const params = { path: { slug: 'shop', id: 'pricing', receipt_id: receipt.id } };
  await user.click(screen.getByRole('button', { name: 'Save route as a cache check' }));
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(endpoint, {
    params,
    body: { path: '/api/plans' },
  });
  const prompt = await screen.findByText(/Saved version.*Published version/);
  expect(prompt).toHaveTextContent('pricing-41');
  expect(prompt).toHaveTextContent('pricing-42');
  await user.click(screen.getByRole('button', { name: 'Keep saved version' }));
  expect(api.POST).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole('button', { name: 'Save route as a cache check' }));
  await user.click(await screen.findByRole('button', { name: 'Update expected version' }));
  expect(api.POST).toHaveBeenNthCalledWith(3, endpoint, {
    params,
    body: {
      path: '/api/plans',
      confirm_update: { check_id: check.id, expected_content_version: 'pricing-41' },
    },
  });
  expect(await screen.findByText('Saved to cache checks.')).toBeVisible();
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
