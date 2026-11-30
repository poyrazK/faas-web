import { expect, it } from 'vitest';
import {
  clearDetailSearch,
  detailRequest,
  detailSearch,
  validateMetricDetailSearch,
} from './metric-detail-search';

it('limits account URL windows to the selected snapshot endpoint contract', () => {
  expect(
    validateMetricDetailSearch({ inspect: 'requests', inspectSource: 'slo', inspectSince: '5m' })
      .inspectSince
  ).toBe('24h');
  expect(
    validateMetricDetailSearch({
      inspect: 'requests',
      inspectSince: '2026-11-01T00:00:00Z',
      inspectUntil: '2026-11-02T00:00:00Z',
    })
  ).toEqual({ inspect: 'requests', inspectSince: '24h', inspectSource: 'rollup' });
});

it.each(['GET', 'OTHER'] as const)(
  'roundtrips a shareable %s route and exact UTC window',
  (method) => {
    const request = {
      metric: 'p95',
      app: 'api-gateway',
      since: '2026-11-01T00:00:00Z',
      until: '2026-11-02T00:00:00Z',
      route: '/orders',
      method,
      budgetMs: 250,
      group: 'route',
      source: 'rollup',
    } as const;
    expect(detailRequest(validateMetricDetailSearch(detailSearch(request)))).toEqual(request);
  }
);

it('rejects unknown metrics, unsafe slugs, unpaired routes and timezone-less bounds', () => {
  expect(validateMetricDetailSearch({ inspect: 'made-up' })).toEqual({});
  expect(
    validateMetricDetailSearch({
      inspect: 'requests',
      inspectApp: '../admin',
      inspectSince: '2026-11-01T12:00:00',
      inspectUntil: 'nonsense',
      inspectRoute: '/orders',
    })
  ).toEqual({ inspect: 'requests', inspectSince: '24h', inspectSource: 'rollup' });
  expect(
    validateMetricDetailSearch({
      inspect: 'requests',
      inspectSince: '2026-11-02T00:00:00Z',
      inspectUntil: '2026-11-01T00:00:00Z',
    }).inspectUntil
  ).toBeUndefined();
});

it('closing removes only detail keys and preserves the underlying page filters', () => {
  expect(
    clearDetailSearch({
      ...detailSearch({ metric: 'requests', app: 'api', since: '7d' }),
      tab: 'Metrics',
      analyticsSince: '7d',
      analyticsGroup: 'country',
      q: 'checkout',
      inspectionNote: 'keep',
    })
  ).toEqual({
    tab: 'Metrics',
    analyticsSince: '7d',
    analyticsGroup: 'country',
    q: 'checkout',
    inspectionNote: 'keep',
  });
});

it('reads an incident notification URL and keeps the maximum monitor budget', () => {
  const incident = '00000000-0000-0000-0000-000000000001';
  expect(
    detailRequest(
      validateMetricDetailSearch({
        inspect: 'p95',
        inspectApp: 'checkout-api',
        inspectIncident: incident,
        inspectBudgetMs: 86_400_000,
      })
    )
  ).toMatchObject({ incident, app: 'checkout-api', budgetMs: 86_400_000 });
  expect(
    validateMetricDetailSearch({
      inspect: 'p95',
      inspectApp: 'api',
      inspectIncident: '../incidents',
    }).inspectIncident
  ).toBeUndefined();
});

it('preserves a settled execution-path end hour for a named route', () => {
  const request = {
    metric: 'p95' as const,
    app: 'checkout',
    route: '/checkout',
    method: 'POST' as const,
    group: 'route' as const,
    since: '2026-11-26T11:00:00Z',
    until: '2026-11-27T11:00:00Z',
    comparisonUntil: '2026-11-27T11:00:00Z',
    budgetMs: 750,
    source: 'rollup' as const,
  };
  const search = detailSearch(request);
  expect(detailRequest(validateMetricDetailSearch(search))).toEqual(request);
  expect(
    validateMetricDetailSearch({ ...search, inspectComparisonUntil: '2026-11-27T11:01:00Z' })
      .inspectComparisonUntil
  ).toBeUndefined();
});

it('opens and clears a saved regression URL scoped to its app', () => {
  const regression = '00000000-0000-0000-0000-000000000001';
  const search = validateMetricDetailSearch({
    inspect: 'p95',
    inspectApp: 'checkout',
    inspectRegression: regression,
  });
  expect(detailRequest(search)).toMatchObject({ app: 'checkout', regression });
  expect(clearDetailSearch({ tab: 'Metrics', ...search })).toEqual({ tab: 'Metrics' });
  expect(
    validateMetricDetailSearch({ ...search, inspectApp: '' }).inspectRegression
  ).toBeUndefined();
  expect(
    validateMetricDetailSearch({ ...search, inspectRegression: '../regressions' }).inspectRegression
  ).toBeUndefined();
});
