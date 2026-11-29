import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { RouteMonitorFinding, RouteMonitorIncident } from '@/lib/api/route-monitor-incidents';
import type { RequestExecutionCohort, RequestExecutionPaths } from '@/lib/api/execution-analytics';
import { withRouter } from '@/test/router';
import type { MetricDetailRequest } from './metric-detail-search';
import { RecentRouteMonitorIncidents, RouteMonitorIncidentDetail } from './route-monitor-incidents';

const mocks = vi.hoisted(() => ({
  incident: vi.fn(),
  incidents: vi.fn(),
  inspect: vi.fn(),
  timings: vi.fn(),
}));

vi.mock('@/lib/api/route-monitor-incidents', () => ({
  useRouteMonitorIncident: mocks.incident,
  useRouteMonitorIncidents: mocks.incidents,
}));
vi.mock('./metric-inspector', () => ({ useMetricInspector: () => mocks.inspect }));
vi.mock('@/lib/api/execution-analytics', () => ({ useAppExecutionPaths: mocks.timings }));

const incidentID = '00000000-0000-0000-0000-000000000001';
const slug = 'checkout-api';
const opening = {
  start: '2026-11-27T08:00:00Z',
  end: '2026-11-27T08:01:00Z',
  observed: { requests: 84, server_errors: 0, error_rate: 0, p95_latency_ms: 640 },
  error_status: 'disabled',
  error_reason: '',
  latency_status: 'violated',
  latency_reason: '',
} as const;
const recovery = {
  ...opening,
  start: '2026-11-27T08:10:00Z',
  end: '2026-11-27T08:11:00Z',
  observed: { ...opening.observed, requests: 90, p95_latency_ms: 180 },
  latency_status: 'healthy',
} as const;
const finding: RouteMonitorFinding = {
  route: { method: 'POST', path: '/checkout', max_p95_ms: 500 },
  status: 'violated',
  reason: 'p95 exceeded the budget',
  error_status: 'disabled',
  latency_status: 'violated',
  windows: [opening],
};
const report: RouteMonitorIncident['opening_report'] = {
  version: 1,
  app_id: 'app-id',
  enabled: true,
  revision: 1,
  checked_at: opening.end,
  coverage: 'observed_only',
  status: 'violated',
  reason: '',
  minimum_requests: 50,
  minimum_latency_requests: 50,
  routes: [finding],
};
const saved: RouteMonitorIncident = {
  version: 1,
  id: incidentID,
  app_id: 'app-id',
  deployment_id: 'deployment-id',
  revision: 1,
  opened_at: opening.end,
  closed_at: recovery.end,
  status: 'recovered',
  opening_report: report,
  recovery_report: {
    ...report,
    checked_at: recovery.end,
    status: 'healthy',
    routes: [{ ...finding, status: 'healthy', latency_status: 'healthy', windows: [recovery] }],
  },
  evidence: [],
  evidence_truncated: false,
};
const request = { metric: 'p95', app: slug, incident: incidentID, since: '24h' } as const;

function Investigation() {
  const [selection, setSelection] = useState<MetricDetailRequest>(request);
  return (
    <RouteMonitorIncidentDetail
      slug={slug}
      incident={incidentID}
      request={selection}
      onChange={setSelection}
    >
      {(chart) => <pre data-testid="chart-query">{JSON.stringify(chart)}</pre>}
    </RouteMonitorIncidentDetail>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.incident.mockReturnValue({ data: saved, isPending: false, error: null });
  mocks.incidents.mockReturnValue({ data: { incidents: [saved] }, isPending: false, error: null });
});

it('opens the same incident investigation from the alert rule', async () => {
  render(<RecentRouteMonitorIncidents slug={slug} />);
  await userEvent.click(screen.getByRole('button', { name: /Investigate incident opened/ }));
  expect(mocks.inspect).toHaveBeenCalledWith(request);
});

