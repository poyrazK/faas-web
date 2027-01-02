import { featureFlags } from './feature-flags';

/**
 * Product analytics: what people click, where they stop, where they get stuck.
 *
 * Behind `featureFlags.productAnalytics` (off). With the flag off every export
 * here is a no-op and no analytics chunk is ever imported, so nothing is
 * loaded, stored or sent. Spec: docs/superpowers/specs/2026-12-08-product-analytics-design.md.
 *
 * The events are a closed list on purpose. Each property is a fixed label or a
 * stable API error code — never an email, a typed value, an app name, or
 * server prose, which can carry any of those. Adding an event means adding it
 * to `EventProps` with the same rule.
 *
 * The transports are lazily loaded: `telemetry-posthog.ts`, and
 * `telemetry-gregale.ts` for our own product analytics; events fired before
 * they arrive are queued (bounded, kept across a page load in the tab's
 * session storage) and flushed in order.
 *
 * Session replay runs on public pages only (`replayAllowed`): never in the
 * console, on setup pages, or on a URL that carries a query.
 */

export type AuthMode = 'signin' | 'signup';
export type AuthMethod = 'password' | 'github' | 'google';
/** How someone reached a sign-in or sign-up form. */
export type AuthEntry = 'site' | 'redirect' | 'reauth' | 'external' | 'direct';
/** Where a call to action sits on the public site. */
export type CtaPlace = 'hero' | 'nav' | 'nav_mobile' | 'pricing' | 'footer' | 'article' | 'auth';

export interface EventProps {
  cta_clicked: { place: CtaPlace; target: string };
  auth_viewed: { mode: AuthMode; entry: AuthEntry; from?: string };
  auth_email_entered: { mode: AuthMode };
  /** Pressed the button, but the form refused before sending anything. */
  auth_blocked: { mode: AuthMode; reason: 'email' | 'password' | 'password_short' };
  auth_submitted: { mode: AuthMode; method: AuthMethod };
  auth_failed: { mode: AuthMode; method: AuthMethod; code: string };
  auth_succeeded: { mode: AuthMode; method: AuthMethod };
  auth_switched: { from: AuthMode };
  password_reset_opened: Record<string, never>;
  password_reset_requested: Record<string, never>;
  oauth_handoff_failed: { reason: 'expired' | 'unverified' };
  email_verification_resent: Record<string, never>;
  /** The verify notice was on screen and the address became verified. */
  email_verified: Record<string, never>;
  ui_error_shown: { surface: 'toast' | 'route' | 'panel'; code: string };
  /** What a new account picked on the empty Overview; a CLI choice is a copied command. */
  first_run_chosen: {
    choice: 'cli_install' | 'cli_start' | 'starter' | 'templates' | 'github' | 'agent' | 'guide';
  };
  onboarding_start: { plan?: string };
  onboarding_path_selected: { source?: string; plan?: string };
  onboarding_deployment_requested: { source?: string; plan?: string };
  onboarding_deployment_live: { source?: string; plan?: string };
  onboarding_deployment_failed: { source?: string; plan?: string; code?: string };
  onboarding_endpoint_opened: { source?: string; plan?: string };
  onboarding_setup_dismissed: { source?: string; plan?: string };
  /** A new account has a live app, by any route including the CLI. */
  first_deploy_live: { plan?: string };
  /** The first click, key, tap or wheel turn of a visit: crawlers do none. */
  visitor_engaged: { input: 'pointer' | 'key' | 'touch' | 'wheel' };
}
export type EventName = keyof EventProps;

/** What each lazily loaded analytics chunk exposes to this module. */
export interface TelemetryTransport {
  /** `at` is when it happened (ms), which can be before PostHog loaded. */
  capture(name: string, props: Record<string, unknown>, at: number): void;
  /** A page was opened; `path` is a `routeShape`. PostHog counts pages itself. */
  page?(path: string, at: number): void;
  identify(accountId: string, props: Record<string, string>): void;
  reset(): void;
  /** Starts or stops session replay; see `replayAllowed`. */
  replay(on: boolean): void;
}

type Capture = { kind: 'capture'; name: string; props: Record<string, unknown>; at: number };
type Pending =
  | Capture
  | { kind: 'page'; path: string; at: number }
  | { kind: 'identify'; accountId: string; props: Record<string, string> }
  | { kind: 'reset' };

