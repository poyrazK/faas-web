import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

export async function verifyHosted(env, { fetchImpl = fetch, sleep = delay } = {}) {
  const { APP_ORIGIN, APP_ACCESS_TOKEN, GREGALE_TOKEN, APP_ID, DEMO_MATCH_HEADER } = env
  assert.ok(APP_ORIGIN && GREGALE_TOKEN && APP_ID, 'set APP_ORIGIN, APP_ID and GREGALE_TOKEN')
  assert.notEqual(APP_ACCESS_TOKEN, GREGALE_TOKEN, 'use separate app and platform credentials')
  const app = new URL(APP_ORIGIN)
  assert.match(app.hostname, /^[a-z0-9-]+\.gregale\.(?:dev|app)$/)
  assert.notEqual(app.hostname, 'api.gregale.dev')
  assert.equal(app.href, app.origin + '/')
  assert.equal(app.protocol, 'https:')
  assert.equal(app.port, '')
  const apiOrigin = 'https://api.gregale.dev'
  const post = new URL('/exports', app)

  async function request(url, options = {}) {
    return fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) })
  }

  const appHeaders = APP_ACCESS_TOKEN ? { authorization: 'Bearer ' + APP_ACCESS_TOKEN } : {}
  const baseline = await request(new URL('/healthz', app), { headers: appHeaders })
  assert.equal(baseline.status, 200, 'fixture health')
  assert.deepEqual(await baseline.json(), { ok: true, fixture: 'async-export-v1' })

  if (DEMO_MATCH_HEADER) assert.match(DEMO_MATCH_HEADER, /^[A-Za-z0-9_-]{16,64}$/, 'invalid fixture header marker')
  const fixtureHeader = DEMO_MATCH_HEADER ? { 'x-fixture-run': DEMO_MATCH_HEADER } : {}
  const key = randomUUID()
  const send = (region) => request(post, {
    method: 'POST',
    headers: { ...appHeaders, ...fixtureHeader, 'content-type': 'application/json', 'idempotency-key': key },
    body: JSON.stringify({ region }),
  })
  const start = performance.now()
  const accepted = await send('north')
  const acceptedMs = Math.round(performance.now() - start)
  const receipt = await accepted.json()
  assert.equal(accepted.status, 202, 'edge did not accept the export (' + (receipt.code ?? 'no code') + ')')
  assert.match(receipt.id, /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)
  assert.equal(accepted.headers.get('x-faas-invocation-id'), receipt.id)
  const statusUrl = new URL(receipt.status_url, apiOrigin)
  assert.equal(statusUrl.href, apiOrigin + '/v1/invocations/' + receipt.id, 'unexpected status URL')

  const anonymous = await request(statusUrl)
  assert.equal(anonymous.status, 401, 'status URL must not expose account data anonymously')
  await anonymous.body?.cancel()

  const repeat = await send('north')
  assert.equal(repeat.status, 202, 'identical submission not accepted')
  const repeatReceipt = await repeat.json()
  assert.equal(repeatReceipt.id, receipt.id, 'idempotent retry did not reuse the invocation')
  assert.equal(repeatReceipt.status_url, receipt.status_url)

  const conflict = await send('south')
  assert.equal(conflict.status, 409, 'different payload with same key did not conflict')
  assert.equal((await conflict.json()).code, 'idempotency_conflict')

  let invocation
  const states = new Set()
  for (let i = 0; i < 30; i++) {
    const status = await request(statusUrl, { headers: { authorization: 'Bearer ' + GREGALE_TOKEN } })
    assert.equal(status.status, 200, 'authenticated invocation status read failed')
    invocation = await status.json()
    assert.equal(invocation.id, receipt.id)
    assert.equal(invocation.app_id, APP_ID)
    assert.equal(invocation.method, 'POST')
    assert.equal(invocation.path, '/exports')
    states.add(invocation.state)
    if (invocation.state === 'completed') break
    assert.ok(['pending', 'dispatching'].includes(invocation.state), 'unexpected invocation state: ' + invocation.state)
    await sleep(2000)
  }
  assert.equal(invocation.state, 'completed', 'poll timeout')
  assert.equal(invocation.attempts, 1, 'expected one dispatch attempt')
  assert.deepEqual(invocation.result, {
    fixture: 'async-export-v1',
    region: 'north',
    csv: 'sku,units\nwind-north-001,7\nwind-north-002,2\n',
  })
  return { acceptedStatus: accepted.status, acceptedMs, observedStates: [...states],
    duplicateStatus: repeat.status, conflictStatus: conflict.status, anonymousStatus: anonymous.status,
    attempts: invocation.attempts, exactResult: true }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(await verifyHosted(process.env), null, 2))
}
