import { screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as sessionApi from '@/lib/api/agent-sessions';
import Playground from './playground';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, routeApi, problem } from '@/test/monetization';
import type { Progress, Session } from '@/lib/api/agent-sessions';
import { advance, type Feed } from './run-feed';
import { Review } from './session-review';
import { Inspector } from './session-inspector';

vi.mock('../app-select', () => ({
  useSelectedApp: () => ({ slug: 'shop', apps: [{ slug: 'shop' }] }),
  AppSelect: ({ slug }: { slug: string }) => <span>{slug}</span>,
  AppScope: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const path = { slug: 'shop', name: 'repair', session: 'test', run: 'turn' };
const base = '/v1/apps/{slug}/workflows/{name}/agent-sessions/{session}/runs/{run}';
const decision = base + '/approvals/{approval}';
const request = {
  runId: path.run,
  approvalId: 'turn:agent.repair.approval.1.0',
  tool: 'write_file',
  input: { path: 'total.ts', content: 'return subtotal - discount;' },
};
const event: Progress = {
  runId: path.run,
  id: 51,
  type: 'approval.requested',
  data: { approvalId: request.approvalId, tool: request.tool },
};
const empty: Feed = { cursor: 0, draft: '', entries: [], pending: [], reconnecting: false };
const session: Session = {
  id: path.session,
  state: 'ready',
  expiresAt: '2026-01-01T00:00:00Z',
  budget: { maxRuns: 5 },
  turns: [{ runId: path.run, message: 'Repair checkout', status: 'succeeded' }],
  used: { tokens: 301, toolCalls: 1, sandboxJobs: 0, estimatedCostUSD: 0.01 },
};
afterEach(() => vi.restoreAllMocks());

describe('Playground', () => {
  it('pins the default session once and keeps drafts when inspecting older runs', async () => {
    const user = userEvent.setup();
    const choose = vi.fn();
    const follow = vi.spyOn(sessionApi, 'followRun').mockResolvedValue(undefined);
    const list = '/v1/apps/{slug}/workflows/{name}/agent-sessions';
    const previous = {
      runId: 'past',
      message: 'What is wrong?',
      status: 'succeeded',
      text: 'Discounts add to the total.',
    };
    const { POST } = routeApi({
      'GET /v1/apps/{slug}/session-agents': () => ({ items: ['repair'] }),
      [`GET ${list}`]: () => ({ items: [{ id: path.session }] }),
      [`GET ${list}/{session}`]: () => ({ ...session, turns: [previous, ...session.turns] }),
    });
    // The discovery and detail queries render before a router commits its new URL.
    renderWithProviders(
      <Playground selection={{ view: 'playground' }} choose={(s) => choose(s)} />
    );
    const composer = await screen.findByLabelText('Message agent');
    await user.type(composer, 'Keep my draft');
    await user.click(screen.getByRole('button', { name: 'Inspect run 1' }));
    expect(follow.mock.lastCall?.[0].run).toBe('past');
    expect(screen.getByLabelText('Message agent')).toHaveValue('Keep my draft');
    expect(choose).toHaveBeenCalledExactlyOnceWith({
      view: 'playground',
      app: 'shop',
      agent: 'repair',
      session: path.session,
    });
    expect(POST).not.toHaveBeenCalled();
  });
  it('only sends a decision after showing the proposed tool input and receiving a click', async () => {
    const user = userEvent.setup();
    const { POST } = routeApi({
      [`GET ${decision}`]: () => request,
      [`POST ${decision}`]: () => ({ approved: false, approvalId: request.approvalId }),
    });
    renderWithProviders(<Review event={event} path={path} />);
    expect(await screen.findByLabelText('Proposed tool input')).toHaveTextContent(
      request.input.content
    );
    expect(screen.getByText('total.ts')).toBeVisible();
    expect(POST).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Rejection reason'), '  keep it  ');
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await screen.findByText(/Rejected\./);
    expect(POST).toHaveBeenCalledExactlyOnceWith(decision, {
      params: { path: { ...path, approval: 'agent.repair.approval.1.0' } },
      body: { approved: false, reason: 'keep it' },
    });
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });
  it.each([
    [{ ...request, runId: 'other' }, /proposed action changed/],
    [{ ...request, tool: 'shell' }, /proposed action changed/],
    [problem(409, 'stale'), /already handled/],
  ] as const)(
    'withholds controls for a stale or inconsistent approval',
    async (answer, expected) => {
      const { POST } = routeApi({ [`GET ${decision}`]: () => answer });
      renderWithProviders(<Review event={event} path={path} />);
      await screen.findByText(expected);
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
      expect(screen.queryByLabelText('Proposed tool input')).toBeNull();
      expect(POST).not.toHaveBeenCalled();
    }
  );
  it('keeps a single draft and drops pending approvals on resolution or termination', () => {
    const delta = { ...event, id: 2, type: 'message.delta', data: { text: 'draft' } };
    const initial = advance(empty, delta);
    expect(advance(initial, delta)).toBe(initial);
    const reset = advance(initial, { ...event, id: 3, type: 'message.started' });
    expect(reset.draft).toBe('');
    const pending = advance(reset, event);
    expect(pending.pending).toEqual([event]);
    expect(advance(pending, { ...event, id: 52, type: 'approval.resolved' }).pending).toEqual([]);
    expect(advance(pending, { ...event, id: 54, type: 'run.cancelled' }).pending).toEqual([]);
  });
  it('fetches a patch only on the Changes tab and flags truncated diffs', async () => {
    const user = userEvent.setup();
    const { GET } = routeApi({
      [`GET ${base}/patch`]: () => ({ patch: '-wrong\n+fixed', truncated: true }),
    });
    const feed = advance(empty, { ...event, type: 'patch.ready', data: {} });
    renderWithProviders(
      <Inspector path={path} session={session} turn={session.turns[0]} feed={feed} />
    );
    expect(screen.getByText('Patch ready')).toBeVisible();
    expect(GET).not.toHaveBeenCalled();
    await user.click(screen.getByRole('tab', { name: 'Changes' }));
    expect(await screen.findByLabelText('Git patch')).toHaveTextContent('+fixed');
    expect(screen.getByText(/patch was truncated/)).toBeVisible();
    expect(GET).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('tab', { name: 'Usage' }));
    expect(screen.getByText('301')).toBeVisible();
  });
});
