import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEATURED_ARTICLE_SLUGS, LLMS_INDEX_MAX_BYTES } from './lib/agent-docs';
import { ARTICLES, ARTICLES_TITLE, latestArticles } from './lib/articles';
import { GOOGLE_HIDDEN_ARTICLES } from './lib/google-hidden-articles';
import { COMPARISON_SLUGS, COMPARISONS_CHECKED, comparisons } from './lib/compare';
import { CRON_PAGES } from './lib/cron-pages';
import { CURL_LANGUAGE_PAGES } from './lib/curl-converter';
import { parsePlanCatalog } from './lib/plan-catalog-parser';
import { FEATURES, FEATURES_TITLE } from './lib/features';
import { INTEGRATIONS } from './lib/integrations';
import { RESEARCH_PUBLICATIONS, RESEARCH_TITLE } from './lib/research';
import { SOLUTIONS, SOLUTIONS_TITLE } from './lib/solutions';

/**
 * Guards the prerendered output.
 *
 * These read `dist/`, so they only run after a build. Skipped otherwise
 * rather than failing, so `npm run test` on a clean checkout is still green.
 * CI builds *before* running `check` precisely so these do not skip there —
 * see the ordering note in .github/workflows/ci.yml.
 */

const PAGES = [
  {
    route: '/',
    file: 'dist/index.html',
    title: 'Gregale — Backend cloud for APIs, Postgres &amp; coding agents',
  },
  { route: '/login', file: 'dist/login/index.html', title: 'Sign in · Gregale' },
  { route: '/signup', file: 'dist/signup/index.html', title: 'Create account · Gregale' },
  {
    route: '/status',
    file: 'dist/status/index.html',
    title: 'System Status &amp; Uptime · Gregale',
  },
  {
    route: '/pricing',
    file: 'dist/pricing/index.html',
    title: 'Gregale Pricing: Hobby, Pro &amp; Scale Plans for Teams',
  },
  {
    route: '/status/incidents/:id',
    file: 'dist/status/incidents/index.html',
    title: 'Status event · Gregale',
  },
];

const built = existsSync('dist/index.html');
const describeBuilt = built ? describe : describe.skip;