it('uses the saved route, budget and exact opening window and can select recorded recovery', async () => {
  render(<Investigation />);
  const evidence = within(screen.getByRole('region', { name: 'Saved incident evidence' }));
  const chart = () => JSON.parse(screen.getByTestId('chart-query').textContent ?? '');
  expect(evidence.getByText('Recovered')).toBeInTheDocument();
  expect(evidence.getByText(/84 observed requests · p95 640 ms/)).toBeInTheDocument();
  expect(evidence.getByText(/Recovery at .*90 observed requests · p95 180 ms/)).toBeInTheDocument();
  expect(chart()).toMatchObject({
    ...request,
    route: 'POST /checkout',
    method: 'POST',
    since: opening.start,
    until: opening.end,
    budgetMs: 500,
  });
  const option = evidence.getByRole('option', { name: /Recovery · POST \/checkout/ });
  await userEvent.selectOptions(
    evidence.getByRole('combobox', { name: 'Incident observation' }),
    option
  );
  expect(evidence.getByText(/90 observed requests · p95 180 ms/)).toBeInTheDocument();
  expect(chart()).toMatchObject({
    incident: incidentID,
    route: 'POST /checkout',
    method: 'POST',
    since: recovery.start,
    until: recovery.end,
    budgetMs: 500,
  });
});

it('shows a superseded rollout without presenting it as recorded recovery', () => {
  mocks.incident.mockReturnValue({
    data: { ...saved, status: 'superseded', recovery_report: undefined },
    isPending: false,
    error: null,
  });
  render(<Investigation />);
  expect(screen.getByText('Superseded')).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: /Recovery/ })).not.toBeInTheDocument();
});

const deployment = '10000000-0000-0000-0000-000000000001';
const requestID = '10000000-0000-0000-0000-000000000002';
const timing = (ms: number, requests: number) => ({
  p95_ms: ms,
  measured_requests: requests,
  example_request_id: requestID,
});
const cohort = (
  path: RequestExecutionCohort['path'],
  timings: Partial<RequestExecutionCohort>
) => ({
  path,
  requests: 40,
  over_budget: 12,
  observed_wakes: 0,
  p95_ms: 640,
  ...timings,
});

function timingWindows(
  affected: RequestExecutionCohort,
  reference: RequestExecutionCohort,
  options?: {
    mismatchedDeployment?: boolean;
  }
) {
  mocks.timings.mockImplementation((_slug, range: { from: string; until: string }) => {
    const current = range.from === opening.start;
    const data: RequestExecutionPaths = {
      ...range,
      deployment_id: current || !options?.mismatchedDeployment ? deployment : 'different',
      budget_ms: 500,
      truncated: false,
      window_clamped: false,
      telemetry_complete: true,
      cohorts: [current ? affected : reference],
    };
    return { data, isPending: false };
  });
}

it('compares recorded wake waits on restored requests and opens the p95 example in the same scope', async () => {
  mocks.incident.mockReturnValue({
    data: { ...saved, deployment_id: deployment },
    isPending: false,
  });
  timingWindows(
    cohort('snapshot_restore', { wake_wait: timing(540, 31), guest_execution: timing(75, 38) }),
    cohort('snapshot_restore', { wake_wait: timing(45, 28), guest_execution: timing(75, 37) })
  );
  render(withRouter(<Investigation />));
  const region = within(await screen.findByRole('region', { name: 'Measured latency stages' }));
  const row = within(region.getByRole('row', { name: /Snapshot restore Wake wait/ }));
  expect(row.getByText('540 ms')).toBeInTheDocument();
  expect(row.getByText('45 ms')).toBeInTheDocument();
  expect(row.getByText('31 of 40 measured')).toBeInTheDocument();
  expect(mocks.timings).toHaveBeenCalledWith(
    slug,
    expect.objectContaining({ from: opening.start, until: opening.end }),
    500,
    'POST /checkout',
    'POST',
    deployment
  );
  const link = row.getByRole('link', { name: /incident wake wait/ });
  expect(
    Object.fromEntries(new URL(link.getAttribute('href')!, 'https://example.test').searchParams)
  ).toMatchObject({
    request: requestID,
    debugDeployment: deployment,
    debugMethod: 'POST',
    debugRequestRoute: 'POST /checkout',
    debugFrom: opening.start,
    debugUntil: opening.end,
  });
});

