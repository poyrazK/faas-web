import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { buildApiReference } from './api-reference/build';
import { DOC_ENTRIES } from './docs-manifest';
import { GUIDE_API_GROUPS, withPlatformLinks } from './docs-related';
import { FEATURES } from './features';
import { SOLUTIONS } from './solutions';

describe('withPlatformLinks', () => {
  it('links a guide to the features, solutions and API groups behind it', () => {
    const out = withPlatformLinks('releases', '# Releases\n\nBody.\n');
    expect(out).toContain('\n\n## Related pages\n\n');
    expect(out).toContain('- API reference: [Deployments API](/docs/api/deployments)');
    for (const feature of FEATURES.filter((f) => f.docSlugs.some((d) => d.slug === 'releases'))) {
      expect(out).toContain(`- Feature: [${feature.title}](/features/${feature.slug})`);
    }
  });

  it('leaves a guide nothing points to unchanged', () => {
    expect(withPlatformLinks('install', 'Body.\n')).toBe('Body.\n');
  });

  it('links every feature and solution from at least one guide', () => {
    const guides = new Set(DOC_ENTRIES.map((entry) => entry.slug));
    for (const page of [...FEATURES, ...SOLUTIONS]) {
      expect(
        page.docSlugs.some((doc) => guides.has(doc.slug)),
        page.slug
      ).toBe(true);
    }
  });

  it('names only real guides and real API reference groups', () => {
    const guides = new Set(DOC_ENTRIES.map((entry) => entry.slug));
    const groups = new Set(
      buildApiReference(load(readFileSync('api/openapi.yaml', 'utf8'))).map((group) => group.id)
    );
    for (const [slug, linked] of Object.entries(GUIDE_API_GROUPS)) {
      expect(guides.has(slug), slug).toBe(true);
      for (const group of linked) expect(groups.has(group.id), `${slug} → ${group.id}`).toBe(true);
    }
  });
});