describeBuilt('prerendered pages', () => {
  it('preserves literal replacement tokens in rendered Bash snippets', () => {
    const html = readFileSync('dist/articles/preview-environments/index.html', 'utf8');
    const code = [...html.matchAll(/<pre\b[^>]*>[\s\S]*?<\/pre>/g)].find(([block]) =>
      block.includes('app_report_matches')
    )?.[0];
    expect(code).toBeDefined();
    expect(code).toContain('^[0-9a-f]{40}$&quot;');
    expect(code).not.toContain('<div id="root"></div>');
    expect(html.match(/id="root"/g)).toHaveLength(1);
  });

  it('gives /pricing one Offer per plan and its FAQ as structured data', () => {
    const html = readFileSync('dist/pricing/index.html', 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    expect(json).toBeDefined();
    const graph = JSON.parse(json!)['@graph'] as { '@type': string; offers?: unknown[] }[];
    expect(graph.map((node) => node['@type'])).toEqual([
      'SoftwareApplication',
      'FAQPage',
      'Organization',
    ]);
    expect(graph[0].offers?.length).toBeGreaterThan(0);
  });

  it('keeps every page description within a search snippet', () => {
    // Bing Webmaster Tools reports a description outside 25–160 characters
    // as an error on the page.
    const decode = (text: string) =>
      text
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
    const outside: string[] = [];
    const files = readdirSync('dist', { recursive: true, encoding: 'utf8' });
    for (const file of files.filter((name) => name.endsWith('index.html'))) {
      const html = readFileSync(`dist/${file}`, 'utf8');
      const content = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
      if (content === undefined) continue;
      const length = decode(content).length;
      if (length < 25 || length > 160) outside.push(`${file}: ${length}`);
    }
    expect(outside).toEqual([]);
  });

  it('links the DPA to the legal pages on the current origin', () => {
    const html = readFileSync('dist/docs/dpa/index.html', 'utf8');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/docs/subprocessors"');
  });

  for (const page of PAGES) {
    describe(page.route, () => {
      const html = built ? readFileSync(page.file, 'utf8') : '';
      const head = html.slice(0, html.indexOf('</head>'));
      const body = html.slice(html.indexOf('<body'));

      it('exists as its own document', () => {
        expect(existsSync(page.file)).toBe(true);
      });

      it('carries its own title, in the head', () => {
        expect(head).toContain(`<title>${page.title}</title>`);
      });

      it('has exactly one title — a second is an SEO smell and ambiguous', () => {
        expect(html.match(/<title>/g)).toHaveLength(1);
      });

      it('leaves no metadata stranded in the body, where unfurlers miss it', () => {
        expect(body).not.toContain('<title>');
        expect(body).not.toMatch(/<meta\s+property="og:/);
      });

      it('restates og:title to match the page', () => {
        expect(head).toContain(`<meta property="og:title" content="${page.title}" />`);
        expect(head.match(/property="og:title"/g)).toHaveLength(1);
      });

      it('carries exactly one description', () => {
        expect(head.match(/name="description"/g)).toHaveLength(1);
      });

      it('ships real markup, not an empty mount point', () => {
        // The whole point: a consumer that runs no JS still gets content.
        expect(html).not.toContain('<div id="root"></div>');
        const text = body
          .replace(/<script[\s\S]*?<\/script>/g, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        expect(text.length).toBeGreaterThan(100);
      });

      it('still loads the app bundle, so the SPA takes over', () => {
        expect(html).toMatch(/<script[^>]+type="module"[^>]+src="\/assets\/[^"]+\.js"/);
      });
    });
  }

  it('gives each route a distinct title', () => {
    const titles = PAGES.map(
      (p) => readFileSync(p.file, 'utf8').match(/<title>([^<]*)<\/title>/)![1]
    );
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('does not ship the SSR bundle', () => {
    expect(existsSync('dist-ssr')).toBe(false);
  });

  it('resolves links to sections in the rendered documentation', () => {
    const ids = new Map<string, Set<string>>();
    const links: { source: string; target: string; id: string }[] = [];
    for (const file of readdirSync('dist/docs').filter((file) => file.endsWith('.md'))) {
      const source = '/docs/' + file.slice(0, -3);
      const html = readFileSync(`dist${source}/index.html`, 'utf8');
      ids.set(source, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])));
      for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]*#[^"]+)"/g)) {
        const url = new URL(href, 'https://gregale.dev' + source);
        if (url.origin !== 'https://gregale.dev' || !url.pathname.startsWith('/docs/')) continue;
        links.push({ source, target: url.pathname, id: decodeURIComponent(url.hash.slice(1)) });
      }
    }
    expect(links.length).toBeGreaterThan(0);
    expect(links.filter(({ target, id }) => !ids.get(target)?.has(id))).toEqual([]);
  });

  it('advertises Markdown only for docs that have a built Markdown copy', () => {
    expect(readFileSync('dist/docs/deploy-fastapi/index.html', 'utf8')).toContain(
      '<link rel="alternate" type="text/markdown" href="/docs/deploy-fastapi.md" />'
    );
    expect(existsSync('dist/docs/deploy-fastapi.md')).toBe(true);
    expect(readFileSync('dist/docs/api/apps/index.html', 'utf8')).not.toContain(
      'type="text/markdown"'
    );
  });

  it.each([
    ['dist/index.html', '/index.md', 'https://gregale.dev/'],
    ['dist/pricing/index.html', '/pricing.md', 'https://gregale.dev/pricing'],
    ['dist/about/index.html', '/about.md', 'https://gregale.dev/about'],
    ['dist/tools/index.html', '/tools.md', 'https://gregale.dev/tools'],
    ['dist/solutions/index.html', '/solutions.md', 'https://gregale.dev/solutions'],
    ['dist/docs/index.html', '/docs.md', 'https://gregale.dev/docs'],
    ['dist/articles/index.html', '/articles.md', 'https://gregale.dev/articles'],
    ['dist/features/index.html', '/features.md', 'https://gregale.dev/features'],
    ['dist/integrations/index.html', '/integrations.md', 'https://gregale.dev/integrations'],
    ['dist/templates/index.html', '/templates.md', 'https://gregale.dev/templates'],
    ['dist/research/index.html', '/research.md', 'https://gregale.dev/research'],
  ])('publishes %s as Markdown at %s', (html, markdown, canonical) => {
    expect(readFileSync(html, 'utf8')).toContain(
      `<link rel="alternate" type="text/markdown" href="${markdown}" />`
    );
    const page = readFileSync(`dist${markdown}`, 'utf8');
    expect(page.startsWith('# ')).toBe(true);
    expect(page.trimEnd().endsWith(`Canonical URL: ${canonical}`)).toBe(true);
    const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
      routes: { src?: string; headers?: { Link?: string } }[];
    };
    const headers = routes.flatMap(({ src, headers }) =>
      src && headers?.Link && new RegExp(src).test(markdown)
        ? [markdown.replace(new RegExp(src), headers.Link)]
        : []
    );
    expect(headers).toEqual([`<${canonical}>; rel="canonical"`]);
  });

  it('publishes the research report, data, and citation metadata at stable URLs', () => {
    const route = '/research/firecracker-snapshot-restore-ssd-2026-09-09';
    const index = readFileSync('dist/research/index.html', 'utf8');
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const summary = JSON.parse(readFileSync(`dist${route}/summary.json`, 'utf8'));
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)?.[1];

    expect(index).toContain(`href="${route}"`);
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/research"');
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(report).toContain(summary.platform_ms.p95.toFixed(3) + ' ms');
    expect(summary).not.toHaveProperty('public_request_ms');
    expect(readFileSync(`dist${route}/samples.csv`, 'utf8')).not.toContain('public_request_us');
    const ldGraph = JSON.parse(json!)['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-11-24',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    for (const file of [
      'samples.csv',
      'summary.json',
      'analyze.py',
      'README.md',
      'reproduction.tar.gz',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-09-09',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/samples.csv`,
      ])
    );
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    const markdown = readFileSync(`dist${route}.md`, 'utf8');
    expect(markdown).toContain(`https://gregale.dev${route}/samples.csv`);
    for (const page of [index, report, markdown]) {
      expect(page).not.toMatch(/public request time|502\.180 ms/i);
    }
  });

  it('publishes the FastAPI cost study and links it from pricing and deployment docs', () => {
    const route = '/research/intermittent-fastapi-cost-2026-11-24';
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const summary = JSON.parse(readFileSync(`dist${route}/summary.json`, 'utf8'));

    for (const page of ['research', 'pricing', 'docs/deploy-fastapi']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/docs/deploy-fastapi.md', 'utf8')).toContain(
      `https://gregale.dev${route}`
    );
    expect(readFileSync('dist/docs/scale-to-zero.md', 'utf8')).toContain(
      'scheduler interval from `wake.boot_started` to `wake.boot_completed`'
    );
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(report).toContain(
      `${summary.burst_compute_reduction_percent.toFixed(1)}% less billable compute`
    );
    expect(report).toContain(summary.totals.spread.gb_ram_hours.toFixed(6));
    expect(report).toContain(summary.totals.burst.gb_ram_hours.toFixed(6));
    for (const file of [
      'reproduction.tar.gz',
      'traffic.csv',
      'ledger.json',
      'states.csv',
      'pricing.json',
      'summary.json',
      'run.py',
      'analyze.py',
      'fixture/main.py',
      'fixture/requirements.txt',
      'fixture/gregale.yaml',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }
    expect(existsSync(`dist${route}/README.md`)).toBe(true);
    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-11-24',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toContain(
      `https://gregale.dev${route}/reproduction.tar.gz`
    );
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes each article as answer-first HTML with matching FAQ data', () => {
    const cases = [
      {
        slug: 'canary-deploys',
        doc: 'rollouts',
        answer: 'every production release is a canary',
        modified: '2026-12-28',
      },
      {
        slug: 'microvm-isolation',
        doc: 'security',
        answer: 'in its own Firecracker microVM',
        modified: '2026-12-26',
      },
      {
        slug: 'preview-environments',
        doc: 'preview-environments',
        answer: 'automatically creates preview environments for eligible pull requests',
        modified: '2026-12-31',
      },
      {
        slug: 'mcp-server-hosting',
        doc: 'mcp-hosting',
        answer: 'To host an MCP server, run it as a web service',
        modified: '2026-12-24',
      },
      {
        slug: 'backend-without-devops',
        doc: 'getting-started',
        answer: 'A startup without a DevOps engineer should host its backend',
        modified: '2026-12-26',
      },
    ];
    for (const { slug, doc, answer, modified } of cases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
      const questions = faq.mainEntity.map((entry: { name: string }) => entry.name);

      expect(html).toContain(answer);
      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      expect(html).toContain(`type="text/markdown" href="${route}.md"`);
      expect(graph[0]).toMatchObject({
        '@type': 'Article',
        dateModified: modified ?? '2026-11-24',
      });
      expect(questions.length).toBeGreaterThan(0);
      for (const question of questions) expect(html).toContain(question.replaceAll("'", '&#x27;'));
      expect(JSON.stringify(faq)).not.toContain('`');
      for (const page of ['articles', `docs/${doc}`]) {
        expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
      }
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        `<loc>https://gregale.dev${route}</loc>`
      );
      expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
      expect(readFileSync(`dist${route}.md`, 'utf8')).toContain(questions[0]);
    }
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/articles"');
  });

  it('keeps platform comparisons, evidence links and FAQs available to readers and crawlers', () => {
    for (const { slug, modified, question, sources } of [
      {
        slug: 'rollback-code-and-database',
        modified: '2026-12-28',
        question: 'Can Heroku, Railway or Render restore Postgres with an app rollback?',
        sources: [
          'https://devcenter.heroku.com/articles/heroku-postgres-rollback',
          'https://docs.railway.com/deployments/deployment-actions',
          'https://docs.railway.com/volumes/point-in-time-recovery',
          'https://render.com/docs/rollbacks',
          'https://render.com/docs/postgresql-backups',
        ],
      },
      {
        slug: 'mcp-server-hosting',
        modified: '2026-12-24',
        question: 'Where do I enforce per-tool permissions for a remote MCP server?',
        sources: [
          'https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/',
          'https://www.prefect.io/fastmcp/gateway',
          'https://github.com/gregale-dev/mcp-server-node/blob/main/test/authorization-http.test.js',
        ],
      },
    ]) {
      const route = 'dist/articles/' + slug;
      const html = readFileSync(route + '/index.html', 'utf8');
      const md = readFileSync(route + '.md', 'utf8');
      const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: modified });
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
      expect(faq.mainEntity).toContainEqual(expect.objectContaining({ name: question }));
      expect(main).toContain(question);
      expect(md).toContain(question);
      for (const url of sources) {
        expect(main).toContain(`href="${url}"`);
        expect(md).toContain(url);
      }
    }
    const deploy = readFileSync(
      'dist/articles/hosting-mcp-server-deploy-logs-rollback/index.html',
      'utf8'
    );
    expect(deploy).toContain(
      'href="/articles/mcp-server-hosting#per-tool-permissions-for-a-remote-mcp-server"'
    );
  });

  it('links the PostgreSQL recovery measurements from the rollback and row recovery guides', () => {
    const route = '/articles/rollback-code-and-database';
    const anchor = 'what-happens-to-orders-after-a-postgresql-restore';
    const repo = 'https://github.com/gregale-dev/postgres-migration-rollback-demo';
    const html = readFileSync('dist' + route + '/index.html', 'utf8');
    const md = readFileSync('dist' + route + '.md', 'utf8');
    expect(html).toContain('id="' + anchor + '"');
    expect(html).toContain('href="#' + anchor + '"');
    expect(
      readFileSync(
        'dist/articles/undo-bad-delete-postgres-point-in-time-restore/index.html',
        'utf8'
      )
    ).toContain('href="' + route + '#' + anchor + '"');
    for (const content of [html, md]) {
      expect(content).toContain(repo + '/blob/main/recovery_demo.py');
      expect(content).toContain(repo + '/blob/main/recovery-result.json');
      expect(content).toContain('PostgreSQL 16.15');
      expect(content).toContain('side door');
      expect(content).toContain('750 cents');
    }
  });

  it('keeps the failed MCP release evidence in sync with the public guide', () => {
    const route = '/articles/mcp-server-hosting';
    const html = readFileSync('dist' + route + '/index.html', 'utf8');
    const md = readFileSync('dist' + route + '.md', 'utf8');
    const zip = '/examples/mcp-release-check.zip';
    const data = '/examples/mcp-release-check.json';
    const evidence = JSON.parse(readFileSync('dist' + data, 'utf8'));
    for (const anchor of [
      'per-tool-permissions-for-a-remote-mcp-server',
      'what-happens-if-a-new-release-cannot-list-its-tools',
    ]) {
      expect(html).toContain('id="' + anchor + '"');
      expect(html).toContain('href="#' + anchor + '"');
    }
    for (const source of ['deployment-health-checks', 'monitor-mcp-server-readiness-tool-drift']) {
      expect(readFileSync('dist/articles/' + source + '/index.html', 'utf8')).toContain(
        'href="' + route + '#what-happens-if-a-new-release-cannot-list-its-tools"'
      );
    }
    expect(evidence.samples.length).toBeGreaterThan(4);
    for (const pair of evidence.samples) {
      expect(pair.list.value).toBe('add,greet,stream_demo');
      expect(pair.greet.value).toBe('Hello, sample!');
    }
    expect(evidence.promoted).toBe(false);
    expect(evidence.trafficPercent).toEqual({ baseline: 100, candidate: 0 });
    for (const content of [html, md]) {
      expect(content).toContain(zip);
      expect(content).toContain(data);
      expect(content).toContain(evidence.samples.length * 2 + ' requests');
      expect(content).toContain('math:write');
    }
    expect(readFileSync('dist' + zip)).toEqual(readFileSync('public' + zip));
  });

  it('adds the hosted cohort test to the canonical canary guide', () => {
    const route = '/articles/canary-deploys';
    const zip = '/examples/sticky-canary-cohorts.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('keep-users-on-the-same-version-during-a-canary-deploy');
    expect(html).toContain('25% and 60%');
    expect(html).toContain('no sampled key switched at a fixed split');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
  });

  it('adds the tested replay walkthrough to the canonical batch jobs guide', () => {
    const route = '/articles/batch-jobs-fan-out-retry-failed-inputs';
    const zip = '/examples/replay-failed-batch-tasks.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('try-it-replay-one-failed-input');
    expect(html).toContain('The two successful inputs did not appear in the recovery run');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
    expect(sitemap).not.toContain('/articles/replay-failed-batch-tasks');
  });

  it('publishes the live CPU cap guide and exact starter', () => {
    const route = '/articles/change-app-cpu-limit-without-redeploy';
    const zip = '/examples/change-live-cpu-limit.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('0.948 s');
    expect(html).toContain('process marker stayed unchanged');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/docs/scaling-policy/index.html', 'utf8')).toContain(
      `href="${route}"`
    );
  });

  it('publishes the selective monorepo deploy guide and exact starter', () => {
    const route = '/articles/deploy-only-changed-monorepo-services';
    const zip = '/examples/deploy-only-changed-monorepo-services.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('shared-v2');
    expect(html).toContain('deployment history stayed unchanged');
    expect(html).toContain('second, fresh copy');
    expect(html).toContain('outside the uploaded worktree');
    expect(html).toContain('not a fourth hosted test');
    expect(html).toMatch(
      /<tr>(?:(?!<\/tr>)[\s\S])*Both services, even if only the frontend Dockerfile copies it<\/td><\/tr>/
    );
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/docs/multi-service/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the error-log alert guide and its runnable starter', () => {
    const route = '/articles/alert-on-application-error-logs';
    const zip = '/examples/alert-on-application-error-logs.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('log_error_lines');
    expect(html).toContain('alert.fired');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/docs/alerts/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the cron overlap guide and its runnable starter', () => {
    const route = '/articles/prevent-overlapping-cron-jobs';
    const zip = '/examples/prevent-overlapping-cron-jobs.zip';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('skipped_overlap');
    expect(html).toContain('plan-window.py');
    expect(html).toContain('not automatic expiry');
    expect(html).toContain('already dispatched HTTP cron');
    expect(html).toContain('independent producer');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/docs/crons/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the deployment cancellation answer and runnable starter', () => {
    const route = '/articles/cancel-stuck-deployment';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('cancel the');
    expect(html).toContain('candidate deployment ID');
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('FAQPage');
    const zip = '/examples/cancel-stuck-deployment.zip';
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the deployment recovery answer and runnable starter', () => {
    const route = '/articles/resume-deployment-after-cli-timeout';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toMatch(/If your <strong\b[^>]*>deploy command timed out<\/strong>/);
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('Does a CLI deploy timeout mean the deployment failed?');
    const zip = '/examples/resume-deployment-after-cli-timeout.zip';
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`)).toEqual(readFileSync(`public${zip}`));
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the framework + Postgres answer article with doc cross-links and /deploy links', () => {
    const frameworkCases = [
      {
        slug: 'host-nextjs-postgres-outside-vercel',
        date: '2026-12-26',
        doc: 'deploy-nextjs',
        repo: 'nextjs-postgres-starter',
      },
    ];
    for (const { slug, doc, repo, date } of frameworkCases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const md = readFileSync(`dist${route}.md`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(graph[0]).toMatchObject({
        '@type': 'Article',
        dateModified: date ?? '2026-11-26',
      });
      expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(html).toContain(`/deploy?repo=https://github.com/gregale-dev/${repo}`);
      expect(md).toContain(`/deploy?repo=https://github.com/gregale-dev/${repo}`);
      expect(readFileSync('dist/articles/index.html', 'utf8')).toContain(`href="${route}"`);
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
      expect(readFileSync(`dist/docs/${doc}.md`, 'utf8')).toContain(`https://gregale.dev${route}`);
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        `<loc>https://gregale.dev${route}</loc>`
      );
      expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    }
  });

  it('publishes the 4 untapped capability articles with schema, doc cross-links, sitemap and llms.txt', () => {
    const cases = [
      {
        slug: 'direct-browser-uploads-resumable-multipart-storage',
        docs: ['object-storage'],
      },
      {
        slug: 'delayed-tasks-without-redis-scale-to-zero',
        docs: ['crons', 'event-driven'],
      },
      {
        slug: 'preview-deploy-diff-and-environment-drift',
        docs: ['releases', 'env'],
      },
      {
        slug: 'debug-production-5xx-crash-snapshots-and-profile-diffs',
        docs: ['tracing', 'troubleshooting'],
      },
    ];
    for (const { slug, docs } of cases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const md = readFileSync(`dist${route}.md`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(graph[0]).toMatchObject({ '@type': 'Article', datePublished: '2026-11-27' });
      expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(md).toContain(`Canonical URL: https://gregale.dev${route}`);
      expect(readFileSync('dist/articles/index.html', 'utf8')).toContain(`href="${route}"`);
      for (const doc of docs) {
        expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
        expect(readFileSync(`dist/docs/${doc}.md`, 'utf8')).toContain(
          `https://gregale.dev${route}`
        );
      }
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        `<loc>https://gregale.dev${route}</loc>`
      );
      expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    }
  });

  it('publishes the redeploy data-loss article and links it from the Railway, Render and storage docs', () => {
    const route = '/articles/sqlite-data-lost-after-redeploy';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
    expect(graph[0]).toMatchObject({
      '@type': 'Article',
      datePublished: '2026-12-05',
      dateModified: '2026-12-28',
    });
    expect(JSON.stringify(faq)).not.toContain('`');
    expect(html).toContain(
      'href="/articles/what-breaks-when-app-scales-to-zero#hosted-test-results"'
    );
    for (const doc of ['migrate-from-railway', 'migrate-from-render', 'storage'])
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8'), doc).toContain(`href="${route}"`);
    expect(
      readFileSync('dist/articles/what-breaks-when-app-scales-to-zero/index.html', 'utf8')
    ).toContain(`href="${route}"`);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('promises only the safe releases every account can use, on the page and in its Markdown copy', () => {
    const route = 'dist/features/database-rollbacks';
    const html = readFileSync(route + '/index.html', 'utf8');
    const md = readFileSync(route + '.md', 'utf8');
    for (const page of [html, md]) {
      expect(page).toContain('It brings back the earlier code and leaves every row in place.');
      expect(page).toContain('The original is never overwritten.');
      expect(page).toContain('Gradual releases are in beta.');
      expect(page).toContain('3 of 768');
      // Rolling the database back with the code is not open to every account.
      expect(page).not.toContain('--restore-databases');
    }
    expect(html).toContain('href="/docs/postgres-point-in-time-restore"');
    for (const file of [
      'dist/index.html',
      'dist/llms.txt',
      'dist/features.md',
      'dist/templates.md',
    ])
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/--restore-databases|Coordinated code/);
  });

  it('lists each integration once in the directory, structured data and Markdown', () => {
    const hub = readFileSync('dist/integrations/index.html', 'utf8');
    const main = hub.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
    const markdown = readFileSync('dist/integrations.md', 'utf8');
    const url = 'https://gregale.dev/integrations';
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/integrations"');
    expect(hub).toContain(`rel="canonical" href="${url}"`);
    expect(hub).not.toContain('noindex');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(`<loc>${url}</loc>`);
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`${url}.md`);
    expect(readFileSync('dist/llms-full.txt', 'utf8')).toContain(markdown.trim());
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(hub)?.[1];
    const collection = JSON.parse(json!)['@graph'][0];
    expect(collection).toMatchObject({ '@type': 'CollectionPage', url });
    expect(collection.mainEntity.itemListElement).toEqual(
      INTEGRATIONS.map((guide, i) => ({
        '@type': 'ListItem',
        name: guide.title,
        url: 'https://gregale.dev' + guide.path,
        position: i + 1,
      }))
    );
    for (const guide of INTEGRATIONS) {
      expect(main.split(`href="${guide.path}"`)).toHaveLength(2);
      expect(markdown.split(`https://gregale.dev${guide.path}.md`)).toHaveLength(2);
      expect(main).toContain(guide.demo.title);
    }
  });

  it.each(['cursor', 'vscode'])(
    'offers a credential-free %s install link for Gregale only',
    (slug) => {
      const html = readFileSync(`dist/integrations/${slug}/index.html`, 'utf8');
      const link = html.match(
        /href="(https:\/\/(?:cursor\.com|vscode\.dev)\/[^"]+\?name=gregale[^"]+)"/
      )?.[1];
      const url = new URL(link!.replaceAll('&amp;', '&'));
      const config = url.searchParams.get('config')!;
      const endpoint = 'https://api.gregale.dev/mcp';
      if (slug === 'cursor') {
        expect(url.origin + url.pathname).toBe('https://cursor.com/install-mcp');
        expect(JSON.parse(atob(config))).toEqual({ url: endpoint });
      } else {
        expect(url.origin + url.pathname).toBe('https://vscode.dev/redirect/mcp/install');
        expect(JSON.parse(config)).toEqual({ type: 'http', url: endpoint });
      }
      expect(readFileSync(`dist/integrations/${slug}.md`, 'utf8')).toContain(url.href);
    }
  );

  it.each(INTEGRATIONS)(
    'publishes $client setup, sample responses and matching structured data',
    (guide) => {
      const url = `https://gregale.dev${guide.path}`;
      const html = readFileSync(`dist${guide.path}/index.html`, 'utf8');
      const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
      const md = readFileSync(`dist${guide.path}.md`, 'utf8');
      expect(html).toContain(`rel="canonical" href="${url}"`);
      expect(html).toContain(`type="text/markdown" href="${guide.path}.md"`);
      expect(html).not.toContain('noindex');
      expect(main).toContain('href="/signup"');
      expect(main).toContain(guide.status);
      expect(main).toContain(`href="${guide.demo.link.href}"`);
      expect(existsSync(`dist${guide.demo.link.href}.md`)).toBe(true);
      expect(md).toContain(`Canonical URL: ${url}`);
      for (const { prompt, check } of guide.demo.stages) {
        expect(main).toContain(prompt);
        expect(main).toContain(check);
        expect(md).toContain(prompt);
        expect(md).toContain(check);
      }
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      expect(graph[0]).toMatchObject({
        '@type': 'TechArticle',
        headline: guide.title,
        mainEntityOfPage: url,
      });
      expect(graph[1].mainEntity).toEqual(
        guide.faq.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        }))
      );
      for (const { question } of guide.faq) {
        expect(main).toContain(question);
        expect(md).toContain(question);
      }
      expect(main).toContain('href="/integrations"');
      expect(graph[2].itemListElement[1].item).toBe('https://gregale.dev/integrations');
      expect(readFileSync('dist/docs/agents.md', 'utf8')).toContain(url);
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(`<loc>${url}</loc>`);
      expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`${url}.md`);
      expect(readFileSync('dist/llms-full.txt', 'utf8')).toContain(md.trim());
    }
  );

  it('uses the same hosted Claude installation in guides, templates and Markdown', () => {
    const directory =
      'https://claude.ai/plugins/id/aabb57ff-2d04-464a-8bb4-dc628bb4d365%40anthropic-plugin-directory?via=directory';
    const install = '/plugin install gregale --marketplace gregale-dev/gregale-claude-code-plugin';
    for (const path of [
      'integrations/claude-code',
      'docs/claude-code',
      'docs/agents',
      'templates',
    ]) {
      const html = readFileSync('dist/' + path + '/index.html', 'utf8');
      const md = readFileSync('dist/' + path + '.md', 'utf8');
      for (const content of [html, md]) {
        expect(content, path).toContain(install);
        expect(content, path).not.toContain('plugin marketplace add poyrazK/faas-web');
        expect(content, path).not.toMatch(/plugin install gregale@gregale\b/);
        if (path === 'templates') continue;
        expect(content, path).toContain(directory);
        expect(content, path).toContain('Inspect only');
        expect(content, path).toContain(
          '/gregale:diagnose Which release is serving my-api? Check its health without changing anything.'
        );
      }
      if (path !== 'templates') expect(html).toContain('href="' + directory + '"');
    }
  });

  it('offers only the custom MCP connection for ChatGPT during review', () => {
    const chat = readFileSync('dist/integrations/chatgpt/index.html', 'utf8');
    expect(chat).toContain('Directory listing in review');
    expect(chat).toContain('https://api.gregale.dev/mcp');
    expect(chat).not.toMatch(/href="https:\/\/chatgpt\.com\/(?:plugins|apps)\//);
  });

  it('publishes the /features hub and all 30 feature pages with schema and Markdown', () => {
    const slugs = [
      'database-rollbacks',
      'edge-security',
      'realtime-scale-to-zero',
      'durable-webhooks-and-workflows',
      'firecracker-scale-to-zero',
      'zero-secret-outbound',
      'mcp-hosting',
      'strict-budgets',
      'how-gregale-works',
      'one-platform',
      'managed-postgres',
      'object-storage',
      'pull-request-previews',
      'error-tracking-and-logs',
      'ai-gateway',
      'feature-flags',
      'redis-compatible-cache',
      'custom-domains',
      'data-api',
      'scenario-tests',
      'deploy-scans',
      'teams',
      'recover-deleted-data',
      'secrets-and-keys',
      'reliability',
      'portability',
      'alerts',
      'docker-compose-projects',
      'durable-workflows',
      'scheduled-tasks',
      'deployments',
      'functions',
      'autoscaling',
      'response-cache',
      'internal-tools',
      'gradual-releases',
      'environments',
      'metrics-and-logs',
      'release-debugging',
      'product-analytics',
      'background-work',
      'failed-work',
      'database-branches',
      'costs-by-app',
      'tested-backups',
      'private-services',
      'docker-images',
      'events',
      'front-door-rules',
      'row-history',
      'vector-search',
      'one-off-commands',
    ];
    expect([...slugs].sort()).toEqual(FEATURES.map((feature) => feature.slug).sort());
    const hub = readFileSync('dist/features/index.html', 'utf8');
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const llms = readFileSync('dist/llms.txt', 'utf8');
    const full = readFileSync('dist/llms-full.txt', 'utf8');

    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/features"');
    expect(hub).toContain('rel="canonical" href="https://gregale.dev/features"');
    expect(hub).toContain('type="text/markdown" href="/features.md"');
    expect(sitemap).toContain('<loc>https://gregale.dev/features</loc>');
    const hubJson = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(hub)?.[1];
    const hubPage = JSON.parse(hubJson!)['@graph'][0];
    expect(hubPage).toMatchObject({
      '@type': 'CollectionPage',
      dateModified: FEATURES.map((feature) => feature.updatedOn)
        .sort()
        .at(-1),
    });
    expect(hubPage.mainEntity.itemListElement).toHaveLength(slugs.length);

    for (const slug of slugs) {
      const route = `/features/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const md = readFileSync(`dist${route}.md`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(hub).toContain(`href="${route}"`);
      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      expect(html).toContain(`type="text/markdown" href="${route}.md"`);
      const feature = FEATURES.find((entry) => entry.slug === slug)!;
      expect(graph[0]).toMatchObject({
        '@type': 'Article',
        datePublished: feature.publishedOn ?? feature.updatedOn,
        dateModified: feature.updatedOn,
      });
      const header = html.match(/<article\b[^>]*>[\s\S]*?<\/header>/)?.[0] ?? '';
      if (feature.lead) {
        expect(header).toContain('href="#plan"');
        // Feature flags and the cache have no screen in the console, so no picture.
        if (feature.lead.picture)
          expect(header).toContain(`src="/product/${feature.lead.picture.name}.webp"`);
        else expect(header, slug).not.toContain('src="/product/');
        expect(html).toContain('id="plan"');
        expect(html).not.toContain('id="comparison-title"');
      } else if (feature.pricingCta) {
        expect(header).toContain('href="/pricing"');
        expect(header).not.toContain('href="/signup"');
        expect(md).toContain('](https://gregale.dev/pricing)');
      } else {
        expect(header).toContain('href="/signup"');
      }
      expect(html).toContain('id="vendors-title"');
      if (feature.group) {
        for (const id of ['problem', 'proof', 'limits', 'elsewhere']) {
          expect(html, `${slug}: ${id}`).toContain(`id="${id}-title"`);
        }
        const plans = html.split('aria-label="Plans"')[1]?.split('</aside>')[0];
        for (const href of ['/signup', '/pricing', '/contact'])
          expect(plans, `${slug}: plans`).toContain(`href="${href}"`);
      }
      expect(md).toMatch(/\n## How .+\n\n\| Platform \| How it works \|/);
      expect(faq.mainEntity.length).toBeGreaterThan(0);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(md).toContain(`Canonical URL: https://gregale.dev${route}`);
      expect(full).toContain(md.split('\n')[0]);
      expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(llms).toContain(`https://gregale.dev${route}.md`);
    }

    const vercel = readFileSync('vercel.json', 'utf8');
    expect(vercel).toContain(
      '^/(pricing|docs|solutions|articles|research|features|integrations|templates|about|tools)$'
    );
    expect(vercel).toContain(
      '^/(solutions|articles|research|features|integrations|vs)/([a-z0-9_-]+)$'
    );
    expect(readFileSync('dist/features/database-rollbacks/index.html', 'utf8')).toContain(
      'https://github.com/gregale-dev/postgres-migration-rollback-demo'
    );
    expect(readFileSync('dist/templates/index.html', 'utf8')).toContain(
      'https://github.com/gregale-dev/setup-gregale'
    );
    expect(readFileSync('dist/templates/index.html', 'utf8')).toContain(
      'https://github.com/gregale-dev/community/discussions'
    );
    expect(readFileSync('dist/templates/index.html', 'utf8')).toContain(
      '/deploy?repo=https%3A%2F%2Fgithub.com%2Fgregale-dev%2Fpostgres-migration-rollback-demo'
    );
    expect(readFileSync('dist/deploy/index.html', 'utf8')).toContain('Deploy on Gregale');
    expect(readFileSync('dist/deploy-badge.svg', 'utf8')).toContain('Deploy on Gregale');
    expect(readFileSync('dist/templates.md', 'utf8')).toContain(
      'https://github.com/gregale-dev/community/discussions'
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain('https://gregale.dev/templates.md');
  });

  it('lets long error codes in article titles wrap on a phone', () => {
    const html = readFileSync('dist/articles/err-name-not-resolved/index.html', 'utf8');
    expect(html).toContain('>ERR_<wbr/>NAME_<wbr/>NOT_<wbr/>RESOLVED: why');
    expect(html).toContain('<title>ERR_NAME_NOT_RESOLVED: why');
  });

  it('publishes each alternatives roundup and links it from its comparison page', () => {
    const cases = [
      {
        slug: 'railway-alternatives',
        vs: 'railway',
        doc: 'migrate-from-railway',
        date: '2027-01-01',
      },
      {
        slug: 'heroku-alternatives',
        vs: 'heroku',
        doc: 'migrate-from-heroku',
        date: '2027-01-01',
      },
      {
        slug: 'render-alternatives',
        vs: 'render',
        doc: 'migrate-from-render',
        date: '2027-01-01',
      },
      { slug: 'flyio-alternatives', vs: 'fly', doc: 'migrate-from-fly', date: '2027-01-01' },
      {
        slug: 'cloud-run-alternatives',
        vs: 'cloud-run',
        doc: 'migrate-from-cloud-run',
        date: '2027-01-01',
      },
      { slug: 'vercel-alternatives', vs: 'vercel', doc: 'migrate-from-vercel', date: '2027-01-01' },
      {
        slug: 'northflank-alternatives',
        vs: 'northflank',
        doc: 'migrate-from-northflank',
        date: '2027-01-01',
      },
      {
        slug: 'coolify-alternatives',
        vs: 'coolify',
        doc: 'migrate-from-coolify',
        date: '2027-01-01',
      },
      {
        slug: 'cloudflare-workers-alternatives',
        vs: 'cloudflare-workers',
        doc: null,
        date: '2027-01-01',
      },
      {
        slug: 'aws-app-runner-alternatives',
        vs: 'aws',
        doc: null,
        date: '2027-01-01',
      },
    ];
    for (const { slug, vs, doc, date } of cases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      if (slug === 'railway-alternatives') {
        expect(html).toContain('8 best Railway alternatives for APIs, workers and databases');
        expect(html).toContain(
          'href="/articles/managed-postgres-pricing-compared#what-an-api-and-postgres-cost-together"'
        );
      } else {
        expect(html).toContain('alternatives in 2026');
      }
      expect(html).toContain('Gregale publishes this page');
      expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: date });
      expect(faq.mainEntity.length).toBeGreaterThan(0);
      for (const page of ['articles', `vs/${vs}`, ...(doc ? [`docs/${doc}`] : [])]) {
        expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
      }
      expect(html).toContain(`href="/vs/${vs}"`);
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        `<loc>https://gregale.dev${route}</loc>`
      );
      expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    }
  });

  it('lets long error codes in article questions wrap on a phone', () => {
    const html = readFileSync(
      'dist/articles/err-ssl-version-or-cipher-mismatch/index.html',
      'utf8'
    );
    expect(html).toContain(
      '>What does ERR_<wbr/>SSL_<wbr/>VERSION_<wbr/>OR_<wbr/>CIPHER_<wbr/>MISMATCH mean?</dt>'
    );
  });

  it('states that App Runner is closed to new customers and DigitalOcean Scale to Zero is a preview', () => {
    const appRunner = readFileSync('dist/articles/aws-app-runner-alternatives/index.html', 'utf8');
    expect(appRunner).toContain('stopped accepting new customers on April 30, 2026');
    expect(appRunner).toContain('Amazon ECS Express Mode');
    expect(appRunner).toContain(
      'https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html'
    );
    const vsAws = readFileSync('dist/vs/aws/index.html', 'utf8');
    expect(vsAws).toContain('closed to new customers since April 30, 2026');
    expect(vsAws).toContain('Can new customers still use AWS App Runner?');

    const scaleToZero = 'https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/';
    const vsDo = readFileSync('dist/vs/digitalocean/index.html', 'utf8');
    expect(vsDo).toContain('is in private preview, on request');
    expect(vsDo).toContain(scaleToZero);
  });

  it('publishes the 4 untapped capability articles with schema, doc cross-links, sitemap and llms.txt', () => {
    const cases = [
      {
        slug: 'direct-browser-uploads-resumable-multipart-storage',
        docs: ['object-storage'],
      },
      {
        slug: 'delayed-tasks-without-redis-scale-to-zero',
        docs: ['crons', 'event-driven'],
      },
      {
        slug: 'preview-deploy-diff-and-environment-drift',
        docs: ['releases', 'env'],
      },
      {
        slug: 'debug-production-5xx-crash-snapshots-and-profile-diffs',
        docs: ['tracing', 'troubleshooting'],
      },
    ];
    for (const { slug, docs } of cases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const md = readFileSync(`dist${route}.md`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(graph[0]).toMatchObject({ '@type': 'Article', datePublished: '2026-11-27' });
      expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(md).toContain(`Canonical URL: https://gregale.dev${route}`);
      expect(readFileSync('dist/articles/index.html', 'utf8')).toContain(`href="${route}"`);
      for (const doc of docs) {
        expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
        expect(readFileSync(`dist/docs/${doc}.md`, 'utf8')).toContain(
          `https://gregale.dev${route}`
        );
      }
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        `<loc>https://gregale.dev${route}</loc>`
      );
      expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    }
  });

  it('publishes the Laravel Rust deployment guide with its runnable starter', () => {
    const route = '/docs/deploy-laravel-rust';
    const guide = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(guide).toContain('Deploy Laravel Rust with PostgreSQL on Gregale');
    expect(guide).toContain('href="/examples/laravel-rust-postgres.zip"');
    expect(readFileSync('dist/examples/laravel-rust-postgres.zip').subarray(0, 2).toString()).toBe(
      'PK'
    );
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the Coolify migration guide and its runnable download', () => {
    const route = '/docs/migrate-from-coolify';
    const guide = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(guide).toContain('Migrate a Docker Compose app from Coolify to Gregale');
    expect(guide).toContain('href="/examples/coolify-compose-migration.zip"');
    expect(
      readFileSync('dist/examples/coolify-compose-migration.zip').subarray(0, 2).toString()
    ).toBe('PK');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/vs/coolify/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/articles/coolify-alternatives/index.html', 'utf8')).toContain(
      `href="${route}"`
    );
  });

  it('leads the Railway page with the migration and keeps the plan estimate near the pricing', () => {
    const route = '/articles/railway-json-config-as-code-deprecated';
    const html = readFileSync('dist' + route + '/index.html', 'utf8');
    const md = readFileSync('dist' + route + '.md', 'utf8');
    const steps = html.indexOf('id="migrate-in-five-steps"');
    const heading = html.indexOf('id="check-my-migration-requirements"');
    const tool = html.indexOf('aria-label="Migration plan estimate"');
    expect(steps).toBeGreaterThanOrEqual(0);
    expect(heading).toBeGreaterThan(steps);
    expect(tool).toBeGreaterThan(heading);
    expect(html.indexOf('id="pricing"')).toBeGreaterThan(tool);
    for (const content of [html, md]) {
      expect(content).toContain('restartPolicyType');
      expect(content).not.toContain('rollback-with-database');
    }
  });

  it('links the Railway article call to action to its tested demo', () => {
    const route = '/articles/railway-json-config-as-code-deprecated';
    const article = readFileSync(`dist${route}/index.html`, 'utf8');
    const target = 'try-the-same-node-service-before-moving-traffic';
    const link = article.indexOf(`href="#${target}"`);
    const heading = article.indexOf(`id="${target}"`);
    const download = article.indexOf('href="/examples/railway-config-to-gregale.zip"', heading);
    expect(link).toBeGreaterThanOrEqual(0);
    expect(article.slice(link, link + 160)).toContain('Try it with one service');
    expect(heading).toBeGreaterThan(link);
    expect(download).toBeGreaterThan(heading);
    expect(
      readFileSync('dist/examples/railway-config-to-gregale.zip').subarray(0, 2).toString()
    ).toBe('PK');
  });

  it('publishes the Postgres branch per PR rehearsal and its starter', () => {
    const route = '/docs/postgres-branch-per-pr';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('Test each pull request against its own Gregale PostgreSQL branch');
    expect(html).toContain('pr_preview_resource_unsupported');
    expect(html).toContain('href="/examples/postgres-pr-branches.zip"');
    expect(readFileSync('dist/examples/postgres-pr-branches.zip').subarray(0, 2).toString()).toBe(
      'PK'
    );
    for (const doc of ['postgres', 'preview-environments']) {
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the Cloudflare static-site guide and downloadable preview starter', () => {
    const route = '/docs/migrate-cloudflare-workers-static-site';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const zip = '/examples/cloudflare-static-site.zip';
    expect(html).toContain('Move a static site from Cloudflare Workers to Gregale');
    expect(html).toContain('https://developers.cloudflare.com/workers/static-assets/binding/');
    expect(html).toContain(`href="${zip}"`);
    expect(readFileSync(`dist${zip}`).subarray(0, 2).toString()).toBe('PK');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');
    expect(markdown).toContain('.preview.target == "new app"');
    expect(markdown.match(/verify_preview "\$BASE" "\$REV"/g)).toHaveLength(2);
    expect(markdown).toContain('test "$status" = 404');
    for (const parent of [
      '/vs/cloudflare-workers',
      '/articles/cloudflare-workers-alternatives',
      '/docs/claude-code',
    ]) {
      expect(readFileSync(`dist${parent}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes all 6 new migration docs with markdown copies, sitemap and llms.txt', () => {
    const slugs = [
      'migrate-from-vercel',
      'migrate-from-cloud-run',
      'migrate-from-koyeb',
      'migrate-from-northflank',
      'migrate-from-digitalocean',
      'migrate-from-replit',
    ];
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const llms = readFileSync('dist/llms.txt', 'utf8');
    for (const slug of slugs) {
      const html = readFileSync(`dist/docs/${slug}/index.html`, 'utf8');
      const md = readFileSync(`dist/docs/${slug}.md`, 'utf8');
      expect(html).toContain('How ');
      expect(md).not.toContain('https://github.com/poyrazK/faas/blob/main/content/docs/');
      expect(sitemap).toContain(`<loc>https://gregale.dev/docs/${slug}</loc>`);
      expect(llms).toContain(`https://gregale.dev/docs/${slug}.md`);
    }
  });

  it('sends every host migration guide to the database import that works on Gregale', () => {
    const route = '/docs/postgres-import';
    const guide = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(guide).toContain('href="/examples/postgres-import.zip"');
    expect(readFileSync('dist/examples/postgres-import.zip').subarray(0, 2).toString()).toBe('PK');
    expect(readFileSync('dist/docs/postgres/index.html', 'utf8')).toContain(`href="${route}"`);
    for (const host of [
      'heroku',
      'railway',
      'render',
      'fly',
      'vercel',
      'cloud-run',
      'digitalocean',
      'koyeb',
      'northflank',
      'replit',
      'coolify',
    ]) {
      const page = readFileSync(`dist/docs/migrate-from-${host}/index.html`, 'utf8');
      const md = readFileSync(`dist/docs/migrate-from-${host}.md`, 'utf8');
      expect(page, host).toContain(`href="${route}"`);
      // Only a release command gets the migration login, so a laptop restore can't work.
      expect(md, host).not.toMatch(/connect from your laptop/i);
      expect(md, host).not.toContain('--restore-databases');
      // Apps on paid plans answer 401 to visitors until this is set.
      expect(md, host).toContain('access: public');
      expect(md, host).toContain('REPLACE=yes');
      expect(md, host).toContain('## The way back');
    }
  });

  it('publishes the Django SQLite cutover guide, fixture, and migration backlinks', () => {
    const route = '/docs/migrate-django-sqlite-to-postgres';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('sqlite_sequence');
    expect(html).toContain('href="/examples/django-sqlite-postgres.zip"');
    expect(readFileSync('dist/examples/django-sqlite-postgres.zip').subarray(0, 2).toString()).toBe(
      'PK'
    );
    for (const slug of ['deploy-django', 'migrate-from-fly', 'migrate-from-replit']) {
      expect(readFileSync(`dist/docs/${slug}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes each comparison page as Markdown and lists it for agents', () => {
    const llms = readFileSync('dist/llms.txt', 'utf8');
    const full = readFileSync('dist/llms-full.txt', 'utf8');
    const catalog = parsePlanCatalog(readFileSync('content/docs/plans.md', 'utf8'));
    for (const slug of [
      'heroku',
      'render',
      'railway',
      'fly',
      'cloud-run',
      'vercel',
      'koyeb',
      'northflank',
      'coolify',
      'cloudflare-workers',
      'aws',
      'digitalocean',
      'replit',
    ]) {
      const route = `/vs/${slug}`;
      const markdown = readFileSync(`dist${route}.md`, 'utf8');
      expect(markdown.startsWith('# Gregale vs ')).toBe(true);
      expect(markdown).toContain(`Canonical URL: https://gregale.dev${route}`);
      expect(full).toContain(markdown.split('\n')[0]);
      expect(readFileSync(`dist${route}/index.html`, 'utf8')).toContain(
        `type="text/markdown" href="${route}.md"`
      );
      expect(llms).toContain(`https://gregale.dev${route}.md`);
      // Each page links its own handful of guides, not every article: a shared
      // list made the /vs pages near-duplicates of each other.
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      const articleLinks = new Set(main.match(/href="\/articles\/[^"]+"/g));
      expect(articleLinks.size, route).toBeLessThanOrEqual(10);
      const guides = comparisons(catalog).find((c) => c.slug === slug)!.articles;
      for (const guide of guides) expect(main, route).toContain(`href="/articles/${guide}"`);
    }
  });

  it('publishes the AI coding agents guide article and links it from agent docs', () => {
    const route = '/articles/best-cloud-for-ai-coding-agents';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-25' });
    expect(readFileSync('dist/docs/agents/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/docs/agents.md', 'utf8')).toContain(`https://gregale.dev${route}`);
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);

    // One guide holds the setup of every coding CLI.
    const setup =
      '/articles/claude-code-deploy-production-safely#the-same-setup-for-codex-cursor-and-gemini-cli';
    const [guide, anchor] = setup.split('#');
    expect(readFileSync(`dist${guide}/index.html`, 'utf8')).toContain(`id="${anchor}"`);
    for (const doc of ['cursor', 'codex', 'gemini-cli']) {
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8'), doc).toContain(`href="${setup}"`);
    }
  });

  it('publishes each niche capability article with schema, feeds and doc cross-links', () => {
    const cases = [
      { slug: 'websockets-sse-scale-to-zero', doc: 'realtime', modified: '2026-12-28' },
      {
        slug: 'durable-inbound-webhooks-scale-to-zero',
        doc: 'inbound-webhooks',
        modified: '2026-12-26',
      },
      { slug: 'declarative-edge-response-cache', doc: 'cache', modified: '2026-12-26' },
      {
        slug: 'zero-secret-outbound-api-relay',
        doc: 'outbound-integrations',
        modified: '2026-12-26',
      },
      {
        slug: 'openapi-breaking-change-deploy-gate',
        doc: 'api-hosting-openapi',
        modified: '2026-12-30',
      },
      {
        slug: 'durable-code-workflows-scale-to-zero',
        doc: 'code-workflows',
        modified: '2026-12-26',
      },
      { slug: 'zero-restart-secret-rotation', doc: 'secrets', modified: '2026-12-26' },
      {
        slug: 'private-microservice-networking-no-vpc',
        doc: 'internal-services',
        modified: '2026-12-26',
      },
      {
        slug: 'sidecar-companions-without-kubernetes',
        doc: 'companions',
        modified: '2026-12-30',
      },
      {
        slug: 'pull-queue-workers-workload-identity',
        doc: 'queue-pull-leases',
        modified: '2026-12-31',
      },
      { slug: 'hard-cloud-spend-caps', doc: 'cost-controls', modified: '2026-12-31' },
      { slug: 'zero-code-otel-sql-regression-tracing', doc: 'tracing', modified: '2026-12-30' },
      {
        slug: 'autoscale-from-zero-kafka-lag-custom-metrics',
        doc: 'scaling-policy',
        modified: '2026-12-31',
      },
      {
        slug: 'promote-staging-to-production-without-rebuilding',
        doc: 'environment-promotion',
        modified: '2026-12-31',
      },
      {
        slug: 'synthetic-uptime-checks-scale-to-zero',
        doc: 'synthetic-checks',
        modified: '2026-12-30',
      },
      {
        slug: 'static-egress-ip-scale-to-zero',
        doc: 'static-egress-ip',
        modified: '2026-12-31',
      },
      {
        slug: 'atomic-multi-service-releases',
        doc: 'project-releases',
        modified: '2026-12-26',
      },
      {
        slug: 'pre-traffic-service-binding-verification',
        doc: 'service-bindings',
        modified: '2026-12-26',
      },
      {
        slug: 'deploy-freezes-release-approvals-schedules',
        doc: 'release-controls',
        modified: '2026-12-23',
      },
      { slug: 'edge-rules-rate-limiting-trace-testing', doc: 'edge-rules', modified: '2026-12-26' },
      { slug: 'scale-to-zero-cron-jobs-event-triggers', doc: 'crons', modified: '2026-12-26' },
      {
        slug: 'ssrf-protection-egress-denylist-paas',
        doc: 'egress-denylist',
        modified: '2026-12-26',
      },
      {
        slug: 'stored-workflow-recovery-missed-schedules',
        doc: 'stored-workflows-recovery',
        modified: '2026-12-29',
      },
      {
        slug: 'deploy-docker-container-scale-to-zero-no-rewrite',
        doc: 'container-compatibility',
        modified: '2026-12-23',
      },
      { slug: 'antigravity-ide-mcp-server-deploy', doc: 'antigravity', modified: '2026-12-31' },
      { slug: 'stop-bot-traffic-cloud-bill-shock', doc: 'security', modified: '2026-12-26' },
      { slug: 'deploy-vibe-coded-app-to-production', doc: 'agents', modified: '2026-12-26' },
      { slug: 'host-python-fastmcp-server', doc: 'mcp-hosting', modified: '2026-12-24' },
      {
        slug: 'remote-dev-environment-without-docker-desktop',
        doc: 'dev',
        modified: '2026-12-31',
      },
      { slug: 'password-protect-app-basic-auth-ip-allowlist', doc: 'auth', modified: '2026-12-26' },
      {
        slug: 'run-code-on-file-upload-bucket-trigger',
        doc: 'object-storage',
        modified: '2026-12-26',
      },
      {
        slug: 'chained-cold-starts-wake-services-together',
        doc: 'multi-service',
        modified: '2026-12-26',
      },
    ];
    const articlesIndex = readFileSync('dist/articles/index.html', 'utf8');
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const feed = readFileSync('dist/feed.xml', 'utf8');
    const articlesMd = readFileSync('dist/articles.md', 'utf8');

    for (const { slug, doc, modified } of cases) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      expect(html).toContain(`type="text/markdown" href="${route}.md"`);
      expect(graph[0]).toMatchObject({
        '@type': 'Article',
        dateModified: modified ?? '2026-11-26',
      });
      expect(faq.mainEntity.length).toBeGreaterThan(0);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(existsSync(`dist${route}.md`)).toBe(true);
      expect(articlesIndex).toContain(`href="${route}"`);
      expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(feed).toContain(`<id>https://gregale.dev${route}</id>`);
      expect(articlesMd).toContain(`https://gregale.dev${route}.md`);
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
      expect(readFileSync(`dist/docs/${doc}.md`, 'utf8')).toContain(`https://gregale.dev${route}`);
    }
  });

  it('publishes the how-to guides with schema, feeds and links from their docs pages', () => {
    const cases = [
      {
        slug: 'deploy-docker-compose-app-to-production',
        doc: 'container-compatibility',
        modified: '2026-12-26',
      },
      {
        slug: 'show-waking-up-page-during-cold-start',
        doc: 'scale-to-zero',
        modified: '2026-12-26',
      },
      {
        slug: 'fix-cors-errors-without-changing-backend-code',
        doc: 'edge-rules',
        modified: '2026-12-29',
      },
      {
        slug: 'add-security-headers-hsts-csp-without-code',
        doc: 'security',
        modified: '2026-12-26',
      },
      { slug: 'rate-limit-api-per-ip-without-code', doc: 'edge-rules', modified: '2026-12-26' },
    ];
    const articlesIndex = readFileSync('dist/articles/index.html', 'utf8');
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const feed = readFileSync('dist/feed.xml', 'utf8');
    const articlesMd = readFileSync('dist/articles.md', 'utf8');

    expect(articlesIndex).toContain('How-to guides');
    for (const { slug, doc, modified = '2026-11-27' } of cases as {
      slug: string;
      doc: string;
      modified?: string;
    }[]) {
      const route = `/articles/${slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      expect(html).toContain(`type="text/markdown" href="${route}.md"`);
      expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: modified });
      expect(faq.mainEntity.length).toBeGreaterThan(0);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(existsSync(`dist${route}.md`)).toBe(true);
      expect(articlesIndex).toContain(`href="${route}"`);
      expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(feed).toContain(`<id>https://gregale.dev${route}</id>`);
      expect(articlesMd).toContain(`https://gregale.dev${route}.md`);
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8')).toContain(`href="${route}"`);
      expect(readFileSync(`dist/docs/${doc}.md`, 'utf8')).toContain(`https://gregale.dev${route}`);
    }
  });

  it('publishes the scale-to-zero platform comparison and links it from each vendor page and doc', () => {
    const route = '/articles/which-hosting-platforms-scale-to-zero';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-29' });
    expect(faq.mainEntity.length).toBe(8);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const vendor of ['fly', 'cloud-run', 'railway', 'koyeb', 'render']) {
      expect(readFileSync(`dist/vs/${vendor}/index.html`, 'utf8'), vendor).toContain(
        `href="${route}"`
      );
    }
    for (const doc of ['scale-to-zero', 'plans']) {
      expect(readFileSync(`dist/docs/${doc}/index.html`, 'utf8'), doc).toContain(`href="${route}"`);
    }
  });

  it('publishes the preview review workflow and answers without requiring interaction', () => {
    const route = '/articles/ai-agent-production-approval';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8').replace(/\s+/g, ' ');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const faq = JSON.parse(json!)['@graph'].find(
      (node: { '@type': string }) => node['@type'] === 'FAQPage'
    );
    const question =
      'How can a coding agent deploy a preview while a human approves any production change?';
    expect(faq.mainEntity[0].name).toBe(question);
    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('id="preview-review"');
    expect(html).toContain('Wait for the new build');
    for (const value of [
      question,
      'preview_bot_prs',
      'billing only',
      'production_trigger: actions',
      'pr-42-shop-api.gregale.app',
    ]) {
      expect(html).toContain(value);
      expect(markdown).toContain(value);
    }
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes both Discord hosting modes and distinguishes the different timing samples', () => {
    const guide = '/articles/discord-bot-interactions-endpoint-serverless';
    const timing = '/examples/discord-interactions-timings.json';
    const html = readFileSync(`dist${guide}/index.html`, 'utf8');
    for (const id of [
      'hosting-cost',
      'if-you-need-the-gateway',
      'what-we-measured',
      'did-we-measure-a-256-mb-endpoint',
    ]) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('Slash commands');
    expect(html).toContain('Gateway bot');
    expect(html).toContain('0.38');
    for (const route of [guide]) {
      const article = readFileSync(`dist${route}/index.html`, 'utf8');
      const markdown = readFileSync(`dist${route}.md`, 'utf8');
      expect(article).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      for (const target of [
        timing,
        ...['http-100-1.75-256-app', 'worker-0-0-256-app'].map(
          (value) => `${guide}?estimate=${value}#hosting-cost`
        ),
      ]) {
        expect(article).toContain(`href="${target}"`);
        expect(markdown).toContain(`https://gregale.dev${target}`);
      }
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(article)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
      expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-28' });
      expect(faq.mainEntity).toContainEqual(
        expect.objectContaining({
          acceptedAnswer: expect.objectContaining({
            text: expect.stringMatching(/256 MB.*161 ms.*1.3 seconds/),
          }),
        })
      );
    }
    const { observations } = JSON.parse(readFileSync('dist' + timing, 'utf8'));
    expect(observations).toMatchObject([
      { configuredMb: null, memoryUsedMb: 68, platformFirstByteMs: 227 },
      { configuredMb: 256, plan: null, start: 'snapshot', platformFirstByteMs: 161 },
      { configuredMb: 256, plan: null, start: 'cold', platformFirstByteMs: 1300 },
      {
        configuredMb: 512,
        platform: { count: 4, firstByteMs: { min: 164, max: 197 } },
        client: { count: 9, roundTripMs: { min: 620, max: 740 } },
      },
    ]);
  });

  it('publishes the free container hosting comparison and links it from each vendor page and the plans doc', () => {
    const route = '/articles/free-docker-container-hosting';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-28' });
    expect(faq.mainEntity.length).toBe(7);
    expect(html).toContain('id="hosting-cost"');
    expect(html).toContain('3.76');
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const vendor of [
      'cloud-run',
      'aws',
      'cloudflare-workers',
      'render',
      'railway',
      'fly',
      'koyeb',
    ]) {
      expect(readFileSync(`dist/vs/${vendor}/index.html`, 'utf8'), vendor).toContain(
        `href="${route}"`
      );
    }
    expect(readFileSync('dist/docs/plans/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the ASP.NET Core guide with its runnable starter and framework link', () => {
    const route = '/docs/deploy-aspnet-core-postgres';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('MIGRATION_DATABASE_URL');
    expect(html).toContain('href="/examples/aspnet-core-postgres.zip"');
    expect(readFileSync('dist/examples/aspnet-core-postgres.zip').subarray(0, 2).toString()).toBe(
      'PK'
    );
    expect(readFileSync('dist/docs/frameworks/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/docs/stacks/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the Docker uploads migration guide and links it from both migration guides', () => {
    const route = '/docs/migrate-docker-volume-uploads-to-s3';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('href="/examples/docker-volume-uploads-to-s3.zip"');
    expect(html).toContain('SHA-256');
    expect(
      readFileSync('dist/examples/docker-volume-uploads-to-s3.zip').subarray(0, 2).toString()
    ).toBe('PK');
    for (const source of ['migrate-from-coolify', 'migrate-from-railway']) {
      expect(readFileSync(`dist/docs/${source}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the PostgreSQL role separation guide and its starter', () => {
    const route = '/docs/postgres-migration-role-vs-app-role';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(html).toContain('42501');
    expect(html).toContain('href="/examples/postgres-migration-role-demo.zip"');
    expect(
      readFileSync('dist/examples/postgres-migration-role-demo.zip').subarray(0, 2).toString()
    ).toBe('PK');
    expect(readFileSync('dist/docs/postgres/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
  });

  it('publishes the managed Postgres pricing comparison and links it from each vendor page and the Postgres doc', () => {
    const route = '/articles/managed-postgres-pricing-compared';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-13' });
    expect(faq.mainEntity.length).toBe(3);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const vendor of ['render', 'railway', 'fly', 'heroku', 'digitalocean']) {
      expect(readFileSync(`dist/vs/${vendor}/index.html`, 'utf8'), vendor).toContain(
        `href="${route}"`
      );
    }
    expect(readFileSync('dist/docs/postgres/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the WebSockets platform comparison and links it from each vendor page, the realtime doc and article', () => {
    const route = '/articles/websockets-scale-to-zero-platforms-compared';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-28' });
    expect(faq.mainEntity.length).toBe(6);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const vendor of ['cloudflare-workers', 'aws', 'cloud-run', 'fly', 'vercel']) {
      expect(readFileSync(`dist/vs/${vendor}/index.html`, 'utf8'), vendor).toContain(
        `href="${route}"`
      );
    }
    expect(readFileSync('dist/docs/realtime/index.html', 'utf8')).toContain(`href="${route}"`);
    expect(readFileSync('dist/articles/websockets-sse-scale-to-zero/index.html', 'utf8')).toContain(
      `href="${route}"`
    );
  });

  it('publishes the Laravel hosting comparison and links it from the Laravel guide', () => {
    const route = '/articles/host-laravel-app-queue-worker-database';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-09' });
    expect(faq.mainEntity.length).toBe(5);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/docs/deploy-laravel/index.html', 'utf8')).toContain(
      `href="${route}"`
    );
  });

  it('publishes the Streamlit hosting comparison and links it from the networking and Python docs and the WebSockets comparison', () => {
    const route = '/articles/host-streamlit-app-without-sleeping';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-24' });
    expect(faq.mainEntity.length).toBe(5);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const page of [
      'docs/networking',
      'docs/runtime-python',
      'articles/websockets-scale-to-zero-platforms-compared',
    ]) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8'), page).toContain(`href="${route}"`);
    }
  });

  it('publishes the MCP hosting cost comparison and links it from the MCP docs and article', () => {
    const route = '/articles/mcp-server-hosting-cost';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-24' });
    expect(faq.mainEntity.length).toBe(4);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const page of ['docs/mcp-hosting', 'articles/mcp-server-hosting']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8'), page).toContain(`href="${route}"`);
    }
  });

  it('publishes the idle intervals, runtime medians and reproduction files in HTML and Markdown', () => {
    const idle = '/articles/scale-to-zero-without-cold-starts';
    const languages = '/articles/cold-start-times-by-language';
    const chart = readFileSync(`dist${languages}/index.html`, 'utf8');
    expect(chart).toContain('id="compare-latency"');
    const index = readFileSync('dist/llms.txt', 'utf8');
    const benchmarks = readFileSync('dist/llms-benchmarks.txt', 'utf8');
    for (const [route, file, extensions] of [
      [idle, 'idle-http', ['csv', 'json', 'zip']],
      [idle, 'regional-http', ['csv', 'json', 'zip']],
      [languages, 'runtime-latency', ['csv', 'json']],
    ] as const) {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const md = readFileSync(`dist${route}.md`, 'utf8');
      expect(index).toContain(`https://gregale.dev${route}.md`);
      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      for (const ext of extensions) {
        const path = `/examples/${file}.${ext}`;
        expect(html).toContain(`href="${path}"`);
        expect(md).toContain(`https://gregale.dev${path}`);
        expect(benchmarks).toContain(`https://gregale.dev${path}`);
        expect(existsSync(`dist${path}`)).toBe(true);
      }
    }
    const idleHtml = readFileSync(`dist${idle}/index.html`, 'utf8');
    const question = 'Will Gregale return an HTTP response in a millisecond after an idle hour?';
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(idleHtml)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    expect(
      graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage').mainEntity[0].name
    ).toBe(question);
    const run = JSON.parse(readFileSync('dist/examples/idle-http.json', 'utf8'));
    expect(run.samples.map((row: { gapMinutes: number }) => row.gapMinutes)).toEqual([
      0, 1, 1, 10, 10, 60, 60,
    ]);
    for (const row of run.samples.slice(1)) {
      expect(idleHtml).toContain(`${Math.round(row.cliElapsedMs)} ms`);
    }
    expect(readFileSync('dist/examples/idle-http.zip').subarray(0, 2).toString()).toBe('PK');
    const runtime = JSON.parse(readFileSync('dist/examples/runtime-latency.json', 'utf8'));
    expect(runtime.rows).toHaveLength(5);
    const csv = readFileSync('dist/examples/runtime-latency.csv', 'utf8');
    expect(csv.trim().split(/\r?\n/)).toHaveLength(6);
    for (const row of runtime.rows) {
      expect(csv).toContain(
        `"${row.runtime}","${row.framework}",${row.coldBootMs},${row.restoreMs},${row.restoreSamples},${row.afterRestoreMs},${row.runningMs}`
      );
    }
  });

  it('matches the Canadian and Istanbul first-byte medians and the separate idle observations', () => {
    const route = '/articles/scale-to-zero-without-cold-starts';
    const md = readFileSync(`dist${route}.md`, 'utf8').replace(/\s+/g, ' ');
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const graph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]
    )['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
    expect(graph[0].dateModified).toBe('2026-12-26');
    type Trial = {
      group: string;
      site: string;
      idleMinutes: number | null;
      first: { firstByteUs: number };
      next: { firstByteUs: number };
      newWake: { restoreUs: number } | null;
    };
    const trials: Trial[] = JSON.parse(
      readFileSync('dist/examples/regional-http.json', 'utf8')
    ).trials;
    const ms = (us: number) => `${(us / 1000).toFixed(1)} ms`;
    const median = (values: number[]) => {
      expect(values).toHaveLength(12);
      const sorted = values.sort((a, b) => a - b);
      return (sorted[5] + sorted[6]) / 2;
    };
    for (const [site, label] of [
      ['CA', 'Canada, on Gregale'],
      ['TR', 'Istanbul, Türkiye'],
    ]) {
      const rows = trials.filter((t) => t.group === 'park' && t.site === site);
      const first = Math.round(median(rows.map((r) => r.first.firstByteUs)) / 1000);
      const next = Math.round(median(rows.map((r) => r.next.firstByteUs)) / 1000);
      const restore = ms(median(rows.map((r) => r.newWake!.restoreUs)));
      expect(md).toContain(`| ${label} | ${first} ms | ${next} ms | ${restore} |`);
      expect(faq.mainEntity[1].acceptedAnswer.text).toContain(`${first} ms`);
    }
    const idle = trials.filter((t) => t.group === 'idle');
    expect(idle.map((t) => t.idleMinutes)).toEqual([0, 1, 10, 60]);
    for (const t of idle.slice(1)) {
      expect(md).toContain(
        `| ${t.idleMinutes} min | ${ms(t.first.firstByteUs)} | ${ms(t.next.firstByteUs)} |`
      );
    }
    expect(faq.mainEntity[0].acceptedAnswer.text).toContain(ms(idle[3].first.firstByteUs));
    expect(
      readFileSync('dist/examples/regional-http.csv', 'utf8').trim().split(/\r?\n/)
    ).toHaveLength(57);
    expect(readFileSync('dist/examples/regional-http.zip').subarray(0, 2).toString()).toBe('PK');
  });

  it('publishes the measured cold-start page and links it from the scale-to-zero docs and article', () => {
    const route = '/articles/cold-start-times-by-language';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-14' });
    expect(faq.mainEntity.length).toBe(4);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const page of ['docs/scale-to-zero', 'articles/scale-to-zero-without-cold-starts']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8'), page).toContain(`href="${route}"`);
    }
  });

  it('publishes the scheduled-scripts comparison and links it from the crons docs and both cron articles', () => {
    const route = '/articles/run-script-on-schedule-cron-hosting-compared';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

    expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: '2026-12-28' });
    expect(faq.mainEntity.length).toBe(5);
    expect(existsSync(`dist${route}.md`)).toBe(true);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);
    expect(readFileSync('dist/articles.md', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    for (const page of ['docs/crons', 'articles/scale-to-zero-cron-jobs-event-triggers']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8'), page).toContain(`href="${route}"`);
    }
  });

  it('publishes /solutions hub and each solution page with schema, Markdown and nav links', () => {
    const hubHtml = readFileSync('dist/solutions/index.html', 'utf8');
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const llms = readFileSync('dist/llms.txt', 'utf8');
    expect(hubHtml).toContain('rel="canonical" href="https://gregale.dev/solutions"');
    expect(hubHtml).toContain('type="text/markdown" href="/solutions.md"');
    expect(existsSync('dist/solutions.md')).toBe(true);
    expect(sitemap).toContain('<loc>https://gregale.dev/solutions</loc>');
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/solutions"');
    expect(readFileSync('dist/articles/index.html', 'utf8')).toContain('href="/solutions"');

    for (const solution of SOLUTIONS) {
      const route = `/solutions/${solution.slug}`;
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const faq = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');

      expect(html).toContain(solution.title);
      expect(html).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
      expect(html).toContain(`type="text/markdown" href="${route}.md"`);
      expect(graph[0]).toMatchObject({ '@type': 'Article', dateModified: solution.updatedOn });
      expect(faq.mainEntity.length).toBeGreaterThan(0);
      expect(JSON.stringify(faq)).not.toContain('`');
      expect(existsSync(`dist${route}.md`)).toBe(true);
      expect(hubHtml).toContain(`href="${route}"`);
      expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(llms).toContain(`https://gregale.dev${route}.md`);
    }
  });

  it('publishes MCP server card and TechArticle + BreadcrumbList structured data on doc guides', () => {
    const serverCard = JSON.parse(readFileSync('dist/.well-known/mcp/server-card.json', 'utf8'));
    expect(serverCard).toMatchObject({
      serverInfo: { name: 'gregale' },
      transport: { type: 'streamable-http', endpoint: 'https://api.gregale.dev/mcp' },
      authentication: { required: true, schemes: ['oauth2'] },
    });

    const quickstart = readFileSync('dist/docs/quickstart/index.html', 'utf8');
    expect(quickstart).toContain(
      '<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />'
    );
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(quickstart)?.[1];
    const graph = JSON.parse(json!)['@graph'];
    expect(graph.find((n: { '@type': string }) => n['@type'] === 'TechArticle')).toMatchObject({
      '@id': 'https://gregale.dev/docs/quickstart#article',
      mainEntityOfPage: 'https://gregale.dev/docs/quickstart',
    });
    expect(
      graph.find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList')?.itemListElement
    ).toHaveLength(3);
  });

  it('links every feature and solution from within an article', () => {
    const linked = new Set<string>();
    for (const { slug } of ARTICLES) {
      const html = readFileSync(`dist/articles/${slug}/index.html`, 'utf8');
      // Shared navigation and footer links do not count as editorial links.
      const article = /<article\b[^>]*>([\s\S]*?)<\/article>/.exec(html)?.[1] ?? '';
      for (const [, path] of article.matchAll(
        /<a\b[^>]*\bhref="(\/(?:features|solutions)\/[^"?#]+)/g
      )) {
        linked.add(path);
      }
    }

    const expected = [
      ...FEATURES.map(({ slug }) => `/features/${slug}`),
      ...SOLUTIONS.map(({ slug }) => `/solutions/${slug}`),
    ];
    expect([...linked].sort()).toEqual(expected.sort());
  });

  it('keeps the listed guides out of Google only', () => {
    const hidden = new Set(GOOGLE_HIDDEN_ARTICLES);
    const published = new Set(ARTICLES.map(({ slug }) => slug));
    expect(hidden.size).toBe(GOOGLE_HIDDEN_ARTICLES.length);
    expect(GOOGLE_HIDDEN_ARTICLES.filter((slug) => !published.has(slug))).toEqual([]);

    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const tag = '<meta name="googlebot" content="noindex" />';
    for (const slug of published) {
      const html = readFileSync(`dist/articles/${slug}/index.html`, 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      expect(head.split(tag).length - 1, slug).toBe(hidden.has(slug) ? 1 : 0);
      // Bing, Brave and AI crawlers read the general tag, and find pages in the sitemap.
      expect(head, slug).not.toContain('name="robots"');
      expect(sitemap, slug).toContain(`<loc>https://gregale.dev/articles/${slug}</loc>`);
    }
    for (const file of ['index.html', 'articles/index.html', 'docs/index.html']) {
      expect(readFileSync(`dist/${file}`, 'utf8'), file).not.toContain('name="googlebot"');
    }
    expect(readFileSync('dist/robots.txt', 'utf8')).not.toContain('Disallow: /articles');
  });

  it('keeps the variants of a tool out of Google only', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const tag = '<meta name="googlebot" content="noindex" />';
    const headOf = (route: string) => {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      return html.slice(0, html.indexOf('</head>'));
    };
    const variants = [
      ...CRON_PAGES.map((page) => `/tools/cron/${page.slug}`),
      ...CURL_LANGUAGE_PAGES.map((page) => `/tools/curl-converter/${page.slug}`),
    ];
    for (const route of variants) {
      expect(headOf(route).split(tag).length - 1, route).toBe(1);
      expect(headOf(route), route).not.toContain('name="robots"');
      expect(sitemap, route).toContain(`<loc>https://gregale.dev${route}</loc>`);
    }
    for (const route of [
      '/tools',
      '/tools/cron',
      '/tools/curl-converter',
      '/tools/jwt-decoder',
      '/tools/webhook-tester',
    ]) {
      expect(headOf(route), route).not.toContain('name="googlebot"');
    }
    expect(readFileSync('dist/robots.txt', 'utf8')).not.toContain('Disallow: /tools');
  });

  it('links every indexable page from at least two other pages', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const routes = [...sitemap.matchAll(/<loc>https:\/\/gregale\.dev(\/[^<]*)<\/loc>/g)].map(
      (match) => match[1]
    );
    const incoming = new Map(routes.map((route) => [route, new Set<string>()]));
    for (const route of routes) {
      const html = readFileSync(`dist${route === '/' ? '' : route}/index.html`, 'utf8');
      const body = html.slice(html.indexOf('<div id="root">'));
      for (const [, href] of body.matchAll(/href="(\/[^"#?]*)/g)) {
        const target = href.replace(/(.)\/$/, '$1');
        if (target !== route) incoming.get(target)?.add(route);
      }
    }
    const single = routes.filter((route) => incoming.get(route)!.size < 2);
    expect(single).toEqual([]);
  });

  it('dates the API reference pages from the spec in their structured data and the sitemap', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    for (const [route, headline, crumbs] of [
      ['/docs/api', 'API reference', 3],
      ['/docs/api/consumers', 'Consumers API', 4],
    ] as const) {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      const article = graph.find((n: { '@type': string }) => n['@type'] === 'TechArticle');
      expect(article).toMatchObject({
        '@id': `https://gregale.dev${route}#article`,
        headline,
        mainEntityOfPage: `https://gregale.dev${route}`,
      });
      expect(article.description.length).toBeGreaterThan(50);
      expect(
        graph.find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList')?.itemListElement
      ).toHaveLength(crumbs);
      // A shallow CI checkout may not reach the spec's last commit; then neither
      // the page nor the sitemap claims a date.
      const lastmod = new RegExp(
        `<loc>https://gregale\\.dev${route}</loc>\\n    <lastmod>([0-9-]+)</lastmod>`
      ).exec(sitemap)?.[1];
      expect(article.dateModified).toBe(lastmod);
    }
  });

  it('marks each comparison page as a dated Article alongside its questions', () => {
    const COMPARISONS_ADDED_2026_12_26 = [
      'supabase',
      'netlify',
      'vps',
      'kubernetes',
      'firebase',
      'aws-lambda',
      'deno-deploy',
      'laravel-cloud',
    ];
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    for (const slug of COMPARISON_SLUGS) {
      const added = COMPARISONS_ADDED_2026_12_26.includes(slug);
      const checked = '2026-12-31';
      const html = readFileSync(`dist/vs/${slug}/index.html`, 'utf8');
      expect(readFileSync(`dist/vs/${slug}.md`, 'utf8')).toContain(`Checked ${checked}`);
      expect(sitemap).toContain(
        `<loc>https://gregale.dev/vs/${slug}</loc>\n    <lastmod>${checked}</lastmod>`
      );
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'];
      expect(graph.map((n: { '@type': string }) => n['@type'])).toEqual([
        'Article',
        'FAQPage',
        'BreadcrumbList',
        'Organization',
      ]);
      expect(graph[0]).toMatchObject({
        '@id': `https://gregale.dev/vs/${slug}#article`,
        datePublished: added ? '2026-12-26' : COMPARISONS_CHECKED,
        dateModified: checked,
      });
      expect(graph[0].headline).toMatch(/^Gregale vs /);
    }
  });

  it('publishes the cron tool and one page per common expression with FAQ data', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const routes = ['/tools/cron', ...CRON_PAGES.map((page) => `/tools/cron/${page.slug}`)];
    for (const route of routes) {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      expect(sitemap).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(html).toContain(`<link rel="canonical" href="https://gregale.dev${route}"`);
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'] as Record<string, unknown>[];
      expect(graph.find((node) => node['@type'] === 'FAQPage')).toMatchObject({
        '@id': `https://gregale.dev${route}#faq`,
      });
      // Only the tool itself is the app; expression pages sit under it.
      expect(graph.filter((node) => node['@type'] === 'WebApplication')).toHaveLength(
        route === '/tools/cron' ? 1 : 0
      );
    }
    const tool = readFileSync('dist/tools/cron/index.html', 'utf8');
    const toolGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(tool)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(toolGraph.find((node) => node['@type'] === 'WebApplication')).toMatchObject({
      '@id': 'https://gregale.dev/tools/cron#app',
      name: 'Cron expression generator',
      url: 'https://gregale.dev/tools/cron',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0 },
      publisher: { '@id': 'https://gregale.dev/#org' },
    });
    expect(tool).toContain('>Cron expression generator</h1>');
    const page = readFileSync('dist/tools/cron/every-5-minutes/index.html', 'utf8');
    expect(page).toContain('<title>*/5 * * * * cron: every 5 minutes, explained · Gregale</title>');
    expect(page).toContain('Polling an API that has no webhooks');
    expect(readFileSync('dist/docs/crons/index.html', 'utf8')).toContain('href="/tools/cron"');
  });

  it('publishes the webhook tester with FAQ data and links to it', () => {
    const route = '/tools/webhook-tester';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(html).toContain(
      '<title>Webhook tester: free URL to inspect webhook requests · Gregale</title>'
    );
    expect(html).toContain(`<link rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('Get a webhook URL');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'] as Record<string, unknown>[];
    const faq = graph.find((node) => node['@type'] === 'FAQPage') as {
      '@id': string;
      mainEntity: { name: string }[];
    };
    expect(faq['@id']).toBe(`https://gregale.dev${route}#faq`);
    for (const entry of faq.mainEntity)
      expect(html).toContain(entry.name.replaceAll("'", '&#x27;'));
    expect(graph.find((node) => node['@type'] === 'WebApplication')).toMatchObject({
      '@id': `https://gregale.dev${route}#app`,
      name: 'Webhook tester',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0 },
      featureList: expect.arrayContaining(['Copy any request as a curl command to replay it']),
    });
    expect(html).toContain('>Webhook tester</h1>');
    expect(readFileSync('dist/docs/inbound-webhooks/index.html', 'utf8')).toContain(
      `href="${route}"`
    );
    expect(readFileSync('dist/index.html', 'utf8')).toContain(`href="${route}"`);
  });

  it('publishes the JWT decoder with FAQ data and links to it', () => {
    const route = '/tools/jwt-decoder';
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>`
    );
    expect(html).toContain(
      '<title>JWT decoder: decode and verify tokens in your browser · Gregale</title>'
    );
    expect(html).toContain(`<link rel="canonical" href="https://gregale.dev${route}"`);
    expect(html).toContain('the token is never sent to a server');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    const graph = JSON.parse(json!)['@graph'] as Record<string, unknown>[];
    const faq = graph.find((node) => node['@type'] === 'FAQPage') as {
      '@id': string;
      mainEntity: { name: string }[];
    };
    expect(faq['@id']).toBe(`https://gregale.dev${route}#faq`);
    for (const entry of faq.mainEntity)
      expect(html).toContain(entry.name.replaceAll("'", '&#x27;'));
    expect(graph.find((node) => node['@type'] === 'WebApplication')).toMatchObject({
      '@id': `https://gregale.dev${route}#app`,
      name: 'JWT decoder',
      isAccessibleForFree: true,
      featureList: expect.arrayContaining([
        'Runs entirely in the browser: the token is never sent to a server',
      ]),
    });
    expect(html).toContain('>JWT decoder</h1>');
    for (const page of ['docs/edge-rules', 'articles/validate-jwt-at-the-edge', 'index'])
      expect(
        readFileSync(`dist/${page === 'index' ? '' : `${page}/`}index.html`, 'utf8'),
        page
      ).toContain(`href="${route}"`);
  });

  it('publishes the curl converter and its language pages with FAQ data', () => {
    const routes = [
      '/tools/curl-converter',
      ...CURL_LANGUAGE_PAGES.map((page) => `/tools/curl-converter/${page.slug}`),
    ];
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    for (const route of routes) {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      expect(sitemap, route).toContain(`<loc>https://gregale.dev${route}</loc>`);
      expect(html, route).toContain(`<link rel="canonical" href="https://gregale.dev${route}"`);
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      const graph = JSON.parse(json!)['@graph'] as Record<string, unknown>[];
      const faq = graph.find((node) => node['@type'] === 'FAQPage') as {
        '@id': string;
        mainEntity: { name: string }[];
      };
      expect(faq['@id'], route).toBe(`https://gregale.dev${route}#faq`);
      for (const entry of faq.mainEntity)
        expect(html, route).toContain(entry.name.replaceAll("'", '&#x27;'));
      expect(graph.filter((node) => node['@type'] === 'WebApplication').length, route).toBe(
        route === '/tools/curl-converter' ? 1 : 0
      );
    }
    const tool = readFileSync('dist/tools/curl-converter/index.html', 'utf8');
    expect(tool).toContain(
      '<title>curl converter: curl to Python, JavaScript and Go · Gregale</title>'
    );
    expect(tool).toContain('>curl converter</h1>');
    // The default example is converted in the prerendered HTML.
    expect(tool).toContain('requests.post(');
    const python = readFileSync('dist/tools/curl-converter/python/index.html', 'utf8');
    expect(python).toContain('>curl to Python</h1>');
    expect(readFileSync('dist/tools/curl-converter/go/index.html', 'utf8')).toContain(
      'package main'
    );
    for (const page of ['tools/webhook-tester', 'index'])
      expect(
        readFileSync(`dist/${page === 'index' ? '' : `${page}/`}index.html`, 'utf8'),
        page
      ).toContain('href="/tools/curl-converter"');
  });

  it('opts every page body out of Cloudflare email obfuscation', () => {
    for (const route of ['/', '/docs/troubleshooting', '/docs/responsible-disclosure']) {
      const html = readFileSync(`dist${route === '/' ? '' : route}/index.html`, 'utf8');
      expect(html).toContain('<!--email_off--><div id="root">');
      expect(html).toContain('</div><!--/email_off-->');
      const outside = html.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, '');
      expect(outside).not.toMatch(/[\w.+-]+@gregale\.dev/);
    }
    expect(readFileSync('dist/docs/troubleshooting/index.html', 'utf8')).toContain(
      'support@gregale.dev'
    );
  });

  it('publishes an Atom feed of articles and research and links it from their pages', () => {
    const feed = readFileSync('dist/feed.xml', 'utf8');
    const link =
      'type="application/atom+xml" title="Gregale articles and research" href="/feed.xml"';
    expect(feed).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    for (const route of [
      '/articles/canary-deploys',
      '/research/intermittent-fastapi-cost-2026-11-24',
    ]) {
      expect(feed).toContain(`<id>https://gregale.dev${route}</id>`);
      expect(readFileSync(`dist${route}/index.html`, 'utf8')).toContain(link);
    }
    expect(readFileSync('dist/index.html', 'utf8')).toContain(link);
    expect(readFileSync('dist/pricing/index.html', 'utf8')).not.toContain(link);
  });

  it('dates articles, research and comparison pages in the sitemap', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    for (const route of [
      '/articles',
      '/articles/canary-deploys',
      '/research',
      '/research/intermittent-fastapi-cost-2026-11-24',
      '/vs/heroku',
    ]) {
      expect(sitemap, route).toMatch(
        new RegExp(
          `<loc>https://gregale\\.dev${route}</loc>\\n    <lastmod>\\d{4}-\\d{2}-\\d{2}</lastmod>`
        )
      );
    }
  });

  it('offers a complete copy of the FastAPI study inputs in one download', () => {
    const slug = 'intermittent-fastapi-cost-2026-11-24';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const html = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    expect(html).toContain(`href="${route}/reproduction.tar.gz"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      [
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
      ]
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  it('publishes the cross-platform PaaS cost model kit and Dataset metadata', () => {
    const slug = 'paas-intermittent-api-cost-model-2026-11-25';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    for (const page of ['research', 'docs/plans', 'docs/billing']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    for (const docSlug of ['plans', 'billing']) {
      expect(readFileSync(`dist/docs/${docSlug}.md`, 'utf8')).toContain(
        `https://gregale.dev${route}`
      );
    }
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    expect(report).toContain('between_requests');
    for (const amount of ['$10.00', '$22.45', '$33.50', '$41.00']) {
      expect(report).toContain(amount);
    }

    for (const file of [
      'reproduction.tar.gz',
      'vendors.json',
      'scenarios.json',
      'summary.json',
      'analyze.py',
      'README.md',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }

    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-11-25',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-11-25',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/vendors.json`,
      ])
    );

    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>\n    <lastmod>2026-11-25</lastmod>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);

    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      ['README.md', 'analyze.py', 'scenarios.json', 'summary.json', 'vendors.json']
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  it('publishes the cloud agent-ops guardrails matrix kit and Dataset metadata', () => {
    const slug = 'agent-ops-guardrails-matrix-2026-11-25';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    for (const page of ['research', 'docs/agents']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/docs/agents.md', 'utf8')).toContain(`https://gregale.dev${route}`);
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    expect(report).toContain('16/16');

    for (const file of [
      'reproduction.tar.gz',
      'criteria.json',
      'vendors.json',
      'summary.json',
      'analyze.py',
      'README.md',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }

    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-11-25',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-11-25',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/criteria.json`,
      ])
    );

    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>\n    <lastmod>2026-11-25</lastmod>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);

    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      ['README.md', 'analyze.py', 'criteria.json', 'summary.json', 'vendors.json']
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  it('publishes the PaaS rollback and migration recovery matrix kit and Dataset metadata', () => {
    const slug = 'paas-rollback-and-migration-recovery-matrix-2026-11-26';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    for (const page of ['research', 'docs/releases', 'docs/rollouts', 'docs/postgres']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    for (const mdDoc of ['releases', 'rollouts', 'postgres']) {
      expect(readFileSync(`dist/docs/${mdDoc}.md`, 'utf8')).toContain(
        `https://gregale.dev${route}`
      );
    }
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    expect(report).toContain('16/16');

    for (const file of [
      'reproduction.tar.gz',
      'criteria.json',
      'vendors.json',
      'summary.json',
      'analyze.py',
      'README.md',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }

    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-11-26',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-11-26',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/criteria.json`,
      ])
    );

    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>\n    <lastmod>2026-11-26</lastmod>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);

    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      ['README.md', 'analyze.py', 'criteria.json', 'summary.json', 'vendors.json']
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  it('publishes the uptime study, chart, metering evidence and runnable archive', () => {
    const slug = 'uptime-probes-2026-12-17';
    const route = '/research/' + slug;
    const page = readFileSync('dist' + route + '/index.html', 'utf8');
    const kit = 'dist' + route + '/reproduction.tar.gz';
    const members = execFileSync('tar', ['-tzf', kit], { encoding: 'utf8' }).trim().split('\n');
    expect(page).toContain('rel="canonical" href="https://gregale.dev' + route + '"');
    expect(page).toContain('src="' + route + '/compute.svg"');
    expect(readFileSync('dist/research/index.html', 'utf8')).toContain('href="' + route + '"');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain('https://gregale.dev' + route);
    expect(readFileSync('dist' + route + '.md', 'utf8')).toContain('python3 analyze.py --verify');
    for (const file of [
      'capture/traffic.csv',
      'capture/ledger-1.json',
      'capture/ledger-2.json',
      'capture/ledger-3.json',
      'summary.json',
    ]) {
      expect(page).toContain('href="' + route + '/' + file + '"');
      expect(page).toContain('"contentUrl":"https://gregale.dev' + route + '/' + file + '"');
      expect(members).toContain(slug + '/' + file);
    }
    expect(members).toHaveLength(14);
    expect(members).toContain(slug + '/fixture/main.py');
    expect(members).toContain(slug + '/analyze.py');
  });

  it('publishes the WebSocket and SSE idle cost matrix kit and Dataset metadata', () => {
    const slug = 'websocket-sse-idle-cost-matrix-2026-12-09';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    for (const page of ['research', 'docs/realtime']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/docs/realtime.md', 'utf8')).toContain(`https://gregale.dev${route}`);
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    expect(report).toContain('$30.00');

    for (const file of [
      'reproduction.tar.gz',
      'vendors.json',
      'scenarios.json',
      'summary.json',
      'analyze.py',
      'README.md',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }

    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-12-09',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-12-09',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/scenarios.json`,
      ])
    );

    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>\n    <lastmod>2026-12-09</lastmod>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);

    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      ['README.md', 'analyze.py', 'scenarios.json', 'summary.json', 'vendors.json']
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  it('publishes the remote MCP server hosting matrix kit and Dataset metadata', () => {
    const slug = 'mcp-server-hosting-matrix-2026-12-09';
    const route = `/research/${slug}`;
    const archive = `dist${route}/reproduction.tar.gz`;
    const report = readFileSync(`dist${route}/index.html`, 'utf8');
    const markdown = readFileSync(`dist${route}.md`, 'utf8');

    for (const page of ['research', 'docs/mcp-hosting']) {
      expect(readFileSync(`dist/${page}/index.html`, 'utf8')).toContain(`href="${route}"`);
    }
    expect(readFileSync('dist/docs/mcp-hosting.md', 'utf8')).toContain(
      `https://gregale.dev${route}`
    );
    expect(report).toContain(`rel="canonical" href="https://gregale.dev${route}"`);
    expect(report).toContain(`type="text/markdown" href="${route}.md"`);
    expect(markdown).toContain(`https://gregale.dev${route}/reproduction.tar.gz`);
    expect(markdown).toContain('python3 analyze.py --verify');
    expect(report).toContain('16/16');

    for (const file of [
      'reproduction.tar.gz',
      'criteria.json',
      'vendors.json',
      'summary.json',
      'analyze.py',
      'README.md',
    ]) {
      expect(report).toContain(`href="${route}/${file}"`);
      expect(existsSync(`dist${route}/${file}`)).toBe(true);
    }

    const ldGraph = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(report)![1]
    )['@graph'] as Record<string, unknown>[];
    expect(ldGraph.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      '@type': 'TechArticle',
      datePublished: '2026-12-09',
      mainEntityOfPage: `https://gregale.dev${route}`,
    });
    const dataset = ldGraph.find((node) => node['@type'] === 'Dataset') as {
      distribution: { contentUrl: string }[];
    };
    expect(dataset).toMatchObject({
      '@type': 'Dataset',
      '@id': `https://gregale.dev${route}#dataset`,
      isAccessibleForFree: true,
      temporalCoverage: '2026-12-09',
    });
    expect(dataset.distribution.map((entry: { contentUrl: string }) => entry.contentUrl)).toEqual(
      expect.arrayContaining([
        `https://gregale.dev${route}/reproduction.tar.gz`,
        `https://gregale.dev${route}/criteria.json`,
      ])
    );

    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
      `<loc>https://gregale.dev${route}</loc>\n    <lastmod>2026-12-09</lastmod>`
    );
    expect(readFileSync('dist/llms.txt', 'utf8')).toContain(`https://gregale.dev${route}.md`);
    expect(readFileSync('dist/feed.xml', 'utf8')).toContain(`<id>https://gregale.dev${route}</id>`);

    const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
    expect(entries.sort()).toEqual(
      ['README.md', 'analyze.py', 'criteria.json', 'summary.json', 'vendors.json']
        .map((file) => `${slug}/${file}`)
        .sort()
    );
  });

  describe('robots.txt', () => {
    const robots =
      built && existsSync('dist/robots.txt') ? readFileSync('dist/robots.txt', 'utf8') : '';

    it.each([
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
    ])('lets %s crawl public pages and excludes the auth-gated console', (agent) => {
      expect(robots.split('\n\n')).toContain(
        `User-agent: ${agent}\nDisallow: /dashboard\nDisallow: /onboarding\nDisallow: /invite\nAllow: /`
      );
    });
  });

  describe('API reference', () => {
    it('prerenders a group with its operations in the markup', () => {
      const html = readFileSync('dist/docs/api/apps/index.html', 'utf8');
      expect(html).toContain('<title>Apps API · Gregale</title>');
      expect(html).toContain('id="createApp"');
      expect(html).toContain('/v1/apps');
    });

    it('lists the index and every group in the sitemap', () => {
      const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
      expect(sitemap).toContain('<loc>https://gregale.dev/docs/api</loc>');
      expect(sitemap).toContain('<loc>https://gregale.dev/docs/api/deployments</loc>');
    });
  });

  describe('indexing directives', () => {
    it('lets the landing page be indexed', () => {
      expect(readFileSync('dist/index.html', 'utf8')).not.toContain('name="robots"');
    });

    it('indexes the public status overview', () => {
      expect(readFileSync('dist/status/index.html', 'utf8')).not.toContain('name="robots"');
      expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(
        '<loc>https://gregale.dev/status</loc>'
      );
      expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('/status/incidents/');
    });

    it('omits modification dates for the live status overview', () => {
      const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
      expect(sitemap).toMatch(/<loc>https:\/\/gregale\.dev\/status<\/loc>\s*<\/url>/);
    });

    it('serves direct incident links from a noindex status-event shell', () => {
      const incident = readFileSync('dist/status/incidents/index.html', 'utf8');
      expect(incident).toContain('content="noindex, follow"');
      expect(incident).toContain('Gregale Status');
      expect(incident).not.toContain('rel="canonical"');
      expect(incident).not.toContain('application/ld+json');
    });

    it('prerenders meaningful styled status fallback content', () => {
      const status = readFileSync('dist/status/index.html', 'utf8');
      expect(status).toContain('API &amp; Console');
      expect(status).toContain('Observability');
      expect(status).toMatch(/href="\/assets\/[^"]+\.css"/);
    });

    it('keeps the auth pages out of search results', () => {
      // Prerendered for link previews, but they are not search results.
      for (const file of ['dist/login/index.html', 'dist/signup/index.html']) {
        expect(readFileSync(file, 'utf8')).toContain('content="noindex, follow"');
      }
    });
  });

  it('links every docs page to pricing, features, solutions, each /vs page and the pricing comparisons', () => {
    // The docs are the most crawled pages; these links are how crawlers reach
    // the product and comparison pages from them.
    const articles = [
      '/articles/which-hosting-platforms-scale-to-zero',
      '/articles/free-docker-container-hosting',
      '/articles/managed-postgres-pricing-compared',
      '/articles/websockets-scale-to-zero-platforms-compared',
      '/articles/flyio-alternatives',
    ];
    const targets = [
      '/pricing',
      '/features',
      '/solutions',
      ...COMPARISON_SLUGS.map((slug) => `/vs/${slug}`),
      ...articles,
    ];
    for (const route of [...COMPARISON_SLUGS.map((slug) => `/vs/${slug}`), ...articles]) {
      expect(existsSync(`dist${route}/index.html`), route).toBe(true);
    }
    const pages = readdirSync('dist/docs', { recursive: true, encoding: 'utf8' }).filter((name) =>
      name.endsWith('index.html')
    );
    expect(pages).toContain('api/index.html');
    expect(pages.length).toBeGreaterThan(100);
    const missing = pages.flatMap((page) => {
      const html = readFileSync(`dist/docs/${page}`, 'utf8');
      return targets
        .filter((route) => !html.includes(`href="${route}"`))
        .map((route) => `${page} ${route}`);
    });
    expect(missing).toEqual([]);
  });

  it('links the newest articles from every page with the site or docs footer', () => {
    // Search engines revisit these pages far more often than a new article's
    // own URL, so these links are how they reach a new article quickly.
    const targets = latestArticles().map(({ slug }) => `/articles/${slug}`);
    for (const route of targets) {
      expect(existsSync(`dist${route}/index.html`), route).toBe(true);
    }
    const docs = readdirSync('dist/docs', { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('index.html'))
      .map((name) => `dist/docs/${name}`);
    expect(docs.length).toBeGreaterThan(100);
    const landing = [
      '',
      'pricing',
      'features',
      'solutions',
      'templates',
      'research',
      'deploy',
      'articles',
    ].map((route) => `dist/${route ? `${route}/` : ''}index.html`);
    const pages = [
      ...landing,
      ...COMPARISON_SLUGS.map((slug) => `dist/vs/${slug}/index.html`),
      ...docs,
    ];
    const missing = pages.flatMap((page) => {
      const html = readFileSync(page, 'utf8');
      return targets
        .filter((route) => !html.includes(`href="${route}"`))
        .map((route) => `${page} ${route}`);
    });
    expect(missing).toEqual([]);

    // An article's own page lists the others but not itself.
    const [own, ...others] = targets;
    const footer = /<nav aria-label="Latest articles"[\s\S]*?<\/nav>/.exec(
      readFileSync(`dist${own}/index.html`, 'utf8')
    )?.[0];
    expect(footer).toBeDefined();
    expect(footer).not.toContain(`href="${own}"`);
    for (const route of others) expect(footer, route).toContain(`href="${route}"`);
  });

  it('publishes the same Free estimates in the visible page, API guide, Markdown and JSON', () => {
    const html = readFileSync('dist/pricing/index.html', 'utf8');
    const md = readFileSync('dist/pricing.md', 'utf8');
    const guide = 'dist/articles/free-docker-container-hosting';
    const { computeEstimate: model } = JSON.parse(readFileSync('dist/pricing.json', 'utf8'));
    const section = html.split('id="free-api-compute"')[1].split('</section>')[0];
    const faq = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]
    )['@graph'][1];
    expect(JSON.stringify(faq)).toContain('5,319 requests a day');
    expect(JSON.stringify(faq)).toContain('22.56 GB-RAM-hours');
    expect(html).toContain('href="/pricing#free-api-compute"');
    expect(section).toContain('href="/pricing.json"');
    expect(model.examples).toHaveLength(3);
    for (const row of model.examples) {
      expect(section).toContain('href="' + row.calculatorPath + '"');
      expect(md).toContain('https://gregale.dev' + row.calculatorPath);
      expect(row.runningHours).toBe(
        (row.requestsPerDay * model.days * model.billedSecondsPerRequest) / 3600
      );
      expect(row.gbRamHours).toBeCloseTo((row.runningHours * model.meteredMb) / 1024, 8);
      expect(row.withinFreeCompute).toBe(row.gbRamHours <= model.includedGbRamHours);
      for (const content of [
        section,
        md,
        readFileSync(guide + '/index.html', 'utf8'),
        readFileSync(guide + '.md', 'utf8'),
      ]) {
        expect(content).toContain(row.gbRamHours.toFixed(2));
      }
    }
    expect(readFileSync(guide + '/index.html', 'utf8')).toContain(
      'href="/pricing#free-api-compute"'
    );
  });

  it('publishes and links JSON pricing derived from the published plan table', () => {
    const catalog = parsePlanCatalog(readFileSync('content/docs/plans.md', 'utf8'));
    const { computeEstimate, ...plans } = JSON.parse(readFileSync('dist/pricing.json', 'utf8'));
    expect(computeEstimate).toMatchObject({
      days: 30,
      configuredMb: catalog.plans[0].ramMb,
      overheadMb: 8,
      meteredMb: 264,
      billedSecondsPerRequest: 1.75,
      includedGbRamHours: catalog.plans[0].includedGbHours,
      maxDailyRequestsAtExampleRate: 5319,
      measurementSource: 'https://gregale.dev/research/intermittent-fastapi-cost-2026-11-24',
    });
    expect(plans).toEqual({
      source: 'https://gregale.dev/docs/plans',
      billingInterval: 'month',
      pricesExcludeTax: true,
      currency: catalog.currency,
      plans: [
        { ...catalog.plans[0], computeOverage: { policy: 'hard-cap' } },
        ...catalog.plans.slice(1).map((plan) => ({
          ...plan,
          computeOverage: {
            policy: 'metered',
            pricePerGbRamHour: catalog.overagePerGbHour,
            subjectToSpendCap: true,
          },
        })),
      ],
    });
    for (const path of ['dist/pricing/index.html', 'dist/docs/plans/index.html']) {
      expect(readFileSync(path, 'utf8')).toContain(
        '<link rel="alternate" type="application/json" href="/pricing.json" />'
      );
    }
  });

  /**
   * Prerendered markup has to be *visible*, not merely present.
   *
   * Motion serialises its `initial` prop into the static HTML, so a
   * mount-triggered entrance above the fold ships as `style="opacity:0"` and
   * stays invisible until the bundle downloads and hydrates. The hero emblem
   * carries no animation, so it was the one thing that painted — the mark
   * alone on an otherwise blank page for as long as the network took.
   *
   * Below the fold is a different case and deliberately not asserted here:
   * `whileInView` content is supposed to start hidden.
   */
  describe('above-the-fold content paints without JS', () => {
    const landing = built ? readFileSync('dist/index.html', 'utf8') : '';

    function openingTag(tag: string): string {
      const m = landing.match(new RegExp(`<${tag}[^>]*>`));
      expect(m, `no <${tag}> in the prerendered landing page`).not.toBeNull();
      return m![0];
    }

    it('reserves the headline layout before the route JavaScript loads', () => {
      const styles = [...landing.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)]
        .map(([, href]) => readFileSync(`dist${href}`, 'utf8'))
        .join('\n');
      expect(styles).toContain('.hero-capability-slot');
      expect(styles).toMatch(/\.hero-capability-measure\s*\{[^}]*visibility:\s*hidden/);
    });

    it('serves a small emblem on phones and defers the footer logo', () => {
      const mobile = landing.match(/<source[^>]+media="\(max-width: 639px\)"[^>]*>/)?.[0] ?? '';
      for (const width of [300, 600]) {
        const path = `/gregale-frosted-${width}.webp`;
        expect(mobile).toContain(path);
        expect(readFileSync(`dist${path}`).length).toBeLessThan(64 * 1024);
      }
      expect(landing).toMatch(/<img(?=[^>]*loading="lazy")[^>]+src="\/logo.png"/);
      expect(landing).not.toContain('rel="preload" as="image" href="/logo.png"');
    });

    it('does not ship the nav hidden', () => {
      expect(openingTag('header')).not.toMatch(/opacity:\s*0/);
    });

    it('does not ship the headline hidden', () => {
      expect(openingTag('h1')).not.toMatch(/opacity:\s*0/);
    });

    it('does not let the emblem be the only thing painted', () => {
      // The emblem renders at opacity 1. If the headline needs JS to become
      // visible and the emblem does not, the mark flashes on its own.
      const emblem = landing.match(/<div[^>]*data-emblem[^>]*>/)?.[0] ?? '';
      expect(emblem).toContain('opacity:1');
      expect(openingTag('h1')).not.toMatch(/opacity:\s*0/);
    });
  });
});

