// In-memory preview for dev:mock only. Model calls and workspace edits are scripted.
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Session, Turn, Progress } from '../src/lib/api/agent-sessions';

const file = 'src/checkout/total.ts';
const content =
  'export function total(subtotal: number, discount: number) {\n  return Math.max(0, subtotal - discount);\n}\n';
const patch = `diff --git a/${file} b/${file}
--- a/${file}
+++ b/${file}
@@ -1,3 +1,3 @@
 export function total(subtotal: number, discount: number) {
-  return subtotal + discount;
+  return Math.max(0, subtotal - discount);
 }
`;
const now = () => new Date().toISOString();
type Thread = { name: string; createdAt: string; session: Session };
type Execution = {
  thread: Thread;
  turn: Turn;
  events: Progress[];
  approval?: string;
  patch?: string;
  started: string;
  ended?: string;
};
const sessions = new Map<string, Thread>();
const runs = new Map<string, Execution>();
const requests = new Map<string, string>();
const names = ['repair', 'explain'];
const create = (name: string): Thread => {
  const id = randomUUID();
  const session: Session = {
    id,
    state: 'ready',
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    budget: { maxRuns: 10 },
    used: { tokens: 0, estimatedCostUSD: 0, toolCalls: 0, sandboxJobs: 0 },
    turns: [],
  };
  const thread = { name, createdAt: now(), session };
  sessions.set(id, thread);
  return thread;
};
function emit(r: Execution, type: string, data: Progress['data'] = {}) {
  r.events.push({ id: r.events.length + 1, type, runId: r.turn.runId, data });
}
function later(r: Execution, ms: number, fn: () => void) {
  setTimeout(() => {
    if (!r.ended) fn();
  }, ms);
}
function finish(r: Execution, answer: string, edited: boolean) {
  const s = r.thread.session;
  const usage = {
    tokens: edited ? 1272 : 744,
    toolCalls: edited ? 3 : 1,
    sandboxJobs: edited ? 1 : 0,
    estimatedCostUSD: edited ? 0.00684 : 0.00348,
  };
  emit(r, 'usage.updated', {
    turn: 2,
    inputTokens: edited ? 584 : 108,
    outputTokens: edited ? 88 : 36,
  });
  emit(r, 'usage.updated', { total: usage });
  if (edited) {
    r.patch = patch;
    emit(r, 'patch.ready', { truncated: false });
  }
  s.snapshotId = randomUUID();
  emit(r, 'workspace.saved');
  emit(r, 'workspace.closed');
  for (const k of Object.keys(usage) as (keyof typeof usage)[]) s.used[k] += usage[k];
  Object.assign(r.turn, { status: 'succeeded', text: answer, stopReason: 'end_turn' });
  s.state = s.turns.length >= 10 ? 'exhausted' : 'ready';
  r.ended = now();
  emit(r, 'message.completed', { text: answer });
  emit(r, 'run.completed', { status: 'succeeded', stopReason: 'end_turn' });
}
function streamAnswer(r: Execution, answer: string, edited: boolean) {
  emit(r, 'message.started', { turn: 2, invocation: 12 });
  const pieces = answer.match(/.{1,14}(?:\s|$)/g) ?? [answer];
  pieces.forEach((text, i) =>
    later(r, 110 * (i + 1), () => emit(r, 'message.delta', { text, turn: 2, invocation: 12 }))
  );
  later(r, 110 * (pieces.length + 1), () => finish(r, answer, edited));
}
function propose(r: Execution) {
  const name = 'agent.repair.approval.1.1';
  const id = r.turn.runId + ':' + name;
  r.turn.status = 'awaiting_event';
  r.approval = name;
  emit(r, 'approval.requested', { approvalId: id, tool: 'write_file', turn: 1, index: 1 });
}
function start(thread: Thread, message: string, seed = false, retryOf?: string) {
  const turn: Turn = { runId: randomUUID(), message, status: 'running', retryOf };
  const r: Execution = { thread, turn, events: [], started: now() };
  const s = thread.session;
  s.turns.push(turn);
  s.state = 'running';
  runs.set(turn.runId, r);
  emit(r, 'run.queued');
  emit(r, 'run.started');
  emit(r, 'workspace.ready');
  emit(r, 'tool.started', { turn: 1, index: 0, tool: 'read_file' });
  emit(r, 'tool.completed', { turn: 1, index: 0, tool: 'read_file', ok: true });
  emit(r, 'message.started', { turn: 1, invocation: 6 });
  const edit = thread.name === 'repair' && !s.turns.some((t) => runs.get(t.runId)?.patch);
  const note = edit
    ? 'The checkout total adds the discount instead of subtracting it. I’ll update the calculation and run the checkout tests.'
    : 'I’ll check the saved checkout calculation.';
  const review = () => {
    emit(r, 'usage.updated', { turn: 1, inputTokens: 528, outputTokens: 72 });
    if (edit) propose(r);
    else
      streamAnswer(
        r,
        thread.name === 'repair'
          ? 'The discount is subtracted from the subtotal. The result stays at zero when a discount exceeds the subtotal.'
          : 'The checkout helper calculates the final price from a subtotal and a discount.',
        false
      );
  };
  if (seed) {
    emit(r, 'message.delta', { turn: 1, invocation: 6, text: note });
    review();
  } else {
    const words = note.split(' ');
    words.forEach((word, i) =>
      later(r, 95 * (i + 1), () =>
        emit(r, 'message.delta', { turn: 1, invocation: 6, text: (i ? ' ' : '') + word })
      )
    );
    later(r, 95 * (words.length + 2), review);
  }
  return r;
}
const sample = create('repair');
start(sample, 'Fix the discount calculation in checkout and run the tests.', true);

