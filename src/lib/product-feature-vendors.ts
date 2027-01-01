import type { FeatureVendors } from './feature-vendors.ts';

/**
 * Dated vendor sections for the product pages in `product-features.ts`.
 * Same rules as `feature-vendors.ts`: each row restates the vendor's own page
 * as read on `checkedOn`.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
const CHECKED_ON = '2026-12-25';

export const PRODUCT_FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  'how-gregale-works': {
    heading: 'How Render, Railway, Fly.io, Vercel and Heroku put a new version live',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Deploys from Git with your build command or a Dockerfile. It starts a new instance and switches to it when it is ready. A service with a persistent disk stops for a moment.',
      },
      {
        platform: 'Railway',
        approach:
          'Builds with Railpack or your Dockerfile. If you set up a health check, the new version gets traffic only after the check passes.',
      },
      {
        platform: 'Fly.io',
        approach:
          'One command builds and releases. It replaces machines one at a time by default. Canary and blue-green are settings you choose.',
      },
      {
        platform: 'Vercel',
        approach:
          'Every deployment has its own address. Rolling Releases, which start with a part of the users, are on Pro for one project and on Enterprise.',
      },
      {
        platform: 'Heroku',
        approach:
          'A Git push builds with buildpacks. Preboot starts new dynos before the old ones stop. You turn it on for each app, on standard and performance dynos.',
      },
      {
        platform: 'Gregale',
        approach:
          'Deploys from Git or your folder, with or without a Dockerfile. A new version of a live app starts at 1% of requests by default, on every plan, and goes back by itself if errors rise.',
      },
    ],
    sources: [
      { label: 'Render deploys', url: 'https://render.com/docs/deploys' },
      { label: 'Railway builds', url: 'https://docs.railway.com/builds' },
      {
        label: 'Railway health checks',
        url: 'https://docs.railway.com/deployments/healthchecks',
      },
      { label: 'Fly.io deploys', url: 'https://docs.fly.io/launch/deploy' },
      { label: 'Vercel Rolling Releases', url: 'https://vercel.com/docs/rolling-releases' },
      {
        label: 'How Heroku works',
        url: 'https://devcenter.heroku.com/articles/how-heroku-works',
      },
      { label: 'Heroku preboot', url: 'https://devcenter.heroku.com/articles/preboot' },
    ],
  },
  'one-platform': {
    heading: 'How much of a backend Render, Railway, Fly.io, Vercel and Heroku cover',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Hosting, Postgres, a Valkey cache and previews from the Pro workspace up. No file buckets in the documentation.',
      },
      {
        platform: 'Railway',
        approach:
          'Hosting, Postgres, Redis, private buckets and an environment for each pull request. Close to the same idea.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Hosting in many regions and Managed Postgres. The cache comes from Upstash and buckets from Tigris, both created from the Fly.io command line.',
      },
      {
        platform: 'Vercel',
        approach:
          'Hosting for frontends and functions, file storage, flags and an AI gateway. Databases come from other companies in its Marketplace.',
      },
      {
        platform: 'Heroku',
        approach:
          'Hosting, Postgres and a key-value store. Files and error tracking come from add-ons or your own accounts.',
      },
      {
        platform: 'Gregale',
        approach:
          'Hosting, Postgres, buckets and previews are generally available. The cache, flags, AI gateway, Data API, error tracking and alerts are in beta. One bill, one region.',
      },
    ],
    sources: [
      { label: 'Render Key Value', url: 'https://render.com/docs/key-value' },
      {
        label: 'Render preview environments',
        url: 'https://render.com/docs/preview-environments',
      },
      { label: 'Railway buckets', url: 'https://docs.railway.com/storage-buckets' },
      { label: 'Railway environments', url: 'https://docs.railway.com/environments' },
      { label: 'Upstash on Fly.io', url: 'https://fly.io/docs/upstash/redis/' },
      { label: 'Tigris on Fly.io', url: 'https://fly.io/docs/tigris/' },
      { label: 'Vercel Postgres', url: 'https://vercel.com/docs/postgres' },
      { label: 'Vercel Flags', url: 'https://vercel.com/docs/flags' },
      { label: 'Heroku and S3', url: 'https://devcenter.heroku.com/articles/s3' },
    ],
  },
  'managed-postgres': {
    heading: 'How Render, Railway, Fly.io, Heroku and Vercel run Postgres',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Managed Postgres with recovery to a point in time on paid databases: the past 3 days on a Hobby workspace, 7 days on higher ones. The recovery creates a new database.',
      },
      {
        platform: 'Railway',
        approach:
          'A single Postgres node that you can convert to a high-availability cluster. Point-in-time recovery restores into a new service, and volume backups run daily, weekly or monthly.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Managed Postgres with high availability and backups on every plan. Prices start at $4 a month for the 256 MB Developer size and $38 for Basic, where storage costs another $0.28 for each GB.',
      },
      {
        platform: 'Heroku',
        approach:
          'Heroku Postgres is an add-on. Rollback creates a new database from an earlier time and leaves the original as it is.',
      },
      {
        platform: 'Vercel',
        approach:
          'No database of its own any more. You connect a Postgres provider from the Vercel Marketplace.',
      },
      {
        platform: 'Gregale',
        approach:
          'PostgreSQL 15 to 18 from Hobby up, with a 7-day restore window on every plan that has databases, temporary copies, and sleep when idle. One zone, no standby server.',
      },
    ],
    sources: [
      {
        label: 'Render recovery and backups',
        url: 'https://render.com/docs/postgresql-backups',
      },
      { label: 'Railway PostgreSQL', url: 'https://docs.railway.com/databases/postgresql' },
      {
        label: 'Railway point-in-time recovery',
        url: 'https://docs.railway.com/volumes/point-in-time-recovery',
      },
      { label: 'Fly.io Postgres', url: 'https://docs.fly.io/postgres' },
      {
        label: 'Heroku Postgres rollback',
        url: 'https://devcenter.heroku.com/articles/heroku-postgres-rollback',
      },
      { label: 'Vercel Postgres', url: 'https://vercel.com/docs/postgres' },
    ],
  },
  'object-storage': {
    heading: 'How Railway, Fly.io, Vercel, Heroku and Render store files',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Railway',
        approach:
          'Private S3-compatible buckets with presigned URLs. Public buckets are not supported.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Creates buckets at Tigris, a partner, with one command. They are private by default and spread around the world.',
      },
      {
        platform: 'Vercel',
        approach:
          'Vercel Blob, with private or public stores and signed URLs. You choose private or public when you create the store and cannot change it later.',
      },
      {
        platform: 'Heroku',
        approach:
          'The guide uses your own Amazon S3 account and IAM user. An add-on, Bucketeer, works without an AWS account. Files on a dyno’s disk do not last.',
      },
      {
        platform: 'Render',
        approach:
          'The documentation lists persistent disks and no bucket product. A service with a disk cannot run more than one instance.',
      },
      {
        platform: 'Gregale',
        approach:
          'Private S3-compatible buckets on every plan, connected to the app with one command. Upload links that write once. One region, and no file versions yet.',
      },
    ],
    sources: [
      { label: 'Railway buckets', url: 'https://docs.railway.com/storage-buckets' },
      { label: 'Tigris on Fly.io', url: 'https://docs.fly.io/tigris' },
      { label: 'Vercel Blob', url: 'https://vercel.com/docs/vercel-blob' },
      { label: 'Heroku and S3', url: 'https://devcenter.heroku.com/articles/s3' },
      { label: 'Render persistent disks', url: 'https://render.com/docs/disks' },
    ],
  },
  'pull-request-previews': {
    heading: 'How Render, Railway, Vercel, Heroku and Fly.io preview a pull request',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Preview environments need a Pro workspace or higher. They create fresh copies of services and databases without the data, and are billed like other services.',
      },
      {
        platform: 'Railway',
        approach:
          'Creates an environment for each pull request and deletes it when the pull request is merged or closed.',
      },
      {
        platform: 'Vercel',
        approach:
          'Automatic preview deployments for each branch and pull request of the project connected to the repository.',
      },
      {
        platform: 'Heroku',
        approach:
          'Review apps, charged like normal apps for the time they exist. They are not created by themselves for pull requests from forks of public repositories.',
      },
      {
        platform: 'Fly.io',
        approach: 'You add a GitHub Actions workflow that creates and removes the app.',
      },
      {
        platform: 'Gregale',
        approach:
          'On for each connected repository, on every plan. The app and its declared services run at a separate address, without production values, and are removed 24 hours after the pull request closes.',
      },
    ],
    sources: [
      {
        label: 'Render preview environments',
        url: 'https://render.com/docs/preview-environments',
      },
      { label: 'Railway environments', url: 'https://docs.railway.com/environments' },
      { label: 'Vercel environments', url: 'https://vercel.com/docs/deployments/environments' },
      {
        label: 'Heroku review apps',
        url: 'https://devcenter.heroku.com/articles/github-integration-review-apps',
      },
      {
        label: 'Fly.io review apps guide',
        url: 'https://docs.fly.io/blueprints/review-apps-guide',
      },
    ],
  },
  'error-tracking-and-logs': {
    heading: 'How Vercel, Railway, Render, Heroku and Fly.io show errors and logs',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Vercel',
        approach:
          'Alerts on Pro and Enterprise for unusual errors on a route and for unusual usage. More detail comes with Observability Plus, a paid extra.',
      },
      {
        platform: 'Railway',
        approach:
          'Logs for 3, 7, 30 or up to 90 days by plan. Email monitors watch CPU, memory, disk and traffic.',
      },
      {
        platform: 'Render',
        approach:
          'Logs for 7, 14 or 30 days by plan, forwarding to other tools, and email or Slack messages about failed deploys.',
      },
      {
        platform: 'Heroku',
        approach:
          'Keeps the last 1,500 log lines for up to a week. You add a drain or an add-on for more.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Metrics with Prometheus and Grafana, and log search in beta. New Sentry projects can no longer be created through Fly.io.',
      },
      {
        platform: 'Gregale',
        approach:
          'Logs for 1, 7, 30 or 90 days by plan. From Hobby up, in beta: grouped errors without an SDK, routes that got worse after a release, and alerts to Slack, PagerDuty, email or a webhook.',
      },
    ],
    sources: [
      { label: 'Vercel alerts', url: 'https://vercel.com/docs/alerts' },
      { label: 'Railway logs', url: 'https://docs.railway.com/observability/logs' },
      { label: 'Railway observability', url: 'https://docs.railway.com/observability' },
      { label: 'Render logs', url: 'https://render.com/docs/logging' },
      { label: 'Render notifications', url: 'https://render.com/docs/notifications' },
      { label: 'Heroku logging', url: 'https://devcenter.heroku.com/articles/logging' },
      { label: 'Fly.io monitoring', url: 'https://docs.fly.io/monitoring' },
      { label: 'Fly.io and Sentry', url: 'https://docs.fly.io/monitoring/sentry' },
    ],
  },
  'ai-gateway': {
    heading: 'How Vercel, Cloudflare, LiteLLM and OpenRouter limit AI spending',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Vercel AI Gateway',
        approach:
          'Budgets for a team, project, API key or user. The request that crosses the budget can still finish, and later ones get a 402.',
      },
      {
        platform: 'Cloudflare AI Gateway',
        approach:
          'Spend limits based on metadata, being replaced by policies since December 2026. Counting has a delay, so a burst can pass the limit for a short time.',
      },
      {
        platform: 'LiteLLM',
        approach: 'A proxy that you run yourself, with budgets for users, keys and teams.',
      },
      {
        platform: 'OpenRouter',
        approach:
          'One account for many models. Each API key can have a credit limit that resets every day, week or month, and workspaces can have budgets.',
      },
      {
        platform: 'Gregale',
        approach:
          'Token and cost limits for the app, a customer or a user, checked before each call goes out. You use your own provider account. In beta from Hobby up.',
      },
    ],
    sources: [
      {
        label: 'Vercel AI Gateway budgets',
        url: 'https://vercel.com/docs/ai-gateway/observability-and-spend/budgets',
      },
      {
        label: 'Cloudflare AI Gateway spend limits',
        url: 'https://developers.cloudflare.com/ai-gateway/features/spend-limits/',
      },
      { label: 'LiteLLM budgets', url: 'https://docs.litellm.ai/docs/proxy/budgets' },
      {
        label: 'OpenRouter key limits',
        url: 'https://openrouter.ai/docs/guides/overview/auth/management-api-keys',
      },
    ],
  },
  'feature-flags': {
    heading: 'How LaunchDarkly, PostHog, Vercel and Statsig handle feature flags',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'LaunchDarkly',
        approach:
          'A specialist for flags. Progressive rollouts raise the share of users in steps, and there is a separate flag type for emergency switches.',
      },
      {
        platform: 'PostHog',
        approach:
          'Flags next to product analytics, session replay and experiments, so you can watch what people with the flag did.',
      },
      {
        platform: 'Vercel',
        approach:
          'Its own flag service with targeting rules, or a provider from the Marketplace. The dashboard shows both.',
      },
      {
        platform: 'Statsig',
        approach:
          'Feature gates with targeting rules, scheduled rollouts and simple A/B results built in.',
      },
      {
        platform: 'Gregale',
        approach:
          'Flags on every plan for apps you run here, in beta: targeting, staged rollouts, a switch that works on the next request, and events split by flag from Hobby up.',
      },
    ],
    sources: [
      {
        label: 'LaunchDarkly progressive rollouts',
        url: 'https://launchdarkly.com/docs/home/releases/progressive-rollouts',
      },
      {
        label: 'LaunchDarkly kill switch flags',
        url: 'https://launchdarkly.com/docs/home/flags/killswitch',
      },
      { label: 'PostHog feature flags', url: 'https://posthog.com/docs/feature-flags' },
      { label: 'Vercel Flags', url: 'https://vercel.com/docs/flags' },
      {
        label: 'Statsig feature flags',
        url: 'https://docs.statsig.com/feature-flags/overview',
      },
    ],
  },
  'redis-compatible-cache': {
    heading: 'How Render, Railway, Fly.io, Heroku and Upstash run a Redis cache',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Key Value runs Valkey 8. Paid instances save data to disk by default. The internal address has no password unless you turn one on, and an external address is optional.',
      },
      {
        platform: 'Railway',
        approach:
          'A single Redis node, private by default, that you can convert to a high-availability cluster. Public access goes through a TCP proxy.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Upstash for Redis, created from the Fly.io command line, with read replicas in other regions. You pay for use or a fixed price.',
      },
      {
        platform: 'Heroku',
        approach:
          'Key-Value Store as an add-on from $3 a month. The smallest plan does not keep data after a restart. All plans require TLS.',
      },
      {
        platform: 'Upstash',
        approach:
          'A free database, then $0.20 for each 100,000 commands, or fixed plans from $10 a month.',
      },
      {
        platform: 'Gregale',
        approach:
          'Valkey in its own virtual machine from Hobby up, in beta. Private only, sleeps with its data when idle, and uses the running hours in your plan. No replica.',
      },
    ],
    sources: [
      { label: 'Render Key Value', url: 'https://render.com/docs/key-value' },
      { label: 'Railway Redis', url: 'https://docs.railway.com/databases/redis' },
      { label: 'Upstash on Fly.io', url: 'https://fly.io/docs/upstash/redis/' },
      {
        label: 'Heroku Key-Value Store',
        url: 'https://devcenter.heroku.com/articles/heroku-redis',
      },
      { label: 'Upstash pricing', url: 'https://upstash.com/docs/redis/overall/pricing' },
    ],
  },
  'custom-domains': {
    heading: 'How Render, Railway, Vercel, Heroku and Fly.io handle custom domains',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'A number of domains is included in each plan, then each one costs $0.25 a month. Certificates are automatic, also for wildcards. A wildcard needs the root domain to point to Render too.',
      },
      {
        platform: 'Railway',
        approach:
          'A CNAME and a TXT record, both required. Two domains for each service on Hobby and 20 on Pro. Wildcards are supported.',
      },
      {
        platform: 'Vercel',
        approach:
          'Automatic certificates. A wildcard domain needs Vercel’s nameservers, or a delegated record for the certificate check.',
      },
      {
        platform: 'Heroku',
        approach:
          'Automatic certificates for apps in the Common Runtime. Apps in Private Spaces need your own wildcard certificate.',
      },
      {
        platform: 'Fly.io',
        approach:
          'You add a certificate for each name with one command. Wildcards need an extra DNS record to prove ownership.',
      },
      {
        platform: 'Gregale',
        approach:
          'A TXT and a CNAME record on every plan, automatic certificates and no fee for each domain. Wildcards on Pro and Scale at any DNS provider.',
      },
    ],
    sources: [
      { label: 'Render custom domains', url: 'https://render.com/docs/custom-domains' },
      {
        label: 'Railway domains',
        url: 'https://docs.railway.com/networking/domains/working-with-domains',
      },
      {
        label: 'Vercel: add a domain',
        url: 'https://vercel.com/docs/domains/working-with-domains/add-a-domain',
      },
      {
        label: 'Heroku certificate management',
        url: 'https://devcenter.heroku.com/articles/automated-certificate-management',
      },
      { label: 'Fly.io custom domains', url: 'https://fly.io/docs/networking/custom-domain/' },
    ],
  },
  'data-api': {
    heading: 'How Supabase, Neon, PostgREST and Hasura put an API on Postgres',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Supabase',
        approach:
          'Every project has a REST API made by PostgREST, with row-level security for browser calls. The secret key skips those rules, so it must stay on a server.',
      },
      {
        platform: 'Neon',
        approach:
          'A Data API compatible with PostgREST. It accepts tokens from any sign-in provider. The docs warn that a missing row rule can expose a table.',
      },
      {
        platform: 'PostgREST',
        approach:
          'A web server you run yourself. Tables and permissions in the database decide which endpoints exist.',
      },
      {
        platform: 'Hasura',
        approach:
          'An API layer over several databases, priced from $5 a month for each active model.',
      },
      {
        platform: 'Gregale',
        approach:
          'A Data API for your managed Postgres database from Hobby up, in beta. It works with supabase-js and refuses signed-in calls to tables without row-level security.',
      },
    ],
    sources: [
      { label: 'Supabase REST API', url: 'https://supabase.com/docs/guides/api' },
      { label: 'Supabase API keys', url: 'https://supabase.com/docs/guides/api/api-keys' },
      { label: 'Neon Data API', url: 'https://neon.com/docs/data-api/overview' },
      { label: 'PostgREST', url: 'https://docs.postgrest.org/en/stable/' },
      { label: 'Hasura pricing', url: 'https://hasura.io/pricing' },
    ],
  },
  'scenario-tests': {
    heading: 'How Testcontainers, Toxiproxy, AWS and Gremlin test failures',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Testcontainers',
        approach:
          'A library that starts real services such as Postgres in Docker containers from your test code.',
      },
      {
        platform: 'Toxiproxy',
        approach:
          'A TCP proxy you place between two services in a test. It adds delays, cuts connections and limits bandwidth.',
      },
      {
        platform: 'AWS Fault Injection Service',
        approach: 'A managed service that runs failure experiments on your AWS resources.',
      },
      {
        platform: 'Gremlin',
        approach:
          'A reliability platform for larger teams, with experiments on servers and clusters you already run.',
      },
      {
        platform: 'Gregale',
        approach:
          'Starts temporary copies of your app and its services from one file, breaks a call between them, checks the public answer and removes everything. In beta on every plan.',
      },
    ],
    sources: [
      {
        label: 'Introducing Testcontainers',
        url: 'https://testcontainers.com/guides/introducing-testcontainers/',
      },
      { label: 'Toxiproxy', url: 'https://github.com/Shopify/toxiproxy' },
      {
        label: 'AWS Fault Injection Service',
        url: 'https://docs.aws.amazon.com/fis/latest/userguide/what-is.html',
      },
      { label: 'Gremlin docs', url: 'https://www.gremlin.com/docs' },
    ],
  },
  'deploy-scans': {
    heading: 'How GitHub, Amazon ECR, Docker Scout and Trivy scan for problems',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'GitHub',
        approach:
          'Push protection stops a push that contains a known kind of secret. It covers public repositories; private ones need the paid Secret Protection product.',
      },
      {
        platform: 'Amazon ECR',
        approach:
          'Basic scanning checks the operating system packages in an image. Enhanced scanning uses Amazon Inspector and adds language packages.',
      },
      {
        platform: 'Docker Scout',
        approach: 'Lists what is inside an image and matches it with known vulnerabilities.',
      },
      {
        platform: 'Trivy',
        approach:
          'A scanner you run yourself on images, folders and repositories. It looks for vulnerabilities and, by default, secrets.',
      },
      {
        platform: 'Gregale',
        approach:
          'Scans the source and the finished image on every deploy, in beta on every plan. A live credential it recognizes stops the deploy; vulnerabilities do so only if you choose.',
      },
    ],
    sources: [
      {
        label: 'GitHub push protection',
        url: 'https://docs.github.com/en/code-security/concepts/secret-security/push-protection',
      },
      {
        label: 'Amazon ECR image scanning',
        url: 'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning.html',
      },
      { label: 'Docker Scout', url: 'https://docs.docker.com/scout/' },
      {
        label: 'Trivy secret scanning',
        url: 'https://trivy.dev/docs/latest/guide/scanner/secret/',
      },
    ],
  },
  teams: {
    heading: 'How Render, Railway, Vercel, Heroku and Fly.io handle teams and audit logs',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Hobby workspaces cannot add members. Admin and Developer roles on the other plans, more roles from Scale. Audit log export from Pro, covering at least 90 days.',
      },
      {
        platform: 'Railway',
        approach:
          'Admin, Member and Deployer roles with no extra price for a person. Audit logs are kept for 30 days on Pro and 18 months on Enterprise.',
      },
      {
        platform: 'Vercel',
        approach: 'Several team roles on Pro and Enterprise. Audit logs only on Enterprise.',
      },
      {
        platform: 'Heroku',
        approach:
          'Teams of up to 25 members, five teams for each account. Audit trails are for Enterprise accounts.',
      },
      {
        platform: 'Fly.io',
        approach: 'Two roles, Member and Admin.',
      },
      {
        platform: 'Gregale',
        approach:
          'Five roles and included seats from Hobby up, in beta: 10, 50 or 200 people by plan. The audit log covers 90 days on every plan, with a gap for releases made without steps.',
      },
    ],
    sources: [
      { label: 'Render team members', url: 'https://render.com/docs/team-members' },
      { label: 'Render audit logs', url: 'https://render.com/docs/audit-logs' },
      { label: 'Railway workspaces', url: 'https://docs.railway.com/projects/workspaces' },
      { label: 'Railway audit logs', url: 'https://docs.railway.com/enterprise/audit-logs' },
      { label: 'Vercel access roles', url: 'https://vercel.com/docs/rbac/access-roles' },
      { label: 'Vercel audit logs', url: 'https://vercel.com/docs/audit-log' },
      { label: 'Heroku Teams', url: 'https://devcenter.heroku.com/articles/heroku-teams' },
      { label: 'Heroku audit trails', url: 'https://devcenter.heroku.com/articles/audit-trail' },
      {
        label: 'Fly.io organization roles',
        url: 'https://fly.io/docs/security/org-roles-permissions/',
      },
    ],
  },
};
