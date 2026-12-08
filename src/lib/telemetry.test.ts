import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ flags: { productAnalytics: true } }));
vi.mock('./feature-flags', () => ({ featureFlags: mocks.flags }));

import {
  attachTransport,
  authEntry,
  consumeOAuth,
  errorCode,
  identify,
  MAX_QUEUED,
  notePath,
  previousRoute,
  rememberOAuth,
  resetIdentity,
  resetTelemetryForTests,
  routeShape,
  scrubElementsChain,
  scrubEvent,
  scrubProperties,
  scrubUrl,
  track,
  type TelemetryTransport,
} from './telemetry';

function fakeTransport() {
  return { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() } satisfies TelemetryTransport;
}

beforeEach(() => {
  mocks.flags.productAnalytics = true;
  resetTelemetryForTests();
  sessionStorage.clear();
  document.documentElement.removeAttribute('data-private');
});

describe('sending', () => {
  it('queues until PostHog arrives, then flushes in order', () => {
    track('auth_viewed', { mode: 'signin', entry: 'site', from: '/pricing' });
    identify('acct-1', { plan: 'free' });
    resetIdentity();
    const transport = fakeTransport();
    attachTransport(transport);
    expect(transport.capture).toHaveBeenCalledWith('auth_viewed', {
      mode: 'signin',
      entry: 'site',
      from: '/pricing',
    });
    expect(transport.identify).toHaveBeenCalledWith('acct-1', { plan: 'free' });
    expect(transport.reset).toHaveBeenCalledOnce();
    expect(transport.capture.mock.invocationCallOrder[0]).toBeLessThan(
      transport.identify.mock.invocationCallOrder[0]
    );
  });

  it('bounds the queue on a page that never loads PostHog', () => {
    for (let i = 0; i < MAX_QUEUED + 20; i++) track('password_reset_opened', {});
    const transport = fakeTransport();
    attachTransport(transport);
    expect(transport.capture).toHaveBeenCalledTimes(MAX_QUEUED);
  });

  it('never lets a failing transport break the page', () => {
    attachTransport({
      capture: () => {
        throw new Error('blocked');
      },
      identify: () => {},
      reset: () => {},
    });
    expect(() => track('auth_switched', { from: 'signin' })).not.toThrow();
  });

  it('does nothing at all with the flag off', () => {
    mocks.flags.productAnalytics = false;
    track('auth_switched', { from: 'signin' });
    identify('acct-1');
    rememberOAuth('signin', 'github');
    notePath('/dashboard/apps/acme');
    const transport = fakeTransport();
    attachTransport(transport);
    expect(transport.capture).not.toHaveBeenCalled();
    expect(transport.identify).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
    expect(document.documentElement.hasAttribute('data-private')).toBe(false);
  });
});

describe('where a visitor came from', () => {
  const base = {
    redirect: false,
    reauth: false,
    previous: null,
    referrer: '',
    origin: 'https://gregale.dev',
  };

  it.each([
    [{ ...base, reauth: true, redirect: true }, 'reauth'],
    [{ ...base, redirect: true }, 'redirect'],
    [{ ...base, previous: '/pricing' }, 'site'],
    [{ ...base, referrer: 'https://gregale.dev/docs' }, 'site'],
    [{ ...base, referrer: 'https://www.google.com/' }, 'external'],
    [base, 'direct'],
    [{ ...base, referrer: 'not a url' }, 'direct'],
  ] as const)('%o → %s', (input, expected) => {
    expect(authEntry(input)).toBe(expected);
  });

  it('names the sending page even before the router reports the new one', () => {
    notePath('/pricing');
    // The form on /login mounts while the router still reports /pricing.
    expect(previousRoute('/login')).toBe('/pricing');
    notePath('/login');
    expect(previousRoute('/login')).toBe('/pricing');
  });

  it('remembers the page before this one, without customer names', () => {
    notePath('/dashboard/apps/acme-billing/logs');
    notePath('/login');
    expect(previousRoute('/login')).toBe('/dashboard/apps/:id/…');
    notePath('/login');
    expect(previousRoute('/login')).toBe('/dashboard/apps/:id/…');
  });

  it('marks private pages for replay masking', () => {
    notePath('/onboarding');
    expect(document.documentElement.hasAttribute('data-private')).toBe(true);
    notePath('/pricing');
    expect(document.documentElement.hasAttribute('data-private')).toBe(false);
  });

  it('carries the GitHub or Google button across the round trip once', () => {
    rememberOAuth('signup', 'github');
    expect(consumeOAuth()).toEqual({ mode: 'signup', method: 'github' });
    expect(consumeOAuth()).toBeNull();
    sessionStorage.setItem('gregale.telemetry.oauth', 'signin:evil');
    expect(consumeOAuth()).toBeNull();
  });
});

