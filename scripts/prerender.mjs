import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { atomFeed } from './feed.mjs';
import { contentHash } from './indexnow-content.mjs';
import { writeIndexNowKey } from './indexnow-key.mjs';
import { docsLastModified, fileLastModified, sitemapXml } from './sitemap.mjs';

/**
 * Writes a real HTML document for each public route.
 *
 * The app is a client-rendered SPA, so every URL used to serve the same empty
 * `index.html`. That is fine for browsers and for crawlers that execute JS,
 * but social unfurlers (Slack, Twitter, iMessage) do not run JS — they read
 * the markup as served, and so previewed every link as the home page.
 *
 * Each route here is rendered at build time and written to its own
 * `index.html`, so the tags and copy are in the document before any script
 * runs. The SPA then mounts over it (`createRoot`, not `hydrateRoot` — see
 * the note in `src/main.tsx`), and the SPA fallback in `_redirects` /
 * `vercel.json` continues to serve anything not listed here.
 *
 * Only public routes are prerendered. Everything under /dashboard is behind
 * auth and has nothing to say to a crawler.
 */

/**
 * Docs routes are derived from the manifest rather than listed here, so adding
 * a page to the table of contents cannot leave it unprerendered and absent from
 * the sitemap. Same reasoning as generating robots.txt below.
 */
const { DOC_ENTRIES, DOC_SECTIONS, DOCS_DESCRIPTION } = await import('../src/lib/docs-manifest.ts');
const DOC_BY_SLUG = new Map(
  DOC_SECTIONS.flatMap((section) =>
    section.entries.map((entry) => [entry.slug, { entry, sectionTitle: section.title }])
  )
);
const DOCS_DATES = docsLastModified();
const {
  AGENT_GUARDRAILS_SLUG,
  FASTAPI_COST_SLUG,
  MCP_HOSTING_MATRIX_SLUG,
  PAAS_COST_MODEL_SLUG,
  RESEARCH_DESCRIPTION,
  RESEARCH_PUBLICATIONS,
  RESEARCH_TITLE,
  ROLLBACK_RECOVERY_SLUG,
  SNAPSHOT_RESTORE_SLUG,
  UPTIME_PROBES_SLUG,
  WEBSOCKET_IDLE_COST_SLUG,
} = await import('../src/lib/research.ts');
const { ARTICLES, ARTICLES_DESCRIPTION, ARTICLES_TITLE, plainFaq } =
  await import('../src/lib/articles.ts');
const { GOOGLE_HIDDEN_ARTICLES } = await import('../src/lib/google-hidden-articles.ts');
const { ABOUT_DESCRIPTION, ABOUT_ROUTE, ABOUT_TITLE, founderPersons, founderRefs } =
  await import('../src/lib/founders.ts');
const { FEATURES, FEATURES_DESCRIPTION, FEATURES_TITLE, featureMarkdown } =
  await import('../src/lib/features.ts');
const { SOLUTIONS, SOLUTIONS_DESCRIPTION, SOLUTIONS_TITLE, solutionMarkdown } =
  await import('../src/lib/solutions.ts');
const { PUBLIC_TEMPLATES, TEMPLATES_DESCRIPTION, TEMPLATES_TITLE } =
  await import('../src/lib/public-templates.ts');
const { buildApiReference } = await import('../src/lib/api-reference/build.ts');
const { load: parseYaml } = await import('js-yaml');
const OPENAPI_YAML = readFileSync('api/openapi.yaml', 'utf8');
const OPENAPI_DOC = parseYaml(OPENAPI_YAML);
// The API reference is derived from the vendored spec the same way: one page
// per group, so a group the spec gains is prerendered and in the sitemap.
const API_GROUP_BY_ROUTE = new Map(
  buildApiReference(OPENAPI_DOC).map((group) => [`/docs/api/${group.id}`, group])
);
const API_ROUTES = ['/docs/api', ...API_GROUP_BY_ROUTE.keys()];
// Every API reference page is generated from the vendored spec, so the spec's
// last commit is the date the pages last changed.
const API_MODIFIED = fileLastModified('api/openapi.yaml');
const { freeApiExamples } = await import('../src/lib/compute-estimates.ts');
const { parsePlanCatalog } = await import('../src/lib/plan-catalog-parser.ts');
const { LANDING_FAQ, faqJsonLd, pricingDescription, pricingFaq, pricingJsonLd } =
  await import('../src/lib/faq.ts');
// Read the same generated catalog the pricing page renders, so the Offer
// prices in the structured data cannot disagree with the visible columns.
const PLAN_CATALOG = parsePlanCatalog(readFileSync('content/docs/plans.md', 'utf8'));
const { COMPARISON_SLUGS, COMPARISONS_CHECKED, comparisons } =
  await import('../src/lib/compare.ts');
const COMPARE_ROUTES = COMPARISON_SLUGS.map((slug) => `/vs/${slug}`);
const COMPARISONS = new Map(comparisons(PLAN_CATALOG).map((c) => [`/vs/${c.slug}`, c]));
const DOC_ROUTES = ['/docs', ...DOC_ENTRIES.map((entry) => `/docs/${entry.slug}`), ...API_ROUTES];
const RESEARCH_BY_ROUTE = new Map(
  RESEARCH_PUBLICATIONS.map((publication) => [`/research/${publication.slug}`, publication])
);
const RESEARCH_ROUTES = ['/research', ...RESEARCH_BY_ROUTE.keys()];
const ARTICLE_BY_SLUG = new Map(ARTICLES.map((article) => [article.slug, article]));
const ARTICLE_BY_ROUTE = new Map(ARTICLES.map((article) => [`/articles/${article.slug}`, article]));
const ARTICLE_ROUTES = ['/articles', ...ARTICLE_BY_ROUTE.keys()];
const FEATURE_BY_ROUTE = new Map(FEATURES.map((feature) => [`/features/${feature.slug}`, feature]));
const FEATURE_ROUTES = ['/features', ...FEATURE_BY_ROUTE.keys()];
const { INTEGRATIONS } = await import('../src/lib/integrations.ts');
const { INTEGRATIONS_TITLE, INTEGRATIONS_DESCRIPTION } =
  await import('../src/lib/collection-meta.ts');
const INTEGRATION_BY_ROUTE = new Map(INTEGRATIONS.map((guide) => [guide.path, guide]));
const INTEGRATION_ROUTES = ['/integrations', ...INTEGRATION_BY_ROUTE.keys()];
const SOLUTION_BY_ROUTE = new Map(
  SOLUTIONS.map((solution) => [`/solutions/${solution.slug}`, solution])
);
const SOLUTION_ROUTES = ['/solutions', ...SOLUTION_BY_ROUTE.keys()];
const {
  CRON_PAGES,
  CRON_PAGES_UPDATED,
  CRON_TOOL_DESCRIPTION,
  CRON_TOOL_FEATURES,
  CRON_TOOL_NAME,
  CRON_TOOL_ROUTE,
  cronPageRoute,
} = await import('../src/lib/cron-pages.ts');
const { CRON_TOOL_FAQ, cronPageFaq } = await import('../src/lib/cron-page-content.ts');
const CRON_PAGE_BY_ROUTE = new Map(CRON_PAGES.map((page) => [cronPageRoute(page), page]));
const CRON_ROUTES = [CRON_TOOL_ROUTE, ...CRON_PAGE_BY_ROUTE.keys()];
const {
  WEBHOOK_TESTER_DESCRIPTION,
  WEBHOOK_TESTER_FEATURES,
  WEBHOOK_TESTER_NAME,
  WEBHOOK_TESTER_ROUTE,
  WEBHOOK_TESTER_UPDATED,
} = await import('../src/lib/webhook-tester.ts');
const { WEBHOOK_TESTER_FAQ } = await import('../src/lib/webhook-tester-content.ts');
const {
  JWT_DECODER_DESCRIPTION,
  JWT_DECODER_FEATURES,
  JWT_DECODER_NAME,
  JWT_DECODER_ROUTE,
  JWT_DECODER_UPDATED,
} = await import('../src/lib/jwt-decoder.ts');
const { JWT_DECODER_FAQ } = await import('../src/lib/jwt-decoder-content.ts');
const {
  CURL_CONVERTER_DESCRIPTION,
  CURL_CONVERTER_FEATURES,
  CURL_CONVERTER_NAME,
  CURL_CONVERTER_ROUTE,
  CURL_CONVERTER_UPDATED,
  CURL_LANGUAGE_PAGES,
  curlLanguageName,
  curlLanguageRoute,
} = await import('../src/lib/curl-converter.ts');
const { CURL_CONVERTER_FAQ, CURL_LANGUAGE_FAQ } =
  await import('../src/lib/curl-converter-content.ts');