/** A page that never loads the chunk must not grow an unbounded array. */
export const MAX_QUEUED = 50;

const QUEUE_KEY = 'gregale.telemetry.queue';

let transport: TelemetryTransport | null = null;
let queue: Pending[] = [];
let restored = false;
let identified = false;
let wantReplay = false;
let previousPath: string | null = null;
let currentPath: string | null = null;

/** Do Not Track and Global Privacy Control turn product analytics off. */
export function privacySignal(): boolean {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
  } catch {
    return false;
  }
}

/** Flag on and the visitor has not opted out: otherwise nothing is kept or sent. */
export function telemetryActive(): boolean {
  return featureFlags.productAnalytics && !privacySignal();
}

/**
 * Events fired before PostHog loads wait in memory, and a sign-in often
 * leaves the page first (GitHub, Google, the CLI redirect). The waiting
 * events are mirrored to the tab's session storage so the next page sends
 * them; they hold fixed labels only, like everything else here.
 */
function restoreQueue() {
  if (restored) return;
  restored = true;
  try {
    const raw = window.sessionStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const stored: unknown = JSON.parse(raw);
    if (!Array.isArray(stored)) return;
    const earlier = stored.filter(
      (item): item is Capture =>
        Boolean(item) &&
        item.kind === 'capture' &&
        typeof item.name === 'string' &&
        typeof item.at === 'number' &&
        Boolean(item.props) &&
        typeof item.props === 'object'
    );
    queue = [...earlier, ...queue].slice(0, MAX_QUEUED);
  } catch {
    /* No storage, or not ours: start empty. */
  }
}

function storeQueue() {
  try {
    const captures = queue.filter((item) => item.kind === 'capture');
    if (captures.length) window.sessionStorage.setItem(QUEUE_KEY, JSON.stringify(captures));
    else window.sessionStorage.removeItem(QUEUE_KEY);
  } catch {
    /* Without storage, events queued on a page that is left are lost. */
  }
}

function send(item: Pending) {
  if (!transport) {
    restoreQueue();
    if (queue.length < MAX_QUEUED) {
      queue.push(item);
      if (item.kind === 'capture') storeQueue();
    }
    return;
  }
  try {
    if (item.kind === 'capture') transport.capture(item.name, item.props, item.at);
    else if (item.kind === 'page') transport.page?.(item.path, item.at);
    else if (item.kind === 'identify') transport.identify(item.accountId, item.props);
    else transport.reset();
  } catch {
    /* Analytics never breaks the page it is measuring. */
  }
}

export function track<K extends EventName>(name: K, props: EventProps[K]): void {
  if (!telemetryActive()) return;
  send({ kind: 'capture', name, props: { ...props }, at: Date.now() });
}

/** Ties this browser's events to an account. Only the opaque account id. */
export function identify(accountId: string, props: { plan?: string } = {}): void {
  if (!telemetryActive() || !accountId) return;
  identified = true;
  send({ kind: 'identify', accountId, props: props.plan ? { plan: props.plan } : {} });
}

/**
 * When the session ends (sign-out or expiry): the next person on this browser
 * starts anonymous. A visitor who was never identified keeps their anonymous
 * id, so a refused sign-in does not cut their visit in two.
 */
export function resetIdentity(): void {
  if (!telemetryActive() || !identified) return;
  identified = false;
  send({ kind: 'reset' });
}

/** Called by the loader once the transports are ready; flushes the queue in order. */
export function attachTransport(next: TelemetryTransport | null): void {
  transport = next;
  if (!next) return;
  restoreQueue();
  const pending = queue;
  queue = [];
  storeQueue();
  pending.forEach(send);
  setReplay(wantReplay);
}

function setReplay(on: boolean) {
  wantReplay = on;
  try {
    transport?.replay(on);
  } catch {
    /* Analytics never breaks the page it is measuring. */
  }
}

/**
 * The router reports where it is about to go, before that page renders. A
 * page that must not be recorded stops the recording here, so none of it is
 * ever in a snapshot.
 */
export function noteLeaving(toPath: string, toSearch = ''): void {
  if (!telemetryActive()) return;
  if (!replayAllowed(toPath, toSearch)) setReplay(false);
}

/**
 * The router reports each resolved location. `document.referrer` does not
 * change on client-side navigation, so this is how a form tells "came from
 * the pricing page" from "opened a link from outside".
 */
