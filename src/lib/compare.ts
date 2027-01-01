import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';
import type { FaqEntry } from './faq.ts';
import { comparisonPageTitle } from './collection-meta.ts';
import { PLAN_MEMBERS, teamPlan } from './plan-fit.ts';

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
  /** Set when `competitor` is a kind of product ("a VPS"), not a brand. */
  generic?: true;
  /** First publication, when the page is younger than the series. */
  publishedOn?: string;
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

/** The smallest compute a running database uses, in CU (docs/postgres). */
const DATABASE_CU = 0.25;

/** Hours a day the plan's database compute covers, in a month of 30 days. */
function databaseHoursPerDay(plan: CatalogPlan): number {
  return (plan.postgres?.computeCuHoursPerMonth ?? 0) / DATABASE_CU / 30;
}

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
  const pro = teamPlan(catalog);
  // The first plan whose database compute covers a database that never sleeps.
  const allDay = paid.find((plan) => databaseHoursPerDay(plan) >= 24)!;
  const databaseHours = (plan: CatalogPlan) => Math.floor(databaseHoursPerDay(plan));
  const [, ...larger] = paid;
  return {
    usd,
    hobby,
    pro,
    allDay,
    hobbyDatabase:
      `Gregale ${hobby.name} includes a database with compute for about ` +
      `${databaseHours(hobby)} hours awake a day`,
    proDatabaseHours: databaseHours(pro),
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
      team:
        `Nothing per person. ${hobby.name} (${usd(hobby.monthly)} a month) holds ${PLAN_MEMBERS[hobby.name]} members` +
        larger
          .map(
            (plan, index) =>
              `${index === larger.length - 1 ? ' and' : ','} ${plan.name} (${usd(plan.monthly)}) ${PLAN_MEMBERS[plan.name]}`
          )
          .join('') +
        '. Each member has a role, such as developer or viewer. Team organizations are in beta.',
      postgres:
        `Managed PostgreSQL on ${hobby.name} and above, bound to the app as DATABASE_URL. It sleeps ` +
        `when idle: ${hobby.name} includes compute for about ${databaseHours(hobby)} hours awake a day, ` +
        `${pro.name} for ${databaseHours(pro)} and ${allDay.name} for a database that never sleeps.`,
      previews:
        `A preview environment per open pull request: up to ${hobby.previewEnvironments} at once on ` +
        `${hobby.name}` +
        larger
          .map(
            (plan, index) =>
              `${index === larger.length - 1 ? ' and' : ','} ${plan.previewEnvironments} on ${plan.name}`
          )
          .join('') +
        '.',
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
  const teamAnswer = (them: string) =>
    `On Gregale the plan covers everyone, with no charge per person. For five people running an ` +
    `API, a worker and a Postgres database, ${g.pro.name} is ${g.usd(g.pro.monthly)} a month while ` +
    `the database is awake up to about ${g.proDatabaseHours} hours a day. That includes releases ` +
    `that roll themselves back and ${g.pro.previewEnvironments} pull request previews at once. ` +
    `A database that is queried ` +
    `around the clock, for example by a worker that polls it, needs ${g.allDay.name} at ` +
    `${g.usd(g.allDay.monthly)}. ${them}`;

  return [
    {
      slug: 'heroku',
      competitor: 'Heroku',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Heroku: pricing, idle apps, safe releases, databases and previews compared, ' +
        'and how to move a Heroku app without code changes.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Heroku Basic dyno: $7 a month, 0.5 GB, always on. Eco is $5 a month, for personal accounts only.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: a Heroku Team holds up to 25 members and pays for its dynos and add-ons. Teams can’t use the $5 Eco dynos, so each process starts at $7 a month.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Preboot (Standard and Performance dynos) starts the new dynos before stopping the old ones. Rolling back is a manual command.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'No free plan. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle.',
        },
      ],
      theyFit: [
        'You depend on Heroku add-ons, or on Shield dynos for compliance such as PCI.',
        'You need to choose between several regions or run in an isolated private network.',
        'Your app is busy around the clock, where a $7 Basic dyno costs less than paying by the hour.',
        'You want a managed Postgres for $5 a month without a bigger plan.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want previews and a staging copy that cost nothing while nobody is using them.',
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
              'one app that never idles. Its smallest Postgres adds $5 a month; ' +
              `${g.hobbyDatabase}.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Heroku?',
          answer: teamAnswer(
            'On Heroku, two Basic dynos and the smallest Postgres are $19 a month, always on, and a Team of up to 25 people adds nothing. A staging copy costs the same again.'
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
        { label: 'Heroku Teams', url: 'https://devcenter.heroku.com/articles/heroku-teams' },
      ],
    },
    {
      slug: 'render',
      competitor: 'Render',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Render: instance pricing, idle apps, safe releases and databases ' +
        'compared, and how to move a Render web service.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Render Starter instance: $7 a month, 512 MB and 0.5 CPU, always on.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'A Pro workspace: $25 a month with unlimited members, plus each instance. A Hobby workspace has one member.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Zero-downtime deploys, except for services with a persistent disk: the new instance takes all traffic once it is healthy. Rolling back is manual.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Free web services (512 MB) spin down after 15 minutes without traffic and take about ' +
            'a minute to spin back up. 750 free instance hours a month per workspace.',
        },
      ],
      theyFit: [
        'You need a persistent disk attached to a service.',
        'You host static sites alongside your services.',
        'Your service is busy around the clock, where a $7 Starter instance costs less.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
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
              'for one app that never idles. Its smallest paid Postgres adds $6 a month. ' +
              `${g.hobbyDatabase}.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Render?',
          answer: teamAnswer(
            'On Render, a Pro workspace is $25, two Starter instances are $14 and the smallest Postgres is $6: $45 a month, always on. A staging copy adds $20.'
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
        {
          label: 'Render features by plan',
          url: 'https://render.com/docs/platform-features-by-plan',
        },
      ],
    },
    {
      slug: 'railway',
      competitor: 'Railway',
      checkedOn: '2026-12-31',
      summary: `Railway Hobby includes $5 of usage. Gregale ${g.hobby.name} costs ${g.usd(g.hobby.monthly)} a month and includes managed Postgres. Compare compute, idle time and rollbacks.`,
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Railway Hobby costs $5 a month with $5 of usage included. At $8 of usage, the total is $8 before tax.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Pro: from $20 a month with $20 of usage included and unlimited seats. A Hobby workspace is for one developer, and its projects can have up to 3 members.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'With a health check configured, traffic switches after the endpoint returns a 2xx response. You can roll back from the dashboard.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Railway Free: $0 with $5 of usage a month. Services sleep after 5 to 10 minutes without outbound ' +
            'traffic. Up to 1 vCPU and 0.5 GB per service.',
        },
      ],
      theyFit: [
        'Your app runs all day: Railway charges less per GB of memory for a process that never stops.',
        'You want MySQL or MongoDB alongside Postgres in one click.',
        'You need a volume for files that survive restarts.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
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
          question: 'What does a team of five pay on Gregale and Railway?',
          answer: teamAnswer(
            'Railway Pro starts at $20 a month with that much usage included and no charge per seat. Three small processes that use little memory can fit inside it, so Railway often costs less for this setup.'
          ),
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
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Fly.io: Machine pricing, auto-stop and canary releases compared, and ' +
        'what moving an app to Gregale involves.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Fly.io Developer plan: no monthly fee, you pay for what you use. A shared-cpu-1x Machine ' +
            'is $2.19 a month with 256 MB, $3.69 with 512 MB or $6.70 with 1 GB.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'The Team plan: $250 a month with $150 of usage included and unlimited users. The Developer plan has no monthly fee, but holds up to 3 users.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Rolling by default; you can choose canary (one new Machine is health-checked, then a rolling restart) or blue-green.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Fly.io Free plan: $5 of usage every month once you add a card, up to 3 Machines. ' +
            'Without a card, $1 of credit that lasts 7 days.',
        },
      ],
      theyFit: [
        'You want to run in several regions across North America, Europe and Asia.',
        'You want low-level control of each Machine, its size and its volumes.',
        'Your app runs all day: Fly charges less per GB of memory for an always-on Machine.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
      ],
      gregaleFits: [
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want to deploy from source without writing infrastructure configuration.',
        'You want preview environments, crons and background services built in.',
        'You are four or more people and don’t need a $250 plan for the seats.',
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
              'an app that never idles. Its smallest Managed Postgres adds $4 a month. ' +
              `${g.hobbyDatabase}.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Fly.io?',
          answer: teamAnswer(
            'On Fly.io, a fourth person means the Team plan at $250 a month, which includes $150 of usage. The setup itself is small: two 512 MB Machines are $7.38 a month, and Managed Postgres is $4 to $38. With three people or fewer, you pay only for that usage.'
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
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Google Cloud Run: request-based pricing, cold starts, automatic canary ' +
        'rollbacks, managed PostgreSQL and preview environments compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Pay per use: $0.00002400 per vCPU-second, $0.00000250 per GiB-second and ' +
            '$0.40 per million requests in Tier 1 regions.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: access is managed in Google Cloud IAM, which is free. You choose the roles for each person and service.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'Revisions shift 100% by default; manual traffic splitting is built in, while ' +
            'automated canary phases and rollbacks require Google Cloud Deploy.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            '180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month in ' +
            'Tier 1 regions (with a Google Cloud billing account attached).',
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
          question: 'What does a team of five pay on Gregale and Google Cloud Run?',
          answer: teamAnswer(
            'Google charges nothing per person either. The cost is in what runs all month: a worker or a minimum instance, and a Cloud SQL database, are billed for every hour. Price those two first.'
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
        { label: 'Google Cloud IAM pricing', url: 'https://cloud.google.com/iam/pricing' },
      ],
    },
    {
      slug: 'vercel',
      competitor: 'Vercel',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Vercel for backends: what each bills, how long a request may run, WebSockets, ' +
        'daemons, Postgres and gradual releases, and how to move an app.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Vercel Pro is $20 a month with 1 developer seat and $20 of usage credit. Each extra developer seat is $20; viewer seats are free.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: '$100 a month on Pro: $20 with the first developer seat, then $20 for each of the other four. Viewers are free. With Auto Approval on, a new person’s commit to a private repository can add a $20 seat by itself.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'A new deploy goes live at once, with instant manual rollback. Rolling Releases shift traffic ' +
            'in stages you configure, for one project on Pro and custom limits on Enterprise.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Vercel Hobby is $0 (non-commercial) with 4 Active CPU hours, 360 GB-hours of ' +
            'Provisioned Memory and 1 million invocations a month.',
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
          question: 'What does a team of five pay on Gregale and Vercel?',
          answer: teamAnswer(
            'On Vercel Pro, five developers are $100 a month before usage above the $20 credit, and the database is a separate Marketplace bill. People who only look at deployments and comment are free viewers.'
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
        { label: 'Vercel Pro seats', url: 'https://vercel.com/docs/plans/pro-plan' },
      ],
    },
    {
      slug: 'koyeb',
      competitor: 'Koyeb',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Koyeb: what new accounts pay since the free plan closed, how fast idle apps stop ' +
        'billing and wake, Postgres, regions and gradual releases compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Koyeb Pro: $29 a month including $10 of compute, required for new organizations. ' +
            'Instances from Eco Nano at $1.61 a month (0.1 vCPU, 256 MB) or Eco Micro at $2.68 ' +
            'a month (0.25 vCPU, 512 MB).',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Pro: $29 a month plus compute above the included $10, for up to 10 users. Scale, at $299, holds 50.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Immutable versions with health checks; deployments roll back manually.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'None for new organizations since February 2026: they must subscribe to Pro. An ' +
            'organization can still run 1 Free web service (0.1 vCPU, 512 MB, sleeps after an hour ' +
            'without traffic) and 1 free Postgres (5 compute hours a month, 1 GB).',
        },
      ],
      theyFit: [
        'You need several regions or serverless GPU instances.',
        'You need a persistent volume attached to a service.',
        'You already have a Koyeb organization on the Starter plan, which Koyeb says keeps working.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
      ],
      gregaleFits: [
        `You are up to ${PLAN_MEMBERS[g.hobby.name]} people and want to start at ${g.usd(g.hobby.monthly)} a month with a managed Postgres included, instead of $29.`,
        'You want idle apps to stop billing about a second after a request instead of after 5 minutes.',
        'You want every release to reach real traffic gradually and roll itself back if it fails.',
        'You want a preview environment for every pull request without building the workflow.',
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
              'Small Postgres that never sleeps is $29.76 a month; ' +
              `${g.hobbyDatabase}.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Koyeb?',
          answer: teamAnswer(
            'On Koyeb, Pro is $29 for up to 10 users and includes $10 of compute. Two Eco Micro instances and a Small Postgres that never sleeps use $35.12, so the total is $54.12 a month before storage.'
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
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Northflank: what an always-on or idle app costs, running in your own cloud, ' +
        'regions, databases, previews and gradual releases compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them:
            'Pay as you go, no monthly fee: $0.01667 per vCPU-hour and $0.00833 per GB-hour. A 0.5 vCPU ' +
            'service with 1 GB is $12 a month, 1 vCPU with 2 GB is $24.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: every plan has unlimited users, and you pay for the compute you run.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them:
            'Pipelines and release flows you configure, with approval gates, one-click rollback, and ' +
            'automatic rollback when health checks fail after a release.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them:
            'Northflank Sandbox: $0 for 2 services, 2 jobs and 1 database that never sleep. It needs a ' +
            'payment method on file, and allows 1 cluster in your own cloud.',
        },
      ],
      theyFit: [
        'You need Bring-Your-Own-Cloud (BYOC) inside your own AWS EKS, GCP GKE or Azure AKS account.',
        'You want a free service that never sleeps, with a database, and don’t mind adding a card.',
        'You need GPUs, a choice of regions, or MySQL, MongoDB and Redis next to Postgres.',
        'You need detailed roles and approvals across many teams and clusters.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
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
              `${g.hobbyDatabase}. Northflank’s free Sandbox runs 2 services and 1 database.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Northflank?',
          answer: teamAnswer(
            'On Northflank, two services with 0.2 vCPU and 512 MB are $10.80 a month, and a Postgres with 0.5 vCPU, 1 GB and a 10 GB disk is $13.17: $23.97, always on, for any number of users. A staging copy adds its own compute.'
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
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Coolify: running your own server against a managed platform. Costs, idle apps, backups, isolation and releases compared, and who does the upkeep.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Coolify Cloud starts at $5 a month for up to 2 servers (+$3 per extra server), plus your underlying VPS cost.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: teams and members are unlimited, self-hosted or on Coolify Cloud. On Cloud, each extra team needs its own subscription.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Rolling updates: the new container takes over once its health check passes, if you set one. Rolling back means redeploying an earlier image.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Self-hosted Coolify is $0 open-source software; you still pay for your own VPS (Hetzner, DigitalOcean, AWS).',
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
          question: 'What does a team of five pay on Gregale and Coolify?',
          answer: teamAnswer(
            'Coolify doesn’t charge per person. You pay for the server, for example $24 a month for 4 GB at DigitalOcean, and $5 for Coolify Cloud if you don’t host Coolify yourself. The difference is who patches the server and tests the backups.'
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
        {
          label: 'DigitalOcean Droplet pricing',
          url: 'https://www.digitalocean.com/pricing/droplets',
        },
      ],
    },
    {
      slug: 'cloudflare-workers',
      competitor: 'Cloudflare Workers',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Cloudflare Workers: JavaScript at the edge against a normal server in a microVM. Limits, Python and Docker, Postgres, WebSockets and prices compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Workers Paid: $5 a month minimum with 10M requests and 30M CPU ms included ($0.30/M extra requests, $0.02/M extra CPU ms); Containers bill extra CPU, RAM and disk.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'The $5 is per account. You add people as members and choose what each one can change, and the Workers price list has no charge per member.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Gradual deployments split traffic by percentages you set between Worker versions; you watch the errors and roll back yourself.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Workers Free: $0 a month for 100,000 requests/day with 10 ms CPU time per invocation (no Containers on Free).',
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
          question: 'What does a team of five pay on Gregale and Cloudflare Workers?',
          answer: teamAnswer(
            'Workers Paid is $5 a month for the account, so a JavaScript API costs less there. The PostgreSQL database comes from another company, with its own bill and its own list of people.'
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
        {
          label: 'Cloudflare members and permissions',
          url: 'https://developers.cloudflare.com/fundamentals/manage-members/',
        },
      ],
    },
    {
      slug: 'aws',
      competitor: 'AWS App Runner',
      checkedOn: '2026-12-31',
      summary:
        'AWS App Runner is closed to new customers. What it still costs, how Gregale differs on idle billing, Postgres and releases, and when to stay on AWS.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Minimum instance is 0.25 vCPU / 0.5 GB: provisioned memory bills continuously at ~$0.007/GB-hour (US/EU) plus ~$0.064/vCPU-hour while handling requests, optional source build-minute fees and automated deployment fees.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: AWS IAM has no additional charge. You write the policies for each person and service.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Each deploy replaces the running version once the new one passes its health checks.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None, and AWS App Runner has been closed to new customers since April 30, 2026; AWS recommends Amazon ECS Express Mode instead. Existing customers can keep using App Runner.',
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
        'direct-browser-uploads-resumable-multipart-storage',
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
          question: 'What does a team of five pay on Gregale and AWS App Runner?',
          answer: teamAnswer(
            'AWS charges nothing per person. App Runner is closed to new customers, so a new team prices ECS Express Mode with RDS instead, plus the time to set up the network and the access policies.'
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
        {
          label: 'AWS IAM',
          url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html',
        },
      ],
    },
    {
      slug: 'digitalocean',
      competitor: 'DigitalOcean App Platform',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs DigitalOcean App Platform: a flat monthly price per container against paying only while an app serves. Postgres, regions and releases compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Shared CPU container starts at $5 a month (1 shared vCPU, 512 MiB RAM, 50 GiB transfer); dedicated CPU starts at $29 a month (1 dedicated vCPU, 512 MiB RAM).',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: teams are free and can have any number of members.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A new deployment goes live once it is healthy. You can roll back to any of the ten most recent successful deployments.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Up to 3 static sites ($0 a month, 1 GiB transfer/app); no free tier for backend services or containers.',
        },
      ],
      theyFit: [
        'You already run Droplets, Spaces, or Managed Databases in a DigitalOcean VPC.',
        'Your backend is busy around the clock, where a flat $5, $12 or $25 a month costs less.',
        'You want a choice of regions across North America, Europe, Asia and Australia.',
        `Your database is busy day and night. Gregale includes that much database compute from ${g.allDay.name}, ${g.usd(g.allDay.monthly)} a month.`,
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
        'digitalocean-app-platform-vs-kubernetes',
        'zero-restart-secret-rotation',
        'telegram-bot-webhook-scale-to-zero',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with DigitalOcean App Platform?',
          answer: costAnswer(
            'DigitalOcean charges $5 a month for a 512 MiB container that is always on, so it costs less ' +
              'for one app that never idles. Its smallest managed PostgreSQL adds about $15 a month; ' +
              `${g.hobbyDatabase}.`
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and DigitalOcean App Platform?',
          answer: teamAnswer(
            'On DigitalOcean, two $5 containers and a $15 PostgreSQL are $25 a month, always on, and teams are free. A staging copy with a $7 development database adds $17.'
          ),
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On DigitalOcean App Platform, you roll back by hand to one of the ten most recent successful deployments; the rollback doesn’t touch database data.',
        },
        {
          question: 'Can an app on DigitalOcean App Platform keep files on disk?',
          answer:
            'No. There is no persistent disk: files are gone after the next deploy, and the disk holds 4 GiB at most. Gregale has no persistent disk either. On both, files belong in object storage and records in a database. If you need a real disk, look at Fly.io, Railway or Render.',
        },
        {
          question: 'What do I need to move from App Platform?',
          answer:
            'Your app spec lists it: doctl apps spec get APP_ID > app.yaml. Secret values are encrypted in that file, so collect the real ones before you delete anything. References such as ${db.DATABASE_URL} need a new value, and a PRE_DEPLOY job becomes the release command on Gregale.',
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
        { label: 'DigitalOcean teams', url: 'https://docs.digitalocean.com/platform/teams/' },
      ],
    },
    {
      slug: 'replit',
      competitor: 'Replit',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Replit: build with the Agent, host from Git. What Replit’s plans, publishing and database cost, and what changes when the app runs on Gregale.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Replit Core is $20 a month, or $18 billed yearly, with $20 of credits a month that don’t roll over. Agent work, publishing and the production database all draw on them.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Core, $20 a month, has 5 collaboration seats. Pro, $100 a month, has 15.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'You publish from the workspace, and the new version replaces the old one.',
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
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None for new accounts since November 2026, when the Starter plan closed. New builders can try Replit Core free for 3 days.',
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
          question: 'What does a team of five pay on Gregale and Replit?',
          answer: teamAnswer(
            'On Replit, Core at $20 a month has 5 collaboration seats and Pro at $100 has 15. On a personal project, everybody’s Agent work draws on your credits, the same credits that pay for hosting and the database.'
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
        { label: 'Replit Core', url: 'https://docs.replit.com/billing/plans/replit-core' },
        { label: 'Replit collaboration', url: 'https://docs.replit.com/build/invite-teammates' },
        {
          label: 'Replit cloud prices',
          url: 'https://docs.replit.com/billing/aug-cloud-billing-updates',
        },
      ],
    },
    {
      slug: 'supabase',
      competitor: 'Supabase',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Supabase: a place to run your backend against a backend made of a database. What each one does, what it costs and when to use both.',
      rows: [
        {
          topic: 'What it is',
          gregale:
            'A place to run your own backend, in any language, with managed PostgreSQL, storage and releases around it.',
          them: 'A PostgreSQL database with sign-in, file storage, live updates and an automatic API. Your own code runs in short Edge Functions.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Pro starts at $25 a month with one project, 8 GB of disk, 100,000 monthly users and 250 GB of traffic. More projects start at $10 a month each.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: members are unlimited on every plan. Read-only access and access to a single project start with the Team plan, $599 a month.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A deploy replaces the function for everybody. To go back, you deploy the earlier code again.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By the size of the database server, for every hour it exists. Pro includes $10 of compute, enough for one Micro server. Edge Functions are counted per call, with 2 million included.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Edge Functions run only when called. The database server of a paid project keeps running and is billed.',
        },
        {
          topic: 'Your own code',
          gregale:
            'Any Node.js, Python or Go app or container, with the memory of your plan. A request can take minutes, and background work is tried again when it fails.',
          them: 'Edge Functions in TypeScript with 256 MB of memory and 2 seconds of processor time. A worker lives for 150 seconds on Free and 400 seconds on paid plans.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'The center of the product, with a table editor in the browser, daily backups kept for 7 days on Pro, and restore to any moment as an add-on from $100 a month.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Branches on Pro and above, for $0.01344 an hour each at the smallest size. A new branch has no data by default.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'None for functions. Files go to Supabase Storage.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'You choose one of 17 regions for each project, in the Americas, Europe and Asia-Pacific.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Two projects with a 500 MB database each, 50,000 monthly users and 5 GB of traffic. A project is paused after one week without use.',
        },
      ],
      theyFit: [
        'Your app is mostly a page that reads and writes a database, and you do not want to write a server.',
        'You want sign-in, file storage and live updates ready on the first day, with a dashboard to edit tables.',
        'You need a certain region, or a SOC 2 report today. Supabase has it from the Team plan on.',
      ],
      gregaleFits: [
        'Your backend is a real program: Python, a container, a long import, an AI call that takes a minute.',
        'You want a new version to meet 1% of your visitors first and go back by itself when it fails.',
        'You want to keep keys and rules on a server instead of in rules for every table.',
        'You already like Supabase for the database and only need a place for the rest. The two work well together.',
      ],
      migrateDoc: 'data-api',
      migrateLabel: 'Move a Supabase database',
      articles: [
        'supabase-alternatives',
        'supabase-edge-functions-limits-when-to-use-worker',
        'railway-vs-supabase',
        'supabase-pricing-production-staging-previews',
        'host-python-fastapi-with-supabase',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Supabase?',
          answer: costAnswer(
            'Supabase Pro starts at $25 a month and includes one small database server that runs all the time. ' +
              'If you use both, you pay for both, so compare the total with one platform that does all of it.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Supabase?',
          answer: teamAnswer(
            `Supabase Pro is $25 a month for any number of members, with a database that never sleeps. It doesn’t run your API or worker as servers, so those need a second platform. With Gregale Pro, that comes to $${25 + g.pro.monthly} a month together, even when the database is busy all day.`
          ),
        },
        {
          question: 'Can I use Gregale and Supabase together?',
          answer:
            'Yes. Keep sign-in and the database on Supabase and run your Python or Node.js server on Gregale. The server gets the connection string as a secret, and you open the database port for the app, which needs Pro or Scale. Every query then travels between two companies, so put related queries in one call.',
        },
        {
          question: 'Do I have to rewrite my app to leave Supabase?',
          answer:
            'Not all of it. The database is normal PostgreSQL and moves with a tool. Gregale can also put an API on it that understands the Supabase client, which is in beta. Sign-in, live updates and Edge Functions need work, so list what you use before you decide.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Supabase, a new Edge Function serves everybody at once, and you deploy the earlier code to go back.',
        },
      ],
      sources: [
        { label: 'Supabase pricing', url: 'https://supabase.com/pricing' },
        {
          label: 'Edge Functions limits',
          url: 'https://supabase.com/docs/guides/functions/limits',
        },
        {
          label: 'Edge Functions deployment',
          url: 'https://supabase.com/docs/guides/functions/deploy',
        },
        { label: 'Branching', url: 'https://supabase.com/docs/guides/deployment/branching' },
        { label: 'Backups', url: 'https://supabase.com/docs/guides/platform/backups' },
        { label: 'Regions', url: 'https://supabase.com/docs/guides/platform/regions' },
        {
          label: 'Supabase access control',
          url: 'https://supabase.com/docs/guides/platform/access-control',
        },
      ],
    },
    {
      slug: 'netlify',
      competitor: 'Netlify',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Netlify: a home for your backend against a home for your site. Credits, time limits, long-running servers and releases compared.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Personal costs $9 a month with 1,000 credits. Pro starts at $20 a month with 3,000 credits and any number of team members.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Pro: $20 a month with unlimited members. Free and Personal can’t add members.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A new deploy replaces the old one at once for everybody, and you can publish an earlier deploy again in a moment. Splitting traffic is closed to new projects since August 26, 2026.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'In credits: 15 for each production deploy, 10 for each GB-hour of functions, 3 for each GB-hour of a server, 20 for each GB of traffic. More credits are bought only if you turn that on.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Functions run only when called. A Netlify Server stops after 5 minutes without requests and starts again with the next one.',
        },
        {
          topic: 'Your own backend',
          gregale:
            'Any Node.js, Python or Go app or container. A request can take up to 15 minutes on Scale.',
          them: 'Functions with a limit of 60 seconds, or 15 minutes in the background. Netlify Server keeps a Node.js server running between requests. It is in Early Access since December 2026.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Netlify Database, a managed PostgreSQL. Its compute and traffic use credits. Storage costs nothing for now.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'A deploy preview for each pull request, with a branch of the database that holds a copy of the production data.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'None that lasts. Files go to Netlify Blobs.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Pages are served from a worldwide network. Functions run in one of 12 regions, in Ohio unless you choose another.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: '300 credits a month. When they are used up, all projects of the team are paused until the next month.',
        },
      ],
      theyFit: [
        'You have a site: pages, a blog, a shop front. It should be fast everywhere in the world.',
        'Your backend is a few short functions in TypeScript, next to the pages that call them.',
        'Designers and editors publish without help, and they already like the previews.',
      ],
      gregaleFits: [
        'The backend is the product: an API, a Python service, a worker that takes ten minutes.',
        'You want a bad release to reach 1% of visitors, not all of them.',
        'You want to know the price of a busy month before it happens. Usage has a limit you set, and deploys cost nothing.',
        'You want to run a container as it is, without turning it into functions.',
      ],
      migrateDoc: 'deploy-from-source',
      migrateLabel: 'Deploy your backend',
      articles: [
        'move-netlify-site-api-background-jobs',
        'render-vs-netlify-site-with-background-job',
        'return-response-and-finish-work-in-background',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Netlify?',
          answer: costAnswer(
            'On Netlify Pro, $20 a month buys 3,000 credits. Ten production deploys use 150 of them, 50 GB of traffic use 1,000, and 100 GB-hours of functions use 1,000.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Netlify?',
          answer: teamAnswer(
            'On Netlify, Pro is $20 a month for any number of members, with 3,000 credits. An API in functions and a site fit there well. A worker that runs for more than 15 minutes needs another host.'
          ),
        },
        {
          question: 'Can I keep my site on Netlify and move only the API?',
          answer:
            'Yes, and it is often the best first step. Deploy the API to Gregale, then add a rewrite to netlify.toml that sends /api/* to its address with status 200. The browser still sees one domain, so there is no CORS to set up, and removing the rewrite takes you back. Netlify ends a proxied request after 26 seconds, so slow work should answer first and finish in the background.',
        },
        {
          question: 'Can Netlify host a Python, PHP or Docker backend?',
          answer:
            'No. Netlify runs JavaScript, TypeScript and Go functions, and Node.js servers. Its build image contains Python and PHP, but nothing runs them when a request comes in. On Gregale you deploy FastAPI or Django from source, and Laravel or another stack with a Dockerfile.',
        },
        {
          question: 'Can Netlify run a server that stays on?',
          answer:
            'Since December 2026 there is Netlify Server for Node.js, in Early Access. It keeps connections open and runs up to three copies on Pro. For Python, Go or your own container you need another host.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Netlify, everybody gets the new deploy at once. You notice the problem and publish the earlier deploy, which is quick.',
        },
      ],
      sources: [
        { label: 'Netlify pricing', url: 'https://www.netlify.com/pricing/' },
        {
          label: 'How credits work',
          url: 'https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/',
        },
        {
          label: 'Functions configuration',
          url: 'https://docs.netlify.com/build/functions/configuration/',
        },
        {
          label: 'Netlify Server limits',
          url: 'https://docs.netlify.com/build/server/limits/',
        },
        {
          label: 'Manage deploys',
          url: 'https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/',
        },
        {
          label: 'Split Testing',
          url: 'https://docs.netlify.com/manage/monitoring/split-testing/',
        },
        {
          label: 'Netlify Database',
          url: 'https://docs.netlify.com/build/data-and-storage/netlify-database/',
        },
      ],
    },
    {
      slug: 'vps',
      competitor: 'a VPS',
      generic: true,
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs a VPS: renting your own server against letting somebody run it. The price, the evenings it takes, and when the server is the better choice.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'At DigitalOcean, $4 a month for 512 MB, $6 for 1 GB and $24 for 4 GB. One server can hold several apps and the database.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person, but you make each login on the server yourself, and remove it when somebody leaves.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'What you write yourself. Often that is a script that pulls the code and restarts the app, with a short gap and no way back built in.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'A fixed price for the whole machine. Hetzner, for example, bills it for as long as it exists, also when it is switched off.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'The server costs the same at three in the morning as at noon.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'The machine is yours. The apps on it share one system, so a leak in one can reach the others.',
        },
        {
          topic: 'Updates',
          gregale: 'We update the servers. You update the packages inside your app.',
          them: 'Ubuntu installs security updates by itself and restarts only if you allow it. New versions of the system and everything in Docker are yours.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'You install it, watch its disk, make the backups and test that they work. A backup of the whole server at Hetzner is daily and keeps seven days.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'A second server, or a tool such as Coolify that makes them on yours.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Yes, and it is fast and lasts. Watch it: Docker keeps logs without a limit by default, and a full disk stops everything.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Any city where a company rents servers.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None. You rent the server from the first hour.',
        },
      ],
      theyFit: [
        'You like running servers, and somebody else in the team can do it when you are on holiday.',
        'Your apps are busy all day. Then a server gives you the most memory for the money.',
        'You need a disk, a MySQL or MongoDB database next to the app, or full control of the system.',
      ],
      gregaleFits: [
        'Nobody in the team wants to be the person who gets the call at night.',
        'You want new versions to go out in steps and come back by themselves.',
        'One app’s bad day must not take the others down with it.',
        'Your apps are quiet for most of the day, and there are more of them every month.',
      ],
      migrateDoc: 'compose-deploy',
      migrateLabel: 'Bring a Docker Compose file',
      articles: [
        'deploy-docker-compose-app-to-production',
        'docker-compose-vs-kubernetes-single-host',
        'prove-postgres-backup-restores',
        'railway-vs-coolify-outgrowing-one-server',
        'docker-volume-backup-restore',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with a VPS?',
          answer: costAnswer(
            'A server with 1 GB costs $6 a month at DigitalOcean and can run that app all day. Looked at alone, the server costs less. Add your hours: two hours a month for updates, backups and a full disk are worth more than the difference for most teams.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and a VPS?',
          answer: teamAnswer(
            'One $24 server with 4 GB can hold the API, the worker and the database, and a second one for staging makes it $48. You also keep the list of who can log in, and you decide who gets up when it stops.'
          ),
        },
        {
          question: 'Is a VPS less safe?',
          answer:
            'Not by itself. A server that somebody looks after is fine. The risk is the one nobody has touched for a year, with an open port, an old version of the database and a backup that was never tried.',
        },
        {
          question: 'Can I move without rewriting the app?',
          answer:
            'Usually. If it runs in Docker, bring the Dockerfile or the Compose file. The database moves with a dump. Files that the app saves on its disk have to go to object storage, and that is most of the work.',
        },
        {
          question: 'Can I use both?',
          answer:
            'Yes. Keep one busy service or a special database on the server and run the web apps on Gregale. An app here can connect to your server over the internet. A database port needs Pro or Scale, and the connection should have a password and TLS.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On your own server, everybody gets the broken version until you put the old one back by hand.',
        },
      ],
      sources: [
        {
          label: 'DigitalOcean Droplet pricing',
          url: 'https://www.digitalocean.com/pricing/droplets',
        },
        {
          label: 'Hetzner billing questions',
          url: 'https://docs.hetzner.com/cloud/billing/faq/',
        },
        {
          label: 'Hetzner backups',
          url: 'https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/',
        },
        {
          label: 'Ubuntu automatic updates',
          url: 'https://documentation.ubuntu.com/server/how-to/software/automatic-updates/',
        },
        {
          label: 'Docker logging',
          url: 'https://docs.docker.com/engine/logging/configure/',
        },
      ],
    },
    {
      slug: 'kubernetes',
      competitor: 'Kubernetes',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Kubernetes for a small team: what you get without a cluster, what a cluster costs before your first app, and when you do need one.',
      rows: [
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'At AWS and Google, $0.10 an hour for each cluster, about $73 a month, before the first machine. AWS asks $0.60 an hour when your version is too old.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'No charge per person. You write the access rules (RBAC) for each role and each namespace.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'Copies are replaced a few at a time, and only copies that report ready get traffic. Going back is a command. Sending 1% of visitors to a new version needs another tool.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By the machines in the cluster, busy or not. You choose how many there are and how full they get.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'An app keeps at least one copy running by default. Going down to zero is possible when you scale by a queue or another outside number, not by processor or memory use.',
        },
        {
          topic: 'Isolation',
          gregale: g.rows.isolation,
          them: 'Containers that share the kernel of their machine. By default every app in the cluster can connect to every other.',
        },
        {
          topic: 'Updates',
          gregale: 'We update the servers. You update the packages inside your app.',
          them: 'Each version gets fixes for about 14 months. You plan the move to the next one, for the cluster and for everything you installed in it.',
        },
        {
          topic: 'Secrets',
          gregale: 'Sealed when they are saved, and never shown again.',
          them: 'Stored without encryption unless you turn it on. Anybody with access to the API or its database can read them.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Not included. You install an operator, or use the database service of your cloud.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'You build them, with a namespace for each pull request and a tool that cleans up.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Persistent volumes, from your cloud or your own storage.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Everywhere, on any cloud or in your own building.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'The software costs nothing. Google gives $74.40 of credit a month, enough for the fee of one small cluster. The machines are extra.',
        },
      ],
      theyFit: [
        'You have people whose job is the platform, and enough services to keep them busy.',
        'You need GPUs, your own network, several clouds, or a cluster in the customer’s building.',
        'You depend on software that is delivered as a Helm chart and runs only there.',
      ],
      gregaleFits: [
        'You have five services and no platform team, and you want to spend the week on the product.',
        'You want gradual releases, previews, logs and a database on the first day, without choosing a tool for each.',
        'You do not want to pay for a cluster and its machines before the first customer arrives.',
        'You want a real wall between apps, not a rule you have to remember to write.',
      ],
      migrateDoc: 'container-deploy-image',
      migrateLabel: 'Deploy the image you already build',
      articles: [
        'managed-kubernetes-vs-self-managed-cluster',
        'docker-compose-vs-kubernetes-single-host',
        'sidecar-companions-without-kubernetes',
        'digitalocean-app-platform-vs-kubernetes',
        'docker-swarm-alternatives-without-kubernetes',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Kubernetes?',
          answer: costAnswer(
            'A cluster at AWS or Google costs about $73 a month before you add machines, a load balancer and storage. The larger cost is the person who looks after it.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Kubernetes?',
          answer: teamAnswer(
            'On Kubernetes, the cluster is about $73 a month at AWS or Google before the machines and the database. People cost nothing extra, but somebody has to write and check the access rules.'
          ),
        },
        {
          question: 'Will we outgrow Gregale and need Kubernetes later?',
          answer:
            'Maybe, and that is fine. Your app stays a normal container that listens on a port, and your data stays in PostgreSQL. Both move to a cluster without a rewrite. Start the cluster on the day you can name what you need it for.',
        },
        {
          question: 'Can I bring my YAML files?',
          answer:
            'No. Bring the image. A deployment, a service, an ingress and an autoscaler become one app here, and their settings are a few lines or nothing. Look at your resource limits and health checks before you move, because those numbers are still useful.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Kubernetes, a rollout stops when new copies do not become ready. A version that starts well and then answers with errors goes to everybody, until you undo it.',
        },
      ],
      sources: [
        { label: 'Amazon EKS pricing', url: 'https://aws.amazon.com/eks/pricing/' },
        {
          label: 'Google Kubernetes Engine pricing',
          url: 'https://cloud.google.com/kubernetes-engine/pricing',
        },
        {
          label: 'Kubernetes Deployments',
          url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
        },
        {
          label: 'Horizontal Pod Autoscaling',
          url: 'https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/',
        },
        {
          label: 'Kubernetes Secrets',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/',
        },
        {
          label: 'Network Policies',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
        },
        {
          label: 'Patch releases',
          url: 'https://kubernetes.io/releases/patch-releases/',
        },
        { label: 'RBAC', url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/' },
      ],
    },
    {
      slug: 'firebase',
      competitor: 'Firebase',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Firebase: a place to run your own backend against a backend you call from the app. Data, limits on cost, releases and leaving compared.',
      rows: [
        {
          topic: 'What it is',
          gregale:
            'A place to run your own backend, in any language, with managed PostgreSQL, storage and releases around it.',
          them: 'A set of Google services that a mobile or web app calls directly: a document database, sign-in, files, push messages and functions.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Blaze has no monthly price. You pay for what each product uses beyond the free amounts, on a Google Cloud bill.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: access to a project is managed in Google Cloud IAM, which is free.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'App Hosting and Hosting can go back to an earlier version at once. A deploy of a function updates the one that is live.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By calls, memory and processor time for functions, with 2 million calls a month included and $0.40 for each million after that. Firestore counts each document that is read or written.',
        },
        {
          topic: 'A limit on the bill',
          gregale:
            'A paid plan always has a cap on what you pay beyond it. When it is reached, the apps stop.',
          them: 'Budgets send a message. For Functions, App Hosting, AI Logic and Extensions a budget can also pause the service. For Firestore, Hosting and the others there is no such stop.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Functions run only when called. To avoid a slow first call you can keep a minimum of copies ready, and you pay for them.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'SQL Connect puts an API on a Cloud SQL database. After a trial of 3 months, the database starts at $9.37 a month. Firestore, the usual choice, is not SQL.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Hosting has preview channels for the pages of a site. The backend behind them is the same project unless you make a second one.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'You choose a region for each function and database, in many parts of the world.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'Spark has daily amounts for each product, such as 50,000 reads and 20,000 writes in Firestore. A product that is used up is off until the next period. Functions and App Hosting are not part of it.',
        },
      ],
      theyFit: [
        'You build a mobile app that must work without a connection and catch up later. Firestore does this on the phone, and Gregale has nothing like it.',
        'You want sign-in, push messages and crash reports for iOS and Android from one company.',
        'You do not want a server at all, and your data fits into documents.',
      ],
      gregaleFits: [
        'Your data has relations, and you want normal SQL instead of copies of the same document in three places.',
        'You are afraid of a night with ten million reads. Here the bill has a cap, and the app stops at it.',
        'Your backend is a real program with its own packages: Python, Go, a container.',
        'You want to be able to leave. Your code is a normal web server and your data is a normal PostgreSQL database.',
      ],
      migrateDoc: 'deploy-from-source',
      migrateLabel: 'Deploy your own backend',
      articles: [
        'supabase-vs-firebase-offline-mobile',
        'firestore-rules-to-postgres-row-level-security',
        'stop-bot-traffic-cloud-bill-shock',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Firebase?',
          answer: costAnswer(
            'Firebase has no fixed price: a small app can cost nothing and a busy one depends on how many documents each screen reads. ' +
              'Count the reads of one screen, multiply them by your visits, and compare that number.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Firebase?',
          answer: teamAnswer(
            'Firebase has no price per person and no monthly price, so there is no total to quote. A worker that runs all day and a SQL database are the parts to price first: SQL Connect starts at $9.37 a month after its trial.'
          ),
        },
        {
          question: 'Can I keep Firebase sign-in and move the rest?',
          answer:
            'Yes, and it is a good first step. Your app sends the Firebase token with each request, and your server on Gregale checks it with the Firebase library. Users notice nothing.',
        },
        {
          question: 'How do I move my Firestore data to PostgreSQL?',
          answer:
            'There is no button for it. You design tables, write a script that reads the collections and inserts rows, and run both for a while. The rules that you wrote for Firestore become checks in your server or rules in the database. Plan days and not an hour.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Firebase, you go back to an earlier version of a site yourself, and a function is repaired with another deploy.',
        },
      ],
      sources: [
        { label: 'Firebase pricing', url: 'https://firebase.google.com/pricing' },
        {
          label: 'Firebase plans',
          url: 'https://firebase.google.com/docs/projects/billing/firebase-pricing-plans',
        },
        {
          label: 'Avoid surprise bills',
          url: 'https://firebase.google.com/docs/projects/billing/avoid-surprise-bills',
        },
        {
          label: 'Functions quotas',
          url: 'https://firebase.google.com/docs/functions/quotas',
        },
        {
          label: 'App Hosting rollouts',
          url: 'https://firebase.google.com/docs/app-hosting/rollouts',
        },
        { label: 'SQL Connect', url: 'https://firebase.google.com/docs/sql-connect' },
        {
          label: 'Hosting channels and releases',
          url: 'https://firebase.google.com/docs/hosting/manage-hosting-resources',
        },
        {
          label: 'Firebase project access',
          url: 'https://firebase.google.com/docs/projects/iam/overview',
        },
        { label: 'Google Cloud IAM pricing', url: 'https://cloud.google.com/iam/pricing' },
      ],
    },
    {
      slug: 'aws-lambda',
      competitor: 'AWS Lambda',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs AWS Lambda: one platform for a web backend against the function service of AWS. Time limits, the first call, releases, cost and setup.',
      rows: [
        {
          topic: 'What it is',
          gregale:
            'A platform for web apps, functions and containers. The address, the database, logs and safe releases are part of it.',
          them: 'A service that runs your code when something happens in AWS. You connect it with other services for the database, the logs and the rest.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'There is no plan. You pay $0.20 for each million requests and for the memory and time of each run.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: AWS IAM has no additional charge. You write the policies for each person and each function.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'An update takes over at once. For a gradual release you make versions and an alias with weights, and set the alarms that take it back.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By memory and time, in milliseconds. A classic function handles one request at a time, so a slow database call is paid for each request. The new Web Functions handle several and bill the time the processor works.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Nothing runs between calls. The next call after a pause starts a new copy. SnapStart makes that faster for Java, Python and .NET, and you can pay to keep copies ready.',
        },
        {
          topic: 'How long a request may run',
          gregale:
            'From 30 seconds on Free to 15 minutes on Scale. Split longer work into the steps of a workflow.',
          them: 'A function may run for 30 minutes. Behind an API Gateway HTTP API, the answer must come within 30 seconds.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Not part of Lambda. Teams add RDS or Aurora, a private network, and often a proxy so that many copies do not use up the connections.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Not built in. You describe the whole setup as code and create it once more for each branch.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'A folder for temporary files, from 512 MB to 10 GB.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'AWS has 40 regions around the world.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: '1 million requests and 400,000 GB-seconds a month at no charge. The services around it have their own prices.',
        },
      ],
      theyFit: [
        'The work starts in AWS: a file in S3, a row in DynamoDB, a message in SQS.',
        'You need a certain region, a compliance report today, or a contract with an uptime number.',
        'Your company already has people, rules and tools for AWS.',
      ],
      gregaleFits: [
        'You have a web app or an API and want one command instead of ten services.',
        'You want to deploy a normal server, in Express, FastAPI or a container, and not a handler for each route.',
        'You want gradual releases that go back by themselves, without building them from alarms and aliases.',
        'You want to know the most you can pay in a month before the month starts.',
      ],
      migrateDoc: 'functions',
      migrateLabel: 'Write a function on Gregale',
      articles: [
        'aws-lambda-timeout-limit',
        'lambda-provisioned-concurrency-cost',
        'call-one-serverless-function-from-another',
        'api-gateway-vs-alb-cost',
        'sqs-vs-eventbridge',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with AWS Lambda?',
          answer: costAnswer(
            'For a few thousand calls a month, Lambda itself costs nothing. The bill comes from what stands around it: the database that runs all day, the gateway, the logs and the network. ' +
              'Compare the whole list and not only the functions.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and AWS Lambda?',
          answer: teamAnswer(
            'AWS charges nothing per person, and the functions may cost very little. The database that runs all day, the gateway and the logs make the bill. A worker that waits for jobs becomes a queue and a function.'
          ),
        },
        {
          question: 'Can I move a Lambda function without rewriting it?',
          answer:
            'The code that does the work moves as it is. The outer part changes, because a Lambda handler gets an AWS event and a function here gets a web request. If your function already contains Express or FastAPI, deploy that app directly and delete the adapter.',
        },
        {
          question: 'Can an app on Gregale use S3 or DynamoDB?',
          answer:
            'Yes, over the internet with an AWS key that you save as a secret. There is no private connection to your AWS network, and AWS bills the data that leaves it.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Lambda, the new code serves everybody at once unless you set up an alias with weights and alarms.',
        },
      ],
      sources: [
        { label: 'Lambda pricing', url: 'https://aws.amazon.com/lambda/pricing/' },
        {
          label: 'Lambda quotas',
          url: 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html',
        },
        {
          label: 'Weighted alias',
          url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuring-alias-routing.html',
        },
        {
          label: 'Web Functions',
          url: 'https://docs.aws.amazon.com/lambda/latest/dg/web-functions.html',
        },
        {
          label: 'SnapStart',
          url: 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html',
        },
        {
          label: 'HTTP API quotas',
          url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html',
        },
        {
          label: 'AWS regions',
          url: 'https://aws.amazon.com/about-aws/global-infrastructure/regions_az/',
        },
        {
          label: 'AWS IAM',
          url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html',
        },
      ],
    },
    {
      slug: 'deno-deploy',
      competitor: 'Deno Deploy',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Deno Deploy: Deno Deploy closes in April 2027. What it offers until then, what moves without changes and what you have to replace.',
      rows: [
        {
          topic: 'The next months',
          gregale: 'Open for new apps.',
          them: 'Deno said on October 9, 2026 that its team joins Cloudflare. Deno Deploy runs for about six more months and ends in April 2027. Paying customers get help with a move to Cloudflare Workers.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Pro costs $20 a month with 5 million requests, 50 hours of processor time, 750 GiB-hours of memory, 200 GiB of traffic and 50 apps.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Pro: $20 a month for up to 10 members. Free holds 3. Every member has the rights of an owner.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A new revision takes over the production timeline. You can make an earlier revision active again.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By requests, processor time, memory and traffic. Beyond the Pro plan, $2 for each million requests and $0.10 for each hour of processor time.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'An app stops between 5 seconds and 10 minutes after its last request. The next one starts it from zero.',
        },
        {
          topic: 'How Deno code runs',
          gregale:
            'In a container with the official Deno image. You add a Dockerfile of a few lines. There is no build made for Deno.',
          them: 'Directly from your repository, without a Dockerfile.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'You link a PostgreSQL database from another company, or create one from Prisma. Deno KV is built in.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'Each branch gets its own address.',
        },
        {
          topic: 'Local disk',
          gregale: g.rows.disk,
          them: 'Each copy of an app has its own files. They are not shared.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: '1 million requests, 10 hours of processor time, 150 GiB-hours of memory and 20 GiB of traffic a month, for 10 apps.',
        },
      ],
      theyFit: [
        'Your app has to live only until spring, for a course or an event.',
        'You plan to go to Cloudflare Workers anyway. Then stay, and use the help that Deno offers for that move.',
        'Your app must answer from many places in the world. In that case look at Cloudflare Workers, not at us.',
      ],
      gregaleFits: [
        'You want to keep Deno.serve and your packages as they are, and not rewrite the app for Workers.',
        'Your app talks to PostgreSQL, and you want both in one place.',
        'Your work takes longer or needs more memory than a small web handler.',
        'You want to move once and early, and test it for some weeks before April.',
      ],
      migrateDoc: 'container-compatibility',
      migrateLabel: 'What a container needs',
      articles: [
        'deno-deploy-shutdown-april-2027-alternatives',
        'deploy-docker-container-scale-to-zero-no-rewrite',
        'test-docker-image-boots-before-deploy',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Deno Deploy?',
          answer: costAnswer(
            'Deno Deploy Pro costs $20 a month until it closes. A small app fits into its free plan today, so for a hobby project the move is about time and not about money.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Deno Deploy?',
          answer: teamAnswer(
            'Deno Deploy Pro is $20 a month for up to 10 members, and the PostgreSQL database comes from another company. It closes in April 2027, so compare the price of the place you move to.'
          ),
        },
        {
          question: 'Does my Deno code run on Gregale without changes?',
          answer:
            'A normal web server does. We deployed a small Deno.serve app with a Dockerfile of six lines on December 26, 2026, and it answered 58 seconds after the command. What does not come along is Deno KV and the schedules in Deno.cron. Use PostgreSQL and a scheduled task for those.',
        },
        {
          question: 'Is there anything to watch for with Deno?',
          answer:
            'Yes, one thing. A copy of your app can start from a saved state, and Math.random in Deno then may give the same numbers in two copies. Use crypto.randomUUID or crypto.getRandomValues for tokens and IDs, as you should anyway.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Deno Deploy, a new revision serves everybody, and you make the earlier one active again yourself.',
        },
      ],
      sources: [
        { label: 'Deno joins Cloudflare', url: 'https://deno.com/blog/cloudflare' },
        { label: 'Deno Deploy pricing', url: 'https://deno.com/deploy/pricing' },
        { label: 'Deno Deploy docs', url: 'https://docs.deno.com/deploy/' },
        {
          label: 'Timelines and rollback',
          url: 'https://docs.deno.com/deploy/reference/timelines/',
        },
        {
          label: 'Databases',
          url: 'https://docs.deno.com/deploy/reference/databases/',
        },
        { label: 'Runtime', url: 'https://docs.deno.com/deploy/reference/runtime/' },
        {
          label: 'Deno Deploy organizations',
          url: 'https://docs.deno.com/deploy/reference/organizations/',
        },
      ],
    },
    {
      slug: 'laravel-cloud',
      competitor: 'Laravel Cloud',
      publishedOn: '2026-12-26',
      checkedOn: '2026-12-31',
      summary:
        'Gregale vs Laravel Cloud: a platform for any language against one made by the Laravel team. Queues, sleep, releases, databases and price compared.',
      rows: [
        {
          topic: 'What it is',
          gregale:
            'A platform for apps in any language. Laravel runs in a container that Gregale builds from your repository.',
          them: 'A platform made by the Laravel team. It knows queues, the scheduler and Octane, and also runs Symfony, Node.js, Python, Rails, Go and Rust apps.',
        },
        {
          topic: 'Lowest paid plan',
          gregale: g.rows.paid,
          them: 'Starter costs $5 a month plus use, with $5 of credit. Growth costs $20 a month plus use and adds autoscaling and unlimited previews.',
        },
        {
          topic: 'A team of five',
          gregale: g.rows.team,
          them: 'Nothing per person: users are unlimited on every plan. Roles and permissions start with Growth, $20 a month plus use.',
        },
        {
          topic: 'Releases',
          gregale: g.rows.releases,
          them: 'A new version replaces the old one without a break. You can go back one step, to the version that was live before.',
        },
        {
          topic: 'How compute is billed',
          gregale: g.rows.billing,
          them: 'By the size of the app and the time it is awake. Databases, caches and queues are billed on their own.',
        },
        {
          topic: 'Idle apps',
          gregale: g.rows.idle,
          them: 'Flex sizes can sleep after a time you choose. The new ones wake in under half a second. A job in the queue of a sleeping app waits until the app is awake, unless you use managed queues.',
        },
        {
          topic: 'Queues and the scheduler',
          gregale:
            'No worker that runs all day. A scheduled task wakes the app and works through the queue, for example every minute.',
          them: 'Built in. You add a managed queue or a worker in the dashboard, and scheduled tasks run without a server of your own.',
        },
        {
          topic: 'Postgres',
          gregale: g.rows.postgres,
          them: 'Serverless Postgres that can sleep and go back in time, and MySQL. You attach them in the dashboard.',
        },
        {
          topic: 'Preview environments',
          gregale: g.rows.previews,
          them: 'For one app on Starter, without a limit from Growth on.',
        },
        {
          topic: 'A limit on the bill',
          gregale:
            'A paid plan always has a cap on what you pay beyond it. When it is reached, the apps stop.',
          them: 'You can set a limit that sends a message or stops all compute.',
        },
        {
          topic: 'Regions',
          gregale: g.rows.regions,
          them: 'Nine, in North America, Europe and Asia-Pacific.',
        },
        {
          topic: 'Free plan',
          gregale: g.rows.free,
          them: 'None. The first month of Starter is free.',
        },
      ],
      theyFit: [
        'Your product is a Laravel app and will stay one. The people who write the framework also run the platform.',
        'You depend on queues that work all day, on Horizon or on websockets with Reverb.',
        'You need MySQL as a managed database, or a region close to your users.',
      ],
      gregaleFits: [
        'Laravel is one part, and next to it you have a Python service, a Node.js worker or a container.',
        'You want a new version to meet 1% of your visitors first and go back by itself.',
        'You have several small apps that sleep most of the day. Hobby holds five of them.',
        'You want to go back further than one version.',
      ],
      migrateDoc: 'deploy-laravel',
      migrateLabel: 'Deploy a Laravel app',
      articles: [
        'host-laravel-app-queue-worker-database',
        'laravel-cloud-vs-aws-pricing',
        'laravel-horizon-restart-without-losing-jobs',
        'laravel-octane-vs-php-fpm',
      ],
      faq: [
        {
          question: 'How much does Gregale cost compared with Laravel Cloud?',
          answer: costAnswer(
            'Laravel Cloud starts at $5 a month plus use, so one small app can cost less there. ' +
              'With a database, a cache and several apps, add up each line, because they are billed on their own.'
          ),
        },
        {
          question: 'What does a team of five pay on Gregale and Laravel Cloud?',
          answer: teamAnswer(
            'Laravel Cloud doesn’t charge per person. With roles for the team, Growth is $20 a month plus use, and the app, the database and the queue are each billed on top. Its calculator adds them up for your hours.'
          ),
        },
        {
          question: 'Do Laravel queues work on Gregale?',
          answer:
            'Yes, in another way. There is no worker that waits all day. A scheduled task opens a route in your app every minute, and the app works until the queue is empty. For emails and small jobs that is enough. If a job must start in the same second, Laravel Cloud fits better.',
        },
        {
          question: 'Do I have to write a Dockerfile for Laravel?',
          answer:
            'You need one, and our guide has it ready to copy. It installs the PHP extensions, builds the front end and runs the migrations before each release.',
        },
        {
          question: 'What happens if a release breaks?',
          answer:
            'On Gregale, a production release first gets 1% of traffic, then 10%, 50% and 100%, and rolls back on its own if 5xx errors rise. On Laravel Cloud, everybody gets the new version at once, and you can go back to the one before it.',
        },
      ],
      sources: [
        { label: 'Laravel Cloud pricing and regions', url: 'https://laravel.com/cloud/pricing' },
        { label: 'Compute', url: 'https://laravel.com/cloud/docs/compute' },
        { label: 'Queues', url: 'https://laravel.com/cloud/docs/queues' },
        { label: 'Deployments', url: 'https://laravel.com/cloud/docs/deployments' },
        { label: 'Spending limits', url: 'https://laravel.com/cloud/docs/spending-limits' },
        {
          label: 'Serverless Postgres',
          url: 'https://laravel.com/cloud/docs/resources/databases/postgres',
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
  'supabase',
  'netlify',
  'vps',
  'kubernetes',
  'firebase',
  'aws-lambda',
  'deno-deploy',
  'laravel-cloud',
] as const;
