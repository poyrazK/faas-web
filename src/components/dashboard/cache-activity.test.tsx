import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CacheActivityPanel } from './cache-activity';

const api = vi.hoisted(() => ({ GET: vi.fn(), PATCH: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api, unwrap: (data: Promise<unknown>) => data }));

const rules = [
  {
    id: 'pricing',
    kind: 'cache',
    enabled: true,
    account_id: 'acct',
    match_host: '@app',
    match_path: '/api/pricing',
    match_methods: ['GET'],
  },
  {
    id: 'catalog',
    kind: 'cache',
    enabled: true,
    account_id: 'acct',
    match_host: '@app',
    match_path: '/catalog/*',
    match_methods: ['GET'],
  },
];

vi.mock('@/lib/api/queries', () => ({
  useAppEdgeRules: () => ({ data: rules }),
  useApp: () => ({ data: { id: 'app-id', url: 'https://example.test' } }),
}));
vi.mock('./edge-rules/cache-check-dialog', () => ({
  CacheCheckDialog: ({ rule }: { rule: (typeof rules)[number] }) => (
    <h2>URL check for {rule.match_path}</h2>
  ),
}));
vi.mock('./edge-rules/dialog', () => ({
  EdgeRuleDialog: ({ rule }: { rule: (typeof rules)[number] }) => (
    <h2>Settings for {rule.match_path}</h2>
  ),
}));
vi.mock('./app-lifecycle', () => ({
  PurgeCacheControl: ({ fixedPath }: { fixedPath: string }) => <p>Purge receipt for {fixedPath}</p>,
}));

function mount() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <CacheActivityPanel slug="shop" accountId="acct" />
    </QueryClientProvider>
  );
}

afterEach(() => vi.resetAllMocks());

