import { START_FREE_CTA } from '@/lib/platform-claims';
import { Link, useRouterState } from '@tanstack/react-router';
import { ArrowRight, ArrowUpRight, Check } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { SweepLink } from '@/components/sweep-link';
import { Reveal } from './reveal';
import { TextReveal } from './text-reveal';
import { FloorGlow } from './floor-glow';
import { FooterStatusLink } from './footer-status';
import { LATEST_ARTICLES } from 'virtual:latest-articles';

// The directory uses landing anchors, public routes, and published docs.
export interface FooterLink {
  label: string;
  href: string;
  /** Leaves the site. Gets an icon and the usual rel hardening. */
  external?: boolean;
  /** Hint to crawlers not to follow machine-readable downloads (e.g. 7 MB OpenAPI spec). */
  nofollow?: boolean;
  /** An app route rather than an anchor, so the router handles it. */
  route?: '/login' | '/signup' | '/dashboard';
  /** A public app route without the marketing-to-product sweep. */
  publicRoute?:
    | '/status'
    | '/docs/api'
    | '/contact'
    | '/about'
    | '/features'
    | '/integrations'
    | '/integrations/claude-code'
    | '/integrations/chatgpt'
    | '/templates'
    | '/deploy'
    | '/will-it-run'
    | '/tools'
    | '/tools/cron'
    | '/tools/webhook-tester'
    | '/tools/jwt-decoder'
    | '/tools/curl-converter'
    | '/pricing'
    | '/solutions'
    | '/research'
    | '/articles';
  /** A comparison page: /vs/<slug>. */
  compare?: string;
  /** An article page: /articles/<slug>. */
  article?: string;
  /** A research kit page: /research/<slug>. */
  research?: string;
  /** A docs page. `true` is the docs index; a string is that page's slug. */
  doc?: true | string;
}

export const INTEGRATION_LINKS: FooterLink[] = [
  { label: 'All integrations', href: '/integrations', publicRoute: '/integrations' },
  {
    label: 'Gregale for Claude Code',
    href: '/integrations/claude-code',
    publicRoute: '/integrations/claude-code',
  },
  {
    label: 'Gregale for ChatGPT',
    href: '/integrations/chatgpt',
    publicRoute: '/integrations/chatgpt',
  },
];

/** Every /vs page. The docs footer lists them too. */
export const COMPARE_LINKS: FooterLink[] = [
  { label: 'Gregale vs Heroku', href: '/vs/heroku', compare: 'heroku' },
  { label: 'Gregale vs Render', href: '/vs/render', compare: 'render' },
  { label: 'Gregale vs Railway', href: '/vs/railway', compare: 'railway' },
  { label: 'Gregale vs Fly.io', href: '/vs/fly', compare: 'fly' },
  { label: 'Gregale vs Cloud Run', href: '/vs/cloud-run', compare: 'cloud-run' },
  { label: 'Gregale vs Vercel', href: '/vs/vercel', compare: 'vercel' },
  { label: 'Gregale vs Koyeb', href: '/vs/koyeb', compare: 'koyeb' },
  { label: 'Gregale vs Northflank', href: '/vs/northflank', compare: 'northflank' },
  { label: 'Gregale vs Coolify', href: '/vs/coolify', compare: 'coolify' },
  {
    label: 'Gregale vs Cloudflare Workers',
    href: '/vs/cloudflare-workers',
    compare: 'cloudflare-workers',
  },
  { label: 'Gregale vs AWS App Runner', href: '/vs/aws', compare: 'aws' },
  {
    label: 'Gregale vs DigitalOcean',
    href: '/vs/digitalocean',
    compare: 'digitalocean',
  },
  { label: 'Gregale vs Replit', href: '/vs/replit', compare: 'replit' },
  { label: 'Gregale vs Supabase', href: '/vs/supabase', compare: 'supabase' },
  { label: 'Gregale vs Netlify', href: '/vs/netlify', compare: 'netlify' },
  { label: 'Gregale vs a VPS', href: '/vs/vps', compare: 'vps' },
  { label: 'Gregale vs Kubernetes', href: '/vs/kubernetes', compare: 'kubernetes' },
  { label: 'Gregale vs Firebase', href: '/vs/firebase', compare: 'firebase' },
  { label: 'Gregale vs AWS Lambda', href: '/vs/aws-lambda', compare: 'aws-lambda' },
  { label: 'Gregale vs Deno Deploy', href: '/vs/deno-deploy', compare: 'deno-deploy' },
  { label: 'Gregale vs Laravel Cloud', href: '/vs/laravel-cloud', compare: 'laravel-cloud' },
];

/**
 * The newest articles. This footer and the docs footer both list them, so a
 * new article is one link away from the pages search engines revisit most: the
 * home page, the docs and each /vs page.
 */
