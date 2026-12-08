import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const target = new URL(process.argv[2] || 'https://invalid.invalid');
if (target.protocol !== 'https:' || !/^[a-z0-9-]+\.gregale\.dev$/.test(target.hostname) ||
    target.port || target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
  throw new Error('Pass the HTTPS hostname of your disposable Gregale test app, with no path or credentials.');
}

const before = '{"fixture":"stale-cache","revision":"catalog-v1","items":["notebook"]}';
const failed = '{"fixture":"stale-cache","error":"synthetic_origin_503"}';
const after = '{"fixture":"stale-cache","revision":"catalog-v2","items":["notebook","pen"]}';
const now = () => Math.floor(Date.now() / 1000);
const down = now() + 45;
const recovery = down + 38;
const newURL = () => new URL('/catalog?' + new URLSearchParams({
  run: randomUUID(), down: String(down), recover: String(recovery),
}), target);
const catalog = newURL();
const uncached = newURL();

async function probe(name, url, headers = {}) {
  const res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(8500) });
  const body = await res.text();
  const out = { status: res.status, cache: res.headers.get('x-faas-cache'),
    fromCache: res.headers.get('x-from-cache'), cf: res.headers.get('cf-cache-status'),
    age: res.headers.get('age'), warning: res.headers.get('warning'), body };
  console.log(JSON.stringify({ name, ...out }));
  return out;
}

function exact(out, status, body) {
  assert.equal(out.status, status);
  assert.equal(out.body, body);
}
const bypass = { Cookie: 'gregale_fixture_cache_bypass=1' };
const externalCache = (out) => ['HIT', 'STALE', 'UPDATING', 'REVALIDATED'].includes(out.cf);

exact(await probe('baseline', catalog), 200, before);
let hit;
for (let n = 0; n < 4; n++) {
  hit = await probe('warm-hit', catalog);
  exact(hit, 200, before);
  if (hit.cache === 'hit' && !externalCache(hit)) break;
  await delay(500);
}
assert.equal(hit.cache, 'hit', 'no confirmed Gregale cache hit');
assert(!externalCache(hit), 'outer CDN cache interfered');
assert(down - now() > 12, 'insufficient time to outlast 10-second freshness window');
while (now() < down + 2) await delay(350);

exact(await probe('origin-control', catalog, bypass), 503, failed);
const outage = await probe('same-key-outage', catalog);
assert(!externalCache(outage), 'outer CDN cache interfered');
exact(await probe('uncached-control', uncached), 503, failed);
while (now() < recovery + 2) await delay(350);
exact(await probe('recovery-origin', catalog, bypass), 200, after);
const recovered = await probe('recovery-public', catalog);
exact(recovered, 200, after);
assert(!externalCache(recovered), 'outer CDN cache interfered');

if (outage.status === 503) {
  exact(outage, 503, failed);
  console.log('PASS: confirmed a fresh Gregale hit, then a guest 503 passthrough, an uncached 503, and fresh JSON on recovery.');
} else {
  console.log('UNEXPECTED: same-key outage did not pass through the fixture 503; inspect the headers before drawing conclusions.');
  process.exitCode = 2;
}