export function notePath(path: string, search = ''): void {
  if (!telemetryActive()) return;
  setReplay(replayAllowed(path, search));
  if (path === currentPath) return;
  previousPath = currentPath;
  currentPath = path;
  send({ kind: 'page', path: routeShape(path), at: Date.now() });
  // Replay is off on these pages (`replayAllowed`); the attribute also masks
  // their text (telemetry-posthog.ts) in case a recording is ever running.
  try {
    document.documentElement.toggleAttribute('data-private', hidesContent(path));
  } catch {
    /* No document (prerender): nothing is being recorded either. */
  }
}

/** One transport over several; one that throws does not stop the others. */
export function combineTransports(all: TelemetryTransport[]): TelemetryTransport {
  const each = (run: (one: TelemetryTransport) => void) => {
    for (const one of all) {
      try {
        run(one);
      } catch {
        /* Analytics never breaks the page it is measuring. */
      }
    }
  };
  return {
    capture: (name, props, at) => each((t) => t.capture(name, { ...props }, at)),
    page: (path, at) => each((t) => t.page?.(path, at)),
    identify: (accountId, props) => each((t) => t.identify(accountId, props)),
    reset: () => each((t) => t.reset()),
    replay: (on) => each((t) => t.replay(on)),
  };
}

const ENGAGED_KEY = 'gregale.telemetry.engaged';
const INPUTS = {
  pointerdown: 'pointer',
  keydown: 'key',
  touchstart: 'touch',
  wheel: 'wheel',
} as const;

/**
 * Most visits that open one page and do nothing are crawlers that look like a
 * browser. This marks the others, once per tab, so a funnel can start at
 * people. Only which kind of input it was; never the key or the place.
 */
export function watchEngagement(): void {
  try {
    if (window.sessionStorage.getItem(ENGAGED_KEY)) return;
  } catch {
    /* Without storage it is sent once per page load. */
  }
  const names = Object.keys(INPUTS) as (keyof typeof INPUTS)[];
  const engaged = (event: Event) => {
    // Input made by a script says nothing about a person.
    if (!event.isTrusted) return;
    names.forEach((name) => window.removeEventListener(name, engaged, true));
    try {
      window.sessionStorage.setItem(ENGAGED_KEY, '1');
    } catch {
      /* As above. */
    }
    track('visitor_engaged', { input: INPUTS[event.type as keyof typeof INPUTS] });
  };
  names.forEach((name) => window.addEventListener(name, engaged, { capture: true, passive: true }));
}

/** Publishable keys; a transport without one is not loaded. */
export interface TelemetryKeys {
  posthog?: string;
  gregale?: string;
}

/**
 * Starts the transports after the page has painted. Their chunks are only
 * reachable through these dynamic imports, and only when the flag is on, so
 * with the flag off they are not in the build at all.
 */
export function installTelemetry({ posthog, gregale }: TelemetryKeys): void {
  if (!telemetryActive() || (!posthog && !gregale)) return;
  watchEngagement();
  const start = () => {
    void Promise.allSettled([
      posthog ? import('./telemetry-posthog').then((m) => m.startPostHog(posthog)) : null,
      gregale ? import('./telemetry-gregale').then((m) => m.startGregale(gregale)) : null,
    ]).then((loaded) => {
      // Blocked or offline: the page works the same without it.
      const ready = loaded.flatMap((l) => (l.status === 'fulfilled' && l.value ? [l.value] : []));
      if (ready.length) attachTransport(combineTransports(ready));
    });
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
}

/**
 * The in-app page before `here`, as a route shape (see `routeShape`). A form
 * mounts before the router reports the page it is on, so while the last
 * reported page is still a different one, that page is the one that sent us.
 */
export function previousRoute(here: string = window.location.pathname): string | null {
  const from = currentPath !== null && currentPath !== here ? currentPath : previousPath;
  return from === null ? null : routeShape(from);
}

const OAUTH_KEY = 'gregale.telemetry.oauth';

/**
 * GitHub and Google sign-in leave the page, so the form that started it is
 * gone when the visitor comes back. The tab remembers which button it was
 * until the handoff reports how it ended.
 */
export function rememberOAuth(mode: AuthMode, method: AuthMethod): void {
  if (!telemetryActive()) return;
  try {
    window.sessionStorage.setItem(OAUTH_KEY, `${mode}:${method}`);
  } catch {
    /* Without storage the return is simply not attributed. */
  }
}

export function consumeOAuth(): { mode: AuthMode; method: AuthMethod } | null {
  if (!telemetryActive()) return null;
  try {
    const raw = window.sessionStorage.getItem(OAUTH_KEY);
    window.sessionStorage.removeItem(OAUTH_KEY);
    const match = raw?.match(/^(signin|signup):(github|google)$/);
    return match ? { mode: match[1] as AuthMode, method: match[2] as AuthMethod } : null;
  } catch {
    return null;
  }
}

/** How a visitor reached an auth form. Pure, for tests. */
export function authEntry(input: {
  redirect: boolean;
  reauth: boolean;
  previous: string | null;
  referrer: string;
  origin: string;
}): AuthEntry {
  if (input.reauth) return 'reauth';
  if (input.redirect) return 'redirect';
  if (input.previous) return 'site';
  if (!input.referrer) return 'direct';
  try {
    return new URL(input.referrer).origin === input.origin ? 'site' : 'external';
  } catch {
    return 'direct';
  }
}

/** A stable label for any thrown value; never the message. */
export function errorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: unknown }).code;
    if (typeof code === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(code)) return code;
  }
  if (err instanceof TypeError) return 'network';
  return 'unknown';
}

