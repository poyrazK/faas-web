import { once } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogServer } from './server.mjs';

test('catalog has exact before, failure and recovery bodies; health stays green', async (t) => {
  let seconds = 9;
  const server = catalogServer(() => seconds * 1000).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const path = '/catalog?run=local&down=10&recover=20';
  const get = (p, init) => fetch(base + p, init);
  const baseline = await get(path);
  assert.equal(baseline.status, 200);
  assert.equal(await baseline.text(), '{"fixture":"stale-cache","revision":"catalog-v1","items":["notebook"]}');
  assert.equal(baseline.headers.get('cdn-cache-control'), 'no-store');
  assert.equal(baseline.headers.get('cache-control'), null);

  seconds = 10;
  const unavailable = await get(path);
  assert.equal(unavailable.status, 503);
  assert.equal(await unavailable.text(), '{"fixture":"stale-cache","error":"synthetic_origin_503"}');
  assert.equal(unavailable.headers.get('cache-control'), 'no-store');
  assert.equal((await get('/healthz')).status, 200);
  assert.equal((await get(path, { method: 'POST' })).status, 405);

  seconds = 20;
  const recovered = await get(path);
  assert.equal(recovered.status, 200);
  assert.equal(await recovered.text(), '{"fixture":"stale-cache","revision":"catalog-v2","items":["notebook","pen"]}');
  assert.equal((await get('/catalog?run=x')).status, 400);
});
