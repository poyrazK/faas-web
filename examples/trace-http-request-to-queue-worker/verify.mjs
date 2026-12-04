import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { id, slug, readTrace, QUEUE } from './handler.js';

const newId = () => randomBytes(16).toString('hex');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function jsonFetch(send, url, token, body, expected = 200) {
  const response = await send(url, {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status !== expected) {
    if (!body && expected === 200 && response.status === 404) return null;
    throw new Error(`Unexpected API HTTP ${response.status}`);
  }
  return response.json();
}

export function traceEvidence(trace, { traceId, requestId, invocationId, producerApp, queueApp }) {
  if (trace?.trace_id !== traceId || trace.partial || trace.errors?.length) return null;
  if (
    !trace.matches?.some(
      (row) =>
        row.app === producerApp &&
        row.request?.request_id === requestId &&
        row.request.trace_inferred !== true
    )
  ) {
    return null;
  }
  const task = trace.invocations?.find((row) => row.app === queueApp && row.id === invocationId);
  if (
    !task ||
    task.source !== 'queue' ||
    task.queue_name !== QUEUE ||
    readTrace(task.traceparent) !== traceId
  ) {
    return null;
  }
  if (['failed', 'dead_letter', 'cancelled', 'expired', 'superseded'].includes(task.state)) {
    throw new Error(`Invocation ended in ${task.state}`);
  }
  if (task.state !== 'completed' || task.attempts !== 2) return null;
  const [created, latestClaim, completed] = [
    task.created_at,
    task.started_at,
    task.completed_at,
  ].map(Date.parse);
  if (
    ![created, latestClaim, completed].every(Number.isFinite) ||
    created > latestClaim ||
    latestClaim > completed
  ) {
    throw new Error('Trace lacked ordered lifecycle timestamps');
  }
  return {
    enqueueToLatestClaimMs: latestClaim - created,
    latestClaimToCompleteMs: completed - latestClaim,
    totalQueueMs: completed - created,
  };
}

export async function drill(config, { send = fetch, sleep = pause, timeoutMs = 120000 } = {}) {
  const { apiOrigin, producerUrl, producerApp, queueApp, ingressToken, consumeToken, traceToken } =
    config;
  if (
    !slug(producerApp) ||
    !slug(queueApp) ||
    producerApp === queueApp ||
    !ingressToken ||
    !consumeToken ||
    !traceToken
  ) {
    throw new Error('Two distinct disposable trace-demo apps and three credentials are required');
  }

  const marker = newId();
  const expectedTrace = newId();
  const response = await send(new URL('/exports', producerUrl), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    headers: {
      authorization: `Bearer ${ingressToken}`,
      'x-demo-export-id': marker,
      traceparent: `00-${expectedTrace}-${randomBytes(8).toString('hex')}-01`,
    },
  });
  if (response.status !== 202)
    throw new Error(`Producer did not confirm enqueue: HTTP ${response.status}`);
  const { invocation_id: invocationId } = await response.json();
  const traceId = response.headers.get('x-gregale-trace-id');
  const requestId = response.headers.get('x-faas-request-id');
  if (
    !id(invocationId) ||
    traceId !== expectedTrace ||
    !id(requestId) ||
    requestId === traceId ||
    marker === traceId
  ) {
    throw new Error('Expected separate request, trace, queue and test identities');
  }

  const deadline = Date.now() + timeoutMs;
  const leaseUrl = `${apiOrigin}/v1/apps/${queueApp}/queues/${QUEUE}/leases`;
  async function lease(attempt) {
    for (let polls = 0; polls < 30 && Date.now() < deadline; polls++) {
      const batch = await jsonFetch(send, leaseUrl, consumeToken, {
        max_messages: 1,
        visibility_timeout_seconds: 30,
        wait_seconds: 2,
      });
      assert.ok(
        Array.isArray(batch?.messages) && batch.messages.length <= 1,
        'Unexpected lease response'
      );
      if (batch.messages.length === 0) {
        await sleep(250);
        continue;
      }
      const message = batch.messages[0];
      const context = Object.entries(message.headers ?? {}).find(
        ([key]) => key.toLowerCase() === 'traceparent'
      )?.[1];
      if (
        message.id !== invocationId ||
        message.attempt !== attempt ||
        message.payload?.marker !== marker ||
        readTrace(context) !== traceId ||
        typeof message.receipt !== 'string' ||
        !message.receipt
      ) {
        throw new Error('Leased message did not match this exact synthetic invocation and trace');
      }
      return message.receipt;
    }
    throw new Error(`Timed out waiting for attempt ${attempt}`);
  }
  async function settle(action, receipt) {
    const result = await jsonFetch(send, `${leaseUrl}:${action}`, consumeToken, {
      receipts: [receipt],
      ...(action === 'nack' ? { delay_seconds: 2, error: 'synthetic_export_failure' } : {}),
    });
    if (
      !Array.isArray(result?.succeeded) ||
      result.succeeded.length !== 1 ||
      result.succeeded[0] !== receipt ||
      !Array.isArray(result.failed) ||
      result.failed.length !== 0
    ) {
      throw new Error(`Queue did not confirm ${action} for the exact receipt`);
    }
  }

  const first = await lease(1);
  await settle('nack', first);
  const second = await lease(2);
  if (first === second) throw new Error('Retry did not issue a fresh lease receipt');
  // Pure compute: this demo does not write a file or make external changes.
  const exportSha256 = createHash('sha256').update('status,count\nready,1\n').digest('hex');
  await settle('ack', second);

  const scope = { traceId, requestId, invocationId, producerApp, queueApp };
  for (let polls = 0; polls < 30 && Date.now() < deadline; polls++) {
    const trace = await jsonFetch(send, `${apiOrigin}/v1/account/traces/${traceId}`, traceToken);
    const timing = traceEvidence(trace, scope);
    if (timing) return { traceId, requestId, invocationId, attempts: 2, exportSha256, ...timing };
    await sleep(1000);
  }
  throw new Error('Worker completed but the exact correlated trace evidence was not verified');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { PRODUCER_URL, PRODUCER_APP, QUEUE_APP, INGRESS_TOKEN, CONSUME_TOKEN, TRACE_TOKEN } =
    process.env;
  try {
    // Match the literal origin, not a suffix or the URL parser's normalized hostname.
    // This also rejects explicit ports, credentials, paths, and lookalike subdomains.
    const origin = `https://${PRODUCER_APP}.gregale.app`;
    if (!slug(PRODUCER_APP) || (PRODUCER_URL !== origin && PRODUCER_URL !== origin + '/')) {
      throw new Error(
        'Use the exact HTTPS <producer-slug>.gregale.app origin for the new producer'
      );
    }
    const url = new URL(PRODUCER_URL);
    console.log(
      JSON.stringify(
        await drill({
          apiOrigin: 'https://api.gregale.dev',
          producerUrl: url,
          producerApp: PRODUCER_APP,
          queueApp: QUEUE_APP,
          ingressToken: INGRESS_TOKEN,
          consumeToken: CONSUME_TOKEN,
          traceToken: TRACE_TOKEN,
        })
      )
    );
  } catch (error) {
    // Do not print raw HTTP bodies, request headers or lease receipts.
    console.error(error.message);
    process.exitCode = 1;
  }
}
