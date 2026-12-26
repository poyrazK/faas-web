import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANSWER_ARTICLES,
  ARTICLE_TOPICS,
  ARTICLES,
  alternativesArticle,
  comparisonArticles,
  groupedArticles,
} from './articles';
import { estimateHosting, presets } from './hosting-estimate';
import { SOLUTIONS } from './solutions';
import { runtimeTimings } from './runtime-timings';
import { COMPARISON_SLUGS } from './compare';
import { PLAN_CATALOG, formatPlanPrice } from './plan-catalog';
import { DOC_ENTRIES } from './docs-manifest';

const bodies = import.meta.glob<string>('../../content/articles/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const body = (slug: string) => bodies[`../../content/articles/${slug}.md`];

const sources = import.meta.glob<string>(
  [
    '../../content/docs/agent-approval-settings.md',
    '../../content/docs/pr-preview-settings.md',
    '../../content/docs/pr-preview-create.md',
    '../../content/docs/pr-preview-ci.md',
    '../../content/docs/github-deploy-after-ci.md',
    '../../content/docs/postgres.md',
    '../../content/docs/postgres-*.md',
    '../../content/docs/compose-*.md',
    '../../content/docs/container-*.md',
    '../../content/docs/multi-service.md',
    '../../content/docs/migrate-from-koyeb.md',
    '../../content/docs/networking.md',
    '../../content/docs/realtime.md',
    '../../content/docs/inbound-webhooks.md',
    '../../content/docs/outbound-integrations.md',
    '../../content/docs/code-workflows.md',
    '../../content/docs/secrets.md',
    '../../content/docs/secrets-reload.md',
    '../../content/docs/companions.md',
    '../../content/docs/queue-pull-leases.md',
    '../../content/docs/cost-controls.md',
    '../../content/docs/tracing.md',
    '../../content/docs/scaling-policy.md',
    '../../content/docs/synthetic-checks.md',
    '../../content/docs/static-egress-ip.md',
    '../../content/docs/project-releases.md',
    '../../content/docs/service-release-graphs.md',
    '../../content/docs/service-bindings.md',
    '../../content/docs/binding-verification-runs.md',
    '../../content/docs/release-controls.md',
    '../../content/docs/edge-rules.md',
    '../../content/docs/edge-rule-trace.md',
    '../../content/docs/crons.md',
    '../../content/docs/event-driven.md',
    '../../content/docs/object-storage.md',
    '../../content/docs/egress-denylist.md',
    '../../content/docs/stored-workflows-recovery.md',
    '../../content/docs/stored-workflows-*.md',
    '../../content/docs/container-compatibility.md',
    '../../content/docs/registry-credentials.md',
    '../../content/docs/rollouts.md',
    '../../content/docs/jobs.md',
    '../../content/docs/security.md',
    '../../content/docs/storage.md',
    '../../content/docs/scale-to-zero.md',
    '../../content/docs/scale-to-zero-*.md',
    '../../content/docs/releases.md',
    '../../content/docs/auth.md',
    '../../content/docs/deploy-from-github.md',
    '../../content/docs/migrate-from-railway.md',
    '../../content/docs/migrate-from-render.md',
    '../../content/docs/frameworks.md',
    '../../content/docs/deploy-rust.md',
    '../../content/docs/mcp-hosting.md',
    '../../content/docs/build.md',
    '../../content/docs/plans.md',
    '../../content/docs/multi-service.md',
    '../../content/docs/cli-command-tree.md',
    '../../content/docs/account.md',
    '../../content/docs/env.md',
    '../../content/docs/dpa.md',
    '../../content/docs/sdks.md',
    '../../content/docs/postgres-migration-role-vs-app-role.md',
    '../../content/docs/postgres-custom-roles.md',
    '../../public/research/firecracker-snapshot-restore-ssd-2026-09-09/summary.json',
    '../../public/research/intermittent-fastapi-cost-2026-11-24/summary.json',
    '../../public/research/paas-intermittent-api-cost-model-2026-11-25/summary.json',
    '../../api/openapi.yaml',
  ],
  { query: '?raw', import: 'default', eager: true }
);

/** The Postgres overview and its task guides, which together state the Postgres facts. */
const postgresDocs = (): string =>
  [
    sources['../../content/docs/postgres.md'],
    ...DOC_ENTRIES.filter((entry) => entry.guideOf === 'postgres').map(
      (entry) => sources[`../../content/docs/${entry.slug}.md`]
    ),
  ].join('\n\n');

/** An overview page and the task guides split out of it, which together state its facts. */
const withGuides = (slug: string): string =>
  [
    sources[`../../content/docs/${slug}.md`],
    ...DOC_ENTRIES.filter((entry) => entry.guideOf === slug).map(
      (entry) => sources[`../../content/docs/${entry.slug}.md`]
    ),
  ].join('\n\n');

const ROUNDUPS = ARTICLES.filter((article) => article.alternativesTo);

describe('articles', () => {
  it('partitions all articles cleanly across topic clusters', () => {
    const allTopicSlugs = ARTICLE_TOPICS.flatMap((topic) => topic.slugs);
    const articleSlugs = ARTICLES.map((article) => article.slug);
    expect(new Set(allTopicSlugs).size).toBe(allTopicSlugs.length);
    expect([...allTopicSlugs].sort()).toEqual([...articleSlugs].sort());

    const solutionSlugs = new Set(SOLUTIONS.map((solution) => solution.slug));
    for (const topic of ARTICLE_TOPICS) {
      if (topic.solutionSlug) {
        expect(solutionSlugs.has(topic.solutionSlug), topic.id).toBe(true);
      }
    }
    const groups = groupedArticles();
    expect(groups.reduce((sum, group) => sum + group.articles.length, 0)).toBe(ARTICLES.length);
  });

  it('has a Markdown body for every article', () => {
    for (const article of ARTICLES) expect(body(article.slug), article.slug).toBeTruthy();
  });

  it('has at most one alternatives roundup per comparison page, and keeps them out of the answer list', () => {
    // A VPS and Kubernetes are not one vendor. Netlify, Firebase, AWS Lambda,
    // Deno Deploy and Laravel Cloud have no roundup yet, and
    // the Supabase one is a guide per service that the /vs page links as an answer.
    const withoutRoundup = [
      'supabase',
      'netlify',
      'vps',
      'kubernetes',
      'firebase',
      'aws-lambda',
      'deno-deploy',
      'laravel-cloud',
    ];
    const expected = COMPARISON_SLUGS.filter((slug) => !withoutRoundup.includes(slug));
    for (const slug of expected) expect(alternativesArticle(slug), slug).toBeDefined();
    expect(ROUNDUPS.map((article) => article.alternativesTo).sort()).toEqual([...expected].sort());
    expect(ANSWER_ARTICLES.some((article) => article.alternativesTo)).toBe(false);
  });

  it('links each head-to-head only to real comparison pages, and keeps it out of the answer list', () => {
    const headToHeads = ARTICLES.filter((article) => article.comparison);
    expect(headToHeads.length).toBeGreaterThan(0);
    for (const article of headToHeads) {
      for (const slug of article.comparison ?? []) {
        expect(COMPARISON_SLUGS, `${article.slug} -> ${slug}`).toContain(slug);
        expect(comparisonArticles(slug)).toContain(article);
      }
    }
    expect(ANSWER_ARTICLES.some((article) => article.comparison)).toBe(false);
  });

  it("quotes Gregale's plans in the roundups exactly as the plan catalog states them", () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const usd = formatPlanPrice;
    const freePlan = `1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`;
    expect(free.deployedApps).toBe(1);
    for (const article of ROUNDUPS) {
      // Prose wraps, so compare with runs of whitespace collapsed.
      const text = body(article.slug).replace(/\s+/g, ' ');
      expect(text).toContain(`Gregale Free: ${freePlan}`);
      expect(text).toContain(`Gregale Free is ${usd(free.monthly)} for ${freePlan}`);
      expect(text).toContain(
        `Gregale Hobby: ${usd(hobby.monthly)} a month for ${hobby.deployedApps} apps`
      );
      expect(text).toContain(
        `Hobby ${usd(hobby.monthly)}, Pro ${usd(pro.monthly)} and Scale ${usd(scale.monthly)} a month; ` +
          `Hobby covers ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ` +
          `${hobby.includedGbHours} GB-RAM-hours`
      );
      const freeAnswers = article.faq.filter((entry) => entry.answer.includes('Gregale Free'));
      for (const entry of freeAnswers)
        expect(entry.answer).toContain(`Gregale Free covers ${freePlan}`);
    }
  });

  it('keeps each alternatives roundup mostly its own text', () => {
    // Near-duplicate pages end up "crawled, not indexed". A shared comparison table and
    // sources list are fine; the same vendor write-ups on every roundup are not.
    const shingles = (slug: string) => {
      const words =
        body(slug)
          .toLowerCase()
          .match(/[a-z0-9$.%]+/g) ?? [];
      return new Set(words.slice(4).map((_, i) => words.slice(i, i + 5).join(' ')));
    };
    const sets = ROUNDUPS.map((article) => [article.slug, shingles(article.slug)] as const);
    for (const [i, [a, first]] of sets.entries()) {
      for (const [b, second] of sets.slice(i + 1)) {
        let shared = 0;
        for (const shingle of first) if (second.has(shingle)) shared += 1;
        const jaccard = shared / (first.size + second.size - shared);
        expect(jaccard, `${a} vs ${b}`).toBeLessThan(0.3);
      }
    }
  });

  it('states Gregale plan prices and workflow wait limits on the workflow pages as the catalog and docs do', () => {
    // If a plan price or the per-plan workflow wait changes, these pages go stale.
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const docs = sources['../../content/docs/code-workflows.md'];
    expect(docs).toContain('30 days on Hobby, 90 on Pro, 365 on Scale');
    const slugs = [
      'temporal-alternatives',
      'inngest-alternatives',
      'trigger-dev-alternatives',
      'workflow-sleep-3-days-cost-compared',
      'workflow-human-approval-step',
      'retry-failed-workflow-step',
      'workflow-sleep-days-without-idle-server',
      'durable-workflows-python-fastapi',
      'durable-workflows-go',
      'scheduled-workflow-retries-overlap',
      'durable-workflows-nodejs',
      'ai-agent-workflow-human-approval',
      'workflow-wait-for-webhook',
      'poll-api-until-job-done-workflow',
      'vercel-workflow-cloudflare-workflows-alternatives',
      'change-workflow-code-while-runs-in-flight',
      'celery-bullmq-to-durable-workflows',
    ];
    // Gregale plans are written as "Hobby ($10 a month)"; vendor plans never in parentheses.
    const prices = { Hobby: hobby.monthly, Pro: pro.monthly, Scale: scale.monthly };
    for (const slug of slugs) {
      const text = body(slug).replace(/\s+/g, ' ');
      for (const [plan, monthly] of Object.entries(prices)) {
        for (const match of text.matchAll(new RegExp(`${plan} \\((\\$\\d+)`, 'g'))) {
          expect(match[1], `${slug}: ${match[0]}`).toBe(formatPlanPrice(monthly));
        }
      }
      for (const match of text.matchAll(
        /(\d+) days on Hobby, (\d+) on Pro,? and (\d+) on Scale/g
      )) {
        expect(match.slice(1), `${slug}: ${match[0]}`).toEqual(['30', '90', '365']);
      }
    }
  });

  it('works out the Gregale bills in the scale-to-zero pricing comparison from the plan catalog', () => {
    // If a plan's memory or allowance changes, these worked examples go stale.
    const [free, hobby] = PLAN_CATALOG.plans;
    const text = body('scale-to-zero-pricing-compared').replace(/\s+/g, ' ');
    const gbHours = (hours: number, ramMb: number) => (hours * (ramMb + 8)) / 1024;
    // Workload A: one request a minute for 30 days, 1.75 billed seconds each.
    const trickle = (30 * 1440 * 1.75) / 3600;
    expect(text).toContain(`${trickle} hours in the month`);
    expect(text).toContain(
      `${gbHours(trickle, free.ramMb).toFixed(2)} of Gregale Free's ${free.includedGbHours} GB-RAM-hours`
    );
    // Workload B: busy for 3 hours a day, so 90 billed hours.
    const busyFree = gbHours(90, free.ramMb);
    expect(busyFree).toBeGreaterThan(free.includedGbHours);
    expect(text).toContain(`${busyFree.toFixed(1)} GB-RAM-hours on Free`);
    expect(text).toContain(`about day ${Math.round((30 * free.includedGbHours) / busyFree)}`);
    expect(text).toContain(
      `using ${gbHours(90, hobby.ramMb).toFixed(1)} of its ${hobby.includedGbHours}`
    );
    // Workload C: five apps like A.
    expect(text).toContain(
      `${(5 * gbHours(trickle, hobby.ramMb)).toFixed(1)} of its ${hobby.includedGbHours}`
    );
    expect(text).toContain(
      `Gregale Hobby: ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps`
    );
    expect(text).toContain(
      `Gregale Free is ${formatPlanPrice(free.monthly)} for 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
  });

  it('states Gregale Free in the free backend hosting comparison as the plan catalog does', () => {
    // If Free's memory, allowance or limits change, this page goes stale.
    const [free, hobby] = PLAN_CATALOG.plans;
    const text = body('free-backend-hosting-tiers-compared').replace(/\s+/g, ' ');
    const billedHours = (free.includedGbHours * 1024) / (free.ramMb + 8);
    // 1.75 billed seconds for each isolated request, rounded to the nearest 10,000.
    const requests = Math.round((billedHours * 3600) / 1.75 / 10_000) * 10_000;
    expect(text).toContain(
      `At ${free.ramMb + 8} MB, Gregale Free's ${free.includedGbHours} GB-RAM-hours are about ${billedHours.toFixed(1)} billed hours, or about ${requests.toLocaleString('en-US')} well-spaced requests`
    );
    expect(text).toContain(
      `| 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours, ${free.appEgressGib} GiB of egress |`
    );
    expect(free.deployedApps).toBe(1);
    expect(free.previewEnvironments).toBe(1);
    expect(free.maxRequestTimeout).toBe('30s');
    expect(text).toContain(
      `Gregale Free is ${formatPlanPrice(free.monthly)} for 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, plus ${free.appEgressGib} GiB of egress, 1 GiB of object storage, one preview environment and a request timeout of up to 30 seconds.`
    );
    expect(text).toContain(
      `Gregale Hobby: ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps, with one managed database`
    );
  });

  it('keeps the app and database bills consistent with plan allowances', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const appUsage = (hours: number, ramMb: number) => ((hours * (ramMb + 8)) / 1024).toFixed(2);
    const api = SOLUTIONS.find((entry) => entry.slug === 'scale-to-zero-apis')!;
    const docker = body('free-docker-container-hosting').replace(/\s+/g, ' ');
    for (const text of [api.problemStatement, docker]) {
      expect(text).toContain(`50 running hours`);
      expect(text).toContain(appUsage(50, free.ramMb));
      expect(text).toContain(`${free.includedGbHours} GB-RAM-hours`);
    }
    const postgres = body('managed-postgres-pricing-compared').replace(/\s+/g, ' ');
    const db = hobby.postgres!;
    expect(postgres).toContain(
      `| Gregale Hobby | ${appUsage(100, hobby.ramMb)} of ${hobby.includedGbHours} GB-RAM-hours | ` +
        `${90 * 0.25} of ${db.computeCuHoursPerMonth} CU-hours and 400 MB of ${db.storageGib} GiB | **${formatPlanPrice(hobby.monthly)}** |`
    );
    const railwayApp = ((0.5 * 10 + 0.1 * 20) * 100) / 720;
    const railwayDb = ((0.25 * 10 + 0.05 * 20) * 90) / 720 + 0.4 * 0.15;
    expect(postgres).toContain(
      `The combined $${(railwayApp + railwayDb).toFixed(2)} fits in the $5 subscription`
    );
  });

  it('states Gregale managed Postgres in the Postgres pricing comparison as the plans doc does', () => {
    // If the Hobby database allowance or Postgres overage rates change, this page goes stale.
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const text = body('managed-postgres-pricing-compared').replace(/\s+/g, ' ');
    const plans = readFileSync('content/docs/plans.md', 'utf8');
    const postgres = postgresDocs();
    const row = (name: string) =>
      new RegExp(
        `\\| \\*\\*${name}\\*\\* \\| (\\d+) \\| ([\\d.]+) GiB \\| (\\d+) CU-hours \\| ([\\d.]+) GiB \\|`
      ).exec(plans)!;
    const [, hDbs, hPool, hCu, hHistory] = row(hobby.name);
    const [, pDbs, pPool, pCu] = row(pro.name);
    const [, sDbs, sPool, sCu] = row(scale.name);
    expect(hDbs).toBe('1');
    expect(text).toContain(
      `Gregale Hobby: ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps, with one managed database, ${hPool} GiB of pooled storage, ${hCu} CU-hours of compute a month, ${hHistory} GiB of restore history and a 7-day restore window.`
    );
    expect(text).toContain(
      `Pro has ${pDbs} databases, ${pPool} GiB and ${pCu} CU-hours; Scale has ${sDbs}, ${sPool} GiB and ${sCu}.`
    );
    // Workload A: 90 awake hours at the development class's smallest size.
    expect(text).toContain(`is ${90 * 0.25} of Hobby's ${hCu} CU-hours`);
    expect(text).toContain(`about ${Number(hCu) / 0.25} hours a month at its smallest size`);
    expect(plans).toContain(
      'compute past the allowance costs $0.2331 per CU-hour, storage past the pool $0.50 per GiB-month'
    );
    expect(text).toContain(
      'compute past the allowance costs $0.2331 per CU-hour and storage past the pool $0.50 per GiB-month'
    );
    expect(postgres).toContain('by default after 2 minutes');
    expect(postgres).toContain('from 1 minute to 1 hour');
    expect(postgres).toContain('Always-on compute is not part of these plans.');
    expect(
      readFileSync('content/docs/agent-budget-pricing.md', 'utf8').replace(/\s+/g, ' ')
    ).toContain('0.25 compute units for development');
  });

  it('quotes Gregale realtime limits in the WebSockets comparison exactly as the realtime doc does', () => {
    // If realtime limits or the Hobby plan change, this page goes stale.
    const [, hobby] = PLAN_CATALOG.plans;
    const page = body('websockets-scale-to-zero-platforms-compared');
    const text = page.replace(/\s+/g, ' ');
    const doc = readFileSync('content/docs/realtime.md', 'utf8');
    const rows = (source: string) =>
      [
        ...source.matchAll(/^\| (Hobby|Pro|Scale) +\| +([\d,]+ \/ [\d,]+) +\| +([\d,]+) +\|$/gm),
      ].map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    expect(rows(page)).toEqual(rows(doc));
    expect(rows(page)).toHaveLength(3);
    const hobbyConnections = rows(doc)[0].split(' ').pop();
    expect(text).toContain(
      `uses 1 of the ${hobbyConnections} that Gregale Hobby (${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps) allows per account`
    );
    expect(text).toContain(`Hobby: ${hobbyConnections} concurrent connections per account`);
    const flat = doc.replace(/\s+/g, ' ');
    expect(flat).toContain('A message is at most 1 MiB.');
    expect(flat).toContain('Beta features are on for every paid plan');
  });

  it('states Gregale WebSocket limits in the WebSocket hosting answer as the networking doc does', () => {
    // If the edge idle close, the 24-hour cap or Hobby's price change, this page goes stale.
    const [, hobby] = PLAN_CATALOG.plans;
    const text = body('websockets-scale-to-zero-platforms-compared').replace(/\s+/g, ' ');
    const doc = readFileSync('content/docs/networking.md', 'utf8').replace(/\s+/g, ' ');
    expect(doc).toContain('closes a WebSocket that carries no frames for about 100 seconds');
    expect(doc).toContain('stays open for up to 24 hours while it carries traffic');
    expect(text).toContain(
      '24 hours while it carries traffic; closed after about 100 seconds without frames'
    );
    expect(text).toContain(`Hobby is ${formatPlanPrice(hobby.monthly)} a month`);
    expect(text).toContain(`Hobby (${formatPlanPrice(hobby.monthly)} a month) does`);
  });

  it('states Gregale Hobby in the Streamlit hosting comparison as the plan catalog does', () => {
    // If Hobby's price, memory, allowance, overage or idle timeout change, this page goes stale.
    const [free, hobby] = PLAN_CATALOG.plans;
    const text = body('host-streamlit-app-without-sleeping').replace(/\s+/g, ' ');
    const hours = Math.round((hobby.includedGbHours * 1024) / (hobby.ramMb + 8) / 10) * 10;
    expect(text).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and includes ${hobby.includedGbHours} GB-RAM-hours, about ${hours} hours of a ${hobby.ramMb} MB instance with a tab open.`
    );
    expect(text).toContain(
      `| ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps, ${hobby.includedGbHours} GB-RAM-hours included |`
    );
    expect(text).toContain(
      `a paid plan bills $${PLAN_CATALOG.overagePerGbHour.toFixed(2)} per GB-RAM-hour`
    );
    expect(text).toContain(`fits Hobby's ${hobby.ramMb} MB, not Free's ${free.ramMb} MB`);
    expect(hobby.idleTimeout).toBe('1m');
  });

  it('states Gregale Hobby and its database in the Laravel hosting comparison as the plan and Postgres docs do', () => {
    // If Hobby's price, apps, memory, allowance, app filesystem or included database change, this page goes stale.
    const [free, hobby] = PLAN_CATALOG.plans;
    const text = body('host-laravel-app-queue-worker-database').replace(/\s+/g, ' ');
    const plans = readFileSync('content/docs/plans.md', 'utf8');
    const postgres = readFileSync('content/docs/postgres.md', 'utf8').replace(/\s+/g, ' ');
    expect(text).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and includes ${hobby.includedGbHours} GB-RAM-hours, plus one PostgreSQL database with 1 GiB of storage and 25 CU-hours of compute a month.`
    );
    expect(plans).toContain('| **Hobby** | 1 | 1 GiB | 25 CU-hours | 1 GiB |');
    // The guide's Alpine image unpacks to about 290 MB: too big for Free, fine on Hobby.
    expect(text).toContain(`Free's ${free.appLayerMb} MB app filesystem is too small`);
    expect(free.appLayerMb).toBeLessThan(290);
    expect(hobby.appLayerMb).toBeGreaterThan(290);
    expect(text).toContain(
      `a paid plan bills $${PLAN_CATALOG.overagePerGbHour.toFixed(2)} per GB-RAM-hour`
    );
    expect(text).toContain('up to 1 minute on Hobby');
    expect(hobby.maxRequestTimeout).toBe('1m');
    expect(postgres).toContain('by default after 2 minutes without activity');
    expect(text).toContain('its 2-minute suspend timeout');
  });

  it('keeps the Laravel hosting FAQ in step with the measured table and the vendor facts', () => {
    // The FAQ repeats the body; if a vendor fact or a rerun changes, both must change together.
    const text = body('host-laravel-app-queue-worker-database').replace(/\s+/g, ' ');
    const faq = ARTICLES.find((a) => a.slug === 'host-laravel-app-queue-worker-database')!
      .faq.map((item) => item.answer)
      .join(' ');
    for (const row of [
      '| Restore from a parked snapshot (10 wakes) | 71 ms | 60 to 75 ms |',
      '| Boot without a snapshot, app running (3 boots) | 1,141 ms | 1,140 to 1,190 ms |',
    ]) {
      expect(text).toContain(row);
    }
    expect(text).toContain('restored from a memory snapshot in 71 ms');
    expect(text).toContain('6,336 MB-seconds for the 12 runs');
    // 12 runs at 264 MB: about 2 seconds each; every minute for 30 days is about 6 GB-RAM-hours.
    expect(Math.round(6336 / 12 / 264)).toBe(2);
    expect(Math.round((43200 * (6336 / 12)) / 1024 / 3600)).toBe(6);
    for (const fact of [
      '$5 a month plus usage',
      'median of 500 ms',
      '$12 a month plus the server',
      'October 29, 2026',
      'after 15 minutes',
      'Free PostgreSQL database expires',
    ]) {
      expect(text, fact).toContain(fact);
      expect(faq, fact).toContain(fact);
    }
  });

  it('states Gregale plan limits in the scheduled-scripts comparison as the plan catalog does', () => {
    // If Hobby's price or allowance, or a plan's request timeout, change, this page goes stale.
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const text = body('run-script-on-schedule-cron-hosting-compared').replace(/\s+/g, ' ');
    expect(text).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month with ${hobby.includedGbHours} GB-RAM-hours included`
    );
    expect(text).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month and allows 5 crons per app and 10 per account`
    );
    expect(text).toContain(
      `out of the plan's included GB-RAM-hours (${hobby.includedGbHours} on Hobby)`
    );
    expect(text).toContain('up to 1 minute on Hobby, 5 on Pro and 15 on Scale');
    expect([hobby.maxRequestTimeout, pro.maxRequestTimeout, scale.maxRequestTimeout]).toEqual([
      '1m',
      '5m',
      '15m',
    ]);
  });

  it('states Gregale Hobby in the MCP hosting cost comparison as the plan catalog does', () => {
    // If Hobby's price, allowance or apps, or a plan's request timeout, change, this page goes stale.
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const text = body('mcp-server-hosting-cost').replace(/\s+/g, ' ');
    expect(text).toContain(
      `Gregale Hobby is ${formatPlanPrice(hobby.monthly)} a month with ${hobby.includedGbHours} GB-RAM-hours included`
    );
    expect(text).toContain(`Gregale Hobby's ${formatPlanPrice(hobby.monthly)} covers five apps`);
    expect(text).toContain(`inside Hobby's ${hobby.includedGbHours}`);
    expect(text).toContain('up to 1 minute on Hobby, 5 on Pro and 15 on Scale');
    expect([hobby.maxRequestTimeout, pro.maxRequestTimeout, scale.maxRequestTimeout]).toEqual([
      '1m',
      '5m',
      '15m',
    ]);
    expect(hobby.deployedApps).toBe(5);
    expect(hobby.idleTimeout).toBe('1m');
  });

  it('keeps the cold-start FAQ answers in step with the measured table', () => {
    // The FAQ quotes the table; if a rerun changes a median, both must change together.
    const text = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const faq = ARTICLES.find((a) => a.slug === 'cold-start-times-by-language')!
      .faq.map((item) => item.answer)
      .join(' ');
    for (const row of [
      '| Go (`net/http`) | 1,071 ms | 50 ms |',
      '| Python (FastAPI on uvicorn) | 1,135 ms | 83 ms |',
      '| Java 25 (Spring Boot 4) | 4,224 ms | 78 ms |',
    ]) {
      expect(text).toContain(row);
    }
    expect(text).toContain('the first answer took 7.2 seconds');
    expect(faq).toContain('1,071 to 1,135 ms');
    expect(faq).toContain('50 to 83 ms at the median');
    expect(faq).toContain('ready in 78 ms');
    expect(faq).toContain('first answer after 7.2 seconds');
  });

  it('keeps preview eligibility and direct agent approvals consistent with the product guides', () => {
    const preview = body('ai-agent-production-approval').replace(/\s+/g, ' ');
    const doc = (slug: string) => sources[`../../content/docs/${slug}.md`].replace(/\s+/g, ' ');
    expect(doc('pr-preview-settings')).toContain('`preview_bot_prs` | `false`');
    expect(preview).toContain('`preview_bot_prs` defaults to `false`');
    expect(doc('pr-preview-create')).toContain('pr-<number>-<app>.gregale.app');
    expect(body('preview-environments')).toContain('pr-<number>-<app>.gregale.app');
    expect(doc('pr-preview-ci')).toContain('--commit "$HEAD_SHA" --timeout 15m');
    expect(preview).toContain(
      'gregale preview wait pr-42-shop-api --commit "$HEAD_SHA" --timeout 15m'
    );
    expect(doc('github-deploy-after-ci')).toContain('production_trigger: actions');
    expect(preview).toContain('production_trigger: actions');
    const policy = doc('agent-approval-settings');
    expect(policy).toContain('only before it changes billing');
    expect(policy).toContain('without a review link');
    expect(preview).toContain('billing only');
    expect(preview).toContain('Deploy and manage apps');
    expect(preview).toContain('Organization requirements still apply');
    for (const slug of [
      'ai-agent-production-approval',
      'best-cloud-for-ai-coding-agents',
      'claude-code-deploy-production-safely',
      'cursor-deploy-production-safely',
      'codex-deploy-production-safely',
      'gemini-cli-deploy-production-safely',
      'hosting-mcp-server-deploy-logs-rollback',
      'antigravity-ide-mcp-server-deploy',
    ]) {
      expect(body(slug), slug).toMatch(/gregale key create [^\n]+ --approvals all/);
    }
  });

  it('quotes plan limits in the answer pages exactly as the plan catalog states them', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const previews = body('preview-environments').replace(/\s+/g, ' ');
    expect(previews).toContain(
      `Free includes ${free.previewEnvironments}, Hobby ${hobby.previewEnvironments}, ` +
        `Pro ${pro.previewEnvironments} and Scale ${scale.previewEnvironments}.`
    );
    const seconds = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected request timeout ${limit}`);
      return Number(match[1]) * (match[2] === 'm' ? 60 : 1);
    };
    const mcp = body('mcp-server-hosting').replace(/\s+/g, ' ');
    expect(mcp).toContain(
      `(${seconds(hobby.maxRequestTimeout)} seconds on Hobby, the plan's maximum)`
    );
    expect(mcp).toContain(
      `on Scale you can raise it to ${seconds(scale.maxRequestTimeout)} seconds`
    );
    const minutes = (limit: string) => seconds(limit) / 60;
    const fastapi = body('fastapi-background-jobs-postgres').replace(/\s+/g, ' ');
    expect(fastapi).toContain(
      `(${seconds(hobby.maxRequestTimeout)} seconds on Hobby, ${minutes(pro.maxRequestTimeout)} minutes on Pro)`
    );
  });

  it('ties the request analytics article to the plan catalog, the DPA and its own run', () => {
    const text = body('request-analytics-route-country-referrer-no-script').replace(/\s+/g, ' ');
    const [, hobby] = PLAN_CATALOG.plans;
    expect(text).toContain(`Hobby costs ${formatPlanPrice(hobby.monthly)} a month`);
    expect(readFileSync('content/docs/dpa.md', 'utf8')).toContain('Customer request analytics');
    for (const step of [
      '| `GET /api/orders/{id}` | 3 | 0 | 5 ms |',
      '`news.ycombinator.com` 6, `www.google.com` 4 and `chatgpt.com` 3',
      '`chrome` 14, `bot` 8',
      'The test sent 21 requests',
    ]) {
      expect(text).toContain(step);
    }
  });

  it('quotes Hobby in the API and worker pages exactly as the plan catalog states it', () => {
    const [, hobby] = PLAN_CATALOG.plans;
    const usd = formatPlanPrice;
    const hobbyRow = `Gregale Hobby: ${usd(hobby.monthly)} a month for ${hobby.deployedApps} apps`;
    const hobbyPlan =
      `Hobby is ${usd(hobby.monthly)} a month for ${hobby.deployedApps} apps with ` +
      `${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`;
    const fastapiPlan =
      `Hobby is ${usd(hobby.monthly)} a month for up to ${hobby.deployedApps} apps with ` +
      `${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`;
    const overage = `$${PLAN_CATALOG.overagePerGbHour.toFixed(2)} per GB-RAM-hour`;
    const text = (slug: string) => body(slug).replace(/\s+/g, ' ');

    expect(text('render-vs-railway-vs-flyio')).toContain(hobbyRow);
    expect(text('render-vs-railway-vs-flyio')).toContain(hobbyPlan);
    expect(text('nodejs-api-and-worker')).toContain(hobbyRow);
    expect(text('nodejs-api-and-worker')).toContain(
      `Hobby includes ${hobby.includedGbHours} GB-RAM-hours a month`
    );
    expect(text('fastapi-background-jobs-postgres')).toContain(fastapiPlan);
    for (const slug of [
      'render-vs-railway-vs-flyio',
      'nodejs-api-and-worker',
      'fastapi-background-jobs-postgres',
    ])
      expect(text(slug), slug).toContain(overage);
  });

  it('quotes managed PostgreSQL limits in the rollback article as the Postgres docs state them', () => {
    const doc = sources['../../content/docs/postgres.md'];
    const row = (plan: string) => {
      const cells = new RegExp(`^\\| ${plan} \\|(.+)\\|\\s*$`, 'm').exec(doc)?.[1].split('|');
      if (!cells) throw new Error(`postgres.md has no ${plan} row`);
      return { databases: cells[0].trim(), window: cells[4].trim() };
    };
    const [hobby, pro, scale] = ['Hobby', 'Pro', 'Scale'].map(row);
    const text = body('rollback-code-and-database').replace(/\s+/g, ' ');
    expect(text).toContain(
      `${hobby.databases} on Hobby, ${pro.databases} on Pro, ${scale.databases} on Scale`
    );
    for (const plan of [hobby, pro, scale]) expect(plan.window).toBe('7 days');
    expect(text).toContain('7-day restore window');
    expect(row('Free').databases).toBe('—');
    expect(text).toContain('the Free plan has no managed PostgreSQL');
  });

  it('matches the Railway plan sizes to the current plan catalog', () => {
    const text = body('railway-json-config-as-code-deprecated').replace(/\s+/g, ' ');
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    for (const plan of [hobby, pro, scale]) {
      expect(text).toContain(plan.name + ' (' + formatPlanPrice(plan.monthly) + '/month)');
      expect(text).toContain(plan.ramMb + ' MB per app');
    }
    expect([hobby, pro, scale].map((plan) => plan.postgres?.databases)).toEqual([1, 3, 10]);
    for (const plan of [hobby, pro]) {
      expect(text).toContain(plan.postgres?.storageGib + ' GiB');
      expect(text).toContain(plan.postgres?.computeCuHoursPerMonth + ' CU-hours per month');
    }
    expect(text).toContain(formatPlanPrice(PLAN_CATALOG.overagePerGbHour) + ' per GB-RAM-hour');
  });

  it('gives the Railway config example its own dry run and candidate check', () => {
    const text = body('railway-json-config-as-code-deprecated').replace(/\s+/g, ' ');
    expect(text).toContain('gregale deploy --dry-run --name railway-config-demo');
    expect(text).toContain('gregale deploy --name railway-config-demo --no-traffic');
    expect(text).toContain('/examples/railway-config-to-gregale.zip');
    expect(text).toContain('leave Railway serving at its current hostname');
    expect(text).not.toContain('railway variables --kv');
  });

  it('ties the Koyeb article to the migration guide and its own production run', () => {
    const text = body('koyeb-mistral-starter-plan-removed').replace(/\s+/g, ' ');
    const koyebDoc = sources['../../content/docs/migrate-from-koyeb.md'].replace(/\s+/g, ' ');
    const networking = sources['../../content/docs/networking.md'].replace(/\s+/g, ' ');
    expect(koyebDoc).toContain('jq -r .latest_deployment_id');
    expect(koyebDoc).not.toContain('.latest_deployment.definition');
    expect(koyebDoc).toContain('--access migration --env MIGRATION_DATABASE_URL');
    expect(networking).toContain(
      'An app can open TCP connections to public hosts on ports 80 and 443. Pro and Scale apps can add'
    );
    expect(text).toContain('gregale deploy --dry-run --name koyeb-move-demo');
    expect(text).toContain('gregale deploy --name koyeb-move-demo --secrets-file koyeb.env');
    expect(text).toContain('inferred start: uvicorn main:app --port ${PORT:-8000} --host 0.0.0.0');
    expect(text).toContain('{"item_id":42,"q":"koyeb"}');
    expect(text).toContain('gregale app egress-ports add 5432');
    expect(text).toContain('`x-faas-wake: restored`');
  });

  it('ties the Postgres undo-a-DELETE article to the plans, the Postgres doc and its own run', () => {
    const text = body('undo-bad-delete-postgres-point-in-time-restore').replace(/ +/g, ' ');
    const plans = readFileSync('content/docs/plans.md', 'utf8');
    const postgres = postgresDocs().replace(/\s+/g, ' ');
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const branches = /a few at once \(Hobby (\d+), Pro (\d+), Scale (\d+)\)\./.exec(postgres)!;
    [hobby, pro, scale].forEach((plan, i) => {
      const [, dbs, history] = new RegExp(
        `\\| \\*\\*${plan.name}\\*\\* \\| (\\d+) \\| [\\d.]+ GiB \\| \\d+ CU-hours \\| ([\\d.]+) GiB \\|`
      ).exec(plans)!;
      expect(text, `${plan.name} row`).toContain(
        `| ${plan.name} | ${formatPlanPrice(plan.monthly)} a month | ${dbs} | ${history} GiB | ${branches[i + 1]} |`
      );
    });
    expect(postgres).toMatch(/^.*\| Hobby \| 1 \|.*\| 7 days \|/);
    expect(postgres).toContain(
      'A restore creates a new database from any moment inside the 7-day restore window.'
    );
    expect(postgres).toContain(
      "Branches with a TTL of 7 days or less don't count toward your database limit"
    );
    expect(postgres).toContain('billed at $0.21 per GB-month for restore history');
    const flat = text.replace(/\s+/g, ' ');
    expect(flat).toContain('costs $0.21 per GB-month');
    expect(flat).toContain('`restored 500 rows; now 1002`');
    expect(flat).toContain('`{"orders":1002,"total_cents":5396984}`');
    // The 5,388,500 cents from before the mistake plus two later orders of 4,242 cents.
    expect(5388500 + 2 * 4242).toBe(5396984);
    expect(flat).not.toContain('--switch');
  });

  it('ties the gRPC hosting article to the plan catalog, the docs and its own run', () => {
    const text = body('where-to-host-grpc-api').replace(/\s+/g, ' ');
    const [, hobby] = PLAN_CATALOG.plans;
    expect(text).toContain(`Hobby costs ${formatPlanPrice(hobby.monthly)} a month`);
    const networking = readFileSync('content/docs/networking.md', 'utf8').replace(/\s+/g, ' ');
    expect(networking).toContain('gRPC server, client and bidirectional streams');
    expect(networking).toContain('about 15 minutes (900 seconds)');
    expect(networking).toContain('gRPC-Web requests are not translated.');
    expect(networking).toContain('http://APP_SLUG.svc.gregale:10081');
    expect(readFileSync('content/docs/error-codes.md', 'utf8')).toContain(
      '### `plan_app_protocol_grpc_not_allowed`'
    );
    expect(withGuides('container-compatibility')).toContain('--healthcheck-grpc');
    const plans = readFileSync('content/docs/plans.md', 'utf8');
    for (const [plan, timeout] of [
      ['Hobby', '1m'],
      ['Pro', '5m'],
      ['Scale', '15m'],
    ]) {
      expect(plans, plan).toMatch(
        new RegExp(`\\| \\*\\*${plan}\\*\\* \\|.*\\| ${timeout} \\|\\s*$`, 'm')
      );
    }
    for (const step of [
      '`INVALID_ARGUMENT`, `name is required`',
      '`UNIMPLEMENTED`, `Method not found!`',
      '162, 1,162, 2,163, 3,163 and 4,164 ms',
      'gregale deploy --name my-grpc-api --app-protocol grpc --healthcheck-grpc',
      '`grpc-greeter.svc.gregale:10081`',
      'returned `OK` in 1,063 ms',
    ]) {
      expect(text).toContain(step);
    }
  });

  it('ties the Redis cache article to the plan catalog, the cache VM formula and its own run', () => {
    const text = body('redis-compatible-cache-scale-to-zero').replace(/\s+/g, ' ');
    const [, hobby] = PLAN_CATALOG.plans;
    expect(text).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month and includes ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(text).toContain(
      `Usage past the allowance costs $${PLAN_CATALOG.overagePerGbHour.toFixed(2)} per GB-RAM-hour`
    );
    // The cache VM is size + 64 MB + size/8, billed with 8 MB per running
    // second over an average month of 730 hours (pkg/api/managed_valkey.go).
    for (const size of [32, 128, 256]) {
      const vm = size + 64 + Math.floor(size / 8);
      const gbHours = Math.round(((vm + 8) * 730) / 1024);
      expect(text, `${size} MB row`).toContain(`| ${size} MB | ${vm} MB | about ${gbHours} |`);
    }
    expect(text).toContain(
      'Billed: 208 MB VM while running (about 154 GB-h a month if it never parks)'
    );
    expect(text).toContain('gregale add redis --app my-api');
    expect(text).toContain('reconnectStrategy: (n) => Math.min(n * 100, 2000)');
    expect(text).toContain('The counter went on from 12 to 13');
  });

  it('ties the Nixpacks article to the Railway migration doc and its own dry run', () => {
    const text = body('nixpacks-deprecated-move-to-railpack').replace(/\s+/g, ' ');
    const railwayDoc = sources['../../content/docs/migrate-from-railway.md'].replace(/\s+/g, ' ');
    for (const claim of [
      "`deploy.startCommand` becomes the app's start command",
      '`packages` pin',
    ]) {
      expect(railwayDoc, claim).toContain(claim);
    }
    expect(text).toContain("`deploy.startCommand` becomes the app's start command");
    expect(text).toContain('`packages` pins the Node and Python versions');
    expect(text).toContain('gregale deploy --dry-run --name nixpacks-move-demo');
    expect(text).toContain('"startCommand": "node src/server.js --from=railpack"');
    expect(text).toContain('{"ok":true,"node":"v22.23.5","started_by":"railpack"}');
  });

  it('matches each runtime chart value to the published table and keeps CLI elapsed time separate', () => {
    const page = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const records = [
      ...page.matchAll(/\| ([^|]+?) \| ([\d,]+) ms \| (\d+) ms \| (\d+) ms \| (\d+) ms \|/g),
    ];
    expect(records).toHaveLength(5);
    expect(runtimeTimings.rows).toHaveLength(5);
    for (const [i, entry] of runtimeTimings.rows.entries()) {
      const [, name, ...values] = records[i];
      expect(name).toContain(entry.runtime);
      expect(name).toContain(entry.framework);
      expect(values.map((value) => Number(value.replace(',', '')))).toEqual([
        entry.coldBootMs,
        entry.restoreMs,
        entry.afterRestoreMs,
        entry.runningMs,
      ]);
    }
    expect(page).toContain('9 for Spring Boot');
    expect(runtimeTimings.rows.map((row) => row.restoreSamples)).toEqual([10, 10, 10, 10, 9]);
    const guide = body('scale-to-zero-without-cold-starts').replace(/\s+/g, ' ');
    for (const provider of [
      'docs.railway.com',
      'render.com',
      'fly.io',
      'docs.aws.amazon.com',
      'docs.cloud.google.com',
    ]) {
      expect(guide).toContain('https://' + provider + '/');
    }
    expect(guide).toContain('gregale invoke');
    expect(guide).toContain('10-second idle timeout');
    expect(guide).toContain('/articles/cold-start-times-by-language#compare-latency');
  });

  it('quotes the snapshot restore benchmark as its published summary rounds it', () => {
    const summary = JSON.parse(
      sources['../../public/research/firecracker-snapshot-restore-ssd-2026-09-09/summary.json']
    ) as { snapshot_restores: number; platform_ms: { p50: number; p95: number; max: number } };
    const ms = (value: number) => `${Math.round(value)} ms`;
    const text = body('scale-to-zero-without-cold-starts').replace(/\s+/g, ' ');
    const claim =
      `${summary.snapshot_restores} snapshot restores of a 256 MiB app took ` +
      `${ms(summary.platform_ms.p50)} at the median and ${ms(summary.platform_ms.p95)} at p95`;
    expect(text).toContain(claim);
    expect(text).toContain(`${ms(summary.platform_ms.max)} at worst`);
    const faq = ARTICLES.find((a) => a.slug === 'scale-to-zero-without-cold-starts')!.faq;
    expect(faq.some((entry) => entry.answer.includes(claim))).toBe(true);
  });

  it('quotes plan limits and preview labels in the niche capability articles as the docs state them', () => {
    const realtimeDoc = sources['../../content/docs/realtime.md'];
    const realtimeText = body('websockets-sse-scale-to-zero').replace(/\s+/g, ' ');
    for (const [endpoints, connections] of [
      ['2 / 10', '200'],
      ['10 / 50', '1,000'],
      ['25 / 250', '5,000'],
    ]) {
      expect(realtimeDoc).toContain(`| ${endpoints} | ${connections} |`);
      expect(realtimeText).toMatch(
        new RegExp(`\\|\\s*${endpoints}\\s*\\|\\s*${connections}\\s*\\|`)
      );
    }

    const webhooksDoc = sources['../../content/docs/inbound-webhooks.md'];
    const webhooksText = body('durable-inbound-webhooks-scale-to-zero').replace(/\s+/g, ' ');
    expect(webhooksDoc).toContain('Free 60, Hobby 1,200, Pro 3,000, Scale 6,000');
    for (const limit of ['1,200', '3,000', '6,000', '60']) {
      expect(webhooksText).toContain(limit);
    }

    const outboundDoc = sources['../../content/docs/outbound-integrations.md'];
    const outboundText = body('zero-secret-outbound-api-relay').replace(/\s+/g, ' ');
    // Open to every Hobby, Pro and Scale account since 2026-12-26, in beta.
    expect(outboundDoc).toContain('**Beta.** Outbound integrations are in beta');
    expect(outboundText).toContain(
      '**Beta:** Outbound integrations are in beta on the Hobby, Pro and Scale plans'
    );
    for (const [plan, daily] of [
      ['Hobby', '1,000,000'],
      ['Pro', '10,000,000'],
      ['Scale', '100,000,000'],
    ]) {
      expect(outboundDoc).toContain(`| ${plan} | ${daily} |`);
      expect(outboundText).toMatch(new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${daily}\\s*\\|`));
    }
  });

  it('quotes limits and maturity labels in Batch 2 capability articles as docs state them', () => {
    const workflowsDoc = sources['../../content/docs/code-workflows.md'].replace(/\s+/g, ' ');
    const workflowsText = body('durable-code-workflows-scale-to-zero').replace(/\s+/g, ' ');
    expect(workflowsDoc).toContain('preview feature on Hobby and higher plans');
    // The capability catalog lists workflows as beta; the docs page still says preview.
    expect(workflowsText).toContain('are in beta from the Hobby plan');
    expect(workflowsDoc).toContain('30 days on Hobby, 90 on Pro, 365 on Scale');
    expect(workflowsText).toContain('30 days on Hobby, 90 on Pro, 365 on Scale');
    for (const limit of ['1,000', '1.5 MiB', '960 KiB']) {
      expect(workflowsDoc).toContain(limit);
      expect(workflowsText).toContain(limit);
    }

    const secretsDoc = sources['../../content/docs/secrets.md'].replace(/\s+/g, ' ');
    const secretsText = body('zero-restart-secret-rotation').replace(/\s+/g, ' ');
    expect(secretsDoc).toContain('Free 8, Hobby 25, Pro 50, Scale 100');
    expect(secretsText).toContain('Free 8`, `Hobby 25`, `Pro 50`, `Scale 100');
    const secretsReloadDoc = sources['../../content/docs/secrets-reload.md'].replace(/\s+/g, ' ');
    expect(secretsReloadDoc).toContain('com.gregale.secret-reload-signal');
    expect(secretsText).toContain('com.gregale.secret-reload-signal');
    const postgresDoc = sources['../../content/docs/postgres.md'].replace(/\s+/g, ' ');
    for (const phrase of [
      '`rotation_pending`',
      'five minutes (`--wait-timeout`)',
      'rest-api-postgres-python',
    ]) {
      expect(postgresDoc).toContain(phrase);
      expect(secretsText).toContain(phrase);
    }

    const companionsDoc = sources['../../content/docs/companions.md'].replace(/\s+/g, ' ');
    const companionsText = body('sidecar-companions-without-kubernetes').replace(/\s+/g, ' ');
    for (const phrase of [
      'four long-running companions',
      'one one-shot setup helper',
      'opentelemetry',
      'sentry',
      'datadog-dogstatsd',
    ]) {
      expect(companionsDoc).toContain(phrase);
      expect(companionsText).toContain(phrase);
    }

    const pullDoc = sources['../../content/docs/queue-pull-leases.md'].replace(/\s+/g, ' ');
    const pullText = body('pull-queue-workers-workload-identity').replace(/\s+/g, ' ');
    expect(pullDoc).toContain('gregale:queues');
    expect(pullText).toContain('gregale:queues');
    for (const snippet of ['`100` messages', '`8 MiB`', '`20` seconds', '`64`']) {
      expect(pullText).toContain(snippet);
    }
  });

  it('quotes limits and figures in Batch 3 capability articles as docs state them', () => {
    const costDoc = sources['../../content/docs/cost-controls.md'].replace(/\s+/g, ' ');
    const costText = body('hard-cloud-spend-caps').replace(/\s+/g, ' ');
    for (const [plan, included, defCap, maxCap] of [
      ['Hobby', '200', '\\$10', '\\$75'],
      ['Pro', '1,000', '\\$50', '\\$200'],
      ['Scale', '3,000', '\\$150', '\\$1,000'],
    ]) {
      expect(costDoc).toMatch(
        new RegExp(
          `\\|\\s*${plan}\\s*\\|\\s*${included}\\s*\\|\\s*${defCap}\\s*\\|\\s*${maxCap}\\s*\\|`
        )
      );
      expect(costText).toMatch(
        new RegExp(
          `\\|\\s*${plan}\\s*\\|\\s*${included}\\s*\\|\\s*${defCap}\\s*\\|\\s*${maxCap}\\s*\\|`
        )
      );
    }
    expect(costText).toContain('HTTP 402');

    const tracingDoc = sources['../../content/docs/tracing.md'].replace(/\s+/g, ' ');
    const tracingText = body('zero-code-otel-sql-regression-tracing').replace(/\s+/g, ' ');
    for (const snippet of [
      'enabled: true',
      '127.0.0.1:4318',
      '127.0.0.1:4317',
      'failure_regression',
    ]) {
      expect(tracingDoc).toContain(snippet);
      expect(tracingText).toContain(snippet);
    }

    const scalingDoc = sources['../../content/docs/scaling-policy.md'].replace(/\s+/g, ' ');
    const scalingText = body('autoscale-from-zero-kafka-lag-custom-metrics').replace(/\s+/g, ' ');
    expect(scalingDoc).toContain('20 on Hobby, 50 on Pro, 200 on Scale');
    expect(scalingText).toContain('`20` names on Hobby, `50` on Pro, and `200` on Scale');
    for (const signal of ['queue_lag', 'queue_depth']) {
      expect(scalingDoc).toContain(signal);
      expect(scalingText).toContain(signal);
    }

    const synthDoc = sources['../../content/docs/synthetic-checks.md'].replace(/\s+/g, ' ');
    const synthText = body('synthetic-uptime-checks-scale-to-zero').replace(/\s+/g, ' ');
    for (const snippet of ['~73 GB-h', '~726 GB-h', '~1,446 GB-h', 'Gregale-Synthetics/1']) {
      expect(synthDoc).toContain(snippet);
      expect(synthText).toContain(snippet);
    }
  });

  it('quotes CLI commands, flags and limits in Batch 4 problem-solution articles as docs state them', () => {
    const egressDoc = sources['../../content/docs/static-egress-ip.md'].replace(/\s+/g, ' ');
    const egressText = body('static-egress-ip-scale-to-zero').replace(/\s+/g, ' ');
    expect(egressDoc).toContain('gregale app APP_ID static-egress-ip set');
    expect(egressText).toContain('gregale app APP_ID static-egress-ip set');

    const projectDoc = sources['../../content/docs/project-releases.md'].replace(/\s+/g, ' ');
    const graphDoc = sources['../../content/docs/service-release-graphs.md'].replace(/\s+/g, ' ');
    const atomicText = body('atomic-multi-service-releases').replace(/\s+/g, ' ');
    expect(projectDoc).toContain('gregale deploy check --project');
    expect(atomicText).toContain('gregale deploy check --project');
    expect(graphDoc).toContain('X-Gregale-Release');
    expect(atomicText).toContain('X-Gregale-Release');
    expect(graphDoc).toContain('__Host-gregale_release');
    expect(atomicText).toContain('__Host-gregale_release');

    const bindingsDoc = sources['../../content/docs/service-bindings.md'].replace(/\s+/g, ' ');
    const runsDoc = sources['../../content/docs/binding-verification-runs.md'].replace(/\s+/g, ' ');
    const bindingsText = body('pre-traffic-service-binding-verification').replace(/\s+/g, ' ');
    for (const snippet of ['SELECT 1', 'ListObjectsV2', '--require-bindings']) {
      expect(bindingsDoc).toContain(snippet);
      expect(bindingsText).toContain(snippet);
    }
    expect(runsDoc).toContain('--durable');
    expect(bindingsText).toContain('--durable');

    const controlsDoc = sources['../../content/docs/release-controls.md'].replace(/\s+/g, ' ');
    const controlsText = body('deploy-freezes-release-approvals-schedules').replace(/\s+/g, ' ');
    for (const snippet of [
      'release_approval_session_required',
      'release_frozen',
      '--after-rollback 1h',
    ]) {
      expect(controlsDoc).toContain(snippet);
      expect(controlsText).toContain(snippet);
    }

    const edgeDoc = sources['../../content/docs/edge-rules.md'].replace(/\s+/g, ' ');
    const edgeText = body('edge-rules-rate-limiting-trace-testing').replace(/\s+/g, ' ');
    for (const [label, f, h, p, s] of [
      ['Total edge rules', '5', '25', '100', '500'],
      ['`geo` rules', '1', '5', '25', '100'],
      ['`throttle` rules', '1', '5', '25', '100'],
      ['`cache` rules', '0', '1', '5', '20'],
    ]) {
      expect(edgeText).toMatch(
        new RegExp(
          `\\|\\s*${label}\\s*\\|\\s*${f}\\s*\\|\\s*${h}\\s*\\|\\s*${p}\\s*\\|\\s*${s}\\s*\\|`
        )
      );
    }
    expect(edgeDoc).toContain('request_validation_failed');
    expect(edgeText).toContain('request_validation_failed');
  });

  it('quotes tables, CIDR ranges and contracts in Batch 5 problem-solution articles as docs state them', () => {
    const cronsDoc = sources['../../content/docs/crons.md'].replace(/\s+/g, ' ');
    const cronsText = body('scale-to-zero-cron-jobs-event-triggers').replace(/\s+/g, ' ');
    for (const [plan, perApp, perAccount] of [
      ['Hobby', '5', '10'],
      ['Pro', '20', '50'],
      ['Scale', '100', '500'],
    ]) {
      expect(cronsDoc).toMatch(
        new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${perApp}\\s*\\|\\s*${perAccount}\\s*\\|`)
      );
      expect(cronsText).toMatch(
        new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${perApp}\\s*\\|\\s*${perAccount}\\s*\\|`)
      );
    }
    expect(cronsText).toContain('gregale delayed-task add');

    const storageDoc = sources['../../content/docs/object-storage.md'].replace(/\s+/g, ' ');
    const storageText = body('private-object-storage-without-s3-iam').replace(/\s+/g, ' ');
    for (const [plan, inc, ceil] of [
      ['Free', '1 GiB', '1 GiB'],
      ['Hobby', '10 GiB', '20 GiB'],
      ['Pro', '50 GiB', '250 GiB'],
      ['Scale', '200 GiB', '1,000 GiB'],
    ]) {
      expect(storageDoc).toMatch(
        new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${inc}\\s*\\|\\s*${ceil}\\s*\\|`)
      );
      expect(storageText).toMatch(
        new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${inc}\\s*\\|\\s*${ceil}\\s*\\|`)
      );
    }
    expect(storageText).toContain('https://s3.gregale.dev');

    const denyDoc = sources['../../content/docs/egress-denylist.md'].replace(/\s+/g, ' ');
    const denyText = body('ssrf-protection-egress-denylist-paas').replace(/\s+/g, ' ');
    for (const range of ['169.254.169.254', '10.0.0.0/8', '64:ff9b:1::/48', '198.18.0.0/15']) {
      expect(denyDoc).toContain(range);
      expect(denyText).toContain(range);
    }

    const recoveryDoc = withGuides('stored-workflows-recovery').replace(/\s+/g, ' ');
    const recoveryText = body('stored-workflow-recovery-missed-schedules').replace(/\s+/g, ' ');
    for (const snippet of [
      'gregale workflow diagnose',
      'expected_resume_count',
      'catch_up: latest',
    ]) {
      expect(recoveryDoc).toContain(snippet);
      expect(recoveryText).toContain(snippet);
    }

    const compatDoc = withGuides('container-compatibility').replace(/\s+/g, ' ');
    const compatText = body('deploy-docker-container-scale-to-zero-no-rewrite').replace(
      /\s+/g,
      ' '
    );
    for (const snippet of [
      '0.0.0.0:$PORT',
      'GREGALE_GUNICORN_FREEZE_GUARD',
      'image_manifest_invalid',
    ]) {
      expect(compatDoc).toContain(snippet);
      expect(compatText).toContain(snippet);
    }
  });

  it('quotes commands, limits and maturity labels in the feature articles as the docs state them', () => {
    const doc = (name: string) =>
      (name === 'postgres' ? postgresDocs() : sources[`../../content/docs/${name}.md`]).replace(
        /\s+/g,
        ' '
      );
    const text = (slug: string) => body(slug).replace(/\s+/g, ' ');
    const cases: { slug: string; docs: string[]; snippets: string[]; label?: string }[] = [
      {
        slug: 'shadow-test-release-traffic-mirroring',
        docs: ['rollouts'],
        snippets: [
          'gregale deploy --no-traffic',
          'gregale release mirror create --app my-api --source v43 --mirror v44 --percent 10',
          'gregale release mirror summary --app my-api --id RULE_ID --window 24h',
          'gregale release mirror replay --app my-api --id RULE_ID --file corpus.json',
          'gregale release traffic promote --app my-api --release v44 --if-serving v43',
          '--allow-unsafe-methods',
          '422 mirror_rule_quota_exceeded',
          '403 plan_mirror_not_allowed',
          'Proxy-Authorization',
          '64 KiB',
          'raw response bodies are never stored',
        ],
        label: 'in preview, on the Pro and Scale plans',
      },
      {
        slug: 'test-migration-postgres-branch-ttl',
        docs: ['postgres'],
        snippets: [
          'gregale postgres branch orders pr-42 --ttl 2h',
          'gregale postgres attach pr-42 my-api-pr-42 --env DATABASE_URL',
          '--access migration --env MIGRATION_DATABASE_URL',
          'cannot `CREATE`, `ALTER` or `DROP`',
          'gregale postgres branch delete orders pr-42 --yes',
          'gregale postgres branch list orders',
          'managed_postgres_branch_limit',
          'ttl_seconds',
          'restore_range',
        ],
        label: 'the Free plan has no managed PostgreSQL',
      },
      {
        slug: 'batch-jobs-fan-out-retry-failed-inputs',
        docs: ['jobs'],
        snippets: [
          'gregale job create nightly --image registry.example/nightly@sha256:DIGEST --timeout 900 --retries 2',
          'gregale job run nightly --parallelism 2 --input=shard-a=s3://my-bucket/a --input=shard-b=s3://my-bucket/b',
          'gregale job run nightly --parallelism 2 --input-manifest-uri=obj://APP_ID/BUCKET_ID/inputs.json --input-manifest-sha256=sha256:DIGEST',
          'gregale job replay nightly RUN_ID',
          'gregale job artifact get nightly RUN_ID 0 result',
          'GREGALE_INPUT_REF',
          'GREGALE_OUTPUT_MANIFEST_PATH',
          'retry_budget_exhausted',
          'source_task_index',
          '16 MiB',
        ],
        label: 'Jobs are in beta, on the Hobby, Pro and Scale plans',
      },
      {
        slug: 'block-insecure-deploys-security-policy',
        docs: ['security'],
        snippets: [
          'gregale app <slug> security --security-policy=enforce',
          'gregale app <slug> security --posture',
          'GET /v1/apps/{slug}/security',
          'POST /v1/apps/{slug}/security/recover',
          'security_posture_blocked',
          'image_abuse_detected',
          'credentialed wildcard CORS',
        ],
        label: 'Deploy scans are in beta, on every plan',
      },
      {
        slug: 'what-breaks-when-app-scales-to-zero',
        docs: ['storage', 'scale-to-zero', 'scale-to-zero-reconnect-after-wake'],
        snippets: [
          'stateless_only_violation',
          'gregale audit list --kind-prefix stateless.advisory',
          'gregale invocation watch --include-stateless',
          'X-Faas-After-Restore: 1',
          'path: /internal/after-restore',
          'path: /internal/warmup',
          '--no-warm-snapshot',
          'Apps created before 2026-11-10 on Pro or Scale were opted in by default',
          'up to 20 `GET` requests',
          '256 MiB and 20,000 operations',
        ],
        label: 'generally available on every plan',
      },
      ...[
        'telegram-bot-webhook-scale-to-zero',
        'discord-bot-interactions-endpoint-serverless',
        'slack-bolt-http-mode-scale-to-zero',
      ].map((slug) => ({ slug, docs: ['auth'], snippets: ['access: public'] })),
      {
        slug: 'telegram-bot-webhook-scale-to-zero',
        docs: ['scale-to-zero'],
        snippets: ['gregale app wake-timeline'],
      },
      {
        slug: 'deploy-rails-postgres',
        docs: ['postgres', 'deploy-from-github', 'auth'],
        snippets: [
          'gregale add postgres --app',
          '--access migration --env MIGRATION_DATABASE_URL',
          'cannot `CREATE`, `ALTER` or `DROP`',
          'connection pooler in transaction mode',
          '`.gregaleignore`',
          '`vendor`',
          'access: public',
        ],
      },
      {
        slug: 'railway-json-config-as-code-deprecated',
        docs: ['migrate-from-railway', 'frameworks', 'auth', 'postgres', 'deploy-from-github'],
        snippets: [
          'gregale deploy --dry-run',
          '`hosting.start`',
          '`hosting.health`',
          '`release.command`',
          'access: public',
          'Hobby and above',
          'the deploy never changes or deletes one',
        ],
      },
      {
        slug: 'host-rust-axum-postgres-scale-to-zero',
        docs: ['deploy-rust', 'postgres', 'auth', 'scale-to-zero', 'build'],
        snippets: [
          'FROM gcr.io/distroless/cc-debian12',
          'RUN cargo build --release --locked',
          'sqlx::migrate!().run(&pool).await?;',
          'gregale add postgres --app',
          '--access migration --env MIGRATION_DATABASE_URL',
          'cannot `CREATE`, `ALTER` or `DROP`',
          'connection pooler in transaction mode',
          'access: public',
          'gregale app wake-timeline',
          '2048 MB',
          '15 minutes',
        ],
      },
      {
        slug: 'host-typescript-mcp-server-oauth-scale-to-zero',
        docs: ['mcp-hosting', 'auth'],
        snippets: [
          'MCP hosting is available on the Hobby, Pro and Scale plans',
          '--auth external-oauth',
          'gregale mcp server deploy',
          'access: public',
          'Hobby and above',
        ],
      },
    ];
    for (const { slug, docs, snippets, label } of cases) {
      const article = text(slug);
      const sourceText = docs.map(doc).join(' ');
      for (const snippet of snippets) {
        // The security doc writes the app as <slug>; the article uses my-api.
        expect(sourceText, `${slug}: ${snippet}`).toContain(snippet);
        expect(article, `${slug}: ${snippet}`).toContain(snippet.replace('<slug>', 'my-api'));
      }
      if (label) expect(article, slug).toContain(label);
    }

    const [free, hobby] = PLAN_CATALOG.plans;
    for (const slug of [
      'telegram-bot-webhook-scale-to-zero',
      'discord-bot-interactions-endpoint-serverless',
      'slack-bolt-http-mode-scale-to-zero',
    ]) {
      expect(text(slug), slug).toContain(`Free plan's ${free.ramMb} MB`);
      expect(text(slug), slug).toMatch(
        new RegExp(`${free.includedGbHours} (included )?GB-RAM-hours`)
      );
    }
    const koyebMistral = text('koyeb-mistral-starter-plan-removed');
    expect(koyebMistral).toContain(
      `Gregale Free covers ${free.deployedApps} app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(koyebMistral).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(koyebMistral).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each, ${hobby.includedGbHours} GB-RAM-hours`
    );
    const nixpacks = text('nixpacks-deprecated-move-to-railpack');
    expect(nixpacks).toContain(
      `Gregale Free covers ${free.deployedApps} app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(nixpacks).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(nixpacks).toContain('includes one managed PostgreSQL database');
    const railwayConfig = text('railway-json-config-as-code-deprecated');
    expect(railwayConfig).toContain(
      `Gregale Free covers ${free.deployedApps} app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(railwayConfig).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(railwayConfig).toContain('includes one managed PostgreSQL database');
    expect(doc('deploy-from-github')).toContain('build: dockerfile: docker/Dockerfile.prod');
    expect(railwayConfig).toContain('`build.dockerfile` in `gregale.yaml`');
    const rails = text('deploy-rails-postgres');
    expect(rails).toContain(`Hobby plan's ${hobby.ramMb} MB`);
    expect(rails).toContain(`the Free plan's ${free.ramMb} MB is just too small`);
    expect(rails).toContain(`Hobby costs ${formatPlanPrice(hobby.monthly)} a month`);
    expect(rails).toContain(`${hobby.ramMb} MB per app and ${hobby.includedGbHours} GB-RAM-hours`);
    expect(text('discord-bot-interactions-endpoint-serverless')).toContain(
      `inside the ${hobby.includedGbHours} that the Hobby plan includes`
    );
    expect(sources['../../content/docs/postgres.md']).toMatch(/^\| Hobby \| 1 \|.*\| 7 days \|/m);
    expect(rails).toContain('includes one managed PostgreSQL database');

    const rust = text('host-rust-axum-postgres-scale-to-zero');
    expect(rust).toContain(`the Free plan's ${free.ramMb} MB`);
    expect(rust).toContain(
      `Gregale Free: ${free.deployedApps} app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(rust).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(rust).toContain('includes one managed PostgreSQL database');
    const tsMcp = text('host-typescript-mcp-server-oauth-scale-to-zero');
    expect(tsMcp).toContain(
      `Hobby costs ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
    expect(doc('mcp-hosting')).toContain('300 seconds (60 on Hobby, where that is the maximum)');
    expect(doc('mcp-hosting')).toContain('up to 900 on Scale');
    expect(doc('mcp-hosting')).toContain('from the usual 30 seconds');
    expect(tsMcp).toContain('Hobby allows up to 60 and Scale up to 900');
    expect(tsMcp).toContain('It is 30 seconds for an app deployed with `gregale deploy`');
    expect(rails).toContain('includes a 7-day restore window');

    const postgres = sources['../../content/docs/postgres.md'];
    const branches = text('test-migration-postgres-branch-ttl');
    expect(doc('postgres')).toContain('Hobby 2, Pro 5, Scale 20');
    expect(doc('postgres')).toContain('`--ttl` takes a duration between `5m` and `30d`');
    for (const [plan, databases, branchesAtOnce] of [
      ['Hobby', '1', '2'],
      ['Pro', '3', '5'],
      ['Scale', '10', '20'],
    ]) {
      expect(postgres).toMatch(
        new RegExp(`^\\| ${plan} \\| ${databases} \\|.*\\| 7 days \\|`, 'm')
      );
      expect(branches).toMatch(
        new RegExp(
          `\\|\\s*${plan}\\s*\\|\\s*${databases}\\s*\\|\\s*${branchesAtOnce}\\s*\\|\\s*7 days\\s*\\|`
        )
      );
    }

    const jobs = doc('jobs');
    expect(jobs).toContain('(Hobby 512 MB, Pro 2048 MB, Scale 4096 MB)');
    expect(text('batch-jobs-fan-out-retry-failed-inputs')).toContain(
      'Hobby 512 MB, Pro 2048 MB, Scale 4096 MB'
    );
    expect(jobs).toContain('1 day on Free, 7 days on Hobby, 30 on Pro, 90 on Scale');
    expect(text('batch-jobs-fan-out-retry-failed-inputs')).toContain(
      '1 day on Free, 7 days on Hobby, 30 on Pro, 90 on Scale'
    );

    const storage = doc('storage');
    const stateless = text('what-breaks-when-app-scales-to-zero');
    expect(storage).toContain(
      '50 MB/s and 2,000 operations/s on Free, 100 MB/s and 4,000/s on Hobby, 200 MB/s and 8,000/s on Pro and Scale'
    );
    for (const [plan, rate, ops] of [
      ['Free', '50 MB/s', '2,000'],
      ['Hobby', '100 MB/s', '4,000'],
      ['Pro and Scale', '200 MB/s', '8,000'],
    ]) {
      expect(stateless).toMatch(
        new RegExp(`\\|\\s*${plan}\\s*\\|\\s*${rate}\\s*\\|\\s*${ops}\\s*\\|`)
      );
    }
    expect(storage).toContain('An instance reports at most 256 files.');
    expect(stateless).toContain('an instance reports at most 256 files');

    const rollouts = doc('rollouts');
    expect(rollouts).toContain('It is in preview, on the Pro and Scale plans.');
    expect(rollouts).toContain('a 5% sample unless `--percent` (0 to 100)');
    expect(text('shadow-test-release-traffic-mirroring')).toContain(
      'Without `--percent`, the sample is 5%.'
    );
    expect(rollouts).toContain('one mirror rule per app on Pro, three on Scale');
    expect(text('shadow-test-release-traffic-mirroring')).toContain(
      'One mirror rule per app on Pro and three on Scale'
    );
  });

  it('dates the redeploy data-loss vendor facts and claims only the Gregale checks that were tested', () => {
    const page = body('sqlite-data-lost-after-redeploy').replace(/\s+/g, ' ');
    const faq = ARTICLES.find((a) => a.slug === 'sqlite-data-lost-after-redeploy')!
      .faq.map((f) => f.answer)
      .join(' ');
    // Every vendor claim links its source, under the date it was checked.
    expect(page).toContain('Sources, checked on December 24, 2026:');
    for (const url of [
      'https://docs.railway.com/volumes',
      'https://docs.railway.com/volumes/reference',
      'https://docs.railway.com/platform/railway-metal',
      'https://station.railway.com/questions/lost-n8n-workflows-after-railway-redeplo-07e49b11',
      'https://render.com/docs/disks',
      'https://devcenter.heroku.com/articles/dynos',
      'https://devcenter.heroku.com/articles/dyno-restarts',
      'https://devcenter.heroku.com/articles/sqlite3',
      'https://devcenter.heroku.com/articles/s3',
    ])
      expect(page).toContain(`(${url})`);

    // Gregale plans and the missing disk, as the docs state them.
    expect(sources['../../content/docs/postgres.md']).toContain(
      'The Free plan includes no managed PostgreSQL'
    );
    expect(sources['../../content/docs/object-storage.md']).toContain(
      'Object storage is available on every plan.'
    );
    for (const doc of ['migrate-from-railway', 'migrate-from-render'])
      expect(sources[`../../content/docs/${doc}.md`]).toContain('No persistent disk');
    expect(page).toContain('Managed PostgreSQL starts on the Hobby plan');
    expect(page).toContain('Object storage is on every plan.');
    expect(page).toContain('gregale add postgres --app my-api');
    expect(page).toContain('gregale add bucket uploads --app my-api');
    expect(faq).toContain('Gregale has no persistent disk');

    // The two checks run on production on 2026-12-04, and the gap that run found.
    expect(page).toContain('HTTP 422 and `stateless_only_violation`');
    expect(page).toContain('`stateless.advisory` audit row with severity `high`');
    expect(page).toContain('gregale audit list --kind-prefix stateless --app my-api');
    expect(page).toContain(
      'A Dockerfile that only creates an empty `/data` directory deploys without a warning'
    );

    // The evidence stays on the scale-to-zero page, which links back.
    const stateless = body('what-breaks-when-app-scales-to-zero');
    expect(stateless).toContain('\n## Hosted test results\n');
    expect(stateless).toContain('\n## How Gregale catches it\n');
    expect(page).toContain('(/articles/what-breaks-when-app-scales-to-zero#hosted-test-results)');
    expect(page).toContain(
      '(/articles/what-breaks-when-app-scales-to-zero#how-gregale-catches-it)'
    );
    expect(stateless).toContain('(/articles/sqlite-data-lost-after-redeploy)');

    for (const text of [page, faq]) {
      expect(text).not.toMatch(/only Gregale/i);
      expect(text).not.toContain('app health');
      expect(text).not.toContain('/dashboard/stateless');
      expect(text).not.toMatch(/add redis|managed Redis/i);
    }
  });

  it('quotes API specs and docs limits in the 4 untapped capability articles accurately', () => {
    const text = (slug: string) => body(slug).replace(/\s+/g, ' ');
    const openapi = readFileSync('api/openapi.yaml', 'utf8');
    const storageDoc = sources['../../content/docs/object-storage.md'].replace(/\s+/g, ' ');
    const releasesDoc = sources['../../content/docs/releases.md'].replace(/\s+/g, ' ');

    const uploads = text('direct-browser-uploads-resumable-multipart-storage');
    for (const snippet of [
      'POST /v1/apps/{app}/upload-routes',
      'forcePathStyle: true',
      'requestChecksumCalculation:',
      'https://s3.gregale.dev',
    ]) {
      expect(storageDoc).toContain(snippet);
      expect(uploads).toContain(snippet);
    }

    const delayed = text('delayed-tasks-without-redis-scale-to-zero');
    const delayedDoc = readFileSync('content/docs/delayed-tasks.md', 'utf8');
    expect(delayedDoc).toContain('| Pending tasks per app | 100 | 1,000 | 1,000,000 |');
    expect(delayed).toContain('| Waiting tasks per app | 100 | 1,000 | 1,000,000 |');
    expect(delayedDoc).toContain('| Payload size | 64 KiB | 256 KiB | 1 MiB |');
    expect(delayed).toContain('| Data you can send with one | 64 KiB | 256 KiB | 1 MiB |');

    const deployDiff = text('preview-deploy-diff-and-environment-drift');
    expect(openapi).toContain('/v1/apps/{slug}/diff:');
    expect(openapi).toContain('would_create_app');
    expect(releasesDoc).toContain('gregale release diff v42 --against v38');
    expect(deployDiff).toContain('would_create_app');
    expect(deployDiff).toContain('gregale release diff v42 --against v38');

    const crash = text('debug-production-5xx-crash-snapshots-and-profile-diffs');
    expect(openapi).toContain('409 `crash_capture_not_ready`');
    expect(openapi).toContain('none within 10 minutes of the last');
    expect(crash).toContain('409 crash_capture_not_ready');
    expect(crash).toContain('none within `10` minutes of the last');
    expect(crash).toContain('`cpu`, `heap`, `stacks`, `block`, or `mutex`');
  });
  it('quotes commands, limits and plans in the capability gap articles as the docs state them', () => {
    const text = (slug: string) => body(slug).replace(/\s+/g, ' ');
    const doc = (name: string) => sources[`../../content/docs/${name}.md`].replace(/\s+/g, ' ');

    const access = text('password-protect-app-basic-auth-ip-allowlist');
    const auth = doc('auth');
    for (const snippet of [
      'gregale app update my-api --public-auth basic --basic-user team --basic-pass "$PASS"',
      'gregale app update my-api --public-auth bearer',
      'gregale app update my-api --public-auth open',
      'After 10 wrong passwords in a minute from one network (an IPv4 /24 or IPv6 /64)',
      'A `/0` range is refused.',
      'plan_public_auth_basic_not_allowed',
    ]) {
      expect(auth).toContain(snippet);
      expect(access).toContain(snippet);
    }
    expect(auth).toContain('Pro apps can list 16 ranges and Scale apps 64');
    expect(access).toContain('Pro apps can list 16 ranges and Scale apps 64');
    expect(auth).toContain(
      '| `basic` | Requests with HTTP basic auth matching the username and password you set. | Pro, Scale |'
    );
    expect(auth).toContain('| `bearer` | Requests with `Authorization: Bearer KEY`');

    const upload = text('run-code-on-file-upload-bucket-trigger');
    const storage = doc('object-storage');
    for (const snippet of [
      'triggers:',
      'x-gregale-event-id',
      'gregale dlq list my-api',
      'gregale bucket notifications set my-api BUCKET_ID notifications.json',
      'Triggers do not fire on deletes',
      'Free answers `402`',
      'A deploy never changes or deletes an existing bucket.',
    ]) {
      expect(storage).toContain(snippet);
    }
    for (const snippet of [
      'triggers:',
      'x-gregale-event-id',
      'gregale dlq list my-api',
      'gregale bucket notifications set my-api BUCKET_ID notifications.json',
      "Triggers don't fire on deletes",
      'Free answers `402`',
      'A deploy never changes or deletes an existing bucket.',
      '| Hobby | $10 | 10 GiB | 20 GiB |',
      '| Pro | $30 | 50 GiB | 250 GiB |',
      '| Scale | $99 | 200 GiB | 1,000 GiB |',
    ]) {
      expect(upload.replace(/ +\|/g, ' |').replace(/\| +/g, '| ')).toContain(snippet);
    }
    expect(storage).toContain('| Hobby | 10 GiB | 20 GiB |');
    expect(storage).toContain('| Pro | 50 GiB | 250 GiB |');
    expect(storage).toContain('| Scale | 200 GiB | 1,000 GiB |');

    const wake = text('chained-cold-starts-wake-services-together');
    expect(doc('cli-command-tree')).toContain(
      '| `gregale wake-ahead` | `gregale app wake-ahead` |'
    );
    expect(withGuides('multi-service').replace(/\s+/g, ' ')).toContain(
      'It is on by default for services under the `project` policy'
    );
    for (const snippet of [
      'gregale wake-ahead public-api on',
      'gregale wake-ahead public-api off',
      'PUT /v1/apps/{slug}/service-wake-ahead',
      'Until the app has woken 20 times',
      'At most three services per wake',
      '60% or more of its RAM ceiling in use',
      'service.wake_ahead',
    ]) {
      expect(wake).toContain(snippet);
    }
  });

  it('quotes the upload handler time limit as the plan catalog states it', () => {
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const minutes = (limit: string) => {
      const match = /^(\d+)m$/.exec(limit);
      if (!match) throw new Error(`unexpected request timeout ${limit}`);
      return Number(match[1]);
    };
    const unit = (n: number) => (n === 1 ? '1 minute' : `${n} minutes`);
    const limits =
      `up to ${unit(minutes(hobby.maxRequestTimeout))} on Hobby, ` +
      `${unit(minutes(pro.maxRequestTimeout))} on Pro and ${unit(minutes(scale.maxRequestTimeout))} on Scale`;
    const page = body('run-code-on-file-upload-bucket-trigger').replace(/\s+/g, ' ');
    expect(page).toContain(limits);
    expect(page).toContain('30 seconds unless you raise it');
    const faq = ARTICLES.find((a) => a.slug === 'run-code-on-file-upload-bucket-trigger')!.faq;
    expect(faq.some((entry) => entry.answer.includes(limits))).toBe(true);
    const plans = sources['../../content/docs/plans.md'];
    expect(plans).toContain('`gregale app APP --request-timeout SECONDS`');
    expect(plans).toContain('an app request within 30s');
  });

  it('quotes Gregale limits and wake times in the Vercel timeout and Render sleep pages as published', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };

    const vercel = body('vercel-function-timeout-limit').replace(/\s+/g, ' ');
    expect(vercel).toContain(
      `${spell(free.maxRequestTimeout)} on Free, ${spell(hobby.maxRequestTimeout)} on Hobby, ` +
        `${spell(pro.maxRequestTimeout)} on Pro and ${spell(scale.maxRequestTimeout)} on Scale`
    );
    for (const plan of [hobby, pro, scale]) {
      expect(vercel).toContain(`| ${plan.name} (${formatPlanPrice(plan.monthly)}/mo) |`);
    }

    const render = body('does-render-free-tier-sleep').replace(/\s+/g, ' ');
    expect(free.idleTimeout).toBe(hobby.idleTimeout);
    expect(render).toContain(
      `after ${spell(free.idleTimeout)} without requests on Free and Hobby, ` +
        `${spell(pro.idleTimeout)} on Pro and ${spell(scale.idleTimeout)} on Scale`
    );
    expect(render).toContain(`| ${free.ramMb} MB |`);
    expect(render).toContain(
      `${free.includedGbHours} GB-RAM-hours, roughly 75 to 80 hours at ${free.ramMb} MB`
    );
    // Billed at plan RAM (+8 MB overhead at most), in GB or GiB: the range must cover both.
    expect(Math.floor((free.includedGbHours * 1000) / (free.ramMb + 8))).toBeGreaterThanOrEqual(75);
    expect((free.includedGbHours * 1024) / free.ramMb).toBeLessThanOrEqual(80);
    expect(render).toContain(
      `start at ${formatPlanPrice(hobby.monthly)} a month for ${hobby.ramMb} MB and ` +
        `${hobby.includedGbHours} GB-RAM-hours`
    );

    // The wake table repeats the measured restore and first-answer medians.
    const cold = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const rows = [
      ...cold.matchAll(/\| ([^|]+?) \| [\d,]+ ms \| (\d+ ms) \| (\d+ ms) \| \d+ ms \|/g),
    ];
    expect(rows).toHaveLength(5);
    for (const [, name, restore, first] of rows) {
      expect(render).toContain(`| ${name} | ${restore} | ${first} |`);
    }
  });

  it('quotes Gregale plans in the Lambda timeout and Heroku free pages as published', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };

    const lambda = body('aws-lambda-timeout-limit').replace(/\s+/g, ' ');
    expect(lambda).toContain(
      `${spell(free.maxRequestTimeout)} on Free, ${spell(hobby.maxRequestTimeout)} on Hobby, ` +
        `${spell(pro.maxRequestTimeout)} on Pro and ${spell(scale.maxRequestTimeout)} on Scale`
    );
    for (const plan of [hobby, pro, scale]) {
      expect(lambda).toContain(`| ${plan.name} (${formatPlanPrice(plan.monthly)}/mo) |`);
    }

    const heroku = body('is-heroku-free').replace(/\s+/g, ' ');
    expect(heroku).toContain(
      `| Gregale Free | 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month |`
    );
    expect(heroku).toContain(`parks after ${spell(free.idleTimeout)} idle`);
    expect(free.deployedApps).toBe(1);
    expect(heroku).toContain(
      `Hobby plan is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each, ${hobby.includedGbHours} GB-RAM-hours, and 1 managed Postgres database ` +
        'with 1 GiB of storage and 25 CU-hours of compute'
    );
    const plans = sources['../../content/docs/plans.md'];
    expect(plans).toContain('| **Free** | — | — | — | — |');
    expect(plans).toContain('| **Hobby** | 1 | 1 GiB | 25 CU-hours | 1 GiB |');
  });
  it('gives the same Heroku-22 dates and measured sample-app move across the Heroku alternatives page', () => {
    const page = body('heroku-alternatives').replace(/\s+/g, ' ');
    const faq = ARTICLES.find((a) => a.slug === 'heroku-alternatives')!
      .faq!.map((f) => f.answer)
      .join(' ');
    expect(page).toContain('## Is Heroku shutting down? No. On February 6, 2026');
    expect(faq).toContain('No. On February 6, 2026');
    expect(page).toContain('(#is-heroku-shutting-down)');
    expect(page).toContain(
      '| November 1, 2026 | The first build of each app in every 30 days fails with a deprecation error |'
    );
    expect(faq).toContain(
      'Since November 1, 2026 the first build of each Heroku-22 app in every 30 days fails'
    );
    expect(page).toContain('| February 1, 2027 | The first build in every 7 days fails |');
    expect(faq).toContain('every 7 days from February 1, 2027');
    expect(page).toContain('| April 1, 2027 | The first build in every 24 hours fails |');
    expect(faq).toContain('every 24 hours from April 1, 2027');
    expect(page).toContain('| May 1, 2027 | No more builds at all');
    expect(faq).toContain('From May 1, 2027 Heroku-22 apps can’t be built or deployed');

    // The measured move of Heroku's own sample app.
    expect(page).toContain('served the app 88 seconds after the deploy started');
    expect(page).toContain('restored in 56 to 83 ms');
    expect(page).toContain('169 to 200 ms after the request reached Gregale (6 runs)');
    expect(page).toContain('0.66 to 0.74 seconds to the first passing readiness check (3 runs)');

    // One page answers "Is Heroku shutting down?"; the Heroku free page links to it.
    const free = ARTICLES.find((a) => a.slug === 'is-heroku-free')!;
    expect(free.faq!.some((f) => /shutting down/i.test(f.question))).toBe(false);
    expect(body('is-heroku-free')).toContain(
      '(/articles/heroku-alternatives#is-heroku-shutting-down)'
    );
  });

  it('quotes Gregale plans and wake times in the Replit cost and Vercel cold start pages as published', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };

    const replit = body('why-is-replit-so-expensive').replace(/\s+/g, ' ');
    expect(free.deployedApps).toBe(1);
    expect(replit).toContain(
      `Free plan runs 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(replit).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours, and includes 1 managed ` +
        'Postgres database'
    );
    const plans = sources['../../content/docs/plans.md'];
    expect(plans).toContain('| **Hobby** | 1 | 1 GiB | 25 CU-hours | 1 GiB |');
    const hobbyCap = /a cap of one more allowance of overage \(Hobby (\$\d+),/.exec(
      plans.replace(/\s+/g, ' ')
    );
    if (!hobbyCap) throw new Error('plans page no longer states the Hobby spend cap');
    expect(replit).toContain(`on Hobby it starts at ${hobbyCap[1]} of overage`);

    const vercel = body('does-vercel-have-cold-starts').replace(/\s+/g, ' ');
    expect(free.idleTimeout).toBe(hobby.idleTimeout);
    expect(vercel).toContain(
      `parks after ${spell(free.idleTimeout)} idle on Free and Hobby, ` +
        `${spell(pro.idleTimeout)} on Pro and ${spell(scale.idleTimeout)} on Scale`
    );

    // The wake table repeats the measured restore and first-answer medians.
    const cold = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const rows = [
      ...cold.matchAll(/\| ([^|]+?) \| ([\d,]+) ms \| (\d+ ms) \| (\d+ ms) \| \d+ ms \|/g),
    ];
    expect(rows).toHaveLength(5);
    for (const [, name, , restore, first] of rows) {
      expect(vercel).toContain(`| ${name} | ${restore} | ${first} |`);
    }
    const spring = rows.find(([, name]) => name.startsWith('Java'));
    if (!spring) throw new Error('cold start table has no Java row');
    const [, , boot, springRestore] = spring;
    expect(vercel).toContain(
      `took ${(Number(boot.replace(',', '')) / 1000).toFixed(1)} seconds to boot from scratch ` +
        `and ${springRestore} to restore`
    );
  });
  it('quotes Gregale plans in the Cloud Run timeout and Workers free tier pages as published', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };

    const cloudRun = body('cloud-run-timeout-limit').replace(/\s+/g, ' ');
    expect(cloudRun).toContain(
      `${spell(free.maxRequestTimeout)} on Free, ${spell(hobby.maxRequestTimeout)} on Hobby, ` +
        `${spell(pro.maxRequestTimeout)} on Pro and ${spell(scale.maxRequestTimeout)} on Scale`
    );
    // Realtime connections per account, from the plans doc's realtime table.
    const plans = sources['../../content/docs/plans.md'];
    const realtime = new Map(
      [
        ...plans.matchAll(
          /^\| \*\*(Free|Hobby|Pro|Scale)\*\* \| [\d—]+ \| [\d—]+ \| ([\d,—]+) \|$/gm
        ),
      ].map(([, plan, connections]) => [plan, connections])
    );
    expect(realtime.get('Free')).toBe('—');
    expect(cloudRun).toContain('It isn’t on Gregale Free;');
    expect(cloudRun).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, allows ${realtime.get('Hobby')} ` +
        `concurrent connections per account, Pro ${realtime.get('Pro')} and Scale ${realtime.get('Scale')}`
    );

    const workers = body('cloudflare-workers-free-tier-limits').replace(/\s+/g, ' ');
    expect(free.deployedApps).toBe(1);
    expect(workers).toContain(
      `Free plan runs 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
        `and requests can take up to ${spell(free.maxRequestTimeout)}`
    );
    expect(workers).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours`
    );
  });

  it('quotes Gregale plans and restore times in the Vercel runtimes and Netlify backend pages as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const plans = sources['../../content/docs/plans.md'];
    const pg = /^\| \*\*Hobby\*\* \| (\d+) \| ([\d.]+ GiB) \| ([\d,]+ CU-hours) \|/m.exec(plans);
    if (!pg) throw new Error('plans page no longer has a Hobby managed Postgres row');
    expect(pg[1]).toBe('1');
    const realtime = /^\| \*\*Free\*\* \| [\d—]+ \| [\d—]+ \| ([\d,—]+) \|$/m.exec(plans);
    expect(realtime?.[1]).toBe('—');
    expect(sources['../../content/docs/crons.md']).toContain(
      'On Free you get one cron per account, and it runs\nat most once an hour.'
    );

    // Restore range from the measured cold start table.
    const cold = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const restores = [
      ...cold.matchAll(/\| [^|]+? \| [\d,]+ ms \| (\d+) ms \| \d+ ms \| \d+ ms \|/g),
    ].map(([, ms]) => Number(ms));
    expect(restores).toHaveLength(5);
    const restoreRange = `${Math.min(...restores)} to ${Math.max(...restores)} ms`;

    expect(free.deployedApps).toBe(1);
    expect(free.idleTimeout).toBe(hobby.idleTimeout);
    expect(free.idleTimeout).toBe('1m');
    const freePlan =
      `1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
      `and requests can take up to ${spell(free.maxRequestTimeout)}`;

    const vercel = body('can-vercel-run-python-go-docker').replace(/\s+/g, ' ');
    expect(vercel).toContain(
      `An app parks after ${spell(free.idleTimeout)} idle on Free and Hobby.`
    );
    expect(vercel).toContain(`restores it from a snapshot in ${restoreRange}`);
    expect(vercel).toContain(
      `Hobby is ${formatPlanPrice(hobby.monthly)} a month for ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each, ${hobby.includedGbHours} GB-RAM-hours and a managed Postgres ` +
        `database with ${pg[2]} of storage and ${pg[3]} of compute`
    );
    expect(vercel).toContain(`Gregale Free runs ${freePlan}`);
    expect(vercel).toContain(`needs more than ${hobby.ramMb} MB`);
    expect(vercel).toContain('Gregale pauses the app about a second later');

    const netlify = body('can-netlify-host-a-backend').replace(/\s+/g, ' ');
    expect(netlify).toContain(`The Free plan runs ${freePlan}`);
    expect(netlify).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(netlify).toContain(`restores it from a snapshot in ${restoreRange}`);
    expect(netlify).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, adds WebSockets, per-minute crons and a managed ` +
        `Postgres database, with ${hobby.deployedApps} apps of ${hobby.ramMb} MB each and ` +
        `${hobby.includedGbHours} GB-RAM-hours`
    );
  });

  it('quotes Gregale plans, restore times and bot measurements in the Telegram and WhatsApp hosting pages as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    // Free is HTTP only: no managed realtime, and one hourly cron.
    const plans = sources['../../content/docs/plans.md'];
    const realtime = /^\| \*\*Free\*\* \| [\d—]+ \| [\d—]+ \| ([\d,—]+) \|$/m.exec(plans);
    expect(realtime?.[1]).toBe('—');
    expect(sources['../../content/docs/crons.md']).toContain(
      'On Free you get one cron per account, and it runs\nat most once an hour.'
    );

    const cold = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const restores = [
      ...cold.matchAll(/\| [^|]+? \| [\d,]+ ms \| (\d+) ms \| \d+ ms \| \d+ ms \|/g),
    ].map(([, ms]) => Number(ms));
    expect(restores).toHaveLength(5);
    const restoreRange = `${Math.min(...restores)} to ${Math.max(...restores)} ms`;

    // The bot measurements quoted from the Telegram webhook guide.
    const guide = body('telegram-bot-webhook-scale-to-zero').replace(/\s+/g, ' ');
    expect(guide).toContain('**Memory:** 75 MB while serving');
    expect(guide).toContain('the first byte of the reply at 166 ms');
    expect(guide).toContain('a 4-second outbound call started after the response finished');

    expect(free.deployedApps).toBe(1);
    expect(free.idleTimeout).toBe('1m');
    const freePlan =
      `1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
      `and requests can take up to ${spell(free.maxRequestTimeout)}`;
    const freeHours = free.includedGbHours / (free.ramMb / 1024);
    const workerMonth = (free.ramMb / 1024) * 24 * 30;
    expect(workerMonth).toBeLessThan(hobby.includedGbHours);

    const telegram = body('free-telegram-bot-hosting-24-7').replace(/\s+/g, ' ');
    expect(telegram).toContain(`Yes: a parked bot restores in ${restoreRange}`);
    expect(telegram).toContain(
      `No: ${free.includedGbHours} GB-RAM-hours run a ${free.ramMb} MB process for about ${freeHours} hours`
    );
    expect(telegram).toContain(
      `1 app with ${free.ramMb} MB, HTTP only, requests up to ${spell(free.maxRequestTimeout)}`
    );
    expect(telegram).toContain(`A webhook bot fits the Free plan: ${freePlan}`);
    expect(telegram).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(telegram).toContain(`restores it from a snapshot in ${restoreRange}`);
    expect(telegram).toContain('used 75 MB and sent the first byte of its reply 166 ms');
    expect(telegram).toContain(
      `A ${free.ramMb} MB worker running a 30-day month uses about ${workerMonth} GB-RAM-hours, ` +
        `inside the ${hobby.includedGbHours} that Hobby includes for ` +
        `${formatPlanPrice(hobby.monthly)} a month`
    );

    const whatsapp = body('host-whatsapp-bot-cloud-api-webhook').replace(/\s+/g, ' ');
    expect(whatsapp).toContain(`The Free plan runs ${freePlan}`);
    expect(whatsapp).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(whatsapp).toContain(`restores it from a snapshot in ${restoreRange}`);
    expect(whatsapp).toContain('a 4-second call made after the response finished');
  });

  it('links the Telegram and WhatsApp bot pages to their example repositories', () => {
    expect(body('free-telegram-bot-hosting-24-7')).toContain(
      '(https://github.com/gregale-dev/telegram-bot-webhook)'
    );
    const whatsapp = body('host-whatsapp-bot-cloud-api-webhook');
    expect(whatsapp).toContain('(https://github.com/gregale-dev/whatsapp-cloud-api-webhook)');
    expect(whatsapp).not.toContain('deploy this bot for the page');
  });

  it('quotes Gregale plans and the measured FastAPI wakes in the free FastAPI hosting page as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('free-fastapi-hosting').replace(/\s+/g, ' ');
    expect(page).toContain(
      `| **Gregale Free** | 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
        `requests up to ${spell(free.maxRequestTimeout)} |`
    );
    expect(page).toContain(
      `The Free plan gives you 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours ` +
        `a month, and requests can take up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(page).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, adds ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each, crons, WebSockets, a managed Postgres database and requests up to ` +
        spell(hobby.maxRequestTimeout)
    );
    // The lead, the table, the measurement list and the FAQ quote the same wakes.
    expect(page).toContain('our parked FastAPI app sent its first byte in 184 to 210 ms');
    expect(page).toContain(
      'byte of the response left 184 to 210 ms after the request reached Gregale'
    );
    expect(page).toContain('sent its first byte about 0.2 seconds after a request reached it');
    const faq = ARTICLES.find((a) => a.slug === 'free-fastapi-hosting')!.faq;
    expect(
      faq.find((f) => f.question === 'Where can I host a FastAPI app for free?')!.answer
    ).toContain('wakes it in about 0.2 seconds');
    expect(page).toContain('(/docs/deploy-fastapi)');
  });

  it('quotes Gregale plans and the measured Spring Boot boots in the Spring Boot hosting page as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('where-to-host-spring-boot').replace(/\s+/g, ' ');
    // The table's "Parks after 1 minute" covers Free and Hobby alike.
    expect(hobby.idleTimeout).toBe(free.idleTimeout);
    expect(page).toContain(
      `Free: 1 app with ${free.ramMb} MB; Hobby: ${formatPlanPrice(hobby.monthly)} a month for ` +
        `${hobby.deployedApps} apps with ${hobby.ramMb} MB each`
    );
    expect(page).toContain(`Parks after ${spell(free.idleTimeout)} and wakes from a snapshot`);
    expect(page).toContain(
      `The Free plan gives you 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours ` +
        `a month, and an app parks after ${spell(free.idleTimeout)} idle`
    );
    expect(page).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, adds ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each, crons, WebSockets, a managed Postgres database and requests up to ` +
        spell(hobby.maxRequestTimeout)
    );
    // The lead, the table, the measurement list and the FAQ quote the same runs.
    expect(page).toContain(
      'took 4.3 to 4.4 seconds to cold boot on Gregale, and 87 to 99 ms to restore'
    );
    expect(page).toContain('**Cold boot, 3 runs:** 4.3 to 4.4 seconds');
    expect(page).toContain('**Snapshot restore, 6 runs:** 87 to 99 ms');
    expect(page).toContain('first byte in 211 to 231 ms in our test');
    expect(page).toContain('211 to 231 ms from the request reaching Gregale');
    const faq = ARTICLES.find((a) => a.slug === 'where-to-host-spring-boot')!.faq;
    const coldStart = faq.find(
      (f) => f.question === 'How long does a Spring Boot cold start take?'
    )!.answer;
    expect(coldStart).toContain('4.3 to 4.4 seconds');
    expect(coldStart).toContain('87 to 99 ms');
    expect(page).toContain('(/docs/deploy-spring-boot)');
    expect(page).toContain('(https://github.com/gregale-dev/spring-boot-postgres)');
  });

  it('quotes Gregale plans and the measured Flask wakes in the free Flask hosting page as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('free-flask-hosting').replace(/\s+/g, ' ');
    expect(page).toContain(
      `| **Gregale Free** | 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
        `requests up to ${spell(free.maxRequestTimeout)} |`
    );
    expect(page).toContain(
      `The Free plan gives you 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours ` +
        `a month, and requests can take up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(page).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, adds ${hobby.deployedApps} apps with ` +
        `${hobby.ramMb} MB each, crons, WebSockets, a managed Postgres database and requests up to ` +
        spell(hobby.maxRequestTimeout)
    );
    // The table and the measurement list quote the same wakes.
    expect(page).toContain('our parked Flask app sent its first byte in 450 to 510 ms');
    expect(page).toContain(
      'the first byte of the response left 450 to 510 ms after the request reached Gregale'
    );
    expect(page).toContain('(https://github.com/gregale-dev/flask-postgres)');
    expect(page).toContain('(/docs/deploy-flask)');
  });

  it('quotes Gregale plans and the measured image wakes in the free Docker hosting page as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('free-docker-container-hosting').replace(/\s+/g, ' ');
    // The example assumes 100 billable instance hours with the full allowance available.
    const gbHours = (ramMb: number) => (100 * (ramMb + 8)) / 1024;
    const freeHours = Math.round((100 * free.includedGbHours) / gbHours(free.ramMb));
    expect(page).toContain(`would use ${gbHours(free.ramMb).toFixed(2)} GB-RAM-hours`);
    expect(page).toContain(
      `stops after about ${freeHours} hours at the ${free.includedGbHours} GB-RAM-hour limit`
    );
    expect(page).toContain(
      `uses ${gbHours(hobby.ramMb).toFixed(2)} of the included ${hobby.includedGbHours} GB-RAM-hours | **${formatPlanPrice(hobby.monthly)}**`
    );
    expect(page).toContain(
      `| **Gregale Free** | An image from a registry or your machine, or a Dockerfile | 1 app with ${free.ramMb} MB ` +
        `and ${free.includedGbHours} GB-RAM-hours a month, requests up to ${spell(free.maxRequestTimeout)} |`
    );
    expect(page).toContain(`Images up to ${free.appLayerMb} MB, HTTP only`);
    expect(page).toContain(
      `The Free plan gives you 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month, ` +
        `takes images up to ${free.appLayerMb} MB, and allows requests up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(page).toContain(
      `Hobby, at ${formatPlanPrice(hobby.monthly)} a month, adds ${hobby.deployedApps} apps with ${hobby.ramMb} MB ` +
        `each and images up to ${hobby.appLayerMb} MB, with crons, WebSockets, a managed Postgres database and ` +
        `requests up to ${spell(hobby.maxRequestTimeout)}`
    );
    // The table and the measurement list quote the same wakes.
    expect(page).toContain('our parked image sent its first byte in 162 to 249 ms');
    expect(page).toContain(
      'byte of the response left 162 to 249 ms after the request reached Gregale'
    );
    expect(page).toContain('(/docs/container-compatibility)');
  });

  it('quotes Gregale plans and the measured FastAPI wakes in the PythonAnywhere page as published', () => {
    const [free, hobby, pro] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('pythonanywhere-free-tier-fastapi-always-on').replace(/\s+/g, ' ');
    expect(page).toContain(
      `Free plan gives you 1 app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours ` +
        `a month, and requests can take up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(`An app parks after ${spell(free.idleTimeout)} idle`);
    expect(page).toContain(
      `Gregale’s Hobby plan costs ${formatPlanPrice(hobby.monthly)} a month for ` +
        `${hobby.deployedApps} apps with ${hobby.ramMb} MB each`
    );
    expect(page).toContain(
      `requests up to ${spell(hobby.maxRequestTimeout)}. Pro allows ${spell(pro.maxRequestTimeout)}.`
    );
    expect(page).toContain(
      'the first byte of the response left 184 to 210 ms after the request reached Gregale'
    );

    // The FAQ answer repeats the plan and the measurement from the page.
    const faq = ARTICLES.find((a) => a.slug === 'pythonanywhere-free-tier-fastapi-always-on')!.faq;
    const alternative = faq.find((f) => f.question.includes('alternative'))!.answer;
    expect(alternative).toContain(
      `with ${free.ramMb} MB, ${free.includedGbHours} GB-RAM-hours a month and requests up to ` +
        spell(free.maxRequestTimeout)
    );
    expect(alternative).toContain('first byte 184 to 210 ms after a request reached it');

    // Web apps don't spend PythonAnywhere's CPU-seconds, so the bot pages name the expiry instead.
    for (const slug of ['free-telegram-bot-hosting-24-7', 'free-discord-bot-hosting-24-7']) {
      const text = body(slug).replace(/\s+/g, ' ');
      expect(text).toContain('The web app expires after 1 month');
      expect(text).not.toContain('100 CPU-seconds');
    }
  });

  it('quotes Gregale plans and the measured wakes in the Discord hosting page as published', () => {
    const [free, hobby] = PLAN_CATALOG.plans;
    const spell = (limit: string) => {
      const match = /^(\d+)(s|m)$/.exec(limit);
      if (!match) throw new Error(`unexpected limit ${limit}`);
      const n = Number(match[1]);
      return `${n} ${match[2] === 's' ? 'second' : 'minute'}${n === 1 ? '' : 's'}`;
    };
    const page = body('free-discord-bot-hosting-24-7').replace(/\s+/g, ' ');
    const command = estimateHosting(presets.Webhook)!;
    const worker = estimateHosting(presets['Always-on bot'])!;
    const larger = estimateHosting({ ...presets['Always-on bot'], memory: hobby.ramMb })!;
    expect(command.plan).toBe(free);
    expect(worker.plan).toBe(hobby);
    expect(page).toContain(`${Number(presets.Webhook.daily)} slash commands a day`);
    expect(page).toContain(`${command.usage.toFixed(2)} GB-RAM-hours`);
    expect(page).toContain(`${worker.usage.toFixed(2)} GB-RAM-hours`);
    expect(page).toContain(
      `${larger.usage.toFixed(2)} GB-RAM-hours, or about ${formatPlanPrice(larger.total)}`
    );
    const freeRow = body('free-discord-bot-hosting-24-7')
      .split('\n')
      .find((line) => line.startsWith('| **Gregale Free**'));
    expect(freeRow).toContain('Test the first response after idle');
    expect(freeRow).not.toContain('164 to 197');
    expect(page).toContain(
      `1 app with ${free.ramMb} MB, HTTP only, requests up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(
      `Gregale Free includes ${free.deployedApps} app with ${free.ramMb} MB and ${free.includedGbHours} GB-RAM-hours a month`
    );
    expect(page).toContain(`The default idle timeout is ${spell(free.idleTimeout)} on Free`);
    expect(page).toContain(
      `The host allows a request to take up to ${spell(free.maxRequestTimeout)}`
    );
    expect(page).toContain(
      `A single ${free.ramMb} MB worker fits the ${hobby.includedGbHours} GB-RAM-hours included on Hobby at ${formatPlanPrice(hobby.monthly)} a month`
    );
    const tutorial = body('discord-bot-interactions-endpoint-serverless').replace(/\s+/g, ' ');
    for (const guide of [page, tutorial]) {
      expect(guide).toContain(`720 × (${free.ramMb} + 8) ÷ 1,024 = ${worker.usage}`);
      expect(guide).toContain('/examples/discord-interactions-timings.json');
      expect(guide).toContain('161 ms');
      expect(guide).toContain('1.3 seconds');
      expect(guide).toContain('11 minutes idle');
      expect(guide).toContain('512 MB');
    }
    expect(freeRow).not.toContain('161 ms');
    expect(page).toContain('What we measured on 256 MB');
    expect(page).toContain('does not identify the account plan');
    expect(page).toContain('What we measured on 512 MB');
    expect(page).toContain('0.62 to 0.74 seconds end to end');
    expect(page).toContain(
      'the first byte of the `pong` 164 to 197 ms after the command reached Gregale'
    );
    // The memory figure is quoted from the endpoint guide.
    expect(body('discord-bot-interactions-endpoint-serverless')).toContain(
      '**Memory:** 68 MB while serving'
    );
    expect(page).toContain('The same bot used 68 MB of memory');
    expect(page).toContain('(https://github.com/gregale-dev/discord-bot-interactions)');
  });

  it('ties the leaving-Gregale guide to the account, env, storage and DPA docs and its own run', () => {
    const page = body('leave-gregale-export-data').replace(/\s+/g, ' ');
    const account = sources['../../content/docs/account.md'].replace(/\s+/g, ' ');
    const env = sources['../../content/docs/env.md'].replace(/\s+/g, ' ');
    const storage = sources['../../content/docs/object-storage.md'];
    const dpa = sources['../../content/docs/dpa.md'].replace(/\s+/g, ' ');

    expect(account).toContain('gregale account export -o export.json');
    expect(account).toContain('Deletion waits 30 days');
    expect(page).toContain('Deletion waits 30 days, and `gregale account restore` cancels it');
    expect(env).toContain('pull never returns sealed secret values');
    expect(page).toContain("`gregale env pull` wrote the app's 9 secret names with blank values");
    expect(storage).toContain('endpoint: `https://s3.gregale.dev`');
    expect(page).toContain('Any S3 tool against `https://s3.gregale.dev`');
    expect(dpa).toContain('until the deletion grace expires');
    expect(dpa).toContain('within 30 days');

    expect(page).toContain('streamed a 292 KB SQL dump to a laptop in Turkey in 4.1 seconds');
    expect(page).toContain('the same 24,662,500 cents in total');
    expect(page).toContain('`aws s3 sync` copied all three objects, 2,000,261 bytes');
  });

  it('keeps the replay window and the commands-only install in the Discord endpoint guide', () => {
    const page = body('discord-bot-interactions-endpoint-serverless');
    expect(page).toContain('const MAX_AGE_SECONDS = 300;');
    expect(page).toContain('if (!Number.isFinite(age) || age > MAX_AGE_SECONDS) return false;');
    const prose = page.replace(/\s+/g, ' ');
    expect(prose).toContain(
      "refuses a request whose timestamp is more than 5 minutes from the server's clock"
    );
    expect(prose).toContain('give **Guild Install** that scope alone');
    expect(prose).toContain('a fresh `PING` woke the app from its snapshot and got `PONG`');
  });

  it('quotes Gregale idle timeouts and restore times in the scale-to-zero platforms page as published', () => {
    const plans = PLAN_CATALOG.plans;
    const [free, hobby, pro, scale] = plans;
    const minutes = (limit: string) => {
      const match = /^(\d+)m$/.exec(limit);
      if (!match) throw new Error(`unexpected idle timeout ${limit}`);
      return Number(match[1]);
    };
    const spell = (n: number) => `${n} minute${n === 1 ? '' : 's'}`;
    expect(free.idleTimeout).toBe(hobby.idleTimeout);
    const idle = plans.map((plan) => minutes(plan.idleTimeout));

    const cold = body('cold-start-times-by-language').replace(/\s+/g, ' ');
    const restores = [
      ...cold.matchAll(/\| [^|]+? \| [\d,]+ ms \| (\d+) ms \| \d+ ms \| \d+ ms \|/g),
    ].map(([, ms]) => Number(ms));
    expect(restores).toHaveLength(5);
    const restoreRange = `${Math.min(...restores)} to ${Math.max(...restores)} ms`;

    const page = body('which-hosting-platforms-scale-to-zero').replace(/\s+/g, ' ');
    expect(page).toContain(
      `parks after ${Math.min(...idle)} to ${Math.max(...idle)} minutes, by plan`
    );
    const headers = runtimeTimings.rows.map((row) => row.afterRestoreMs);
    const headerRange = `${Math.min(...headers)} to ${Math.max(...headers)} ms`;
    expect(page).toContain('the app resumes in about a millisecond');
    expect(page).toContain(
      `restore medians were ${restoreRange} and client header times were ${headerRange}`
    );
    expect(page).toContain(
      `default timeout is ${spell(minutes(free.idleTimeout))} on Free and Hobby, ` +
        `${spell(minutes(pro.idleTimeout))} on Pro and ${spell(minutes(scale.idleTimeout))} on Scale`
    );
    expect(page).toContain(`snapshot restore medians ranged from ${restoreRange}`);
    expect(page).toContain(`Median time to response headers ranged from ${headerRange}`);
    // The pause claim must match the scale-to-zero docs.
    const docs = sources['../../content/docs/scale-to-zero.md'].replace(/\s+/g, ' ');
    expect(docs).toContain(
      'About a second after its last request, with nothing in flight, Gregale pauses its VM in memory'
    );
    expect(docs).toContain('resumes it in about a millisecond');
  });

  it('grounds the 8 niche capability and AEO comparison articles in docs, research and OpenAPI', () => {
    const openapi = sources['../../api/openapi.yaml'];
    const realtimeDoc = sources['../../content/docs/realtime.md'];
    const roleDoc = sources['../../content/docs/postgres-migration-role-vs-app-role.md'];
    const customRolesDoc = sources['../../content/docs/postgres-custom-roles.md'];
    const sdksDoc = sources['../../content/docs/sdks.md'];
    const cliDoc = sources['../../content/docs/cli-command-tree.md'];
    const fastapiStudy = JSON.parse(
      sources['../../public/research/intermittent-fastapi-cost-2026-11-24/summary.json']
    ) as { burst_compute_reduction_percent: number };
    const costModel = JSON.parse(
      sources['../../public/research/paas-intermittent-api-cost-model-2026-11-25/summary.json']
    ) as {
      scenarios: {
        id: string;
        offers: Record<string, { billed_hours_per_app: string; gb_ram_hours: string }>;
      }[];
    };

    const ws = body('websocket-hibernation-fastly-fanout-pushpin-alternatives');
    expect(realtimeDoc).toContain('**Beta:**');
    expect(ws).toContain('Beta');
    expect(ws).toContain('`200`');
    expect(ws).toContain('`1,000`');
    expect(ws).toContain('`5,000`');

    const anubis = body('anubis-alternative-managed-proof-of-work-scale-to-zero');
    expect(anubis).toContain('403 challenge_required');
    expect(anubis).toContain('422 edge_feature_unavailable');
    expect(anubis).toContain('--challenge-difficulty');

    const timing = body('microvm-suspend-vs-pause-in-ram-fly-koyeb-unikraft');
    expect(fastapiStudy.burst_compute_reduction_percent.toFixed(2)).toBe('42.86');
    expect(timing).toContain('42.86%');
    const s24x7 = costModel.scenarios.find((s) => s.id === 'evenly_spaced_24x7_single_with_db')!;
    expect(timing).toContain(s24x7.offers.gregale_hobby.billed_hours_per_app);
    expect(timing).toContain(s24x7.offers.gregale_hobby.gb_ram_hours);

    const pgRole = body('postgres-separate-migration-role-vs-app-role');
    expect(roleDoc).toContain('MIGRATION_DATABASE_URL');
    expect(roleDoc).toContain('42501');
    expect(customRolesDoc).toContain('postgres_bypass_rls_conflict');
    expect(pgRole).toContain('SQLSTATE 42501');
    expect(pgRole).toContain('MIGRATION_DATABASE_URL');
    expect(pgRole).toContain('postgres_bypass_rls_conflict');

    const excl = body('distributed-lock-without-redis-exclusive-operations');
    expect(openapi).toContain('/v1/account/operation-policies:');
    expect(openapi).toContain('/v1/account/operation-trigger-bindings/{source}/{id}:');
    expect(cliDoc).toContain('gregale job lock-policy set');
    expect(excl).toContain('gregale job lock-policy set');
    expect(excl).toContain('join_existing');
    expect(excl).toContain('equivalence_key');

    const flags = body('built-in-feature-flags-without-launchdarkly');
    expect(openapi).toContain('/v1/projects/{slug}/environments/{environment}/flags:');
    expect(sdksDoc).toContain('published on npm, PyPI and the Go module proxy');
    expect(flags).toContain("An app deployed alone can't read flags");
    expect(flags).toContain('expected_version');
    expect(flags).toContain('SDKs are on npm, PyPI and the Go module proxy');

    const tenants = body('multi-tenant-saas-customer-onboarding-and-offboarding');
    expect(openapi).toContain('/v1/account/platform-tenants/apply:');
    expect(openapi).toContain('/v1/account/platform-tenants/{id}/offboarding-plan/apply:');
    expect(openapi).toContain('FAAS_TENANT_SURFACES_ENABLED');
    expect(tenants).toContain('expected_plan_hash');
    expect(tenants).toContain('FAAS_TENANT_SURFACES_ENABLED');

    const audit = body('immutable-paas-audit-log-ai-coding-agents');
    expect(openapi).toContain('/v1/audit-events:');
    expect(openapi).toContain('/v1/audit-log:');
    expect(openapi).toContain('/v1/apps/{slug}/audit/requests:');
    expect(cliDoc).toContain('gregale audit');
    expect(audit).toContain('/v1/audit-log');
    expect(audit).toContain('/v1/apps/{slug}/audit/requests');
  });

  it('ties the Heroku Postgres 15 EOL guide to the changelog dates, PGBackups limits and its production run', () => {
    const page = body('heroku-postgres-15-eol-migration-guide');
    const hobby = PLAN_CATALOG.plans.find((plan) => plan.name === 'Hobby')!;

    expect(page).toContain('January 28, 2027');
    expect(page).toContain('February 28, 2027');
    expect(page).toContain('February 19, 2027');
    expect(page).toContain('20 GB');
    expect(page).toContain('60 minutes');
    expect(page).toContain(`Hobby (\`${formatPlanPrice(hobby.monthly)}\`/mo`);
    expect(page).toContain('241 MB');
    expect(page).toContain('39,915,512');
    expect(page).toContain('13.2 seconds');
    expect(page).toContain('13.2s');
  });

  it('grounds the 8 competitor, deprecation and MCP error articles in docs and vendor facts', () => {
    const mcpDoc = sources['../../content/docs/mcp-hosting.md'];
    const compatDoc = withGuides('container-compatibility');

    const pusher = body('pusher-ably-alternatives-websockets-scale-to-zero');
    expect(pusher).toContain('$49');
    expect(pusher).toContain('200,000');
    expect(pusher).toContain('$29');
    expect(pusher).toContain('500');
    expect(pusher).toContain('1,000');
    expect(pusher).toContain('5,000');

    const dokploy = body('dokploy-alternatives');
    expect(dokploy).toContain('$4.50');

    const modal = body('modal-alternatives');
    expect(modal).toContain('$30');
    expect(modal).toContain('No GPUs');

    const aca = body('azure-container-apps-alternatives');
    expect(aca).toContain('180,000');
    expect(aca).toContain('360,000');
    expect(aca).toContain('minReplicas: 0');

    const deno = body('deno-deploy-shutdown-april-2027-alternatives');
    expect(compatDoc).toContain('Bun and Deno');
    expect(deno).toContain('April 2027');
    expect(deno).toContain('crypto.randomUUID');
    expect(deno).toContain('no native Deno buildpack');

    const cors = body('mcp-streamable-http-cors-session-id-error');
    expect(mcpDoc).toContain('allowed_origins');
    expect(cors).toContain('allowed_origins');
    expect(cors).toContain('Mcp-Session-Id');

    const oauth = body('mcp-oauth-401-unauthorized-protected-resource-metadata');
    expect(mcpDoc).toContain('Bearer realm="apps"');
    expect(mcpDoc).toContain('403 tool_access_denied');
    expect(oauth).toContain('Bearer realm="apps"');
    expect(oauth).toContain('403 tool_access_denied');

    const timeout = body('mcp-tools-list-timeout-schema-drift-deploy');
    expect(mcpDoc).toContain('request_budget_exceeded');
    expect(mcpDoc).toContain('gregale mcp server lock');
    expect(mcpDoc).toContain('mcp_readiness_unhealthy');
    expect(timeout).toContain('request_budget_exceeded');
    expect(timeout).toContain('gregale mcp server lock');
    expect(timeout).toContain('mcp_readiness_unhealthy');
  });
});
