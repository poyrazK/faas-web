import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { problem, renderWithProviders, routeApi, type Handlers } from '@/test/monetization';
import type { HostedRun, ToolRequest } from '@/lib/api/hosted-runs';
import { HostedRuns } from './hosted-runs';

const run: HostedRun = {
  id: '12345678-0000-4000-8000-000000000001',
  agent: 'bookkeeper',
  agent_id: 'a',
  agent_version: 3,
  state: 'running',
  trigger: 'manual',
  timeout_sec: 300,
  attempt: 1,
  queued_at: '2026-12-01T00:00:00Z',
  started_at: '2026-12-01T00:00:02Z',
  running_at: '2026-12-01T00:00:05Z',
};
const call: ToolRequest = {
  id: 'call',
  run_id: run.id,
  tool: 'send_report',
  arguments_sha256: 'a'.repeat(64),
  arguments_summary: '<b>untrusted text</b>',
  state: 'pending',
  created_at: '2026-12-01T00:01:05Z',
  expires_at: '2099-12-01T00:01:05Z',
};

function setup(extra: Handlers = {}, inbox = true) {
  const spies = routeApi({
    'GET /v1/agent-runs': () => ({ items: [run] }),
    'GET /v1/agent-runs/{id}': () => run,
    'GET /v1/agent-runs/{id}/approvals': () => ({ items: [call] }),
    ...extra,
  });
  renderWithProviders(<HostedRuns inbox={inbox} />);
  return { spies, user: userEvent.setup() };
}

afterEach(() => vi.restoreAllMocks());

it.each(['approve', 'deny'] as const)(
  'requests a single inbox page and confirms %s once for this tool',
  async (decision) => {
    let item = call;
    const { user, spies } = setup({
      'GET /v1/agent-runs/{id}/approvals': () => ({ items: [item] }),
      'POST /v1/agent-runs/{id}/approvals/{approval_id}': () => {
        item = {
          ...call,
          state: decision === 'approve' ? 'approved' : 'denied',
          decided_at: '2026-12-01T00:02:05Z',
          note: 'reviewed',
        };
        return item;
      },
    });
    const row = await screen.findByRole('button', { name: /bookkeeper/ });
    expect(spies.GET).toHaveBeenCalledTimes(1);
    expect(spies.GET).toHaveBeenCalledWith(
      '/v1/agent-runs',
      expect.objectContaining({
        params: { query: expect.objectContaining({ state: 'awaiting_approval' }) },
      })
    );
    await user.click(row);
    expect(await screen.findByText(call.arguments_summary)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Decision note/), 'reviewed');
    const verb = decision === 'approve' ? 'Approve' : 'Deny';
    await user.click(screen.getByRole('button', { name: verb }));
    expect(spies.POST).not.toHaveBeenCalled();
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: verb + ' call' })
    );
    await waitFor(() => expect(spies.POST).toHaveBeenCalledTimes(1));
    expect(spies.POST).toHaveBeenCalledWith('/v1/agent-runs/{id}/approvals/{approval_id}', {
      params: { path: { id: run.id, approval_id: call.id } },
      body: { decision, note: 'reviewed' },
    });
    expect(await screen.findByText('reviewed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(spies.GET.mock.calls.map(([path]) => path)).not.toContain('/v1/agent-runs/{id}/outputs');
  }
);

it('refreshes a decision lost to another reviewer without resubmitting', async () => {
  let closed = false;
  const { user, spies } = setup({
    'GET /v1/agent-runs/{id}/approvals': () => ({
      items: closed ? [{ ...call, state: 'closed' }] : [call],
    }),
    'POST /v1/agent-runs/{id}/approvals/{approval_id}': () => {
      closed = true;
      return problem(409, 'agent_run_approval_closed');
    },
  });
  await user.click(await screen.findByRole('button', { name: /bookkeeper/ }));
  await user.click(await screen.findByRole('button', { name: 'Approve' }));
  await user.click(await screen.findByRole('button', { name: 'Approve call' }));
  expect(await screen.findByText('This request has already closed')).toBeInTheDocument();
  expect(spies.POST).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
});

it('keeps the request read-only after a stop and distinguishes requested from completed', async () => {
  let current = run;
  const { user, spies } = setup(
    {
      'GET /v1/agent-runs/{id}': () => current,
      'DELETE /v1/agent-runs/{id}': () => {
        current = { ...run, cancel_requested_at: '2026-12-01T00:03:00Z' };
        return current;
      },
    },
    false
  );
  await user.click(await screen.findByRole('button', { name: /bookkeeper/ }));
  await user.click(await screen.findByRole('button', { name: 'Cancel run' }));
  await user.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel run' })
  );
  expect(await screen.findByText('Stopping')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(spies.DELETE).toHaveBeenCalledTimes(1);
});

it('loads outputs only for a finished run and hides unrelated calls', async () => {
  const { user } = setup(
    {
      'GET /v1/agent-runs/{id}': () => ({
        ...run,
        state: 'succeeded',
        finished_at: '2026-12-01T00:04:00Z',
      }),
      'GET /v1/agent-runs/{id}/approvals': () => ({ items: [{ ...call, run_id: 'another' }] }),
      'GET /v1/agent-runs/{id}/outputs': () => ({
        files: [{ name: 'report.csv', size: 50, sha256: 'b'.repeat(64) }],
        log_tail: 'end',
        log_truncated: true,
      }),
    },
    false
  );
  await user.click(await screen.findByRole('button', { name: /bookkeeper/ }));
  expect(await screen.findByText('report.csv')).toBeInTheDocument();
  expect(screen.getByText('Log tail (truncated)')).toBeInTheDocument();
  expect(screen.queryByText(/send_report/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cancel run' })).toBeNull();
});

it('hides decision buttons for a pending response with a past deadline', async () => {
  const { user, spies } = setup({
    'GET /v1/agent-runs/{id}/approvals': () => ({
      items: [{ ...call, expires_at: '2020-01-01T00:00:00Z' }],
    }),
  });
  await user.click(await screen.findByRole('button', { name: /bookkeeper/ }));
  await screen.findByText('Requested send_report');
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(spies.POST).not.toHaveBeenCalled();
});

it('pages through inbox runs without fetching each approval list', async () => {
  const { user, spies } = setup({
    'GET /v1/agent-runs': ({ params }) =>
      params?.query?.before === run.id
        ? { items: [{ ...run, id: 'older', agent: 'planner' }] }
        : { items: [run], next_before: run.id },
  });
  await user.click(await screen.findByRole('button', { name: 'Load older runs' }));
  await screen.findByRole('button', { name: /planner/ });
  expect(spies.GET.mock.calls.map(([path]) => path)).toEqual(['/v1/agent-runs', '/v1/agent-runs']);
  expect(screen.queryByRole('button', { name: 'Load older runs' })).toBeNull();
});

it('shows an empty inbox', async () => {
  setup({ 'GET /v1/agent-runs': () => ({ items: [] }) });
  expect(await screen.findByText(/No tool requests/)).toBeInTheDocument();
});