it('shows warm guest execution and rejects timings from the wrong reference deployment', async () => {
  mocks.incident.mockReturnValue({
    data: { ...saved, deployment_id: deployment },
    isPending: false,
  });
  timingWindows(
    cohort('warm', { guest_execution: timing(595, 28) }),
    cohort('warm', { guest_execution: timing(80, 38) }),
    { mismatchedDeployment: true }
  );
  render(withRouter(<Investigation />));
  const region = within(await screen.findByRole('region', { name: 'Measured latency stages' }));
  expect(
    region.getByRole('row', { name: /Warm Guest execution.*595 ms.*28 of 40 measured/ })
  ).toBeInTheDocument();
  expect(region.getByText(/Recovery ·.*Exact-window measurements unavailable/)).toBeInTheDocument();
  expect(region.queryByText('80 ms')).not.toBeInTheDocument();
  expect(region.queryByText('Wake wait')).not.toBeInTheDocument();
});

it('shows the missing wake timing count for retained snapshot-restore requests', async () => {
  mocks.incident.mockReturnValue({
    data: { ...saved, deployment_id: deployment },
    isPending: false,
  });
  timingWindows(
    cohort('snapshot_restore', { guest_execution: timing(65, 32) }),
    cohort('warm', { guest_execution: timing(55, 40) })
  );
  render(withRouter(<Investigation />));
  const row = within(await screen.findByRole('row', { name: /Snapshot restore Wake wait/ }));
  expect(row.getByText('0 of 40 measured')).toBeInTheDocument();
  expect(row.queryByRole('link')).not.toBeInTheDocument();
});

it('shows the saved Postgres span and its request alongside warm guest timing', async () => {
  const example = {
    telemetry_id: requestID,
    received_at: opening.start,
    status: 200,
    latency_ms: 640,
    represented_requests: 1,
    evidence_path: '/evidence',
  };
  const sample = {
    sampled_rows: 20,
    sampled_requests: 40,
    samples_truncated: false,
    span_rows: 16,
    missing_span_rows: 4,
    span_samples: 20,
    spans_truncated: false,
    timing_incomplete: false,
    guest_rows: 20,
    guest_requests: 40,
    guest_p95_ms: 590,
    cold_boot_requests: 0,
    wake_samples: 0,
  };
  const evidence: RouteMonitorIncident['evidence'][number] = {
    method: 'POST',
    path: '/checkout',
    signal: 'latency',
    windows: [
      {
        start: opening.start,
        end: opening.end,
        requests: {
          matching_requests: 40,
          observed_rows: 20,
          examples_truncated: false,
          examples: [example],
        },
        diagnostics: {
          coverage: 'retained_samples',
          rows_limit: 32,
          candidate: sample,
          stable: sample,
          dependencies_truncated: false,
          dependencies: [
            {
              type: 'managed_binding',
              kind: 'postgres',
              status: 'one_sided',
              candidate: {
                span_samples: 18,
                represented_calls: 30,
                error_calls: 0,
                p95_ms: 520,
                examples: [example],
              },
              stable: { span_samples: 0, represented_calls: 0, error_calls: 0, examples: [] },
            },
          ],
        },
      },
    ],
  };
  mocks.incident.mockReturnValue({
    data: { ...saved, deployment_id: deployment, evidence: [evidence] },
    isPending: false,
  });
  timingWindows(
    cohort('warm', { guest_execution: timing(590, 35) }),
    cohort('warm', { guest_execution: timing(65, 40) })
  );
  render(withRouter(<Investigation />));
  const region = within(await screen.findByRole('region', { name: 'Recorded dependency spans' }));
  expect(region.getByText(/postgres · p95 520 ms · 18 sampled spans/)).toBeInTheDocument();
  const link = region.getByRole('link', { name: 'View dependency trace' });
  expect(
    new URL(link.getAttribute('href')!, 'https://example.test').searchParams.get('request')
  ).toBe(requestID);
});
