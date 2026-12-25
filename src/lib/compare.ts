import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';
import type { FaqEntry } from './faq.ts';
import { comparisonPageTitle } from './collection-meta.ts';

export { comparisonPageTitle };

/**
 * Comparison pages: /vs/<slug>.
 *
 * Plain TypeScript for the same reason as `faq.ts`: the page renders it and
 * `scripts/prerender.mjs` reads it with plain Node, for the route list and the
 * FAQ structured data. Nothing here may import JSX or a `?raw` module.
 *
 * Rules for this copy:
 * - Every Gregale figure is computed from the generated plan catalog, never
 *   typed, so a price change updates every page.
 * - Every competitor figure comes from that competitor's own pricing page or
 *   docs, listed in `sources`. Re-check the whole page before setting its
 *   `checkedOn` date. Third-party summaries are not a source.
 * - Each page says where the competitor is the better choice. A comparison
 *   that only flatters Gregale is not believed, and it is not true.
 */

/** Original publication and default review date for the comparison series. */
export const COMPARISONS_CHECKED = '2026-11-26';

interface Catalog {
  currency: string;
  overagePerGbHour: number;
  plans: CatalogPlan[];
}

export interface ComparisonRow {
  topic: string;
  gregale: string;
  them: string;
}

export interface Comparison {
  slug: string;
  competitor: string;
  checkedOn?: string;
  /** Meta description and the line under the heading. */
  summary: string;
  rows: ComparisonRow[];
  /** Where the competitor is the better fit. */
  theyFit: string[];
  /** Where Gregale is the better fit. */
  gregaleFits: string[];
  /** Docs slug for moving an app over. */
  migrateDoc: string;
  migrateLabel: string;
  /**
   * Three to five answer articles for someone weighing this competitor; the
   * page links these instead of every article, so each /vs page stays its own.
   */
  articles: string[];
  faq: FaqEntry[];
  sources: { label: string; url: string }[];
}

const HOURS_PER_MONTH = 730;

function gregaleFacts(catalog: Catalog) {
  const usd = (amount: number) => formatCatalogPrice(amount, catalog.currency);
  const [free, ...paid] = catalog.plans;
  const hobby = paid.reduce((low, plan) => (plan.monthly < low.monthly ? plan : low), paid[0]);
  // Billing counts the plan's memory plus 8 MB for each running instance.
  const gb = (hobby.ramMb + 8) / 1024;
  // An app of the lowest paid plan's size, awake all month.
  const alwaysOnGbHours = gb * HOURS_PER_MONTH;
  const alwaysOnCost =
    hobby.monthly + Math.max(0, alwaysOnGbHours - hobby.includedGbHours) * catalog.overagePerGbHour;
  // The same app awake about eight hours a day.
  const partTimeGbHours = Math.round(gb * 8 * (HOURS_PER_MONTH / 24));
  const apps = (n: number) => `${n} ${n === 1 ? 'app' : 'apps'}`;
  return {
    usd,
    hobby,
    hobbyRam: `${hobby.ramMb} MB`,
    alwaysOn: usd(Math.round(alwaysOnCost * 100) / 100),
    partTimeGbHours,
    partTimeFits: partTimeGbHours <= hobby.includedGbHours,
    rows: {
      free:
        `Gregale ${free.name}: ${usd(free.monthly)}, ${apps(free.deployedApps)} with ${free.ramMb} MB and ` +
        `${free.includedGbHours} GB-RAM-hours a month. It stops at the allowance rather than billing you.`,
      paid:
        `Gregale ${hobby.name}: ${usd(hobby.monthly)} a month for ${apps(hobby.deployedApps)} with ` +
        `${hobby.ramMb} MB each and ${hobby.includedGbHours} GB-RAM-hours included.`,
      billing:
        `By memory and time (GB-RAM-hours), CPU included, and only while an instance is ` +
        `running: paused and parked time is not billed. Beyond a Gregale plan's allowance, ` +
        `${usd(catalog.overagePerGbHour)} per GB-RAM-hour, up to a spend cap you set.`,
      idle:
        'About a second after its last request, an idle app pauses and stops being billed; the ' +
        'next request resumes it in milliseconds. If it stays quiet, it parks to a snapshot on ' +
        'disk, by default within 10 minutes and sooner when the node needs the memory. An ' +
        'app doing background work keeps running, and billed, while it works. On every plan.',
      isolation: 'A Firecracker microVM per instance.',
      postgres: `Managed PostgreSQL on ${hobby.name} and above, bound to the app as DATABASE_URL.`,
      previews: 'A preview environment per open pull request, on every plan including Free.',
      disk: 'No durable local disk. Keep state in managed PostgreSQL or object storage.',
      regions: 'One region today: Beauharnois, Canada.',
      releases:
        'Every production release of a live app climbs a ladder: 1%, then 10%, 50% and 100% ' +
        'of real traffic, advancing only while the new version shows no errors, OOM kills or ' +
        'restarts, and rolling back on its own if it starts returning 5xx. On by default, on ' +
        'every plan; a typical release reaches 100% in 3 to 5 minutes.',
    },
  };
}

