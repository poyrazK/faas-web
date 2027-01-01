import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AGENT_CORE_SLUGS,
  COMPARISONS_TITLE,
  FEATURED_ARTICLE_SLUGS,
  TOOLS_TITLE,
  LLMS_INDEX_MAX_BYTES,
  LLMS_SMALL_MAX_BYTES,
  aboutPage,
  absoluteLinks,
  articlesIndexPage,
  comparisonPage,
  comparisonTitle,
  docsIndexPage,
  featuresIndexPage,
  homePage,
  llmsBenchmarks,
  llmsFull,
  llmsIndex,
  llmsSmall,
  markdownPage,
  markdownUrl,
  pricingPage,
  renderIntro,
  researchIndexPage,
  solutionsIndexPage,
  toolsIndexPage,
} from './agent-docs';
import { ARTICLES } from './articles';
import { CRON_PAGES, CRON_TOOL_ROUTE, cronPageRoute } from './cron-pages';
import { WEBHOOK_TESTER_ROUTE } from './webhook-tester';
import { JWT_DECODER_ROUTE } from './jwt-decoder';
import { CURL_CONVERTER_ROUTE, CURL_LANGUAGE_PAGES, curlLanguageRoute } from './curl-converter';
import { FEATURES } from './features';
import { MORE_PRODUCTS, moreProductHref } from './more-products';
import { SOLUTIONS } from './solutions';
import { LANDING_FAQ, pricingDescription, pricingFaq } from './faq';
import { formatCatalogPrice } from './plan-catalog-parser';
import { RESEARCH_PUBLICATIONS } from './research';
import { COMPARISONS_CHECKED, comparisons } from './compare';
import { DOC_ENTRIES, DOC_SECTIONS, findDoc } from './docs-manifest';
import { parsePlanCatalog } from './plan-catalog-parser';
import {
  PLATFORM_AVAILABILITY,
  INSTALL_COMMAND,
  RESTORE_CONTEXT,
  RESTORE_TARGET,
} from './platform-claims';

const SITE = 'https://gregale.dev';

describe('absoluteLinks', () => {
  const rewrite = (markdown: string) => absoluteLinks(markdown, 'docs/agents.md', SITE);

  it('points a published page at its Markdown copy', () => {
    expect(rewrite('See [domains](domains.md#verify).')).toBe(
      'See [domains](https://gregale.dev/docs/custom-domains.md#verify).'
    );
  });

  it('sends an unpublished page to GitHub', () => {
    expect(rewrite('See [config](cli-config.md).')).toBe(
      'See [config](https://github.com/poyrazK/faas/blob/main/docs/cli-config.md).'
    );
  });

  it('makes site paths absolute, using the Markdown copy for a published page', () => {
    expect(rewrite('[plans](/docs/plans) and [status](/status)')).toBe(
      '[plans](https://gregale.dev/docs/plans.md) and [status](https://gregale.dev/status)'
    );
  });

  it('rewrites reference definitions and keeps link titles', () => {
    expect(rewrite('[d]: domains.md\n[x](domains.md "Domains")')).toBe(
      '[d]: https://gregale.dev/docs/custom-domains.md\n' +
        '[x](https://gregale.dev/docs/custom-domains.md "Domains")'
    );
  });

  it('leaves external links, anchors, and code exactly as written', () => {
    const untouched = [
      '[site](https://example.com/a.md) [top](#install)',
      '`[not](a-link.md)`',
      '```md\n[inside](domains.md)\n```',
      '````\n```\n[still inside](domains.md)\n```\n````',
    ].join('\n');
    expect(rewrite(untouched)).toBe(untouched);
  });
});

