import { existsSync, readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { buildApiReference } from '@/lib/api-reference/build';
import { ARTICLES } from '@/lib/articles';
import { COMPARISON_SLUGS } from '@/lib/compare';
import { slugifyHeading } from '@/lib/doc-markdown';
import { securityHeaders } from '@/lib/security-headers';

interface Route {
  src?: string;
  dest?: string;
  methods?: string[];
  status?: number;
  has?: { type: string; key: string; value?: string }[];
  headers?: Record<string, string>;
  continue?: boolean;
  transforms?: {
    type: string;
    op: string;
    target: { key: string };
    args?: string | string[];
    env?: string[];
  }[];
}

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  routes: Route[];
};

// Guides whose content moved into another page.
const MERGED_GUIDES = [
  'ai-agent-workflow-human-approval',
  'anubis-alternative-managed-proof-of-work-scale-to-zero',
  'aws-app-runner-pricing-quiet-hours',
  'azure-container-apps-alternatives',
  'can-netlify-host-a-backend',
  'canary-vs-blue-green-vs-rolling-deployment',
  'celery-bullmq-to-durable-workflows',
  'codex-deploy-production-safely',
  'cron-404-after-rollback',
  'cursor-deploy-production-safely',
  'deploy-fastapi-backend-nextjs-vercel',
  'deploy-fastapi-sse-streaming',
  'deploy-react-fastapi-same-domain',
  'digitalocean-app-platform-alternatives',
  'dokploy-alternatives',
  'download-files-after-a-background-job-finishes',
  'fastapi-pr-preview-supabase-branch',
  'free-backend-hosting-tiers-compared',
  'free-discord-bot-hosting-24-7',
  'free-flask-hosting',
  'free-telegram-bot-hosting-24-7',
  'gemini-cli-deploy-production-safely',
  'host-bun-hono-postgres-api',
  'host-django-postgres-migrations-rollback',
  'host-go-api-scale-to-zero',
  'hosting-per-seat-pricing-compared',
  'inngest-alternatives',
  'koyeb-alternatives',
  'lovable-python-backend-fastapi',
  'mcp-oauth-401-unauthorized-protected-resource-metadata',
  'mcp-streamable-http-cors-session-id-error',
  'mcp-tools-list-timeout-schema-drift-deploy',
  'microvm-suspend-vs-pause-in-ram-fly-koyeb-unikraft',
  'migrate-val-town-mcp-server-to-gregale',
  'neon-postgres-pricing-bursty-workload',
  'nixpacks-deprecated-move-to-railpack',
  'per-route-request-timeout',
  'postgres-separate-migration-role-vs-app-role',
  'private-object-storage-without-s3-iam',
  'pythonanywhere-free-tier-fastapi-always-on',
  'render-vs-railway-vs-flyio',
  'replit-alternatives',
  'retry-failed-cron-jobs',
  'run-python-script-on-schedule-without-server',
  'scale-to-zero-pricing-compared',
  'scheduled-workflow-retries-overlap',
  'shared-cors-allowlist-multiple-apis',
  'spring-boot-docker-memory',
  'undo-bad-redirect-without-redeploying',
  'websocket-hibernation-fastly-fanout-pushpin-alternatives',
  'who-triggered-my-deployment',
  'workflow-sleep-3-days-cost-compared',
];

