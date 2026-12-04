import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from 'node:crypto';
import { once } from 'node:events';
import { generate, tokens, rule, REPORT, JWKS_PATH, AUDIENCE } from './demo.mjs';
import { serve } from './server.mjs';

test('public JWKS contains no signing key and the synthetic origin serves the exact report', async () => {
  const { jwk } = generate();
  assert.ok(jwk.n && jwk.e && !jwk.d && !jwk.p && !jwk.q);
  const server = serve({ keys: [jwk] }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const keys = await fetch(base + JWKS_PATH);
    assert.equal(keys.status, 200);
    assert.deepEqual(await keys.json(), { keys: [jwk] });
    const report = await fetch(base + '/api/report');
    assert.equal(report.status, 200);
    assert.deepEqual(await report.json(), REPORT);
    assert.equal((await fetch(base + '/healthz')).status, 200);
  } finally { server.close(); }
});

test('three synthetic tokens are signed, with only the expected claim differences', () => {
  const { jwk, privateKey } = generate();
  const now = 1_800_000_000;
  const iss = 'https://fixture.gregale.dev';
  const sampled = tokens(privateKey, jwk.kid, iss, now);
  for (const [variant, token] of Object.entries(sampled)) {
    const [header, claims, signature] = token.split('.');
    assert.ok(verify('RSA-SHA256', Buffer.from(header + '.' + claims), { key: jwk, format: 'jwk' }, Buffer.from(signature, 'base64url')));
    const payload = JSON.parse(Buffer.from(claims, 'base64url'));
    assert.equal(payload.iss, iss);
    assert.equal(payload.aud, variant === 'wrongAudience' ? 'other-demo-api' : AUDIENCE);
    assert.equal(payload.exp > now, variant !== 'expired');
  }
});

test('staging uploads only public keys and refuses an overlapping private directory', async () => {
  const { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const root = mkdtempSync(join(tmpdir(), 'edge-jwt-fixture-'));
  try {
    const app = join(root, 'app');
    const keys = join(root, 'keys');
    const script = new URL('./demo.mjs', import.meta.url).pathname;
    const staged = spawnSync(process.execPath, [script, 'stage', app, keys], { encoding: 'utf8' });
    assert.equal(staged.status, 0, staged.stderr);
    assert.deepEqual(readdirSync(app).sort(), ['Dockerfile', 'jwks.json', 'server.mjs']);
    assert.equal(statSync(join(keys, 'signing.pem')).mode & 0o777, 0o600);
    const jwks = JSON.parse(readFileSync(join(app, 'jwks.json')));
    assert.equal(jwks.keys.length, 1);
    assert.ok(!jwks.keys[0].d);
    const refused = spawnSync(process.execPath, [script, 'stage', join(root, 'nested'), join(root, 'nested', 'keys')], { encoding: 'utf8' });
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /outside the build context/);
  } finally { rmSync(root, { force: true, recursive: true }); }
});

test('JWT example protects every app host at the report path only', () => {
  const origin = 'https://fixture.gregale.dev';
  const policy = rule(origin);
  assert.equal(policy.match_host, '@app');
  assert.equal(policy.match_path, '/api/report');
  assert.deepEqual(policy.match_methods, ['GET']);
  assert.equal(policy.action.issuer, origin);
  assert.equal(policy.action.jwks_url, origin + JWKS_PATH);
});