describe('markdownPage', () => {
  it('replaces the source title with the manifest title and summary', () => {
    const entry = findDoc('custom-domains')!;
    const page = markdownPage(entry, '# Domains\r\n\r\nAttach [a domain](deploys.md).\r\n', SITE);
    expect(page).toBe(
      [
        `# ${entry.title}`,
        `> ${entry.summary}`,
        'Attach [a domain](https://gregale.dev/docs/deploy-from-github.md).',
        '## Related articles',
        '[Custom domains for SaaS customers](https://gregale.dev/articles/custom-domains-for-saas-customers) gives each customer a wildcard subdomain or their own domain on one app, with per-hostname HTTPS and no per-domain fee. [Multi-tenant SaaS customer lifecycle](https://gregale.dev/articles/multi-tenant-saas-customer-onboarding-and-offboarding) covers atomic onboarding apply, reconciliation previews, and hash-verified single-transaction offboarding. [Custom domain stuck on pending DNS or SSL](https://gregale.dev/articles/custom-domain-stuck-pending-dns-ssl) maps each domain doctor check to the record to fix and compares other platforms.',
        '## Related pages',
        '- Feature: [Custom domains](https://gregale.dev/features/custom-domains)\n- Feature: [Internal tools](https://gregale.dev/features/internal-tools)\n- Solution: [Run production APIs, Postgres, workers and storage without Kubernetes or a DevOps team](https://gregale.dev/solutions/backend-without-devops)\n- Solution: [Host a B2B SaaS where one busy customer does not slow down the rest](https://gregale.dev/solutions/b2b-saas)\n- Solution: [Host the backends of all your clients without a server for each one](https://gregale.dev/solutions/agencies)\n- Solution: [Launch day: stay online when the whole audience arrives in ten minutes](https://gregale.dev/solutions/launch-day)\n- Solution: [Show your Streamlit dashboard to the team, and only to the team](https://gregale.dev/solutions/data-dashboards)\n- API reference: [Domains API](https://gregale.dev/docs/api/domains)\n- API reference: [Tenant surfaces API](https://gregale.dev/docs/api/tenant-surfaces)',
        'Source: https://gregale.dev/docs/custom-domains',
      ].join('\n\n') + '\n'
    );
  });
});

