import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RouteMonitorRegressions } from './route-monitor-regressions';

const { timing, query } = vi.hoisted(() => ({ timing: vi.fn(), query: vi.fn() }));
vi.mock('@/lib/api/route-monitor-incidents', () => ({
  useRouteMonitorRegressionShadow: query,
}));
vi.mock('./route-timing-comparison', () => ({
  RouteTimingComparison: (props: unknown) => {
    timing(props);
    return <section aria-label="Measured latency stages" />;
  },
}));

describe('15-minute route regressions', () => {
  it('shows volume-adjusted evidence and opens timing for exactly the settled production window', () => {
    const from = '2026-11-27T14:15:00Z';
    const until = '2026-11-27T14:30:00Z';
    const baselineFrom = '2026-11-27T13:45:00Z';
    const baselineUntil = '2026-11-27T14:00:00Z';
    const baselineID = 'b1b7844c-0b95-41d7-a83b-ab353ecc4112';
    query.mockReturnValue({
      data: {
        deployment_id: 'd171f306-c02a-4b39-9797-bdc697d07d03',
        window_until: until,
        status: 'available',
        scored_routes: 1,
        incidents: [
          {
            id: 'incident',
            method: 'POST',
            path: '/checkout',
            budget_ms: 555,
            status: 'open',
            baseline_deployment_id: baselineID,
            baseline: {
              from: baselineFrom,
              until: baselineUntil,
              requests: 100,
              breach_min: 5,
              breach_max: 6,
            },
            current: { from, until, requests: 200, breach_min: 60, breach_max: 65 },
            expected_min: 10,
            expected_max: 12,
            excess_min: 48,
            excess_max: 55,
          },
        ],
      },
    });
    const { container } = render(<RouteMonitorRegressions slug="shop" />);
    const details = container.querySelector('details')!;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(screen.getByText('10 to 12')).toBeInTheDocument();
    expect(screen.getByText(/Observed after release/)).toBeInTheDocument();
    expect(query).toHaveBeenCalledWith('shop');

    fireEvent.click(screen.getByRole('button', { name: 'Inspect timing for POST /checkout' }));
    expect(screen.getByRole('region', { name: 'Measured latency stages' })).toBeInTheDocument();
    expect(timing).toHaveBeenLastCalledWith(
      expect.objectContaining({
        method: 'POST',
        route: 'POST /checkout',
        budget: 555,
        affected: {
          label: 'Affected requests',
          from,
          until,
          deployment: 'd171f306-c02a-4b39-9797-bdc697d07d03',
          expectedRequests: 200,
          expectedBreaches: { min: 60, max: 65 },
        },
        reference: {
          label: 'Baseline release b1b7844c',
          from: baselineFrom,
          until: baselineUntil,
          deployment: baselineID,
          expectedRequests: 100,
          expectedBreaches: { min: 5, max: 6 },
        },
        referenceMatchedMinutes: Array.from({ length: 15 }, (_, i) =>
          new Date(Date.parse(baselineFrom) + i * 60_000).toISOString()
        ),
        matchedMinutes: Array.from({ length: 15 }, (_, i) =>
          new Date(Date.parse(from) + i * 60_000).toISOString()
        ),
      })
    );
  });

  it('shows only matching post-promotion incidents in a release view', () => {
    query.mockReturnValue({
      data: {
        deployment_id: 'serving-release',
        window_until: '2026-11-29T08:45:00Z',
        status: 'available',
        scored_routes: 2,
        incidents: [
          {
            id: 'cross-release',
            method: 'POST',
            path: '/checkout',
            status: 'open',
            budget_ms: 500,
            baseline_deployment_id: 'prior-release',
            current: {
              until: '2026-11-29T08:45:00Z',
              requests: 200,
              breach_min: 30,
              breach_max: 30,
            },
            expected_min: 10,
            expected_max: 10,
            excess_min: 20,
            excess_max: 20,
          },
          {
            id: 'same-release',
            method: 'GET',
            path: '/inventory',
            status: 'open',
            budget_ms: 500,
            current: {
              until: '2026-11-29T08:45:00Z',
              requests: 200,
              breach_min: 30,
              breach_max: 30,
            },
            expected_min: 10,
            expected_max: 10,
            excess_min: 20,
            excess_max: 20,
          },
        ],
      },
    });
    const matching = render(<RouteMonitorRegressions slug="shop" deployment="serving-release" />);
    const details = matching.container.querySelector('details')!;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(screen.getByText('Post-promotion regressions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inspect timing for POST /checkout' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Inspect timing for GET /inventory' })).toBeNull();
    matching.unmount();

    const other = render(<RouteMonitorRegressions slug="shop" deployment="other-release" />);
    const otherDetails = other.container.querySelector('details')!;
    otherDetails.open = true;
    fireEvent(otherDetails, new Event('toggle'));
    expect(
      screen.getByText('No shadow evaluation has been recorded for this release.')
    ).toBeVisible();
    expect(screen.queryByRole('table', { name: 'Route regression impact' })).toBeNull();
  });
});
