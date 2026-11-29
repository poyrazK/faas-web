import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { SavedRegressionLink, SavedRouteRegression } from './saved-route-regression';

const { saved } = vi.hoisted(() => ({ saved: vi.fn() }));
vi.mock('@/lib/api/route-monitor-incidents', () => ({ useSavedRouteRegression: saved }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/dashboard/apps/shop">{children}</a>
  ),
}));

const id = '00000000-0000-0000-0000-000000000001';
const opening = '2026-11-29T08:15:30Z';
const recovery = '2026-11-29T08:30:30Z';
const baseline = {
  from: '2026-11-29T07:30:00Z',
  until: '2026-11-29T07:45:00Z',
  requests: 200,
  breach_min: 10,
  breach_max: 10,
};
const incident: components['schemas']['RouteMonitorRegressionIncident'] = {
  id,
  path: '/checkout',
  method: 'POST',
  budget_ms: 300,
  status: 'open',
  opened_at: opening,
  baseline_deployment_id: 'baseline-release',
  baseline,
  current: {
    ...baseline,
    from: '2026-11-29T08:00:00Z',
    until: '2026-11-29T08:15:00Z',
    breach_min: 30,
    breach_max: 30,
  },
  expected_min: 10,
  expected_max: 10,
  excess_min: 20,
  excess_max: 20,
};
const baselinePaths = [
  { path: 'warm', requests: 180, over_budget: 0 },
  { path: 'snapshot_restore', requests: 20, over_budget: 10 },
] as const;
const evidence: components['schemas']['RouteRegressionEvidence'] = {
  deployment_id: 'candidate-release',
  first: {
    saved_at: opening,
    incident,
    baseline_paths: [...baselinePaths],
    current_paths: [
      { path: 'warm', requests: 140, over_budget: 0 },
      { path: 'snapshot_restore', requests: 60, over_budget: 30 },
    ],
  },
  updates: [
    {
      saved_at: recovery,
      incident: {
        ...incident,
        status: 'recovered',
        current: { ...baseline, from: '2026-11-29T08:15:00Z', until: '2026-11-29T08:30:00Z' },
        excess_min: 0,
        excess_max: 0,
      },
      current_paths: [...baselinePaths],
    },
  ],
};

it('opens the saved comparison and switches to recovery independently of raw telemetry', () => {
  saved.mockReturnValue({ data: evidence, isPending: false, error: null, refetch: vi.fn() });
  render(
    <>
      <SavedRegressionLink slug="shop" incident={id} />
      <SavedRouteRegression slug="shop" incident={id} />
    </>
  );
  expect(screen.getByRole('link', { name: 'Saved incident' })).toHaveAttribute(
    'href',
    `/dashboard/apps/shop?tab=Metrics&inspect=p95&inspectApp=shop&inspectRegression=${id}`
  );
  expect(saved).toHaveBeenCalledWith('shop', id);
  expect(screen.getByText(/Recovered · 300 ms budget/)).toBeInTheDocument();
  expect(screen.getByText(/30 observed · 10 expected/)).toBeInTheDocument();
  const restores = screen.getByRole('row', { name: /Snapshot restore/ });
  expect(within(restores).getByText('10% → 30%')).toBeInTheDocument();
  expect(screen.getByText(/Snapshot restore traffic mix contributed/)).toBeInTheDocument();

  fireEvent.change(screen.getByRole('combobox', { name: 'Saved comparison' }), {
    target: { value: recovery },
  });
  expect(screen.getByText(/10 observed · 10 expected/)).toBeInTheDocument();
  expect(screen.getByText('10% → 10%')).toBeInTheDocument();
  expect(screen.queryByText(/30 observed/)).toBeNull();
});

const rollback: NonNullable<typeof evidence.rollback> = {
  operation_id: id,
  deployment_id: 'baseline-release',
  cutover_at: '2026-11-29T08:18:00Z',
  from: '2026-11-29T08:30:00Z',
  until: '2026-11-29T08:45:00Z',
  status: 'waiting',
};

