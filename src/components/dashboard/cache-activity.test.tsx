import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CacheActivityPanel } from './cache-activity';
import type { AlertRuleDraft } from './alert-rule-form';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() }));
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
vi.mock('./alert-rule-form', () => ({
  AlertRuleForm: ({ initial }: { initial: AlertRuleDraft }) => (
    <p>{`${initial.cacheRule?.id}: ${initial.threshold} wakes in ${initial.window}`}</p>
  ),
}));
vi.mock('./app-lifecycle', () => ({
  PurgeCacheControl: ({ fixedPath }: { fixedPath: string }) => <p>Purge receipt for {fixedPath}</p>,
}));

function mount(props?: { alertsEnabled?: boolean; refreshRuleId?: string }) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <CacheActivityPanel slug="shop" accountId="acct" {...props} />
    </QueryClientProvider>
  );
}

afterEach(() => vi.resetAllMocks());

describe('CacheActivityPanel', () => {
  it.each([true, false])(
    'shows known and unknown reasons for request wakes (%s)',
    async (attributed) => {
      api.GET.mockImplementation(async (path) =>
        path === '/v1/apps/{slug}/edge-rules/stats'
          ? {
              cache_activity: {
                available: true,
                rules: [
                  {
                    rule_id: 'pricing',
                    route_wakes: 10,
                    ...(attributed && {
                      route_wake_reasons: {
                        expired_copy: 4,
                        no_usable_copy: 3,
                        cache_store_unavailable: 1,
                        unknown: 2,
                      },
                    }),
                  },
                ],
              },
            }
          : {}
      );
      const user = userEvent.setup();
      mount();
      const row = within(screen.getByRole('row', { name: /GET \/api\/pricing/ }));
      await user.click(await row.findByText('Why requests woke the app'));
      if (attributed) {
        expect(row.getByText('Expired copy · 4')).toBeVisible();
        expect(row.getByText('No usable copy found · 3')).toBeVisible();
        expect(row.getByText('Cache store unavailable · 1')).toBeVisible();
        expect(row.getByText('Unknown · 2')).toBeVisible();
      } else {
        expect(row.getByText('Unknown · 10')).toBeVisible();
        expect(row.queryByText(/Expired copy/)).not.toBeInTheDocument();
      }
    }
  );

  it.each(['ready', 'collecting', 'traffic_changed'] as const)(
    'shows the refresh settings impact for the selected rule (%s)',
    async (state) => {
      const user = userEvent.setup();
      api.GET.mockImplementation(async (path, { params }) => {
        if (
          path === '/v1/apps/{slug}/edge-rules/stats' &&
          params.query.cache_refresh_impact_rule_id
        ) {
          return {
            cache_refresh_impact: {
              state,
              change: {
                before_only_when_awake: false,
                after_only_when_awake: true,
                changed_at: '2026-12-01T14:30:00Z',
              },
              before: { eligible_gets: 100, refresh_wakes: 8, request_wakes: 2 },
              after: {
                eligible_gets: state === 'traffic_changed' ? 140 : 110,
                refresh_wakes: 0,
                request_wakes: 6,
              },
            },
          };
        }
        return {};
      });
      mount();
      const row = within(screen.getByRole('row', { name: /GET \/api\/pricing/ }));
      await user.click(row.getByRole('button', { name: 'Compare refresh settings' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Refresh settings impact' }));
      if (state === 'ready') {
        const readCounts = async (metric: string) =>
          within(await dialog.findByRole('row', { name: new RegExp(metric) }))
            .getAllByRole('cell')
            .map((cell) => cell.textContent);
        expect(await readCounts('Background refresh wakes')).toEqual(['8', '0']);
        expect(await readCounts('Request-triggered wakes')).toEqual(['2', '6']);
        expect(await readCounts('Eligible GETs')).toEqual(['100', '110']);
      } else {
        const message =
          state === 'collecting'
            ? /Collecting data for the first full day/
            : /Traffic changed by more than 20%/;
        expect(await dialog.findByText(message)).toBeInTheDocument();
        expect(dialog.queryByRole('table')).not.toBeInTheDocument();
      }
      expect(api.GET).toHaveBeenCalledWith(
        '/v1/apps/{slug}/edge-rules/stats',
        expect.objectContaining({
          params: { path: { slug: 'shop' }, query: { cache_refresh_impact_rule_id: 'pricing' } },
        })
      );
    }
  );

  it('opens the wake alert draft for the selected cache rule', async () => {
    const user = userEvent.setup();
    api.GET.mockResolvedValue({});
    mount({ alertsEnabled: true });
    const row = screen.getByRole('row', { name: /\/api\/pricing/ });
    await user.click(within(row).getByRole('button', { name: 'Create wake alert' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Cache wake alert' }));
    await waitFor(() => expect(dialog.getByText('pricing: 3 wakes in 1h')).toBeVisible());
  });

  it('opens refresh settings for the cache rule from an alert link', () => {
    api.GET.mockResolvedValue({});
    mount({ refreshRuleId: 'pricing' });
    expect(screen.getByRole('heading', { name: 'Settings for /api/pricing' })).toBeVisible();
  });

  it('reruns a saved URL, records when it was checked, and shows a stale configuration', async () => {
    const user = userEvent.setup();
    const target = {
      id: 'saved-pricing',
      rule_id: 'pricing',
      inspection: { host: 'prices.example.test', path: '/api/pricing?currency=USD' },
    };
    const checkedAt = '2026-12-02T12:00:00Z';
    const fresh = {
      ...target,
      last_run: { checked_at: checkedAt, result: { state: 'fresh', tier: 'shared' } },
    };
    const invalid = {
      ...target,
      last_run: { checked_at: checkedAt, needs_update: true, detail: 'No such cache rule.' },
    };
    let saved: unknown[] = [target];
    api.GET.mockImplementation(async (path) =>
      path === '/v1/apps/{slug}/cache-saved-checks' ? saved : {}
    );
    api.POST.mockImplementationOnce(async () => {
      saved = [fresh];
      return fresh;
    }).mockImplementationOnce(async () => {
      saved = [invalid];
      return invalid;
    });
    api.DELETE.mockImplementation(async () => {
      saved = [];
    });
    mount();
    await user.click(screen.getByRole('button', { name: 'Saved cache checks' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Saved cache checks' }));
    expect(await dialog.findByText('Never run')).toBeInTheDocument();
    expect(
      dialog.getByRole('heading', { name: 'https://prices.example.test/api/pricing?currency=USD' })
    ).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Run check' }));
    expect(await dialog.findByText('Fresh · Shared cache')).toBeInTheDocument();
    expect(
      dialog.getByText('Last checked', { exact: false }).querySelector('time')
    ).toHaveAttribute('datetime', checkedAt);
    expect(api.POST).toHaveBeenCalledExactlyOnceWith(
      '/v1/apps/{slug}/cache-saved-checks/{check_id}/run',
      {
        params: { path: { slug: 'shop', check_id: target.id } },
      }
    );
    await user.click(await dialog.findByRole('button', { name: 'Run check' }));
    expect(await dialog.findByText('Needs update')).toBeInTheDocument();
    expect(dialog.getByText('No such cache rule.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Remove' }));
    expect(await dialog.findByText(/then choose Save this check/)).toBeInTheDocument();
  });

  it('shows gateway coverage and details when checking a saved URL across gateways', async () => {
    const user = userEvent.setup();
    const target = {
      id: 'saved-pricing',
      rule_id: 'pricing',
      inspection: { host: 'prices.example.test', path: '/api/pricing?currency=USD' },
    };
    const checkedAt = '2026-12-02T12:00:00Z';
    const observations = [
      { responded: true, result: { state: 'fresh', tier: 'shared' } },
      { responded: true, result: { state: 'stale', tier: 'local' } },
      { responded: false, result: { state: 'unavailable', reason: 'gateway_unavailable' } },
    ].map((gateway) => ({ ...gateway, checked_at: checkedAt }));
    let saved: unknown[] = [target];
    api.GET.mockImplementation(async (path) =>
      path === '/v1/apps/{slug}/cache-saved-checks' ? saved : {}
    );
    api.POST.mockImplementationOnce(async () => {
      const row = { ...target, last_run: { checked_at: checkedAt, gateways: observations } };
      saved = [row];
      return row;
    });
    mount();
    await user.click(screen.getByRole('button', { name: 'Saved cache checks' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Saved cache checks' }));
    await user.click(await dialog.findByRole('button', { name: 'Check all serving gateways' }));
    expect(await dialog.findByText('1 fresh · 1 stale · 1 unavailable')).toBeInTheDocument();
    expect(dialog.getByText('2 of 3 gateways responded')).toBeInTheDocument();
    await user.click(dialog.getByText('Gateway results'));
    expect(dialog.getByText('Stale · Gateway cache')).toBeVisible();
    expect(dialog.getByText('A gateway could not complete the inspection.')).toBeVisible();
    expect(dialog.getByText('Gateway 2').parentElement?.querySelector('time')).toHaveAttribute(
      'datetime',
      checkedAt
    );
    expect(api.POST).toHaveBeenCalledExactlyOnceWith(
      '/v1/apps/{slug}/cache-saved-checks/{check_id}/run',
      { params: { path: { slug: 'shop', check_id: target.id }, query: { all_gateways: true } } }
    );
  });

  it('saves an expected version and compares it with each cached copy', async () => {
    const user = userEvent.setup();
    const target = {
      id: 'saved-pricing',
      rule_id: 'pricing',
      inspection: { host: 'prices.example.test', path: '/api/pricing?currency=USD' },
    };
    const checkedAt = '2026-12-02T12:00:00Z';
    const observations = [
      { state: 'fresh', tier: 'shared', content_version: 'pricing-42' },
      { state: 'fresh', tier: 'local', content_version: 'pricing-41' },
      { state: 'stale', tier: 'local' },
      { state: 'missing', tier: 'shared' },
    ].map((result) => ({ result, checked_at: checkedAt, responded: true }));
    let saved: {
      expected_content_version?: string;
      last_run?: {
        checked_at: string;
        expected_content_version?: string;
        gateways: typeof observations;
      };
    } & typeof target = target;
    api.GET.mockImplementation(async (path) =>
      path === '/v1/apps/{slug}/cache-saved-checks' ? [saved] : {}
    );
    api.PATCH.mockImplementation(async (_path, { body }) => {
      saved = { ...saved, expected_content_version: body.expected_content_version };
      return saved;
    });
    api.POST.mockImplementationOnce(async () => {
      saved = {
        ...saved,
        last_run: {
          checked_at: checkedAt,
          expected_content_version: saved.expected_content_version,
          gateways: observations,
        },
      };
      return saved;
    });
    mount();
    await user.click(screen.getByRole('button', { name: 'Saved cache checks' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Saved cache checks' }));
    await user.click(await dialog.findByText('Edit expected content version'));
    const edit = dialog.getByRole('textbox', { name: 'Expected content version' });
    await user.click(edit);
    await user.paste('pricing-42');
    await user.click(dialog.getByRole('button', { name: 'Save version' }));
    expect(await dialog.findByText('Expected version', { exact: false })).toBeVisible();
    expect(api.PATCH).toHaveBeenCalledExactlyOnceWith(
      '/v1/apps/{slug}/cache-saved-checks/{check_id}',
      {
        params: { path: { slug: 'shop', check_id: target.id } },
        body: { expected_content_version: 'pricing-42' },
      }
    );
    expect(api.POST).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Check all serving gateways' })).toBeEnabled()
    );
    await user.click(dialog.getByRole('button', { name: 'Check all serving gateways' }));
    expect(
      await dialog.findByText('1 match · 1 version mismatch · 1 version unknown')
    ).toBeVisible();
    expect(dialog.getByText('2 fresh · 1 stale · 1 missing')).toBeVisible();
    await user.click(dialog.getByText('Gateway results'));
    expect(dialog.getByText('Version mismatch')).toBeVisible();
    expect(dialog.getByText('pricing-41')).toBeVisible();
    await user.clear(edit);
    await user.paste('pricing-43');
    await user.click(dialog.getByRole('button', { name: 'Save version' }));
    expect(await dialog.findByText(/Run again to verify/)).toHaveTextContent('pricing-43');
    expect(dialog.getByText(/Checked against/)).toHaveTextContent('pricing-42');
    expect(api.POST).toHaveBeenCalledTimes(1);
  });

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
    expect(catalog.getAllByText('—')).toHaveLength(6);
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
