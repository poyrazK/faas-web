import { freeApiExamples } from './compute-estimates.ts';
import {
  DOC_SECTIONS,
  DOCS_DESCRIPTION,
  findDoc,
  type DocEntry,
  type DocSection,
} from './docs-manifest.ts';
import { resolveDocHref } from './docs-links.ts';
import { withPlatformLinks } from './docs-related.ts';
import { ARTICLES, ARTICLES_DESCRIPTION, ARTICLES_TITLE, withRelatedArticles } from './articles.ts';
import {
  FASTAPI_COST_SLUG,
  RESEARCH_DESCRIPTION,
  RESEARCH_PUBLICATIONS,
  RESEARCH_TITLE,
  withRelatedResearch,
} from './research.ts';
import {
  CRON_PAGES,
  CRON_TOOL_DESCRIPTION,
  CRON_TOOL_NAME,
  CRON_TOOL_ROUTE,
  cronPageDescription,
  cronPageRoute,
  cronPageTitle,
} from './cron-pages.ts';
import { FEATURES, FEATURES_DESCRIPTION, FEATURES_TITLE } from './features.ts';
import { AGENT_PRODUCTS, EXTRA_PRODUCTS, moreProductHref } from './more-products.ts';
import {
  ACCESS_GUIDE,
  DEMO_NOTICE,
  INTEGRATIONS,
  MCP_ENDPOINT,
  type Integration,
} from './integrations.ts';
import { INTEGRATIONS_TITLE, INTEGRATIONS_DESCRIPTION } from './collection-meta.ts';
import { SOLUTIONS, SOLUTIONS_DESCRIPTION, SOLUTIONS_TITLE } from './solutions.ts';
import {
  WEBHOOK_TESTER_DESCRIPTION,
  WEBHOOK_TESTER_NAME,
  WEBHOOK_TESTER_ROUTE,
} from './webhook-tester.ts';
import { JWT_DECODER_DESCRIPTION, JWT_DECODER_NAME, JWT_DECODER_ROUTE } from './jwt-decoder.ts';
import {
  CURL_CONVERTER_DESCRIPTION,
  CURL_CONVERTER_NAME,
  CURL_CONVERTER_ROUTE,
  CURL_LANGUAGE_PAGES,
  curlLanguageRoute,
} from './curl-converter.ts';
import {
  PUBLIC_TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATES_DESCRIPTION,
  TEMPLATES_TITLE,
} from './public-templates.ts';
import type { Comparison } from './compare.ts';
import type { FaqEntry } from './faq.ts';
import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';
import { PLAN_MEMBERS, databaseHoursPerDay, teamCostExamples } from './plan-fit.ts';
import { ABOUT_DESCRIPTION, ABOUT_TITLE, FOUNDERS, founderPath } from './founders.ts';
import {
  PLATFORM_AVAILABILITY,
  INSTALL_COMMAND,
  IDLE_BILLING_CLAIM,
  RESTORE_CONTEXT,
  RESTORE_TARGET,
} from './platform-claims.ts';

/**
 * Documentation for coding agents, written by `scripts/prerender.mjs`:
 *
 * - `/llms.txt` — the llmstxt.org index: the hand-written intro in
 *   `content/llms-intro.md`, then every page in manifest order.
 * - `/llms-full.txt` — the intro and every page in one file.
 * - `/llms-small.txt` — the intro and the pages an agent needs to deploy and
 *   debug an app (`AGENT_CORE_SLUGS`), small enough for one context window.
 * - `/docs/<slug>.md` — each page as Markdown.
 * - `/vs/<slug>.md` — each comparison page as Markdown, from the same
 *   module the page renders (`comparisonPage`).
 * - `/index.md`, `/pricing.md`, `/docs.md`, `/articles.md`, `/research.md` —
 *   the home, pricing and index pages, served to a request for `/`, `/pricing`
 *   and so on that asks for `Accept: text/markdown` (see `vercel.json`).
 *
 * Generated from the manifest for the same reason as the sitemap: adding a
 * page to the table of contents cannot leave it out of what agents read. The
 * curation is the manifest's too — nothing unpublished reaches these files.
 *
 * Imported by plain Node at build time, so imports use explicit `.ts`
 * extensions and nothing here touches `import.meta.glob`.
 */

