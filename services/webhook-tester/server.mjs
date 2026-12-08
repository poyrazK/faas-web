// Gregale webhook tester: a request bin that keeps captured requests in memory
// only. It runs as one always-on instance (see gregale.yaml), so every bin and
// its requests live in this process and disappear on restart or after the TTL.
//
// Abuse limits are deliberate: ingest URLs answer with a fixed body and a
// status the bin owner picks from a short list, so nothing user-controlled is
// ever served back; bodies are capped; bins, senders and creators are
// rate-limited; and a global byte budget evicts the oldest requests first.

import { createServer as createHttpServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const DEFAULTS = Object.freeze({
  binTtlMs: 24 * 60 * 60 * 1000,
  maxBins: 2000,
  maxRequestsPerBin: 100,
  maxBodyBytes: 1024 * 1024,
  storedBodyBytes: 64 * 1024,
  maxStoredBytes: 32 * 1024 * 1024,
  binRequestsPerMinute: 60,
  ipRequestsPerMinute: 300,
  ipBinsPerHour: 20,
  maxWaitMs: 25_000,
  maxWaitersPerBin: 4,
  maxWaiters: 1000,
  allowedOrigins: ['https://gregale.dev'],
  now: () => Date.now(),
});

export const RESPONSE_STATUSES = Object.freeze([
  200, 201, 202, 204, 400, 401, 403, 404, 409, 410, 422, 429, 500, 502, 503, 504,
]);
const STATUS_SET = new Set(RESPONSE_STATUSES);

const BIN_ID = /^[A-Za-z0-9_-]{16}$/;
const MAX_PATH_CHARS = 2048;

// Cookies are never stored: a page could make a visitor's browser send its
// cookies for another site under the same parent domain to a bin.
// Forwarding and trace headers the platform adds in front of the app are not
// the sender's, so they are dropped too (the gateway rewrites any incoming
// traceparent); the sender's address is reported separately as `ip`.
const DROPPED_HEADER =
  /^(cookie|x-forwarded-[a-z-]+|forwarded|x-real-ip|true-client-ip|cf-[a-z-]+|cdn-loop|x-faas-[a-z-]+|x-gregale-trace-id|traceparent|tracestate)$/i;

const SECURITY_HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
});

function windowLimiter(limit, windowMs, now) {
  const hits = new Map();
  return {
    /** Counts one hit; returns 0, or the seconds to wait when over the limit. */
    take(key) {
      const t = now();
      let entry = hits.get(key);
      if (!entry || t - entry.start >= windowMs) {
        entry = { start: t, count: 0 };
        hits.set(key, entry);
      }
      if (entry.count >= limit) return Math.max(1, Math.ceil((entry.start + windowMs - t) / 1000));
      entry.count += 1;
      return 0;
    },
    sweep() {
      const t = now();
      for (const [key, entry] of hits) if (t - entry.start >= windowMs) hits.delete(key);
    },
  };
}

const hashKey = (key) => createHash('sha256').update(key).digest();
const newId = (bytes) => randomBytes(bytes).toString('base64url');

function entryBytes(entry) {
  let n = 256 + entry.path.length + entry.body.length;
  for (const [name, value] of entry.headers) n += name.length + value.length;
  return n;
}

class Store {
  constructor(options) {
    this.options = options;
    this.bins = new Map();
    this.fifo = [];
    this.head = 0;
    this.storedBytes = 0;
    this.live = 0;
    this.waiterCount = 0;
  }

  get(id) {
    const bin = this.bins.get(id);
    if (!bin) return undefined;
    if (bin.expiresAt <= this.options.now()) {
      this.delete(bin);
      return undefined;
    }
    return bin;
  }

  authorized(id, key) {
    const bin = typeof key === 'string' && key ? this.get(id) : undefined;
    return bin && timingSafeEqual(bin.keyHash, hashKey(key)) ? bin : undefined;
  }

  create(status) {
    this.sweep();
    if (this.bins.size >= this.options.maxBins) return undefined;
    const now = this.options.now();
    let id;
    do id = newId(12);
    while (this.bins.has(id));
    const key = newId(24);
    const bin = {
      id,
      keyHash: hashKey(key),
      status,
      createdAt: now,
      expiresAt: now + this.options.binTtlMs,
      seq: 0,
      dropped: 0,
      requests: [],
      waiters: new Set(),
    };
    this.bins.set(id, bin);
    return { bin, key };
  }

