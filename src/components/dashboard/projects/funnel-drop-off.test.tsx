import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { spyApi } from '@/test/api';
import type { FunnelResult } from '@/lib/api/product-analytics';
import { FunnelResults } from './funnel-results';

it('explores ranked drop-off paths and opens matching accounts within the funnel window', async () => {
  const scope = { accountId: 'acct', organization: 'team', slug: 'api', environment: 'staging' };
  const path =
    '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/funnel/drop-off';
  const cohortsPath =
    '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/saved-cohorts';
  const from = '2026-12-14T12:00:00Z';
  const until = '2026-12-15T12:00:00Z';
  const funnel = { window: '1h', steps: [{ event: 'checkout' }, { event: 'paid' }] };
  const result: FunnelResult = {
    from,
    until,
    unit: 'customer',
    window: '1h',
    truncated: false,
    steps: [
      { event: 'checkout', units: 7, conversion_from_first: 1, conversion_from_previous: 1 },
      { event: 'paid', units: 3, conversion_from_first: 3 / 7, conversion_from_previous: 3 / 7 },
    ],
  };
  const summary = {
    from,
    until,
    total: 3,
    open_windows: 1,
    truncated: false,
    paths: [
      { event: 'opened_help', accounts: 2 },
      { event: '', accounts: 1 },
    ],
  };
  const post = spyApi('POST').mockImplementation(async (url, options) => {
    if (url === cohortsPath)
      return {
        data: {
          ...(options as { body: object }).body,
          id: '51fdb52a-7339-48b1-8dbc-7f488a859297',
          accounts: 2,
          captured_at: until,
        },
        response: new Response(),
      };
    if (url !== path) throw new Error('Unexpected POST ' + url);
    const { accounts_for: event } = (options as { body: { accounts_for?: string } }).body;
    return {
      data: {
        ...summary,
        account_page:
          event === undefined
            ? undefined
            : {
                from,
                until,
                as_of: until,
                total: 2,
                truncated: false,
                accounts: [
                  {
                    customer_id: '67c4d712-fd92-4108-8370-4f78dab16bd6',
                    name: 'Example account',
                    window_ends_at: '2026-12-14T13:00:00Z',
                    events: [{ event: 'checkout', step: 1, at: from }],
                    next_event: { event: 'opened_help', at: '2026-12-14T12:30:00Z' },
                  },
                ],
              },
      },
      response: new Response(),
    };
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FunnelResults
        scope={scope}
        funnel={funnel}
        funnelName="Checkout funnel"
        data={result}
        requestedFrom={from}
      />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Explore drop-off after checkout, step 1' }));
  const drawer = await screen.findByRole('dialog', { name: 'Drop-off after checkout' });
  const table = await within(drawer).findByRole('table', {
    name: 'First subsequent event for 3 accounts',
  });
  expect(within(table).getByText('No further events recorded')).toBeVisible();
  expect(within(drawer).getByText('1 account still had an open conversion window.')).toBeVisible();
  const opts = {
    params: { path: { organization: 'team', slug: 'api', environment: 'staging' } },
    body: { funnel: { ...funnel, from, until }, step: 1 },
  };
  expect(post).toHaveBeenCalledWith(path, expect.objectContaining(opts));
  await user.click(within(table).getByRole('button', { name: 'View accounts for opened_help' }));
  await waitFor(() => expect(within(drawer).getByText('Example account')).toBeVisible());
  await user.click(within(drawer).getByText('Example account'));
  expect(within(drawer).getByText('Next tracked event')).toBeVisible();
  expect(post).toHaveBeenLastCalledWith(
    path,
    expect.objectContaining({
      ...opts,
      body: { ...opts.body, accounts_for: 'opened_help' },
    })
  );
  await user.click(within(drawer).getByRole('button', { name: 'Save as cohort' }));
  await user.type(within(drawer).getByLabelText('Cohort name'), 'Checkout help');
  await user.click(within(drawer).getByRole('button', { name: 'Save cohort' }));
  expect(await within(drawer).findByText('Saved “Checkout help”')).toBeVisible();
  expect(within(drawer).getByText(/2 accounts captured on/)).toBeVisible();
  expect(post).toHaveBeenLastCalledWith(
    cohortsPath,
    expect.objectContaining({
      params: opts.params,
      body: {
        name: 'Checkout help',
        source: {
          funnel: { ...funnel, from, until },
          funnel_name: 'Checkout funnel',
          step: 1,
          event: 'opened_help',
        },
      },
    })
  );
});
