import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generate } from './demo.mjs';
import { provision } from './provision.mjs';

const slug = 'dot-edge-jwt-0123456789ab';
const id = '12345678-1234-4234-8234-123456789abc';
const response = (status, data) => new Response(JSON.stringify(data), { status });

const temp = mkdtempSync(join(tmpdir(), 'gregale-jwt-review-'));
const keyPair = generate();
let count = 0;
function stage() {
  const dir = join(temp, String(count++));
  mkdirSync(dir);
  for (const f of ['Dockerfile', 'server.mjs']) copyFileSync(new URL(f, import.meta.url), join(dir, f));
  writeFileSync(join(dir, 'jwks.json'), JSON.stringify({ keys: [keyPair.jwk] }));
  return dir;
}
after(() => rmSync(temp, { recursive: true, force: true }));

test('requires an explicit key and makes no request without it', async () => {
  await assert.rejects(provision(stage(), {
    slug, request: () => assert.fail('must not call API'), cli: () => assert.fail('must not mutate'),
  }), /Set GREGALE_TOKEN/);
});

for (const [name, reply] of [
  ['collision', () => response(409, { code: 'conflict' })],
  ['ambiguous success', () => response(200, { slug, id })],
  ['wrong created ID', () => response(201, { slug, id: '' })],
]) {
  test(name + ' cannot open or deploy an app', async () => {
    await assert.rejects(provision(stage(), {
      slug, token: 'fixture-only', request: reply, cli: () => assert.fail('must not mutate'),
    }));
  });
}

test('a changed app ID blocks mutations', async () => {
  await assert.rejects(provision(stage(), {
    slug, token: 'fixture-only',
    request: (_url, opts) => opts.method === 'POST' ? response(201, { slug, id }) : response(200, { slug, id: 'changed' }),
    cli: () => assert.fail('must not mutate'),
  }), /no longer matches/);
});

test('verifies the app ID and deploys only a separate checked context', async () => {
  const steps = [];
  const original = stage();
  let uploaded;
  const result = await provision(original, {
    slug, token: 'fixture-only',
    request: (url, opts) => {
      assert.equal(new URL(url).origin, 'https://api.gregale.dev');
      assert.equal(opts.redirect, 'error');
      assert.equal(opts.headers.Authorization, 'Bearer fixture-only');
      steps.push(opts.method === 'POST' ? 'create' : 'identify');
      return response(opts.method === 'POST' ? 201 : 200, { slug, id });
    },
    cli: (...args) => {
      steps.push(args[0]);
      if (args[0] !== 'deploy') return;
      uploaded = args[args.indexOf('--path') + 1];
      assert.notEqual(uploaded, original);
      assert.deepEqual(readdirSync(uploaded).sort(), ['Dockerfile', 'jwks.json', 'server.mjs']);
      assert.deepEqual(JSON.parse(readFileSync(join(uploaded, 'jwks.json'))), { keys: [keyPair.jwk] });
    },
  });
  assert.deepEqual(steps, ['create', 'identify', 'app', 'identify', 'deploy', 'identify']);
  assert.equal(result.id, id);
  assert.ok(uploaded && !existsSync(uploaded));
});

for (const [name, modify, error] of [
  ['parent directory', () => temp, /exactly/],
  ['extra file', dir => writeFileSync(join(dir, 'private-not-for-upload.txt'), 'placeholder'), /exactly/],
  ['symlink', dir => {
    rmSync(join(dir, 'server.mjs'));
    symlinkSync(new URL('server.mjs', import.meta.url), join(dir, 'server.mjs'));
  }, /regular files/],
  ['private JWK', dir => {
    const exported = keyPair.privateKey.export({ format: 'jwk' });
    writeFileSync(join(dir, 'jwks.json'), JSON.stringify({ keys: [{ ...keyPair.jwk, ...exported }] }));
  }, /public-only/],
  ['changed bundled code', dir => writeFileSync(join(dir, 'server.mjs'), 'changed fixture'), /must match/],
]) {
  test('refuses ' + name + ' before sending an API request', async () => {
    const dir = stage();
    const changed = modify(dir) || dir;
    await assert.rejects(provision(changed, {
      slug, token: 'fixture-only',
      request: () => assert.fail('must not call API'),
      cli: () => assert.fail('must not invoke CLI'),
    }), error);
  });
}
