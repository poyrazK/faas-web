import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { combineTransports, type TelemetryTransport } from './telemetry';
import { eventProperties, startGregale } from './telemetry-gregale';

type Batch = {
  events: { name: string; subject: string; properties: Record<string, string>; at: string }[];
  identities: { anonymous_id: string; subject: string }[];
};

let status = 200;
const send = vi.fn((_url: string, _init: RequestInit) =>
  Promise.resolve(new Response('{}', { status }))
);
const batches = () => send.mock.calls.map(([, init]) => JSON.parse(String(init.body)) as Batch);
const events = () => batches().flatMap((b) => b.events);

beforeEach(() => {
  status = 200;
  send.mockClear();
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.stubGlobal('fetch', send);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Gregale events', () => {
  it('sends one batch with the key, without the console session', () => {
    const t = startGregale('gik_p_x');
    t.page?.('/pricing', 0);
    t.capture('cta_clicked', { place: 'hero', target: '/signup' }, 1000);
    vi.advanceTimersByTime(1000);
    expect(send).toHaveBeenCalledOnce();
    const [url, init] = send.mock.calls[0];
    expect(url).toBe('/v1/events');
    expect(init).toMatchObject({ credentials: 'omit', keepalive: true });
    expect(init.headers).toMatchObject({ Authorization: 'Bearer gik_p_x' });
    expect(events()).toMatchObject([
      { name: 'page_viewed', properties: { path: '/pricing' }, at: '1970-01-01T00:00:00.000Z' },
      { name: 'cta_clicked', properties: { place: 'hero', target: '/signup' } },
    ]);
  });

  it('keeps one visitor across page loads in a tab and links them to the account', () => {
    startGregale('gik_p_x').capture('auth_viewed', {}, 0);
    vi.advanceTimersByTime(1000);
    const anonymous = events()[0].subject;
    expect(anonymous).toMatch(/^anon_[0-9a-f]{32}$/);
    const t = startGregale('gik_p_x');
    t.identify('acct-1', {});
    t.identify('acct-1', {}); // every page load says it again
    t.capture('first_deploy_live', {}, 0);
    vi.advanceTimersByTime(1000);
    expect(batches().flatMap((b) => b.identities)).toEqual([
      { anonymous_id: anonymous, subject: 'acct-1' },
    ]);
    expect(events()[1].subject).toBe('acct-1');
    t.reset();
    t.capture('auth_viewed', {}, 0);
    vi.advanceTimersByTime(1000);
    expect(events()[2].subject).toMatch(/^anon_/);
    expect(events()[2].subject).not.toBe(anonymous);
  });

  it('retries a busy answer once it has waited, and nothing else', async () => {
    status = 503;
    const t = startGregale('gik_p_x');
    t.capture('auth_viewed', {}, 0);
    await vi.advanceTimersByTimeAsync(1000);
    status = 400;
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sends what is waiting when the page is left', () => {
    startGregale('gik_p_x').capture('cta_clicked', {}, 0);
    window.dispatchEvent(new Event('pagehide'));
    expect(events()).toHaveLength(1);
  });

  it('leaves out values the API refuses', () => {
    expect(eventProperties({ a: 1, b: undefined, c: 'x'.repeat(300) })).toEqual({ a: '1' });
  });
});

describe('several transports', () => {
  it('goes on with the others when one throws', () => {
    const fake = () =>
      ({
        capture: vi.fn(),
        identify: vi.fn(),
        reset: vi.fn(),
        replay: vi.fn(),
      }) satisfies TelemetryTransport;
    const [broken, working] = [fake(), fake()];
    broken.capture.mockImplementation(() => {
      throw new Error('blocked');
    });
    const both = combineTransports([broken, working]);
    both.capture('auth_viewed', { mode: 'signin' }, 1);
    both.page?.('/', 1);
    expect(working.capture).toHaveBeenCalledWith('auth_viewed', { mode: 'signin' }, 1);
  });
});
