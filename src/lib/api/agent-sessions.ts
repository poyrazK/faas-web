import { api, ApiError, unwrap } from './client';
import type { components } from './schema';

export type Session = components['schemas']['WorkflowAgentSession'];
export type Turn = components['schemas']['WorkflowAgentTurn'];
export type Agent = { slug: string; name: string };
export type Run = Agent & { session: string; run: string };
export type Progress = { id: number; runId: string; type: string; data: Record<string, unknown> };
const base = '/v1/apps/{slug}/workflows/{name}/agent-sessions';
const sessionPath = `${base}/{session}` as const;
const runPath = `${sessionPath}/runs/{run}` as const;
const approvalPath = `${runPath}/approvals/{approval}` as const;
const discovery = '/v1/apps/{slug}/session-agents';
const header = (key: string) => ({ 'Idempotency-Key': key });
export const active = (status?: string) =>
  ['running', 'pending', 'awaiting_event'].includes(status ?? '');
export const terminal = (type?: string) =>
  type === 'run.completed' || type === 'run.cancelled' || type === 'run.failed';

export function reviewPath(run: Run, id: unknown) {
  if (typeof id !== 'string' || !id.startsWith(run.run + ':'))
    throw new Error('Mismatched approval request.');
  const approval = id.slice(run.run.length + 1);
  if (!/^agent\.[a-zA-Z0-9_-]{1,40}\.approval\.[1-9]\d{0,3}\.\d{1,5}$/.test(approval))
    throw new Error('Invalid approval request.');
  return { ...run, approval };
}

export const sessions = {
  discover: (slug: string, signal: AbortSignal) =>
    unwrap(api.GET(discovery, { params: { path: { slug } }, signal })),
  list: (path: Agent, q: string, after: string | undefined, signal: AbortSignal) =>
    unwrap(
      api.GET(base, { params: { path, query: { q: q || undefined, after, limit: 20 } }, signal })
    ),
  create: (path: Agent, key: string) =>
    unwrap(api.POST(base, { params: { path, header: header(key) }, body: {} })),
  get: (path: Agent & { session: string }, signal: AbortSignal) =>
    unwrap(api.GET(sessionPath, { params: { path }, signal })),
  send: (path: Agent & { session: string }, message: string, key: string) =>
    unwrap(
      api.POST(`${sessionPath}/messages`, {
        params: { path, header: header(key) },
        body: { message },
      })
    ),
  retry: (path: Run, key: string) =>
    unwrap(api.POST(`${runPath}/retry`, { params: { path, header: header(key) } })),
  cancel: (path: Run) => unwrap(api.POST(`${runPath}/cancel`, { params: { path } })),
  patch: (path: Run, signal: AbortSignal) =>
    unwrap(api.GET(`${runPath}/patch`, { params: { path }, signal })),
  review: async (run: Run, id: string, tool: string, signal: AbortSignal) => {
    const request = await unwrap(
      api.GET(approvalPath, { params: { path: reviewPath(run, id) }, signal })
    );
    if (
      request.runId !== run.run ||
      request.approvalId !== id ||
      request.tool !== tool ||
      !('input' in request)
    )
      throw new Error('The proposed action changed. Refresh the run.');
    return request;
  },
  decide: (run: Run, id: string, approved: boolean, reason: string) =>
    unwrap(
      api.POST(approvalPath, {
        params: { path: reviewPath(run, id) },
        body: { approved, ...(!approved && reason.trim() && { reason: reason.trim() }) },
      })
    ),
};

class InvalidStream extends Error {}
function parseFrame(frame: string, runId: string): Progress | undefined {
  const lines = frame.split(/\r?\n/);
  const data = lines.filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart());
  if (!data.length) return;
  const id = Number(lines.find((l) => l.startsWith('id:'))?.slice(3));
  const type = lines
    .find((l) => l.startsWith('event:'))
    ?.slice(6)
    .trim();
  let event: Progress;
  try {
    event = JSON.parse(data.join('\n'));
  } catch {
    throw new InvalidStream('Unreadable session event.');
  }
  if (
    !type ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    event?.id !== id ||
    event.type !== type ||
    event.runId !== runId ||
    !event.data ||
    typeof event.data !== 'object' ||
    Array.isArray(event.data) ||
    ((type === 'message.delta' || type === 'message.completed') &&
      typeof event.data.text !== 'string')
  ) {
    throw new InvalidStream('Invalid session event.');
  }
  return event;
}

async function* frames(path: Run, after: number, signal: AbortSignal) {
  const connect = new AbortController();
  const timeout = setTimeout(() => connect.abort(), 18000);
  const combined = AbortSignal.any([signal, connect.signal]);
  const response = await api
    .GET(`${runPath}/events`, {
      params: { path, header: after ? { 'Last-Event-ID': after } : {} },
      headers: { Accept: 'text/event-stream' },
      signal: combined,
      parseAs: 'stream',
    })
    .finally(() => clearTimeout(timeout));
  if (response.response.status === 204) return true;
  const body = await unwrap(Promise.resolve(response));
  if (!body || !response.response.headers.get('content-type')?.startsWith('text/event-stream')) {
    await body?.cancel();
    throw new InvalidStream('Expected a session event stream.');
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const idle = setTimeout(() => connect.abort(), 60000);
      const { done, value } = await reader.read().finally(() => clearTimeout(idle));
      if (done) return false;
      buffer += decoder.decode(value, { stream: true });
      for (;;) {
        const boundary = /\r?\n\r?\n/.exec(buffer);
        if ((boundary?.index ?? buffer.length) > 262144)
          throw new InvalidStream('Session event exceeded the size limit.');
        if (!boundary) break;
        const event = parseFrame(buffer.slice(0, boundary.index), path.run);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (event) yield event;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function backoff(signal: AbortSignal, ms: number) {
  return new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
  });
}

// Only advance the exclusive cursor after a complete, validated frame. A
// dropped reader never sends an approval, a message or a cancellation.
export async function followRun(
  path: Run,
  signal: AbortSignal,
  receive: (event: Progress) => void,
  reconnecting: () => void,
  after = 0
) {
  let failures = 0;
  for (;;) {
    signal.throwIfAborted();
    try {
      const stream = frames(path, after, signal);
      try {
        for (;;) {
          const record = await stream.next();
          signal.throwIfAborted();
          if (record.done) {
            if (record.value) return;
            break;
          }
          const event = record.value;
          if (event.id <= after) continue;
          receive(event);
          after = event.id;
          failures = 0;
          if (terminal(event.type)) return;
        }
      } finally {
        await stream.return(false);
      }
    } catch (error) {
      signal.throwIfAborted();
      if (
        error instanceof InvalidStream ||
        (error instanceof ApiError && error.status < 500 && ![408, 429].includes(error.status))
      )
        throw error;
    }
    if (failures >= 5) throw new Error('Live updates stopped. Reconnect to continue watching.');
    reconnecting();
    await backoff(signal, 250 * 2 ** failures++);
  }
}
