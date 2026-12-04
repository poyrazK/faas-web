import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { makeServer } from './server.mjs'

test('HTTP fixture serves exact synthetic CSV and constrains input', async (t) => {
  const server = makeServer({ delayMs: 20 }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const post = (body, contentType = 'application/json') =>
    fetch(origin + '/exports', { method: 'POST', headers: { 'content-type': contentType }, body })

  const health = await fetch(origin + '/healthz')
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { ok: true, fixture: 'async-export-v1' })

  const north = await post('{"region":"north"}')
  assert.equal(north.status, 200)
  assert.equal(north.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await north.json(), {
    fixture: 'async-export-v1',
    region: 'north',
    csv: 'sku,units\nwind-north-001,7\nwind-north-002,2\n',
  })
  const south = await post('{"region":"south"}')
  assert.equal((await south.json()).csv, 'sku,units\nwind-south-001,3\n')
  assert.equal((await post('{"region":"constructor"}')).status, 422)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post(' '.repeat(4097))).status, 413)
  assert.equal((await post('{}', 'text/plain')).status, 415)
  assert.equal((await fetch(origin + '/exports')).status, 404)
})
