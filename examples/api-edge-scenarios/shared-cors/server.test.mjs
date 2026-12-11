import { once } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from './server.mjs';

test('origin returns fixture data but does not implement CORS', async (t) => {
  const server = createServer().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const res = await fetch(base + '/api/inventory', { headers: { Origin: 'http://localhost:4174' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await res.json(), { inventory: ['fixture-catalog'], revision: 'cors-fixture-v1' });
  const preflight = await fetch(base + '/api/inventory', { method: 'OPTIONS', headers: {
    Origin: 'http://localhost:4174', 'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'x-fixture-client',
  } });
  assert.equal(preflight.status, 404);
  assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  assert.equal((await fetch(base + '/healthz')).status, 200);
});