const markdownAnchors = (body: string) =>
  [...body.matchAll(/^#{2,4} (.+)$/gm)].map(([, heading]) => slugifyHeading(heading));

describe('public hosting contract', () => {
  it.each(['/terms', '/privacy', '/acceptable-use'])(
    'serves %s from apid before the site fallbacks',
    (path) => {
      for (const method of ['GET', 'HEAD']) {
        const route = config.routes.find(
          (candidate) =>
            candidate.src &&
            !candidate.continue &&
            (!candidate.methods || candidate.methods.includes(method)) &&
            new RegExp(candidate.src).test(path)
        );

        expect(route?.dest).toBe(`https://api.gregale.dev${path}`);
        expect(route?.status).toBeUndefined();
      }
    }
  );

  // Cloudflare sets the visitor's address and a shared secret on gregale.dev
  // requests bound for apid, which believes the address only next to the secret
  // (faas ADR-20261129074240 amendment 2). Vercel must pass both on untouched:
  // it also answers clients that skip Cloudflare, so adding the secret here
  // would vouch for an address the client chose.
  it('never adds or changes the visitor headers on requests it proxies to apid', () => {
    const proxied = config.routes.filter((route) =>
      route.dest?.startsWith('https://api.gregale.dev/')
    );
    expect(proxied.length).toBeGreaterThan(0);
    for (const route of proxied) {
      expect(route.transforms, route.src).toBeUndefined();
    }
    expect(JSON.stringify(config)).not.toContain('GREGALE_WEB_PROXY_SECRET');
  });

  it('removes the visitor headers from every request it proxies to anyone else', () => {
    const external = config.routes.filter(
      (route) =>
        /^https?:/.test(route.dest ?? '') && !route.dest?.startsWith('https://api.gregale.dev/')
    );
    expect(external.length).toBeGreaterThan(0);
    for (const route of external) {
      expect(route.transforms, route.src).toEqual(
        ['x-gregale-web-proxy-secret', 'x-gregale-visitor-ip'].map((key) => ({
          type: 'request.headers',
          op: 'delete',
          target: { key },
        }))
      );
    }
  });

  it.each([
    ['POST', '/signup'],
    ['POST', '/v1/auth/signup'],
    ['POST', '/v1/auth/signup/magic-link'],
    ['GET', '/v1/auth/github/callback'],
    ['GET', '/v1/auth/google/callback'],
  ])('sends the %s %s sign-up step to apid', (method, path) => {
    const route = config.routes.find(
      (candidate) =>
        candidate.src &&
        !candidate.continue &&
        (!candidate.methods || candidate.methods.includes(method)) &&
        new RegExp(candidate.src).test(path)
    );

    expect(route?.dest).toMatch(/^https:\/\/api\.gregale\.dev\//);
    expect(route?.transforms).toBeUndefined();
  });

  it.each(['GET', 'POST'])('sends the MFA %s to apid before any app or 404 fallback', (method) => {
    const request = new URL(
      '/dashboard/mfa?next=%2Fcli-auth%3Fcode%3Dfixture%26return%3Dmcp',
      'https://gregale.dev'
    );
    const route = config.routes.find(
      (candidate) =>
        candidate.src &&
        !candidate.continue &&
        (!candidate.methods || candidate.methods.includes(method)) &&
        new RegExp(candidate.src).test(request.pathname)
    );

    expect(route?.dest).toBe('https://api.gregale.dev/dashboard/mfa');
    expect(route?.status).toBeUndefined();
  });

  it('serves the OpenAI plugin domain challenge as plain text', () => {
    // OpenAI verifies the MCP server's domain from a parent hostname:
    // https://gregale.dev/.well-known/openai-apps-challenge holds the token.
    const token = readFileSync('public/.well-known/openai-apps-challenge', 'utf8');
    expect(token).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const rule = config.routes
      .slice(0, filesystem)
      .find(
        (route) =>
          route.continue &&
          route.headers?.['Content-Type'] === 'text/plain; charset=utf-8' &&
          new RegExp(route.src!).test('/.well-known/openai-apps-challenge')
      );
    expect(rule).toBeDefined();
  });

  it('keeps MFA server-rendered on alternate static hosts too', () => {
    const rules = readFileSync('public/_redirects', 'utf8')
      .split('\n')
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.trim().split(/\s+/));

    expect(rules.find(([source]) => source === '/dashboard/mfa')).toEqual([
      '/dashboard/mfa',
      'https://api.gregale.dev/dashboard/mfa',
      '200',
    ]);
  });

  it('returns a host-level 404 for unknown documentation routes', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const docs404 = config.routes.findIndex(
      (route) => route.src === '^/docs(?:/.*)?$' && route.status === 404
    );
    const spa = config.routes.findIndex((route) => route.dest === '/index.html');

    expect(docs404).toBeGreaterThan(filesystem);
    expect(spa).toBeGreaterThan(docs404);
    expect(config.routes[docs404]?.dest).toBe('/404.html');
  });

  it('serves every API reference page instead of collapsing it onto /docs/api', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const edgeRule = (path: string) =>
      config.routes
        .slice(0, filesystem)
        .find((route) => route.src && !route.continue && new RegExp(route.src).test(path));
    const groups = buildApiReference(load(readFileSync('api/openapi.yaml', 'utf8')));

    expect(groups.length).toBeGreaterThan(0);
    for (const { id } of groups) expect(edgeRule(`/docs/api/${id}`)).toBeUndefined();
    // Guide child paths still collapse onto their parent guide.
    const child = edgeRule('/docs/build/limits');
    expect(child?.status).toBe(308);
    expect(
      '/docs/build/limits'.replace(new RegExp(child?.src ?? ''), child?.headers?.Location ?? '')
    ).toBe('/docs/build');
  });

  it('applies the browser security boundary to every route', () => {
    const apiEnd = config.routes.findIndex((route) => route.src === '^/logout$');
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const boundary = config.routes.findIndex(
      (route) => route.src === '^/(.*)$' && route.continue === true
    );

    expect(boundary).toBeGreaterThan(apiEnd);
    expect(boundary).toBeLessThan(filesystem);
  });

  it('serves exactly the policy src/lib/security-headers.ts defines', () => {
    const boundary = config.routes.find(
      (route) => route.src === '^/(.*)$' && route.continue === true
    );
    // On failure: copy `securityHeaders('production')` into vercel.json —
    // Vercel reads JSON, so the literal is a copy and this test keeps it honest.
    expect(boundary?.headers).toEqual(securityHeaders('production'));
  });

  it('opens CORS and content-negotiates Markdown for public agent discovery paths', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const preFs = config.routes.slice(0, filesystem);

    const corsRule = preFs.find(
      (route) => route.continue && route.headers?.['Access-Control-Allow-Origin'] === '*'
    );
    expect(corsRule?.src).toBeDefined();
    for (const path of [
      '/llms.txt',
      '/llms-full.txt',
      '/llms-small.txt',
      '/llms-benchmarks.txt',
      '/pricing.json',
      '/.well-known/mcp/server-card.json',
      '/.well-known/agent-skills/index.json',
      '/.well-known/agent-skills/gregale-deploy/SKILL.md',
      '/agents.md',
      '/auth.md',
      '/openapi.yaml',
      '/openapi.json',
      '/docs/quickstart.md',
      '/articles/canary-deploys.md',
      '/vs/vercel.md',
      '/index.md',
      '/pricing.md',
      '/docs.md',
      '/articles.md',
      '/research.md',
      '/about.md',
      '/tools.md',
    ]) {
      expect(new RegExp(corsRule!.src!).test(path), path).toBe(true);
    }

    // The sign-in proxy owns /auth and /auth/*, not the agents' sign-in page.
    const proxied = (path: string) =>
      config.routes.some(
        (route) =>
          route.src &&
          !route.continue &&
          route.dest?.startsWith('https://api.gregale.dev') &&
          new RegExp(route.src).test(path)
      );
    expect(proxied('/auth/login')).toBe(true);
    expect(proxied('/auth.md')).toBe(false);

    const mdRewrite = (path: string) =>
      preFs.find(
        (route) =>
          route.src &&
          !route.continue &&
          route.has?.some((cond) => cond.key === 'accept' && cond.value === '.*text/markdown.*') &&
          new RegExp(route.src).test(path)
      );

    expect(mdRewrite('/docs/quickstart')?.dest).toBe('/docs/$1.md');
    expect(mdRewrite('/articles/best-cloud-for-ai-coding-agents')?.dest).toBe('/$1/$2.md');
    expect(mdRewrite('/vs/cloud-run')?.dest).toBe('/$1/$2.md');
    expect(mdRewrite('/')?.dest).toBe('/index.md');
    for (const path of ['/pricing', '/docs', '/articles', '/research', '/about', '/tools']) {
      expect(mdRewrite(path)?.dest, path).toBe('/$1.md');
    }
    expect(mdRewrite('/dashboard')).toBeUndefined();
    expect(mdRewrite('/status')).toBeUndefined();
    expect(mdRewrite('/docs/api')).toBeUndefined();
    expect(mdRewrite('/docs/api/apps')).toBeUndefined();

    // A cache must not hand the Markdown copy to a browser, or the page to an agent.
    const varies = (path: string) =>
      preFs.some(
        (route) =>
          route.continue && route.headers?.Vary === 'Accept' && new RegExp(route.src!).test(path)
      );
    for (const path of [
      '/',
      '/pricing',
      '/docs',
      '/articles',
      '/research',
      '/about',
      '/tools',
      '/docs/quickstart',
    ]) {
      expect(varies(path), path).toBe(true);
    }

    const yamlHeader = preFs.find((route) => route.continue && route.src === '^/openapi\\.yaml$');
    expect(yamlHeader?.headers?.['Content-Type']).toBe('application/yaml; charset=utf-8');
  });

  it('caches public prerendered HTML at the edge without caching private or auth routes', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const preFs = config.routes.slice(0, filesystem);
    const edgeCache = preFs.find(
      (route) => route.continue && route.headers?.['Cache-Control']?.includes('s-maxage=3600')
    );
    expect(edgeCache?.src).toBeDefined();
    const re = new RegExp(edgeCache!.src!);
    for (const path of [
      '/',
      '/pricing',
      '/tools',
      '/tools/cron/every-5-minutes',
      '/docs/quickstart',
      '/docs/api/apps',
      '/articles/cloud-run-timeout-limit',
      '/vs/vercel',
    ]) {
      expect(re.test(path), path).toBe(true);
    }
    for (const path of [
      '/dashboard',
      '/dashboard/apps',
      '/onboarding',
      '/invite/abc',
      '/login',
      '/signup',
      '/status/incidents/123',
      '/terms',
      '/privacy',
      '/llms.txt',
      '/openapi.yaml',
    ]) {
      expect(re.test(path), path).toBe(false);
    }
  });

  it('sends each merged guide, and its Markdown copy, to the page that covers it now', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const preFs = config.routes.slice(0, filesystem);
    const target = (path: string) => {
      const route = preFs.find((r) => r.src && !r.continue && new RegExp(r.src).test(path));
      expect(route?.status, path).toBe(308);
      return path.replace(new RegExp(route!.src!), route!.headers!.Location);
    };
    const published = new Set(ARTICLES.map((article) => article.slug));

    for (const slug of MERGED_GUIDES) {
      expect(published.has(slug), slug).toBe(false);
      expect(existsSync(`content/articles/${slug}.md`), slug).toBe(false);

      const [page, anchor] = target(`/articles/${slug}`).split('#');
      expect(target(`/articles/${slug}/`), slug).toBe(anchor ? `${page}#${anchor}` : page);
      expect(target(`/articles/${slug}.md`).split('#')[0], slug).toBe(`${page}.md`);

      const [, section, name] = page.split('/');
      if (section === 'vs') {
        expect(COMPARISON_SLUGS, page).toContain(name);
        continue;
      }
      if (section === 'articles') expect(published.has(name), page).toBe(true);
      const body = readFileSync(`content/${section}/${name}.md`, 'utf8');
      if (anchor) expect(markdownAnchors(body), `${page}#${anchor}`).toContain(anchor);
    }
  });

  it('normalizes trailing slashes, redirects /docs/api-monetization, and marks machine/invite paths noindex', () => {
    const filesystem = config.routes.findIndex((route) => 'handle' in route);
    const preFs = config.routes.slice(0, filesystem);

    const apiMonetization = preFs.find(
      (route) =>
        route.src && !route.continue && new RegExp(route.src).test('/docs/api-monetization')
    );
    expect(apiMonetization).toMatchObject({ status: 308, headers: { Location: '/docs/billing' } });

    const trailing = preFs.find(
      (route) =>
        route.src &&
        !route.continue &&
        route.status === 308 &&
        new RegExp(route.src).test('/articles/cloud-run-timeout-limit/')
    );
    expect(trailing).toBeDefined();
    expect(
      '/articles/cloud-run-timeout-limit/'.replace(
        new RegExp(trailing!.src!),
        trailing!.headers!.Location
      )
    ).toBe('/articles/cloud-run-timeout-limit');
    expect(new RegExp(trailing!.src!).test('/')).toBe(false);

    const noindexFiles = preFs.find(
      (route) => route.continue && route.headers?.['X-Robots-Tag'] === 'noindex'
    );
    expect(noindexFiles?.src).toBeDefined();
    for (const file of [
      '/llms.txt',
      '/llms-small.txt',
      '/llms-benchmarks.txt',
      '/llms-full.txt',
      '/openapi.yaml',
      '/openapi.json',
      '/pricing.json',
    ]) {
      expect(new RegExp(noindexFiles!.src!).test(file), file).toBe(true);
    }
    const secTxt = preFs.find((route) => route.src === '^/\\.well-known/security\\.txt$');
    expect(secTxt?.headers?.['X-Robots-Tag']).toBe('noindex');

    const invite = fallbackFor('/invite/example-token');
    expect(invite?.headers?.['X-Robots-Tag']).toBe('noindex, nofollow');
  });
});

