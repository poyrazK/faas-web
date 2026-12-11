import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const producer = 'trace-demo-0123456789abcdef';
const origin = `https://${producer}.gregale.app`;
const stub = `
  import assert from 'node:assert/strict';
  globalThis.fetch = async (url, options) => {
    console.error('OFFLINE_FETCH');
    assert.equal(String(url), '${origin}/exports');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, 'Bearer fake-ingress-test-token');
    return new Response(null, { status: 418 });
  };
`;

function run(url, app = producer) {
  const run = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript,${encodeURIComponent(stub)}`,
      fileURLToPath(new URL('./verify.mjs', import.meta.url)),
    ],
    {
      encoding: 'utf8',
      timeout: 5000,
      env: {
        PRODUCER_URL: url,
        PRODUCER_APP: app,
        QUEUE_APP: 'trace-demo-abcdef0123456789',
        INGRESS_TOKEN: 'fake-ingress-test-token',
        CONSUME_TOKEN: 'fake-consume-test-token',
        TRACE_TOKEN: 'fake-read-test-token',
      },
    }
  );
  assert.ifError(run.error);
  assert.equal(run.status, 1, run.stderr);
  assert.equal(run.stdout, '');
  return run.stderr;
}

test('CLI accepts the exact live-format producer origin and reaches authenticated POST setup', () => {
  for (const url of [origin, origin + '/']) {
    const stderr = run(url);
    assert.match(stderr, /^OFFLINE_FETCH\nProducer did not confirm enqueue: HTTP 418\n$/);
  }
});

test('CLI rejects deceptive or non-origin inputs before any fetch', () => {
  for (const url of [
    origin + '.example.com',
    `https://${producer}.other.gregale.app`,
    `https://other-${producer}.gregale.app`,
    `https://${producer}.gregale.dev`,
    `http://${producer}.gregale.app`,
    origin + ':443',
    origin + '/exports',
    origin + '/subdir/..',
    origin + '/?',
    origin + '/#',
    `https://lookalike@${producer}.gregale.app`,
    `https://${producer}.gregale.app@outside.example`,
    `https://%74${producer.slice(1)}.gregale.app`,
  ]) {
    const stderr = run(url);
    assert.match(stderr, /^Use the exact HTTPS <producer-slug>\.gregale\.app origin/);
    assert.doesNotMatch(stderr, /OFFLINE_FETCH/);
  }
  const stderr = run('https://billing.gregale.app', 'billing');
  assert.match(stderr, /^Use the exact HTTPS <producer-slug>\.gregale\.app origin/);
  assert.doesNotMatch(stderr, /OFFLINE_FETCH/);
});
