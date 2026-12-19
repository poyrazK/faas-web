import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { ProductAnalytics } from './product-analytics';

const base = '/v1/projects/{slug}/environments/{environment}/insights/';
const from = '2026-12-12T09:00:00Z';
const until = '2026-12-15T09:00:00Z';
const steps = [
  { event: 'export_started', units: 10, conversion_from_first: 1, conversion_from_previous: 1 },
  {
    event: 'export_completed',
    units: 8,
    conversion_from_first: 0.8,
    conversion_from_previous: 0.8,
  },
];

it('plots calendar buckets and uses the server’s distinct weekly account counts', async () => {
  const environment = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
  const prefix = environment + '/insights/';
  const scope = {
    accountId: 'account',
    organization: 'acme-corp',
    slug: 'api',
    environment: 'stage',
  };
  const path = {
    organization: scope.organization,
    slug: scope.slug,
    environment: scope.environment,
  };
  const response = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (url, options) => {
    if (url === environment + '/cohorts') return response({ cohorts: [] });
    if (url === prefix + 'saved') return response({ insights: [] });
    if (url === prefix + 'event-catalog')
      return response({
        events: [
          { name: 'export_completed', last_seen: '2026-11-10T09:00:00Z' },
          { name: 'export_started', last_seen: '2026-11-09T15:00:00Z' },
        ],
      });
    if (url !== prefix + 'events') throw new Error('Unexpected GET ' + url);
    const { interval, event } = (
      options as { params: { query: { interval: string; event: string } } }
    ).params.query;
    const daily = interval === 'day';
    return response({
      event,
      interval,
      unit: 'customer',
      from: '2026-11-09T12:00:00Z',
      until: daily ? '2026-11-12T12:00:00Z' : '2026-11-30T00:00:00Z',
      points:
        event === 'export_started'
          ? []
          : daily
            ? [
                { start: '2026-11-09T00:00:00Z', events: 3, units: 2, value: 0 },
                { start: '2026-11-11T00:00:00Z', events: 5, units: 2, value: 0 },
              ]
            : [
                { start: '2026-11-09T00:00:00Z', events: 8, units: 3, value: 0 },
                { start: '2026-11-23T00:00:00Z', events: 4, units: 4, value: 0 },
              ],
    });
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductAnalytics scope={scope} view="trends" onReport={vi.fn()} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  expect(await screen.findByRole('img', { name: 'Total events' })).toBeVisible();
  const details = screen.getByText('View trend data');
  await user.click(details);
  const daily = within(screen.getByRole('table', { name: 'Daily event trend data' })).getAllByRole(
    'row'
  );
  expect(within(daily[1]).getByText('Partial')).toBeVisible();
  expect(
    within(daily[2])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['0', '0']);
  expect(within(daily[4]).getByText('Partial')).toBeVisible();

  await user.selectOptions(screen.getByLabelText('Interval'), 'week');
  await user.click(await screen.findByText('View trend data'));
  const weekly = within(
    screen.getByRole('table', { name: 'Weekly event trend data' })
  ).getAllByRole('row');
  expect(weekly).toHaveLength(4);
  expect(
    within(weekly[1])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['8', '3']);
  expect(
    within(weekly[2])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['0', '0']);
  const eventCalls = () => get.mock.calls.filter(([url]) => url === prefix + 'events');
  expect(eventCalls().at(-1)).toEqual([
    prefix + 'events',
    expect.objectContaining({
      params: {
        path,
        query: expect.objectContaining({
          event: 'export_completed',
          interval: 'week',
          unit: 'customer',
          align: 'calendar',
        }),
      },
    }),
  ]);
  const calls = eventCalls().length;
  await user.click(screen.getByRole('button', { name: 'Unique accounts' }));
  expect(screen.getByRole('img', { name: 'Unique accounts' })).toBeVisible();
  expect(eventCalls()).toHaveLength(calls);
  await user.selectOptions(screen.getByLabelText('Event'), 'export_started');
  expect(await screen.findByText('export_started', { selector: 'code' })).toBeVisible();
  expect(screen.queryByRole('img', { name: 'Unique accounts' })).not.toBeInTheDocument();
  vi.restoreAllMocks();
});

it('compares up to five event property values without combining their account counts', async () => {
  const scope = { accountId: 'account', slug: 'api', environment: 'production' };
  const response = (data: unknown) => ({ data, response: new Response() });
  const start = '2026-11-09T00:00:00Z';
  const names = ['csv', 'pdf', 'json', 'html', 'text', 'xml'];
  const get = spyApi('GET').mockImplementation(async (url, options) => {
    if (url === base + 'saved') return response({ insights: [] });
    if (url === base + 'event-catalog')
      return response({ events: [{ name: 'export_completed', last_seen: until }] });
    if (url !== base + 'events') throw new Error('Unexpected GET ' + url);
    const { interval, property } = (
      options as { params: { query: { interval: string; property?: string } } }
    ).params.query;
    return response({
      event: 'export_completed',
      interval,
      unit: 'customer',
      from: start,
      until: '2026-11-16T00:00:00Z',
      points: [{ start, events: 8, units: 3, value: 0 }],
      ...(property
        ? {
            property_series: names.map((value, index) => ({
              value,
              points: [{ start, events: index < 2 ? 2 : 1, units: index < 2 ? 2 : 1, value: 0 }],
            })),
          }
        : { property_keys: ['format', 'plan'] }),
    });
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductAnalytics scope={scope} view="trends" onReport={vi.fn()} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await screen.findByRole('option', { name: 'format' });
  await user.selectOptions(screen.getByLabelText('Break down by'), 'format');
  expect(await screen.findByRole('img', { name: 'Overall, csv, pdf, json' })).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'pdf' })).toBeChecked();
  await user.click(screen.getByRole('checkbox', { name: 'html' }));
  await user.click(screen.getByRole('checkbox', { name: 'text' }));
  expect(screen.getByRole('checkbox', { name: 'xml' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: 'text' }));
  expect(screen.getByRole('checkbox', { name: 'xml' })).toBeEnabled();
  await user.click(screen.getByRole('checkbox', { name: 'xml' }));
  await user.selectOptions(screen.getByLabelText('Interval'), 'week');
  await user.click(screen.getByRole('button', { name: 'Unique accounts' }));
  await user.click(await screen.findByText('View trend data'));
  const table = screen.getByRole('table', { name: 'Weekly event trend data for unique accounts' });
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
  ).toEqual(['Week starting', 'Overall', 'csv', 'pdf', 'json', 'html', 'xml']);
  expect(
    within(table)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['3', '2', '2', '1', '1', '1']);
  expect(get).toHaveBeenCalledWith(
    base + 'events',
    expect.objectContaining({
      params: {
        path: { slug: 'api', environment: 'production' },
        query: expect.objectContaining({ interval: 'week', property: 'format', unit: 'customer' }),
      },
    })
  );
  vi.restoreAllMocks();
});

