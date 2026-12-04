import { strict as assert } from 'node:assert';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { createHandler, QUEUE, readTrace } from './handler.js';
import { drill, traceEvidence } from './verify.mjs';

const traceId = '1'.repeat(32);
const producerApp = 'trace-demo-0123456789abcdef';
const queueApp = 'trace-demo-abcdef0123456789';
const invocationId = '2'.repeat(32);
const requestId = '3'.repeat(32);
const bindingId = '4'.repeat(32);
const fixedMarker = '5'.repeat(32);
const traceparent = `00-${traceId}-${'6'.repeat(16)}-01`;
const config = {
  apiOrigin: 'https://control.invalid',
  producerUrl: 'https://producer.invalid',
  producerApp,
  queueApp,
  ingressToken: 'ingress-test',
  consumeToken: 'consume-test',
  traceToken: 'trace-test',
};
const env = { EXPORT_QUEUE_APP: queueApp, EXPORT_SEND_TOKEN: 'send-test' };

function evidence(trace = traceId, parent = traceparent) {
  return {
    trace_id: trace,
    matches: [{ app: producerApp, request: { request_id: requestId } }],
    invocations: [
      {
        app: queueApp,
        id: invocationId,
        source: 'queue',
        state: 'completed',
        attempts: 2,
        queue_name: QUEUE,
        traceparent: parent,
        created_at: '2026-01-01T00:00:00Z',
        started_at: '2026-01-01T00:00:02Z',
        completed_at: '2026-01-01T00:00:03Z',
      },
    ],
  };
}

test('W3C parser refuses zero IDs and a v00 extension', () => {
  assert.equal(readTrace(traceparent), traceId);
  assert.equal(readTrace(`00-${'0'.repeat(32)}-${'6'.repeat(16)}-01`), null);
  assert.equal(readTrace(`00-${traceId}-${'0'.repeat(16)}-01`), null);
  assert.equal(readTrace(`${traceparent}-extra`), null);
});

test('producer does not enqueue invalid context, a request body, or an arbitrary destination', async () => {
  const handler = createHandler({ send: () => assert.fail('Unexpected outbound request') });
  const newReq = (extra) =>
    new Request('https://producer.invalid/exports', {
      method: 'POST',
      headers: { 'x-demo-export-id': fixedMarker, traceparent, 'x-gregale-trace-id': traceId },
      ...extra,
    });
  assert.equal((await handler(newReq({ headers: {} }), env)).status, 400);
  assert.equal((await handler(newReq({ body: 'customer data' }), env)).status, 400);
  assert.equal(
    (await handler(newReq(), { ...env, EXPORT_QUEUE_APP: 'existing-billing' })).status,
    503
  );
});

test('producer rejects a queue receipt from another trace without retrying', async () => {
  let sent = 0;
  const handler = createHandler({
    send: () => {
      sent++;
      return Response.json(
        { id: invocationId, queue_binding_id: bindingId, trace_id: bindingId },
        { status: 201 }
      );
    },
  });
  const request = new Request('https://producer.invalid/exports', {
    method: 'POST',
    headers: { 'x-demo-export-id': fixedMarker, traceparent, 'x-gregale-trace-id': traceId },
  });
  assert.equal((await handler(request, env)).status, 502);
  assert.equal(sent, 1);
});

