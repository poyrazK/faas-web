import { once } from 'node:events';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWebhookTesterServer } from './server.mjs';

const ORIGIN = 'https://gregale.dev';

async function start(options = {}) {
  const server = createWebhookTesterServer({ allowedOrigins: [ORIGIN], ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, init = {}) => fetch(base + path, init);
  const close = () =>
    new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
  return { server, base, call, close };
}

async function createBin(call, body, headers = {}) {
  const res = await call('/api/bins', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { res, json: await res.json() };
}

function list(call, bin, query = '') {
  return call(`/api/bins/${bin.id}/requests${query}`, {
    headers: { authorization: `Bearer ${bin.key}` },
  });
}

test('captures a webhook with its headers and body, minus cookies and proxy headers', async (t) => {
  const { call, close } = await start();
  t.after(close);
  const { res: created, json: bin } = await createBin(call);
  assert.equal(created.status, 201);
  assert.match(bin.id, /^[A-Za-z0-9_-]{16}$/);
  assert.ok(bin.key.length >= 32);
  assert.equal(bin.status, 200);

  const hook = await call(`/h/${bin.id}/stripe?mode=test`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'stripe-signature': 't=1,v1=abc',
      cookie: 'session=secret',
      'x-forwarded-for': '203.0.113.9, 10.0.0.1',
      'x-faas-request-id': 'internal',
      traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      'x-gregale-trace-id': 'trace',
    },
    body: '{"type":"invoice.paid"}',
  });
  assert.equal(hook.status, 200);
  assert.deepEqual(await hook.json(), { received: true });
  assert.equal(hook.headers.get('access-control-allow-origin'), '*');
  assert.equal(hook.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(
    hook.headers.get('content-security-policy'),
    "default-src 'none'; frame-ancestors 'none'"
  );

  const page = await (await list(call, bin)).json();
  assert.equal(page.requests.length, 1);
  const [entry] = page.requests;
  assert.equal(entry.seq, 1);
  assert.equal(entry.method, 'POST');
  assert.equal(entry.path, `/h/${bin.id}/stripe?mode=test`);
  assert.equal(entry.ip, '203.0.113.9');
  assert.equal(entry.body, '{"type":"invoice.paid"}');
  assert.equal(entry.bodyEncoding, 'utf8');
  assert.equal(entry.size, 23);
  const names = entry.headers.map(([name]) => name.toLowerCase());
  assert.ok(names.includes('stripe-signature'));
  for (const dropped of [
    'cookie',
    'x-forwarded-for',
    'x-faas-request-id',
    'traceparent',
    'x-gregale-trace-id',
  ]) {
    assert.ok(!names.includes(dropped), `${dropped} must not be stored`);
  }
  assert.equal(page.bin.received, 1);
});

test('the API needs the bin key and hides whether a bin exists', async (t) => {
  const { call, close } = await start();
  t.after(close);
  const { json: bin } = await createBin(call);
  assert.equal((await list(call, { ...bin, key: 'wrong' })).status, 404);
  assert.equal((await call(`/api/bins/${bin.id}/requests`)).status, 404);
  assert.equal((await list(call, { id: 'AAAAAAAAAAAAAAAA', key: bin.key })).status, 404);
  assert.equal((await call('/h/AAAAAAAAAAAAAAAA', { method: 'POST' })).status, 404);
});

test('answers with the chosen status and never echoes the request', async (t) => {
  const { call, close } = await start();
  t.after(close);
  const { json: bin } = await createBin(call, { status: 503 });
  const failing = await call(`/h/${bin.id}`, { method: 'POST', body: '<script>alert(1)</script>' });
  assert.equal(failing.status, 503);
  const text = await failing.text();
  assert.ok(!text.includes('script'));
  assert.equal(failing.headers.get('content-type'), 'application/json; charset=utf-8');

  const patched = await call(`/api/bins/${bin.id}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${bin.key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ status: 204 }),
  });
  assert.equal(patched.status, 200);
  assert.equal((await patched.json()).status, 204);
  const empty = await call(`/h/${bin.id}`, { method: 'POST', body: 'x' });
  assert.equal(empty.status, 204);
  assert.equal(await empty.text(), '');

  const invalid = await createBin(call, { status: 302 });
  assert.equal(invalid.res.status, 400);
  assert.ok(invalid.json.allowed.includes(200));
});

test('a waiting poll returns as soon as a request arrives', async (t) => {
  const { call, close } = await start();
  t.after(close);
  const { json: bin } = await createBin(call);
  const started = Date.now();
  const poll = list(call, bin, '?after=0&wait=10');
  setTimeout(() => call(`/h/${bin.id}`, { method: 'PUT', body: 'hi' }), 100);
  const page = await (await poll).json();
  assert.equal(page.requests.length, 1);
  assert.equal(page.requests[0].method, 'PUT');
  assert.ok(Date.now() - started < 5000);

  const later = await (await list(call, bin, '?after=1')).json();
  assert.deepEqual(later.requests, []);
});

test('stores a prefix of large bodies, rejects bodies over the cap, base64-encodes binary', async (t) => {
  const { call, close } = await start({ storedBodyBytes: 1023, maxBodyBytes: 4096 });
  t.after(close);
  const { json: bin } = await createBin(call);

  assert.equal(
    (await call(`/h/${bin.id}`, { method: 'POST', body: 'é'.repeat(1000) })).status,
    200
  );
  const big = await call(`/h/${bin.id}`, { method: 'POST', body: 'x'.repeat(5000) });
  assert.equal(big.status, 413);
  await big.text();
  const binary = new Uint8Array([0xff, 0xfe, 0x00, 0x01]);
  assert.equal((await call(`/h/${bin.id}`, { method: 'POST', body: binary })).status, 200);

  const { requests } = await (await list(call, bin)).json();
  const [prefix, rejected, raw] = requests;
  assert.equal(prefix.size, 2000);
  assert.equal(prefix.bodyTruncated, true);
  assert.equal(prefix.bodyEncoding, 'utf8');
  assert.equal(prefix.body, 'é'.repeat(511), 'a split character at the cut is dropped');
  assert.equal(rejected.bodyRejected, true);
  assert.equal(rejected.body, '');
  assert.equal(raw.bodyEncoding, 'base64');
  assert.equal(raw.body, Buffer.from(binary).toString('base64'));
});

test('rate-limits each bin and each sender, and counts what it dropped', async (t) => {
  const { call, close } = await start({ binRequestsPerMinute: 2, ipRequestsPerMinute: 3 });
  t.after(close);
  const { json: one } = await createBin(call);
  const { json: two } = await createBin(call);
  const send = (bin) => call(`/h/${bin.id}`, { method: 'POST', body: 'x' });
  assert.equal((await send(one)).status, 200);
  assert.equal((await send(one)).status, 200);
  const limited = await send(one);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) >= 1);
  assert.equal((await send(two)).status, 429, 'the sender is over its own limit');

  const page = await (await list(call, one)).json();
  assert.equal(page.requests.length, 2);
  assert.equal(page.bin.dropped, 1);
});

test('limits how many bins one address creates', async (t) => {
  const { call, close } = await start({ ipBinsPerHour: 2 });
  t.after(close);
  assert.equal((await createBin(call)).res.status, 201);
  assert.equal((await createBin(call)).res.status, 201);
  const limited = await createBin(call);
  assert.equal(limited.res.status, 429);
  assert.equal(limited.json.error, 'rate_limited');
});

test('keeps the newest requests per bin and evicts the oldest past the memory budget', async (t) => {
  const { call, close, server } = await start({
    maxRequestsPerBin: 3,
    maxStoredBytes: 4 * 1024,
    storedBodyBytes: 1024,
  });
  t.after(close);
  const { json: a } = await createBin(call);
  const { json: b } = await createBin(call);
  for (let i = 1; i <= 5; i++) await call(`/h/${a.id}`, { method: 'POST', body: `a${i}` });
  let page = await (await list(call, a)).json();
  assert.deepEqual(
    page.requests.map((r) => r.body),
    ['a3', 'a4', 'a5']
  );

  for (let i = 1; i <= 3; i++) {
    await call(`/h/${b.id}`, { method: 'POST', body: String(i).repeat(1000) });
  }
  page = await (await list(call, a)).json();
  assert.ok(page.requests.length < 3, 'old requests of another bin were evicted first');
  assert.ok(server.store.storedBytes <= 4 * 1024);
});

test('bins expire after their time to live, and can be deleted', async (t) => {
  let now = Date.parse('2026-12-08T00:00:00Z');
  const { call, close } = await start({ binTtlMs: 60_000, now: () => now });
  t.after(close);
  const { json: bin } = await createBin(call);
  assert.equal(bin.expiresAt, '2026-12-08T00:01:00.000Z');
  now += 61_000;
  assert.equal((await call(`/h/${bin.id}`, { method: 'POST' })).status, 404);
  assert.equal((await list(call, bin)).status, 404);

  const { json: other } = await createBin(call);
  const deleted = await call(`/api/bins/${other.id}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${other.key}` },
  });
  assert.equal(deleted.status, 204);
  assert.equal((await list(call, other)).status, 404);
});

test('allows the site origin to call the API and anyone to send webhooks', async (t) => {
  const { call, close } = await start();
  t.after(close);
  const preflight = await call('/api/bins', {
    method: 'OPTIONS',
    headers: { origin: ORIGIN, 'access-control-request-method': 'POST' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), ORIGIN);

  const other = await call('/api/bins', {
    method: 'OPTIONS',
    headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
  });
  assert.equal(other.headers.get('access-control-allow-origin'), null);

  const { json: bin } = await createBin(call);
  const hookPreflight = await call(`/h/${bin.id}`, {
    method: 'OPTIONS',
    headers: { origin: 'https://app.example', 'access-control-request-method': 'POST' },
  });
  assert.equal(hookPreflight.status, 204);
  assert.equal(hookPreflight.headers.get('access-control-allow-origin'), '*');
  const { requests } = await (await list(call, bin)).json();
  assert.equal(requests[0].method, 'OPTIONS');
});

test('serves health, robots and a pointer to the tool', async (t) => {
  const { call, close } = await start();
  t.after(close);
  assert.equal(await (await call('/healthz')).text(), 'ok\n');
  assert.match(await (await call('/robots.txt')).text(), /Disallow: \//);
  assert.match(await (await call('/')).text(), /gregale\.dev\/tools\/webhook-tester/);
  assert.equal((await call('/nope')).status, 404);
});
