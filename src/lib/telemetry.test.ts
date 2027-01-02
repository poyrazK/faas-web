import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ flags: { productAnalytics: true } }));
vi.mock('./feature-flags', () => ({ featureFlags: mocks.flags }));

import {
  attachTransport,
  authEntry,
  hidesContent,
  noteLeaving,
  replayAllowed,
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
  watchEngagement,
  type TelemetryTransport,
} from './telemetry';

function fakeTransport() {
  return {
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    replay: vi.fn(),
  } satisfies TelemetryTransport;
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
    expect(transport.capture).toHaveBeenCalledWith(
      'auth_viewed',
      { mode: 'signin', entry: 'site', from: '/pricing' },
      expect.any(Number)
    );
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
      replay: () => {
        throw new Error('blocked');
      },
    });
    expect(() => track('auth_switched', { from: 'signin' })).not.toThrow();
    expect(() => notePath('/pricing')).not.toThrow();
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

describe('leaving the page before PostHog loads', () => {
  it('sends the waiting events from the next page, with the time they happened', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    track('auth_submitted', { mode: 'signin', method: 'github' });
    vi.restoreAllMocks();
    // The browser goes to GitHub and comes back: a new page, the same tab.
    resetTelemetryForTests();
    track('auth_succeeded', { mode: 'signin', method: 'github' });
    const transport = fakeTransport();
    attachTransport(transport);
    expect(transport.capture.mock.calls.map(([name]) => name)).toEqual([
      'auth_submitted',
      'auth_succeeded',
    ]);
    expect(transport.capture.mock.calls[0][2]).toBe(1_700_000_000_000);
    // Sent once: a third page finds nothing waiting.
    resetTelemetryForTests();
    const later = fakeTransport();
    attachTransport(later);
    expect(later.capture).not.toHaveBeenCalled();
  });

  it('ignores stored data that is not a list of its own events', () => {
    sessionStorage.setItem('gregale.telemetry.queue', '[{"kind":"identify"},7,null,"x"]');
    const transport = fakeTransport();
    attachTransport(transport);
    expect(transport.capture).not.toHaveBeenCalled();
    expect(transport.identify).not.toHaveBeenCalled();
  });
});

describe('identity', () => {
  it('resets only someone who was identified, and only once', () => {
    const transport = fakeTransport();
    attachTransport(transport);
    resetIdentity();
    expect(transport.reset).not.toHaveBeenCalled();
    identify('acct-1');
    resetIdentity();
    resetIdentity();
    expect(transport.reset).toHaveBeenCalledOnce();
  });
});

describe('a browser that asks not to be tracked', () => {
  it('keeps and sends nothing', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    try {
      track('password_reset_opened', {});
      rememberOAuth('signin', 'github');
      notePath('/onboarding');
      const transport = fakeTransport();
      attachTransport(transport);
      expect(transport.capture).not.toHaveBeenCalled();
      expect(sessionStorage.length).toBe(0);
      expect(document.documentElement.hasAttribute('data-private')).toBe(false);
    } finally {
      delete (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;
    }
  });
});

