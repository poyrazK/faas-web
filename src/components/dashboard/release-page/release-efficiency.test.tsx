import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { ReleaseEfficiency } from './release-efficiency';

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/lib/api/release-analytics', () => ({ useReleaseEfficiency: read }));

type Comparison = components['schemas']['ReleaseEfficiencyResponse'];
const deployment = '9d5ed52b-f980-4a2a-ad3f-0af2273f8774';
const baseline = {
  deployment_id: '359f992c-f2b8-4dc6-a7d8-ddaedd4c790c',
  from: '2026-11-29T10:00:00Z',
  until: '2026-11-29T10:15:00Z',
  requests: 1000,
  successful_requests: 990,
};
const current = {
  deployment_id: deployment,
  from: '2026-11-29T10:24:00Z',
  until: '2026-11-29T10:39:00Z',
  requests: 1000,
  successful_requests: 990,
};

function openWith(data: Comparison) {
  read.mockReset();
  read.mockReturnValue({ data, isPending: false, error: null });
  render(<ReleaseEfficiency slug="shop" deployment={deployment} />);
  expect(read).not.toHaveBeenCalled();
  const details = screen.getByText('Compare with previous release').closest('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
  expect(read).toHaveBeenCalledWith('shop', deployment);
}

it('shows the measured compute increase alongside latency, wakes and error rate', () => {
  openWith({
    status: 'available',
    deployment_id: deployment,
    minimum_successes: 100,
    compute_change_percent: 27.08,
    baseline: {
      ...baseline,
      measurements: {
        compute_gb_seconds_per_1000_successes: 48,
        p95_ms: 180,
        wakes_per_1000_requests: 3,
        server_error_rate_percent: 1,
      },
    },
    current: {
      ...current,
      measurements: {
        compute_gb_seconds_per_1000_successes: 61,
        p95_ms: 164,
        server_error_rate_percent: 1,
      },
    },
  });
  expect(screen.getByText('+27.1% compute per 1,000 successful requests')).toBeVisible();
  const table = within(screen.getByRole('table', { name: 'Release efficiency' }));
  expect(table.getByRole('row', { name: 'p95 latency 180 ms 164 ms' })).toBeVisible();
  expect(table.getByRole('row', { name: 'Wake-ups / 1,000 requests 3 —' })).toBeVisible();
  expect(screen.getByText(/Wake-ups are unavailable/)).toBeVisible();
  expect(screen.getByText(/10:24.*10:39 UTC/)).toBeVisible();
});

it('shows the workload limitation and omits measurement when traffic is incomparable', () => {
  openWith({
    status: 'traffic_changed',
    deployment_id: deployment,
    minimum_successes: 100,
    baseline,
    current,
  });
  expect(
    screen.getByText('Request volume or the mix of routes changed too much between windows.')
  ).toBeVisible();
  expect(screen.queryByRole('table')).toBeNull();
});
