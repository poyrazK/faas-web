import { randomUUID } from 'node:crypto';
import type { components } from '../src/lib/api/schema';
import { AgentProblem } from './agents';
import { EMPTY } from './data';

type S = components['schemas'];
type Run = S['HostedAgentRun'];
type Request = S['HostedAgentApproval'];

const at = (offset = 0) => new Date(Date.now() + offset).toISOString();
const running: Run = {
  id: randomUUID(),
  agent: 'triage',
  agent_id: randomUUID(),
  agent_version: 3,
  trigger: 'github',
  github: { repository: 'acme/shop', number: 184 },
  state: 'running',
  attempt: 1,
  timeout_sec: 900,
  queued_at: at(-95_000),
  started_at: at(-93_000),
  running_at: at(-91_000),
};
const finished: Run = {
  ...running,
  id: randomUUID(),
  trigger: 'manual',
  github: undefined,
  state: 'succeeded',
  queued_at: at(-900_000),
  started_at: at(-899_000),
  running_at: at(-895_000),
  finished_at: at(-845_000),
};
const runs: Run[] = EMPTY ? [] : [running, finished];
const request: Request = {
  id: randomUUID(),
  run_id: running.id,
  tool: 'web_fetch',
  state: 'pending',
  arguments_summary: '{"url":"https://example.org/changelog"}',
  arguments_sha256: 'd'.repeat(64),
  created_at: at(-30_000),
  expires_at: at(600_000),
};

export function find(id: string) {
  const run = runs.find((item) => item.id === id);
  if (!run) throw new AgentProblem(404, 'agent_run_not_found', 'Run not found.');
  return run;
}
export function requests(id: string) {
  const run = find(id);
  if (request.state === 'pending' && Date.parse(request.expires_at) <= Date.now())
    request.state = 'expired';
  return { items: run.id === request.run_id ? [request] : [] };
}
export function list(query: URLSearchParams) {
  const state = query.get('state');
  const filtered = runs.filter((run) =>
    state === 'awaiting_approval'
      ? requests(run.id).items.some((item) => item.state === 'pending')
      : !state || run.state === state
  );
  const cursor = filtered.findIndex((run) => run.id === query.get('before')) + 1;
  const limit = Number(query.get('limit') ?? 50);
  const items = filtered.slice(cursor, cursor + limit);
  return {
    items,
    next_before: cursor + items.length < filtered.length ? items.at(-1)?.id : undefined,
  };
}
export function decide(id: string, approval: string, value: unknown) {
  const item = requests(id).items.find((a) => a.id === approval);
  if (!item) throw new AgentProblem(404, 'not_found', 'Unknown tool request.');
  if (item.state !== 'pending')
    throw new AgentProblem(409, 'agent_run_approval_closed', 'The request has closed.');
  const body = value as S['HostedAgentDecision'];
  if (!['approve', 'deny'].includes(body?.decision))
    throw new AgentProblem(400, 'validation_error', 'Unknown decision.');
  item.state = body.decision === 'approve' ? 'approved' : 'denied';
  item.decided_at = at();
  item.note = body.note;
  return item;
}
export function cancel(id: string) {
  const run = find(id);
  if (!run.finished_at) {
    for (const item of requests(id).items) if (item.state === 'pending') item.state = 'closed';
    run.cancel_requested_at = at();
    run.finished_at = at();
    run.state = 'cancelled';
  }
  return run;
}
export function outputs(id: string): S['HostedAgentOutputs'] {
  const run = find(id);
  if (!run.finished_at)
    throw new AgentProblem(409, 'agent_run_not_finished', 'Outputs are still pending.');
  if (run.state === 'cancelled') return { files: [], log_tail: '', log_truncated: false };
  return {
    result: { summary: 'Reviewed the release notes.' },
    files: [{ name: 'review.md', size: 562, sha256: 'b'.repeat(64) }],
    log_tail: 'Review complete.',
    log_truncated: false,
  };
}