/** Background reading. llms.txt calls this section "Optional": agents may skip it. */
const OPTIONAL_SECTION = 'Trust';

const AGENTS_SLUG = 'agents';

/**
 * The pages in `/llms-small.txt`, in reading order: install, deploy, configure,
 * debug, limits. llms-full.txt is over 1 MB, more than most agents can read
 * at once; this subset stays under `LLMS_SMALL_MAX_BYTES` (a test holds it
 * there), so an agent that reads one file still gets the deploy path.
 */
export const AGENT_CORE_SLUGS = [
  'agents',
  'install',
  'getting-started',
  'quickstart',
  'deploy-overrides',
  'build',
  'env',
  'logs',
  'errors',
  'plans',
] as const;

/** About 35k tokens at four bytes a token. */
export const LLMS_SMALL_MAX_BYTES = 140_000;

/** Curated index target so agents can scan `/llms.txt` in a single fetch. */
export const LLMS_INDEX_MAX_BYTES = 60_000;

/**
 * Core wedge and high-intent engineering guides highlighted directly in
 * `/llms.txt`. All 265 articles remain indexed in `/articles.md`.
 */
export const FEATURED_ARTICLE_SLUGS = [
  'best-cloud-for-ai-coding-agents',
  'ai-agent-production-approval',
  'scale-to-zero-without-cold-starts',
  'cold-start-times-by-language',
  'mcp-server-hosting',
  'canary-deploys',
  'undo-bad-delete-postgres-point-in-time-restore',
  'railway-json-config-as-code-deprecated',
  'cloud-run-timeout-limit',
  'aws-lambda-timeout-limit',
  'host-streamlit-app-without-sleeping',
  'railway-alternatives',
  'cloudflare-workers-alternatives',
  'deploy-docker-compose-app-to-production',
  'preview-environments',
  'why-is-replit-so-expensive',
  'custom-domains-for-saas-customers',
  'private-cron-endpoint',
] as const;

const ARTICLE_BY_SLUG = new Map(ARTICLES.map((entry) => [entry.slug, entry]));
for (const slug of FEATURED_ARTICLE_SLUGS) {
  if (!ARTICLE_BY_SLUG.has(slug)) {
    throw new Error(`llms.txt: featured article slug ${slug} is not published`);
  }
}

export const markdownUrl = (siteUrl: string, slug: string): string => `${siteUrl}/docs/${slug}.md`;

