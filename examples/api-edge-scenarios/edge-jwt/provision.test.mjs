import assert from 'node:assert/strict';
import { test } from 'node:test';
import { provision } from './provision.mjs';

const slug = 'dot-edge-jwt-0123456789ab';
const id = '12345678-1234-4234-8234-123456789abc';
const response = (status, data) => new Response(JSON.stringify(data), { status });

test('requires an explicit key and makes no request without it', async () => {
  await assert.rejects(provision('/tmp/staged-app', {
    slug, request: () => assert.fail('must not call API'), cli: () => assert.fail('must not mutate'),
  }), /Set GREGALE_TOKEN/);
});

for (const [name, reply] of [
  ['collision', () => response(409, { code: 'conflict' })],
  ['ambiguous success', () => response(200, { slug, id })],
  ['wrong created ID', () => response(201, { slug, id: '' })],
]) {
  test(name + ' cannot open or deploy an app', async () => {
    await assert.rejects(provision('/tmp/staged-app', {
      slug, token: 'fixture-only', request: reply, cli: () => assert.fail('must not mutate'),
    }));
  });
}

test('a changed app ID blocks mutations', async () => {
  await assert.rejects(provision('/tmp/staged-app', {
    slug, token: 'fixture-only',
    request: (_url, opts) => opts.method === 'POST' ? response(201, { slug, id }) : response(200, { slug, id: 'changed' }),
    cli: () => assert.fail('must not mutate'),
  }), /no longer matches/);
});

test('verifies app ID before opening or deploying and pins API origin', async () => {
  const steps = [];
  const result = await provision('/tmp/staged-app', {
    slug, token: 'fixture-only',
    request: (url, opts) => {
      assert.equal(new URL(url).origin, 'https://api.gregale.dev');
      assert.equal(opts.redirect, 'error');
      assert.equal(opts.headers.Authorization, 'Bearer fixture-only');
      steps.push(opts.method === 'POST' ? 'create' : 'identify');
      return response(opts.method === 'POST' ? 201 : 200, { slug, id });
    },
    cli: (...args) => steps.push(args[0]),
  });
  assert.deepEqual(steps, ['create', 'identify', 'app', 'identify', 'deploy', 'identify']);
  assert.equal(result.id, id);
});
