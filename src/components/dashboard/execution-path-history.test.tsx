import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { withRouter } from '@/test/router';
import type {
  ExecutionPathHistory as History,
  ExecutionPathHistoryWindow,
} from '@/lib/api/execution-analytics';
import { ExecutionPathHistory } from './execution-path-history';

const useHistory = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/execution-analytics', () => ({ useAppExecutionPathHistory: useHistory }));

const from = '2026-11-24T13:00:00Z';
const middle = '2026-11-25T13:00:00Z';
const until = '2026-11-26T13:00:00Z';
const peakUntil = '2026-11-25T14:00:00Z';

const stats = (requests: number, p95_ms: number, breaches: number) => ({
  requests,
  p95_ms,
  over_budget_min: breaches,
  over_budget_max: breaches,
});

function period(
  from: string,
  until: string,
  restore: number,
  restoreP95: number,
  totalP95: number
): ExecutionPathHistoryWindow {
  const breaches = restoreP95 > 500 ? restore : 0;
  return {
    from,
    until,
    total: stats(1000, totalP95, breaches),
    paths: [
      { path: 'warm', ...stats(1000 - restore, 200, 0) },
      { path: 'snapshot_restore', ...stats(restore, restoreP95, breaches) },
    ],
    path_requests: 1000,
    path_coverage_complete: true,
    telemetry_complete: true,
  };
}

function history(previous: ExecutionPathHistoryWindow): History {
  const current = period(middle, until, 80, 600, 600);
  return {
    from,
    until,
    budget_ms: 500,
    first_observed_hour: from,
    previous,
    current,
    hours: [
      { ...previous, until: '2026-11-24T14:00:00Z' },
      { ...current, until: peakUntil },
    ],
  };
}

async function open(data: History) {
  useHistory.mockReset().mockReturnValue({ data });
  render(withRouter(<ExecutionPathHistory slug="api" route="/orders" method="GET" budget={500} />));
  const disclosure = await screen.findByText('Execution-path trends');
  expect(useHistory).not.toHaveBeenCalled();
  await userEvent.click(disclosure);
  await screen.findByRole('table', { name: 'Execution path comparison' });
  expect(useHistory).toHaveBeenCalledWith('api', '/orders', 'GET', 500, undefined);
}

it('shows a rise in restore traffic and opens the peak hour in the request debugger', async () => {
  await open(history(period(from, middle, 40, 600, 200)));
  expect(
    screen.getByText('Snapshot restore share rose from 4.00% to 8.00%. Restore p95 held at 600 ms.')
  ).toBeVisible();
  const all = screen.getByRole('row', { name: /All requests/ });
  expect(within(all).getByText('200 ms → 600 ms')).toBeVisible();
  const href = screen
    .getByRole('link', { name: 'Inspect over-budget requests' })
    .getAttribute('href');
  const search = new URL(href!, 'https://gregale.dev').searchParams;
  expect(search.get('debugFrom')).toBe(middle);
  expect(search.get('debugUntil')).toBe(peakUntil);
  expect(search.get('debugRequestRoute')).toBe('/orders');
  expect(search.get('debugMethod')).toBe('GET');
  expect(search.get('debugBudgetMs')).toBe('500');
  await userEvent.click(screen.getByRole('button', { name: 'p95 latency' }));
  expect(screen.getByRole('img', { name: /All requests, Warm, Snapshot restore/ })).toBeVisible();
});

it('shows restore p95 rising at a stable share with the same overall p95 change', async () => {
  await open(history(period(from, middle, 80, 200, 200)));
  expect(
    screen.getByText(
      'Snapshot restore share held at 8.00%. Restore p95 rose from 200 ms to 600 ms.'
    )
  ).toBeVisible();
  const all = screen.getByRole('row', { name: /All requests/ });
  expect(within(all).getByText('200 ms → 600 ms')).toBeVisible();
});

it('shows a coverage warning and preserves budget bounds when evidence is incomplete', async () => {
  const previous = period(from, middle, 40, 600, 200);
  previous.path_coverage_complete = false;
  previous.path_requests = 800;
  previous.paths[1].over_budget_min = 20;
  await open(history(previous));
  expect(screen.getByRole('status')).toHaveTextContent('800 of 1,000 requests');
  expect(screen.queryByText(/Snapshot restore share rose/)).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Latency budget impact' })).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('row', { name: /Snapshot restore/ })).getByText('20–40 → 80')
  ).toBeVisible();
});

it('shows excess breaches, the volume-adjusted baseline and the leading contribution', async () => {
  const previous = period(from, middle, 100, 600, 200);
  previous.total = stats(10_000, 200, 200);
  previous.paths = [
    { path: 'warm', ...stats(9000, 200, 0) },
    { path: 'snapshot_restore', ...stats(1000, 600, 200) },
  ];
  previous.path_requests = 10_000;
  const current: ExecutionPathHistoryWindow = {
    ...previous,
    from: middle,
    until,
    total: stats(10_000, 600, 500),
    paths: [
      { path: 'warm', ...stats(8000, 200, 0) },
      { path: 'snapshot_restore', ...stats(2000, 600, 500) },
    ],
  };

  await open({ ...history(previous), current });
  const impact = within(screen.getByRole('region', { name: 'Latency budget impact' }));
  expect(impact.getByText('300 extra requests over budget')).toBeVisible();
  expect(impact.getByText(/500 exceeded 500 ms.*Expected 200/)).toBeVisible();
  expect(
    impact.getByText(/largest estimated contribution came from snapshot restore share/i)
  ).toBeVisible();
  const row = within(impact.getByRole('row', { name: /Snapshot restore/ }));
  expect(row.getByText('+200')).toBeVisible();
  expect(row.getByText('+100')).toBeVisible();
});

it('displays signed bounds when the histogram cannot establish an increase', async () => {
  const previous = period(from, middle, 100, 600, 200);
  previous.total.over_budget_min = 60;
  previous.paths[1].over_budget_min = 60;
  const data = history(previous);
  data.current.total.over_budget_min = 70;
  data.current.paths[1].over_budget_min = 70;

  await open(data);
  const impact = within(screen.getByRole('region', { name: 'Latency budget impact' }));
  expect(impact.getByText('The estimated change spans zero')).toBeVisible();
  expect(impact.getByText(/Estimated change -30 to \+20/)).toBeVisible();
  expect(impact.queryByText(/largest estimated contribution/i)).not.toBeInTheDocument();
});

it('opens a comparison from the ranking and requests the pinned end hour', async () => {
  useHistory.mockReset().mockReturnValue({ data: history(period(from, middle, 40, 600, 200)) });
  render(
    withRouter(
      <ExecutionPathHistory
        slug="api"
        route="/orders"
        method="GET"
        budget={750}
        comparisonUntil={until}
      />
    )
  );
  expect(await screen.findByRole('region', { name: 'Latency budget impact' })).toBeVisible();
  expect(useHistory).toHaveBeenCalledWith('api', '/orders', 'GET', 750, until);
});
