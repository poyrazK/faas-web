import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

test(
  'healthy API, protected demo controls, and signed deduplicated receipts',
  { timeout: 10_000 },
  async (t) => {
    const socket = createServer().listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const { port } = socket.address();
    await new Promise((resolve) => socket.close(resolve));
    const demo = 'a'.repeat(64);
    const secret = 'b'.repeat(64);
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('./server.mjs', import.meta.url))],
      {
        env: { ...process.env, PORT: String(port), DEMO_TOKEN: demo, ALERT_SECRET: secret },
        stdio: 'ignore',
      }
    );
    const exited = once(child, 'exit');
    t.after(async () => {
      child.kill();
      await exited;
    });

    const base = `http://127.0.0.1:${port}`;
    const get = (path, options) => fetch(base + path, options);
    let healthy;
    for (let i = 0; i < 30 && !healthy; i++) {
      healthy = await get('/ready').catch(() => null);
      if (!healthy) await sleep(50);
    }
    assert.equal(healthy?.status, 200);
    const headers = { authorization: `Bearer ${demo}` };
    assert.equal((await get('/receipts')).status, 401);
    assert.equal((await get('/emit/error', { method: 'POST' })).status, 401);
    assert.equal((await get('/alerts', { method: 'POST' })).status, 401);
    const event = {
      event: 'alert.fired',
      metric: 'log_error_lines',
      rule_id: 'rule-1',
      observed: 4,
    };
    const body = JSON.stringify({ id: 'delivery-1', payload: event });
    const send = (stamp, content = body, signedBody = body) => {
      const id = 'delivery-1';
      const sig = createHmac('sha256', secret).update(`${stamp}.${id}.${signedBody}`).digest('hex');
      return get('/alerts', {
        method: 'POST',
        body: content,
        headers: {
          'x-faas-alert-timestamp': String(stamp),
          'x-faas-alert-id': id,
          'x-faas-alert-signature': `sha256=${sig}`,
        },
      });
    };
    const now = Math.floor(Date.now() / 1000);
    assert.equal((await send(now, body + ' ')).status, 401);
    assert.equal((await send(now - 600)).status, 401);
    for (const wrong of [
      JSON.stringify(event),
      JSON.stringify({ id: 'other-delivery', payload: event }),
      JSON.stringify({ id: 'delivery-1', payload: { ...event, test: true } }),
    ]) {
      assert.equal((await send(now, wrong, wrong)).status, 422);
    }
    assert.deepEqual(await (await get('/receipts', { headers })).json(), { receipts: [] });
    assert.deepEqual(await (await get('/emit/info', { method: 'POST', headers })).json(), {
      emitted: 4,
      level: 'info',
    });
    assert.deepEqual(await (await get('/emit/error', { method: 'POST', headers })).json(), {
      emitted: 4,
      level: 'error',
    });
    assert.deepEqual(await (await get('/emit/warn', { method: 'POST', headers })).json(), {
      emitted: 1,
      level: 'warn',
    });
    assert.equal((await get('/emit/error', { method: 'POST', headers })).status, 409);
    assert.equal((await send(now)).status, 200);
    assert.equal((await send(now)).status, 200);
    assert.deepEqual(await (await get('/receipts', { headers })).json(), {
      receipts: [{ id: 'delivery-1', event: 'alert.fired', rule_id: 'rule-1', observed: 4 }],
    });
    assert.equal((await get('/ready')).status, 200);
  }
);
