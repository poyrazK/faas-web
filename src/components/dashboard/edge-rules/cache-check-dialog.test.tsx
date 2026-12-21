import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { cacheEdgeRule } from '@/test/edge-rules';
import { CacheCheckDialog } from './cache-check-dialog';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ api: { POST: post }, unwrap: (result: unknown) => result }));

it('inspects one URL using only the metadata endpoint and keeps the live test explicit', async () => {
  const user = userEvent.setup();
  const rule = cacheEdgeRule({
    id: 'pricing',
    app_id: 'shop-id',
    account_id: 'account-id',
    kind: 'cache',
    match_host: 'prices.example.test',
    match_path: '/api/pricing',
    match_methods: ['GET', 'HEAD'],
    match_headers: {},
    priority: 10,
    enabled: true,
    action: { max_age_seconds: 60, stale_if_error_seconds: 0 },
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
  });
  post
    .mockResolvedValueOnce({
      state: 'fresh',
      tier: 'shared',
      age_seconds: 0,
      fresh_for_seconds: 25,
    })
    .mockResolvedValueOnce({ id: 'saved-pricing' });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CacheCheckDialog slug="shop" rule={rule} onClose={vi.fn()} />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Inspect cache without waking' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Inspect cache without waking' }));
  const url = dialog.getByRole('textbox', { name: 'Request URL' });
  await user.clear(url);
  await user.paste('https://prices.example.test/api/%70ricing?currency=USD&currency=CAD');
  await user.click(dialog.getByRole('button', { name: 'Inspect cache' }));
  expect(await dialog.findByText('Fresh · Shared cache')).toBeInTheDocument();
  expect(dialog.getByText('25 seconds of freshness remaining')).toBeInTheDocument();
  expect(dialog.getByText('Response age 0 seconds')).toBeInTheDocument();
  expect(post).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/edge-rules/{id}/cache-inspect', {
    params: { path: { slug: 'shop', id: 'pricing' } },
    body: { host: 'prices.example.test', path: '/api/%70ricing?currency=USD&currency=CAD' },
  });
  await user.click(dialog.getByRole('button', { name: 'Save this check' }));
  expect(await dialog.findByText('Saved to cache checks.')).toBeInTheDocument();
  expect(post).toHaveBeenNthCalledWith(2, '/v1/apps/{slug}/cache-saved-checks', {
    params: { path: { slug: 'shop' } },
    body: {
      rule_id: 'pricing',
      inspection: { host: 'prices.example.test', path: '/api/%70ricing?currency=USD&currency=CAD' },
    },
  });
  await user.click(dialog.getByRole('button', { name: 'Switch to live test' }));
  expect(screen.getByRole('dialog', { name: 'Test this URL' })).toBeInTheDocument();
  expect(screen.queryByText('Fresh · Shared cache')).not.toBeInTheDocument();
  expect(post).toHaveBeenCalledTimes(2);
});