export function comparisons(catalog: Catalog): Comparison[] {
  const g = gregaleFacts(catalog);
  const costAnswer = (them: string) =>
    `On Gregale, one ${g.hobbyRam} app that serves for about eight hours a day uses around ` +
    `${g.partTimeGbHours} GB-RAM-hours a month, which ` +
    (g.partTimeFits
      ? `fits inside ${g.hobby.name}'s ${g.usd(g.hobby.monthly)} plan. `
      : `goes beyond ${g.hobby.name}'s allowance. `) +
    `The same app serving around the clock costs about ${g.alwaysOn}. Gregale stops billing ` +
    `about a second after a request ends, so the bill follows the time your app spends ` +
    `answering. ${them}`;

  return [
    {
      slug: 'heroku',
      competitor: 'Heroku',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Heroku: pricing, idle apps, safe releases, databases and previews compared, ' +
        'and how to move a Heroku app without code changes.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'No free plan. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Heroku Basic dyno: $7 a month, 0.5 GB, always on. Eco is $5 a month, for personal accounts only.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'A monthly price per dyno. Each web and worker process is its own dyno.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Eco dynos sleep after 30 minutes. Basic and larger dynos run all the time.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Preboot (Standard and Performance dynos) starts the new dynos before stopping the old ones. Rolling back is a manual command.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Heroku Postgres, from $5 a month (Essential-0, 1 GB).',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Review apps, with Heroku Pipelines. Their dynos and add-ons bill like normal apps while they exist.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Dynos are managed containers. Private Spaces add network isolation.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'United States and Europe on the Common Runtime; Private Spaces add ten regions.',
        },
      ],
      theyFit: [
        'You depend on Heroku add-ons, or on Shield dynos for compliance such as PCI.',
        'You need to choose between several regions or run in an isolated private network.',
        'Your app is busy around the clock, where a $7 Basic dyno costs less than paying by the hour.',
        'You want a managed Postgres for $5 a month without a bigger plan.',
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want a free plan to start, or apps that cost nothing while nobody is using them.',
        'You run several small APIs or services that are idle much of the day.',
        'You want a preview environment for every pull request without extra setup.',
      ],
      migrateDoc: 'migrate-from-heroku',
      migrateLabel: 'Migrate from Heroku',
      articles: [
        'scale-to-zero-without-cold-starts',
        'canary-deploys',
        'deploy-rails-postgres',
        'is-heroku-free',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Heroku?',
          answer: costAnswer(
            'A Heroku Basic dyno with 0.5 GB is $7 a month and always on, so Heroku costs less for ' +
              'one app that never idles. Its smallest Postgres adds $5 a month; Gregale Hobby includes ' +
              'a database.'
          ),
        },
        {
          question: 'Can I move a Heroku app without changing code?',
          answer:
            'Usually, yes. Gregale reads the same Procfile, including its release command, builds ' +
            'Node, Python and Go from source without a Dockerfile, and takes config vars as ' +
            'environment variables and secrets. Heroku Scheduler jobs become crons and worker ' +
            'dynos become background services.',
        },
        {
          question: 'Does Gregale have a free plan like Heroku used to?',
          answer:
            `Yes. ${g.rows.free} Heroku's lowest price is the $5 Eco plan, which sleeps after ` +
            '30 minutes.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own, so most ' +
            'users never see the bad release. ' +
            'On Heroku, a release replaces the running dynos and you roll back with heroku releases:rollback.',
        },
      ],
      sources: [
        { label: 'Heroku pricing', url: 'https://www.heroku.com/pricing/' },
        { label: 'Heroku regions', url: 'https://devcenter.heroku.com/articles/regions' },
        { label: 'Heroku Preboot', url: 'https://devcenter.heroku.com/articles/preboot' },
        {
          label: 'Heroku review apps',
          url: 'https://devcenter.heroku.com/articles/github-integration-review-apps',
        },
      ],
    },
    {
      slug: 'render',
      competitor: 'Render',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Render: free tier spin-down, instance pricing, safe releases and databases ' +
        'compared, and how to move a Render web service.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Free web services (512 MB) spin down after 15 minutes without traffic and take about ' +
            'a minute to spin back up. 750 free instance hours a month per workspace.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Render Starter instance: $7 a month, 512 MB and 0.5 CPU, always on.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'A Render workspace plan (Hobby $0, Pro $25 a month) plus a monthly price per instance.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Only Free web services spin down. Paid instances run all the time.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Zero-downtime deploys, except for services with a persistent disk: the new instance takes all traffic once it is healthy. Rolling back is manual.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Render Postgres, from $6 a month for 256 MB. Free databases expire 30 days after they are created.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Preview environments for pull requests, on the Pro workspace plan ($25 a month) and higher.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Render persistent disks on paid services, $0.25 per GB a month.',
        },
        {
          topic: 'Static sites',
          gregale: 'Not a focus: Gregale runs APIs, services and background work.',
          them: 'Free static sites.',
        },
      ],
      theyFit: [
        'You need a persistent disk attached to a service.',
        'You host static sites alongside your services.',
        'Your service is busy around the clock, where a $7 Starter instance costs less.',
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want paid apps to park when idle too, not only free ones.',
        'You want an idle app to wake from a snapshot instead of starting a fresh process.',
        'You run several small APIs and want them on one plan with a spend cap.',
      ],
      migrateDoc: 'migrate-from-render',
      migrateLabel: 'Migrate from Render',
      articles: [
        'show-waking-up-page-during-cold-start',
        'fastapi-background-jobs-postgres',
        'preview-environments',
        'host-streamlit-app-without-sleeping',
        'does-render-free-tier-sleep',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Render?',
          answer: costAnswer(
            'A Render Starter instance with 512 MB is $7 a month and always on, so Render costs less ' +
              'for one app that never idles. Its smallest paid Postgres adds $6 a month; Gregale Hobby ' +
              'includes a database.'
          ),
        },
        {
          question: 'Can I move a Render web service without changing code?',
          answer:
            'Usually, yes. Both build from source or a Dockerfile, set PORT and pass configuration ' +
            'as environment variables. Gregale does not read render.yaml: its settings map to ' +
            'gregale.yaml, and the pre-deploy command becomes a release command.',
        },
        {
          question: 'Do Gregale apps spin down like Render free services?',
          answer:
            'Yes, and much sooner: on every plan, an idle app pauses about a second after its ' +
            'last request and stops being billed, then resumes in milliseconds. Render free ' +
            'services wait 15 minutes and take about a minute to spin back up. A Gregale app that ' +
            'stays quiet parks to a snapshot of its running state, by default within 10 minutes, ' +
            'instead of shutting down.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own, so most ' +
            'users never see the bad release. ' +
            'On Render, the new instance takes all traffic once it is healthy, and you roll back from the dashboard.',
        },
      ],
      sources: [
        { label: 'Render pricing', url: 'https://render.com/pricing' },
        { label: 'Render free instances', url: 'https://render.com/docs/free' },
        { label: 'Render deploys', url: 'https://render.com/docs/deploys' },
        {
          label: 'Render preview environments',
          url: 'https://render.com/docs/preview-environments',
        },
      ],
    },
    {
      slug: 'railway',
      competitor: 'Railway',
      checkedOn: '2026-12-25',
      summary: `Railway Hobby includes $5 of usage. Gregale ${g.hobby.name} costs ${g.usd(g.hobby.monthly)} a month and includes managed Postgres. Compare compute, idle time and rollbacks.`,
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Railway Free: $0 with $5 of usage a month. Services sleep after 5 to 10 minutes without outbound ' +
            'traffic. Up to 1 vCPU and 0.5 GB per service.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Railway Hobby costs $5 a month with $5 of usage included. At $8 of usage, the total is $8 before tax.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Railway bills measured usage by the minute: memory $10 per GB a month, CPU $20 per vCPU a month, egress $0.05 per GB.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Free services sleep when idle. Other services run, and bill, all the time unless you turn on ' +
            'the Serverless setting, which sleeps a service 5 to 10 minutes after its last outbound ' +
            'traffic. An active database connection can keep the service awake.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'With a health check configured, traffic switches after the endpoint returns a 2xx response. You can roll back from the dashboard.',
        },
        {
          topic: 'Databases',
          gregale: g.rows.postgres,
          them: 'Templates for PostgreSQL, Redis, MySQL and MongoDB, which Railway maintains. Database compute and volume storage count toward usage.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Railway volumes, $0.15 per GB a month.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Four: California, Virginia, Amsterdam and Singapore. The Free plan has no region choice.',
        },
      ],
      theyFit: [
        'Your app runs all day: Railway charges less per GB of memory for a process that never stops.',
        'You want MySQL or MongoDB alongside Postgres in one click.',
        'You need a volume for files that survive restarts.',
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'Your apps are idle much of the day, and you only want to pay while they serve.',
        'You want CPU included in the memory price instead of metered separately.',
        'You want a monthly allowance with a hard spend cap instead of open-ended usage.',
      ],
      migrateDoc: 'migrate-from-railway',
      migrateLabel: 'Migrate from Railway',
      articles: [
        'railway-json-config-as-code-deprecated',
        'nixpacks-deprecated-move-to-railpack',
        'rate-limit-api-per-ip-without-code',
        'hard-cloud-spend-caps',
        'nodejs-api-and-worker',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Railway?',
          answer:
            `For a single service using $3 of resources a month, Railway Hobby costs $5 and Gregale ${g.hobby.name} starts at ${g.usd(g.hobby.monthly)}. ` +
            `For an app with a database, add the memory, CPU and volume charges for both services on Railway. Gregale ${g.hobby.name} includes managed PostgreSQL and ${g.hobby.includedGbHours} GB-RAM-hours for apps. Check the database allowance separately.`,
        },
        {
          question: 'Can I move a Railway service to Gregale?',
          answer:
            'Usually without code changes. Gregale builds Node, Python and Go from source, or ' +
            'uses your Dockerfile, reads the start command in a railpack.json, and takes ' +
            'configuration as environment variables and secrets. The pre-deploy command becomes ' +
            'a release command; move the database with pg_dump.',
        },
        {
          question: 'Do Gregale apps sleep like Railway free services?',
          answer:
            'An idle HTTP app can pause about a second after the last request on any Gregale plan. Paused time uses no billable compute. Background work can keep an app active. ' +
            'Railway Free services sleep after 5 to 10 minutes without outbound traffic. On paid plans, enable Serverless and redeploy for the setting to take effect.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own, so most ' +
            'users never see the bad release. ' +
            'On Railway, the new deployment takes over once it is healthy, and you roll back from the dashboard.',
        },
      ],
      sources: [
        { label: 'Railway pricing', url: 'https://railway.com/pricing' },
        { label: 'Railway plans', url: 'https://docs.railway.com/pricing/plans' },
        { label: 'Railway Free plan', url: 'https://docs.railway.com/pricing/free-plan' },
        { label: 'Railway Serverless', url: 'https://docs.railway.com/reference/app-sleeping' },
        { label: 'Railway databases', url: 'https://docs.railway.com/databases' },
        {
          label: 'Railway health checks',
          url: 'https://docs.railway.com/deployments/healthchecks',
        },
        {
          label: 'Railway rollbacks',
          url: 'https://docs.railway.com/deployments/deployment-actions',
        },
      ],
    },
    {
      slug: 'fly',
      competitor: 'Fly.io',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Fly.io: free plan, Machine pricing, auto-stop and canary releases compared, and ' +
        'what moving an app to Gregale involves.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Fly.io Free plan: $5 of usage every month once you add a card, up to 3 Machines. ' +
            'Without a card, $1 of credit that lasts 7 days.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Fly.io Developer plan: no monthly fee, you pay for what you use. A shared-cpu-1x Machine ' +
            'is $2.19 a month with 256 MB, $3.69 with 512 MB or $6.70 with 1 GB.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them:
            'Fly.io bills by the second while a Machine runs. A stopped Machine bills only its root ' +
            'filesystem, $0.15 per GB a month.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Machines can stop or suspend after several idle minutes and start again on the next ' +
            'request: about 2 seconds or more from stopped, a few hundred milliseconds from suspended.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Rolling by default; you can choose canary (one new Machine is health-checked, then a rolling restart) or blue-green.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Firecracker microVMs (Machines).',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Managed Postgres: Developer at $4 a month with storage included, which the Free plan covers; Basic from $38 a month plus storage.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Fly.io volumes, $0.15 per GB a month.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them:
            'Six that stay: Ashburn, San Jose, London, Frankfurt, Tokyo and Singapore. Fly.io is ' +
            'closing its other regions in 2027 and moving their apps to these.',
        },
      ],
      theyFit: [
        'You want to run in several regions across North America, Europe and Asia.',
        'You want low-level control of each Machine, its size and its volumes.',
        'Your app runs all day: Fly charges less per GB of memory for an always-on Machine.',
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want to deploy from source without writing infrastructure configuration.',
        'You want preview environments, crons and background services built in.',
        'You want a monthly allowance with a hard spend cap.',
      ],
      migrateDoc: 'migrate-from-fly',
      migrateLabel: 'Migrate from Fly.io',
      articles: [
        'microvm-isolation',
        'deploy-docker-compose-app-to-production',
        'websockets-sse-scale-to-zero',
        'chained-cold-starts-wake-services-together',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Fly.io?',
          answer: costAnswer(
            'A Fly.io shared-cpu-1x Machine is $3.69 a month with 512 MB, so Fly.io costs less for ' +
              'an app that never idles. Its smallest Managed Postgres adds $4 a month; Gregale Hobby ' +
              'includes a database.'
          ),
        },
        {
          question: 'Can I move a Fly.io app to Gregale?',
          answer:
            'Usually. If your app builds from a Dockerfile, Gregale can run that image, and the ' +
            'fly.toml settings map to gregale.yaml: release_command becomes a release command and ' +
            'the health check path becomes hosting.health. Apps that rely on a volume need their files ' +
            'moved to managed PostgreSQL or object storage, because Gregale instances have no ' +
            'durable local disk.',
        },
        {
          question: 'Do both use Firecracker?',
          answer:
            'Yes. Both run each instance in a Firecracker microVM. Gregale manages the instances ' +
            'for you and parks idle apps automatically.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own, so most ' +
            'users never see the bad release. ' +
            'On Fly.io, a canary deploy health-checks one new Machine and then replaces the rest; there is no step-by-step traffic shift.',
        },
      ],
      sources: [
        { label: 'Fly.io pricing', url: 'https://fly.io/pricing/' },
        { label: 'Fly.io resource pricing', url: 'https://fly.io/docs/about/pricing/' },
        { label: 'Fly.io Free plan', url: 'https://fly.io/docs/about/free-plan/' },
        { label: 'Fly.io regions', url: 'https://fly.io/docs/reference/regions/' },
        { label: 'Fly.io Managed Postgres', url: 'https://fly.io/docs/mpg/' },
        {
          label: 'Fly.io autostop',
          url: 'https://fly.io/docs/launch/autostop-autostart/',
        },
        { label: 'Fly.io deploys', url: 'https://fly.io/docs/launch/deploy/' },
      ],
    },
    {
      slug: 'cloud-run',
      competitor: 'Google Cloud Run',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Google Cloud Run: request-based pricing, cold starts, automatic canary ' +
        'rollbacks, managed PostgreSQL and preview environments compared.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            '180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month in ' +
            'Tier 1 regions (with a Google Cloud billing account attached).',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Pay per use: $0.00002400 per vCPU-second, $0.00000250 per GiB-second and ' +
            '$0.40 per million requests in Tier 1 regions.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them:
            'Request-based billing charges while starting, shutting down or handling a request ' +
            '(rounded to 100 ms); instance-based billing charges for the whole lifetime.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Scales to zero after traffic stops and shuts down the container; minimum warm ' +
            'instances stay billed continuously.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'Revisions shift 100% by default; manual traffic splitting is built in, while ' +
            'automated canary phases and rollbacks require Google Cloud Deploy.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'gVisor in the first-generation environment, a microVM in the second. Google adds a hardware-backed layer to both.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them:
            'Not bundled. Connect Cloud SQL, which bills per hour for the instance, and set up the ' +
            'connection and IAM yourself.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Revision tags give tagged URLs; per-PR databases and teardown must be wired in CI.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Ephemeral in-memory disk (counts toward instance RAM) or Cloud Storage FUSE.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Dozens of Google Cloud regions worldwide with global Cloud Load Balancing.',
        },
      ],
      theyFit: [
        'Your backend already uses BigQuery, Pub/Sub, Cloud SQL or Google Cloud IAM inside a GCP VPC.',
        'You need multi-region Google Cloud placement or hundreds of auto-scaled containers.',
        'Your request volume stays inside Cloud Run’s monthly free allowance.',
      ],
      gregaleFits: [
        'You want managed PostgreSQL, PR previews, crons and custom domains in one CLI without assembling GCP IAM, Cloud SQL and load balancers.',
        'You want automatic percentage canary rollouts that roll back on 5xx errors without setting up Cloud Deploy.',
        'You want predictable monthly allowances, a hard spend cap and scoped keys for AI coding agents.',
      ],
      migrateDoc: 'migrate-from-cloud-run',
      migrateLabel: 'Migrate from Google Cloud Run',
      articles: [
        'deploy-docker-container-scale-to-zero-no-rewrite',
        'static-egress-ip-scale-to-zero',
        'synthetic-uptime-checks-scale-to-zero',
        'zero-secret-outbound-api-relay',
        'cloud-run-timeout-limit',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Google Cloud Run?',
          answer: costAnswer(
            'Cloud Run can cost nothing while light traffic stays inside its monthly free amounts. ' +
              'A minimum instance or a Cloud SQL database adds charges that run all month.'
          ),
        },
        {
          question: 'Can I move a Google Cloud Run service to Gregale?',
          answer:
            'Yes. Any Dockerfile or standard HTTP server listening on PORT deploys directly with ' +
            '`gregale deploy`. Replace Secret Manager mounts with environment variables and bind ' +
            'bundled managed PostgreSQL via DATABASE_URL.',
        },
        {
          question: 'Does Google Cloud Run include managed Postgres or PR previews?',
          answer:
            'No. Cloud SQL is a separate paid Google Cloud service that you connect over a Cloud SQL ' +
            'proxy or VPC connector, and full PR preview environments require your own CI workflow.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own. ' +
            'On Cloud Run, you split traffic manually across revisions or wire Cloud Deploy for automated rollbacks.',
        },
      ],
      sources: [
        { label: 'Google Cloud Run pricing', url: 'https://cloud.google.com/run/pricing' },
        {
          label: 'Cloud Run traffic migration',
          url: 'https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration',
        },
        {
          label: 'Cloud Run execution environments',
          url: 'https://docs.cloud.google.com/run/docs/about-execution-environments',
        },
      ],
    },
    {
      slug: 'vercel',
      competitor: 'Vercel',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Vercel for backends: what each bills, how long a request may run, WebSockets, ' +
        'daemons, Postgres and gradual releases, and how to move an app.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Vercel Hobby is $0 (non-commercial) with 4 Active CPU hours, 360 GB-hours of ' +
            'Provisioned Memory and 1 million invocations a month.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Vercel Pro is $20 a month with 1 developer seat and $20 of usage credit. Each extra developer seat is $20; viewer seats are free.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them:
            'Active CPU while your code runs, from $0.128 an hour, and Provisioned Memory while requests ' +
            'are in flight, from $0.0106 per GB-hour, plus $0.60 per million invocations after the ' +
            'included amounts.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Functions scale to zero, and memory is billed until the last request in flight finishes. ' +
            'Daemons, in public beta, run all the time and bill memory for every hour they run.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'A new deploy goes live at once, with instant manual rollback. Rolling Releases shift traffic ' +
            'in stages you configure, for one project on Pro and custom limits on Enterprise.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Function instances on Fluid compute; several requests can share one instance.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Third-party databases installed via Vercel Marketplace integrations.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Unique preview URL created automatically for every Git branch and pull request.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'A writable /tmp of up to 500 MB that lives as long as the instance; Vercel Blob for files.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'A global CDN, with functions in one region on Hobby and several on Pro.',
        },
        {
          topic: 'WebSockets',
          gregale:
            'On Hobby and above, served by your app or held by managed realtime endpoints (beta).',
          them: 'On every plan. A connection closes when its function reaches the maximum duration, so clients must reconnect.',
        },
        {
          topic: 'Longest request',
          gregale: 'Up to 30 seconds on Free, 1 minute on Hobby, 5 on Pro and 15 on Scale.',
          them: '300 seconds on Hobby; up to 800 on Pro, or 1,800 in beta.',
        },
      ],
      theyFit: [
        'Your app is Next.js or mostly frontend, with edge caching, ISR and image optimization.',
        'Your team collaborates around Vercel toolbar comments on every frontend PR URL.',
        'A single request needs several minutes: Vercel allows 300 seconds on its free plan.',
        'You want a generous free plan for a personal project.',
      ],
      gregaleFits: [
        'You run a whole backend, such as an API with background work, crons and an MCP server, as normal processes instead of functions.',
        'You want managed PostgreSQL included in the plan instead of added from a marketplace.',
        'You want every release to reach real traffic gradually and roll itself back if it fails, on every project.',
        'Your team has several developers and you would rather pay per plan than $20 a month per seat.',
      ],
      migrateDoc: 'migrate-from-vercel',
      migrateLabel: 'Migrate from Vercel',
      articles: [
        'host-nextjs-postgres-outside-vercel',
        'durable-code-workflows-scale-to-zero',
        'scale-to-zero-cron-jobs-event-triggers',
        'add-security-headers-hsts-csp-without-code',
        'fix-vercel-function-payload-too-large',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Vercel?',
          answer: costAnswer(
            'Vercel Hobby is free for non-commercial use. Vercel Pro is $20 a month with $20 of usage ' +
              'credit, bills function CPU and memory only while requests run, and adds $20 for each ' +
              'extra developer seat.'
          ),
        },
        {
          question: 'Can I move a Next.js or backend app from Vercel to Gregale?',
          answer:
            'Yes. Next.js apps configured for standalone server output and any Node or Python ' +
            'API deploy with `gregale deploy`, with managed PostgreSQL and background workers in ' +
            'the same project.',
        },
        {
          question: 'Why run a backend on Gregale instead of Vercel functions?',
          answer:
            'To run it as one normal server with its database. A Gregale app is a long-lived process in ' +
            'its own Firecracker microVM, with crons, background work and managed PostgreSQL on the ' +
            'same plan. Vercel can now do more of this too: WebSockets work on every plan until the ' +
            'function reaches its maximum duration, and Daemons run workers all the time, in public beta.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and only moves up while the new version is answering cleanly. If it starts ' +
            'returning 5xx errors, it rolls back to the previous version on its own. ' +
            'On Vercel, you trigger an instant rollback manually unless you configure Rolling Releases on Pro or Enterprise.',
        },
      ],
      sources: [
        { label: 'Vercel pricing', url: 'https://vercel.com/pricing' },
        { label: 'Vercel Fluid Compute', url: 'https://vercel.com/docs/fluid-compute' },
        {
          label: 'Vercel function limits',
          url: 'https://vercel.com/docs/functions/limitations',
        },
        {
          label: 'Vercel function pricing',
          url: 'https://vercel.com/docs/functions/usage-and-pricing',
        },
        { label: 'Vercel WebSockets', url: 'https://vercel.com/docs/functions/websockets' },
        { label: 'Vercel Daemons', url: 'https://vercel.com/docs/daemons' },
        { label: 'Vercel Rolling Releases', url: 'https://vercel.com/docs/rolling-releases' },
      ],
    },
    {
      slug: 'koyeb',
      competitor: 'Koyeb',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Koyeb: what new accounts pay since the free plan closed, how fast idle apps stop ' +
        'billing and wake, Postgres, regions and gradual releases compared.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'None for new organizations since February 2026: they must subscribe to Pro. An ' +
            'organization can still run 1 Free web service (0.1 vCPU, 512 MB, sleeps after an hour ' +
            'without traffic) and 1 free Postgres (5 compute hours a month, 1 GB).',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Koyeb Pro: $29 a month including $10 of compute, required for new organizations. ' +
            'Instances from Eco Nano at $1.61 a month (0.1 vCPU, 256 MB) or Eco Micro at $2.68 ' +
            'a month (0.25 vCPU, 512 MB).',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them:
            'By the second while an instance or a serverless Postgres database runs, on top of the ' +
            'plan fee: $29 a month for Pro or $299 for Scale.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Standard instances sleep after 5 idle minutes by default. Waking takes 1 to 5 seconds from ' +
            'Deep Sleep, or about 200 ms from Light Sleep. Both are in public preview.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Immutable versions with health checks; deployments roll back manually.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Firecracker microVMs on bare-metal servers.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them:
            'Serverless Postgres that scales to zero: Small (0.25 vCPU, 1 GB) is $0.04 an hour, $29.76 ' +
            'a month if it never sleeps, plus $0.50 per GB of storage.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Git-driven deployments per branch/service; preview workflows require extra setup.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Ephemeral local SSD; persistent NVMe volumes and snapshots available on Koyeb Pro.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Frankfurt, Paris, Washington, D.C., Singapore, Tokyo and AWS N. Virginia; San Francisco in preview.',
        },
      ],
      theyFit: [
        'You need several regions or serverless GPU instances.',
        'You need a persistent volume attached to a service.',
        'You already have a Koyeb organization on the Starter plan, which Koyeb says keeps working.',
      ],
      gregaleFits: [
        'You are a new customer and want to start free, or pay $10 a month with a managed Postgres included, instead of $29.',
        'You want idle apps to stop billing about a second after a request instead of after 5 minutes.',
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want a preview environment for every pull request, on the free plan too.',
      ],
      migrateDoc: 'migrate-from-koyeb',
      migrateLabel: 'Migrate from Koyeb',
      articles: [
        'koyeb-mistral-starter-plan-removed',
        'what-breaks-when-app-scales-to-zero',
        'durable-inbound-webhooks-scale-to-zero',
        'host-python-fastmcp-server',
        'shadow-test-release-traffic-mirroring',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Koyeb?',
          answer: costAnswer(
            'New Koyeb organizations pay $29 a month for Pro, which includes $10 of compute. A Koyeb ' +
              'Small Postgres that never sleeps is $29.76 a month; Gregale Hobby includes a database.'
          ),
        },
        {
          question: 'Do both Gregale and Koyeb use Firecracker?',
          answer:
            'Yes. Both isolate instances in Firecracker microVMs. Koyeb offers multiple regions ' +
            'and GPU instances; Gregale has one region and no GPUs, stops billing about a second after ' +
            'a request, and includes Postgres and automatic rollbacks in its paid plans.',
        },
        {
          question: 'Can I move a Koyeb app to Gregale?',
          answer:
            'Yes. Standard Dockerfiles and Git-built Node, Python or Go apps listening on PORT ' +
            'deploy via `gregale deploy` with environment variables and `DATABASE_URL` preserved.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and rolls back on its own if 5xx errors spike. On Koyeb, you manually ' +
            'trigger a rollback to an earlier immutable deployment version.',
        },
      ],
      sources: [
        { label: 'Koyeb pricing', url: 'https://www.koyeb.com/pricing' },
        {
          label: 'Koyeb scale-to-zero',
          url: 'https://www.koyeb.com/docs/run-and-scale/scale-to-zero',
        },
        { label: 'Koyeb managed Postgres', url: 'https://www.koyeb.com/docs/databases' },
        { label: 'Koyeb instances', url: 'https://www.koyeb.com/docs/reference/instances' },
        { label: 'Koyeb regions', url: 'https://www.koyeb.com/docs/reference/regions' },
      ],
    },
    {
      slug: 'northflank',
      competitor: 'Northflank',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Northflank: what an always-on or idle app costs, running in your own cloud, ' +
        'regions, databases, previews and gradual releases compared.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Northflank Sandbox: $0 for 2 services, 2 jobs and 1 database that never sleep. It needs a ' +
            'payment method on file, and allows 1 cluster in your own cloud.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Pay as you go, no monthly fee: $0.01667 per vCPU-hour and $0.00833 per GB-hour. A 0.5 vCPU ' +
            'service with 1 GB is $12 a month, 1 vCPU with 2 GB is $24.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them:
            'CPU and memory by the second while containers run, plus about $0.12 per GiB a month for ' +
            'persistent disk and $0.06 per GB of egress. No seat fees.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them:
            'Containers run and bill all the time unless you scale them down; autoscaling keeps the ' +
            'minimum number of instances you set.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'Pipelines and release flows you configure, with approval gates, one-click rollback, and ' +
            'automatic rollback when health checks fail after a release.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Containers on managed Kubernetes, with microVM and gVisor sandboxing on every plan.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them:
            'Managed PostgreSQL, MySQL, MongoDB, Redis and RabbitMQ addons, billed for CPU, memory and ' +
            'disk like any other service.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Preview blueprints create an environment for each pull request, after you set one up.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Persistent NVMe volumes for services and databases, about $0.12 per GiB a month.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'More than a dozen Northflank Cloud regions on five continents, plus your own AWS, Google Cloud, Azure or other cluster.',
        },
      ],
      theyFit: [
        'You need Bring-Your-Own-Cloud (BYOC) inside your own AWS EKS, GCP GKE or Azure AKS account.',
        'You want a free service that never sleeps, with a database, and don’t mind adding a card.',
        'You need GPUs, a choice of regions, or MySQL, MongoDB and Redis next to Postgres.',
        'You need detailed roles and approvals across many teams and clusters.',
      ],
      gregaleFits: [
        'Your APIs get occasional traffic, and you want billing to stop about a second after each request.',
        'You want every release to reach real traffic gradually and roll itself back if it fails, without configuring a release flow.',
        'You want 5 apps and a managed Postgres at one monthly price with a hard spend cap.',
        'You want AI coding agents to work with their own keys, budgets and approval links.',
      ],
      migrateDoc: 'migrate-from-northflank',
      migrateLabel: 'Migrate from Northflank',
      articles: [
        'sidecar-companions-without-kubernetes',
        'atomic-multi-service-releases',
        'test-migration-postgres-branch-ttl',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Northflank?',
          answer: costAnswer(
            'A Northflank service with 0.5 vCPU and 1 GB is $12 a month and always on, so Northflank ' +
              'costs less for one app that never idles. A database adds its own CPU, memory and disk; ' +
              'Gregale Hobby includes one. Northflank’s free Sandbox runs 2 services and 1 database.'
          ),
        },
        {
          question: 'Does Gregale support Bring-Your-Own-Cloud (BYOC) like Northflank?',
          answer:
            'No. Gregale is a managed platform that runs each app in a Firecracker microVM ' +
            'on its own servers. Choose Northflank if running inside your own AWS, GCP or Azure ' +
            'cluster is a hard requirement.',
        },
        {
          question: 'Can I move a containerized service from Northflank to Gregale?',
          answer:
            'Yes. Any standard Dockerfile or Node/Python/Go service deploys via `gregale deploy`, ' +
            'with managed PostgreSQL bound as `DATABASE_URL`.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and ' +
            '100%, and rolls back on its own if 5xx errors rise. On Northflank, a release can roll back ' +
            'when its health checks fail, and you can roll back any release with one click.',
        },
      ],
      sources: [
        { label: 'Northflank pricing', url: 'https://northflank.com/pricing' },
        {
          label: 'Northflank release features',
          url: 'https://northflank.com/features/release',
        },
        {
          label: 'Northflank previews',
          url: 'https://northflank.com/docs/v1/application/release/set-up-a-preview-environment',
        },
        {
          label: 'Northflank regions',
          url: 'https://northflank.com/docs/v1/application/run/deploy-to-a-region',
        },
      ],
    },
    {
      slug: 'coolify',
      competitor: 'Coolify',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Coolify: running your own server against a managed platform. Costs, idle apps, backups, isolation and releases compared, and who does the upkeep.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Self-hosted Coolify is $0 open-source software; you still pay for your own VPS (Hetzner, DigitalOcean, AWS).',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Coolify Cloud starts at $5 a month for up to 2 servers (+$3 per extra server), plus your underlying VPS cost.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Fixed monthly server bill on your VPS provider, regardless of whether an app serves traffic or sits idle.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Apps keep running on your server, and the server costs the same whether they are busy or idle.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Rolling updates: the new container takes over once its health check passes, if you set one. Rolling back means redeploying an earlier image.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Docker containers sharing the OS kernel of the VPS you provision and patch.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Self-managed database containers running on your own VPS with scheduled backups to S3 you configure and monitor.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'PR preview deployments supported on your server hardware, bounded by your VPS RAM and disk.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Persistent Docker volumes directly on the VPS host disk.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Anywhere you connect a Linux server (Hetzner, DigitalOcean, Vultr, AWS, bare metal).',
        },
      ],
      theyFit: [
        'Your apps are busy all day, and you want the most memory and CPU for a fixed server price.',
        'You want one-click services such as Plausible or n8n, or Docker volumes on a disk you control.',
        'You want open-source software you can host anywhere, and you are comfortable patching Linux and testing backups.',
      ],
      gregaleFits: [
        'You don’t want to patch a server, watch its disk or check that backups restore.',
        'You want each app isolated in its own microVM instead of sharing one server’s kernel.',
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want apps that cost nothing while idle, with a hard monthly spend cap.',
      ],
      migrateDoc: 'migrate-from-coolify',
      migrateLabel: 'Container compatibility',
      articles: [
        'nixpacks-deprecated-move-to-railpack',
        'backend-without-devops',
        'password-protect-app-basic-auth-ip-allowlist',
        'block-insecure-deploys-security-policy',
        'debug-production-5xx-crash-snapshots-and-profile-diffs',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Coolify on a VPS?',
          answer: costAnswer(
            'Coolify is free to self-host, or $5 a month on Coolify Cloud for 2 servers. You also rent ' +
              'the server, which costs the same busy or idle but can hold many apps, so several busy apps ' +
              'usually cost less on Coolify.'
          ),
        },
        {
          question: 'Why switch from Coolify on a VPS to Gregale?',
          answer:
            'To stop running the server. On Coolify you own updates, disk space, backups and recovery for the machine and everything on it. Gregale does that part, isolates each app in its own microVM, rolls a failing release back on its own and stops at a spend cap you set. You give up Docker volumes, root access and the freedom to host anywhere.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Coolify, you redeploy an earlier commit or image manually on your server.',
        },
      ],
      sources: [
        { label: 'Coolify pricing', url: 'https://coolify.io/pricing' },
        { label: 'Coolify documentation', url: 'https://coolify.io/docs' },
        {
          label: 'Coolify rolling updates',
          url: 'https://coolify.io/docs/knowledge-base/rolling-updates',
        },
        {
          label: 'Coolify preview deployments',
          url: 'https://coolify.io/docs/applications/ci-cd/github/preview-deploy',
        },
      ],
    },
    {
      slug: 'cloudflare-workers',
      competitor: 'Cloudflare Workers',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Cloudflare Workers: JavaScript at the edge against a normal server in a microVM. Limits, Python and Docker, Postgres, WebSockets and prices compared.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Workers Free: $0 a month for 100,000 requests/day with 10 ms CPU time per invocation (no Containers on Free).',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Workers Paid: $5 a month minimum with 10M requests and 30M CPU ms included ($0.30/M extra requests, $0.02/M extra CPU ms); Containers bill extra CPU, RAM and disk.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Workers bill active CPU ms and requests (zero egress fees); Containers bill active CPU, allocated RAM and disk per 10 ms past included allowances.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Workers cost nothing between requests. Containers stop billing when they go to sleep, after a timeout you can set.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Gradual deployments split traffic by percentages you set between Worker versions; you watch the errors and roll back yourself.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'V8 isolates on Workers (128 MB memory limit) and isolated Linux containers on Cloudflare Containers.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Cloudflare D1 (SQLite) natively, or external PostgreSQL over Hyperdrive connection pooling.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Previews for branches and pull requests with their own bindings, and version URLs that use production resources.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'R2 object storage, KV and Durable Objects on Workers; ephemeral container disk on Containers.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Global Anycast network across 300+ Cloudflare edge locations.',
        },
      ],
      theyFit: [
        'You want code to run close to users worldwide, with no egress fees.',
        'Your backend is JavaScript or TypeScript built around D1, KV, R2 or Durable Objects.',
        'You hold many mostly idle WebSockets: Durable Objects can hibernate while the connections stay open.',
      ],
      gregaleFits: [
        'You run Django, FastAPI, Express or Go as a normal Linux process, with native libraries and more than 128 MB of memory.',
        'You want managed PostgreSQL included in the plan instead of an external database behind Hyperdrive.',
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want one container to be the whole app, without a Worker in front of it.',
      ],
      migrateDoc: 'migrate-cloudflare-workers-static-site',
      migrateLabel: 'Move a static site without changing DNS',
      articles: [
        'mcp-server-hosting',
        'host-django-postgres-migrations-rollback',
        'delayed-tasks-without-redis-scale-to-zero',
        'private-microservice-networking-no-vpc',
        'cloudflare-workers-free-tier-limits',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Cloudflare Workers?',
          answer: costAnswer(
            'Workers Free covers 100,000 requests a day with 10 ms of CPU each, and Workers Paid starts ' +
              'at $5 a month, so a small JavaScript API usually costs less on Cloudflare. Containers add ' +
              'memory, CPU and disk charges while they run.'
          ),
        },
        {
          question:
            'Why run Python FastAPI or MCP servers on Gregale instead of Cloudflare Workers?',
          answer:
            'Cloudflare’s Python Workers run Python compiled to WebAssembly (Pyodide) in an isolate with 128 MB of memory, so packages need a Pyodide or pure-Python build. Gregale runs standard CPython or your Dockerfile in a microVM, so any Linux package works. Cloudflare Containers also run any image, on the paid plan, with a Worker in front.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Cloudflare Workers, you adjust gradual deployment weights or roll back versions manually.',
        },
      ],
      sources: [
        {
          label: 'Cloudflare Workers pricing',
          url: 'https://developers.cloudflare.com/workers/platform/pricing/',
        },
        {
          label: 'Cloudflare Workers limits',
          url: 'https://developers.cloudflare.com/workers/platform/limits/',
        },
        {
          label: 'Cloudflare Containers pricing',
          url: 'https://developers.cloudflare.com/containers/pricing/',
        },
        {
          label: 'Cloudflare gradual deployments',
          url: 'https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/',
        },
      ],
    },
    {
      slug: 'aws',
      competitor: 'AWS App Runner',
      checkedOn: '2026-12-25',
      summary:
        'AWS App Runner is closed to new customers. What it still costs, how Gregale differs on idle billing, Postgres and releases, and when to stay on AWS.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None, and AWS App Runner has been closed to new customers since April 30, 2026; AWS recommends Amazon ECS Express Mode instead. Existing customers can keep using App Runner.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Minimum instance is 0.25 vCPU / 0.5 GB: provisioned memory bills continuously at ~$0.007/GB-hour (US/EU) plus ~$0.064/vCPU-hour while handling requests, optional source build-minute fees and automated deployment fees.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Per second (1-minute minimum) for active vCPU (~$0.064/vCPU-hour) plus continuous provisioned memory (~$0.007/GB-hour) while unpaused, plus AWS data transfer and source build minutes.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Keeps at least 1 warm provisioned instance billed for memory (~$0.007/GB-hour) unless manually or programmatically paused; paused services stop traffic until resumed.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Each deploy replaces the running version once the new one passes its health checks.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Managed containers inside AWS.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Separate Amazon RDS or Aurora PostgreSQL provisioned and wired via VPC connectors, IAM and Secrets Manager.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Not built in automatically per pull request; requires separate App Runner services and CI wiring.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Ephemeral instance storage (cleared on pause or restart); persistent data lives in Amazon RDS or Amazon S3.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Selected AWS regions globally, directly inside your AWS account VPC.',
        },
      ],
      theyFit: [
        'You already run App Runner services (it is closed to new customers) inside AWS IAM, VPC security groups, PrivateLink, and Amazon RDS/Aurora.',
        'You need multi-region AWS placement or direct private access to internal AWS services.',
        'You want managed container deployments billed on your consolidated AWS enterprise agreement.',
      ],
      gregaleFits: [
        'You are a new customer: App Runner no longer accepts new accounts.',
        'You want an API and its PostgreSQL running without setting up RDS, VPC connectors, IAM roles and Secrets Manager.',
        'You want an idle app to cost nothing instead of paying for its memory all month.',
        'You want pull request previews, releases that roll themselves back and a hard monthly spend cap.',
      ],
      migrateDoc: 'container-compatibility',
      migrateLabel: 'Container compatibility',
      articles: [
        'run-code-on-file-upload-bucket-trigger',
        'private-object-storage-without-s3-iam',
        'stop-bot-traffic-cloud-bill-shock',
        'aws-lambda-timeout-limit',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with AWS App Runner?',
          answer: costAnswer(
            'App Runner’s smallest instance (0.25 vCPU, 0.5 GB) is about $2.56 a month idle and $14.24 ' +
              'serving around the clock at US and Ireland prices, so it costs less for one busy app. A ' +
              'database on RDS, builds and data transfer are billed separately.'
          ),
        },
        {
          question: 'Can new customers still use AWS App Runner?',
          answer:
            'No. AWS closed App Runner to new customers on April 30, 2026. Existing customers can keep using it, including creating new services, but AWS plans no new features and recommends Amazon ECS Express Mode for new users.',
        },
        {
          question: 'Does Gregale require configuring AWS VPC connectors for PostgreSQL?',
          answer:
            'No. On Gregale Hobby and above, managed PostgreSQL is provisioned alongside your app and bound automatically as DATABASE_URL without VPC connectors or security group rules.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On AWS App Runner, the new version replaces the old one once its health checks pass, and you fix a bad release by deploying again.',
        },
      ],
      sources: [
        {
          label: 'AWS App Runner availability change',
          url: 'https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html',
        },
        { label: 'AWS App Runner pricing', url: 'https://aws.amazon.com/apprunner/pricing/' },
        {
          label: 'AWS App Runner auto scaling',
          url: 'https://docs.aws.amazon.com/apprunner/latest/dg/manage-autoscaling.html',
        },
        {
          label: 'AWS App Runner pause and resume',
          url: 'https://docs.aws.amazon.com/apprunner/latest/dg/manage-pause-resume.html',
        },
      ],
    },
    {
      slug: 'digitalocean',
      competitor: 'DigitalOcean App Platform',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs DigitalOcean App Platform: a flat monthly price per container against paying only while an app serves. Postgres, regions and releases compared.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Up to 3 static sites ($0 a month, 1 GiB transfer/app); no free tier for backend services or containers.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Shared CPU container starts at $5 a month (1 shared vCPU, 512 MiB RAM, 50 GiB transfer); dedicated CPU starts at $29 a month (1 dedicated vCPU, 512 MiB RAM).',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Fixed monthly tier per container component, prorated by the second (1-minute minimum) while deployed, plus $0.02 per GiB of transfer above the plan’s amount.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Services and workers bill continuously at their monthly rate even when idle. Scale to Zero for web services (10% of the price while asleep) is in private preview, on request. One-off and scheduled jobs stop billing between runs.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A new deployment goes live once it is healthy. You can roll back to any of the ten most recent successful deployments.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Managed containers on DigitalOcean’s infrastructure.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Separate Managed PostgreSQL from about $15 a month for one node with 1 GiB, or $60 for a 2 GiB primary with a standby. A development database is $7 a month for 512 MB.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'One preview app per pull request with DigitalOcean’s GitHub Action, which you add to a workflow. Each preview bills like a normal app.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Ephemeral container filesystem; external object storage via DigitalOcean Spaces.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Twelve for services, across North America, Europe, Asia and Australia.',
        },
      ],
      theyFit: [
        'You already run Droplets, Spaces, or Managed Databases in a DigitalOcean VPC.',
        'Your backend is busy around the clock, where a flat $5, $12 or $25 a month costs less.',
        'You want a choice of regions across North America, Europe, Asia and Australia.',
      ],
      gregaleFits: [
        'You run several APIs or staging services that sit idle most of the day, and want billing to stop about a second after a request.',
        'You want managed PostgreSQL included in the plan instead of a separate cluster.',
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want a hard monthly spend cap.',
      ],
      migrateDoc: 'migrate-from-digitalocean',
      migrateLabel: 'Migrate from DigitalOcean App Platform',
      articles: [
        'host-bun-hono-postgres-api',
        'zero-restart-secret-rotation',
        'telegram-bot-webhook-scale-to-zero',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with DigitalOcean App Platform?',
          answer: costAnswer(
            'DigitalOcean charges $5 a month for a 512 MiB container that is always on, so it costs less ' +
              'for one app that never idles. Its smallest managed PostgreSQL adds about $15 a month; ' +
              'Gregale Hobby includes a database.'
          ),
        },
        {
          question: 'Does Gregale offer a backend free tier unlike DigitalOcean App Platform?',
          answer:
            'Yes. DigitalOcean’s free tier covers static sites only. Gregale Free runs 1 backend app with 256 MB, from source or a Dockerfile, for up to 20 GB-RAM-hours a month, and stops there instead of billing you. Managed Postgres, WebSockets and MCP hosting start on Hobby.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On DigitalOcean App Platform, you roll back by hand to one of the ten most recent successful deployments; the rollback doesn’t touch database data.',
        },
      ],
      sources: [
        {
          label: 'DigitalOcean App Platform pricing',
          url: 'https://docs.digitalocean.com/products/app-platform/details/pricing/',
        },
        {
          label: 'DigitalOcean Managed PostgreSQL pricing',
          url: 'https://docs.digitalocean.com/products/databases/postgresql/details/pricing/',
        },
        {
          label: 'DigitalOcean Scale to Zero (private preview)',
          url: 'https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/',
        },
        {
          label: 'DigitalOcean rollbacks',
          url: 'https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/',
        },
        {
          label: 'App Platform availability',
          url: 'https://docs.digitalocean.com/products/app-platform/details/availability/',
        },
        {
          label: 'DigitalOcean GitHub Action',
          url: 'https://github.com/digitalocean/app_action',
        },
      ],
    },
    {
      slug: 'replit',
      competitor: 'Replit',
      checkedOn: '2026-12-25',
      summary:
        'Gregale vs Replit: build with the Agent, host from Git. What Replit’s plans, publishing and database cost, and what changes when the app runs on Gregale.',
      rows: [
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None for new accounts since November 2026, when the Starter plan closed. New builders can try Replit Core free for 3 days.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Replit Core is $20 a month, or $18 billed yearly, with $20 of credits a month that don’t roll over. Agent work, publishing and the production database all draw on them.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'Autoscale: a $2 monthly base fee, $0.60 per million compute units and $0.40 per million requests. Reserved VMs from $15 a month (0.5 vCPU, 2 GB). Credits first, then your card.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Autoscale apps pay for request time only and shut down after 15 idle minutes; the $2 base fee stays. Reserved VMs run and bill all month.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'You publish from the workspace, and the new version replaces the old one.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Autoscale servers, or a Reserved VM for one app.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Built in. The development database is free; production bills $0.16 per compute hour while active plus $0.35 per GiB a month. Pro adds rollback of up to 28 days.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'A live preview of the app inside the workspace.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Published apps should keep files in Replit’s App Storage or the database.',
        },
      ],
      theyFit: [
        'You build with the Agent and want building, hosting and the database in one place.',
        'You don’t want to use Git or a terminal.',
        'The app is small: at Replit’s current prices a light site on Autoscale costs a few dollars a month.',
      ],
      gregaleFits: [
        'Your code is on GitHub and you want each push to deploy, whatever editor or agent wrote it.',
        'You want a hosting budget that Agent work can’t use up, with a hard monthly cap.',
        'You want a preview for every pull request, and releases that roll themselves back if they fail.',
        'You want coding agents to deploy with their own key and ask a person before risky changes.',
      ],
      migrateDoc: 'migrate-from-replit',
      migrateLabel: 'Migrate from Replit',
      articles: [
        'deploy-vibe-coded-app-to-production',
        'best-cloud-for-ai-coding-agents',
        'ai-agent-production-approval',
        'undo-ai-agent-changes',
        'why-is-replit-so-expensive',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Replit Deployments?',
          answer: costAnswer(
            'Replit Core is $20 a month and includes $20 of credits, shared between Agent work and ' +
              'hosting. Autoscale has a $2 monthly base fee plus usage, a Reserved VM starts at $15 a ' +
              'month, and a production database is $0.16 per compute hour plus storage.'
          ),
        },
        {
          question: 'Can I move an app built on Replit to Gregale?',
          answer:
            'Yes. Push your Replit project to GitHub and open /deploy?repo=https://github.com/owner/repo or run `gregale deploy` locally. Node, Bun, Python and Go apps build from source; move the data with pg_dump.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Replit, a published change replaces the running version, and you fix it by publishing again.',
        },
      ],
      sources: [
        { label: 'Replit pricing', url: 'https://replit.com/pricing' },
        {
          label: 'Replit publishing costs',
          url: 'https://docs.replit.com/billing/deployment-pricing',
        },
        {
          label: 'Replit database billing',
          url: 'https://docs.replit.com/billing/about-usage-based-billing',
        },
        {
          label: 'Replit deployment types',
          url: 'https://docs.replit.com/features/publishing/deployment-types',
        },
        {
          label: 'Replit Starter plan',
          url: 'https://docs.replit.com/billing/plans/starter-plan',
        },
      ],
    },
  ];
}

/** Slugs, for the route list. Must match `comparisons()`. */
export const COMPARISON_SLUGS = [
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
] as const;