it('loads fonts from this origin, not a CDN', () => {
  // The policy is `font-src 'self'` and `style-src 'self'`; a CDN tag in the
  // document would be blocked, and a CDN rule in the stylesheet likewise.
  const thirdParty = /fonts\.googleapis\.com|fonts\.gstatic\.com|fontshare\.com/;
  expect(readFileSync('index.html', 'utf8')).not.toMatch(thirdParty);
  const fonts = readFileSync('src/fonts.css', 'utf8');
  expect(fonts).not.toMatch(thirdParty);
  for (const family of ['Familjen Grotesk', 'Spline Sans Mono', 'Satoshi']) {
    expect(fonts).toContain(`font-family: '${family}'`);
  }
  // Relative, so Vite content-hashes the files into /assets/, where the
  // immutable cache rule above already applies; see prerender.test.ts.
  expect(fonts.match(/url\('\.\/fonts\/[a-z0-9-]+\.woff2'\)/g)).toHaveLength(8);
});

/** Model only the post-filesystem fallbacks: published documents and assets
 * have already resolved; missing routes must never receive the landing shell. */
function fallbackFor(path: string) {
  const filesystem = config.routes.findIndex((route) => 'handle' in route);
  return config.routes
    .slice(filesystem + 1)
    .find((route) => route.src && new RegExp(route.src).test(path));
}

