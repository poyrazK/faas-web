import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { RequestExecutionPaths } from '@/lib/api/execution-analytics';
import { RouteTimingComparison, type RouteTimingScope } from './route-timing-comparison';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@/lib/api/execution-analytics', () => ({ useAppExecutionPaths: query }));
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  Link: ({ children, search }: { children: ReactNode; search: unknown }) => (
    <a href="#debugger" data-search={JSON.stringify(search)}>
      {children}
    </a>
  ),
}));

const baseline: RouteTimingScope = {
  label: 'Baseline release',
  from: '2026-11-29T08:00:00Z',
  until: '2026-11-29T08:15:00Z',
  deployment: 'baseline-release',
  expectedRequests: 200,
  expectedBreaches: { min: 8, max: 8 },
};
const affected: RouteTimingScope = {
  label: 'Affected requests',
  from: '2026-11-29T08:30:00Z',
  until: '2026-11-29T08:45:00Z',
  deployment: 'affected-release',
  expectedRequests: 200,
  expectedBreaches: { min: 16, max: 16 },
};
const data = (
  scope: RouteTimingScope,
  restores: number,
  breaches: number
): RequestExecutionPaths => ({
  from: scope.from,
  until: scope.until,
  deployment_id: scope.deployment,
  window_clamped: false,
  truncated: false,
  budget_ms: 300,
  telemetry_complete: true,
  matched_minutes: [scope.from],
  cohorts: [
    { path: 'warm', requests: 200 - restores, over_budget: 0, p95_ms: 50, observed_wakes: 0 },
    {
      path: 'snapshot_restore',
      requests: restores,
      over_budget: breaches,
      p95_ms: 440,
      observed_wakes: 8,
    },
  ],
});

function show(baselineResult = data(baseline, 20, 8), affectedResult = data(affected, 40, 16)) {
  query.mockImplementation((_slug, _range, _budget, _route, _method, deploy) => ({
    data: deploy === affected.deployment ? affectedResult : baselineResult,
    isPending: false,
  }));
  render(
    <RouteTimingComparison
      slug="shop"
      route="POST /checkout"
      method="POST"
      affected={affected}
      reference={baseline}
      budget={300}
      matchedMinutes={[affected.from]}
      referenceMatchedMinutes={[baseline.from]}
    />
  );
  return within(screen.getByRole('region', { name: 'What changed?' }));
}

describe('regression timing attribution', () => {
  beforeEach(() => query.mockReset());

  it('ties traffic mix to both saved windows and links the affected release', () => {
    const panel = show();
    expect(panel.getByText(/Snapshot restore traffic mix contributed the largest/)).toBeVisible();
    const restores = within(panel.getByRole('row', { name: /Snapshot restore/ }));
    expect(restores.getByText('10% → 20%')).toBeInTheDocument();
    expect(query).toHaveBeenCalledWith(
      'shop',
      affected,
      300,
      'POST /checkout',
      'POST',
      affected.deployment,
      [affected.from]
    );
    expect(query).toHaveBeenCalledWith(
      'shop',
      baseline,
      300,
      'POST /checkout',
      'POST',
      baseline.deployment,
      [baseline.from]
    );
    const link = screen.getByRole('link', { name: 'Open affected window in Debugger' });
    expect(JSON.parse(link.dataset.search ?? '{}')).toMatchObject({
      debugDeployment: affected.deployment,
      debugBudgetMs: 300,
      debugFrom: affected.from,
      debugUntil: affected.until,
      debugMethod: 'POST',
      debugRequestRoute: 'POST /checkout',
    });
  });

  it('shows a breach-rate increase when restore traffic share holds', () => {
    const panel = show(data(baseline, 20, 8), data(affected, 20, 16));
    expect(panel.getByText(/Snapshot restore breach rate contributed the largest/)).toBeVisible();
  });

  it('withholds attribution when a retained window no longer matches', () => {
    const panel = show(data(baseline, 20, 8), {
      ...data(affected, 40, 16),
      matched_minutes: [baseline.from],
    });
    expect(panel.getByRole('status')).toHaveTextContent('match both saved windows');
    expect(panel.queryByRole('table')).not.toBeInTheDocument();
  });
});