  add(bin, entry) {
    bin.seq += 1;
    entry.seq = bin.seq;
    const record = { bin, entry, bytes: entryBytes(entry), evicted: false };
    bin.requests.push(record);
    this.fifo.push(record);
    this.storedBytes += record.bytes;
    this.live += 1;
    while (bin.requests.length > this.options.maxRequestsPerBin) this.evict(bin.requests.shift());
    while (this.storedBytes > this.options.maxStoredBytes && this.head < this.fifo.length) {
      const oldest = this.fifo[this.head++];
      if (oldest.evicted) continue;
      const list = oldest.bin.requests;
      const at = list.indexOf(oldest);
      if (at >= 0) list.splice(at, 1);
      this.evict(oldest);
    }
    this.compact();
    this.wake(bin);
  }

  evict(record) {
    if (!record || record.evicted) return;
    record.evicted = true;
    record.entry = null;
    this.storedBytes -= record.bytes;
    this.live -= 1;
  }

  /** Drops evicted records from the eviction queue once they outnumber live ones. */
  compact() {
    if (this.fifo.length > 2 * this.live + 1024) {
      this.fifo = this.fifo.slice(this.head).filter((record) => !record.evicted);
      this.head = 0;
    }
  }

  delete(bin) {
    if (this.bins.get(bin.id) !== bin) return;
    this.bins.delete(bin.id);
    for (const record of bin.requests) this.evict(record);
    bin.requests = [];
    this.wake(bin);
  }

  wake(bin) {
    for (const waiter of bin.waiters) waiter();
  }

  /** Resolves when the bin gets a request, is deleted, or after `ms`. */
  wait(bin, ms) {
    if (
      ms <= 0 ||
      bin.waiters.size >= this.options.maxWaitersPerBin ||
      this.waiterCount >= this.options.maxWaiters
    ) {
      return { promise: Promise.resolve(), cancel() {} };
    }
    let done;
    let timer;
    const promise = new Promise((resolve) => {
      done = () => {
        if (!bin.waiters.delete(done)) return;
        this.waiterCount -= 1;
        clearTimeout(timer);
        resolve();
      };
      bin.waiters.add(done);
      this.waiterCount += 1;
      timer = setTimeout(done, ms);
    });
    return { promise, cancel: done };
  }

  sweep() {
    const now = this.options.now();
    for (const bin of this.bins.values()) if (bin.expiresAt <= now) this.delete(bin);
    this.compact();
  }
}

function send(res, status, body, headers = {}) {
  const payload = body === undefined || status === 204 ? '' : body;
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...headers,
    ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
  });
  res.end(payload);
}

const sendJson = (res, status, value, headers = {}) =>
  send(res, status, value === undefined ? undefined : `${JSON.stringify(value)}\n`, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  });

/** The gateway replaces X-Forwarded-For with the verified client address. */
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const first = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return first || req.socket.remoteAddress || 'unknown';
}

function readBody(req, maxBytes, keepBytes) {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return Promise.resolve({ kept: Buffer.alloc(0), size: declared, tooLarge: true });
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let kept = 0;
    let size = 0;
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      resolve(result);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        req.pause();
        finish({ kept: Buffer.concat(chunks), size, tooLarge: true });
        return;
      }
      if (kept < keepBytes) {
        const slice = chunk.subarray(0, keepBytes - kept);
        chunks.push(slice);
        kept += slice.length;
      }
    });
    req.on('end', () => finish({ kept: Buffer.concat(chunks), size, tooLarge: false }));
    req.on('error', (err) => (finished ? undefined : reject(err)));
  });
}

function decodeBody(buf, truncated) {
  if (buf.length === 0) return { body: '', bodyEncoding: 'utf8' };
  try {
    // A truncated prefix may end inside a multi-byte character; `stream`
    // holds those bytes back instead of failing the whole body.
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buf, { stream: truncated });
    return { body: text, bodyEncoding: 'utf8' };
  } catch {
    return { body: buf.toString('base64'), bodyEncoding: 'base64' };
  }
}

