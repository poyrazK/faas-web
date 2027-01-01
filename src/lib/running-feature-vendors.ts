import type { FeatureVendors } from './feature-vendors.ts';

/**
 * Dated vendor sections for the product pages in `running-features.ts`.
 * Same rules as `feature-vendors.ts`: each row restates the vendor's own page
 * as read on `checkedOn`.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
const CHECKED_ON = '2026-12-25';

export const RUNNING_FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  'recover-deleted-data': {
    heading: 'How Render, Railway, Fly.io, Supabase and Amazon RDS treat a delete',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Keeps no backups or snapshots of a deleted database. For a live database you can go back 3 days on Hobby and 7 days on Pro.',
      },
      {
        platform: 'Railway',
        approach:
          'A deleted volume can be restored for 48 hours with a link sent by email. After that it is gone.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Deleting an app removes its volumes and their snapshots, its secrets and its images. The docs say to copy the data first.',
      },
      {
        platform: 'Supabase',
        approach:
          'Deleting a project removes its data and the stored backups for good. Daily backups of a live project go back 7 days on Pro.',
      },
      {
        platform: 'Amazon RDS',
        approach:
          'You choose at the delete: take a final snapshot, keep the automatic backups for their retention time, or keep nothing.',
      },
      {
        platform: 'Gregale',
        approach:
          'A deleted app or database can be brought back for 7 days without preparing anything. A database can also go back to any second of the last 7 days.',
      },
    ],
    sources: [
      {
        label: 'Render Postgres',
        url: 'https://render.com/docs/postgresql-creating-connecting',
      },
      { label: 'Render backups', url: 'https://render.com/docs/postgresql-backups' },
      { label: 'Railway volumes', url: 'https://docs.railway.com/volumes/reference' },
      { label: 'Fly.io: delete an app', url: 'https://docs.fly.io/apps/delete' },
      { label: 'Supabase backups', url: 'https://supabase.com/docs/guides/platform/backups' },
      {
        label: 'Amazon RDS: delete a database',
        url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_DeleteInstance.html',
      },
    ],
  },
  'secrets-and-keys': {
    heading: 'How Render, Railway, Fly.io, Vercel and Heroku handle a changed secret',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'You choose: build again, deploy the existing build with the new value, or save it for the next deploy. Groups share values between services.',
      },
      {
        platform: 'Railway',
        approach:
          'A change is staged until you review and deploy it. A sealed variable cannot be read again in the dashboard or the API.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Setting a secret restarts the machines of the app, unless you stage it for later. Values cannot be read back.',
      },
      {
        platform: 'Vercel',
        approach:
          'A Secret can be written but not read. The project has to be deployed again before it uses the new value.',
      },
      {
        platform: 'Heroku',
        approach: 'Every change to a config variable restarts the app and creates a release.',
      },
      {
        platform: 'Gregale',
        approach:
          'A change needs no build and no deploy. New copies start with the new value before the old ones stop, and one command brings back the earlier value for 30 days.',
      },
    ],
    sources: [
      {
        label: 'Render environment variables',
        url: 'https://render.com/docs/configure-environment-variables',
      },
      { label: 'Railway variables', url: 'https://docs.railway.com/variables' },
      { label: 'Fly.io secrets', url: 'https://docs.fly.io/apps/secrets' },
      {
        label: 'Vercel secrets',
        url: 'https://vercel.com/docs/environment-variables/sensitive-environment-variables',
      },
      {
        label: 'Vercel: rotate a secret',
        url: 'https://vercel.com/docs/environment-variables/rotating-secrets',
      },
      {
        label: 'Heroku config variables',
        url: 'https://devcenter.heroku.com/articles/config-vars',
      },
    ],
  },
  reliability: {
    heading: 'How Render, Railway, Fly.io and Vercel deal with failures',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Checks each copy every few seconds. After 15 seconds of failures it gets no traffic, after 60 seconds it is restarted. Several copies run on different servers.',
      },
      {
        platform: 'Railway',
        approach:
          'Restarts a crashed service up to 10 times by default. Its production checklist recommends two copies or more, and a second region.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Starts two machines by default for an app with a public service, and has regions on several continents. Enterprise has a 99.9% uptime commitment with credits.',
      },
      {
        platform: 'Vercel',
        approach:
          'Moves incoming traffic to the next region when one is down. Automatic failover for functions is for Enterprise.',
      },
      {
        platform: 'Gregale',
        approach:
          'Restarts a crashed app inside its virtual machine, within 2 seconds in our test. A copy that hangs was replaced after 43 to 52 seconds. One region today and no uptime contract yet.',
      },
    ],
    sources: [
      { label: 'Render health checks', url: 'https://render.com/docs/health-checks' },
      { label: 'Render uptime advice', url: 'https://render.com/docs/uptime-best-practices' },
      {
        label: 'Railway restart policy',
        url: 'https://docs.railway.com/deployments/restart-policy',
      },
      {
        label: 'Railway production checklist',
        url: 'https://docs.railway.com/platform/production-readiness-checklist',
      },
      { label: 'Fly.io resilience', url: 'https://docs.fly.io/apps/app-availability' },
      { label: 'Fly.io regions', url: 'https://docs.fly.io/reference/regions' },
      { label: 'Fly.io uptime agreement', url: 'https://fly.io/legal/sla-uptime' },
      { label: 'Vercel regions', url: 'https://vercel.com/docs/regions' },
    ],
  },
  portability: {
    heading: 'How you get your app and data out of Heroku, Render, Railway, Fly.io and Vercel',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Heroku',
        approach:
          'Database backups can be downloaded. Your code should live in your own Git server: cloning it from Heroku is possible but not officially supported.',
      },
      {
        platform: 'Render',
        approach:
          'You can make and download a database backup in the dashboard. Several services are described in a file in Render’s own format.',
      },
      {
        platform: 'Railway',
        approach:
          'The database runs from an image based on the official Postgres image, and you can open it for outside connections to copy the data.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Runs any Docker image, and one command saves the configuration of an existing app in Fly.io’s format. Copy volumes before you delete the app.',
      },
      {
        platform: 'Vercel',
        approach:
          'Your framework writes its build in a documented folder format made for Vercel’s features, such as its functions, routing and cache.',
      },
      {
        platform: 'Gregale',
        approach:
          'A PostgreSQL dump, files over the S3 API, the project as a Docker Compose file and account records as JSON. Built images and secret values stay behind.',
      },
    ],
    sources: [
      {
        label: 'Heroku backups',
        url: 'https://devcenter.heroku.com/articles/heroku-postgres-backups',
      },
      {
        label: 'Heroku: clone an app',
        url: 'https://devcenter.heroku.com/articles/git-clone-heroku-app',
      },
      { label: 'Render backups', url: 'https://render.com/docs/postgresql-backups' },
      { label: 'Railway PostgreSQL', url: 'https://docs.railway.com/databases/postgresql' },
      { label: 'Fly.io configuration', url: 'https://docs.fly.io/reference/configuration' },
      { label: 'Vercel build output', url: 'https://vercel.com/docs/build-output-api' },
    ],
  },
  alerts: {
    heading: 'How Render, Railway, Fly.io, Vercel and Heroku tell you about a problem',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Email or Slack when a deploy fails, a service becomes unhealthy or a scheduled task fails.',
      },
      {
        platform: 'Railway',
        approach:
          'Email and messages in the app when CPU, memory, disk or outgoing traffic passes a limit. Webhooks also report failed deploys and crashes.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Collects the numbers but has no built-in alerts on them. You connect Grafana or your own Prometheus.',
      },
      {
        platform: 'Vercel',
        approach:
          'Alerts on unusual errors and usage by email, Slack or webhook, on Pro and Enterprise. Error alerts need the Observability Plus add-on.',
      },
      {
        platform: 'Heroku',
        approach:
          'Alerts on slow answers and failed requests, on standard dynos or higher, by email or PagerDuty.',
      },
      {
        platform: 'Gregale',
        approach:
          'Alerts on errors, slow answers, crashes, failed and missed tasks, log lines and spending from Hobby, to Slack, PagerDuty, email or a webhook. In beta.',
      },
    ],
    sources: [
      { label: 'Render notifications', url: 'https://render.com/docs/notifications' },
      { label: 'Railway observability', url: 'https://docs.railway.com/observability' },
      { label: 'Fly.io metrics', url: 'https://docs.fly.io/monitoring/metrics' },
      { label: 'Vercel alerts', url: 'https://vercel.com/docs/alerts' },
      { label: 'Heroku metrics', url: 'https://devcenter.heroku.com/articles/metrics' },
    ],
  },
  'docker-compose-projects': {
    heading: 'How Railway, Render, Fly.io, DigitalOcean and Coolify treat a Compose file',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Railway',
        approach:
          'Does not run a Compose file directly. You create one Railway service for each service in the file.',
      },
      {
        platform: 'Render',
        approach:
          'Uses its own file, render.yaml, to describe services, databases and groups of variables.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Runs all services of the file as containers inside one machine. Exactly one of them can be built from source, and volumes in the file are ignored.',
      },
      {
        platform: 'DigitalOcean',
        approach:
          'App Platform uses its own app spec in YAML for services, workers, jobs and databases.',
      },
      {
        platform: 'Coolify',
        approach:
          'Deploys the file from Git or from a text field, on a server you run yourself. It handles volumes too.',
      },
      {
        platform: 'Gregale',
        approach:
          'Reads the file and runs each service in its own virtual machine. Postgres becomes a managed database. Volumes are not kept.',
      },
    ],
    sources: [
      { label: 'Railway and Docker Compose', url: 'https://railway.com/guides/docker-compose' },
      { label: 'Render Blueprint file', url: 'https://render.com/docs/blueprint-spec' },
      {
        label: 'Fly.io: several containers in a machine',
        url: 'https://docs.fly.io/machines/guides-examples/multi-container-machines',
      },
      {
        label: 'DigitalOcean app spec',
        url: 'https://docs.digitalocean.com/products/app-platform/reference/app-spec/',
      },
      {
        label: 'Coolify and Docker Compose',
        url: 'https://coolify.io/docs/applications/builds/docker-compose',
      },
    ],
  },
  'durable-workflows': {
    heading: 'How Temporal, Inngest, Vercel, Cloudflare and Render run long processes',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Temporal',
        approach:
          'Saves the progress of a workflow and continues after a failure. Your code runs in worker processes that you host.',
      },
      {
        platform: 'Inngest',
        approach:
          'A separate service that calls your code. The free plan has 50,000 executions a month, and Pro is $99 a month with 1 million.',
      },
      {
        platform: 'Vercel',
        approach:
          'Workflows in JavaScript and TypeScript, with Python in beta. Sleeps have no maximum. You pay for each saved event and for stored data.',
      },
      {
        platform: 'Cloudflare',
        approach:
          'Workflows on the free and paid plans of Workers, with up to 10,000 steps by default on paid. Code runs in the Workers environment.',
      },
      {
        platform: 'Render',
        approach:
          'Workflows in TypeScript and Python. Each try can run for up to 24 hours, billed by the second.',
      },
      {
        platform: 'Gregale',
        approach:
          'Workflows live inside your app, in Node.js, Python or Go, next to its database. Waits last up to 30 days on Hobby, 90 on Pro and 365 on Scale. In beta.',
      },
    ],
    sources: [
      { label: 'Temporal', url: 'https://docs.temporal.io/temporal' },
      { label: 'Inngest pricing', url: 'https://www.inngest.com/pricing' },
      { label: 'Vercel Workflows', url: 'https://vercel.com/docs/workflows' },
      { label: 'Vercel Workflows limits', url: 'https://vercel.com/docs/workflows/pricing' },
      {
        label: 'Cloudflare Workflows limits',
        url: 'https://developers.cloudflare.com/workflows/reference/limits/',
      },
      { label: 'Render Workflows', url: 'https://render.com/docs/workflows' },
    ],
  },
  'scheduled-tasks': {
    heading: 'How Vercel, Render, Railway, Heroku and Cloudflare run scheduled tasks',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Vercel',
        approach:
          'Once a day on Hobby, at some point within the hour. Every minute on Pro. A failed run is not repeated, and a missed one leaves no log.',
      },
      {
        platform: 'Render',
        approach:
          'A separate service that runs a command, in UTC, for up to 12 hours. At least $1 a month for each. Failures can be sent by email or Slack.',
      },
      {
        platform: 'Railway',
        approach:
          'Starts a service that must end by itself. Runs are at least 5 minutes apart, in UTC, and one is skipped while the one before still runs.',
      },
      {
        platform: 'Heroku',
        approach:
          'Scheduler runs every 10 minutes, hour or day. Heroku says it can miss a run and suggests a clock process for important tasks.',
      },
      {
        platform: 'Cloudflare',
        approach:
          'Cron Triggers call a Worker, in UTC. A change can take up to 15 minutes to reach the whole network.',
      },
      {
        platform: 'Gregale',
        approach:
          'Calls a path of your app in the time zone you choose, every minute from Hobby and hourly on Free. Alerts cover failed and missed runs.',
      },
    ],
    sources: [
      {
        label: 'Vercel: plans and limits',
        url: 'https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing',
      },
      {
        label: 'Vercel: manage scheduled tasks',
        url: 'https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs',
      },
      { label: 'Render cron jobs', url: 'https://render.com/docs/cronjobs' },
      { label: 'Railway cron jobs', url: 'https://docs.railway.com/cron-jobs' },
      { label: 'Heroku Scheduler', url: 'https://devcenter.heroku.com/articles/scheduler' },
      {
        label: 'Cloudflare Cron Triggers',
        url: 'https://developers.cloudflare.com/workers/configuration/cron-triggers/',
      },
    ],
  },
};
