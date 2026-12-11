import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const { DEMO_TOKEN, ALERT_SECRET } = process.env;
if (!/^[a-f0-9]{64}$/.test(DEMO_TOKEN ?? '') || !/^[a-f0-9]{64}$/.test(ALERT_SECRET ?? '')) {
  throw new Error('Set distinct, randomly generated 32-byte hex DEMO_TOKEN and ALERT_SECRET');
}
if (DEMO_TOKEN === ALERT_SECRET) throw new Error('Use distinct demo secrets');

const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const sent = new Set();
const receipts = new Map();
const reply = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && ['/healthz', '/ready'].includes(req.url))
    return reply(res, 200, { ok: true });
  if (req.method === 'POST' && req.url === '/alerts') {
    const id = req.headers['x-faas-alert-id'];
    const stamp = req.headers['x-faas-alert-timestamp'];
    const signature = req.headers['x-faas-alert-signature'];
    if (
      typeof id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(id) ||
      typeof stamp !== 'string' ||
      !/^\d{10}$/.test(stamp) ||
      Math.abs(Date.now() / 1000 - Number(stamp)) > 300 ||
      typeof signature !== 'string' ||
      !/^sha256=[a-f0-9]{64}$/.test(signature)
    ) {
      return reply(res, 401, { ok: false });
    }
    const chunks = [];
    let size = 0;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16_384) {
          reply(res, 413, { ok: false });
          return;
        }
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks);
      const expected =
        'sha256=' +
        createHmac('sha256', ALERT_SECRET)
          .update(stamp + '.' + id + '.')
          .update(raw)
          .digest('hex');
      if (!equal(signature, expected)) return reply(res, 401, { ok: false });
      const envelope = JSON.parse(raw);
      const event = envelope?.payload;
      if (
        envelope?.id !== id ||
        event?.test === true ||
        event?.event !== 'alert.fired' ||
        event?.metric !== 'log_error_lines' ||
        typeof event.rule_id !== 'string' ||
        !Number.isFinite(event.observed)
      ) {
        return reply(res, 422, { ok: false });
      }
      if (!receipts.has(id)) {
        if (receipts.size >= 64) return reply(res, 503, { ok: false });
        receipts.set(id, {
          id,
          event: event.event,
          rule_id: event.rule_id,
          observed: event.observed,
        });
      }
      return reply(res, 200, { ok: true });
    } catch {
      return reply(res, 400, { ok: false });
    }
  }
  if (['/receipts', '/emit/info', '/emit/warn', '/emit/error'].includes(req.url)) {
    const header = req.headers.authorization;
    const token = /^Bearer ([a-f0-9]{64})$/.exec(header ?? '')?.[1];
    if (!token || !equal(token, DEMO_TOKEN)) return reply(res, 401, { ok: false });
    if (req.url === '/receipts' && req.method === 'GET') {
      return reply(res, 200, { receipts: [...receipts.values()] });
    }
    if (req.method === 'POST' && req.url.startsWith('/emit/')) {
      const level = req.url.split('/').at(-1);
      if (sent.has(level)) return reply(res, 409, { ok: false });
      sent.add(level);
      const count = level === 'warn' ? 1 : 4;
      for (let seq = 1; seq <= count; seq++) {
        console.log(
          JSON.stringify({
            level,
            event: 'demo-report-job',
            seq,
            msg:
              level === 'error'
                ? 'Synthetic report failed'
                : level === 'warn'
                  ? 'Synthetic counter warmup'
                  : 'No error: synthetic report succeeded',
          })
        );
      }
      return reply(res, 200, { emitted: count, level });
    }
  }
  return reply(res, 404, { ok: false });
});
server.requestTimeout = 10_000;
server.listen(Number(process.env.PORT || 8080), '0.0.0.0');