// ─── Privacy shaping, applied to every event in the PostHog chunk ──────────

/** Console and setup pages: their text and links can name a customer's things. */
export function isPrivatePath(path: string): boolean {
  return /^\/(dashboard|onboarding|invite|cli-auth)(\/|$)/.test(path);
}

const KEPT_PARAMS = /^(utm_[a-z]+|ref)$/;

/**
 * Pages whose content is the visitor's own, although the path is public: the
 * JWT decoder prints the claims of whatever token is pasted into it.
 */
const PERSONAL_TOOL = /^\/tools\/jwt-decoder(\/|$)/;

/** Pages where clicked text is dropped from events and replay never runs. */
export function hidesContent(path: string): boolean {
  return isPrivatePath(path) || PERSONAL_TOOL.test(path);
}

/**
 * Whether session replay may record this page. A recording keeps the page's
 * URL, its links and its attributes, and masking covers text only — so replay
 * runs only where none of those can name a customer's things: public pages,
 * opened without any query beyond campaign parameters (`?next=` holds a
 * console path, `?repo=` a repository).
 */
export function replayAllowed(path: string, search = ''): boolean {
  if (hidesContent(path)) return false;
  let allowed = true;
  new URLSearchParams(search).forEach((_, key) => {
    if (!KEPT_PARAMS.test(key)) allowed = false;
  });
  return allowed;
}

/**
 * The shape of a path without the customer's identifiers in it. Public pages
 * keep their path (`/pricing`, `/docs/quickstart`) — that is the point of
 * measuring them. Private pages keep only the segments that name a page,
 * so `/dashboard/apps/acme-billing/logs` becomes `/dashboard/apps/:id/…` and
 * `/invite/<token>` becomes `/invite/:id`.
 */
export function routeShape(path: string): string {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (!isPrivatePath(clean)) return clean;
  const parts = clean.split('/').filter(Boolean);
  // `/dashboard/<section>` names a console page; `/invite/<token>` and the
  // like name a secret, so only the console keeps its second segment.
  const keep = parts[0] === 'dashboard' ? 2 : 1;
  // The new-app form is a page, not an app.
  if (clean === '/dashboard/apps/new') return clean;
  if (parts.length <= keep) return '/' + parts.join('/');
  return `/${parts.slice(0, keep).join('/')}/:id${parts.length > keep + 1 ? '/…' : ''}`;
}

/** A URL with only campaign parameters kept, and no fragment. */
export function scrubUrl(raw: string): string {
  try {
    const url = new URL(raw);
    if (isPrivatePath(url.pathname)) {
      url.pathname = routeShape(url.pathname);
      url.search = '';
    } else {
      const kept = new URLSearchParams();
      url.searchParams.forEach((v, k) => {
        if (KEPT_PARAMS.test(k)) kept.set(k, v);
      });
      url.search = kept.toString();
    }
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

/**
 * Autocapture records each clicked element and its ancestors as a chain that
 * includes their text and some attributes. On private pages that text is the
 * customer's data (an app name, a secret's key), so it is removed and only
 * the element structure and classes remain.
 */
export function scrubElementsChain(chain: string): string {
  return chain.replace(
    /(?:text|attr__(?:href|aria-label|title|value|alt|placeholder|data-[a-z-]+))="(?:[^"\\]|\\.)*"/g,
    ''
  );
}

