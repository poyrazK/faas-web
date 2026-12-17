import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOC_ENTRIES } from './docs-manifest.ts';
import { resolveDocHref, siteRelativeHref } from './docs-links.ts';

describe('resolveDocHref', () => {
  it('links a vendored page to a local sibling page on the site', () => {
    expect(resolveDocHref('postgres-branch-per-pr.md', 'docs/postgres.md')).toBe(
      '/docs/postgres-branch-per-pr'
    );
    expect(resolveDocHref('deploy-aspnet-core-postgres.md', 'docs/frameworks.md')).toBe(
      '/docs/deploy-aspnet-core-postgres'
    );
  });

  it('links a local page to a vendored sibling by its published file name', () => {
    const local = 'content/docs/migrate-cloudflare-workers-static-site.md';
    expect(resolveDocHref('postgres.md#branches', local)).toBe('/docs/postgres#branches');
    // Published from docs/domains.md and docs/cli-setup.md upstream.
    expect(resolveDocHref('custom-domains.md', local)).toBe('/docs/custom-domains');
    expect(resolveDocHref('cli.md', local)).toBe('/docs/cli');
  });

  it('links a local page that names a vendored page by its upstream file', () => {
    expect(resolveDocHref('domains.md', 'content/docs/migrate-from-coolify.md')).toBe(
      '/docs/custom-domains'
    );
  });

  it('still sends an unpublished page to its upstream file', () => {
    expect(resolveDocHref('capabilities.md', 'docs/plans.md')).toBe(
      'https://github.com/poyrazK/faas/blob/main/docs/capabilities.md'
    );
  });

  it('publishes every page from content/docs/<slug>.md, as the resolver assumes', () => {
    for (const entry of DOC_ENTRIES) {
      expect(existsSync(`content/docs/${entry.slug}.md`), entry.slug).toBe(true);
      if (entry.local) expect(entry.source).toBe(`content/docs/${entry.slug}.md`);
    }
  });
});

describe('siteRelativeHref', () => {
  it('turns an absolute link to this site into a root-relative path', () => {
    expect(siteRelativeHref('https://gregale.dev/tools/cron')).toBe('/tools/cron');
    expect(siteRelativeHref('https://gregale.dev/docs/redis#create-a-cache')).toBe(
      '/docs/redis#create-a-cache'
    );
  });

  it('leaves other hosts, subdomains and relative links alone', () => {
    expect(siteRelativeHref('https://github.com/gregale-dev/go-postgres')).toBe(
      'https://github.com/gregale-dev/go-postgres'
    );
    expect(siteRelativeHref('https://api.gregale.dev/v1/hooks')).toBe(
      'https://api.gregale.dev/v1/hooks'
    );
    expect(siteRelativeHref('/docs/postgres')).toBe('/docs/postgres');
  });
});
