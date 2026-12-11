const rawId = /^[a-f0-9]{32}$/;
export const id = (value) => typeof value === 'string' && rawId.test(value) && !/^0+$/.test(value);
export const slug = (value) => typeof value === 'string' && /^trace-demo-[a-f0-9]{16}$/.test(value);
export const QUEUE = 'exportdemo';

export function readTrace(value) {
  const m = /^00-([a-f0-9]{32})-([a-f0-9]{16})-([a-f0-9]{2})$/.exec(value ?? '');
  return m && id(m[1]) && !/^0+$/.test(m[2]) ? m[1] : null;
}

export function createHandler({ apiOrigin = 'https://api.gregale.dev', send = fetch } = {}) {
  return async function producer(request, env) {
    const route = new URL(request.url).pathname;
    if (request.method === 'GET' && route === '/ready') return Response.json({ ready: true });
    if (request.method !== 'POST' || route !== '/exports')
      return new Response(null, { status: 404 });

    // Empty request: the only accepted input is a random synthetic marker.
    const marker = request.headers.get('x-demo-export-id');
    const parent = request.headers.get('traceparent');
    const traceId = readTrace(parent);
    if (
      request.body ||
      !id(marker) ||
      !traceId ||
      traceId !== request.headers.get('x-gregale-trace-id')
    ) {
      return Response.json(
        { error: 'expected_synthetic_marker_and_gateway_trace' },
        { status: 400 }
      );
    }
    if (!env.EXPORT_SEND_TOKEN || !slug(env.EXPORT_QUEUE_APP)) {
      return Response.json({ error: 'demo_not_configured' }, { status: 503 });
    }

    try {
      const reply = await send(`${apiOrigin}/v1/apps/${env.EXPORT_QUEUE_APP}/queues/send`, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: {
          authorization: `Bearer ${env.EXPORT_SEND_TOKEN}`,
          'content-type': 'application/json',
          'idempotency-key': `trace-demo-${marker}`,
          traceparent: parent,
        },
        body: JSON.stringify({
          queue_name: QUEUE,
          payload: { marker },
          retry_policy: { max_attempts: 2, base_seconds: 1, max_seconds: 1, jitter_seconds: 0 },
        }),
      });
      if (reply.status !== 201) throw new Error('enqueue_error');
      const receipt = await reply.json();
      if (!id(receipt.id) || !id(receipt.queue_binding_id) || receipt.trace_id !== traceId) {
        // Do not retry here: work may have been accepted without usable evidence.
        return Response.json({ error: 'queue_receipt_not_verified' }, { status: 502 });
      }
      return Response.json({ invocation_id: receipt.id }, { status: 202 });
    } catch {
      return Response.json({ error: 'queue_acceptance_not_verified' }, { status: 502 });
    }
  };
}

export default { fetch: createHandler() };