describe('CacheActivityPanel', () => {
  it('shows observed counts, preserves empty cells and connects rule actions', async () => {
    api.GET.mockResolvedValue({
      cache_activity: {
        available: true,
        rules: [
          {
            rule_id: 'pricing',
            edge_responses: 120,
            origin_requests: 18,
            refresh_wakes: 2,
            eligible_gets: 1000,
            route_wakes: 4,
            wake_refilled: 3,
            wake_refill_skipped: 2,
            wake_refill_origin_requests: 4,
            wake_refill_used: 2,
            bypass_credentials: 5,
            bypass_request: 3,
          },
        ],
      },
    });
    const user = userEvent.setup();
    mount();

    const pricing = within(screen.getByRole('row', { name: /GET \/api\/pricing/ }));
    expect(await pricing.findByText('120')).toBeInTheDocument();
    expect(pricing.getByText('18')).toBeInTheDocument();
    expect(pricing.getByText('2')).toBeInTheDocument();
    expect(pricing.getByText('3 refreshed')).toBeInTheDocument();
    expect(pricing.getByText('2 used while fresh')).toBeInTheDocument();
    expect(pricing.getByText('2 skipped · 4 extra origin GETs')).toBeInTheDocument();
    expect(pricing.getByText('4 wakes / 1k GETs')).toBeInTheDocument();
    expect(pricing.getByText('Credentials or cookies (5)')).toBeInTheDocument();

    const catalog = within(screen.getByRole('row', { name: /GET \/catalog/ }));
    expect(catalog.getAllByText('—')).toHaveLength(5);
    expect(catalog.queryByRole('button', { name: 'Purge this path' })).toBeNull();

    await user.click(pricing.getByRole('button', { name: 'Review refresh settings' }));
    expect(screen.getByRole('heading', { name: 'Settings for /api/pricing' })).toBeInTheDocument();
    await user.click(pricing.getByRole('button', { name: 'Purge this path' }));
    const purge = within(screen.getByRole('dialog', { name: 'Purge this path' }));
    expect(purge.getByText('Purge receipt for /api/pricing')).toBeInTheDocument();
    await user.click(purge.getByRole('button', { name: 'Test this URL' }));
    expect(screen.getByRole('heading', { name: 'URL check for /api/pricing' })).toBeInTheDocument();
  });

  it('pauses and resumes one planned route and compares its wake and origin counts', async () => {
    const pausedAt = '2026-10-14T12:17:00Z';
    let paused = false;
    const plan = () => ({
      enabled: true,
      refill_after_wake: true,
      rule_ids: ['pricing'],
      wake_refill_controls: { pricing: { paused, changed_at: pausedAt } },
      wake_refill_evidence: { pricing: { completed: 40, used: 2, suggest_pause: true } },
    });
    api.GET.mockImplementation(async (path, options) => {
      if (path === '/v1/apps/{slug}/edge-rules/stats') {
        return { cache_activity: { available: true, rules: [] } };
      }
      if (options.params?.query?.refill_impact_rule_id === 'pricing') {
        return {
          ...plan(),
          wake_refill_impact: {
            state: 'ready',
            before: { eligible_gets: 1000, extra_origin_gets: 25, wakes: 4 },
            after: { eligible_gets: 1000, extra_origin_gets: 0, wakes: 8 },
          },
        };
      }
      return plan();
    });
    api.PATCH.mockImplementation(async (_path, options) => {
      paused = options.body.paused;
      return plan();
    });

    const user = userEvent.setup();
    mount();
    const pricing = within(screen.getByRole('row', { name: /GET \/api\/pricing/ }));
    expect(
      await pricing.findByText('2 of 40 completed refills were used while fresh in the last 7 days')
    ).toBeInTheDocument();
    expect(pricing.getByText('Consider pausing after-wake refill')).toBeInTheDocument();
    await user.click(pricing.getByRole('button', { name: 'Pause after-wake refill' }));
    expect(api.PATCH).toHaveBeenLastCalledWith('/v1/apps/{slug}/cache-refresh-plan', {
      params: { path: { slug: 'shop' } },
      body: { rule_id: 'pricing', paused: true },
    });
    await user.click(await pricing.findByRole('button', { name: 'Compare pause impact' }));
    const comparison = within(screen.getByRole('dialog', { name: 'After-wake pause impact' }));
    expect(
      await within(await comparison.findByRole('row', { name: /Extra origin GETs/ })).findByText(
        '-25'
      )
    ).toBeInTheDocument();
    expect(
      within(comparison.getByRole('row', { name: /Wakes per 1,000 eligible GETs/ })).getByText('+4')
    ).toBeInTheDocument();
    await user.click(comparison.getByRole('button', { name: 'Close' }));
    await user.click(pricing.getByRole('button', { name: 'Resume after-wake refill' }));
    expect(api.PATCH).toHaveBeenLastCalledWith('/v1/apps/{slug}/cache-refresh-plan', {
      params: { path: { slug: 'shop' } },
      body: { rule_id: 'pricing', paused: false },
    });
    expect(
      await pricing.findByRole('button', { name: 'Pause after-wake refill' })
    ).toBeInTheDocument();
    expect(pricing.queryByRole('button', { name: 'Compare pause impact' })).not.toBeInTheDocument();
  });

  it.each([true, false])(
    'uses equal settled windows and checks telemetry coverage (%s)',
    async (complete) => {
      const created = '2026-01-02T13:30:00Z';
      const beforeEnd = '2026-01-02T13:00:00.000Z';
      const afterStart = '2026-01-02T14:00:00.000Z';
      const windows: { since: string; until: string }[] = [];
      api.GET.mockImplementation(async (path, { params }) => {
        switch (path) {
          case '/v1/apps/{slug}/edge-rules/stats':
            return { cache_activity: { available: true, rules: [] } };
          case '/v1/apps/{slug}/edge-rules/versions':
            return [{ version: 3 }, { version: 2 }, { version: 1 }];
          case '/v1/apps/{slug}/edge-rules/versions/{version}': {
            const { version } = params.path;
            return {
              version,
              rule_count: 1,
              created_at: version === 3 ? '2026-01-03T16:00:00Z' : created,
              rules: [{ ...rules[0], enabled: version > 1 }],
            };
          }
          case '/v1/apps/{slug}/routes/awake': {
            const { since, until } = params.query;
            windows.push({ since, until });
            return {
              from: since,
              until,
              gb_hours: until === beforeEnd ? 15 : 8,
              routes: [{ method: 'GET', route: '/catalog', gb_hours: 3 }],
              sources: [{ source: 'cron', name: 'Update inventory', gb_hours: 4 }],
            };
          }
          case '/v1/apps/{slug}/analytics':
            return {
              from: params.query.since,
              until: params.query.until,
              requests: params.query.until === beforeEnd ? 100 : 105,
              telemetry_complete: complete,
            };
          default:
            throw new Error(`Unexpected request ${path}`);
        }
      });

      const user = userEvent.setup();
      mount();
      expect(api.GET).not.toHaveBeenCalledWith(
        '/v1/apps/{slug}/edge-rules/versions',
        expect.anything()
      );
      const pricing = within(screen.getByRole('row', { name: /GET \/api\/pricing/ }));
      await user.click(pricing.getByRole('button', { name: 'Compare awake time' }));
      if (complete) {
        expect(await screen.findByText(/24 hours before 15.00 GB-h/)).toBeInTheDocument();
        expect(screen.getByText(/24 hours after 8.00 GB-h/)).toBeInTheDocument();
        expect(
          screen.getByText(/Update inventory \(4.00 GB-h\), GET \/catalog/)
        ).toBeInTheDocument();
      } else {
        expect(await screen.findByText(/Both 24-hour windows need complete/)).toBeInTheDocument();
        expect(screen.queryByText(/24 hours before 15.00 GB-h/)).toBeNull();
      }
      expect(windows).toEqual([
        { since: '2026-01-01T13:00:00.000Z', until: beforeEnd },
        { since: afterStart, until: '2026-01-03T14:00:00.000Z' },
      ]);
    }
  );
});