describe('llmsIndex', () => {
  const index = llmsIndex('# Gregale\n\n> Summary.\n', SITE);

  it('starts with the intro and points agents at their guide', () => {
    expect(index.startsWith('# Gregale\n\n> Summary.\n\nCoding agents: start with')).toBe(true);
    expect(index).toContain(`(${markdownUrl(SITE, 'agents')})`);
  });

  it('names the small and full bundles', () => {
    expect(index).toContain(`[llms-small.txt](${SITE}/llms-small.txt)`);
    expect(index).toContain(`[llms-benchmarks.txt](${SITE}/llms-benchmarks.txt)`);
    expect(index).toContain(`[llms-full.txt](${SITE}/llms-full.txt)`);
  });

  it('leaves task guides to their overview page', () => {
    const guides = DOC_ENTRIES.filter((entry) => entry.guideOf);
    expect(guides.length).toBeGreaterThan(0);
    for (const guide of guides) {
      expect(index, guide.slug).not.toContain(`](${markdownUrl(SITE, guide.slug)})`);
      expect(findDoc(guide.guideOf!), guide.slug).toBeDefined();
      expect(index, guide.slug).toContain(`](${markdownUrl(SITE, guide.guideOf!)})`);
    }
  });

  it('keeps each study discoverable with full summaries in the research index', () => {
    expect(index).toContain(`(${SITE}/research.md)`);
    const research = researchIndexPage(SITE);
    for (const entry of RESEARCH_PUBLICATIONS) {
      expect(index).toContain(`[${entry.title}](${SITE}/research/${entry.slug}.md)`);
      expect(research).toContain(entry.summary);
    }
  });

  it('keeps llms.txt compact, highlights featured articles and links /articles.md and /tools.md', () => {
    expect(index).toContain(`(${SITE}/articles.md)`);
    expect(index).toContain(`(${SITE}/tools.md)`);
    for (const slug of FEATURED_ARTICLE_SLUGS) {
      expect(index, slug).toContain(`(${SITE}/articles/${slug}.md)`);
    }
    const all = comparisons(CATALOG);
    const fullIndex = llmsIndex('# Gregale\n\n> Summary.\n', SITE, all);
    expect(Buffer.byteLength(fullIndex, 'utf8')).toBeLessThanOrEqual(LLMS_INDEX_MAX_BYTES);
  });

  it('links every published page except task guides exactly once, as Markdown', () => {
    for (const entry of DOC_ENTRIES.filter((doc) => !doc.guideOf)) {
      const link = `](${markdownUrl(SITE, entry.slug)}): `;
      expect(index.split(link).length - 1, entry.slug).toBe(1);
    }
  });

  it('ends with the trust pages under Optional', () => {
    const optional = index.slice(index.indexOf('\n## Optional\n'));
    expect(index.lastIndexOf('\n## ')).toBe(index.indexOf('\n## Optional\n'));
    expect(optional).toContain(markdownUrl(SITE, 'dpa'));
    expect(index).not.toContain('## Trust');
  });

  it('lists the free tools once, before the docs, and leaves the pages under one tool to /tools.md', () => {
    const section = index.indexOf(`\n## ${TOOLS_TITLE}\n`);
    expect(section).toBeGreaterThan(-1);
    expect(section).toBeLessThan(index.indexOf('\n## Optional\n'));
    for (const route of [
      CRON_TOOL_ROUTE,
      WEBHOOK_TESTER_ROUTE,
      JWT_DECODER_ROUTE,
      CURL_CONVERTER_ROUTE,
    ]) {
      expect(index.split(`](${SITE}${route}): `).length - 1, route).toBe(1);
    }
    expect(index).toContain(`](${SITE}/tools.md): `);
    const tools = toolsIndexPage(SITE);
    for (const route of [
      ...CURL_LANGUAGE_PAGES.map((page) => curlLanguageRoute(page)),
      ...CRON_PAGES.map((page) => cronPageRoute(page)),
    ]) {
      expect(index, route).not.toContain(route);
      expect(tools.split(`](${SITE}${route}): `).length - 1, route).toBe(1);
    }
  });

  it('lists each comparison page once, as Markdown, before the docs', () => {
    const all = comparisons(CATALOG);
    const withComparisons = llmsIndex('# Gregale\n\n> Summary.\n', SITE, all);
    const section = withComparisons.indexOf(`\n## ${COMPARISONS_TITLE}\n`);
    expect(section).toBeGreaterThan(withComparisons.indexOf('\n## Articles\n'));
    expect(section).toBeLessThan(withComparisons.indexOf('\n## Optional\n'));
    for (const comparison of all) {
      const link = `[${comparisonTitle(comparison)}](${SITE}/vs/${comparison.slug}.md): `;
      expect(withComparisons.split(link).length - 1, comparison.slug).toBe(1);
    }
    expect(index).not.toContain(`## ${COMPARISONS_TITLE}`);
  });
});

const CATALOG = parsePlanCatalog(readFileSync(resolve('content/docs/plans.md'), 'utf8'));

describe('comparisonPage', () => {
  for (const comparison of comparisons(CATALOG)) {
    it(`carries every fact on /vs/${comparison.slug}`, () => {
      const page = comparisonPage(comparison, COMPARISONS_CHECKED, SITE);
      expect(page.startsWith(`# Gregale vs ${comparison.competitor}\n`)).toBe(true);
      expect(page).toContain(`Checked ${COMPARISONS_CHECKED}`);
      expect(page).toContain(comparison.summary);
      // One table row per topic, each on one line with its pipes escaped.
      const rows = page.split('\n').filter((line) => line.startsWith('| '));
      expect(rows.length).toBe(comparison.rows.length + 1);
      for (const row of rows) expect(row.split(/(?<!\\)\|/).length).toBe(5);
      for (const item of [...comparison.theyFit, ...comparison.gregaleFits])
        expect(page).toContain(`- ${item}`);
      for (const { question, answer } of comparison.faq) {
        expect(page).toContain(`### ${question}\n\n${answer}`);
      }
      for (const source of comparison.sources) expect(page).toContain(`](${source.url})`);
      expect(findDoc(comparison.migrateDoc), comparison.migrateDoc).toBeDefined();
      expect(page).toContain(`](${markdownUrl(SITE, comparison.migrateDoc)})`);
      expect(page.trimEnd().endsWith(`Canonical URL: ${SITE}/vs/${comparison.slug}`)).toBe(true);
    });
  }
});