describe('session replay', () => {
  it('records public pages only, and never a URL that carries a query', () => {
    expect(replayAllowed('/')).toBe(true);
    expect(replayAllowed('/pricing', '?utm_source=hn&ref=x')).toBe(true);
    expect(replayAllowed('/login')).toBe(true);
    expect(replayAllowed('/login', '?next=%2Fdashboard%2Fapps%2Facme')).toBe(false);
    expect(replayAllowed('/deploy', '?repo=acme/billing')).toBe(false);
    expect(replayAllowed('/dashboard/apps/acme')).toBe(false);
    expect(replayAllowed('/onboarding')).toBe(false);
    expect(replayAllowed('/invite/abc123')).toBe(false);
    expect(replayAllowed('/tools/jwt-decoder')).toBe(false);
    expect(replayAllowed('/tools/cron')).toBe(true);
    expect(hidesContent('/tools/jwt-decoder')).toBe(true);
  });

  it('stops before a private page renders and starts once a public one has', () => {
    const transport = fakeTransport();
    notePath('/');
    attachTransport(transport);
    expect(transport.replay).toHaveBeenLastCalledWith(true);
    noteLeaving('/dashboard/apps/acme');
    expect(transport.replay).toHaveBeenLastCalledWith(false);
    notePath('/dashboard/apps/acme');
    expect(transport.replay).toHaveBeenLastCalledWith(false);
    // Heading to a public page does not start it early: the console is still on screen.
    noteLeaving('/pricing');
    expect(transport.replay).toHaveBeenLastCalledWith(false);
    notePath('/pricing');
    expect(transport.replay).toHaveBeenLastCalledWith(true);
    // The same page gaining a query stops it too.
    notePath('/pricing', '?email=a%40b.c');
    expect(transport.replay).toHaveBeenLastCalledWith(false);
  });

  it('stays off when the first page is private', () => {
    const transport = fakeTransport();
    notePath('/invite/abc123');
    attachTransport(transport);
    expect(transport.replay).toHaveBeenLastCalledWith(false);
    expect(transport.replay).not.toHaveBeenCalledWith(true);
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
    ['/dashboard/apps/new?source=git', '/dashboard/apps/new'],
    ['/dashboard/apps/newsletter', '/dashboard/apps/:id'],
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

  it('drops the tab title, which names the app on console pages', () => {
    const event = scrubProperties({ $pathname: '/pricing', title: 'acme-billing · Gregale' });
    expect(event).toEqual({ $pathname: '/pricing' });
  });

  it('shapes the URLs that heatmap points are grouped under', () => {
    const event = scrubProperties({
      $pathname: '/dashboard/apps/acme',
      $heatmap_data: {
        'https://gregale.dev/dashboard/apps/acme?tab=env': [{ x: 1 }],
        'https://gregale.dev/dashboard/apps/other': [{ x: 2 }],
        'https://gregale.dev/pricing?email=a%40b.c': [{ x: 3 }],
      },
    });
    expect(event.$heatmap_data).toEqual({
      'https://gregale.dev/dashboard/apps/:id': [{ x: 1 }, { x: 2 }],
      'https://gregale.dev/pricing': [{ x: 3 }],
    });
  });

  it('shapes the page addresses inside a recording', () => {
    const event = scrubProperties({
      $snapshot_data: [
        { type: 4, data: { href: 'https://gregale.dev/invite/abc123', width: 1 } },
        {
          type: 5,
          data: { tag: '$url_changed', payload: { href: 'https://gregale.dev/login?next=%2Fx' } },
        },
        { type: 3, data: { source: 1 } },
        { type: 2, data: 'compressed' },
      ],
    });
    expect(event.$snapshot_data).toEqual([
      { type: 4, data: { href: 'https://gregale.dev/invite/:id', width: 1 } },
      { type: 5, data: { tag: '$url_changed', payload: { href: 'https://gregale.dev/login' } } },
      { type: 3, data: { source: 1 } },
      { type: 2, data: 'compressed' },
    ]);
  });

  it('drops clicked text on the JWT decoder, whose page shows the pasted token', () => {
    const event = scrubProperties({
      $pathname: '/tools/jwt-decoder',
      $el_text: 'sub: 1234',
      $elements_chain: 'pre:text="{sub: 1234}"',
    });
    expect(event).toEqual({ $pathname: '/tools/jwt-decoder', $elements_chain: 'pre:' });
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

describe('visitor_engaged', () => {
  // A real input's `isTrusted` cannot be set from a script, so the test calls
  // the listener itself.
  function watch() {
    const listeners = new Map<string, (event: Event) => void>();
    const add = vi
      .spyOn(window, 'addEventListener')
      .mockImplementation((name, listener) => void listeners.set(name, listener as never));
    const remove = vi
      .spyOn(window, 'removeEventListener')
      .mockImplementation((name) => void listeners.delete(name));
    watchEngagement();
    add.mockRestore();
    return {
      listeners,
      input: (type: string, isTrusted = true) =>
        listeners.get(type)?.({ type, isTrusted } as unknown as Event),
      done: () => remove.mockRestore(),
    };
  }

  it('is sent once per tab, on the first input a person makes', () => {
    const transport = fakeTransport();
    attachTransport(transport);
    const page = watch();
    page.input('pointerdown', false);
    expect(transport.capture).not.toHaveBeenCalled();
    page.input('wheel');
    page.input('keydown');
    expect(transport.capture).toHaveBeenCalledExactlyOnceWith(
      'visitor_engaged',
      { input: 'wheel' },
      expect.any(Number)
    );
    page.done();
    expect(page.listeners.size).toBe(0);
    const next = watch();
    expect(next.listeners.size).toBe(0);
    next.done();
  });
});
