import { existsSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bindWorkspaceAccount, setActiveOrg } from '@/lib/workspace';
import { api } from '@/lib/api/client';
import { FirstRun } from './first-run';

const track = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({
  plan: 'free',
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    account: {
      id: 'acct_1',
      plan: state.plan,
      limits: { deployed_apps: 1, ram_mb: 256, included_gb_hours: 20 },
    },
  }),
}));
vi.mock('@/lib/telemetry', async (original) => ({
  ...(await original<typeof import('@/lib/telemetry')>()),
  track,
}));

const starter = (name: string, deploy?: object) => ({
  name,
  category: 'hello',
  description: name,
  deploy,
});

async function open(templates?: object[], orgs: object[] = []) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  client.setQueryData(['orgs'], { orgs });
  if (templates) client.setQueryData(['templates'], templates);
  const router = createRouter({
    routeTree: createRootRoute({ component: FirstRun }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

describe('first run', () => {
  beforeEach(() => {
    track.mockClear();
    state.plan = 'free';
    bindWorkspaceAccount('acct_1');
    setActiveOrg(null);
  });

  it('shows the CLI commands and one-click starters without opening anything', async () => {
    await open([
      starter('hello-node', { type: 'app' }),
      starter('function-python', { type: 'function', runtime: 'python313' }),
      starter('cron-example'),
    ]);
    expect(screen.getByText('curl -fsSL https://get.gregale.dev | sh')).toBeVisible();
    expect(screen.getByText('gregale start')).toBeVisible();
    // Straight to Review, with nothing left to fill in.
    expect(screen.getByRole('link', { name: /Node\.js app/ })).toHaveAttribute(
      'href',
      '/dashboard/apps/new?source=template&template=hello-node&step=review'
    );
    expect(screen.getByRole('link', { name: /Python function/ })).toBeVisible();
    expect(screen.queryByText('cron-example')).toBeNull();
    expect(screen.getByRole('link', { name: 'See all templates' })).toHaveAttribute(
      'href',
      '/dashboard/apps/new?source=template'
    );
    expect(screen.getByRole('link', { name: 'Deploy from GitHub' })).toHaveAttribute(
      'href',
      '/dashboard/apps/new?source=git'
    );
  });

  it('keeps the way to all templates when none deploys from the browser', async () => {
    await open([starter('hello-node')]);
    expect(screen.queryByRole('link', { name: /Node\.js/ })).toBeNull();
    expect(screen.queryByText(/Deploy one from your browser/)).toBeNull();
    expect(screen.getByRole('link', { name: 'See all templates' })).toBeVisible();
  });

  it('reports a copied command, only once it is on the clipboard', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('denied')).mockResolvedValue(null);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    await open([]);
    const copy = screen.getByRole('button', { name: 'Copy: gregale start' });
    await act(async () => fireEvent.click(copy));
    expect(track).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(copy));
    expect(track).toHaveBeenCalledExactlyOnceWith('first_run_chosen', { choice: 'cli_start' });
    vi.unstubAllGlobals();
  });

  it('says what Free allows in running hours, on a personal Free account only', async () => {
    await open([]);
    // 20 GB-RAM-hours at 256 MB plus the 8 MB billed overhead.
    expect(screen.getByText('About 77 running hours a month')).toBeVisible();
    cleanup();
    state.plan = 'pro';
    await open([]);
    expect(screen.queryByText('What Free includes')).toBeNull();
    cleanup();
    state.plan = 'free';
    setActiveOrg('acme');
    await open([], [{ slug: 'acme', personal: false }]);
    expect(screen.queryByText('What Free includes')).toBeNull();
    cleanup();
    // The stored choice can be the slug of the personal organization.
    setActiveOrg('ada');
    await open([], [{ slug: 'ada', personal: true }]);
    expect(screen.getByText('What Free includes')).toBeVisible();
  });

  it('links only to guides that exist', async () => {
    await open([]);
    const guides = screen.getAllByRole('link', { name: /opens in a new tab/ });
    expect(guides.length).toBeGreaterThan(10);
    for (const link of guides)
      expect(existsSync(`content${link.getAttribute('href')}.md`), link.textContent!).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: /Telegram bot/ }));
    expect(track).toHaveBeenCalledWith('first_run_chosen', { choice: 'guide' });
  });

  it('says so, and offers a retry, when the templates fail to load', async () => {
    const get = vi
      .spyOn(api as unknown as { GET: () => Promise<unknown> }, 'GET')
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({
        data: [starter('hello-go', { type: 'app' })],
        response: new Response(),
      });
    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: /Go app/ })).toBeVisible();
    get.mockRestore();
  });
});