function events(r: Execution, req: IncomingMessage, res: ServerResponse) {
  // The client may have navigated away during the mock latency delay.
  if (res.destroyed || res.writableEnded) return;
  let cursor = Number(req.headers['last-event-id'] ?? 0);
  if (r.ended && cursor >= r.events.length) {
    res.writeHead(204);
    res.end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const timer = setInterval(() => {
    for (const event of r.events.slice(cursor)) {
      res.write(
        'id: ' + event.id + '\nevent: ' + event.type + '\ndata: ' + JSON.stringify(event) + '\n\n'
      );
      cursor = event.id;
    }
    if (r.ended) res.end();
    else if (Date.now() - lastBeat > 10000) {
      lastBeat = Date.now();
      res.write(': heartbeat\n\n');
    }
  }, 75);
  let lastBeat = Date.now();
  timer.unref();
  res.once('close', () => clearInterval(timer));
}

export function diagnostics(id: string) {
  const run = runs.get(id);
  if (!run) return;
  return {
    run_id: id,
    workflow_name: run.thread.name,
    status: run.turn.status,
    observed_at: now(),
    state_reason: run.turn.status === 'awaiting_event' ? 'parked_wait' : run.turn.status,
    steps: steps(id),
    legacy_unpinned: false,
    due_age_seconds: 0,
    stale_lease: false,
  };
}
export function steps(id: string) {
  const r = runs.get(id);
  return r?.events
    .filter(
      (e) =>
        ['tool.completed', 'approval.requested', 'usage.updated'].includes(e.type) && !e.data.total
    )
    .map((e, i) => ({
      step_name: 'agent.' + r.thread.name + '.' + (e.data.tool ?? 'turn') + '.' + (i + 1),
      status: r.approval && e.type === 'approval.requested' ? 'awaiting_event' : 'succeeded',
      attempt: 1,
      created_at: r.started,
      started_at: r.started,
      finished_at: r.ended ?? (e.type === 'approval.requested' ? null : now()),
    }));
}
type Request = {
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
  req: IncomingMessage;
  res: ServerResponse;
};
type Register = (method: string, path: string, fn: (ctx: Request) => unknown) => void;
export function registerSessionAgents(
  route: Register,
  Problem: new (status: number, code: string, detail?: string) => Error
) {
  const base = '/v1/apps/{slug}/workflows/{name}/agent-sessions';
  const runPath = base + '/{session}/runs/{run}';
  const conflict = () => new Problem(409, 'conflict', 'The request is no longer pending.');
  const find = ({ params: p }: Request) => {
    const t = sessions.get(p.session);
    if (!t || p.slug !== 'api-gateway' || t.name !== p.name)
      throw new Problem(404, 'session_not_found');
    return t;
  };
  const run = (ctx: Request) => {
    const r = runs.get(ctx.params.run);
    if (!r || r.thread !== find(ctx)) throw new Problem(404, 'run_not_found');
    return r;
  };
  const key = (ctx: Request) => ctx.req.url + '|' + ctx.req.headers['idempotency-key'];
  route('GET', '/v1/apps/{slug}/session-agents', ({ params }) => ({
    items: params.slug === 'api-gateway' ? names : [],
  }));
  route('GET', base, ({ params, query }) => {
    const q = query.get('q')?.toLowerCase() ?? '';
    const items = Array.from(sessions.values())
      .reverse()
      .filter(
        (t) =>
          params.slug === 'api-gateway' &&
          t.name === params.name &&
          (t.session.id.includes(q) ||
            t.session.turns.some((turn) => turn.message.toLowerCase().includes(q)))
      )
      .map(({ session: s, createdAt }) => ({
        id: s.id,
        title: s.turns[0]?.message.slice(0, 100) ?? '',
        createdAt,
        state: s.state,
        count: s.turns.length,
      }));
    const offset = items.findIndex((t) => t.id === query.get('after')) + 1;
    const result = items.slice(offset, offset + Number(query.get('limit') ?? 20));
    return {
      items: result,
      next: result.length + offset < items.length ? result.at(-1)?.id : undefined,
    };
  });
  route('POST', base, (ctx) => {
    if (ctx.params.slug !== 'api-gateway' || !names.includes(ctx.params.name))
      throw new Problem(404, 'not_found');
    const id = requests.get(key(ctx));
    if (id) return sessions.get(id)?.session;
    const t = create(ctx.params.name);
    requests.set(key(ctx), t.session.id);
    return t.session;
  });
  route('GET', base + '/{session}', (ctx) => find(ctx).session);
  const admit = (ctx: Request, retry?: Execution) => {
    const t = find(ctx);
    const id = requests.get(key(ctx));
    if (id) return runs.get(id)?.turn;
    if (
      t.session.state !== 'ready' ||
      (retry &&
        (!['failed', 'cancelled'].includes(retry.turn.status) ||
          t.session.turns.at(-1) !== retry.turn))
    )
      throw conflict();
    const r = start(t, retry?.turn.message ?? String(ctx.body.message), false, retry?.turn.runId);
    requests.set(key(ctx), r.turn.runId);
    return r.turn;
  };
  route('POST', base + '/{session}/messages', (ctx) => admit(ctx));
  route('POST', runPath + '/retry', (ctx) => admit(ctx, run(ctx)));
  route('POST', runPath + '/cancel', (ctx) => {
    const r = run(ctx);
    if (!r.ended) {
      r.ended = now();
      r.approval = undefined;
      r.turn.status = 'cancelled';
      r.thread.session.state = r.thread.session.turns.length >= 10 ? 'exhausted' : 'ready';
      emit(r, 'run.cancelled', { status: 'cancelled', stopReason: '' });
    }
    return r.turn;
  });
  route('GET', runPath + '/events', (ctx) => events(run(ctx), ctx.req, ctx.res));
  route('GET', runPath + '/patch', (ctx) => {
    const r = run(ctx);
    if (!r.patch) throw new Problem(404, 'no_patch');
    return { patch: r.patch, truncated: false };
  });
  const review = runPath + '/approvals/{approval}';
  const pending = (ctx: Request) => {
    const r = run(ctx);
    if (!r.approval || r.approval !== ctx.params.approval) throw conflict();
    return r;
  };
  route('GET', review, (ctx) => {
    const r = pending(ctx);
    return {
      runId: r.turn.runId,
      tool: 'write_file',
      input: { path: file, content },
      approvalId: r.turn.runId + ':' + r.approval,
    };
  });
  route('POST', review, (ctx) => {
    const r = pending(ctx);
    const approvalId = r.turn.runId + ':' + r.approval;
    r.approval = undefined;
    r.turn.status = 'running';
    const approved = ctx.body.approved === true;
    emit(r, 'approval.resolved', { approvalId, approved, tool: 'write_file', turn: 1, index: 1 });
    if (approved) {
      emit(r, 'tool.started', { tool: 'write_file', turn: 1, index: 1 });
      later(r, 250, () => {
        emit(r, 'tool.completed', { tool: 'write_file', ok: true, turn: 1, index: 1 });
        emit(r, 'workspace.changed', { path: file, turn: 1, index: 1 });
        emit(r, 'tool.started', { tool: 'exec', turn: 1, index: 2 });
      });
      later(r, 850, () => {
        emit(r, 'tool.completed', { tool: 'exec', turn: 1, index: 2, ok: true, exitCode: 0 });
        streamAnswer(
          r,
          'Fixed the checkout total. Discounts now reduce the price without making it negative. All 12 checkout tests passed.',
          true
        );
      });
    } else streamAnswer(r, 'I kept the original file. No changes were made.', false);
    return { approvalId, approved };
  });
}