describe('error codes', () => {
  it('keeps stable API codes and never the message', () => {
    expect(errorCode({ code: 'invalid_credentials', message: 'for alice@example.com' })).toBe(
      'invalid_credentials'
    );
    expect(errorCode({ code: 'Not A Code' })).toBe('unknown');
    expect(errorCode(new TypeError('Failed to fetch'))).toBe('network');
    expect(errorCode(new Error('acme-billing exploded'))).toBe('unknown');
    expect(errorCode(undefined)).toBe('unknown');
  });
});

describe('privacy shaping', () => {
  it.each([
    ['/', '/'],
    ['/pricing/', '/pricing'],
    ['/docs/quickstart?x=1', '/docs/quickstart'],
    ['/dashboard', '/dashboard'],
    ['/dashboard/apps', '/dashboard/apps'],
    ['/dashboard/apps/acme', '/dashboard/apps/:id'],
    ['/dashboard/apps/acme/logs', '/dashboard/apps/:id/…'],
    ['/onboarding', '/onboarding'],
  ])('routeShape(%s) = %s', (path, shape) => {
    expect(routeShape(path)).toBe(shape);
  });

  it('keeps an invite token out of the shape', () => {
    expect(routeShape('/invite/abc123')).toBe('/invite/:id');
    expect(routeShape('/invite/abc123/accept')).toBe('/invite/:id/…');
    expect(scrubUrl('https://gregale.dev/invite/abc123?x=1')).toBe(
      'https://gregale.dev/invite/:id'
    );
  });

  it('keeps only campaign parameters on public pages and nothing on private ones', () => {
    expect(scrubUrl('https://gregale.dev/pricing?utm_source=x&email=a%40b.c&ref=hn#plans')).toBe(
      'https://gregale.dev/pricing?utm_source=x&ref=hn'
    );
    expect(scrubUrl('https://gregale.dev/login?next=%2Fdashboard%2Fapps%2Facme')).toBe(
      'https://gregale.dev/login'
    );
    expect(scrubUrl('https://gregale.dev/dashboard/apps/acme?tab=logs')).toBe(
      'https://gregale.dev/dashboard/apps/:id'
    );
  });

  it('removes text and identifying attributes from clicked elements', () => {
    const chain =
      'a.row:text="acme-billing"attr__href="/dashboard/apps/acme-billing"attr__class="row"nth-child="2";div.table:attr__aria-label="Delete acme"';
    expect(scrubElementsChain(chain)).toBe('a.row:attr__class="row"nth-child="2";div.table:');
  });

  it('scrubs every URL PostHog copies, including the person properties', () => {
    const event = scrubProperties({
      $pathname: '/',
      $session_entry_url: 'https://gregale.dev/?utm_source=x&token=abc',
      $session_entry_pathname: '/dashboard/apps/acme',
      $set_once: { $initial_current_url: 'https://gregale.dev/invite/abc123?x=1' },
      $set: { $current_url: 'https://gregale.dev/?email=a%40b.c' },
    });
    expect(event).toEqual({
      $pathname: '/',
      $session_entry_url: 'https://gregale.dev/?utm_source=x',
      $session_entry_pathname: '/dashboard/apps/:id',
      $set_once: { $initial_current_url: 'https://gregale.dev/invite/:id' },
      $set: { $current_url: 'https://gregale.dev/' },
    });
  });

  it('scrubs the person properties PostHog sends beside the event properties', () => {
    const event = scrubEvent({
      event: '$identify',
      properties: { $pathname: '/', $current_url: 'https://gregale.dev/?secret=1' },
      $set: { plan: 'pro' },
      $set_once: {
        $initial_current_url: 'https://gregale.dev/?utm_source=x&secret=1',
        $initial_referrer: '$direct',
      },
    });
    expect(JSON.stringify(event)).not.toContain('secret');
    expect(event.$set_once).toEqual({
      $initial_current_url: 'https://gregale.dev/?utm_source=x',
      $initial_referrer: '$direct',
    });
    expect(event.$set).toEqual({ plan: 'pro' });
  });

  it('scrubs a console autocapture event and leaves a landing one readable', () => {
    const consoleEvent = scrubProperties({
      $pathname: '/dashboard/apps/acme',
      $current_url: 'https://gregale.dev/dashboard/apps/acme?tab=env',
      $el_text: 'DATABASE_URL',
      $elements_chain: 'button:text="Reveal DATABASE_URL"',
      $elements: [{ tag_name: 'button', $el_text: 'Reveal', attr__title: 'DATABASE_URL' }],
    });
    expect(consoleEvent).toEqual({
      $pathname: '/dashboard/apps/:id',
      $current_url: 'https://gregale.dev/dashboard/apps/:id',
      $elements_chain: 'button:',
      $elements: [{ tag_name: 'button' }],
    });

    const landingEvent = scrubProperties({
      $pathname: '/',
      $current_url: 'https://gregale.dev/?utm_source=x',
      $el_text: 'Start free',
      $referrer: 'https://news.ycombinator.com/item?id=1',
    });
    expect(landingEvent).toEqual({
      $pathname: '/',
      $current_url: 'https://gregale.dev/?utm_source=x',
      $el_text: 'Start free',
      $referrer: 'https://news.ycombinator.com/item',
    });
  });
});
