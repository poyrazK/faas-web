import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { PostgresRestoreDrill } from './postgres-restore-drill';

vi.mock('./kit/sheet', () => ({
  Sheet: ({
    title,
    open,
    onClose,
    children,
  }: {
    title: string;
    open: boolean;
    onClose: () => void;
    children: React.ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button onClick={onClose}>Close</button>
        {children}
      </section>
    ) : null,
}));

const id = '4bedf650-d47a-424a-864c-ff02307991b1';
const point = '2026-11-30T09:00:00Z';
const runId = '31875c4f-8c05-4e34-ac62-906da7aa6470';
const personal = '/v1/postgres/databases/{id}/restore-drill-runs';
const orgPath = '/v1/orgs/{organization}/postgres/databases/{id}/restore-drill-runs';
const plan = {
  source_database_id: id,
  status: 'ready',
  detail: 'Restore history and capacity are ready.',
  point_in_time: point,
  expect_table: 'public.orders',
  branch_capacity: { available: 2, used: 0, limit: 2 },
  copy_ttl_seconds: 7200,
};
const running = {
  source_database_id: id,
  run_id: runId,
  point_in_time: point,
  created_at: point,
  expect_table: 'public.orders',
  status: 'running',
  step: 'restore',
};

const ok = (data: unknown, status = 200) =>
  ({ data, response: new Response(null, { status }) }) as never;
const error = (status: number) =>
  ({
    error: { code: 'test_error', title: 'Test error', status },
    response: new Response(null, { status }),
  }) as never;

async function open(org: string | null = null) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PostgresRestoreDrill id={id} name="orders" org={org} ready />
    </QueryClientProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: 'Rehearse a restore…' }));
  return within(screen.getByRole('dialog', { name: 'Rehearse a restore of orders' }));
}

async function review() {
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Table to check (optional)' }),
    'public.orders'
  );
  await userEvent.click(screen.getByRole('button', { name: 'Review restore plan' }));
}

beforeEach(() => {
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(runId);
  spyApi('GET').mockImplementation(async (path) => {
    if (path === personal || path === orgPath) return ok({ source_database_id: id, items: [] });
    if (path === `${personal}/plan` || path === `${orgPath}/plan`) return ok(plan);
    if (path === `${personal}/{run_id}` || path === `${orgPath}/{run_id}`) return ok(running);
    return error(404);
  });
  spyApi('POST').mockResolvedValue(ok(running, 202));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Postgres restore drill', () => {
  it('only submits an isolated drill after review, with the exact point and check', async () => {
    const dialog = await open();
    await review();
    const start = await dialog.findByRole('button', { name: 'Start isolated drill' });
    expect(spyApi('GET')).toHaveBeenCalledWith(`${personal}/plan`, {
      params: { path: { id }, query: { expect_table: 'public.orders' } },
    });
    expect(spyApi('POST')).not.toHaveBeenCalled();
    await userEvent.click(start);
    expect(await dialog.findByText('Restoring the temporary copy')).toBeInTheDocument();
    expect(spyApi('POST')).toHaveBeenCalledExactlyOnceWith(personal, {
      params: { path: { id } },
      body: { run_id: runId, point_in_time: point, expect_table: 'public.orders' },
      headers: { 'Idempotency-Key': runId },
    });
  });

  it('never starts a blocked plan or a plan returned for another database', async () => {
    const get = spyApi('GET');
    const fallback = get.getMockImplementation()!;
    get.mockImplementationOnce(fallback);
    get.mockImplementation((path, init) =>
      path === `${personal}/plan`
        ? Promise.resolve(
            ok({
              ...plan,
              status: 'blocked',
              detail: 'No temporary branch slots.',
            })
          )
        : fallback(path, init)
    );
    const dialog = await open();
    await review();
    expect(await dialog.findByText('No temporary branch slots.')).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Start isolated drill' })).not.toBeInTheDocument();
    get.mockImplementation((path, init) =>
      path === `${personal}/plan`
        ? Promise.resolve(ok({ ...plan, source_database_id: 'wrong' }))
        : fallback(path, init)
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Review restore plan' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('did not match this database');
    expect(dialog.queryByRole('button', { name: 'Start isolated drill' })).not.toBeInTheDocument();
    expect(spyApi('POST')).not.toHaveBeenCalled();
  });

  it('uses the organization route for every read and write', async () => {
    const dialog = await open('demo');
    await review();
    await userEvent.click(await dialog.findByRole('button', { name: 'Start isolated drill' }));
    await dialog.findByText('Restoring the temporary copy');
    expect(spyApi('POST')).toHaveBeenCalledWith(
      orgPath,
      expect.objectContaining({
        params: { path: { organization: 'demo', id } },
      })
    );
    expect(spyApi('GET').mock.calls.every(([path]) => path.startsWith('/v1/orgs/'))).toBe(true);
  });

  it('reuses the original ID when the start outcome is uncertain, including after closing the sheet', async () => {
    const get = spyApi('GET');
    const fallback = get.getMockImplementation()!;
    get.mockImplementation((path, init) =>
      path === `${personal}/{run_id}` ? Promise.resolve(error(404)) : fallback(path, init)
    );
    spyApi('POST').mockResolvedValueOnce(error(503)).mockResolvedValueOnce(ok(running, 202));
    const dialog = await open();
    await review();
    await userEvent.click(await dialog.findByRole('button', { name: 'Start isolated drill' }));
    await dialog.findByRole('button', { name: 'Retry same drill' });
    await userEvent.click(dialog.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByRole('button', { name: 'Rehearse a restore…' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry same drill' }));
    await waitFor(() => expect(spyApi('POST')).toHaveBeenCalledTimes(2));
    expect(spyApi('POST').mock.calls[0]).toEqual(spyApi('POST').mock.calls[1]);
    expect(crypto.randomUUID).toHaveBeenCalledTimes(1);
  });

  it('shows a passing SQL result separately from cleanup and identifies old source data', async () => {
    const get = spyApi('GET');
    const fallback = get.getMockImplementation()!;
    get.mockImplementation((path, init) => {
      if (path === personal)
        return Promise.resolve(
          ok({
            source_database_id: id,
            items: [{ ...running, matches_current_source: false }],
          })
        );
      if (path === `${personal}/{run_id}`)
        return Promise.resolve(
          ok({ ...running, status: 'passed', step: 'cleanup', checked_at: point })
        );
      return fallback(path, init);
    });
    const dialog = await open();
    await userEvent.click(await dialog.findByRole('button', { name: /View drill/ }));
    expect(await dialog.findByText('Removing the temporary copy')).toBeInTheDocument();
    expect(dialog.getByText(/SQL check: Passed/)).toBeInTheDocument();
    expect(dialog.getByText(/Cleanup: Not confirmed yet/)).toBeInTheDocument();
    expect(dialog.getByText(/earlier version of the source database/)).toBeInTheDocument();
  });
});