it.each(['/not-a-page', '/dashboard/not-a-page', '/assets/missing.js', '/docs/not-a-page'])(
  'returns 404 for an unpublished URL %s',
  (path) => {
    expect(fallbackFor(path)).toMatchObject({ status: 404, dest: '/404.html' });
  }
);

it('preserves every registered app route as a deep link', () => {
  const source = readFileSync('src/routeTree.gen.ts', 'utf8');
  // The component gallery is dev-only and must 404 in production.
  const devOnly = new Set(['/dashboard/kit']);
  const paths = [...source.matchAll(/^ {2}'(\/(?:dashboard|onboarding|invite)[^']*)': typeof/gm)]
    .map((match) => match[1])
    .filter((path) => !devOnly.has(path));
  expect(paths.length).toBeGreaterThan(40);
  for (const path of paths) {
    // A route id's trailing `_` un-nests it from its parent's layout
    // (`releases_/$id/approval`); the URL has no underscore.
    const concrete = path.replace(/\$[^/]+/g, 'example-id').replace(/_(?=\/|$)/g, '');
    expect(fallbackFor(concrete), concrete).toMatchObject({ dest: '/index.html' });
    expect(fallbackFor(concrete)?.status, concrete).not.toBe(404);
  }
});

it('keeps the alternate static-host rules scoped to registered app routes', () => {
  const redirects = readFileSync('public/_redirects', 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.trim().split(/\s+/));
  const appRules = redirects.filter(([, target]) => target === '/index.html');
  expect(appRules.length).toBeGreaterThan(40);
  for (const [source] of appRules) {
    expect(source).not.toContain('*');
    expect(fallbackFor(source.replace(/:[^/]+/g, 'example-id'))?.dest).toBe('/index.html');
  }
});
