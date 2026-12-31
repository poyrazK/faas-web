import type { TelemetryTransport } from './telemetry';

/**
 * The Gregale half of `telemetry.ts`: the same closed list of events, sent to
 * our own product analytics (`POST /v1/events`) with a publishable browser
 * key, so the site uses the product it sells. PostHog keeps replay,
 * autocapture and heatmaps.
 *
 * It keeps to what the privacy notice says about analytics: no cookies, an
 * anonymous id that lives as long as the tab, the opaque account id after
 * sign-in, and paths already shaped by `routeShape`.
 *
 * Replace the sender with `@gregale/analytics-browser` once it is published.
 */

/** Same origin: `vercel.json` forwards `/v1` to the API. */
const URL = '/v1/events';
const STORE = 'gregale.telemetry.visitor';
/** The API's own bounds, per batch and per property. */
const BATCH = 100;
const MAX_VALUE_BYTES = 256;
const MAX_QUEUE = 200;
const FLUSH_MS = 1000;
const RETRY_MS = 5000;

type Event = { name: string; subject: string; properties: Record<string, string>; at: string };
type Identity = { anonymous_id: string; subject: string };
type Visitor = { anonymous: string; account?: string };

function newVisitor(): Visitor {
  const raw = crypto.getRandomValues(new Uint8Array(16));
  return { anonymous: `anon_${Array.from(raw, (b) => b.toString(16).padStart(2, '0')).join('')}` };
}

function readVisitor(): Visitor {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as Visitor | null;
    if (typeof v?.anonymous === 'string' && v.anonymous.startsWith('anon_')) return v;
  } catch {
    /* No storage, or not ours: a new visitor. */
  }
  return newVisitor();
}

/** Text the API accepts; a value it refuses would cost the whole event. */
export function eventProperties(props: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    const text = String(value);
    if (new TextEncoder().encode(text).length <= MAX_VALUE_BYTES) out[key] = text;
  }
  return out;
}

/** The site a visitor came from, never the address of the page there. */
function referrerHost(): string | undefined {
  try {
    const host = new globalThis.URL(document.referrer).host;
    return host === location.host ? undefined : host;
  } catch {
    return undefined;
  }
}

export function startGregale(key: string): TelemetryTransport {
  let visitor = readVisitor();
  let events: Event[] = [];
  let identities: Identity[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let firstPage = true;

  const save = () => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(visitor));
    } catch {
      /* Without storage each page load is a new visitor. */
    }
  };
  save();

  const schedule = (ms: number) => {
    timer ??= setTimeout(() => {
      timer = undefined;
      flush();
    }, ms);
  };

  function flush() {
    while (events.length > 0 || identities.length > 0) {
      const batch = { events: events.splice(0, BATCH), identities: identities.splice(0, BATCH) };
      void fetch(URL, {
        method: 'POST',
        keepalive: true,
        // The key says who sends; the console session has no part in it.
        credentials: 'omit',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      })
        .then((response) => {
          // Refused before anything was counted, so sending again is safe.
          if (response.status !== 429 && response.status !== 503) return;
          events = [...batch.events, ...events].slice(0, MAX_QUEUE);
          identities = [...batch.identities, ...identities].slice(0, BATCH);
          schedule(RETRY_MS);
        })
        .catch(() => {
          /* It may have arrived: sending it again could count it twice. */
        });
    }
  }

  const add = (name: string, props: Record<string, unknown>, at: number) => {
    if (events.length >= MAX_QUEUE) return;
    events.push({
      name,
      subject: visitor.account ?? visitor.anonymous,
      properties: eventProperties(props),
      at: new Date(at).toISOString(),
    });
    schedule(FLUSH_MS);
  };

  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });

  return {
    capture: add,
    page(path, at) {
      add('page_viewed', { path, referrer: firstPage ? referrerHost() : undefined }, at);
      firstPage = false;
    },
    identify(accountId) {
      if (visitor.account === accountId) return;
      // An anonymous id belongs to one account.
      if (visitor.account) visitor = newVisitor();
      visitor.account = accountId;
      save();
      identities.push({ anonymous_id: visitor.anonymous, subject: accountId });
      schedule(FLUSH_MS);
    },
    reset() {
      visitor = newVisitor();
      save();
    },
    replay() {},
  };
}