it('saves a weekly trend and reruns the exact choices each time it opens', async () => {
  const scope = { accountId: 'account', slug: 'api', environment: 'staging' };
  const path = { slug: scope.slug, environment: scope.environment };
  const response = (data: unknown) => ({ data, response: new Response() });
  const start = '2026-11-09T00:00:00Z';
  const event = 'export_completed';
  let saved: object | undefined;
  let csvAccounts = 2;
  const get = spyApi('GET').mockImplementation(async (url, options) => {
    if (url === base + 'event-catalog')
      return response({ events: [{ name: event, last_seen: until }] });
    if (url === base + 'saved') return response({ insights: saved ? [saved] : [] });
    if (url !== base + 'events') throw new Error('Unexpected GET ' + url);
    const {
      interval,
      property,
      property_value: requested,
    } = (
      options as {
        params: { query: { interval: string; property?: string; property_value?: string[] } };
      }
    ).params.query;
    const point = (units: number) => ({ start, events: units * 2, units, value: 0 });
    const series = [
      { value: 'pdf', points: [point(2)] },
      ...(csvAccounts === 2 || requested?.includes('csv')
        ? [{ value: 'csv', points: [point(csvAccounts)] }]
        : []),
      ...(csvAccounts === 2 ? [{ value: '', points: [point(1)] }] : []),
    ];
    return response({
      event,
      interval,
      unit: 'customer',
      from: start,
      until: '2026-11-16T00:00:00Z',
      points: [point(10)],
      ...(property ? { property_series: series } : { property_keys: ['format'] }),
    });
  });
  const post = spyApi('POST').mockImplementation(async (url, options) => {
    if (url !== base + 'saved') throw new Error('Unexpected POST ' + url);
    saved = (options as { body: object }).body;
    csvAccounts = 4;
    return response(saved);
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  function Screen() {
    const [reportKey, setReport] = useState<string>();
    return (
      <ProductAnalytics scope={scope} view="trends" reportKey={reportKey} onReport={setReport} />
    );
  }
  render(
    <QueryClientProvider client={client}>
      <Screen />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await screen.findByRole('option', { name: 'format' });
  await user.selectOptions(screen.getByLabelText('Interval'), 'week');
  await user.selectOptions(screen.getByLabelText('Lookback'), '7');
  await user.selectOptions(screen.getByLabelText('Break down by'), 'format');
  await user.click(await screen.findByRole('checkbox', { name: 'pdf' }));
  await user.click(screen.getByRole('button', { name: 'Unique accounts' }));
  await user.type(await screen.findByLabelText('Report name'), 'Weekly export adoption');
  await user.click(screen.getByRole('button', { name: 'Save report' }));

  const key = 'events-weekly-export-adoption';
  expect(post).toHaveBeenCalledWith(
    base + 'saved',
    expect.objectContaining({
      params: { path },
      body: {
        key,
        kind: 'events',
        name: 'Weekly export adoption',
        range_days: 7,
        events: {
          event,
          interval: 'week',
          trend: { metric: 'units', property: 'format', values: ['csv', ''] },
        },
      },
    })
  );
  expect(await screen.findByRole('heading', { name: 'Weekly export adoption' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy: saved trend report link' })).toBeVisible();
  expect(screen.getByLabelText('Event')).toHaveValue(event);
  expect(screen.getByLabelText('Interval')).toHaveValue('week');
  expect(screen.getByLabelText('Lookback')).toHaveValue('7');
  expect(screen.getByLabelText('Break down by')).toHaveValue('format');
  expect(screen.getByRole('checkbox', { name: 'csv' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Empty value' })).toBeChecked();
  await user.click(await screen.findByText('View trend data'));
  const cells = () =>
    within(screen.getByRole('table', { name: 'Weekly event trend data for unique accounts' }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
  await waitFor(() => expect(cells()).toEqual(['10', '4', '0']));

  csvAccounts = 6;
  get.mockClear();
  await user.click(screen.getByRole('button', { name: 'New trend report' }));
  await user.selectOptions(screen.getByLabelText('Open a trend report'), key);
  await user.click(await screen.findByText('View trend data'));
  await waitFor(() => expect(cells()).toEqual(['10', '6', '0']));
  expect(get).toHaveBeenCalledWith(
    base + 'events',
    expect.objectContaining({
      params: {
        path,
        query: expect.objectContaining({
          event,
          interval: 'week',
          align: 'calendar',
          property: 'format',
          property_value: ['csv', ''],
        }),
      },
    })
  );
  vi.restoreAllMocks();
});

it('drills into the exact partial trend period and a literal property value', async () => {
  const scope = {
    accountId: 'account',
    organization: 'acme-corp',
    slug: 'api',
    environment: 'stage',
  };
  const path = {
    organization: scope.organization,
    slug: scope.slug,
    environment: scope.environment,
  };
  const prefix = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
  const from = '2026-11-10T12:00:00.123456Z';
  const boundary = '2026-11-16T00:00:00.000Z';
  const until = '2026-11-19T15:00:00.654321Z';
  const firstWeek = '2026-11-09T00:00:00Z';
  const customer = '51fdb52a-7339-48b1-8dbc-7f488a859297';
  const event = 'export_completed';
  const response = (data: unknown) => ({ data, response: new Response() });
  spyApi('GET').mockImplementation(async (url, options) => {
    if (url === prefix + 'saved') return response({ insights: [] });
    if (url === prefix + 'event-catalog')
      return response({ events: [{ name: event, last_seen: until }] });
    if (url !== prefix + 'events') throw new Error('Unexpected GET ' + url);
    const { interval, property } = (
      options as { params: { query: { interval: string; property?: string } } }
    ).params.query;
    return response({
      event,
      interval,
      unit: 'customer',
      from,
      until,
      points: [
        {
          start: interval === 'week' ? firstWeek : '2026-11-10T00:00:00Z',
          events: 6,
          units: 3,
          value: 0,
        },
        { start: boundary, events: 4, units: 2, value: 0 },
      ],
      ...(property
        ? {
            property_series: [
              { value: 'csv', points: [{ start: boundary, events: 4, units: 2, value: 0 }] },
              { value: '', points: [{ start: firstWeek, events: 1, units: 1, value: 0 }] },
            ],
          }
        : { property_keys: ['format'] }),
    });
  });
  const post = spyApi('POST').mockImplementation(async (url, options) => {
    if (url !== prefix + 'events/accounts') throw new Error('Unexpected POST ' + url);
    const { body } = options as {
      body: {
        from: string;
        until: string;
        after?: string;
        where?: { format: string };
      };
    };
    const account = (customer_id: string, name: string, events: number) => ({
      customer_id,
      name,
      events,
      first_at: body.from,
      last_at: body.from,
    });
    const second = '67c4d712-fd92-4108-8370-4f78dab16bd6';
    if (body.where)
      return response({
        from: body.from,
        until: body.until,
        total: body.where.format === '' ? 1 : 2,
        events: body.where.format === '' ? 1 : 4,
        accounts:
          body.where.format === ''
            ? [account(customer, 'Empty format account', 1)]
            : [account(customer, 'CSV account', 3), account(second, 'Another CSV account', 1)],
      });
    return response({
      from: body.from,
      until: body.until,
      total: 3,
      events: 6,
      accounts: body.after
        ? [
            account(second, 'Next account', 2),
            account('d05393b7-c7af-4281-9549-ad9c681bf34a', 'Last account', 1),
          ]
        : [account(customer, 'First account', 3)],
      ...(body.after ? {} : { next_cursor: customer }),
    });
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductAnalytics scope={scope} view="trends" onReport={vi.fn()} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await screen.findByRole('option', { name: 'format' });
  await user.selectOptions(screen.getByLabelText('Interval'), 'week');
  await user.selectOptions(screen.getByLabelText('Break down by'), 'format');
  const chart = await screen.findByRole('group', { name: /Explore Overall.*Enter picks a week/ });
  chart.focus();
  await user.keyboard('{Home}{Enter}');

  const drawer = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
  const overall = { event, from, until: boundary };
  await waitFor(() => expect(within(drawer).getByText('First account')).toBeVisible());
  expect(within(drawer).getByText('3 events')).toBeVisible();
  expect(within(drawer).getByText('Last event')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    prefix + 'events/accounts',
    expect.objectContaining({
      params: { path },
      body: overall,
    })
  );
  await user.click(within(drawer).getByRole('button', { name: 'Load more accounts' }));
  expect(await within(drawer).findByText('Next account')).toBeVisible();
  expect(post).toHaveBeenLastCalledWith(
    prefix + 'events/accounts',
    expect.objectContaining({
      body: { ...overall, after: customer },
    })
  );
  await user.selectOptions(within(drawer).getByLabelText('Series'), 'value:');
  expect(await within(drawer).findByText('Empty format account')).toBeVisible();
  expect(post).toHaveBeenLastCalledWith(
    prefix + 'events/accounts',
    expect.objectContaining({
      body: { ...overall, where: { format: '' } },
    })
  );
  await user.keyboard('{Escape}');
  await waitFor(() => expect(drawer).not.toBeInTheDocument());

  vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
  fireEvent.click(chart, { clientX: 95 });
  const lastWeek = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
  await waitFor(() =>
    expect(post).toHaveBeenLastCalledWith(
      prefix + 'events/accounts',
      expect.objectContaining({ body: { event, from: boundary, until } })
    )
  );
  await user.keyboard('{Escape}');
  await waitFor(() => expect(lastWeek).not.toBeInTheDocument());

  await user.click(screen.getByText('View trend data'));
  const table = screen.getByRole('table', { name: 'Weekly event trend data for total events' });
  const secondPeriod = within(table).getAllByRole('row')[2];
  await user.click(within(secondPeriod).getByRole('button', { name: /^View csv accounts/ }));
  const csvDrawer = await screen.findByRole('dialog', { name: /Accounts · Week of/ });
  await waitFor(() => expect(within(csvDrawer).getByText('CSV account')).toBeVisible());
  expect(post).toHaveBeenLastCalledWith(
    prefix + 'events/accounts',
    expect.objectContaining({
      body: { event, from: boundary, until, where: { format: 'csv' } },
    })
  );
  vi.restoreAllMocks();
});

it('discovers events and saves a flag comparison that uses the available request window', async () => {
  const saved: unknown[] = [];
  const response = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (path) => {
    if (path === base + 'event-catalog')
      return response({
        from,
        until,
        events: steps.map(({ event }) => ({ name: event, last_seen: until })),
      });
    if (path === base + 'saved') return response({ insights: [...saved] });
    if (path === base + 'saved/{key}/alert-history') return response({ entries: [] });
    if (path === base + 'requests')
      return response({
        from,
        until,
        flag: 'export-flow',
        variants: [
          { value: 'new', requests: 100, server_errors: 2, server_error_rate: 0.02, p95_ms: 170 },
        ],
      });
    return response({ flags: [{ key: 'export-flow' }] });
  });
  const post = spyApi('POST').mockImplementation(async (path, init) => {
    if (path === base + 'funnel')
      return response({
        from,
        until,
        unit: 'customer',
        by: 'flag:export-flow',
        steps,
        breakdowns: [{ value: 'new', steps }],
        truncated: false,
      });
    if (path === base + 'saved') {
      const report = (init as { body: object }).body;
      saved.push(report);
      return response(report);
    }
    throw new Error('Unexpected POST');
  });
  const scope = { accountId: 'account', slug: 'api', environment: 'production' };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Screen() {
    const [reportKey, setReport] = useState<string>();
    return <ProductAnalytics scope={scope} reportKey={reportKey} onReport={setReport} />;
  }
  render(
    <QueryClientProvider client={client}>
      <Screen />
    </QueryClientProvider>
  );
  const user = userEvent.setup();

  const events = await screen.findByRole('region', { name: 'Recent events' });
  expect(within(events).getByText('export_started')).toBeVisible();
  await user.type(screen.getByLabelText('Step 1 event'), 'export_started');
  await user.type(screen.getByLabelText('Step 2 event'), 'export_completed');
  await user.type(screen.getByLabelText('Feature flag (optional)'), 'export-flow');
  await user.click(screen.getByRole('button', { name: 'Run funnel' }));

  const table = await screen.findByRole('table', {
    name: 'Conversion and request health by variant',
  });
  const variant = within(table).getByRole('row', { name: /new/ });
  for (const value of ['80%', '2%', '170 ms'])
    expect(within(variant).getByText(value)).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    base + 'requests',
    expect.objectContaining({
      params: {
        path: { slug: 'api', environment: 'production' },
        query: expect.objectContaining({ flag: 'export-flow' }),
      },
    })
  );
  expect(post).toHaveBeenCalledWith(
    base + 'funnel',
    expect.objectContaining({
      body: expect.objectContaining({ from, until, by: 'flag:export-flow' }),
    })
  );

  await user.type(await screen.findByLabelText('Report name'), 'Export completion');
  await user.click(screen.getByRole('button', { name: 'Save report' }));
  expect(await screen.findByRole('heading', { name: 'Export completion' })).toBeVisible();
  expect(screen.getByLabelText('Open a funnel')).toHaveValue('funnel-export-completion');
  expect(post).toHaveBeenCalledWith(
    base + 'saved',
    expect.objectContaining({
      body: expect.objectContaining({
        key: 'funnel-export-completion',
        range_days: 7,
        funnel: {
          window: '24h',
          unit: 'customer',
          by: 'flag:export-flow',
          steps: [{ event: 'export_started' }, { event: 'export_completed' }],
        },
      }),
    })
  );
  vi.restoreAllMocks();
});

it('runs and saves retention with completed zero-return periods distinct from pending periods', async () => {
  const saved: unknown[] = [];
  const cohortId = '51fdb52a-7339-48b1-8dbc-7f488a859297';
  const response = (data: unknown) => ({ data, response: new Response() });
  spyApi('GET').mockImplementation(async (path) => {
    if (path === base + 'event-catalog') return response({ from, until, events: [] });
    if (path === base + 'saved') return response({ insights: [...saved] });
    if (path === base + 'saved-cohorts')
      return response({
        cohorts: [
          {
            id: cohortId,
            name: 'Checkout help',
            accounts: 10,
            captured_at: until,
            source: {
              funnel: { steps: [{ event: 'checkout' }, { event: 'paid' }], from, until },
              funnel_name: 'Checkout funnel',
              step: 1,
              event: 'opened_help',
            },
          },
        ],
      });
    return response({ flags: [{ key: 'client-api' }] });
  });
  const overall = { units: 8, eligible: [5], returned: [0], rates: [0] };
  const post = spyApi('POST').mockImplementation(async (path, init) => {
    if (path === base + 'retention')
      return response({
        from: '2026-11-15T09:00:00Z',
        until,
        unit: 'customer',
        period: 'week',
        periods: 4,
        overall,
        cohorts: [
          { ...overall, units: 5, start: '2026-11-30T00:00:00Z' },
          { units: 3, eligible: [], returned: [], rates: [], start: '2026-12-14T00:00:00Z' },
        ],
        truncated: false,
      });
    if (path === base + 'saved') {
      const report = (init as { body: object }).body;
      saved.push(report);
      return response(report);
    }
    throw new Error('Unexpected POST');
  });
  const scope = { accountId: 'account', slug: 'api', environment: 'production' };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Screen() {
    const [reportKey, setReport] = useState<string>();
    return (
      <ProductAnalytics view="retention" scope={scope} reportKey={reportKey} onReport={setReport} />
    );
  }
  render(
    <QueryClientProvider client={client}>
      <Screen />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('First event'), 'first_api_request');
  await user.type(screen.getByLabelText('Return event'), 'successful_api_request');
  await user.selectOptions(screen.getByLabelText('Lookback'), '60');
  await screen.findByRole('option', { name: 'Checkout help' });
  await user.selectOptions(screen.getByLabelText('Account cohort'), cohortId);
  expect(screen.getByText(/10 accounts captured on/)).toBeVisible();
  expect(screen.getByText(/Funnel “Checkout funnel”/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Run retention' }));

  const table = await screen.findByRole('table', { name: 'Retention by cohort' });
  const total = within(table).getByRole('row', { name: /All cohorts/ });
  expect(within(total).getByText('0%')).toBeVisible();
  expect(within(total).getByText('0 of 5')).toBeVisible();
  const newest = within(table).getAllByRole('row')[2];
  expect(within(newest).getByText('3')).toBeVisible();
  expect(within(newest).getAllByText('Pending')).toHaveLength(4);
  expect(within(newest).queryByRole('button')).not.toBeInTheDocument();
  expect(within(newest).queryByText('0%')).not.toBeInTheDocument();

  const query = {
    unit: 'customer',
    cohort_id: cohortId,
    period: 'week',
    periods: 4,
    start: { event: 'first_api_request' },
    return: { event: 'successful_api_request' },
  };
  expect(post).toHaveBeenCalledWith(
    base + 'retention',
    expect.objectContaining({
      params: { path: { slug: 'api', environment: 'production' } },
      body: expect.objectContaining({
        ...query,
        from: expect.any(String),
        until: expect.any(String),
      }),
    })
  );

  await user.type(await screen.findByLabelText('Report name'), 'API activation retention');
  expect(screen.getByText('Saved reports will use the available 30-day lookback.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Save report' }));
  expect(await screen.findByRole('heading', { name: 'API activation retention' })).toBeVisible();
  expect(screen.getByLabelText('Open a retention report')).toHaveValue(
    'retention-api-activation-retention'
  );
  expect(post).toHaveBeenCalledWith(
    base + 'saved',
    expect.objectContaining({
      body: {
        key: 'retention-api-activation-retention',
        name: 'API activation retention',
        kind: 'retention',
        range_days: 30,
        retention: query,
      },
    })
  );
  vi.restoreAllMocks();
});

it('shows matched funnel timing and pages through the slowest accounts using the displayed filters', async () => {
  const scope = {
    accountId: 'account',
    slug: 'api',
    environment: 'stage',
    organization: 'example-co',
  };
  const orgPrefix = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
  const funnel = {
    unit: 'customer',
    window: '24h',
    by: 'flag:export-flow',
    steps: [{ event: 'export_started', where: { plan: 'pro' } }, { event: 'export_completed' }],
  };
  const response = (data: unknown) => ({ data, response: new Response() });
  spyApi('GET').mockImplementation(async (path) => {
    if (path === orgPrefix + 'event-catalog') return response({ events: [] });
    if (path === orgPrefix + 'saved')
      return response({
        insights: [
          {
            key: 'launch',
            name: 'Export launch',
            range_days: 7,
            kind: 'funnel',
            funnel,
          },
        ],
      });
    if (path === orgPrefix + 'saved/{key}/alert-history') return response({ entries: [] });
    if (path === orgPrefix + 'requests')
      return response({ flag: 'export-flow', from, until, variants: [] });
    return response({ flags: [] });
  });
  const alpha = '11111111-1111-1111-1111-111111111111';
  const beta = '22222222-2222-2222-2222-222222222222';
  const gamma = '33333333-3333-3333-3333-333333333333';
  const timingCursor = 'next-timing-page';
  const account = (id: string, name: string, completed = false) => ({
    customer_id: id,
    name,
    window_ends_at: '2026-12-16T08:00:00Z',
    breakdown: 'new',
    events: [
      { step: 1, event: 'export_started', at: '2026-12-15T08:00:00Z' },
      ...(completed
        ? [
            {
              step: 2,
              event: 'export_completed',
              at: id === beta ? '2026-12-15T08:10:00Z' : '2026-12-15T08:04:00Z',
            },
          ]
        : []),
    ],
  });
  const post = spyApi('POST').mockImplementation(async (path, init) => {
    if (path === orgPrefix + 'funnel')
      return response({
        from,
        until,
        unit: 'customer',
        by: funnel.by,
        window: funnel.window,
        truncated: false,
        steps: [
          { ...steps[0], units: 4 },
          {
            ...steps[1],
            units: 2,
            conversion_from_first: 0.5,
            conversion_from_previous: 0.5,
            timing: { samples: 2, p50_ms: 420_000, p90_ms: 600_000 },
          },
        ],
      });
    if (path === orgPrefix + 'funnel/accounts') {
      const { body } = init as { body: { outcome: string; after?: string; sort?: string } };
      if (body.sort === 'slowest') {
        return response({
          from,
          until,
          as_of: until,
          total: 2,
          truncated: false,
          ...(body.after
            ? { accounts: [{ ...account(gamma, 'Gamma', true), elapsed_ms: 240_000 }] }
            : {
                accounts: [{ ...account(beta, 'Beta', true), elapsed_ms: 600_000 }],
                next_cursor: timingCursor,
              }),
        });
      }
      return response({
        from,
        until,
        as_of: until,
        truncated: false,
        ...(body.outcome === 'reached'
          ? { total: 2, accounts: [account(beta, 'Beta', true), account(gamma, 'Gamma', true)] }
          : body.after
            ? { total: 2, accounts: [account(beta, 'Beta')] }
            : { total: 2, accounts: [account(alpha, 'Alpha')], next_cursor: alpha }),
      });
    }
    throw new Error('Unexpected POST');
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProductAnalytics scope={scope} reportKey="launch" onReport={vi.fn()} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', {
      name: 'View accounts missing export_completed after step 1',
    })
  );
  const drawer = await screen.findByRole('dialog', { name: 'Accounts missing export_completed' });
  await user.click(await within(drawer).findByText('Alpha'));
  expect(within(drawer).getByRole('list', { name: 'Matched events for Alpha' })).toHaveTextContent(
    'export_started'
  );
  await waitFor(() => expect(within(drawer).getByText('Window open')).toBeVisible());

  const expected = {
    funnel: { ...funnel, from, until },
    step: 1,
    outcome: 'missing_next',
  };
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'funnel/accounts',
    expect.objectContaining({
      params: { path: { organization: 'example-co', slug: 'api', environment: 'stage' } },
      body: expected,
    })
  );
  await user.click(within(drawer).getByRole('button', { name: 'Load more accounts' }));
  expect(await within(drawer).findByText('Beta')).toBeVisible();
  expect(within(drawer).getByText('2 of 2 accounts')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'funnel/accounts',
    expect.objectContaining({
      body: { ...expected, after: alpha },
    })
  );

  await user.keyboard('{Escape}');
  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  await user.click(
    screen.getByRole('button', { name: 'View accounts that reached export_completed, step 2' })
  );
  const reached = await screen.findByRole('dialog', {
    name: 'Accounts that reached export_completed',
  });
  await user.click(await within(reached).findByText('Beta'));
  expect(within(reached).getByRole('list', { name: 'Matched events for Beta' })).toHaveTextContent(
    'export_completed'
  );
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'funnel/accounts',
    expect.objectContaining({
      body: { ...expected, step: 2, outcome: 'reached' },
    })
  );
  await user.keyboard('{Escape}');
  await waitFor(() => expect(reached).not.toBeInTheDocument());
  expect(screen.getByText('7 min')).toBeVisible();
  expect(screen.getByText('10 min')).toBeVisible();
  await user.click(
    screen.getByRole('button', {
      name: 'View slowest accounts from export_started to export_completed, step 2',
    })
  );
  const slowest = await screen.findByRole('dialog', {
    name: 'Slowest accounts reaching export_completed',
  });
  await user.click(await within(slowest).findByText('Beta'));
  await waitFor(() => expect(within(slowest).getByText('10 min')).toBeVisible());
  expect(within(slowest).getByRole('list', { name: 'Matched events for Beta' })).toHaveTextContent(
    'export_completed'
  );
  const sorted = { ...expected, step: 2, outcome: 'reached', sort: 'slowest' };
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'funnel/accounts',
    expect.objectContaining({ body: sorted })
  );
  await user.click(within(slowest).getByRole('button', { name: 'Load more accounts' }));
  expect(await within(slowest).findByText('Gamma')).toBeVisible();
  expect(within(slowest).getByText('4 min')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'funnel/accounts',
    expect.objectContaining({ body: { ...sorted, after: timingCursor } })
  );
  vi.restoreAllMocks();
});

it('opens completed retention cells with the same cohort, return period and report filters', async () => {
  const scope = {
    accountId: 'account',
    slug: 'api',
    environment: 'stage',
    organization: 'example-co',
  };
  const orgPrefix = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
  const cohortStart = '2026-11-30T00:00:00Z';
  const query = {
    unit: 'customer',
    period: 'week',
    periods: 2,
    by: 'flag:checkout',
    start: { event: 'signup', where: { plan: 'pro' } },
    return: { event: 'activated' },
  };
  const response = (data: unknown) => ({ data, response: new Response() });
  spyApi('GET').mockImplementation(async (path) => {
    if (path === orgPrefix + 'event-catalog') return response({ events: [] });
    if (path === orgPrefix + 'saved')
      return response({
        insights: [
          {
            key: 'cohorts',
            kind: 'retention',
            name: 'Cohorts report',
            range_days: 28,
            retention: query,
          },
        ],
      });
    return response({ flags: [] });
  });
  const combined = { units: 2, eligible: [2], returned: [1], rates: [0.5] };
  const post = spyApi('POST').mockImplementation(async (path, init) => {
    if (path === orgPrefix + 'retention')
      return response({
        from,
        until,
        unit: 'customer',
        period: 'week',
        periods: 2,
        by: query.by,
        cohorts: [{ start: cohortStart, ...combined }],
        overall: combined,
        breakdowns: [{ value: 'new', ...combined }],
        truncated: false,
      });
    if (path === orgPrefix + 'retention/accounts') {
      const body = (init as { body: { outcome: string } }).body;
      const returned = body.outcome === 'returned';
      return response({
        from,
        until,
        eligible: 2,
        returned: 1,
        truncated: false,
        accounts: [
          {
            customer_id: returned ? 'returned-account' : 'missed-account',
            name: returned ? 'Acme Returned' : 'Acme Missed',
            first_at: '2026-12-01T00:00:00Z',
            period_from: '2026-12-07T00:00:00Z',
            period_until: '2026-12-14T00:00:00Z',
            ...(returned ? { return_at: '2026-12-09T12:00:00Z' } : {}),
          },
        ],
      });
    }
    throw new Error('Unexpected POST');
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProductAnalytics view="retention" scope={scope} reportKey="cohorts" onReport={vi.fn()} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  const table = await screen.findByRole('table', { name: 'Retention by cohort' });
  const cohort = within(table).getAllByRole('row')[2];
  await user.click(within(cohort).getByRole('button', { name: /View accounts.*week 1/ }));
  const drawer = await screen.findByRole('dialog', { name: /Week 1/ });
  expect(within(drawer).getByRole('button', { name: 'Returned (1)' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await user.click(await within(drawer).findByText('Acme Returned'));
  await waitFor(() => expect(within(drawer).getByText('signup')).toBeVisible());
  expect(within(drawer).getByText('activated')).toBeVisible();
  expect(within(drawer).getByText('Return window')).toBeVisible();

  const expected = { retention: { ...query, from, until }, period: 1, cohort_start: cohortStart };
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'retention/accounts',
    expect.objectContaining({
      params: { path: { organization: 'example-co', slug: 'api', environment: 'stage' } },
      body: { ...expected, outcome: 'returned' },
    })
  );

  await user.click(within(drawer).getByRole('button', { name: 'Missed (1)' }));
  await user.click(await within(drawer).findByText('Acme Missed'));
  expect(within(drawer).getByText('Missed return window')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'retention/accounts',
    expect.objectContaining({
      body: { ...expected, outcome: 'missed' },
    })
  );

  await user.keyboard('{Escape}');
  const variants = screen.getByRole('table', { name: 'Retention by flag variant' });
  await user.click(within(variants).getByRole('button', { name: 'View accounts for new, week 1' }));
  const variantDrawer = screen.getByRole('dialog', { name: 'new · Week 1' });
  await waitFor(() => expect(within(variantDrawer).getByText('Acme Returned')).toBeVisible());
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'retention/accounts',
    expect.objectContaining({
      body: {
        retention: { ...query, from, until },
        period: 1,
        breakdown: 'new',
        outcome: 'returned',
      },
    })
  );
  vi.restoreAllMocks();
});

it('compares two saved cohorts and drills into each group using the shared report cutoff', async () => {
  const scope = {
    accountId: 'account',
    slug: 'api',
    environment: 'stage',
    organization: 'example-co',
  };
  const path = { organization: 'example-co', slug: 'api', environment: 'stage' };
  const orgPrefix = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
  const primaryId = '51fdb52a-7339-48b1-8dbc-7f488a859297';
  const baselineId = '67c4d712-fd92-4108-8370-4f78dab16bd6';
  const asOf = '2026-12-15T09:00:00.123456Z';
  const query = {
    unit: 'customer',
    period: 'week',
    periods: 3,
    start: { event: 'checkout', where: { plan: 'pro' } },
    return: { event: 'paid' },
  };
  const primary = { units: 5, eligible: [4, 2], returned: [3, 0], rates: [0.75, 0] };
  const baseline = { units: 3, eligible: [2, 1], returned: [1, 1], rates: [0.5, 1] };
  const body = (data: unknown) => ({ data, response: new Response() });
  const source = { funnel: { steps: [{ event: 'checkout' }, { event: 'paid' }] }, step: 1 };
  spyApi('GET').mockImplementation(async (url) => {
    if (url === orgPrefix + 'event-catalog') return body({ events: [] });
    if (url === orgPrefix + 'saved')
      return body({
        insights: [
          {
            key: 'checkout',
            kind: 'retention',
            name: 'Checkout retention',
            range_days: 30,
            retention: { ...query, cohort_id: primaryId, by: 'flag:checkout' },
          },
        ],
      });
    if (url === orgPrefix + 'saved-cohorts')
      return body({
        cohorts: [
          {
            id: primaryId,
            name: 'Opened help',
            accounts: 5,
            captured_at: from,
            source: { ...source, event: 'help' },
          },
          {
            id: baselineId,
            name: 'No follow-up',
            accounts: 3,
            captured_at: from,
            source: { ...source, event: '' },
          },
        ],
      });
    return body({ flags: [] });
  });
  const post = spyApi('POST').mockImplementation(async (url, init) => {
    if (url === orgPrefix + 'retention')
      return body({ ...query, from, until, overall: primary, cohorts: [], truncated: false });
    if (url === orgPrefix + 'retention/compare')
      return body({
        from,
        until,
        as_of: asOf,
        period: 'week',
        periods: 3,
        primary,
        baseline,
        truncated: false,
      });
    if (url === orgPrefix + 'retention/accounts') {
      const request = (init as { body: { retention: { cohort_id: string } } }).body;
      const isPrimary = request.retention.cohort_id === primaryId;
      const group = isPrimary ? primary : baseline;
      return body({
        from,
        until,
        eligible: group.eligible[0],
        returned: group.returned[0],
        accounts: [],
        truncated: false,
      });
    }
    throw new Error('Unexpected POST ' + url);
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductAnalytics view="retention" scope={scope} reportKey="checkout" onReport={vi.fn()} />
    </QueryClientProvider>
  );

  const user = userEvent.setup();
  const selector = await screen.findByLabelText('Compare with');
  expect(within(selector).queryByRole('option', { name: 'Opened help' })).not.toBeInTheDocument();
  await user.selectOptions(selector, baselineId);
  await user.click(screen.getByRole('button', { name: 'Compare retention' }));
  const table = await screen.findByRole('table', { name: 'Account cohort retention comparison' });
  const week1 = within(table).getByRole('row', { name: /Week 1/ });
  expect(within(week1).getByText('75%')).toBeVisible();
  expect(within(week1).getByText('3 of 4')).toBeVisible();
  expect(within(week1).getByText('50%')).toBeVisible();
  expect(within(week1).getByText('1 of 2')).toBeVisible();
  expect(within(week1).getByText('+25 pp')).toBeVisible();
  const week2 = within(table).getByRole('row', { name: /Week 2/ });
  expect(within(week2).getByText('0%')).toBeVisible();
  expect(within(week2).getByText('-100 pp')).toBeVisible();
  const week3 = within(table).getByRole('row', { name: /Week 3/ });
  expect(within(week3).getAllByText('Pending')).toHaveLength(2);
  expect(within(week3).getByLabelText('Gap unavailable')).toBeVisible();
  expect(within(week3).queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save report' })).not.toBeInTheDocument();
  expect(post).toHaveBeenCalledWith(
    orgPrefix + 'retention/compare',
    expect.objectContaining({
      params: { path },
      body: {
        baseline_cohort_id: baselineId,
        retention: {
          ...query,
          cohort_id: primaryId,
          from: expect.any(String),
          until: expect.any(String),
        },
      },
    })
  );

  for (const [name, id, returned] of [
    ['Opened help', primaryId, 3],
    ['No follow-up', baselineId, 1],
  ] as const) {
    await user.click(
      within(week1).getByRole('button', { name: new RegExp('View accounts for ' + name) })
    );
    const drawer = await screen.findByRole('dialog', { name: name + ' · Week 1' });
    await waitFor(() =>
      expect(within(drawer).getByRole('button', { name: `Returned (${returned})` })).toBeVisible()
    );
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        orgPrefix + 'retention/accounts',
        expect.objectContaining({
          params: { path },
          body: {
            retention: { ...query, cohort_id: id, from, until },
            period: 1,
            as_of: asOf,
            outcome: 'returned',
          },
        })
      )
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toBeInTheDocument());
  }

  await user.selectOptions(screen.getByLabelText('Account cohort'), baselineId);
  expect(screen.getByLabelText('Compare with')).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Run retention' })).toBeEnabled();
  vi.restoreAllMocks();
});
