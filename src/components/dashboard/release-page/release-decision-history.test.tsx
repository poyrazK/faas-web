import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ReleaseDecisionHistory } from './release-decision-history';

const { decisions, regressions } = vi.hoisted(() => ({ decisions: vi.fn(), regressions: vi.fn() }));
vi.mock('@/lib/api/release-analytics', () => ({ useReleaseDecisions: decisions }));
vi.mock('@/lib/api/route-monitor-incidents', () => ({ useWorkspaceRouteRegressions: regressions }));

const candidate = '00000000-0000-0000-0000-000000000001';
const stable = '00000000-0000-0000-0000-000000000002';
const incidentId = '00000000-0000-0000-0000-000000000003';
const from = '2026-11-29T10:00:00Z';
const until = '2026-11-29T10:05:00Z';
const base = {
  traffic_percent: 5,
  requested_traffic_percent: 20,
  checked_at: until,
};
const impact = {
  status: 'available',
  canary_deployment_id: candidate,
  stable_deployment_id: stable,
  from,
  until,
  minimum_requests: 20,
  routes: [
    {
      method: 'POST',
      path: '/checkout',
      budget_ms: 300,
      status: 'increase',
      observed_canary_requests: 80,
      matched_canary_requests: 60,
      matched_stable_requests: 120,
      matched_minute_offsets: [1, 3],
      expected: { min: 4, max: 6 },
      impact: { min: 18, max: 20 },
    },
    {
      method: 'GET',
      path: '/quiet',
      budget_ms: 250,
      status: 'insufficient_samples',
      observed_canary_requests: 8,
      matched_canary_requests: 4,
      matched_stable_requests: 120,
      matched_minute_offsets: [3],
    },
  ],
};

it('reopens decision-time impact and links only regressions on the affected release', () => {
  decisions.mockReturnValue({
    data: {
      pages: [
        {
          entries: [
            {
              ...base,
              id: 'held',
              decision: { status: 'blocked', reason: 'latency budget breached' },
              canary_impact: impact,
            },
            {
              ...base,
              id: 'advanced',
              decision: { status: 'allowed', reason: 'critical routes healthy' },
              canary_impact: { ...impact, status: 'incomplete_telemetry', routes: [] },
            },
          ],
        },
      ],
    },
    isPending: false,
  });
  const incident = {
    id: incidentId,
    status: 'open',
    method: 'POST',
    path: '/checkout',
    excess_min: 18,
    excess_max: 20,
  };
  regressions.mockReturnValue({
    data: {
      findings: [
        {
          app: 'shop',
          deployment_id: candidate,
          incident,
          outcome: 'recovered',
          rollback: { status: 'recovered' },
        },
        {
          app: 'shop',
          deployment_id: stable,
          incident: { ...incident, path: '/different-release' },
        },
      ],
      more: false,
    },
  });
  const { container } = render(
    <ReleaseDecisionHistory slug="shop" deployment={candidate} hasCanary />
  );
  expect(decisions).not.toHaveBeenCalled();
  const panel = container.querySelector('details')!;
  panel.open = true;
  fireEvent(panel, new Event('toggle'));
  expect(decisions).toHaveBeenCalledWith('shop', candidate);
  expect(regressions).toHaveBeenCalledWith(null, {
    app: 'shop',
    affected_release: candidate,
    offset: undefined,
  });
  const evidence = screen.getByRole('region', { name: 'Saved canary impact' });
  const checkout = within(evidence).getByRole('row', { name: /POST \/checkout/ });
  expect(within(checkout).getByText('60 / 80 canary')).toBeInTheDocument();
  expect(within(checkout).getByText(/18.*20/)).toBeInTheDocument();
  expect(within(evidence).getByText('Insufficient traffic')).toBeInTheDocument();
  const later = screen.getByRole('region', { name: 'Saved release regressions' });
  expect(within(later).getByText(/Recovered after rollback/)).toBeInTheDocument();
  expect(within(later).getByRole('link', { name: 'Saved incident' })).toHaveAttribute(
    'href',
    expect.stringContaining('inspectRegression=' + incidentId)
  );
  expect(within(later).queryByText(/different-release/)).toBeNull();

  fireEvent.change(screen.getByRole('combobox', { name: 'Rollout decision' }), {
    target: { value: 'advanced' },
  });
  expect(
    within(evidence).getByText('Telemetry was incomplete for this decision window.')
  ).toBeInTheDocument();
  expect(within(evidence).queryByRole('table')).toBeNull();
});
