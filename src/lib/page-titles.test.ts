import { describe, expect, it } from 'vitest';
import { ARTICLES } from './articles';
import { comparisonPageTitle, comparisons } from './compare';
import { DOC_SECTIONS } from './docs-manifest';
import { FEATURES } from './features';
import { PAGE_TITLES, pageTitleFor } from './page-titles';
import { PLAN_CATALOG } from './plan-catalog';
import { RESEARCH_PUBLICATIONS } from './research';
import { TITLE_MAX, withSiteName } from './seo';
import { SOLUTIONS } from './solutions';

/** Every public page whose title comes from a hand-written entry. */
const PAGES = new Map<string, string>([
  ...ARTICLES.map((page) => [`/articles/${page.slug}`, page.title] as const),
  ...FEATURES.map((page) => [`/features/${page.slug}`, page.title] as const),
  ...SOLUTIONS.map((page) => [`/solutions/${page.slug}`, page.title] as const),
  ...RESEARCH_PUBLICATIONS.map((page) => [`/research/${page.slug}`, page.title] as const),
  ...comparisons(PLAN_CATALOG).map(
    (page) => [`/vs/${page.slug}`, comparisonPageTitle(page.competitor)] as const
  ),
  ...DOC_SECTIONS.flatMap((section) => section.entries).map(
    (page) => [`/docs/${page.slug}`, page.title] as const
  ),
]);

/** The routes that read `PAGE_TITLES`; docs, features and comparisons do not. */
const ROUTED = /^\/(articles|solutions|research)\//;

describe('public page titles', () => {
  // Bing's Site Scan reports a <title> over 70 characters as "Title too long".
  // A title past the limit on its own needs an entry in PAGE_TITLES.
  it.each([...PAGES])('%s has a title search engines show in full', (path, title) => {
    const shown = withSiteName(ROUTED.test(path) ? pageTitleFor(path, title) : title);
    expect(shown.length).toBeLessThanOrEqual(TITLE_MAX);
  });

  it('has entries only for routed live pages whose own title is too long', () => {
    for (const [path, short] of Object.entries(PAGE_TITLES)) {
      expect(ROUTED.test(path), `${path} is not read by its route`).toBe(true);
      expect(PAGES.has(path), `${path} is not a public page`).toBe(true);
      expect(PAGES.get(path)!.length, `${path} title already fits`).toBeGreaterThan(TITLE_MAX);
      expect(short.length).toBeGreaterThanOrEqual(30);
      expect(short.length).toBeLessThanOrEqual(TITLE_MAX);
    }
  });
});
