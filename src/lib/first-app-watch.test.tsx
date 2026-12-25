import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from 'vitest';
import { api } from './api/client';
import { useFirstAppWatch } from './first-app-watch';

let apps: object[] | Error;
let latest: object[];
// The generated client's types are too deep to mock directly.
const client = api as unknown as { GET: (path: string) => Promise<unknown> };
let get: MockInstance<(path: string) => Promise<unknown>>;
const reads: string[] = [];
// One check, and a moment for its answer to render.
const CHECK = 10_100;

beforeEach(() => {
  vi.useFakeTimers();
  apps = [];
  latest = [];
  reads.length = 0;
  get = vi.spyOn(client, 'GET').mockImplementation(async (path) => {
    reads.push(path);
    if (path === '/v1/apps') {
      if (apps instanceof Error) throw apps;
      return { data: apps, response: new Response() };
    }
    return { data: { items: latest }, response: new Response() };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const tick = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function watch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useFirstAppWatch(), { wrapper });
  await tick(1);
  return { result, client };
}

it('follows the first app from nothing to live, then stops', async () => {
  const { result, client } = await watch();
  expect(result.current.noApps).toBe(true);

  // Created from the terminal, still building.
  apps = [{ id: 'a', deployment_availability: 'no_live_deployment' }];
  await tick(CHECK);
  expect(result.current.noApps).toBe(false);

  apps = [{ id: 'a', deployment_availability: 'live' }];
  latest = [{ app_id: 'a', status: 'live' }];
  await tick(2 * CHECK);
  expect(client.getQueryData(['apps'])).toEqual(apps);
  expect(client.getQueryData(['deployments', 'latest-by-app'])).toEqual({ items: latest });

  reads.length = 0;
  await tick(60_000);
  expect(reads).toEqual([]);
});

it('keeps the last answer and keeps checking after a failed read', async () => {
  const { result } = await watch();
  apps = new Error('restarting');
  await tick(CHECK);
  expect(result.current.noApps).toBe(true);
  apps = [{ id: 'a', deployment_availability: 'live' }];
  await tick(CHECK);
  expect(result.current.noApps).toBe(false);
});

it('reads the deployments again once an app is live, even if they list another app', async () => {
  apps = [{ id: 'a', deployment_availability: 'no_live_deployment' }];
  latest = [{ app_id: 'a', status: 'failed' }];
  const { client } = await watch();
  // B is created and goes live between two checks; the deployments answer first,
  // without it.
  apps = [...apps, { id: 'b', deployment_availability: 'live' }];
  const read = get.getMockImplementation()!;
  let stale = true;
  get.mockImplementation(async (path) => {
    if (path === '/v1/apps') return read(path);
    const items = stale ? latest : [...latest, { app_id: 'b', status: 'live' }];
    stale = false;
    return { data: { items }, response: new Response() };
  });
  await tick(CHECK);
  expect(client.getQueryData(['deployments', 'latest-by-app'])).toEqual({
    items: [...latest, { app_id: 'b', status: 'live' }],
  });
});

it('keeps reading the deployments until one read after the app went live succeeds', async () => {
  const { client } = await watch();
  apps = [{ id: 'a', deployment_availability: 'live' }];
  const read = get.getMockImplementation()!;
  let down = true;
  get.mockImplementation(async (path) => {
    if (path !== '/v1/apps' && down) throw new Error('restarting');
    return read(path);
  });
  // Past the retries of the first read.
  await tick(3 * CHECK);
  down = false;
  latest = [{ app_id: 'a', status: 'live' }];
  await tick(3 * CHECK);
  expect(client.getQueryData(['deployments', 'latest-by-app'])).toEqual({ items: latest });
  reads.length = 0;
  await tick(60_000);
  expect(reads).toEqual([]);
});

it('leaves an account that already has a live app alone', async () => {
  apps = [{ id: 'a', deployment_availability: 'live' }];
  await watch();
  reads.length = 0;
  await tick(60_000);
  expect(reads).toEqual([]);
});
