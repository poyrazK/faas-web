import { once } from 'node:events';
import { request } from 'node:http';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createTenantServer, normalizeHost } from './server.mjs';

const zone = 'sites.example.test';
const server = createTenantServer(zone);
let port;

before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  port = server.address().port;
});
after(
  () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
);

function get(host, { headers = {}, path = '/', method = 'GET' } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: '127.0.0.1', port, method, path, headers: { Host: host, ...headers } },
      (res) => {
        res.setEncoding('utf8');
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('error', reject);
        res.on('end', () => {
          try {
            resolve({
              status: res.statusCode,
              body: JSON.parse(data),
              cache: res.headers['cache-control'],
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.setTimeout(3000, () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    req.end();
  });
}

test('two exact hostnames on one listener return different public markers', async () => {
  for (const site of ['alpha', 'beta']) {
    const result = await get(`${site}.${zone}`);
    assert.equal(result.status, 200);
    assert.equal(result.body.demo, 'gregale-wildcard-v1');
    assert.equal(result.body.site, site);
    assert.equal(result.cache, 'no-store');
  }
});

test('unknown hosts, base hostname and lookalike suffixes are not tenants', async () => {
  for (const host of [`other.${zone}`, zone, `alpha.${zone}.other.test`, `alpha.beta.${zone}`]) {
    assert.deepEqual(await get(host), {
      status: 404,
      body: { error: 'not_found' },
      cache: 'no-store',
    });
  }
});

test('forwarded host headers cannot override the original host', async () => {
  const headers = { 'X-Forwarded-Host': `alpha.${zone}`, Forwarded: `host=alpha.${zone}` };
  assert.equal((await get(`beta.${zone}`, { headers })).body.site, 'beta');
  assert.equal((await get(`other.${zone}`, { headers })).status, 404);
});

test('hostname normalization accepts DNS case, a final dot and a valid port', async () => {
  assert.equal((await get(`ALPHA.${zone}.:${port}`)).body.site, 'alpha');
});

test('malformed and ambiguous host forms are refused', async () => {
  for (const host of [
    `alpha.${zone}:0`,
    `alpha.${zone}:65536`,
    `alpha.${zone}:80:90`,
    `alpha.${zone}, beta.${zone}`,
  ]) {
    assert.equal(normalizeHost(host), null);
    assert.equal((await get(host)).status, 400);
  }
  assert.throws(() => createTenantServer(`${zone}:443`), /TENANT_BASE_DOMAIN/);
});

test('there is no tenant data endpoint or write operation', async () => {
  assert.equal((await get(`alpha.${zone}`, { path: '/private' })).status, 404);
  assert.equal((await get(`alpha.${zone}`, { method: 'POST' })).status, 405);
  assert.deepEqual((await get(`unmapped.${zone}`, { path: '/healthz' })).body, { ready: true });
});
