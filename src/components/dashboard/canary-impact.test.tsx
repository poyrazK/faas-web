import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { CanaryImpactResponse } from '@/lib/api/route-health';
import { CanaryImpact } from './canary-impact';

const hooks = vi.hoisted(() => ({ useCanaryImpact: vi.fn(), useAppExecutionPaths: vi.fn() }));
vi.mock('@/lib/api/route-health', () => ({ useCanaryImpact: hooks.useCanaryImpact }));
vi.mock('@/lib/api/execution-analytics', () => ({
  useAppExecutionPaths: hooks.useAppExecutionPaths,
}));

const from = '2026-11-27T10:00:00Z';
const until = '2026-11-27T10:04:00Z';
const minutes = [from, '2026-11-27T10:02:00Z'];
const canary = '11111111-1111-4111-8111-111111111111';
const stable = '22222222-2222-4222-8222-222222222222';
const counts = (requests: number, min: number, max = min) => ({
  requests,
  over_budget_min: min,
  over_budget_max: max,
});

const query = (data: CanaryImpactResponse) => ({
  data,
  isPending: false,
  error: null,
  refetch: vi.fn(),
});

const impact: CanaryImpactResponse = {
  status: 'available',
  from,
  until,
  canary_deployment_id: canary,
  stable_deployment_id: stable,
  budget_ms: 500,
  minimum_requests: 20,
  more_routes: false,
  routes: [
    {
      route: '/orders',
      method: 'POST',
      status: 'increase',
      observed_canary_requests: 2100,
      matched_minutes: minutes,
      canary: counts(2000, 60),
      stable: counts(10_000, 100),
      expected: { min: 20, max: 20 },
      impact: { min: 40, max: 40 },
    },
    {
      route: '/search',
      method: 'GET',
      status: 'uncertain',
      observed_canary_requests: 100,
      matched_minutes: minutes,
      canary: counts(100, 4, 10),
      stable: counts(100, 8),
      expected: { min: 8, max: 8 },
      impact: { min: -4, max: 2 },
    },
  ],
};

async function showImpact(data = impact) {
  hooks.useCanaryImpact.mockReset().mockReturnValue(query(data));
  hooks.useAppExecutionPaths.mockReset();
  render(<CanaryImpact slug="checkout" deploymentId={canary} />);
  expect(hooks.useCanaryImpact).not.toHaveBeenCalled();
  await userEvent.click(screen.getByText('Canary impact'));
}

it('shows matched volumes, expected breaches, and the budget-weighted impact range', async () => {
  await showImpact();
  const table = within(await screen.findByRole('table', { name: 'Canary budget impact by route' }));
  const [orders, search] = table.getAllByRole('row').slice(1);
  const cells = within(orders);
  expect(cells.getByText('of 2,000')).toBeVisible();
  expect(cells.getByText('of 10,000')).toBeVisible();
  expect(cells.getByText('2 matched min · 2,000 of 2,100 canary requests matched')).toBeVisible();
  expect(cells.getByText('20')).toBeVisible();
  expect(cells.getByText('+40')).toBeVisible();
  expect(within(search).getByText('-4 to +2')).toBeVisible();
  expect(within(search).getByText('Uncertain')).toBeVisible();
  await userEvent.selectOptions(screen.getByLabelText('Canary latency budget'), '1000');
  expect(hooks.useCanaryImpact).toHaveBeenLastCalledWith('checkout', canary, 1000);
});

it('passes the same possibly noncontiguous minutes to both timing queries', async () => {
  await showImpact();
  hooks.useAppExecutionPaths.mockImplementation((_slug, scope) => ({
    isPending: false,
    data: {
      from,
      until,
      deployment_id: scope.deployment,
      matched_minutes: minutes,
      telemetry_complete: true,
      window_clamped: false,
      cohorts: [{ path: 'warm', requests: 100 }],
    },
  }));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Inspect matched timing for POST /orders' })
  );
  expect(screen.getByText('Timing for 2 matched minutes.')).toBeVisible();
  expect(hooks.useAppExecutionPaths).toHaveBeenCalledWith(
    'checkout',
    { label: 'Canary', from, until, deployment: canary },
    500,
    '/orders',
    'POST',
    canary,
    minutes
  );
  expect(hooks.useAppExecutionPaths).toHaveBeenCalledWith(
    'checkout',
    { label: 'Stable', from, until, deployment: stable },
    500,
    '/orders',
    'POST',
    stable,
    minutes
  );
});

it('withholds the ranking if raw coverage cannot be verified', async () => {
  await showImpact({ ...impact, status: 'incomplete_telemetry', routes: [] });
  expect(await screen.findByRole('status')).toHaveTextContent('incomplete or unverified');
  expect(
    screen.queryByRole('table', { name: 'Canary budget impact by route' })
  ).not.toBeInTheDocument();
});

it('requires the timing response to echo the matched minute subset', async () => {
  await showImpact();
  hooks.useAppExecutionPaths.mockImplementation((_slug, scope) => ({
    isPending: false,
    data: {
      from,
      until,
      deployment_id: scope.deployment,
      telemetry_complete: true,
      window_clamped: false,
      cohorts: [{ path: 'warm', requests: 100 }],
    },
  }));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Inspect matched timing for POST /orders' })
  );
  const panel = within(screen.getByRole('region', { name: 'Measured latency stages' }));
  expect(panel.getAllByText(/exact-window measurements unavailable/i)).toHaveLength(2);
  expect(panel.queryByRole('table')).not.toBeInTheDocument();
});