function fixture({ wrongLease = false } = {}) {
  const seen = [];
  let parent,
    marker,
    activeTrace,
    phase = 0,
    tracePolls = 0;
  const handler = createHandler({
    apiOrigin: config.apiOrigin,
    send: async (url, options) => {
      const headers = new Headers(options.headers);
      assert.equal(url, `${config.apiOrigin}/v1/apps/${queueApp}/queues/send`);
      assert.equal(headers.get('authorization'), 'Bearer send-test');
      assert.equal(headers.get('traceparent'), parent);
      assert.equal(headers.get('idempotency-key'), `trace-demo-${marker}`);
      assert.deepEqual(Object.keys(JSON.parse(options.body).payload), ['marker']);
      seen.push('enqueue');
      return Response.json(
        { id: invocationId, queue_binding_id: bindingId, trace_id: activeTrace },
        { status: 201 }
      );
    },
  });
  const send = async (url, options) => {
    const request = new Request(url, options);
    const auth = request.headers.get('authorization');
    if (request.url === `${config.producerUrl}/exports`) {
      assert.equal(auth, 'Bearer ingress-test');
      marker = request.headers.get('x-demo-export-id');
      parent = request.headers.get('traceparent');
      activeTrace = readTrace(parent);
      const response = await handler(
        new Request(request, {
          headers: {
            'x-demo-export-id': marker,
            traceparent: parent,
            'x-gregale-trace-id': activeTrace,
          },
        }),
        env
      );
      response.headers.set('x-gregale-trace-id', activeTrace);
      response.headers.set('x-faas-request-id', requestId);
      return response;
    }
    if (request.url.startsWith(`${config.apiOrigin}/v1/account/traces/`)) {
      assert.equal(auth, 'Bearer trace-test');
      assert.equal(request.url.split('/').at(-1), activeTrace);
      assert.equal(phase, 4);
      if (++tracePolls === 1) return new Response(null, { status: 404 });
      return Response.json(evidence(activeTrace, parent));
    }
    assert.equal(auth, 'Bearer consume-test');
    const base = `${config.apiOrigin}/v1/apps/${queueApp}/queues/${QUEUE}/leases`;
    const body = await request.json();
    if (request.url === base && (phase === 0 || phase === 2)) {
      assert.equal(body.max_messages, 1);
      const attempt = phase === 0 ? 1 : 2;
      phase++;
      seen.push(`lease-${attempt}`);
      return Response.json({
        messages: [
          {
            id: wrongLease ? bindingId : invocationId,
            attempt,
            receipt: `receipt-${attempt}`,
            payload: { marker },
            headers: { Traceparent: parent },
          },
        ],
      });
    }
    const action = phase === 1 ? 'nack' : 'ack';
    assert.equal(request.url, `${base}:${action}`);
    assert.deepEqual(body.receipts, [phase === 1 ? 'receipt-1' : 'receipt-2']);
    phase++;
    seen.push(action);
    return Response.json({ succeeded: body.receipts, failed: [] });
  };
  return { send, seen };
}

test('one mocked trace joins matching HTTP request and two queue attempts', async () => {
  const { send, seen } = fixture();
  const result = await drill(config, { send, sleep: () => {} });
  assert.deepEqual(seen, ['enqueue', 'lease-1', 'nack', 'lease-2', 'ack']);
  assert.equal(result.requestId, requestId);
  assert.equal(result.invocationId, invocationId);
  assert.equal(result.attempts, 2);
  assert.equal(result.totalQueueMs, 3000);
  assert.equal(result.enqueueToLatestClaimMs, 2000);
  assert.equal(result.latestClaimToCompleteMs, 1000);
  assert.equal(
    result.exportSha256,
    createHash('sha256').update('status,count\nready,1\n').digest('hex')
  );
  assert.doesNotMatch(JSON.stringify(result), /receipt|test-token/);
});

test('unexpected lease is never acknowledged or nacked', async () => {
  const { send, seen } = fixture({ wrongLease: true });
  await assert.rejects(
    drill(config, { send, sleep: () => {} }),
    /did not match this exact synthetic/
  );
  assert.deepEqual(seen, ['enqueue', 'lease-1']);
});

test('trace evidence rejects a partial, inferred-only, or incomplete result', () => {
  const scope = { traceId, requestId, invocationId, producerApp, queueApp };
  assert.equal(traceEvidence({ ...evidence(), partial: true }, scope), null);
  const inferred = evidence();
  inferred.matches[0].request.trace_inferred = true;
  assert.equal(traceEvidence(inferred, scope), null);
  const wrong = evidence();
  wrong.invocations[0].traceparent = traceparent.replace(traceId, bindingId);
  assert.equal(traceEvidence(wrong, scope), null);
  const pending = evidence();
  pending.invocations[0].state = 'dispatching';
  assert.equal(traceEvidence(pending, scope), null);
});