/**
 * PostHog copies URLs into many keys — `$current_url`, `$session_entry_url`,
 * `$initial_current_url` inside `$set_once`, `$prev_pageview_pathname`… — and
 * adds more between versions. Matching by suffix covers the ones not yet
 * invented.
 */
const URL_KEY = /(url|referrer|href)$/i;
const PATH_KEY = /pathname$/i;

function scrubLocations(props: Record<string, unknown>) {
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === 'string') {
      if (URL_KEY.test(key) && /^https?:/.test(value)) props[key] = scrubUrl(value);
      else if (PATH_KEY.test(key) && value.startsWith('/')) props[key] = routeShape(value);
    } else if ((key === '$set' || key === '$set_once') && value && typeof value === 'object') {
      scrubLocations(value as Record<string, unknown>);
    }
  }
}

/**
 * Heatmap points arrive grouped under the full URL of the page they were on,
 * as the object's keys. Same shaping as every other URL; pages that become
 * the same URL share one list.
 */
function scrubHeatmap(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown[]> = {};
  for (const [url, points] of Object.entries(data)) {
    const key = scrubUrl(url);
    if (!key || !Array.isArray(points)) continue;
    out[key] = [...(out[key] ?? []), ...(points as unknown[])];
  }
  return out;
}

/**
 * A recording names its page in rrweb's meta event (type 4, `data.href`) and
 * in PostHog's `$url_changed` / `$pageview` custom events (type 5,
 * `data.payload.href`). Replay is stopped before a private page renders, but
 * the address bar has already changed by then, so these are shaped too.
 */
function scrubSnapshot(data: unknown) {
  if (!Array.isArray(data)) return;
  for (const item of data as { type?: unknown; data?: Record<string, unknown> }[]) {
    const body = item?.data;
    if (!body || typeof body !== 'object') continue;
    if (item.type === 4 && typeof body.href === 'string') body.href = scrubUrl(body.href);
    const payload = body.payload as Record<string, unknown> | undefined;
    if (
      item.type === 5 &&
      payload &&
      typeof payload === 'object' &&
      typeof payload.href === 'string'
    )
      payload.href = scrubUrl(payload.href);
  }
}

/** Mutates and returns PostHog event properties. Pure apart from that, for tests. */
export function scrubProperties(props: Record<string, unknown>): Record<string, unknown> {
  const path = typeof props.$pathname === 'string' ? props.$pathname : '';
  const isPrivate = hidesContent(path);
  scrubLocations(props);
  // The tab title names the app, release or agent on console pages, and a
  // page view can fire before the next page has replaced it. The path says
  // which page it was.
  delete props.title;
  if (props.$heatmap_data && typeof props.$heatmap_data === 'object')
    props.$heatmap_data = scrubHeatmap(props.$heatmap_data as Record<string, unknown>);
  scrubSnapshot(props.$snapshot_data);
  if (isPrivate) {
    delete props.$el_text;
    if (typeof props.$elements_chain === 'string')
      props.$elements_chain = scrubElementsChain(props.$elements_chain);
    if (Array.isArray(props.$elements)) {
      for (const el of props.$elements as Record<string, unknown>[]) {
        delete el.$el_text;
        delete el.text;
        delete el.attr__href;
        delete el.attr__title;
        delete el['attr__aria-label'];
      }
    }
  }
  return props;
}

/**
 * The whole outgoing event. Person properties (`$set`, `$set_once`) sit on
 * the event beside `properties`, and the first-visit URL lands there.
 */
export function scrubEvent<
  E extends { properties?: Record<string, unknown>; $set?: unknown; $set_once?: unknown },
>(event: E): E {
  event.properties = scrubProperties(event.properties ?? {});
  for (const key of ['$set', '$set_once'] as const) {
    const value = event[key];
    if (value && typeof value === 'object') scrubLocations(value as Record<string, unknown>);
  }
  return event;
}

/** For tests: back to a fresh page. */
export function resetTelemetryForTests(): void {
  transport = null;
  queue = [];
  restored = false;
  identified = false;
  wantReplay = false;
  previousPath = null;
  currentPath = null;
}