it('shows all three saved windows with the measured rollback verdict', () => {
  saved.mockReturnValue({
    data: {
      ...evidence,
      updates: [],
      superseded_at: recovery,
      rollback: {
        ...rollback,
        status: 'recovered',
        checked_at: '2026-11-29T08:47:00Z',
        comparison: {
          window: { ...baseline, from: rollback.from, until: rollback.until },
          impact: { expected_min: 10, expected_max: 10, excess_min: 0, excess_max: 0 },
          paths: baselinePaths,
        },
      },
    },
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
  render(<SavedRouteRegression slug="shop" incident={id} />);
  const verification = screen.getByRole('region', { name: 'Rollback verification' });
  expect(
    within(verification).getByRole('heading', { name: 'Rollback verification · Recovered' })
  ).toBeInTheDocument();
  const comparison = within(verification).getByRole('table', { name: 'Release window comparison' });
  for (const label of ['Opening baseline', 'Regressed release', 'After rollback']) {
    expect(within(comparison).getByRole('columnheader', { name: label })).toBeInTheDocument();
  }
  const cells = (name: RegExp) =>
    within(within(comparison).getByRole('row', { name }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
  expect(cells(/Observed breaches/)).toEqual(['10 / 200', '30 / 200', '10 / 200']);
  expect(cells(/Snapshot restore/)).toEqual(['10 / 20', '30 / 60', '10 / 20']);
});

it.each([
  [
    'waiting',
    undefined,
    'Waiting for data',
    'Waiting for the first full post-rollback window to settle.',
  ],
  [
    'inconclusive',
    'incomplete_telemetry',
    'Inconclusive',
    'Request telemetry did not cover the full post-rollback window.',
  ],
  ['still_regressed', undefined, 'Still regressed', undefined],
])('reports %s as its own rollback verdict', (status, reason, label, detail) => {
  saved.mockReturnValue({
    data: { ...evidence, updates: [], rollback: { ...rollback, status, reason } },
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
  render(<SavedRouteRegression slug="shop" incident={id} />);
  const verification = screen.getByRole('region', { name: 'Rollback verification' });
  expect(
    within(verification).getByRole('heading', { name: 'Rollback verification · ' + label })
  ).toBeInTheDocument();
  if (detail) expect(within(verification).getByText(detail)).toBeInTheDocument();
});

it('shows customer coverage before explicitly requesting the scoped customer breakdown', () => {
  const tenant = '00000000-0000-0000-0000-000000000099';
  const impact: components['schemas']['RouteRegressionCustomerImpact'] = {
    status: 'available',
    group_by: 'tenant',
    comparable_customers: 2,
    affected_customers: 1,
    baseline: { requests: 250, attributed_requests: 200 },
    affected: { requests: 250, attributed_requests: 195 },
    recovery: { recovered: 0, still_affected: 0, unverified: 1 },
  };
  saved.mockClear();
  saved.mockImplementation((_slug: string, _id: string, details?: boolean) => ({
    data: {
      ...evidence,
      customer_impact: details
        ? {
            ...impact,
            customers: [
              {
                customer_id: tenant,
                baseline: { breach_min: 5, breach_max: 5, requests: 100 },
                affected: { breach_min: 25, breach_max: 25, requests: 100 },
                rollback_status: 'unverified',
              },
            ],
          }
        : impact,
    },
    isPending: false,
    error: null,
    refetch: vi.fn(),
  }));
  render(<SavedRouteRegression slug="shop" incident={id} />);
  const panel = screen.getByRole('region', { name: 'Customer impact' });
  expect(within(panel).getByText(/1 tenant regressed.*78%/)).toBeInTheDocument();
  expect(saved).not.toHaveBeenCalledWith('shop', id, true);
  expect(within(panel).queryByText(tenant)).toBeNull();

  const dropdown = within(panel).getByText('Customer breakdown').closest('details')!;
  dropdown.open = true;
  fireEvent(dropdown, new Event('toggle'));
  expect(saved).toHaveBeenCalledWith('shop', id, true);
  const row = within(panel).getByRole('row', { name: new RegExp(tenant) });
  expect(within(row).getByText('25 / 100')).toBeInTheDocument();
  expect(within(row).getByText('— · Unverified')).toBeInTheDocument();
});

it('shows the settled follow-ups that changed the rollback verdict', () => {
  saved.mockReturnValue({
    data: {
      ...evidence,
      updates: [],
      rollback: {
        ...rollback,
        status: 'recovered',
        follow_up_pending: true,
        checks: [
          {
            status: 'waiting',
            checked_at: '2026-11-29T08:47:00Z',
            until: rollback.until,
            requests: 42,
            reason: 'insufficient_requests',
          },
          {
            status: 'recovered',
            checked_at: '2026-11-29T09:02:00Z',
            until: '2026-11-29T09:00:00Z',
            requests: 118,
            customer_recovery: { recovered: 1, still_affected: 0, unverified: 1 },
          },
        ],
      },
    },
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
  render(<SavedRouteRegression slug="shop" incident={id} />);
  const panel = screen.getByRole('region', { name: 'Rollback verification' });
  expect(
    within(panel).getByText('Checking customer recovery in the next settled window.')
  ).toBeInTheDocument();
  const [first, second] = within(
    within(panel).getByRole('list', { name: 'Verification checks' })
  ).getAllByRole('listitem');
  expect(first).toHaveTextContent('Waiting for data · 42 requests across 1 window');
  expect(first).toHaveTextContent('Fewer than 100 requests');
  expect(second).toHaveTextContent('Recovered · 118 requests across 2 windows');
  expect(second).toHaveTextContent('1 recovered · 0 still affected · 1 unverified');
});