describe('site pages as Markdown', () => {
  const intro = readFileSync(resolve('content/llms-intro.md'), 'utf8');
  const endsWithCanonical = (page: string, route: string) =>
    page.trimEnd().endsWith(`Canonical URL: ${SITE}${route}`);

  it('gives the home page the agent intro, where to read next and its questions', () => {
    const page = homePage(intro, LANDING_FAQ, SITE);
    expect(page.startsWith(renderIntro(intro))).toBe(true);
    for (const path of [
      '/features.md',
      '/pricing.md',
      '/docs.md',
      '/solutions.md',
      '/articles.md',
      '/research.md',
      '/tools.md',
      '/about.md',
      '/llms.txt',
    ]) {
      expect(page).toContain(`](${SITE}${path})`);
    }
    for (const { question, answer } of LANDING_FAQ) {
      expect(page).toContain(`### ${question}\n\n${answer}`);
    }
    expect(endsWithCanonical(page, '/')).toBe(true);
  });

  it('quotes every plan price and the pricing questions from the catalog', () => {
    const page = pricingPage(CATALOG, pricingDescription(CATALOG), pricingFaq(CATALOG), SITE);
    expect(page).toContain(`> ${pricingDescription(CATALOG)}`);
    const [plans, fit] = page.split('## Which plan fits your team?');
    const rows = plans.split('\n').filter((line) => line.startsWith('| '));
    expect(rows.length).toBe(CATALOG.plans.length + 1);
    for (const row of rows) expect(row.split('|').length).toBe(18);
    expect(fit).toContain('| An API and a worker, 512 MB each | $36.56* | $30 | $99 |');
    expect(fit).toContain('| A busy database, awake all day | too small | too small | $99 |');
    for (const plan of CATALOG.plans) {
      expect(page).toContain(
        `| ${plan.name} | ${formatCatalogPrice(plan.monthly, CATALOG.currency)} |`
      );
    }
    for (const { question, answer } of pricingFaq(CATALOG)) {
      expect(page).toContain(`### ${question}\n\n${answer}`);
    }
    expect(page).toContain(`](${markdownUrl(SITE, 'plans')})`);
    expect(findDoc('plans')).toBeDefined();
    expect(endsWithCanonical(page, '/pricing')).toBe(true);
  });

  it('lists every docs page once, under its section', () => {
    const page = docsIndexPage(SITE);
    for (const section of DOC_SECTIONS)
      expect(page).toContain(`## ${section.title}\n\n${section.blurb}`);
    for (const entry of DOC_ENTRIES) {
      expect(page.split(`](${markdownUrl(SITE, entry.slug)})`).length - 1, entry.slug).toBe(1);
    }
    expect(endsWithCanonical(page, '/docs')).toBe(true);
  });

  it('lists every feature, solution, article and research publication as Markdown', () => {
    const features = featuresIndexPage(SITE);
    for (const entry of FEATURES)
      expect(features).toContain(`](${SITE}/features/${entry.slug}.md)`);
    for (const entry of MORE_PRODUCTS)
      expect(features).toContain(`- [${entry.title}](${SITE}${moreProductHref(entry)}.md)`);
    expect(features).not.toMatch(/ · (GA|Beta|Preview)/);
    expect(endsWithCanonical(features, '/features')).toBe(true);
    const solutions = solutionsIndexPage(SITE);
    for (const entry of SOLUTIONS)
      expect(solutions).toContain(`](${SITE}/solutions/${entry.slug}.md)`);
    expect(endsWithCanonical(solutions, '/solutions')).toBe(true);
    const articles = articlesIndexPage(SITE);
    for (const entry of ARTICLES)
      expect(articles).toContain(`](${SITE}/articles/${entry.slug}.md)`);
    expect(endsWithCanonical(articles, '/articles')).toBe(true);
    const research = researchIndexPage(SITE);
    for (const entry of RESEARCH_PUBLICATIONS) {
      expect(research).toContain(`](${SITE}/research/${entry.slug}.md)`);
    }
    expect(endsWithCanonical(research, '/research')).toBe(true);
    const tools = toolsIndexPage(SITE);
    expect(tools).toContain(`](${SITE}${CRON_TOOL_ROUTE})`);
    expect(endsWithCanonical(tools, '/tools')).toBe(true);
    const about = aboutPage(SITE);
    expect(about).toContain('Poyraz Küçükarslan');
    expect(about).toContain('https://github.com/poyrazK');
    expect(endsWithCanonical(about, '/about')).toBe(true);
    const benchmarks = llmsBenchmarks('# Gregale\n', '# Pricing\n', ['# Study\n'], ['# Vs\n']);
    expect(benchmarks).toBe('# Gregale\n\n# Pricing\n\n# Study\n\n# Vs\n');
  });
});

