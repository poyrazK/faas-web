import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

const samples = {
  north: 'sku,units\nwind-north-001,7\nwind-north-002,2\n',
  south: 'sku,units\nwind-south-001,3\n',
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

export function makeServer({ delayMs = 3000 } = {}) {
  return createServer(async (req, res) => {
    if (req.method === 'GET' && ['/', '/healthz', '/readyz'].includes(req.url)) {
      return json(res, 200, { ok: true, fixture: 'async-export-v1' })
    }
    if (req.method !== 'POST' || req.url !== '/exports') {
      return json(res, 404, { code: 'not_found' })
    }
    if (String(req.headers['content-type']).split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json(res, 415, { code: 'expected_json' })
    }
    let input
    try {
      const chunks = []
      let total = 0
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        total += chunk.length
        if (total > 4096) {
          json(res, 413, { code: 'fixture_body_too_large' })
          req.resume()
          return
        }
        chunks.push(chunk)
      }
      input = JSON.parse(Buffer.concat(chunks))
    } catch {
      return json(res, 400, { code: 'invalid_json' })
    }
    const region = input?.region
    if (typeof region !== 'string' || !Object.hasOwn(samples, region)) {
      return json(res, 422, { code: 'invalid_region' })
    }
    await sleep(delayMs)
    return json(res, 200, { fixture: 'async-export-v1', region, csv: samples[region] })
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  makeServer().listen(Number(process.env.PORT || 8080), '0.0.0.0')
}
