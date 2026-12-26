import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { ProductEventPaths } from './product-event-paths';
import type { EventPathBranch } from '@/lib/api/product-analytics';

function branch(
  event: string,
  accounts: number,
  stopped_accounts: number,
  children: EventPathBranch[] = [],
  other_accounts = 0
): EventPathBranch {
  return { event, accounts, stopped_accounts, children, other_accounts };
}

it('follows alternative branches and drills into the same observed window in the selected environment', async () => {
  const scope = {
    accountId: 'acct',
    organization: 'acme-corp',
    slug: 'api',
    environment: 'staging',
  };
  const path = { organization: 'acme-corp', slug: 'api', environment: 'staging' };
  const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/insights/';
  const event = 'export_started';
  const from = '2026-12-09T09:00:00.123456Z';
  const until = '2026-12-16T09:00:00.654321Z';
  const query = { event, from, until };
  const activityRoute = base + 'accounts/{customer}/activity';
  const read = spyApi('GET').mockImplementation(async (url, init) => {
    if (url === activityRoute) {
      const params = (init as { params: { query: { cursor?: string; event?: string } } }).params;
      const failed = {
        id: '21',
        event: 'export_failed',
        at: '2026-12-13T09:00:00Z',
        properties: { reason: 'Template unavailable' },
      };
      const older = {
        id: '20',
        event: 'export_settings_changed',
        at: '2026-12-13T08:50:00Z',
        properties: {},
      };
      return {
        data:
          params.query.event || params.query.cursor
            ? { from, until, events: [older] }
            : { from, until, events: [failed], next_cursor: 'older-events' },
        response: new Response(),
      };
    }
    if (url !== base + 'event-catalog') throw new Error('Unexpected GET ' + url);
    return {
      data: { events: [{ name: 'recent_event', last_seen: until }] },
      response: new Response(),
    };
  });
  const first = '11111111-1111-1111-1111-111111111111';
  const second = '22222222-2222-2222-2222-222222222222';
  const post = spyApi('POST').mockImplementation(async (url, init) => {
    if (url === base + 'paths') {
      return {
        data: {
          query,
          open_windows: 1,
          root: branch(
            event,
            10,
            1,
            [
              branch('export_completed', 5, 1, [
                branch('downloaded', 4, 0, [branch('shared', 4, 0)]),
              ]),
              branch('export_failed', 3, 2, [branch('retry', 1, 1)]),
            ],
            1
          ),
        },
        response: new Response(),
      };
    }
    if (url !== base + 'paths/accounts') throw new Error('Unexpected POST ' + url);
    const { after } = (init as { body: { after?: string } }).body;
    return {
      data: {
        from,
        until,
        total: 2,
        accounts: after
          ? [
              {
                customer_id: second,
                name: 'Second account',
                started_at: from,
                events: ['export_failed'],
              },
            ]
          : [
              {
                customer_id: first,
                name: 'First account',
                started_at: from,
                events: ['export_failed'],
              },
            ],
        ...(after ? {} : { next_cursor: first }),
      },
      response: new Response(),
    };
  });

  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductEventPaths scope={scope} />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  const input = await screen.findByLabelText('Starting event');
  await user.clear(input);
  await user.type(input, event);
  await user.click(screen.getByRole('button', { name: 'Run paths' }));

  expect(await screen.findByRole('heading', { name: 'After ' + event })).toBeVisible();
  expect(screen.getByText('1 account still has an open 30-minute window.')).toBeVisible();
  expect(screen.getByText('1 account followed other next events.')).toBeVisible();
  const third = screen.getByRole('region', { name: 'Third follow-up' });
  expect(within(third).getByText('shared')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Follow export_failed' }));
  const secondStep = screen.getByRole('region', { name: 'Second follow-up' });
  expect(within(secondStep).getByText('retry')).toBeVisible();
  expect(within(secondStep).queryByText('downloaded')).not.toBeInTheDocument();
  await user.click(
    within(secondStep).getByRole('button', {
      name: 'View accounts that stopped after export_failed',
    })
  );

  const drawer = await screen.findByRole('dialog', { name: 'Accounts on this path' });
  const expectedBody = { query, prefix: ['export_failed'], terminal: true };
  await waitFor(() => expect(within(drawer).getByText('First account')).toBeVisible());
  expect(post).toHaveBeenCalledWith(
    base + 'paths/accounts',
    expect.objectContaining({ params: { path }, body: expectedBody })
  );
  await user.click(within(drawer).getByRole('button', { name: /Load more/i }));
  expect(await within(drawer).findByText('Second account')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    base + 'paths/accounts',
    expect.objectContaining({
      params: { path },
      body: { ...expectedBody, after: first },
    })
  );
  expect(read).toHaveBeenCalledWith(
    base + 'event-catalog',
    expect.objectContaining({ params: { path } })
  );
  const open = within(drawer).getByRole('button', { name: 'View activity for Second account' });
  await user.click(open);
  const activity = within(drawer).getByRole('region', { name: 'Account activity' });
  expect(read).toHaveBeenCalledWith(
    activityRoute,
    expect.objectContaining({
      params: {
        path: { ...path, customer: second },
        query: expect.objectContaining({ from, until }),
      },
    })
  );
  await user.click(await within(activity).findByText('export_failed'));
  expect(within(activity).getByText('Template unavailable')).toBeVisible();
  await user.click(within(activity).getByRole('button', { name: 'Load older events' }));
  expect(await within(activity).findByText('export_settings_changed')).toBeVisible();
  expect(read).toHaveBeenCalledWith(
    activityRoute,
    expect.objectContaining({
      params: {
        path: { ...path, customer: second },
        query: expect.objectContaining({ from, until, cursor: 'older-events' }),
      },
    })
  );
  await user.type(within(activity).getByLabelText('Filter by event'), 'export_settings_changed');
  await user.click(within(activity).getByRole('button', { name: 'Apply filter' }));
  expect(await within(activity).findByText('export_settings_changed')).toBeVisible();
  expect(within(activity).queryByText('export_failed')).not.toBeInTheDocument();
  expect(read).toHaveBeenCalledWith(
    activityRoute,
    expect.objectContaining({
      params: {
        path: { ...path, customer: second },
        query: expect.objectContaining({ from, until, event: 'export_settings_changed' }),
      },
    })
  );
  await user.click(within(activity).getByRole('button', { name: 'Back to accounts' }));
  expect(within(drawer).getByText('First account')).toBeVisible();
  expect(within(drawer).getByText('Second account')).toBeVisible();
  await waitFor(() => expect(open).toHaveFocus());
  vi.restoreAllMocks();
});