describe('llmsFull', () => {
  it('joins the intro and pages with blank lines', () => {
    expect(llmsFull('# Gregale\n', ['# A\n\nbody\n', '# B\n'])).toBe(
      '# Gregale\n\n# A\n\nbody\n\n# B\n'
    );
  });
});

describe('llmsSmall', () => {
  const pages = new Map(AGENT_CORE_SLUGS.map((slug) => [slug as string, `# ${slug}\n`]));

  it('is the intro and the core pages in reading order', () => {
    expect(llmsSmall('# Gregale\n', pages)).toBe(
      ['# Gregale', ...AGENT_CORE_SLUGS.map((slug) => `# ${slug}`)].join('\n\n') + '\n'
    );
  });

  it('fails the build when a core page is not published', () => {
    const missing = new Map(pages);
    missing.delete('errors');
    expect(() => llmsSmall('# Gregale\n', missing)).toThrow(/core page errors/);
  });

  it('names only published pages and stays small enough to read at once', () => {
    const real = new Map<string, string>();
    for (const slug of AGENT_CORE_SLUGS) {
      const entry = findDoc(slug);
      expect(entry, slug).toBeDefined();
      real.set(
        slug,
        markdownPage(entry!, readFileSync(resolve('content/docs', `${slug}.md`), 'utf8'), SITE)
      );
    }
    const intro = readFileSync(resolve('content/llms-intro.md'), 'utf8');
    const bytes = Buffer.byteLength(llmsSmall(intro, real));
    expect(bytes).toBeLessThanOrEqual(LLMS_SMALL_MAX_BYTES);
  });
});

describe('renderIntro', () => {
  it('fills each claim from its one home', () => {
    expect(
      renderIntro('A ({{RESTORE_TARGET}}). {{RESTORE_CONTEXT}} {{PLATFORM_AVAILABILITY}}\n')
    ).toBe(`A (${RESTORE_TARGET}). ${RESTORE_CONTEXT} ${PLATFORM_AVAILABILITY}`);
  });

  it('refuses a placeholder it does not know rather than shipping braces', () => {
    expect(() => renderIntro('{{FASTEST_COLD_START}}')).toThrow(/unknown placeholder/);
  });

  it('renders the real intro with every claim filled', () => {
    const intro = renderIntro(readFileSync(resolve('content/llms-intro.md'), 'utf8'));
    expect(intro).not.toContain('{{');
    expect(intro).toContain(RESTORE_TARGET);
    expect(intro).toContain(INSTALL_COMMAND);
    expect(llmsIndex(readFileSync(resolve('content/llms-intro.md'), 'utf8'), SITE)).toContain(
      RESTORE_TARGET
    );
  });
});
