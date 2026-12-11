import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import test from 'node:test';

const here = fileURLToPath(new URL('./', import.meta.url));
const zip = fileURLToPath(
  new URL('../../public/examples/deploy-only-changed-monorepo-services.zip', import.meta.url)
);
const list = [
  'README.md',
  'api/Dockerfile',
  'api/revision.txt',
  'api/server.mjs',
  'api/service.txt',
  'compose.yaml',
  'frontend/Dockerfile',
  'frontend/revision.txt',
  'frontend/server.mjs',
  'frontend/service.txt',
  'shared/version.txt',
  'use-shared-context.sh',
];

test('the exact downloadable starter has separate contexts, then explicitly includes shared files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gregale-mono-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(
    execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n'),
    list
  );
  execFileSync('unzip', ['-q', zip, '-d', dir]);
  for (const path of list)
    assert.deepEqual(readFileSync(join(dir, path)), readFileSync(join(here, path)));
  assert.match(
    readFileSync(join(dir, 'compose.yaml'), 'utf8'),
    /build: \.\/frontend[\s\S]+build: \.\/api/
  );
  for (const svc of ['frontend', 'api']) {
    assert.doesNotMatch(readFileSync(join(dir, svc, 'Dockerfile'), 'utf8'), /shared/);
  }
  execFileSync('bash', [join(dir, 'use-shared-context.sh')]);
  const compose = readFileSync(join(dir, 'compose.yaml'), 'utf8');
  for (const svc of ['frontend', 'api']) {
    assert.match(compose, new RegExp(`context: \\.\\n      dockerfile: ${svc}/Dockerfile`));
    assert.match(
      readFileSync(join(dir, svc, 'Dockerfile'), 'utf8'),
      /COPY shared\/version.txt shared.txt/
    );
  }
});

test('both downloaded runtime handlers expose independent and shared version markers', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gregale-mono-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync('unzip', ['-q', zip, '-d', dir]);
  for (const service of ['frontend', 'api']) {
    const listener = createServer().listen(0, '127.0.0.1');
    await once(listener, 'listening');
    const { port } = listener.address();
    await new Promise((resolve) => listener.close(resolve));
    if (service === 'frontend') {
      writeFileSync(join(dir, service, 'revision.txt'), 'frontend-v2\n');
      writeFileSync(join(dir, service, 'shared.txt'), 'shared-v2\n');
    }
    const child = spawn(process.execPath, [join(dir, service, 'server.mjs')], {
      env: { ...process.env, PORT: String(port) },
      stdio: 'ignore',
    });
    const exited = once(child, 'exit');
    try {
      let response;
      for (let i = 0; i < 25 && !response; i++) {
        response = await fetch(`http://127.0.0.1:${port}/ready`).catch(() => null);
        if (!response) await sleep(40);
      }
      assert.equal(response?.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), {
        service,
        revision: service === 'frontend' ? 'frontend-v2' : 'baseline',
        shared: service === 'frontend' ? 'shared-v2' : null,
      });
    } finally {
      child.kill();
      await exited;
    }
  }
});