/** One docs page as Markdown, with the manifest's title and summary. */
export function markdownPage(entry: DocEntry, source: string, siteUrl: string): string {
  const body = withPlatformLinks(
    entry.slug,
    withRelatedArticles(
      entry.slug,
      withRelatedResearch(entry.slug, source.replace(/\r\n/g, '\n').replace(/^#\s+.+?\n+/, ''))
    )
  );
  return (
    [
      `# ${entry.title}`,
      `> ${entry.summary}`,
      absoluteLinks(body, entry.source, siteUrl).trim(),
      `Source: ${siteUrl}/docs/${entry.slug}`,
    ].join('\n\n') + '\n'
  );
}

/**
 * Claims the intro may carry, by placeholder. The intro is hand-written prose,
 * but a figure in it is still public copy: `platform-claims.ts` stays its one
 * home, and the intro names it as `{{RESTORE_TARGET}}` rather than retyping
 * it. An unknown placeholder fails the build instead of shipping braces.
 */
const INTRO_CLAIMS: Record<string, string> = {
  PLATFORM_AVAILABILITY,
  INSTALL_COMMAND,
  RESTORE_CONTEXT,
  RESTORE_TARGET,
};

export function renderIntro(intro: string): string {
  return intro.trim().replace(/\{\{([A-Z_]+)\}\}/g, (match, name: string) => {
    const claim = INTRO_CLAIMS[name];
    if (claim === undefined) throw new Error(`llms intro: unknown placeholder ${match}`);
    return claim;
  });
}

export const COMPARISONS_TITLE = 'Comparisons';

export const TOOLS_TITLE = 'Free tools';

/**
 * The free tools and the cron expression pages. They have no Markdown copy,
 * so they link to the page itself; an agent answering "what does this cron
 * expression mean" can still cite the page that explains it. `/llms.txt` has
 * to stay short, so it leaves the cron expression pages and the curl converter's
 * page per language to `/tools.md`.
 */
function toolLinks(siteUrl: string, { cronPages = true, curlPages = true } = {}): string {
  return [
    `- [${CRON_TOOL_NAME}](${siteUrl}${CRON_TOOL_ROUTE}): ${CRON_TOOL_DESCRIPTION}`,
    `- [${WEBHOOK_TESTER_NAME}](${siteUrl}${WEBHOOK_TESTER_ROUTE}): ${WEBHOOK_TESTER_DESCRIPTION}`,
    `- [${JWT_DECODER_NAME}](${siteUrl}${JWT_DECODER_ROUTE}): ${JWT_DECODER_DESCRIPTION}`,
    `- [${CURL_CONVERTER_NAME}](${siteUrl}${CURL_CONVERTER_ROUTE}): ${CURL_CONVERTER_DESCRIPTION}`,
    ...(curlPages ? CURL_LANGUAGE_PAGES : []).map(
      (page) => `- [${page.title}](${siteUrl}${curlLanguageRoute(page)}): ${page.description}`
    ),
    ...(cronPages ? CRON_PAGES : []).map(
      (page) =>
        `- [${cronPageTitle(page)}](${siteUrl}${cronPageRoute(page)}): ${cronPageDescription(page)}`
    ),
  ].join('\n');
}

export const comparisonTitle = (comparison: Pick<Comparison, 'competitor'>): string =>
  `Gregale vs ${comparison.competitor}`;

/** A table cell: one line, with pipes escaped. */
const cell = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('|', '\\|').trim();

/**
 * One comparison page as Markdown: the table, where each side fits, the
 * questions and the sources, from the same `Comparison` the page renders, so
 * an agent reads exactly the facts a person sees.
 */
export function comparisonPage(comparison: Comparison, checkedOn: string, siteUrl: string): string {
  const them = comparison.competitor;
  const table = [
    `| | Gregale | ${cell(them)} |`,
    '|---|---|---|',
    ...comparison.rows.map(
      (row) => `| ${cell(row.topic)} | ${cell(row.gregale)} | ${cell(row.them)} |`
    ),
  ].join('\n');
  const list = (items: readonly string[]) => items.map((item) => `- ${item}`).join('\n');
  const faq = comparison.faq.map((item) => `### ${item.question}\n\n${item.answer}`).join('\n\n');
  const sources = comparison.sources.map((source) => `- [${source.label}](${source.url})`);
  return (
    [
      `# ${comparisonTitle(comparison)}`,
      `Gregale · Checked ${checkedOn}`,
      comparison.summary,
      table,
      `## When ${them} fits\n\n${list(comparison.theyFit)}`,
      `## When Gregale fits\n\n${list(comparison.gregaleFits)}`,
      `## Moving over\n\n[${comparison.migrateLabel}](${markdownUrl(siteUrl, comparison.migrateDoc)})`,
      `## Questions\n\n${faq}`,
      `## Sources\n\n${sources.join('\n')}`,
      `Canonical URL: ${siteUrl}/vs/${comparison.slug}`,
    ].join('\n\n') + '\n'
  );
}

function firstSentence(summary: string): string {
  return summary.split(/(?<=[.!?]”?)\s+(?=[A-Z“])/)[0];
}

export function llmsIndex(
  intro: string,
  siteUrl: string,
  comparisons: readonly Pick<Comparison, 'slug' | 'competitor' | 'summary'>[] = []
): string {
  const parts = [renderIntro(intro)];
  if (findDoc(AGENTS_SLUG)) {
    parts.push(
      `Coding agents: start with [Use Gregale from coding agents](${markdownUrl(siteUrl, AGENTS_SLUG)}). ` +
        `[llms-small.txt](${siteUrl}/llms-small.txt) holds the pages needed to deploy and debug an app in one file; ` +
        `[llms-benchmarks.txt](${siteUrl}/llms-benchmarks.txt) holds pricing, benchmarks and vendor comparisons; ` +
        `[llms-full.txt](${siteUrl}/llms-full.txt) holds every page below, over 1 MB.`
    );
  }
  const integrations = INTEGRATIONS.map(
    (guide) => `- [${guide.title}](${siteUrl}${guide.path}.md) · ${guide.status}`
  );
  parts.push(
    `## Integrations\n\n- [All integrations](${siteUrl}/integrations.md)\n${integrations.join('\n')}`
  );
  // One sentence each keeps the file short; the index pages have the full summaries.
  const features = FEATURES.map(
    (entry) =>
      `- [${entry.title}](${siteUrl}/features/${entry.slug}.md): ${firstSentence(entry.summary)}`
  );
  parts.push(
    `## ${FEATURES_TITLE}\n\n- [All features, with full summaries](${siteUrl}/features.md)\n${features.join('\n')}`
  );
  const solutions = SOLUTIONS.map(
    (entry) =>
      `- [${entry.title}](${siteUrl}/solutions/${entry.slug}.md): ${firstSentence(entry.summary)}`
  );
  parts.push(
    `## ${SOLUTIONS_TITLE}\n\n- [All solutions, with full summaries](${siteUrl}/solutions.md)\n${solutions.join('\n')}`
  );
  const templates = PUBLIC_TEMPLATES.map(
    (entry) => `- [${entry.title}](${entry.repoUrl}) (${entry.runtime}): ${entry.summary}`
  );
  parts.push(
    `## ${TEMPLATES_TITLE}\n\n- [All templates & starters](${siteUrl}/templates.md): ${TEMPLATES_DESCRIPTION}\n- [Community Q&A Discussions](https://github.com/gregale-dev/community/discussions): Public architecture guides, troubleshooting, and answered Q&A threads on GitHub.\n${templates.join('\n')}`
  );
  parts.push(
    `## ${TOOLS_TITLE}\n\n- [All ${TOOLS_TITLE.toLowerCase()}](${siteUrl}/tools.md): Browser-based developer tools from Gregale, with ${CRON_PAGES.length} common cron expressions explained.\n${toolLinks(siteUrl, { cronPages: false, curlPages: false })}`
  );
  const research = RESEARCH_PUBLICATIONS.map(
    (entry) => `- [${entry.title}](${siteUrl}/research/${entry.slug}.md) · ${entry.measuredOn}`
  );
  parts.push(
    `## ${RESEARCH_TITLE}\n\n- [All studies and summaries](${siteUrl}/research.md)\n${research.join('\n')}`
  );
  const featuredArticles = FEATURED_ARTICLE_SLUGS.map((slug) => {
    const entry = ARTICLE_BY_SLUG.get(slug)!;
    return `- [${entry.title}](${siteUrl}/articles/${entry.slug}.md): ${entry.summary}`;
  });
  parts.push(
    `## ${ARTICLES_TITLE}\n\n- [All ${ARTICLES.length} engineering articles](${siteUrl}/articles.md): ${ARTICLES_DESCRIPTION}\n${featuredArticles.join('\n')}`
  );
  if (comparisons.length) {
    const links = comparisons.map((entry) => {
      // The link already names both sides, so the summary need not repeat them.
      const summary = entry.summary.replace(`${comparisonTitle(entry)}: `, '');
      return `- [${comparisonTitle(entry)}](${siteUrl}/vs/${entry.slug}.md): ${summary.charAt(0).toUpperCase()}${summary.slice(1)}`;
    });
    parts.push(`## ${COMPARISONS_TITLE}\n\n${links.join('\n')}`);
  }
  const sections = [
    ...DOC_SECTIONS.filter((section) => section.title !== OPTIONAL_SECTION),
    ...DOC_SECTIONS.filter((section) => section.title === OPTIONAL_SECTION),
  ];
  for (const section of sections) {
    const heading = section.title === OPTIONAL_SECTION ? 'Optional' : section.title;
    parts.push(`## ${heading}\n\n${docLinks(section, siteUrl, true)}`);
  }
  return parts.join('\n\n') + '\n';
}

/**
 * A docs section's pages as a Markdown list of their Markdown copies. With
 * `skipGuides`, task guides are left out: their overview page links them.
 */
function docLinks(section: DocSection, siteUrl: string, skipGuides = false): string {
  return section.entries
    .filter((entry) => !(skipGuides && entry.guideOf))
    .map((entry) => `- [${entry.title}](${markdownUrl(siteUrl, entry.slug)}): ${entry.summary}`)
    .join('\n');
}

const questions = (faq: readonly FaqEntry[]): string =>
  `## Questions\n\n${faq.map((item) => `### ${item.question}\n\n${item.answer}`).join('\n\n')}`;

const page = (parts: string[]): string => parts.join('\n\n') + '\n';

/**
 * The home page for an agent that asks for Markdown: the llms.txt intro, where
 * to read next, and the landing page's questions.
 */
export function homePage(intro: string, faq: readonly FaqEntry[], siteUrl: string): string {
  const next = [
    `- [${INTEGRATIONS_TITLE}](${siteUrl}/integrations.md): ${INTEGRATIONS_DESCRIPTION}`,
    `- [${FEATURES_TITLE}](${siteUrl}/features.md): ${FEATURES_DESCRIPTION}`,
    `- [${TEMPLATES_TITLE}](${siteUrl}/templates.md): ${TEMPLATES_DESCRIPTION}`,
    `- [Pricing](${siteUrl}/pricing.md): plans, included compute and pricing questions`,
    `- [Documentation](${siteUrl}/docs.md): every guide, by section`,
    `- [${SOLUTIONS_TITLE}](${siteUrl}/solutions.md): ${SOLUTIONS_DESCRIPTION}`,
    `- [${ARTICLES_TITLE}](${siteUrl}/articles.md): ${ARTICLES_DESCRIPTION}`,
    `- [${RESEARCH_TITLE}](${siteUrl}/research.md): ${RESEARCH_DESCRIPTION}`,
    `- [${TOOLS_TITLE}](${siteUrl}/tools.md): free browser-based cron, webhook, JWT and curl tools`,
    `- [${ABOUT_TITLE}](${siteUrl}/about.md): ${ABOUT_DESCRIPTION}`,
    `- [llms.txt](${siteUrl}/llms.txt): curated Markdown index for coding agents`,
  ];
  return page([
    renderIntro(intro),
    `## Where to read next\n\n${next.join('\n')}`,
    questions(faq),
    `Canonical URL: ${siteUrl}/`,
  ]);
}

interface PricingCatalog {
  currency: string;
  overagePerGbHour: number;
  plans: CatalogPlan[];
}

/**
 * The pricing page as Markdown: the plan table and questions, from the same
 * generated catalog the page renders, so an agent quotes the prices a person sees.
 */
export function pricingPage(
  catalog: PricingCatalog,
  description: string,
  faq: readonly FaqEntry[],
  siteUrl: string
): string {
  const price = (amount: number) => formatCatalogPrice(amount, catalog.currency);
  const model = freeApiExamples(catalog.plans[0]);
  const examples = teamCostExamples(catalog);
  const table = [
    '| Plan | Monthly | Team members | Deployed apps | PR preview environments | Developer apps | Concurrent instances | RAM / app | Included GB-RAM-hours | Postgres databases | Database awake / day | Postgres storage | App egress / month | App layer | Idle timeout | Max request timeout |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...catalog.plans.map((plan) =>
      [
        '',
        plan.name,
        price(plan.monthly),
        PLAN_MEMBERS[plan.name],
        plan.deployedApps,
        plan.previewEnvironments,
        plan.developerApps,
        plan.concurrentInstances,
        `${plan.ramMb} MB`,
        plan.includedGbHours,
        plan.postgres?.databases ?? 0,
        `${databaseHoursPerDay(plan)} hours`,
        `${plan.postgres?.storageGib ?? 0} GiB`,
        `${plan.appEgressGib.toLocaleString('en-US')} GiB`,
        `${plan.appLayerMb} MB`,
        plan.idleTimeout,
        plan.maxRequestTimeout,
        '',
      ]
        .join(' | ')
        .trim()
    ),
  ].join('\n');
  return page([
    '# Gregale pricing',
    `> ${description}`,
    table,
    `Every limit, plan by plan: [Plans and limits](${markdownUrl(siteUrl, 'plans')}). ` +
      `The same plans as JSON: [pricing.json](${siteUrl}/pricing.json). ` +
      `Measured compute use and monthly estimates: [intermittent FastAPI cost study](${siteUrl}/research/${FASTAPI_COST_SLUG}.md).`,
    '## Which plan fits your team?',
    [
      `| What runs all month without a pause | ${examples[0].costs.map((entry) => entry.plan).join(' | ')} |`,
      `|---|${examples[0].costs.map(() => '---|').join('')}`,
      ...examples.map(
        (row) =>
          `| ${row.name}, ${row.size} | ${row.costs
            .map((entry) =>
              entry.cost === null
                ? 'too small'
                : price(entry.cost) + (entry.aboveStartingCap ? '*' : '')
            )
            .join(' | ')} |`
      ),
    ].join('\n'),
    'Monthly cost before tax: the plan and its extra compute, for 30 days. Paused time is not billed, so quieter services cost less. Database hours are for one database at its smallest size, and several databases share them. * Needs a higher spend cap than the plan starts with.',
    '## Will my API fit on Free?',
    `${model.formula}. A ${model.configuredMb} MB app includes ${model.overheadMb} MB of additional overhead for billing, giving ${model.meteredMb} MB. Free stops at ${model.includedGbRamHours} GB-RAM-hours with no overage charge.`,
    `${model.assumptions} The FastAPI study measured ${model.billedSecondsPerRequest} billed seconds per isolated request, including the delay before pausing. The following estimates use ${model.days} days.`,
    model.examples
      .map(
        (row) =>
          `- [${row.requestsPerDay.toLocaleString('en-US')} requests/day](${siteUrl}${row.calculatorPath}) use ${row.runningHours.toFixed(2)} running hours and ${row.gbRamHours.toFixed(2)} GB-RAM-hours, ${row.withinFreeCompute ? 'within' : 'above'} the Free allowance.`
      )
      .join('\n'),
    questions(faq),
    `Canonical URL: ${siteUrl}/pricing`,
  ]);
}

/** The docs index as Markdown: every section, with links to each page's Markdown copy. */
export function docsIndexPage(siteUrl: string): string {
  return page([
    '# Documentation',
    `> ${DOCS_DESCRIPTION}`,
    ...DOC_SECTIONS.map(
      (section) => `## ${section.title}\n\n${section.blurb}\n\n${docLinks(section, siteUrl)}`
    ),
    `Canonical URL: ${siteUrl}/docs`,
  ]);
}

/** The articles index as Markdown. */
export function articlesIndexPage(siteUrl: string): string {
  return page([
    `# ${ARTICLES_TITLE}`,
    `> ${ARTICLES_DESCRIPTION}`,
    ARTICLES.map(
      (entry) =>
        `- [${entry.title}](${siteUrl}/articles/${entry.slug}.md) · Updated ${entry.updatedOn}: ${entry.summary}`
    ).join('\n'),
    `Canonical URL: ${siteUrl}/articles`,
  ]);
}

export function integrationsIndexPage(siteUrl: string): string {
  return page([
    `# ${INTEGRATIONS_TITLE}`,
    INTEGRATIONS_DESCRIPTION,
    `Hosted MCP server: \`${MCP_ENDPOINT}\`. Sign in with OAuth and start with Inspect only.`,
    INTEGRATIONS.map(
      (guide) =>
        `- [${guide.client}](${siteUrl}${guide.path}.md) · ${guide.status} · ${guide.demo.title}`
    ).join('\n'),
    `[Agent documentation](${siteUrl}/docs/agents.md)`,
    `[Get started](${siteUrl}/signup)`,
    `Canonical URL: ${siteUrl}/integrations`,
  ]);
}

export function integrationPage(guide: Integration, siteUrl: string): string {
  const { demo } = guide;
  return page([
    `# ${guide.title}`,
    `Gregale · ${guide.status} · Updated ${guide.updatedOn}`,
    guide.intro,
    `## ${guide.setupTitle}`,
    ...(guide.install ? [`[${guide.install.label}](${guide.install.href})`] : []),
    ...guide.steps.map(
      ({ instruction, copy }, i) => `${i + 1}. ${instruction}` + (copy ? `\n\n   \`${copy}\`` : '')
    ),
    `[${guide.reference.label}](${guide.reference.href.startsWith('/') ? siteUrl + guide.reference.href + '.md' : guide.reference.href})`,
    '## Choose permissions',
    ...ACCESS_GUIDE.map(({ title, body }) => `### ${title}\n\n${body}`),
    DEMO_NOTICE,
    `[Approval rules](${siteUrl}/docs/agent-approval-settings.md)`,
    `## ${demo.title}`,
    demo.context,
    `[${demo.link.label}](${siteUrl}${demo.link.href}.md)`,
    ...demo.stages.map(
      ({ name, prompt, check, result }) => `### ${name}\n\n> ${prompt}\n\n\`${check}\`\n\n${result}`
    ),
    questions(guide.faq),
    `[Get started](${siteUrl}/signup)`,
    `[All integrations](${siteUrl}/integrations.md)`,
    `Canonical URL: ${siteUrl}${guide.path}`,
  ]);
}

/** The features index as Markdown. */
export function featuresIndexPage(siteUrl: string): string {
  return page([
    `# ${FEATURES_TITLE}`,
    `> ${FEATURES_DESCRIPTION}`,
    FEATURES.map(
      (entry) =>
        `- [${entry.title}](${siteUrl}/features/${entry.slug}.md) · ${entry.plans}: ${entry.summary}`
    ).join('\n'),
    ...[AGENT_PRODUCTS, EXTRA_PRODUCTS].map(
      (section) =>
        `## ${section.heading}\n\n` +
        section.products
          .map(
            (entry) =>
              `- [${entry.title}](${siteUrl}${moreProductHref(entry)}.md) · ${entry.plans}: ${entry.summary}`
          )
          .join('\n')
    ),
    `Canonical URL: ${siteUrl}/features`,
  ]);
}

/** The solutions index as Markdown. */
export function solutionsIndexPage(siteUrl: string): string {
  return page([
    `# ${SOLUTIONS_TITLE}`,
    `> ${SOLUTIONS_DESCRIPTION}`,
    SOLUTIONS.map(
      (entry) =>
        `- [${entry.title}](${siteUrl}/solutions/${entry.slug}.md) · Updated ${entry.updatedOn}: ${entry.summary}`
    ).join('\n'),
    `Canonical URL: ${siteUrl}/solutions`,
  ]);
}

/** The templates index as Markdown. */
export function templatesIndexPage(siteUrl: string): string {
  const sections = TEMPLATE_CATEGORIES.map((category) => {
    const rows = PUBLIC_TEMPLATES.filter((entry) => entry.category === category).map(
      (entry) =>
        `- [${entry.title}](${entry.repoUrl}) (${entry.runtime}): ${entry.summary} (\`${entry.command}\`)`
    );
    return `## ${category}\n\n${rows.join('\n')}`;
  });
  return page([
    `# ${TEMPLATES_TITLE}`,
    `> ${TEMPLATES_DESCRIPTION}`,
    `- [Community Q&A Discussions](https://github.com/gregale-dev/community/discussions): Public Q&A, troubleshooting, and architecture guides for Gregale starters and platform workflows.`,
    ...sections,
    `Canonical URL: ${siteUrl}/templates`,
  ]);
}

/** The research index as Markdown. */
export function researchIndexPage(siteUrl: string): string {
  return page([
    `# ${RESEARCH_TITLE}`,
    `> ${RESEARCH_DESCRIPTION}`,
    RESEARCH_PUBLICATIONS.map(
      (entry) =>
        `- [${entry.title}](${siteUrl}/research/${entry.slug}.md) · Published ${entry.publishedOn}: ${entry.summary}`
    ).join('\n'),
    `Canonical URL: ${siteUrl}/research`,
  ]);
}

/** The free tools hub as Markdown. */
export function toolsIndexPage(siteUrl: string): string {
  return page([
    `# ${TOOLS_TITLE}`,
    '> Free browser-based developer tools from Gregale: cron expression generator, webhook request inspector, JWT decoder, and curl converter.',
    toolLinks(siteUrl),
    `Canonical URL: ${siteUrl}/tools`,
  ]);
}

/** The About page as Markdown. */
export function aboutPage(siteUrl: string): string {
  const founders = FOUNDERS.map((founder) => {
    const profileLinks = [
      `[Profile](${siteUrl}${founderPath(founder)})`,
      ...(founder.sameAs ?? []).map((url) => `[GitHub](${url})`),
      ...founder.links.map((link) => `[${link.label}](${link.href})`),
    ];
    return `- **${founder.name}** (${founder.role}): ${founder.bio} (${profileLinks.join(' · ')})`;
  }).join('\n');
  return page([
    `# ${ABOUT_TITLE}`,
    `> ${ABOUT_DESCRIPTION}`,
    `Gregale hosts web apps, APIs and MCP servers on Firecracker microVMs that scale to zero. ${IDLE_BILLING_CLAIM} ${PLATFORM_AVAILABILITY}`,
    `## Founders\n\n${founders}`,
    `## Where Gregale runs\n\nDedicated bare-metal servers from OVHcloud in Beauharnois, Quebec, Canada. See [Subprocessors](${markdownUrl(siteUrl, 'subprocessors')}) and [Security](${markdownUrl(siteUrl, 'security')}).`,
    `Canonical URL: ${siteUrl}/about`,
  ]);
}

/**
 * Pricing, benchmark research studies and vendor comparisons bundled together
 * so agents evaluating platforms can read facts without loading all 265 articles.
 */
export function llmsBenchmarks(
  intro: string,
  pricingMd: string,
  researchPages: string[],
  comparisonPages: string[]
): string {
  return llmsFull(intro, [pricingMd, ...researchPages, ...comparisonPages]);
}

export function llmsFull(intro: string, pages: string[]): string {
  return [renderIntro(intro), ...pages.map((page) => page.trim())].join('\n\n') + '\n';
}

/**
 * The intro and the `AGENT_CORE_SLUGS` pages, from the same Markdown copies
 * llms-full.txt uses. A core slug the manifest no longer publishes fails the
 * build rather than shipping a smaller file without saying so.
 */
export function llmsSmall(intro: string, pagesBySlug: ReadonlyMap<string, string>): string {
  const pages = AGENT_CORE_SLUGS.map((slug) => {
    const page = pagesBySlug.get(slug);
    if (page === undefined) throw new Error(`llms-small: core page ${slug} is not published`);
    return page;
  });
  return llmsFull(intro, pages);
}

/**
 * Makes every link in `markdown` work outside the site: published pages point
 * at their Markdown copy, unpublished ones at GitHub, root-relative paths at
 * the site. Fenced code and inline code spans are left exactly as written.
 */
export function absoluteLinks(markdown: string, sourcePath: string, siteUrl: string): string {
  const target = (href: string): string => {
    const resolved = resolveDocHref(href, sourcePath, (slug) => markdownUrl(siteUrl, slug));
    const route = /^\/docs\/([^/#?]+)(.*)$/.exec(resolved);
    if (route && findDoc(route[1])) return markdownUrl(siteUrl, route[1]) + route[2];
    return resolved.startsWith('/') && !resolved.startsWith('//') ? siteUrl + resolved : resolved;
  };

  let fence: string | undefined;
  return markdown
    .split('\n')
    .map((line) => {
      const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
      if (marker && !fence) {
        fence = marker;
        return line;
      }
      if (fence) {
        if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = undefined;
        return line;
      }

      const definition = /^(\s*\[[^\]]+\]:\s*)(\S+)(.*)$/.exec(line);
      if (definition) return definition[1] + target(definition[2]) + definition[3];

      return line
        .split(/(`+[^`]*`+)/)
        .map((part) =>
          part.startsWith('`')
            ? part
            : part.replace(
                /\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g,
                (_, href: string, title: string) => `](${target(href)}${title})`
              )
        )
        .join('');
    })
    .join('\n');
}
