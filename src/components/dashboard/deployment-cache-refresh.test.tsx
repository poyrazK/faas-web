import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { DeploymentCacheRefresh } from './deployment-cache-refresh';

const receipt = vi.hoisted(() => ({ data: {} }));
vi.mock('@/lib/api/cache-refresh', () => ({
  useDeploymentCacheRefresh: () => ({ receipt, retry: {}, undo: {} }),
}));

beforeEach(() => {
  receipt.data = { state: 'active', host: 'shop.example.test', path: '/api/pricing' };
});

it('shows first-minute impact as an estimate and displays a measured zero', () => {
  receipt.data = {
    ...receipt.data,
    first_minute: { state: 'estimated', eligible_gets: 20, fresh_hits: 15 },
  };
  render(<DeploymentCacheRefresh slug="shop" deploymentId="release" accountId="account" />);
  expect(screen.getByText('First minute after promotion')).toBeInTheDocument();
  expect(screen.getByText(/estimated 75% fresh cache hit rate/i)).toHaveTextContent(
    /20 eligible GET responses, with 0 request-triggered app wakes/
  );
});

it('shows that first-minute data is unavailable when telemetry did not measure it', () => {
  receipt.data = { ...receipt.data, first_minute: { state: 'unavailable' } };
  render(<DeploymentCacheRefresh slug="shop" deploymentId="release" accountId="account" />);
  expect(screen.getByText('First-minute activity is unavailable.')).toBeInTheDocument();
  expect(screen.queryByText(/app wakes/i)).toBeNull();
});
