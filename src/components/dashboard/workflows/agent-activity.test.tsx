import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithProviders, routeApi } from '@/test/monetization';
import type { WorkflowRun, WorkflowStep } from '@/lib/api/workflows';
import { AgentActivity } from './agent-activity';

const at = '2026-12-17T10:15:28Z';
const run: WorkflowRun = {
  id: 'run-1',
  app_id: 'app-1',
  workflow_name: 'review',
  created_at: at,
  updated_at: at,
  scheduled_for: at,
  status: 'awaiting_event',
};
const jobId = '11111111-1111-4111-8111-111111111111';
const head = 'a'.repeat(40);
const digest = 'b'.repeat(64);
function step(seq: number, name: string, output: unknown, event?: string): WorkflowStep {
  return {
    step_name: name,
    created_at: at,
    status: event ? 'awaiting_event' : 'succeeded',
    attempt: 1,
    input: { gregale_code_op: { kind: event ? 'event' : 'step', seq, event } },
    output,
  };
}
const draft = {
  repository: 'acme/shop',
  pull: 14,
  head,
  base: 'd'.repeat(40),
  body: 'Check the tax calculation',
  digest,
  job: { id: jobId, state: 'succeeded', commit: head },
};
const wait = step(5, 'approval', undefined, 'review-decision');
afterEach(() => vi.restoreAllMocks());

it('orders SDK activity by journal sequence and sends the exact reviewed digest', async () => {
  const user = userEvent.setup();
  const spies = routeApi({ 'POST /v1/workflows/runs/{id}/events': () => ({}) });
  renderWithProviders(
    <AgentActivity
      run={run}
      slug="reviewer"
      steps={[
        wait,
        step(4, 'draft', draft),
        step(3, 'agent.reviewer.turn.1', { usage: { input_tokens: 50, output_tokens: 20 } }),
        step(2, 'tests.status', { current: { id: jobId, state: 'succeeded', exitCode: 0 } }),
        step(1, 'tests.submit', { job: { id: jobId }, deadline: 1000 }),
      ]}
    />
  );
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Sandbox submitted');
  expect(screen.getByText('50 input · 20 output tokens')).toBeInTheDocument();
  expect(screen.getByText(/Check the tax calculation/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Approve' }));
  expect(spies.POST).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'Send approval' }));
  await waitFor(() =>
    expect(spies.POST).toHaveBeenCalledWith('/v1/workflows/runs/{id}/events', {
      params: { path: { id: run.id } },
      headers: { 'Idempotency-Key': 'agent-decision-run-1-5' },
      body: { event_name: 'review-decision', payload: { approved: true, digest } },
    })
  );
});

it('only exposes a pending SDK tool with matching turn, index and event', async () => {
  const event = 'agent.reader.approval.1.0';
  const user = userEvent.setup();
  const spies = routeApi({ 'POST /v1/workflows/runs/{id}/events': () => ({}) });
  renderWithProviders(
    <AgentActivity
      run={run}
      slug="reader"
      steps={[
        step(0, 'agent.reader.turn.1', {
          tool_calls: [{ name: 'read_file', input: { path: 'note.txt' } }],
        }),
        step(1, event, undefined, event),
        step(2, 'agent.reader.approval.1.1', undefined, 'unrelated'),
      ]}
    />
  );
  expect(screen.getByText(/note.txt/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Deny' }));
  await user.click(await screen.findByRole('button', { name: 'Send denial' }));
  await waitFor(() =>
    expect(spies.POST).toHaveBeenCalledWith(
      '/v1/workflows/runs/{id}/events',
      expect.objectContaining({ body: { event_name: event, payload: { approved: false } } })
    )
  );
});

it('does not offer decisions for unrelated waits, mismatched evidence, tenant or cancelled runs', () => {
  const valid = step(4, 'draft', draft);
  for (const [parent, steps] of [
    [run, [valid, { ...wait, input: {} }]],
    [run, [step(4, 'draft', { ...draft, head: 'e'.repeat(40) }), wait]],
    [{ ...run, platform_tenant_id: 'tenant' }, [valid, wait]],
    [{ ...run, cancelled_at: at }, [valid, wait]],
    [run, [valid, { ...wait, status: 'succeeded' }]],
  ] as const) {
    const view = renderWithProviders(
      <AgentActivity run={parent} slug="reviewer" steps={[...steps]} />
    );
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    view.unmount();
  }
});

it('links the selected sandbox command to its turn and shows reservations, cost and stop reason', () => {
  const limits = {
    maxTurns: 3,
    maxToolCalls: 2,
    maxSandboxJobs: 1,
    maxDurationMs: 60000,
    maxCostUSD: 0.5,
  };
  renderWithProviders(
    <AgentActivity
      slug="reviewer"
      run={run}
      steps={[
        step(0, 'agent.reviewer.budget.start', { limits }),
        step(1, 'agent.reviewer.turn.1', {
          tool_calls: [
            { name: 'search', input: { query: 'private query' } },
            { name: 'checks', input: { command: 'lint' } },
          ],
        }),
        step(2, 'agent.reviewer.tool.1.1.submit', {
          job: { id: jobId, state: 'active' },
          deadline: 5000,
        }),
        step(3, 'agent.reviewer.budget.end', {
          limits,
          stopReason: 'max_sandbox_jobs',
          used: {
            turns: 1,
            toolCalls: 2,
            sandboxJobs: 1,
            elapsedMs: 2400,
            tokens: 1700,
            estimatedCostUSD: 0.0012,
          },
        }),
      ]}
    />
  );
  expect(screen.getByText('reviewer · Run limits')).toBeInTheDocument();
  expect(screen.getByText('Tool · checks · lint')).toBeInTheDocument();
  expect(screen.queryByText(/private query/)).not.toBeInTheDocument();
  const last = screen.getAllByRole('listitem').at(-1);
  expect(last).toHaveTextContent('reviewer · Sandbox job limit reached');
  expect(last).toHaveTextContent(
    'Turns 1 / 3 · Tool slots 2 / 2 · Sandbox slots 1 / 1 · Tokens 1700'
  );
  expect(last).toHaveTextContent('Estimated cost $0.0012 / $0.50 · Time 2.4s / 60s');
});

it('shows a failed job even when the status lookup succeeded', () => {
  renderWithProviders(
    <AgentActivity
      slug="reviewer"
      run={run}
      steps={[
        step(0, 'tests.submit', { job: { id: jobId, state: 'active' }, deadline: 2000 }),
        step(1, 'tests.status', { current: { id: jobId, state: 'failed', exitCode: 1 } }),
      ]}
    />
  );
  expect(screen.getByText('Failed')).toBeInTheDocument();
  expect(screen.getByText('Exit 1')).toBeInTheDocument();
  expect(screen.queryByText('Succeeded')).not.toBeInTheDocument();
});
