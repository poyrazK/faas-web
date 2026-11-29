import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WorkspaceRouteRegressions } from './workspace-route-regressions';

const { query, timing } = vi.hoisted(() => ({ query: vi.fn(), timing: vi.fn() }));
vi.mock('@/lib/api/route-monitor-incidents', () => ({ useWorkspaceRouteRegressions: query }));
vi.mock('./route-monitor-regressions', () => ({
  RegressionTiming: (props: unknown) => {
    timing(props);
    return <section aria-label="Measured latency stages" />;
  },
}));

it('opens the selected project finding in its own app and release', () => {
  const finding = (app: string, excess: number) => ({
    app,
    deployment_id: app + '-release',
    incident: {
      id: app + '-incident',
      method: 'POST',
      status: 'open',
      path: '/checkout',
      budget_ms: 500,
      current: { until: '2026-11-27T14:30:00Z', breach_min: 150, breach_max: 150 },
      expected_min: 20,
      expected_max: 20,
      excess_min: excess,
      excess_max: excess,
    },
  });
  const shop = finding('shop', 130);
  query.mockReturnValue({ data: { findings: [shop, finding('inventory', 42)], more: false } });
  const { container } = render(<WorkspaceRouteRegressions project="sales" />);
  expect(query).not.toHaveBeenCalled();
  const details = container.querySelector('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
  expect(query).toHaveBeenCalledWith('sales', { offset: undefined });
  const [first] = screen.getAllByRole('button', { name: /Inspect timing for/ });
  expect(first).toHaveAccessibleName('Inspect timing for shop POST /checkout');
  fireEvent.click(first);
  expect(timing).toHaveBeenCalledWith({
    slug: 'shop',
    deployment: shop.deployment_id,
    incident: shop.incident,
  });
});

it('keeps rollback results discoverable and applies filters before paging', () => {
  const rollbackDeployment = '6a4e0000-0000-0000-0000-000000000030';
  const incident = {
    id: '00000000-0000-0000-0000-000000000001',
    method: 'POST',
    path: '/checkout',
    status: 'open',
    budget_ms: 500,
    current: { until: '2026-11-27T14:30:00Z', breach_min: 150, breach_max: 150 },
    expected_min: 20,
    expected_max: 20,
    excess_min: 130,
    excess_max: 130,
  };
  const original = { app: 'shop', deployment_id: 'a6ad-release', incident };
  const rollback = {
    status: 'still_regressed',
    follow_up_pending: true,
    deployment_id: rollbackDeployment,
    comparison: {
      window: { until: '2026-11-27T16:15:00Z', breach_min: 88, breach_max: 88 },
      impact: { expected_min: 20, expected_max: 20, excess_min: 68, excess_max: 68 },
    },
  };
  query.mockClear();
  query.mockImplementation((_project: string, filters: { offset?: number; outcome?: string }) => {
    if (filters.outcome === 'recovered') {
      return {
        data: {
          findings: [
            { ...original, outcome: 'recovered', rollback: { ...rollback, status: 'recovered' } },
          ],
          more: false,
        },
      };
    }
    if (filters.offset === 25) return { data: { findings: [], more: false } };
    return {
      data: {
        findings: [
          {
            ...original,
            outcome: 'still_regressed',
            rollback,
            customer_impact: {
              group_by: 'tenant',
              status: 'available',
              comparable_customers: 4,
              affected_customers: 3,
              affected: { requests: 100, attributed_requests: 78 },
              recovery: { recovered: 2, still_affected: 1, unverified: 0 },
            },
          },
          {
            ...original,
            incident: { ...incident, id: '00000000-0000-0000-0000-000000000002' },
            outcome: 'inconclusive',
            rollback: { ...rollback, status: 'inconclusive', reason: 'incomplete_telemetry' },
          },
        ],
        more: true,
      },
    };
  });
  const { container } = render(<WorkspaceRouteRegressions project="sales" />);
  const details = container.querySelector('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
  const regressions = screen.getByRole('table', { name: 'Workspace regression impact' });
  const first = within(regressions).getAllByRole('row')[1];
  expect(within(first).getByText('Still regressed')).toBeInTheDocument();
  expect(within(first).getByText('Checking customer recovery')).toBeInTheDocument();
  expect(within(first).getByText('+68')).toBeInTheDocument();
  expect(within(first).getByText(/3 tenants regressed.*1 still affected.*78%/)).toBeInTheDocument();
  expect(within(first).getByRole('link', { name: 'Saved incident' })).toHaveAttribute(
    'href',
    expect.stringContaining('inspectRegression=' + incident.id)
  );
  expect(
    screen.getByText('Request telemetry did not cover the full post-rollback window.')
  ).toBeInTheDocument();
  fireEvent.click(within(first).getByRole('button', { name: /Inspect timing/ }));
  expect(timing).toHaveBeenLastCalledWith(
    expect.objectContaining({
      deployment: rollbackDeployment,
      incident: expect.objectContaining({ current: rollback.comparison.window }),
    })
  );

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(query).toHaveBeenLastCalledWith('sales', { offset: 25 });
  expect(screen.queryByRole('region', { name: 'Measured latency stages' })).toBeNull();
  fireEvent.change(screen.getByRole('searchbox', { name: 'App' }), { target: { value: 'shop' } });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Route' }), {
    target: { value: 'POST /checkout' },
  });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Release' }), {
    target: { value: '6a4e' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Outcome' }), {
    target: { value: 'recovered' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(query).toHaveBeenLastCalledWith('sales', {
    app: 'shop',
    route: 'POST /checkout',
    release: '6a4e',
    outcome: 'recovered',
    offset: undefined,
  });
  expect(screen.getByText('Recovered after rollback')).toBeInTheDocument();
  expect(screen.queryByText('Still regressed', { selector: 'td' })).toBeNull();
});