export const LATEST_ARTICLE_LINKS: FooterLink[] = LATEST_ARTICLES.map(({ slug, title }) => ({
  label: title,
  href: `/articles/${slug}`,
  article: slug,
}));

const LINK_GROUPS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Deploy your API', href: '/#deploy' },
      { label: 'Solutions', href: '/solutions', publicRoute: '/solutions' },
      { label: 'Features', href: '/features', publicRoute: '/features' },
      ...INTEGRATION_LINKS,
      { label: 'Templates', href: '/templates', publicRoute: '/templates' },
      { label: 'Deploy from GitHub URL', href: '/deploy', publicRoute: '/deploy' },
      { label: 'Pricing', href: '/pricing', publicRoute: '/pricing' },
      { label: 'Will it run?', href: '/will-it-run', publicRoute: '/will-it-run' },
      { label: 'Free tools', href: '/tools', publicRoute: '/tools' },
      { label: 'Cron expression generator', href: '/tools/cron', publicRoute: '/tools/cron' },
      {
        label: 'Webhook tester',
        href: '/tools/webhook-tester',
        publicRoute: '/tools/webhook-tester',
      },
      { label: 'JWT decoder', href: '/tools/jwt-decoder', publicRoute: '/tools/jwt-decoder' },
      {
        label: 'curl converter',
        href: '/tools/curl-converter',
        publicRoute: '/tools/curl-converter',
      },
      { label: 'FAQ', href: '/#questions' },
      { label: 'Talk to a founder', href: '/contact', publicRoute: '/contact' },
      { label: 'About', href: '/about', publicRoute: '/about' },
    ],
  },
  { title: 'Compare', links: COMPARE_LINKS },
  {
    title: 'Runtimes',
    links: [
      { label: 'Node.js', href: '/docs/runtime-node', doc: 'runtime-node' },
      { label: 'Python', href: '/docs/runtime-python', doc: 'runtime-python' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'Scaling to zero', href: '/docs/scale-to-zero', doc: 'scale-to-zero' },
      { label: 'Research & Benchmarks', href: '/research', publicRoute: '/research' },
      { label: 'Articles', href: '/articles', publicRoute: '/articles' },
      { label: 'Storage', href: '/docs/storage', doc: 'storage' },
      {
        label: 'Preview environments',
        href: '/docs/preview-environments',
        doc: 'preview-environments',
      },
      { label: 'Trace propagation', href: '/docs/trace-propagation', doc: 'trace-propagation' },
      { label: 'Egress denylist', href: '/docs/egress-denylist', doc: 'egress-denylist' },
      { label: 'Canary rollbacks', href: '/articles/canary-deploys', article: 'canary-deploys' },
      {
        label: 'Undo a bad delete in Postgres',
        href: '/articles/undo-bad-delete-postgres-point-in-time-restore',
        article: 'undo-bad-delete-postgres-point-in-time-restore',
      },
      {
        label: 'PaaS idle cost model',
        href: '/research/paas-intermittent-api-cost-model-2026-11-25',
        research: 'paas-intermittent-api-cost-model-2026-11-25',
      },
      {
        label: 'Firecracker restore study',
        href: '/research/firecracker-snapshot-restore-ssd-2026-09-09',
        research: 'firecracker-snapshot-restore-ssd-2026-09-09',
      },
      {
        label: 'railway.json migration',
        href: '/articles/railway-json-config-as-code-deprecated',
        article: 'railway-json-config-as-code-deprecated',
      },
      {
        label: 'Cloud Run timeout limit',
        href: '/articles/cloud-run-timeout-limit',
        article: 'cloud-run-timeout-limit',
      },
      {
        label: 'Scale-to-zero pricing',
        href: '/articles/which-hosting-platforms-scale-to-zero',
        article: 'which-hosting-platforms-scale-to-zero',
      },
      {
        label: 'Streamlit without sleeping',
        href: '/articles/host-streamlit-app-without-sleeping',
        article: 'host-streamlit-app-without-sleeping',
      },
    ],
  },
  {
    title: 'Developers',
    links: [
      { label: 'Documentation', href: '/docs', doc: true },
      { label: 'Quickstart', href: '/docs/quickstart', doc: 'quickstart' },
      {
        label: 'Deploy from GitHub',
        href: '/docs/deploy-from-github',
        doc: 'deploy-from-github',
      },
      { label: 'CLI guide', href: '/docs/cli', doc: 'cli' },
      { label: 'API reference', href: '/docs/api', publicRoute: '/docs/api' },
      { label: 'OpenAPI spec (YAML)', href: '/openapi.yaml', nofollow: true },
      {
        label: 'Cloud for AI coding agents',
        href: '/articles/best-cloud-for-ai-coding-agents',
        article: 'best-cloud-for-ai-coding-agents',
      },
      {
        label: 'MCP server hosting',
        href: '/articles/mcp-server-hosting',
        article: 'mcp-server-hosting',
      },
      {
        label: 'Community Q&A',
        href: 'https://github.com/gregale-dev/community/discussions',
        external: true,
      },
    ],
  },
  {
    title: 'Trust & safety',
    links: [
      { label: 'System status', href: '/status', publicRoute: '/status' },
      { label: 'Compliance', href: '/docs/compliance', doc: 'compliance' },
      { label: 'Data Processing Agreement', href: '/docs/dpa', doc: 'dpa' },
      { label: 'Subprocessors', href: '/docs/subprocessors', doc: 'subprocessors' },
      { label: 'Security', href: '/docs/security', doc: 'security' },
      {
        label: 'Responsible disclosure',
        href: '/docs/responsible-disclosure',
        doc: 'responsible-disclosure',
      },
      // Served by apid through vercel.json, so plain anchors, not router links.
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Console', href: '/dashboard', route: '/dashboard' },
      { label: START_FREE_CTA, href: '/signup', route: '/signup' },
      { label: 'Sign in', href: '/login', route: '/login' },
    ],
  },
];