/**
 * The JSON-LD block is the copy a search engine reads, and nothing in the
 * component tests covers it. Both guards below are for claims that were
 * wrong here while the visible page was right: a bare wake figure with its
 * measurement boundary stripped off, and an "open source" description of a
 * repository whose LICENSE is proprietary.
 */
describeBuilt('fonts', () => {
  // Self-hosted and content-hashed: every @font-face in the built CSS points at
  // /assets/<name>-<hash>.woff2, which vercel.json caches for a year, and no
  // rule still points at the unhashed /fonts/ path or at a CDN.
  it('are served as hashed assets from this origin', () => {
    const css = readdirSync('dist/assets')
      .filter((f) => f.endsWith('.css'))
      .map((f) => readFileSync(`dist/assets/${f}`, 'utf8'))
      .join('\n');
    const refs = css.match(/url\(\/assets\/[a-z0-9-]+-[A-Za-z0-9_-]+\.woff2\)/g) ?? [];
    expect(new Set(refs).size).toBe(8);
    expect(css).not.toMatch(/\/fonts\/|googleapis|gstatic|fontshare/);
    for (const ref of new Set(refs)) {
      expect(existsSync(`dist${ref.slice('url('.length, -1)}`), ref).toBe(true);
    }
  });
});

describeBuilt('structured data', () => {
  const ld = built
    ? (readFileSync('dist/index.html', 'utf8').match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
      )?.[1] ?? '')
    : '';

  it('is present on the landing page', () => {
    const graph = JSON.parse(ld)['@graph'] as {
      '@type': string;
      sameAs?: string[];
      offers?: { '@type': string; lowPrice?: number; highPrice?: number };
      featureList?: string[];
    }[];
    expect(graph).toBeInstanceOf(Array);
    const org = graph.find((node) => node['@type'] === 'Organization');
    expect(org?.sameAs).toContain('https://github.com/gregale-dev/benchmarks');
    expect(org?.sameAs).toContain('https://github.com/gregale-dev/community');
    const software = graph.find((node) => node['@type'] === 'SoftwareApplication');
    expect(software?.offers).toMatchObject({ '@type': 'AggregateOffer', lowPrice: 0 });
    expect(software?.featureList?.length).toBeGreaterThanOrEqual(9);
    const featureText = software?.featureList?.join(' | ') ?? '';
    for (const term of ['WebSockets', 'WAF', 'Redis', 'separate copy', 'MCP servers']) {
      expect(featureText).toContain(term);
    }
    // Features that are not open to every account stay out of the summary.
    expect(featureText).not.toMatch(/outbound API relay|tools\/list|control plane/);
  });

  it('gives every article, feature, solution, report, comparison and tool a breadcrumb trail', () => {
    const trailOf = (route: string) => {
      const html = readFileSync(`dist${route}/index.html`, 'utf8');
      const lists = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((match) => JSON.parse(match[1]))
        .flatMap((block) => block['@graph'] ?? [block])
        .filter((node: { '@type': string }) => node['@type'] === 'BreadcrumbList');
      expect(lists, route).toHaveLength(1);
      expect(lists[0]['@id'], route).toBe(`https://gregale.dev${route}#breadcrumbs`);
      return lists[0].itemListElement as { position: number; name: string; item: string }[];
    };
    const sections = [
      [ARTICLES_TITLE, '/articles', ARTICLES],
      [FEATURES_TITLE, '/features', FEATURES],
      [SOLUTIONS_TITLE, '/solutions', SOLUTIONS],
      [RESEARCH_TITLE, '/research', RESEARCH_PUBLICATIONS],
    ] as const;
    const trails: [string, [string, string][]][] = [
      ...sections.flatMap(([hub, hubPath, entries]) =>
        entries.map(({ slug, title }): [string, [string, string][]] => [
          `${hubPath}/${slug}`,
          [
            ['Home', ''],
            [hub, hubPath],
            [title, `${hubPath}/${slug}`],
          ],
        ])
      ),
      ...comparisons(parsePlanCatalog(readFileSync('content/docs/plans.md', 'utf8'))).map(
        ({ slug, competitor }): [string, [string, string][]] => [
          `/vs/${slug}`,
          [
            ['Home', ''],
            [`Gregale vs ${competitor}`, `/vs/${slug}`],
          ],
        ]
      ),
    ];
    trails.push(
      [
        '/tools',
        [
          ['Home', ''],
          ['Free tools', '/tools'],
        ],
      ],
      [
        '/tools/cron',
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['Cron expression generator', '/tools/cron'],
        ],
      ],
      ...CRON_PAGES.map(({ slug, expression }): [string, [string, string][]] => [
        `/tools/cron/${slug}`,
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['Cron expression generator', '/tools/cron'],
          [expression, `/tools/cron/${slug}`],
        ],
      ]),
      [
        '/tools/webhook-tester',
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['Webhook tester', '/tools/webhook-tester'],
        ],
      ],
      [
        '/tools/jwt-decoder',
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['JWT decoder', '/tools/jwt-decoder'],
        ],
      ],
      [
        '/tools/curl-converter',
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['curl converter', '/tools/curl-converter'],
        ],
      ],
      ...CURL_LANGUAGE_PAGES.map(({ slug, language }): [string, [string, string][]] => [
        `/tools/curl-converter/${slug}`,
        [
          ['Home', ''],
          ['Free tools', '/tools'],
          ['curl converter', '/tools/curl-converter'],
          [`curl to ${language}`, `/tools/curl-converter/${slug}`],
        ],
      ])
    );
    expect(trails.length).toBeGreaterThan(100);
    for (const [route, expected] of trails) {
      const trail = trailOf(route);
      expect(
        trail.map(({ position, name, item }) => [position, name, item]),
        route
      ).toEqual(
        expected.map(([name, path], index) => [
          index + 1,
          name,
          path ? `https://gregale.dev${path}` : 'https://gregale.dev/',
        ])
      );
      // Every crumb is a page that exists, not a guessed hub URL.
      for (const [, path] of expected)
        expect(existsSync(`dist${path}/index.html`), path).toBe(true);
    }
  });

  it('names the founders on the About page, the organisation and every article byline', () => {
    const ldOf = (html: string) =>
      [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(
        (match) => JSON.parse(match[1])['@graph'] as Record<string, unknown>[]
      );
    const names = ['Poyraz Küçükarslan', 'Bahadır Koşapınar'];

    const about = readFileSync('dist/about/index.html', 'utf8');
    expect(about).not.toContain('noindex');
    expect(about).toContain('type="text/markdown" href="/about.md"');
    const aboutGraph = ldOf(about);
    expect(aboutGraph.find((node) => node['@type'] === 'AboutPage')).toBeTruthy();
    const people = aboutGraph.filter((node) => node['@type'] === 'Person');
    expect(people.map((person) => person.name)).toEqual(names);
    expect(people[0]['@id']).toBe('https://gregale.dev/about#poyraz-kucukarslan');
    expect(people[0].sameAs).toEqual(['https://github.com/poyrazK']);
    expect(about).toContain('id="how-we-test"');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain('https://gregale.dev/about<');

    const org = ldOf(readFileSync('dist/index.html', 'utf8')).find(
      (node) => node['@type'] === 'Organization'
    ) as { founder?: { name: string }[] };
    expect(org.founder?.map((person) => person.name)).toEqual(names);

    const articleHtml = readFileSync('dist/articles/railway-alternatives/index.html', 'utf8');
    const article = ldOf(articleHtml).find((node) => node['@type'] === 'Article') as {
      author: { '@type': string; '@id': string; name: string }[];
    };
    expect(article.author.map((person) => person['@type'])).toEqual(['Person', 'Person']);
    expect(article.author.map((person) => person.name)).toEqual(names);
    for (const name of names) expect(articleHtml).toContain(name);
    expect(articleHtml).toContain('href="/about#how-we-test"');
    expect(articleHtml).toContain('href="/about"');
  });

  it('links key wedge pages directly from the landing page and publishes raw OpenAPI specs', () => {
    const landing = readFileSync('dist/index.html', 'utf8');
    for (const path of [
      '/articles/best-cloud-for-ai-coding-agents',
      '/articles/canary-deploys',
      '/articles/undo-bad-delete-postgres-point-in-time-restore',
      '/articles/mcp-server-hosting',
      '/research/paas-intermittent-api-cost-model-2026-11-25',
      '/research/firecracker-snapshot-restore-ssd-2026-09-09',
      '/openapi.yaml',
    ]) {
      expect(landing, path).toContain(`href="${path}"`);
    }

    const openApiJson = JSON.parse(readFileSync('dist/openapi.json', 'utf8'));
    expect(openApiJson.openapi).toMatch(/^3\./);
    expect(readFileSync('dist/openapi.yaml', 'utf8')).toContain('openapi:');

    const apiIndex = readFileSync('dist/docs/api/index.html', 'utf8');
    expect(apiIndex).toContain('type="application/yaml"');
    expect(apiIndex).toContain('href="/openapi.yaml"');
    expect(apiIndex).toContain('type="application/json"');
    expect(apiIndex).toContain('href="/openapi.json"');

    const llms = readFileSync('dist/llms.txt', 'utf8');
    expect(llms).toContain('https://gregale.dev/openapi.yaml');
    expect(llms).toContain('https://gregale.dev/openapi.json');
  });

  it('does not state the wake figure without its measurement boundary', () => {
    expect(ld).not.toMatch(/350\s*ms/);
  });

  it('does not call a proprietary product open source', () => {
    expect(ld).not.toMatch(/open[\s-]?source/i);
  });

  it('indexes /deploy, publishes deploy-button docs, and exposes them in llms.txt', () => {
    const deployHtml = readFileSync('dist/deploy/index.html', 'utf8');
    expect(deployHtml).not.toContain('name="robots"');
    expect(deployHtml).toContain('href="/docs/deploy-button"');

    const docHtml = readFileSync('dist/docs/deploy-button/index.html', 'utf8');
    const docMd = readFileSync('dist/docs/deploy-button.md', 'utf8');
    expect(docHtml).toContain('deploy-badge.svg');
    expect(docHtml).toContain('/deploy?repo=');
    expect(docMd).toContain('https://gregale.dev/deploy-badge.svg');
    expect(docMd).toContain('/deploy?repo=');

    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    expect(sitemap).toContain('<loc>https://gregale.dev/deploy</loc>');
    expect(sitemap).toContain('<loc>https://gregale.dev/docs/deploy-button</loc>');

    const llms = readFileSync('dist/llms.txt', 'utf8');
    expect(llms).toContain('https://gregale.dev/docs/deploy-button.md');
    expect(llms).toContain('https://gregale.dev/deploy?repo=');
  });

  it('ships valid JSON-LD graphs with no dangling @id refs and required Article fields', () => {
    const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((name) =>
      name.endsWith('index.html')
    );
    const dangling: string[] = [];
    const missingImage: string[] = [];
    const missingDatePub: string[] = [];
    const nonHomeWebSites: string[] = [];

    const collect = (
      obj: unknown,
      defined: Set<string>,
      refs: Set<string>,
      nodes: Record<string, unknown>[]
    ) => {
      if (Array.isArray(obj)) {
        for (const item of obj) collect(item, defined, refs, nodes);
        return;
      }
      if (!obj || typeof obj !== 'object') return;
      const rec = obj as Record<string, unknown>;
      if ('@type' in rec && typeof rec['@id'] === 'string') defined.add(rec['@id']);
      else if (Object.keys(rec).length === 1 && typeof rec['@id'] === 'string')
        refs.add(rec['@id']);
      if (typeof rec['@type'] === 'string') nodes.push(rec);
      for (const value of Object.values(rec)) collect(value, defined, refs, nodes);
    };

    for (const file of files) {
      const html = readFileSync(`dist/${file}`, 'utf8');
      const defined = new Set<string>();
      const refs = new Set<string>();
      const nodes: Record<string, unknown>[] = [];
      for (const match of html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
      )) {
        collect(JSON.parse(match[1]), defined, refs, nodes);
      }
      for (const ref of refs) {
        if (!defined.has(ref)) dangling.push(`${file}: ${ref}`);
      }
      for (const node of nodes) {
        if (node['@type'] === 'WebSite' && file !== 'index.html') {
          nonHomeWebSites.push(file);
        }
        if (node['@type'] === 'Article' || node['@type'] === 'TechArticle') {
          if (!node.image) missingImage.push(`${file} (${String(node['@type'])})`);
          if (node.dateModified && !node.datePublished) {
            missingDatePub.push(`${file} (${String(node['@type'])})`);
          }
        }
      }
    }

    expect(dangling).toEqual([]);
    expect(missingImage).toEqual([]);
    expect(missingDatePub).toEqual([]);
    expect(nonHomeWebSites).toEqual([]);
  });

  it('takes every framework guide from the code to a public app on its own domain', () => {
    // The proxy setting each framework needs for https links and visitor IPs.
    const proxySetting: Record<string, string> = {
      'deploy-django': 'SECURE_PROXY_SSL_HEADER = ',
      'deploy-fastapi': "--forwarded-allow-ips '*'",
      'deploy-flask': 'x_for=1, x_proto=1, x_host=0',
      'deploy-laravel': 'HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_PROTO',
      'deploy-express': 'app.set("trust proxy", 1)',
      'deploy-nestjs': 'app.set("trust proxy", 1)',
      'deploy-spring-boot': 'server.tomcat.remoteip.host-header=\n',
      'deploy-sveltekit': 'ADDRESS_HEADER=x-forwarded-for',
      'deploy-nuxt': '{ xForwardedFor: true }',
      'deploy-go': 'r.Header.Get("X-Forwarded-For")',
    };
    const overview = readFileSync('dist/docs/frameworks.md', 'utf8');
    for (const [slug, setting] of Object.entries(proxySetting)) {
      const page = readFileSync(`dist/docs/${slug}.md`, 'utf8');
      // A paid plan's new app answers 401 without this line.
      expect(page, slug).toContain('access: public');
      expect(page, slug).toContain('--no-require-authn');
      // The deploy creates the database and waits for it before migrating.
      expect(page, slug).toContain('postgres_major: 17');
      expect(page, slug).toContain('access: migration');
      expect(page, slug).toContain(setting);
      expect(page, slug).toMatch(/gregale domain verify \S+ --wait/);
      expect(page, slug).toContain('## What it costs');
      expect(page, slug).toContain('## Common errors');
      expect(overview, slug).toContain(`/docs/${slug}`);
    }
    // A cron reaches Django with an internal Host, which ALLOWED_HOSTS refuses.
    expect(readFileSync('dist/docs/deploy-django.md', 'utf8')).toContain('CronHostMiddleware');
  });

  it('ships compact llms.txt, llms-benchmarks.txt, /about.md, and /tools.md', () => {
    const llms = readFileSync('dist/llms.txt', 'utf8');
    expect(Buffer.byteLength(llms, 'utf8')).toBeLessThanOrEqual(LLMS_INDEX_MAX_BYTES);
    expect(llms).toContain('https://gregale.dev/articles.md');
    expect(llms).toContain('https://gregale.dev/tools.md');
    expect(llms).toContain('https://gregale.dev/llms-benchmarks.txt');
    for (const slug of FEATURED_ARTICLE_SLUGS) {
      expect(llms, slug).toContain(`https://gregale.dev/articles/${slug}.md`);
    }
    expect(existsSync('dist/llms-benchmarks.txt')).toBe(true);
    expect(existsSync('dist/about.md')).toBe(true);
    expect(existsSync('dist/tools.md')).toBe(true);
    expect(readFileSync('dist/tools/index.html', 'utf8')).toContain(
      'type="text/markdown" href="/tools.md"'
    );
  });
});