const CURL_LANGUAGE_BY_ROUTE = new Map(
  CURL_LANGUAGE_PAGES.map((page) => [curlLanguageRoute(page), page])
);
const CURL_CONVERTER_ROUTES = [CURL_CONVERTER_ROUTE, ...CURL_LANGUAGE_BY_ROUTE.keys()];
// The listed guides, plus the per-schedule and per-language variants of the two
// tools: Google gets the tool's own page, /tools/cron or /tools/curl-converter.
const GOOGLE_HIDDEN_ROUTES = new Set([
  ...GOOGLE_HIDDEN_ARTICLES.map((slug) => `/articles/${slug}`),
  ...CRON_PAGE_BY_ROUTE.keys(),
  ...CURL_LANGUAGE_BY_ROUTE.keys(),
]);

const PRICING_ROUTE = '/pricing';
/** Pages that also have a Markdown copy outside the docs, articles, research, features,
 * solutions and comparison collections; vercel.json serves it to a request with `Accept: text/markdown`. */
const SITE_MARKDOWN = new Map([
  ['/', '/index.md'],
  [PRICING_ROUTE, '/pricing.md'],
  ['/docs', '/docs.md'],
  ['/solutions', '/solutions.md'],
  ['/articles', '/articles.md'],
  ['/features', '/features.md'],
  ...INTEGRATION_ROUTES.map((path) => [path, `${path}.md`]),
  ['/templates', '/templates.md'],
  ['/research', '/research.md'],
  ['/about', '/about.md'],
  ['/tools', '/tools.md'],
]);
const PLAN_DOC_ROUTE = '/docs/plans';
const PRICING_FEED = '/pricing.json';
/** Articles and research reports as one Atom feed, newest first. */
const ATOM_FEED = '/feed.xml';
const ATOM_FEED_TITLE = 'Gregale articles and research';
const INCIDENT_SHELL_ROUTE = '/status/incidents/00000000-0000-4000-8000-000000000000';
const NOT_FOUND_ROUTE = '/404';
const TOOLS_HUB_ROUTE = '/tools';
const TOOLS_HUB_TITLE = 'Free tools';
const TOOLS_HUB_DESCRIPTION =
  'Free browser-based developer tools from Gregale: cron expression generator, webhook request inspector, JWT decoder, and curl to Python, JavaScript and Go converter.';
const ROUTES = [
  '/',
  '/login',
  '/signup',
  '/deploy',
  '/status',
  '/will-it-run',
  TOOLS_HUB_ROUTE,
  ...CRON_ROUTES,
  WEBHOOK_TESTER_ROUTE,
  JWT_DECODER_ROUTE,
  ...CURL_CONVERTER_ROUTES,
  PRICING_ROUTE,
  ...COMPARE_ROUTES,
  '/contact',
  '/about',
  NOT_FOUND_ROUTE,
  INCIDENT_SHELL_ROUTE,
  ...DOC_ROUTES,
  ...FEATURE_ROUTES,
  ...INTEGRATION_ROUTES,
  '/templates',
  ...SOLUTION_ROUTES,
  ...RESEARCH_ROUTES,
  ...ARTICLE_ROUTES,
];

/** Routes worth indexing. /login and /signup are prerendered so their link
 *  previews are right, but they are not search results. Docs are the opposite:
 *  they are most of the reason anyone would find this site through a search. */
const INDEXABLE = [
  '/',
  '/about',
  '/deploy',
  '/status',
  '/will-it-run',
  TOOLS_HUB_ROUTE,
  ...CRON_ROUTES,
  WEBHOOK_TESTER_ROUTE,
  JWT_DECODER_ROUTE,
  ...CURL_CONVERTER_ROUTES,
  PRICING_ROUTE,
  ...COMPARE_ROUTES,
  ...DOC_ROUTES,
  ...FEATURE_ROUTES,
  ...INTEGRATION_ROUTES,
  '/templates',
  ...SOLUTION_ROUTES,
  ...RESEARCH_ROUTES,
  ...ARTICLE_ROUTES,
];

const DIST = 'dist';
const TEMPLATE = join(DIST, 'index.html');

/**
 * Absolute base URL. Canonical links, `og:url`, the sitemap, and the
 * structured data all need one, and there is no way to derive it from the
 * build.
 *
 * Defaults to the production domain: shipping without canonicals and a
 * sitemap cost the site its indexation once already ("skipped…" in a CI log
 * is too easy to miss). `SITE_URL` in the environment still overrides for
 * previews and forks.
 */