function sentHeaders(req) {
  const headers = [];
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    const name = req.rawHeaders[i];
    if (!DROPPED_HEADER.test(name)) headers.push([name, req.rawHeaders[i + 1]]);
  }
  return headers;
}

function binSummary(bin) {
  return {
    id: bin.id,
    status: bin.status,
    createdAt: new Date(bin.createdAt).toISOString(),
    expiresAt: new Date(bin.expiresAt).toISOString(),
    received: bin.seq,
    dropped: bin.dropped,
  };
}

async function readJson(req, maxBytes = 4096) {
  const { kept, tooLarge } = await readBody(req, maxBytes, maxBytes);
  if (tooLarge) return undefined;
  if (kept.length === 0) return {};
  try {
    const value = JSON.parse(kept.toString('utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function parseStatus(value, fallback) {
  if (value === undefined) return fallback;
  const status = Number(value);
  return STATUS_SET.has(status) ? status : undefined;
}

function bearer(req) {
  const header = req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

export function createWebhookTesterServer(overrides = {}) {
  const options = { ...DEFAULTS, ...overrides };
  const store = new Store(options);
  const binLimiter = windowLimiter(options.binRequestsPerMinute, 60_000, options.now);
  const ipLimiter = windowLimiter(options.ipRequestsPerMinute, 60_000, options.now);
  const createLimiter = windowLimiter(options.ipBinsPerHour, 3_600_000, options.now);
  const allowed = new Set(options.allowedOrigins);

  function apiCors(req) {
    const origin = req.headers.origin;
    if (typeof origin !== 'string' || !allowed.has(origin)) return { Vary: 'Origin' };
    return {
      Vary: 'Origin',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE',
      'Access-Control-Max-Age': '600',
    };
  }

  const ingestCors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '600',
  };

  async function ingest(req, res, id) {
    const bin = store.get(id);
    if (!bin) {
      req.resume();
      return send(res, 404, 'No such webhook URL. It may have expired.\n', {
        'Content-Type': 'text/plain; charset=utf-8',
        ...ingestCors,
      });
    }
    const wait = ipLimiter.take(clientIp(req)) || binLimiter.take(bin.id);
    if (wait) {
      bin.dropped += 1;
      req.resume();
      return sendJson(
        res,
        429,
        { error: 'rate_limited', message: 'Too many requests to this webhook URL.' },
        { 'Retry-After': String(wait), ...ingestCors }
      );
    }
    const { kept, size, tooLarge } = await readBody(
      req,
      options.maxBodyBytes,
      options.storedBodyBytes
    );
    const truncated = !tooLarge && size > kept.length;
    const decoded = tooLarge ? { body: '', bodyEncoding: 'utf8' } : decodeBody(kept, truncated);
    store.add(bin, {
      seq: 0,
      receivedAt: new Date(options.now()).toISOString(),
      method: req.method,
      path: req.url.slice(0, MAX_PATH_CHARS),
      headers: sentHeaders(req),
      ip: clientIp(req),
      size,
      ...decoded,
      bodyTruncated: truncated,
      bodyRejected: tooLarge,
    });
    if (tooLarge) {
      return sendJson(
        res,
        413,
        { error: 'payload_too_large', message: 'Request bodies over 1 MB are not accepted.' },
        { Connection: 'close', ...ingestCors }
      );
    }
    if (req.method === 'OPTIONS') return send(res, 204, undefined, ingestCors);
    const status = bin.status;
    if (status === 204 || req.method === 'HEAD') return send(res, status, undefined, ingestCors);
    const body =
      status < 400
        ? { received: true }
        : { error: `simulated_${status}`, message: 'Status chosen in the webhook tester.' };
    return sendJson(res, status, body, ingestCors);
  }

  async function api(req, res, parts, url) {
    const cors = apiCors(req);
    if (req.method === 'OPTIONS') return send(res, 204, undefined, cors);

    if (parts.length === 2 && req.method === 'POST') {
      const wait = createLimiter.take(clientIp(req));
      if (wait) {
        req.resume();
        return sendJson(
          res,
          429,
          { error: 'rate_limited', message: 'Too many webhook URLs created from this address.' },
          { 'Retry-After': String(wait), ...cors }
        );
      }
      const input = await readJson(req);
      const status = input && parseStatus(input.status, 200);
      if (!status) {
        return sendJson(res, 400, { error: 'invalid_status', allowed: RESPONSE_STATUSES }, cors);
      }
      const created = store.create(status);
      if (!created) {
        return sendJson(
          res,
          503,
          { error: 'busy', message: 'Too many webhook URLs are open. Try again later.' },
          { 'Retry-After': '600', ...cors }
        );
      }
      return sendJson(res, 201, { ...binSummary(created.bin), key: created.key }, cors);
    }

    const id = parts[2];
    const bin = id && BIN_ID.test(id) ? store.authorized(id, bearer(req)) : undefined;
    if (!bin) {
      req.resume();
      return sendJson(res, 404, { error: 'not_found' }, cors);
    }

    if (parts.length === 3 && req.method === 'PATCH') {
      const input = await readJson(req);
      const status = input && parseStatus(input.status, bin.status);
      if (!status) {
        return sendJson(res, 400, { error: 'invalid_status', allowed: RESPONSE_STATUSES }, cors);
      }
      bin.status = status;
      return sendJson(res, 200, binSummary(bin), cors);
    }

    if (parts.length === 3 && req.method === 'DELETE') {
      store.delete(bin);
      return send(res, 204, undefined, cors);
    }

    if (parts.length === 4 && parts[3] === 'requests' && req.method === 'GET') {
      const after = Math.max(0, Number.parseInt(url.searchParams.get('after') ?? '0', 10) || 0);
      const waitMs = Math.min(
        options.maxWaitMs,
        Math.max(0, (Number.parseInt(url.searchParams.get('wait') ?? '0', 10) || 0) * 1000)
      );
      if (bin.seq <= after) {
        const waiter = store.wait(bin, waitMs);
        res.on('close', waiter.cancel);
        await waiter.promise;
        if (res.destroyed) return;
        if (!store.get(bin.id)) return sendJson(res, 404, { error: 'not_found' }, cors);
      }
      const requests = bin.requests
        .filter((record) => record.entry.seq > after)
        .map((record) => record.entry);
      return sendJson(res, 200, { bin: binSummary(bin), requests }, cors);
    }

    req.resume();
    return sendJson(res, 405, { error: 'method_not_allowed' }, cors);
  }

  const server = createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://webhook-tester.invalid');
      const parts = url.pathname.split('/').slice(1);
      if (parts[0] === 'h' && parts[1] && BIN_ID.test(parts[1])) {
        return await ingest(req, res, parts[1]);
      }
      if (parts[0] === 'api' && parts[1] === 'bins' && parts.length <= 4) {
        return await api(req, res, parts, url);
      }
      req.resume();
      if (url.pathname === '/healthz')
        return send(res, 200, 'ok\n', { 'Content-Type': 'text/plain' });
      if (url.pathname === '/robots.txt') {
        return send(res, 200, 'User-agent: *\nDisallow: /\n', { 'Content-Type': 'text/plain' });
      }
      if (url.pathname === '/') {
        return send(
          res,
          200,
          'Gregale webhook tester API. Open https://gregale.dev/tools/webhook-tester\n',
          { 'Content-Type': 'text/plain; charset=utf-8' }
        );
      }
      return sendJson(res, 404, { error: 'not_found' });
    } catch (err) {
      console.error(JSON.stringify({ level: 'error', msg: 'request failed', error: String(err) }));
      if (!res.headersSent) sendJson(res, 500, { error: 'internal' });
      else res.destroy();
    }
  });

  server.headersTimeout = 15_000;
  server.requestTimeout = 60_000;
  const sweeper = setInterval(() => {
    store.sweep();
    binLimiter.sweep();
    ipLimiter.sweep();
    createLimiter.sweep();
  }, 60_000);
  sweeper.unref();
  server.on('close', () => clearInterval(sweeper));
  server.store = store;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origins = process.env.ALLOWED_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const server = createWebhookTesterServer(origins?.length ? { allowedOrigins: origins } : {});
  const port = Number(process.env.PORT) || 8080;
  server.listen(port, '0.0.0.0', () => {
    console.log(JSON.stringify({ level: 'info', msg: 'webhook tester listening', port }));
  });
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
