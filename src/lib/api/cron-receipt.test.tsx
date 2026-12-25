import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { useCronCommandReceipt, useCronReceiptOccurrence } from './cron-receipt';

const CRON = '11222222222222222222222222222222';
const APP = '11333333333333333333333333333333';
const RUN = 'aabbccdd-0000-4444-a000-aaaaaaaaaaaa';

function providers() {
  const client = new QueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

afterEach(() => vi.restoreAllMocks());

it('joins an occurrence only by its exact run identity across pages', async () => {
  const get = spyApi('GET')
    .mockResolvedValueOnce({
      data: {
        occurrences: [{ id: 'first-cursor', app_task_id: 'other-run' }],
        next_before: 'first-cursor',
      },
      response: new Response(),
    })
    .mockResolvedValueOnce({
      data: { occurrences: [{ id: 'matched', app_task_id: RUN.replaceAll('-', '') }] },
      response: new Response(),
    });
  const view = renderHook(() => useCronReceiptOccurrence(CRON, { runId: RUN }), {
    wrapper: providers(),
  });
  await waitFor(() => expect(view.result.current.data?.id).toBe('matched'));
  expect(get).toHaveBeenLastCalledWith('/v1/crons/{id}/occurrences', {
    params: { path: { id: CRON }, query: { limit: 100, before: 'first-cursor' } },
    signal: expect.any(AbortSignal),
  });
});

it('rejects an explicit occurrence ID with the wrong run and stops at a repeating cursor', async () => {
  const get = spyApi('GET').mockResolvedValue({
    data: {
      occurrences: [{ id: 'first-cursor', invocation_id: 'other-run' }],
      next_before: 'first-cursor',
    },
    response: new Response(),
  });
  const view = renderHook(
    () => useCronReceiptOccurrence(CRON, { occurrenceId: 'first-cursor', runId: RUN }),
    { wrapper: providers() }
  );
  await waitFor(() => expect(view.result.current.data).toBeNull());
  expect(get).toHaveBeenCalledTimes(2);
});

it('reads output from the exact command endpoint scoped to both cron and task', async () => {
  const get = spyApi('GET').mockResolvedValue({
    data: {
      id: RUN,
      app_id: APP,
      kind: 'cron',
      status: 'succeeded',
      exit_code: 0,
      stdout_tail: 'done',
    },
    response: new Response(),
  });
  const view = renderHook(() => useCronCommandReceipt(CRON, RUN, APP), { wrapper: providers() });
  await waitFor(() => expect(view.result.current.data?.exit_code).toBe(0));
  expect(view.result.current.data?.stdout_tail).toBe('done');
  expect(get).toHaveBeenCalledWith('/v1/crons/{id}/runs/{run_id}', {
    params: { path: { id: CRON, run_id: RUN } },
    signal: expect.any(AbortSignal),
  });
});