const PRODUCTION_URL = 'https://gregale.dev';
const SITE_URL = (process.env.SITE_URL ?? PRODUCTION_URL).replace(/\/$/, '');
const productionSite =
  SITE_URL === PRODUCTION_URL &&
  (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production');

/** Social preview card, if one has been added to `public/`. */
const OG_IMAGE = 'og.png';
const OG_IMAGE_URL = existsSync(join('public', OG_IMAGE)) ? `${SITE_URL}/${OG_IMAGE}` : undefined;

const orgEntity = (full = false) => ({
  '@type': 'Organization',
  '@id': `${SITE_URL}/#org`,
  name: 'Gregale',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo.png`,
  ...(full
    ? {
        founder: founderRefs(SITE_URL),
        // The organisation's own profiles, so search and AI answers tie
        // them to this site rather than to the Mediterranean wind.
        sameAs: [
          'https://github.com/gregale-dev',
          'https://github.com/gregale-dev/community',
          'https://github.com/gregale-dev/benchmarks',
          'https://www.linkedin.com/company/gregale/',
          'https://www.producthunt.com/products/gregale',
          'https://www.crunchbase.com/organization/gregale',
          'https://www.npmjs.com/package/gregale',
        ],
      }
    : {}),
});

// `SITE_URL` has its trailing slash stripped and every route starts with one,
// so the home page canonicalises to `https://host/` rather than the bare host.
const absolute = (path) => SITE_URL + path;

/**
 * Home › section › page for a route, as schema.org BreadcrumbList.
 *
 * Search results can show this trail in place of the bare URL, and it tells
 * crawlers which hub a page belongs to. `trail` is `[name, path]` pairs after
 * Home, ending with the page itself; every path must be a real page.
 */
const breadcrumbs = (route, trail) => ({
  '@type': 'BreadcrumbList',
  '@id': `${absolute(route)}#breadcrumbs`,
  itemListElement: [['Home', '/'], ...trail].map(([name, path], index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    item: path === '/' ? `${SITE_URL}/` : absolute(path),
  })),
});

/**
 * A free in-browser tool as schema.org WebApplication: no sign-up, price 0,
 * published by the organisation the home page describes. `name` is the
 * page's H1, so the entity matches what a visitor sees.
 */
const toolApp = (route, name, description, featureList) => ({
  '@type': 'WebApplication',
  '@id': `${absolute(route)}#app`,
  name,
  description,
  url: absolute(route),
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: 0, priceCurrency: PLAN_CATALOG.currency },
  publisher: { '@id': `${SITE_URL}/#org` },
  featureList: [...featureList],
});

const { render } = await import('../dist-ssr/prerender.js');

const template = readFileSync(TEMPLATE, 'utf8');

/** Escapes a value for an HTML attribute. */
const attr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/**
 * Collapses the matched routes' meta into one tag per key, last wins — a
 * leaf route's title must beat the root's fallback.
 */
function dedupe(meta) {
  const byKey = new Map();
  for (const tag of meta) {
    if (!tag) continue;
    const key = 'title' in tag ? 'title' : (tag.name ?? tag.property);
    if (key) byKey.set(key, tag);
  }
  return [...byKey.values()];
}

function renderTags(meta) {
  return meta
    .map((tag) => {
      if ('title' in tag) return `<title>${attr(tag.title)}</title>`;
      const key = tag.name ? 'name' : 'property';
      return `<meta ${key}="${attr(tag[key] ?? tag.property)}" content="${attr(tag.content)}" />`;
    })
    .join('\n    ');
}

/** Strips the static tags the template ships so they cannot end up duplicated. */
function stripStaticHead(html) {
  return html
    .replace(/\s*<title>[\s\S]*?<\/title>/, '')
    .replace(/\s*<meta\s+name="description"[\s\S]*?\/>/, '')
    .replace(/\s*<meta\s+property="og:title"[\s\S]*?\/>/, '')
    .replace(/\s*<meta\s+property="og:description"[\s\S]*?\/>/, '');
}

let written = 0;
/** Each page's indexable content, so IndexNow submits only pages that changed. */
const pageHashes = new Map();
for (const route of ROUTES) {
  const incidentShell = route === INCIDENT_SHELL_ROUTE;
  const { html, meta } = await render(route);
  const tags = renderTags(dedupe(meta));

  let doc = stripStaticHead(template);
  doc = doc.replace('</head>', () => `  ${tags}\n  </head>`);

  // Canonical and og:url can only be written here — the router knows the
  // route, but not the host it will be served from.
  const perRoute = [];
  if (SITE_URL && !incidentShell && route !== NOT_FOUND_ROUTE) {
    perRoute.push(`<link rel="canonical" href="${attr(absolute(route))}" />`);
    perRoute.push(`<meta property="og:url" content="${attr(absolute(route))}" />`);
    if (existsSync(join('public', OG_IMAGE))) {
      const image = SITE_URL + '/' + OG_IMAGE;
      perRoute.push(`<meta property="og:image" content="${attr(image)}" />`);
      perRoute.push('<meta property="og:image:width" content="1200" />');
      perRoute.push('<meta property="og:image:height" content="630" />');
      perRoute.push(`<meta name="twitter:image" content="${attr(image)}" />`);
    }
  }
  // Only guides have Markdown copies. The API reference uses OpenAPI.
  const docSlug = route.startsWith('/docs/') ? route.slice('/docs/'.length) : '';
  const docMeta = DOC_BY_SLUG.get(docSlug);
  if (docMeta || DOC_ENTRIES.some((entry) => entry.slug === docSlug)) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="/docs/${attr(docSlug)}.md" />`);
  }
  if (docMeta && SITE_URL) {
    const docModified = DOCS_DATES.get(route);
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          '@id': `${absolute(route)}#article`,
          headline: docMeta.entry.title,
          description: docMeta.entry.summary,
          mainEntityOfPage: absolute(route),
          ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
          ...(docModified ? { datePublished: docModified, dateModified: docModified } : {}),
          author: { '@type': 'Organization', name: 'Gregale', url: `${SITE_URL}/` },
          publisher: { '@id': `${SITE_URL}/#org` },
          isPartOf: {
            '@type': 'CollectionPage',
            name: 'Gregale Documentation',
            url: absolute('/docs'),
          },
        },
        breadcrumbs(route, [
          ['Documentation', '/docs'],
          [docMeta.entry.title, route],
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  // API reference: dated like the guides, from the spec the pages are built from.
  if (API_ROUTES.includes(route) && SITE_URL) {
    const group = API_GROUP_BY_ROUTE.get(route);
    const headline = group ? `${group.title} API` : 'API reference';
    const description = dedupe(meta).find((tag) => tag.name === 'description')?.content;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          '@id': `${absolute(route)}#article`,
          headline,
          ...(description ? { description } : {}),
          mainEntityOfPage: absolute(route),
          ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
          ...(API_MODIFIED ? { datePublished: API_MODIFIED, dateModified: API_MODIFIED } : {}),
          author: { '@type': 'Organization', name: 'Gregale', url: `${SITE_URL}/` },
          publisher: { '@id': `${SITE_URL}/#org` },
          isPartOf: {
            '@type': 'CollectionPage',
            name: 'Gregale Documentation',
            url: absolute('/docs'),
          },
        },
        breadcrumbs(route, [
          ['Documentation', '/docs'],
          ...(group ? [['API reference', '/docs/api']] : []),
          [headline, route],
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  const publication = RESEARCH_BY_ROUTE.get(route);
  if (publication) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="${attr(route)}.md" />`);
    if (SITE_URL) {
      const ld = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'TechArticle',
            '@id': `${absolute(route)}#article`,
            headline: publication.title,
            description: publication.summary,
            datePublished: publication.publishedOn,
            mainEntityOfPage: absolute(route),
            ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
            author: {
              '@type': 'Organization',
              name: 'Gregale Engineering',
              url: absolute('/research'),
            },
            publisher: { '@id': `${SITE_URL}/#org` },
            isPartOf: {
              '@type': 'CollectionPage',
              name: RESEARCH_TITLE,
              url: absolute('/research'),
            },
          },
          {
            '@type': 'Dataset',
            '@id': `${absolute(route)}#dataset`,
            name: `${publication.title} — dataset and reproduction kit`,
            description: publication.summary,
            url: absolute(route),
            datePublished: publication.publishedOn,
            temporalCoverage: publication.measuredOn,
            creator: {
              '@type': 'Organization',
              name: 'Gregale Engineering',
              url: absolute('/research'),
            },
            publisher: { '@id': `${SITE_URL}/#org` },
            isAccessibleForFree: true,
            distribution: publication.datasetDownloads.map((file) => ({
              '@type': 'DataDownload',
              name: file.name,
              encodingFormat: file.encodingFormat,
              contentUrl: `${absolute(route)}/${file.path}`,
            })),
          },
          breadcrumbs(route, [
            [RESEARCH_TITLE, '/research'],
            [publication.title, route],
          ]),
          orgEntity(false),
        ],
      };
      perRoute.push(
        `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
      );
    }
  }
  // Articles: the article itself and its questions, from the same registry
  // the page renders, so the FAQ in the structured data matches the page.
  const article = ARTICLE_BY_ROUTE.get(route);
  if (article) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="${attr(route)}.md" />`);
    if (SITE_URL) {
      const ld = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            '@id': `${absolute(route)}#article`,
            headline: article.title,
            description: article.summary,
            datePublished: article.publishedOn,
            dateModified: article.updatedOn,
            mainEntityOfPage: absolute(route),
            ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
            author: founderRefs(SITE_URL),
            publisher: { '@id': `${SITE_URL}/#org` },
            isPartOf: {
              '@type': 'CollectionPage',
              name: ARTICLES_TITLE,
              url: absolute('/articles'),
            },
          },
          { ...faqJsonLd(plainFaq(article.faq)), '@id': `${absolute(route)}#faq` },
          breadcrumbs(route, [
            [ARTICLES_TITLE, '/articles'],
            [article.title, route],
          ]),
          orgEntity(false),
        ],
      };
      perRoute.push(
        `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
      );
    }
  }
  const integration = INTEGRATION_BY_ROUTE.get(route);
  if (integration && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          '@id': `${absolute(route)}#article`,
          headline: integration.title,
          description: integration.description,
          datePublished: integration.publishedOn,
          dateModified: integration.updatedOn,
          ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
          mainEntityOfPage: absolute(route),
          author: { '@id': `${SITE_URL}/#org` },
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        { ...faqJsonLd(integration.faq), '@id': `${absolute(route)}#faq` },
        breadcrumbs(route, [
          ['Integrations', '/integrations'],
          [integration.title, route],
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  const feature = FEATURE_BY_ROUTE.get(route);
  if (feature) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="${attr(route)}.md" />`);
    if (SITE_URL) {
      const ld = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            '@id': `${absolute(route)}#article`,
            headline: feature.title,
            description: feature.summary,
            datePublished: feature.publishedOn ?? feature.updatedOn,
            dateModified: feature.updatedOn,
            mainEntityOfPage: absolute(route),
            ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
            author: { '@id': `${SITE_URL}/#org` },
            publisher: { '@id': `${SITE_URL}/#org` },
            isPartOf: {
              '@type': 'CollectionPage',
              name: FEATURES_TITLE,
              url: absolute('/features'),
            },
          },
          { ...faqJsonLd(plainFaq(feature.faq)), '@id': `${absolute(route)}#faq` },
          breadcrumbs(route, [
            [FEATURES_TITLE, '/features'],
            [feature.title, route],
          ]),
          orgEntity(false),
        ],
      };
      perRoute.push(
        `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
      );
    }
  }
  // Solutions: the hub page and its questions, from the same registry.
  const solution = SOLUTION_BY_ROUTE.get(route);
  if (solution) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="${attr(route)}.md" />`);
    if (SITE_URL) {
      const ld = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            '@id': `${absolute(route)}#article`,
            headline: solution.title,
            description: solution.summary,
            datePublished: solution.publishedOn,
            dateModified: solution.updatedOn,
            mainEntityOfPage: absolute(route),
            ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
            author: { '@id': `${SITE_URL}/#org` },
            publisher: { '@id': `${SITE_URL}/#org` },
            isPartOf: {
              '@type': 'CollectionPage',
              name: SOLUTIONS_TITLE,
              url: absolute('/solutions'),
            },
          },
          { ...faqJsonLd(plainFaq(solution.faq)), '@id': `${absolute(route)}#faq` },
          breadcrumbs(route, [
            [SOLUTIONS_TITLE, '/solutions'],
            [solution.title, route],
          ]),
          orgEntity(false),
        ],
      };
      perRoute.push(
        `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
      );
    }
  }
  // The cron tool and each expression page answer their questions in
  // FAQPage data, from the same strings the visible FAQ renders. The tool
  // itself is a WebApplication; an expression page sits under it in the
  // trail and is named by its H1, the expression.
  if (CRON_ROUTES.includes(route) && SITE_URL) {
    const page = CRON_PAGE_BY_ROUTE.get(route);
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        ...(page
          ? []
          : [toolApp(CRON_TOOL_ROUTE, CRON_TOOL_NAME, CRON_TOOL_DESCRIPTION, CRON_TOOL_FEATURES)]),
        {
          ...faqJsonLd(page ? cronPageFaq(page) : CRON_TOOL_FAQ),
          '@id': `${absolute(route)}#faq`,
        },
        breadcrumbs(route, [
          [TOOLS_HUB_TITLE, TOOLS_HUB_ROUTE],
          [CRON_TOOL_NAME, CRON_TOOL_ROUTE],
          ...(page ? [[page.expression, route]] : []),
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === WEBHOOK_TESTER_ROUTE && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        toolApp(route, WEBHOOK_TESTER_NAME, WEBHOOK_TESTER_DESCRIPTION, WEBHOOK_TESTER_FEATURES),
        { ...faqJsonLd(WEBHOOK_TESTER_FAQ), '@id': `${absolute(route)}#faq` },
        breadcrumbs(route, [
          [TOOLS_HUB_TITLE, TOOLS_HUB_ROUTE],
          [WEBHOOK_TESTER_NAME, route],
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === JWT_DECODER_ROUTE && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        toolApp(route, JWT_DECODER_NAME, JWT_DECODER_DESCRIPTION, JWT_DECODER_FEATURES),
        { ...faqJsonLd(JWT_DECODER_FAQ), '@id': `${absolute(route)}#faq` },
        breadcrumbs(route, [
          [TOOLS_HUB_TITLE, TOOLS_HUB_ROUTE],
          [JWT_DECODER_NAME, route],
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  // The curl converter is a WebApplication; each language page sits under it
  // in the trail, named by its H1, with its own questions.
  if (CURL_CONVERTER_ROUTES.includes(route) && SITE_URL) {
    const page = CURL_LANGUAGE_BY_ROUTE.get(route);
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        ...(page
          ? []
          : [
              toolApp(
                CURL_CONVERTER_ROUTE,
                CURL_CONVERTER_NAME,
                CURL_CONVERTER_DESCRIPTION,
                CURL_CONVERTER_FEATURES
              ),
            ]),
        {
          ...faqJsonLd(page ? CURL_LANGUAGE_FAQ[page.slug] : CURL_CONVERTER_FAQ),
          '@id': `${absolute(route)}#faq`,
        },
        breadcrumbs(route, [
          [TOOLS_HUB_TITLE, TOOLS_HUB_ROUTE],
          [CURL_CONVERTER_NAME, CURL_CONVERTER_ROUTE],
          ...(page ? [[curlLanguageName(page), route]] : []),
        ]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (COMPARISONS.has(route)) {
    perRoute.push(`<link rel="alternate" type="text/markdown" href="${attr(route)}.md" />`);
  }
  if (SITE_MARKDOWN.has(route)) {
    perRoute.push(
      `<link rel="alternate" type="text/markdown" href="${attr(SITE_MARKDOWN.get(route))}" />`
    );
  }
  // Feed readers and aggregators find the feed from the pages it covers.
  if (route === '/' || ARTICLE_ROUTES.includes(route) || RESEARCH_ROUTES.includes(route)) {
    perRoute.push(
      `<link rel="alternate" type="application/atom+xml" title="${ATOM_FEED_TITLE}" href="${ATOM_FEED}" />`
    );
  }
  // Every indexable page names the agent index, so an agent landing on any
  // public doc, article, research kit or comparison finds llms.txt directly.
  if (INDEXABLE.includes(route)) {
    perRoute.push('<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />');
  }
  if (route === '/' && productionSite) {
    for (const [name, value] of [
      ['google-site-verification', process.env.GOOGLE_SITE_VERIFICATION],
      ['msvalidate.01', process.env.BING_SITE_VERIFICATION],
    ]) {
      if (value?.trim()) perRoute.push(`<meta name="${name}" content="${attr(value.trim())}" />`);
    }
  }
  if (route === '/docs/api') {
    perRoute.push(
      '<link rel="alternate" type="application/yaml" title="OpenAPI specification (YAML)" href="/openapi.yaml" />',
      '<link rel="alternate" type="application/json" title="OpenAPI specification (JSON)" href="/openapi.json" />'
    );
  }
  if (route === PRICING_ROUTE || route === PLAN_DOC_ROUTE) {
    perRoute.push(`<link rel="alternate" type="application/json" href="${PRICING_FEED}" />`);
  }
  if (route === '/templates' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute('/templates')}#collection`,
          name: TEMPLATES_TITLE,
          description: TEMPLATES_DESCRIPTION,
          url: absolute('/templates'),
          publisher: { '@id': `${SITE_URL}/#org` },
          hasPart: PUBLIC_TEMPLATES.map((item) => ({
            '@type': 'SoftwareSourceCode',
            name: item.title,
            codeRepository: item.repoUrl,
            description: item.summary,
          })),
        },
        breadcrumbs('/templates', [[TEMPLATES_TITLE, '/templates']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if ((route === '/features' || route === '/integrations') && SITE_URL) {
    const isFeatures = route === '/features';
    const title = isFeatures ? FEATURES_TITLE : INTEGRATIONS_TITLE;
    const pages = isFeatures ? FEATURE_BY_ROUTE : INTEGRATION_BY_ROUTE;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute(route)}#collection`,
          name: title,
          description: isFeatures ? FEATURES_DESCRIPTION : INTEGRATIONS_DESCRIPTION,
          url: absolute(route),
          dateModified: [...pages.values()]
            .map((page) => page.updatedOn)
            .sort()
            .at(-1),
          publisher: { '@id': `${SITE_URL}/#org` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: [...pages].map(([path, page], index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: page.title,
              url: absolute(path),
            })),
          },
        },
        breadcrumbs(route, [[title, route]]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/articles' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute('/articles')}#collection`,
          name: ARTICLES_TITLE,
          description: ARTICLES_DESCRIPTION,
          url: absolute('/articles'),
          dateModified: ARTICLES.map((article) => article.updatedOn)
            .sort()
            .at(-1),
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        breadcrumbs('/articles', [[ARTICLES_TITLE, '/articles']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/solutions' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute('/solutions')}#collection`,
          name: SOLUTIONS_TITLE,
          description: SOLUTIONS_DESCRIPTION,
          url: absolute('/solutions'),
          dateModified: SOLUTIONS.map((solution) => solution.updatedOn)
            .sort()
            .at(-1),
          publisher: { '@id': `${SITE_URL}/#org` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: SOLUTIONS.map((solution, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: solution.title,
              url: absolute(`/solutions/${solution.slug}`),
            })),
          },
        },
        breadcrumbs('/solutions', [[SOLUTIONS_TITLE, '/solutions']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/research' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute('/research')}#collection`,
          name: RESEARCH_TITLE,
          description: RESEARCH_DESCRIPTION,
          url: absolute('/research'),
          dateModified: RESEARCH_PUBLICATIONS.map((publication) => publication.publishedOn)
            .sort()
            .at(-1),
          publisher: { '@id': `${SITE_URL}/#org` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: RESEARCH_PUBLICATIONS.map((publication, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: publication.title,
              url: absolute(`/research/${publication.slug}`),
            })),
          },
        },
        breadcrumbs('/research', [[RESEARCH_TITLE, '/research']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/docs' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute('/docs')}#collection`,
          name: 'Documentation',
          description: DOCS_DESCRIPTION,
          url: absolute('/docs'),
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        breadcrumbs('/docs', [['Documentation', '/docs']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/will-it-run' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        toolApp(
          '/will-it-run',
          'Will it run here?',
          'Check whether a public GitHub repo can run on Gregale before signing up. Find step-by-step deployment guides and runnable examples for your stack.',
          [
            'Detects runtime, framework, ports, and dependencies from a public GitHub repo',
            'Lists pre-deploy warnings and required environment variables',
            'Estimates monthly plan fit and points to matching starter templates',
          ]
        ),
        breadcrumbs('/will-it-run', [['Will it run here?', '/will-it-run']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/deploy' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        toolApp(
          '/deploy',
          'Deploy on Gregale',
          'Deploy any public GitHub repository or a Gregale starter template in one click. Node, Python, Go, Rust and Dockerfile apps get a live URL.',
          [
            'One-click deploy link for any public GitHub repository',
            'Generates a Deploy on Gregale README badge in Markdown',
            'Provides the matching gregale CLI deploy command',
          ]
        ),
        breadcrumbs('/deploy', [['Deploy on Gregale', '/deploy']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === TOOLS_HUB_ROUTE && SITE_URL) {
    const tools = [
      [CRON_TOOL_NAME, CRON_TOOL_ROUTE],
      [WEBHOOK_TESTER_NAME, WEBHOOK_TESTER_ROUTE],
      [JWT_DECODER_NAME, JWT_DECODER_ROUTE],
      [CURL_CONVERTER_NAME, CURL_CONVERTER_ROUTE],
    ];
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${absolute(TOOLS_HUB_ROUTE)}#collection`,
          name: TOOLS_HUB_TITLE,
          description: TOOLS_HUB_DESCRIPTION,
          url: absolute(TOOLS_HUB_ROUTE),
          publisher: { '@id': `${SITE_URL}/#org` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: tools.map(([name, path], index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name,
              url: absolute(path),
            })),
          },
        },
        breadcrumbs(TOOLS_HUB_ROUTE, [[TOOLS_HUB_TITLE, TOOLS_HUB_ROUTE]]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (route === '/status' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${absolute('/status')}#page`,
          name: 'System Status & Uptime',
          description:
            'Current Gregale platform status for each service, upcoming maintenance windows, and past incidents with their full timelines.',
          url: absolute('/status'),
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        breadcrumbs('/status', [['Status', '/status']]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  // Keeps a non-indexable page out of results without hiding it from the
  // unfurler, which ignores robots meta.
  if (!INDEXABLE.includes(route)) {
    perRoute.push('<meta name="robots" content="noindex, follow" />');
  }
  // Only Google reads this name, so every other crawler still indexes the page.
  if (GOOGLE_HIDDEN_ROUTES.has(route)) {
    perRoute.push('<meta name="googlebot" content="noindex" />');
  }

  // The About page: the founders as Person nodes, so the article bylines and
  // the organisation's founder field resolve to a real page about them.
  if (route === ABOUT_ROUTE && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'AboutPage',
          '@id': `${absolute(route)}#page`,
          url: absolute(route),
          name: ABOUT_TITLE,
          description: ABOUT_DESCRIPTION,
          about: { '@id': `${SITE_URL}/#org` },
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        ...founderPersons(SITE_URL),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }

  // Structured data, home page only: who the organisation is, what the
  // software is, and that this site is its home. Serialised with `<`
  // escaped so page content can never break out of the script element.
  if (route === '/' && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        orgEntity(true),
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#site`,
          name: 'Gregale',
          url: `${SITE_URL}/`,
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        {
          '@type': 'SoftwareApplication',
          '@id': `${SITE_URL}/#software`,
          publisher: { '@id': `${SITE_URL}/#org` },
          name: 'Gregale',
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Linux',
          url: `${SITE_URL}/`,
          description:
            'Deploy APIs, jobs, Postgres and MCP servers in one command. Each app gets a ' +
            'Firecracker microVM; canary releases roll back on errors. Built for coding agents.',
          softwareHelp: `${SITE_URL}/docs`,
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: PLAN_CATALOG.currency,
            lowPrice: Math.min(...PLAN_CATALOG.plans.map((p) => p.monthly)),
            highPrice: Math.max(...PLAN_CATALOG.plans.map((p) => p.monthly)),
            offerCount: PLAN_CATALOG.plans.length,
            url: absolute(PRICING_ROUTE),
          },
          featureList: [
            'Firecracker microVM isolation per app',
            'Automatic 1% to 100% canary releases with 5xx rollback',
            'Sub-2-second between-request idle pause billing with memory snapshot wake',
            'Managed PostgreSQL with restore to any second of the last 7 days into a separate copy',
            'Redis-compatible cache, S3-compatible object storage and a Postgres Data API',
            'Scoped AI coding agent keys with human approval gates, dry-run cost previews and 7-day non-code undo',
            'Scale-to-zero WebSockets and SSE via Managed Realtime heartbeat offload',
            'Pre-wake Edge WAF, proof-of-work bot challenge and hard monthly spend caps',
            'Deploy scans for live credentials and known vulnerabilities, and a default SSRF egress denylist',
            'Remote MCP servers over Streamable HTTP in Node.js, Python and Go',
            'Per-PR preview environments, error tracking by release, feature flags and scenario tests',
          ],
        },
        // The "A few practical questions" cards, from the same strings.
        { ...faqJsonLd(LANDING_FAQ), '@id': `${SITE_URL}/#faq` },
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  // Pricing: one Offer per plan and the page's questions, both read from
  // the generated catalog the page itself renders.
  if (route === PRICING_ROUTE && SITE_URL) {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        pricingJsonLd(PLAN_CATALOG, SITE_URL),
        { ...faqJsonLd(pricingFaq(PLAN_CATALOG)), '@id': `${SITE_URL}/pricing#faq` },
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  // Comparison pages: their questions, from the same module the page renders.
  const comparison = COMPARISONS.get(route);
  if (comparison && SITE_URL) {
    const description = dedupe(meta).find((tag) => tag.name === 'description')?.content;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          '@id': `${absolute(route)}#article`,
          headline: `Gregale vs ${comparison.competitor}`,
          description: description ?? comparison.summary,
          datePublished: comparison.publishedOn ?? COMPARISONS_CHECKED,
          dateModified: comparison.checkedOn ?? COMPARISONS_CHECKED,
          mainEntityOfPage: absolute(route),
          ...(OG_IMAGE_URL ? { image: OG_IMAGE_URL } : {}),
          author: { '@id': `${SITE_URL}/#org` },
          publisher: { '@id': `${SITE_URL}/#org` },
        },
        { ...faqJsonLd(comparison.faq), '@id': `${SITE_URL}${route}#faq` },
        // There is no /vs hub page, so the trail is Home › this comparison.
        breadcrumbs(route, [[`Gregale vs ${comparison.competitor}`, route]]),
        orgEntity(false),
      ],
    };
    perRoute.push(
      `<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
    );
  }
  if (perRoute.length) {
    doc = doc.replace('</head>', () => `  ${perRoute.join('\n    ')}\n  </head>`);
  }

  // `HeadContent` renders its tags as real elements wherever it sits in the
  // tree, so `renderToString` emits them inline at the top of #root. They are
  // already hoisted into <head> above, and a second <title> in the body is
  // exactly what an SEO audit flags — so drop the inline copies.
  //
  // React resolves head tags in <head> when it hydrates the public pages.
  // `src/prerender.test.ts` asserts the body stays clean.
  //
  // React 19 also hoists <link rel="preload"> the same way, and those emit
  // before the title on the landing page — so the run has to be matched as a
  // whole. The preloads are worth keeping, just in <head> where they can
  // actually start a fetch early, so they are moved rather than dropped.
  const bodyHead = /^(?:<title>[\s\S]*?<\/title>|<meta\b[^>]*?\/?>|<link\b[^>]*?\/?>)+/;

  const rootDiv = '<div id="root"></div>';
  if (!doc.includes(rootDiv)) {
    throw new Error('Could not find the #root mount point in dist/index.html');
  }
  // Keep the hoisted <link>s (preloads), drop the title/meta — those are
  // already resolved into <head> above, from the router's own state.
  const hoisted = html.match(bodyHead)?.[0] ?? '';
  const links = hoisted.match(/<link\b[^>]*?\/?>/g)?.join('\n    ') ?? '';
  if (links) doc = doc.replace('</head>', () => `  ${links}\n  </head>`);

  // Cloudflare's Email Address Obfuscation rewrites every address in served
  // HTML into a /cdn-cgi/l/email-protection link, which crawlers see as a 404
  // (136 docs pages in the 2026-12-06 Ahrefs audit). The addresses on this site
  // are public support and security contacts, so the page body opts out.
  // Use a callback so dollar tokens in rendered snippets stay literal.
  doc = doc.replace(
    rootDiv,
    () => `<!--email_off--><div id="root">${html.replace(bodyHead, '')}</div><!--/email_off-->`
  );

  const outFile =
    route === '/'
      ? TEMPLATE
      : route === NOT_FOUND_ROUTE
        ? join(DIST, '404.html')
        : incidentShell
          ? join(DIST, 'status', 'incidents', 'index.html')
          : join(DIST, route, 'index.html');
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, doc);
  pageHashes.set(route, contentHash(doc));

  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  console.log(`  prerendered ${route.padEnd(9)} ${text.length} chars of text`);
  written++;
}

/* ------------------------------------------------------------------ *
 * robots.txt and sitemap.xml
 *
 * Generated here rather than committed to `public/`, so the route list has
 * one source of truth: adding a route to ROUTES above cannot leave the
 * sitemap stale.
 * ------------------------------------------------------------------ */

// Named crawler groups take precedence over the wildcard, so apply the
// private-route exclusions to each group. GPTBot has its own training policy.
const robots = [
  ...[
    'OAI-SearchBot',
    'GPTBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'Claude-User',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot-Extended',
    '*',
  ].flatMap((agent) => [
    `User-agent: ${agent}`,
    'Disallow: /dashboard',
    'Disallow: /onboarding',
    'Disallow: /invite',
    'Allow: /',
    '',
  ]),
  ...(SITE_URL ? [`Sitemap: ${SITE_URL}/sitemap.xml`] : []),
  '',
].join('\n');

writeFileSync(join(DIST, 'robots.txt'), robots);
console.log('  wrote robots.txt');

/**
 * Modification dates for routes that are not docs pages (those come from Git
 * in sitemap.mjs): the dates the registries already state, so the sitemap
 * cannot claim a change the page does not show.
 */
const latest = (dates) => dates.reduce((a, b) => (a > b ? a : b));
const PAGE_DATES = new Map([
  ...[...SOLUTION_BY_ROUTE].map(([route, solution]) => [route, solution.updatedOn]),
  ['/solutions', latest(SOLUTIONS.map((solution) => solution.updatedOn))],
  ...[...ARTICLE_BY_ROUTE].map(([route, article]) => [route, article.updatedOn]),
  ['/articles', latest(ARTICLES.map((article) => article.updatedOn))],
  ...[...FEATURE_BY_ROUTE].map(([route, feature]) => [route, feature.updatedOn]),
  ['/features', latest(FEATURES.map((feature) => feature.updatedOn))],
  ['/integrations', latest(INTEGRATIONS.map((guide) => guide.updatedOn))],
  ...INTEGRATIONS.map(({ path, updatedOn }) => [path, updatedOn]),
  ['/templates', latest(PUBLIC_TEMPLATES.map((template) => template.updatedOn))],
  ...[...RESEARCH_BY_ROUTE].map(([route, publication]) => [route, publication.publishedOn]),
  ['/research', latest(RESEARCH_PUBLICATIONS.map((publication) => publication.publishedOn))],
  ...[...COMPARISONS].map(([route, page]) => [route, page.checkedOn ?? COMPARISONS_CHECKED]),
  [
    TOOLS_HUB_ROUTE,
    latest([
      CRON_PAGES_UPDATED,
      WEBHOOK_TESTER_UPDATED,
      JWT_DECODER_UPDATED,
      CURL_CONVERTER_UPDATED,
    ]),
  ],
  ...CRON_ROUTES.map((route) => [route, CRON_PAGES_UPDATED]),
  [WEBHOOK_TESTER_ROUTE, WEBHOOK_TESTER_UPDATED],
  [JWT_DECODER_ROUTE, JWT_DECODER_UPDATED],
  [CURL_CONVERTER_ROUTE, CURL_CONVERTER_UPDATED],
  ...CURL_LANGUAGE_PAGES.map((page) => [curlLanguageRoute(page), page.updatedOn]),
  ...(API_MODIFIED ? API_ROUTES.map((route) => [route, API_MODIFIED]) : []),
]);

// The pricing page can change independently of the plan limits.
const pricingModified = [
  DOCS_DATES.get(PLAN_DOC_ROUTE),
  fileLastModified('src/routes/pricing.tsx'),
  fileLastModified('src/lib/compute-estimates.ts'),
  fileLastModified('src/lib/faq.ts'),
]
  .filter(Boolean)
  .sort()
  .at(-1);
if (pricingModified) PAGE_DATES.set(PRICING_ROUTE, pricingModified);

if (SITE_URL) {
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    sitemapXml(SITE_URL, INDEXABLE, {
      dates: PAGE_DATES,
      docDates: DOCS_DATES,
    })
  );
  console.log(`  wrote sitemap.xml (${INDEXABLE.length} urls)`);
} else {
  console.log('  skipped sitemap.xml and canonical tags — set SITE_URL to emit them');
}

const pricing = {
  source: absolute(PLAN_DOC_ROUTE),
  billingInterval: 'month',
  computeEstimate: {
    ...freeApiExamples(PLAN_CATALOG.plans[0]),
    measurementSource: absolute(`/research/${FASTAPI_COST_SLUG}`),
  },
  pricesExcludeTax: true,
  currency: PLAN_CATALOG.currency,
  plans: PLAN_CATALOG.plans.map((plan) => ({
    ...plan,
    computeOverage:
      plan.name === 'Free'
        ? { policy: 'hard-cap' }
        : {
            policy: 'metered',
            pricePerGbRamHour: PLAN_CATALOG.overagePerGbHour,
            subjectToSpendCap: true,
          },
  })),
};
writeFileSync(join(DIST, PRICING_FEED), JSON.stringify(pricing, null, 2) + '\n');
console.log('  wrote pricing.json');

// The interactive comparison and the two downloadable formats use the same measurements.
const { runtimeTimings } = await import('../src/lib/runtime-timings.ts');
const timingBase = join(DIST, 'examples', 'runtime-latency');
writeFileSync(timingBase + '.json', JSON.stringify(runtimeTimings, null, 2) + '\n');
const timingKeys = Object.keys(runtimeTimings.rows[0]);
const timingCsv = [
  ['measuredOn', 'memoryMb', 'statistic', 'coldBootSamplesPerApp', ...timingKeys],
  ...runtimeTimings.rows.map((row) => [
    runtimeTimings.measuredOn,
    runtimeTimings.memoryMb,
    runtimeTimings.statistic,
    runtimeTimings.coldBootSamplesPerApp,
    ...timingKeys.map((key) => row[key]),
  ]),
].map((fields) =>
  fields
    .map((value) => (typeof value === 'string' ? '"' + value.replaceAll('"', '""') + '"' : value))
    .join(',')
);
writeFileSync(timingBase + '.csv', timingCsv.join('\r\n') + '\r\n');

writeFileSync(join(DIST, 'openapi.yaml'), OPENAPI_YAML);
writeFileSync(join(DIST, 'openapi.json'), JSON.stringify(OPENAPI_DOC, null, 2) + '\n');
console.log('  wrote openapi.yaml and openapi.json');

const mcpServerCard = {
  serverInfo: {
    name: 'gregale',
    title: 'Gregale',
    description:
      'Deploy, inspect, scale, and roll back backend apps and managed PostgreSQL on Gregale from MCP clients.',
  },
  transport: {
    type: 'streamable-http',
    endpoint: 'https://api.gregale.dev/mcp',
  },
  authentication: {
    required: true,
    schemes: ['oauth2'],
    oauthProtectedResource: 'https://api.gregale.dev/.well-known/oauth-protected-resource/mcp',
    oauthAuthorizationServer: 'https://api.gregale.dev/.well-known/oauth-authorization-server/mcp',
  },
  documentationUrl: `${SITE_URL || 'https://gregale.dev'}/docs/agents`,
  websiteUrl: `${SITE_URL || 'https://gregale.dev'}/`,
};
mkdirSync(join(DIST, '.well-known', 'mcp'), { recursive: true });
writeFileSync(
  join(DIST, '.well-known', 'mcp', 'server-card.json'),
  JSON.stringify(mcpServerCard, null, 2) + '\n'
);
console.log('  wrote .well-known/mcp/server-card.json');

/* ------------------------------------------------------------------ *
 * llms.txt, llms-full.txt and a Markdown copy of every docs page
 *
 * For coding agents, which read Markdown far better than a rendered SPA.
 * Built from the same manifest as the docs routes; see src/lib/agent-docs.ts.
 * ------------------------------------------------------------------ */

const {
  aboutPage,
  absoluteLinks,
  articlesIndexPage,
  comparisonPage,
  docsIndexPage,
  featuresIndexPage,
  homePage,
  integrationPage,
  integrationsIndexPage,
  llmsBenchmarks,
  llmsFull,
  llmsIndex,
  llmsSmall,
  markdownPage,
  pricingPage,
  researchIndexPage,
  solutionsIndexPage,
  templatesIndexPage,
  toolsIndexPage,
} = await import('../src/lib/agent-docs.ts');
const llmsIntro = readFileSync(join('content', 'llms-intro.md'), 'utf8');
const pagesBySlug = new Map();
const markdownPages = DOC_ENTRIES.map((entry) => {
  const page = markdownPage(
    entry,
    readFileSync(join('content', 'docs', `${entry.slug}.md`), 'utf8'),
    SITE_URL
  );
  writeFileSync(join(DIST, 'docs', `${entry.slug}.md`), page);
  pagesBySlug.set(entry.slug, page);
  return page;
});
writeFileSync(join(DIST, 'llms.txt'), llmsIndex(llmsIntro, SITE_URL, [...COMPARISONS.values()]));
const researchPages = [...RESEARCH_BY_ROUTE].map(([route, publication]) => {
  const path = `research/${publication.slug}.md`;
  const body = readFileSync(join('content', path), 'utf8');
  const page = [
    `# ${publication.title}`,
    `Gregale Engineering · Published ${publication.publishedOn} · Measured ${publication.measuredOn}`,
    publication.summary,
    absoluteLinks(body, path, SITE_URL).trim(),
    `Canonical URL: ${absolute(route)}`,
    '',
  ].join('\n\n');
  writeFileSync(join(DIST, path), page);
  return page;
});

const latencyPages = [];
const articlePages = [...ARTICLE_BY_ROUTE].map(([route, entry]) => {
  const path = `articles/${entry.slug}.md`;
  const body = readFileSync(join('content', path), 'utf8');
  const faq = entry.faq.map((item) => `### ${item.question}\n\n${item.answer}`).join('\n\n');
  const page = [
    `# ${entry.title}`,
    `Gregale · Updated ${entry.updatedOn}`,
    entry.summary,
    absoluteLinks(body, path, SITE_URL).trim(),
    `## Questions\n\n${faq}`,
    `Canonical URL: ${absolute(route)}`,
    '',
  ].join('\n\n');
  writeFileSync(join(DIST, path), page);
  if (
    route === '/articles/scale-to-zero-without-cold-starts' ||
    route === '/articles/cold-start-times-by-language'
  ) {
    latencyPages.push(page);
  }
  return page;
});

const comparisonPages = [...COMPARISONS].map(([route, comparison]) => {
  const page = comparisonPage(comparison, comparison.checkedOn ?? COMPARISONS_CHECKED, SITE_URL);
  writeFileSync(join(DIST, `${route.slice(1)}.md`), page);
  return page;
});

const featurePages = [...FEATURE_BY_ROUTE].map(([route, feature]) => {
  const page = featureMarkdown(feature, SITE_URL);
  writeFileSync(join(DIST, `${route.slice(1)}.md`), page);
  return page;
});

const solutionPages = [...SOLUTION_BY_ROUTE].map(([route, entry]) => {
  const path = `solutions/${entry.slug}.md`;
  const page = solutionMarkdown(entry, ARTICLE_BY_SLUG, SITE_URL, PLAN_CATALOG);
  mkdirSync(dirname(join(DIST, path)), { recursive: true });
  writeFileSync(join(DIST, path), page);
  return page;
});

const sitePages = new Map([
  ['/', homePage(llmsIntro, LANDING_FAQ, SITE_URL)],
  [
    PRICING_ROUTE,
    pricingPage(PLAN_CATALOG, pricingDescription(PLAN_CATALOG), pricingFaq(PLAN_CATALOG), SITE_URL),
  ],
  ['/docs', docsIndexPage(SITE_URL)],
  ['/solutions', solutionsIndexPage(SITE_URL)],
  ['/articles', articlesIndexPage(SITE_URL)],
  ['/features', featuresIndexPage(SITE_URL)],
  ['/integrations', integrationsIndexPage(SITE_URL)],
  ...INTEGRATIONS.map((guide) => [guide.path, integrationPage(guide, SITE_URL)]),
  ['/templates', templatesIndexPage(SITE_URL)],
  ['/research', researchIndexPage(SITE_URL)],
  ['/about', aboutPage(SITE_URL)],
  [TOOLS_HUB_ROUTE, toolsIndexPage(SITE_URL)],
]);
for (const [route, path] of SITE_MARKDOWN) writeFileSync(join(DIST, path), sitePages.get(route));

writeFileSync(
  join(DIST, ATOM_FEED),
  atomFeed({
    siteUrl: SITE_URL,
    path: ATOM_FEED,
    title: ATOM_FEED_TITLE,
    entries: [
      ...[...ARTICLE_BY_ROUTE].map(([route, article]) => ({
        route,
        title: article.title,
        summary: article.summary,
        published: article.publishedOn,
        updated: article.updatedOn,
      })),
      ...[...RESEARCH_BY_ROUTE].map(([route, publication]) => ({
        route,
        title: publication.title,
        summary: publication.summary,
        published: publication.publishedOn,
        updated: publication.publishedOn,
      })),
    ],
  })
);
console.log('  wrote feed.xml');

// Package the published inputs, with a directory prefix so the archive
// can be extracted anywhere without overwriting unrelated files.
const uptimeFiles = [
  'README.md',
  'analyze.py',
  'run.py',
  'meter.py',
  'compute.svg',
  'fixture/gregale.yaml',
  'fixture/main.py',
  'fixture/requirements.txt',
  'capture/start.txt',
  'capture/traffic.csv',
  'capture/ledger-1.json',
  'capture/ledger-2.json',
  'capture/ledger-3.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', UPTIME_PROBES_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...uptimeFiles.map((file) => join(UPTIME_PROBES_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const fastapiReproductionFiles = [
  'README.md',
  'analyze.py',
  'run.py',
  'traffic.csv',
  'ledger.json',
  'states.csv',
  'pricing.json',
  'summary.json',
  'fixture/.python-version',
  'fixture/gregale.yaml',
  'fixture/main.py',
  'fixture/requirements.txt',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', FASTAPI_COST_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...fastapiReproductionFiles.map((file) => join(FASTAPI_COST_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const snapshotRestoreReproductionFiles = ['README.md', 'analyze.py', 'samples.csv', 'summary.json'];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', SNAPSHOT_RESTORE_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...snapshotRestoreReproductionFiles.map((file) => join(SNAPSHOT_RESTORE_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const paasCostModelReproductionFiles = [
  'README.md',
  'analyze.py',
  'vendors.json',
  'scenarios.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', PAAS_COST_MODEL_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...paasCostModelReproductionFiles.map((file) => join(PAAS_COST_MODEL_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const agentGuardrailsReproductionFiles = [
  'README.md',
  'analyze.py',
  'criteria.json',
  'vendors.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', AGENT_GUARDRAILS_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...agentGuardrailsReproductionFiles.map((file) => join(AGENT_GUARDRAILS_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const rollbackRecoveryReproductionFiles = [
  'README.md',
  'analyze.py',
  'criteria.json',
  'vendors.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', ROLLBACK_RECOVERY_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...rollbackRecoveryReproductionFiles.map((file) => join(ROLLBACK_RECOVERY_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const websocketIdleCostReproductionFiles = [
  'README.md',
  'analyze.py',
  'scenarios.json',
  'vendors.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', WEBSOCKET_IDLE_COST_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...websocketIdleCostReproductionFiles.map((file) => join(WEBSOCKET_IDLE_COST_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

const mcpHostingMatrixReproductionFiles = [
  'README.md',
  'analyze.py',
  'criteria.json',
  'vendors.json',
  'summary.json',
];
execFileSync(
  'tar',
  [
    '--format=ustar',
    '-czf',
    join(DIST, 'research', MCP_HOSTING_MATRIX_SLUG, 'reproduction.tar.gz'),
    '-C',
    join(DIST, 'research'),
    ...mcpHostingMatrixReproductionFiles.map((file) => join(MCP_HOSTING_MATRIX_SLUG, file)),
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } }
);

writeFileSync(
  join(DIST, 'llms-full.txt'),
  llmsFull(llmsIntro, [
    ...markdownPages,
    ...featurePages,
    ...INTEGRATION_ROUTES.map((path) => sitePages.get(path)),
    ...solutionPages,
    ...researchPages,
    ...articlePages,
    ...comparisonPages,
  ])
);
writeFileSync(join(DIST, 'llms-small.txt'), llmsSmall(llmsIntro, pagesBySlug));
writeFileSync(
  join(DIST, 'llms-benchmarks.txt'),
  llmsBenchmarks(
    llmsIntro,
    sitePages.get(PRICING_ROUTE),
    [...researchPages, ...latencyPages],
    comparisonPages
  )
);
console.log(
  `  wrote llms.txt, llms-full.txt, llms-small.txt, llms-benchmarks.txt and ${markdownPages.length + featurePages.length + solutionPages.length + researchPages.length + articlePages.length + comparisonPages.length + sitePages.size} Markdown pages`
);

if (productionSite && process.env.INDEXNOW_KEY) {
  writeIndexNowKey(DIST, process.env.INDEXNOW_KEY);
  console.log('  wrote IndexNow key file');
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (/^[a-f0-9]{40}$/.test(commit ?? '')) {
    const paths = [
      '/',
      PRICING_ROUTE,
      '/templates',
      '/deploy',
      ABOUT_ROUTE,
      '/will-it-run',
      TOOLS_HUB_ROUTE,
      ...CRON_ROUTES,
      WEBHOOK_TESTER_ROUTE,
      JWT_DECODER_ROUTE,
      ...CURL_CONVERTER_ROUTES,
      ...FEATURE_ROUTES,
      ...INTEGRATION_ROUTES,
      ...SOLUTION_ROUTES,
      ...RESEARCH_ROUTES,
      ...ARTICLE_ROUTES,
      ...COMPARE_ROUTES,
      ...DOC_ROUTES,
    ];
    writeFileSync(
      join(DIST, 'indexnow-research.json'),
      JSON.stringify({
        commit,
        paths,
        hashes: Object.fromEntries(paths.map((path) => [path, pageHashes.get(path)])),
      }) + '\n',
      { flag: 'wx' }
    );
  }
}

// The SSR bundle is a build artifact, not something to deploy.
rmSync('dist-ssr', { recursive: true, force: true });

console.log(`prerendered ${written} routes`);