const TRUST_POINTS = ['GitHub deploys', 'Scale to zero', 'CLI, API & console'];

const LINK_CLASS =
  'group inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground';

/**
 * One link, rendered three ways.
 *
 * In-app routes go through the router so they preload and do not reload the
 * document; anchors and same-origin files served by `apid` (the OpenAPI
 * document, `security.txt`) are plain `<a>`, because the router does not own
 * those paths and would 404 them.
 */
export function FooterAnchor({ link }: { link: FooterLink }) {
  const icon = link.external && (
    <ArrowUpRight className="h-3 w-3 -translate-x-0.5 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
  );

  // Docs are lateral navigation, so they get a plain router link. The sweep is
  // reserved for the hand-off from marketing into the product.
  if (link.doc === true) {
    return (
      <Link to="/docs" className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (link.compare) {
    return (
      <Link to="/vs/$slug" params={{ slug: link.compare }} className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (link.article) {
    return (
      <Link to="/articles/$slug" params={{ slug: link.article }} className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (link.research) {
    return (
      <Link to="/research/$slug" params={{ slug: link.research }} className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (typeof link.doc === 'string') {
    return (
      <Link to="/docs/$slug" params={{ slug: link.doc }} className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (link.publicRoute === '/status') {
    return <FooterStatusLink className={LINK_CLASS}>{link.label}</FooterStatusLink>;
  }

  if (link.publicRoute) {
    return (
      <Link to={link.publicRoute} className={LINK_CLASS}>
        {link.label}
      </Link>
    );
  }

  if (link.route) {
    return (
      <SweepLink to={link.route} cta="footer" className={LINK_CLASS}>
        {link.label}
      </SweepLink>
    );
  }

  const rel = [
    ...(link.external ? ['noopener', 'noreferrer'] : []),
    ...(link.nofollow ? ['nofollow'] : []),
  ];
  return (
    <a
      href={link.href}
      className={LINK_CLASS}
      // noopener is the security-relevant half; noreferrer keeps the referrer
      // off third parties.
      {...(link.external ? { target: '_blank' } : {})}
      {...(rel.length ? { rel: rel.join(' ') } : {})}
    >
      {link.label}
      {icon}
    </a>
  );
}

export function Footer() {
  // An article page leaves itself out of the list rather than linking to itself.
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const current = pathname.replace(/\/$/, '');
  const latest = LATEST_ARTICLE_LINKS.filter((link) => link.href !== current);
  return (
    <footer className="relative overflow-hidden border-t border-border">
      {/* The floor glow — Dia's footer gradient in the mint ramp. Anchored to
          the very bottom and rising into view; the wordmark and bottom bar
          sit in front of it, the CTA panel above it. */}
      {/* The directory is six columns now, which stacks into three tall rows on
          a phone. The glow is pinned lower there so it stays a floor under the
          wordmark rather than rising behind the links. */}
      <FloorGlow blur={28} className="absolute inset-x-0 bottom-0 h-[34%] sm:h-[46%] lg:h-[50%]" />

      {/* Readability scrim over the CTA and link bands, clearing before the
          glow's brightest band so the floor stays plainly lit. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, color-mix(in srgb, var(--background) 92%, transparent) 0%, color-mix(in srgb, var(--background) 88%, transparent) 62%, color-mix(in srgb, var(--background) 45%, transparent) 78%, transparent 90%)',
        }}
      />

      {/* Hairline that brightens toward the center, separating the footer from the page. */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background:
            'linear-gradient(to right, transparent, rgba(0,206,145,0.55) 50%, transparent)',
        }}
      />

      {/* Closing CTA — contained panel so the conversion moment has edges */}
      <section className="relative px-4 pb-16 pt-20 sm:px-6 sm:pt-24">
        {/* Translucent with a heavy blur, so the footer-wide dissolve reads
            through the panel as a soft glow rather than as dots under text. */}
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-2xl border border-border bg-card/55 px-6 py-14 text-center backdrop-blur-2xl sm:px-12 sm:py-16">
          {/* Lit top edge, brightest at center */}
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-px"
            style={{
              background:
                'linear-gradient(to right, transparent, rgba(0,206,145,0.6) 50%, transparent)',
            }}
          />

          {/* The heading animates per word, so it sits outside the block
              Reveal — nesting the two would fight over the same transform. */}
          <TextReveal
            as="h2"
            className="relative mt-5 text-4xl leading-[1.08] sm:text-5xl"
            delay={0.1}
            segments={[
              { text: 'Start with your API.' },
              { text: 'Grow from there.', className: 'text-brand' },
            ]}
          />

          {/* Everything below the headline arrives together, once the words
              have landed. */}
          <Reveal delay={0.45}>
            <p className="relative mx-auto mt-4 max-w-md text-balance text-muted-foreground">
              Deploy your API today. Bring the services and background work around it onto Gregale
              as you grow.
            </p>

            <div className="relative mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                asChild
                variant="cta"
                size="lg"
                className="group h-11 gap-2 rounded-full px-7"
              >
                <SweepLink to="/signup" cta="footer">
                  {START_FREE_CTA}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </SweepLink>
              </Button>
              <Link
                to="/docs"
                className="group relative isolate flex h-11 min-w-0 items-center overflow-hidden rounded-full border border-border bg-card/70 pl-5 pr-2 text-left font-mono text-sm text-muted-foreground outline-none backdrop-blur-sm transition-[box-shadow,border-color] duration-300 hover:border-brand/40 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
              >
                <span className="relative z-10 flex min-w-0 flex-1 items-center gap-3">
                  Read the docs
                  <span className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground group-hover:bg-secondary">
                    <ArrowRight className="size-3.5" />
                  </span>
                </span>
              </Link>
            </div>

            <ul className="relative mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              {TRUST_POINTS.map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <Check className="h-3 w-3 shrink-0 text-brand" />
                  <span className="label-mono text-muted-foreground">{point}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Link directory. The mark sits in its own narrow column at the far
          left and the six groups share the rest evenly, so the eye reads one
          band of headings rather than a brand block and some lists. No rules
          between columns: the whitespace does that work. */}
      <div className="relative mx-auto max-w-[88rem] px-4 sm:px-8">
        {/* Full titles need more room than a directory column gives them. */}
        <nav aria-label="Latest articles" className="border-t border-border py-12">
          <h3 className="text-sm font-medium text-foreground">Latest articles</h3>
          <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {latest.map((link) => (
              <li key={link.href}>
                <FooterAnchor link={link} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid grid-cols-2 gap-x-8 gap-y-10 border-t border-border py-16 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10 xl:grid-cols-[15rem_repeat(7,minmax(0,1fr))]">
          {/* Brand mark. Spans the full row on small screens so the columns
              below it start clean. */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 lg:pr-10">
            <Link to="/" className="inline-flex items-center" aria-label="Gregale home">
              <img
                loading="lazy"
                src="/logo.png"
                alt="Gregale"
                width={75}
                height={28}
                className="h-7 w-auto"
              />
            </Link>
            {/* The copyright rides with the mark. Below the columns it landed
                three quarters of the way down the footer, which is inside the
                floor glow — grey text on a rising green wash. Here it sits on
                the same clean ground as the links. */}
            <p className="mt-6 text-xs text-muted-foreground">
              © {new Date().getFullYear()} Gregale. All rights reserved.
            </p>
          </div>

          {LINK_GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h3 className="text-sm font-medium text-foreground">{group.title}</h3>
              <ul className="mt-4 flex flex-col gap-3">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <FooterAnchor link={link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Oversized wordmark, clipped by the footer's bottom edge, and now the
          last thing on the page — nothing follows it, so the crop is the end
          of the document rather than a seam before another band. It sits in
          front of the dissolve, so it needs real ink: dark where it meets the
          link band, easing off as it drops out of the frame. */}
      <div aria-hidden className="pointer-events-none relative z-10 select-none overflow-hidden">
        <p className="translate-y-[22%] bg-gradient-to-b from-foreground via-[#0f3d2b] to-brand bg-clip-text text-center text-[19vw] font-semibold leading-[0.75] tracking-[-0.05em] text-transparent">
          GREGALE
        </p>
      </div>
    </footer>
  );
}
