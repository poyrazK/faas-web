import { afterEach, describe, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { followRun, reviewPath, type Progress } from './agent-sessions';

const path = { slug: 'shop', name: 'repair', session: 's1', run: 'r1' };
const delta: Progress = { id: 15, runId: path.run, type: 'message.delta', data: { text: 'café' } };
const end = { ...delta, id: 39, type: 'run.completed', data: {} };
const frame = (e: Progress) =>
  ['id: ' + e.id, 'event: ' + e.type, 'data: ' + JSON.stringify(e), '', ''].join('\r\n');
function stream(text: string) {
  const bytes = new TextEncoder().encode(text);
  const data = new ReadableStream<Uint8Array>({
    start(controller) {
      // Split both the UTF-8 text and CRLF frame delimiters.
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  return {
    data,
    response: new Response(null, {
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    }),
  };
}
afterEach(() => vi.restoreAllMocks());

describe('Session stream', () => {
  it('resumes after the last complete frame without replaying text or accepting a partial result', async () => {
    const get = spyApi('GET')
      .mockResolvedValueOnce(stream(': heartbeat\n\n' + frame(delta) + frame(end).slice(0, -1)))
      .mockResolvedValueOnce(stream(frame(delta) + frame(end)));
    const events: Progress[] = [];
    const reconnect = vi.fn();
    await followRun(path, new AbortController().signal, (e) => events.push(e), reconnect);
    expect(events).toEqual([delta, end]);
    expect(reconnect).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1]?.[1]).toMatchObject({
      params: { path, header: { 'Last-Event-ID': 15 } },
      parseAs: 'stream',
    });
  });
  it.each([
    frame({ ...delta, runId: 'r2' }),
    frame(delta).replace('id: 15', 'id: 1'),
    frame(delta).replace('event: message.delta', 'event: run.failed'),
  ])('rejects inconsistent events without reconnecting', async (text) => {
    const get = spyApi('GET').mockResolvedValue(stream(text));
    const receive = vi.fn();
    await expect(followRun(path, new AbortController().signal, receive, vi.fn())).rejects.toThrow(
      'Invalid session event'
    );
    expect(receive).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledOnce();
  });
  it('does not retry denied requests', async () => {
    const get = spyApi('GET').mockResolvedValue({
      response: new Response(null, { status: 403 }),
      error: { code: 'forbidden' },
    });
    await expect(
      followRun(path, new AbortController().signal, vi.fn(), vi.fn())
    ).rejects.toMatchObject({ status: 403 });
    expect(get).toHaveBeenCalledOnce();
  });
  it('releases the reader on navigation without cancelling the run', async () => {
    const controller = new AbortController();
    const cancel = vi.fn();
    const data = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(frame(delta) + frame(end)));
      },
      cancel,
    });
    const post = spyApi('POST');
    spyApi('GET').mockResolvedValue({
      data,
      response: new Response(null, { headers: { 'Content-Type': 'text/event-stream' } }),
    });
    const receive = vi.fn(() => controller.abort());
    await expect(followRun(path, controller.signal, receive, vi.fn())).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(receive).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledOnce();
    expect(data.locked).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
  it('restricts decisions to the selected run and a valid step', () => {
    expect(reviewPath(path, 'r1:agent.repair.approval.1.0').approval).toBe(
      'agent.repair.approval.1.0'
    );
    for (const id of [
      'r2:agent.repair.approval.1.0',
      'r1:agent.repair.approval.1.0/other',
      'r1:agent.repair.result.1.0',
    ])
      expect(() => reviewPath(path, id)).toThrow();
  });
});
