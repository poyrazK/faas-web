import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyHosted } from './verify-hosted.mjs'

const id = 'd8f1dabb-643c-4974-a0b0-bc00d8793fa3'
const env = {
  APP_ORIGIN: 'https://fixture-exports.gregale.dev',
  APP_ACCESS_TOKEN: 'app-test-only',
  GREGALE_TOKEN: 'platform-test-only',
  DEMO_MATCH_HEADER: 'mock-fixture-run-01',
  APP_ID: 'd83e6805-97be-4c62-bc51-6547e4caf2da',
}

function simulator({ badStatusUrl, result } = {}) {
  let postCount = 0
  let readCount = 0
  return async (url, options) => {
    assert.equal(options.redirect, 'error')
    const headers = new Headers(options.headers)
    const json = (obj, status = 200, more = {}) => new Response(JSON.stringify(obj), {
      status,
      headers: { 'content-type': 'application/json', ...more },
    })
    if (url.origin === env.APP_ORIGIN) {
      assert.equal(headers.get('authorization'), 'Bearer app-test-only')
      if (url.pathname === '/healthz') return json({ ok: true, fixture: 'async-export-v1' })
      assert.equal(url.pathname, '/exports')
      assert.equal(headers.get('x-fixture-run'), 'mock-fixture-run-01')
      assert.equal(options.method, 'POST')
      postCount++
      if (postCount < 3) {
        assert.deepEqual(JSON.parse(options.body), { region: 'north' })
        return json({ id, status_url: badStatusUrl ?? 'https://api.gregale.dev/v1/invocations/' + id },
          202, { 'x-faas-invocation-id': id })
      }
      assert.deepEqual(JSON.parse(options.body), { region: 'south' })
      return json({ code: 'idempotency_conflict' }, 409)
    }
    assert.equal(url.href, 'https://api.gregale.dev/v1/invocations/' + id)
    assert.equal(headers.get('x-fixture-run'), null)
    if (!headers.has('authorization')) return json({}, 401)
    assert.equal(headers.get('authorization'), 'Bearer platform-test-only')
    readCount++
    return json({ id, app_id: env.APP_ID, method: 'POST', path: '/exports',
      state: readCount === 1 ? 'dispatching' : 'completed', attempts: 1, result: result ?? {
        fixture: 'async-export-v1', region: 'north',
        csv: 'sku,units\nwind-north-001,7\nwind-north-002,2\n',
      } })
  }
}

test('hosted verifier checks receipt, key boundary, exact result and terminal state against a mock', async () => {
  const proof = await verifyHosted(env, { fetchImpl: simulator(), sleep: async () => {} })
  assert.deepEqual(proof.observedStates, ['dispatching', 'completed'])
  assert.equal(proof.exactResult, true)
})

test('hosted verifier rejects an unexpected status hostname before polling', async () => {
  await assert.rejects(verifyHosted(env, {
    fetchImpl: simulator({ badStatusUrl: 'https://example.invalid/v1/invocations/' + id }),
  }), /unexpected status URL/)
})

test('hosted verifier rejects a completed invocation with a wrong result', async () => {
  await assert.rejects(verifyHosted(env, {
    fetchImpl: simulator({ result: { fixture: 'wrong' } }), sleep: async () => {},
  }), /strictly deep-equal/)
})
