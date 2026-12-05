import { describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import {
  checkWebsiteHomepage,
  launchDomains,
  websiteDomainChecks,
} from './website-launch-checklist';

type Domain = components['schemas']['CustomDomainResponse'];
function domain(overrides: Partial<Domain> = {}): Domain {
  return {
    app_id: 'app-1',
    domain: 'example.com',
    verified: true,
    cert_status: 'issued',
    ...overrides,
  };
}

describe('website launch evidence', () => {
  it('includes only exact production hostnames for the current app, with its default first', () => {
    expect(
      launchDomains(
        [
          domain({ domain: 'a.example.com' }),
          domain({ default: true }),
          domain({ domain: 'staging.example.com', environment: 'staging' }),
          domain({ domain: '*.example.com' }),
          domain({ app_id: 'app-2', domain: 'other.example.com' }),
        ],
        'app-1'
      ).map((entry) => entry.domain)
    ).toEqual(['example.com', 'a.example.com']);
  });

  it('does not equate an issued certificate or ownership with routing', () => {
    const checks = websiteDomainChecks(domain());
    expect(checks.ownership.word).toBe('Verified');
    expect(checks.tls.word).toBe('Issued');
    expect(checks.routing.word).toBe('Not confirmed');
  });

  it('separates expired ownership and failed routing or certificate evidence', () => {
    const checks = websiteDomainChecks(
      domain({
        readiness: { status: 'expired', ownership: 'expired', routing: 'fail', tls: 'failed' },
      })
    );
    expect(checks.ownership.word).toBe('Expired');
    expect(checks.routing.tone).toBe('critical');
    expect(checks.tls.word).toBe('Failed');
  });

  const signal = new AbortController().signal;
  function response(data: Partial<Response> = {}): Response {
    return {
      url: 'https://example.com/',
      status: 200,
      ok: true,
      type: 'cors',
      ...data,
    } as Response;
  }

  it('only confirms a readable exact anonymous homepage response', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response());
    expect(await checkWebsiteHomepage('example.com', signal, request)).toMatchObject({
      state: 'verified',
      detail: expect.stringContaining('Rendering was not checked'),
    });
    expect(request).toHaveBeenCalledWith(
      'https://example.com/',
      expect.objectContaining({
        signal,
        redirect: 'manual',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
    );
  });

  it('does not mark a redirect, CORS failure, or wrong URL as live', async () => {
    for (const value of [
      response({ type: 'opaqueredirect', status: 0 }),
      response({ status: 301, ok: false }),
      response({ url: 'https://www.example.com/' }),
    ]) {
      await expect(
        checkWebsiteHomepage('example.com', signal, vi.fn<typeof fetch>().mockResolvedValue(value))
      ).resolves.toMatchObject({ state: 'unknown' });
    }
    await expect(
      checkWebsiteHomepage(
        'example.com',
        signal,
        vi.fn<typeof fetch>().mockRejectedValue(new TypeError())
      )
    ).resolves.toMatchObject({ state: 'unknown' });
  });

  it('flags a readable failure and never requests a wildcard, IP or malformed host', async () => {
    const fake = vi.fn<typeof fetch>().mockResolvedValue(response({ status: 503, ok: false }));
    await expect(checkWebsiteHomepage('example.com', signal, fake)).resolves.toMatchObject({
      state: 'attention',
    });
    fake.mockClear();
    for (const invalid of ['*.example.com', '127.0.0.1', 'example.com/path', 'example.com:8080']) {
      await expect(checkWebsiteHomepage(invalid, signal, fake)).resolves.toMatchObject({
        state: 'unknown',
      });
    }
    expect(fake).not.toHaveBeenCalled();
  });
});
