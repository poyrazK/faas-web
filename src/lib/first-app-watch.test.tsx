import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from './api/client';
import { useFirstAppWatch } from './first-app-watch';

let apps: object[] | Error;
let latest: object[];
const reads: string[] = [];
// One check, and a moment for its answer to render.
const CHECK = 10_100;

beforeEach(() => {
  vi.useFakeTimers();
  apps = [];
  latest = [];
  reads.length = 0;
  vi.spyOn(api, 'GET').mockImplementation((async (path: string) => {
    reads.push(path);
    if (path === '/v1/apps') {
      if (apps instanceof Error) throw apps;
      return { data: apps, response: new Response() };
    }
    return { data: { items: latest }, response: new Response() };
  }) as never);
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
