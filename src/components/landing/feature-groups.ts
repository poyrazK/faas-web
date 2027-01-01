import type { ConnectedDiagramKind } from './connected-diagrams';
import type { HostingDiagramKind } from './hosting-diagrams';
import type { ProductDiagramKind } from './product-diagrams';

export type Diagram = 'deploy' | HostingDiagramKind | ConnectedDiagramKind | ProductDiagramKind;

interface FeatureBase {
  id: string;
  title: string;
  /** One short line on the tile, so a visitor can read the tab without clicking. */
  line: string;
  description: string;
  caption: string;
  /** Guide under `/docs`. */
  doc?: string;
  /** Heading in the guide to open it at, when the product is one part of it. */
  section?: string;
  /** Product page under `/features`. */
  page?: string;
  /** Hub page, for a product that has one. */
  hub?: '/integrations';
}

/** Each product shows a drawing or the commands that run it, never both. */
export type Feature = FeatureBase &
  ({ diagram: Diagram; code?: undefined } | { code: string; diagram?: undefined });

export interface FeatureGroup {
  title: string;
  features: Feature[];
}

/**
 * Every product a customer can use, in the order the product is sold. Commands
 * come from the product pages, where each was run on production.
 * `feature-explorer.test.tsx` fails when a `/features` page is missing here.
 */
export const GROUPS: FeatureGroup[] = [
  {
    title: 'Hosting',
    features: [
      {
        id: 'source',
        title: 'Source deploys',
        line: 'From GitHub or your own folder.',
        description:
          'Take a commit from source to a running API. Follow the build and deployment together, through the CLI, API or console.',
        diagram: 'deploy',
        caption: 'An illustrated path from commit to running app.',
        doc: 'deploy-from-github',
        page: 'deployments',
      },
      {
        id: 'images',
        title: 'Docker images',
        line: 'Bring an image you already have.',
        description:
          'Give Gregale an image from Docker Hub, GHCR or ECR and get a live address. An image that cannot start never gets a visitor.',
        code: `# Will it run? Nothing changes yet
gregale deploy check --image ghcr.io/acme/api@sha256:DIGEST

# Put it live
gregale deploy --name api --image ghcr.io/acme/api@sha256:DIGEST`,
        caption: 'Check the image first, then ship it.',
        doc: 'container-deploy-image',
        page: 'docker-images',
      },
      {
        id: 'compose',
        title: 'Compose projects',
        line: 'Several services, one deploy.',
        description:
          'Deploy every service of a Compose file together. The website is public and the API behind it stays private. Several services need the Hobby plan or higher.',
        code: `# See the plan. Nothing is created
gregale deploy --project --diff

# Deploy all services, or take them all back
gregale deploy --project
gregale project rollback shop --yes`,
        caption: 'One file, one plan, one way back.',
        doc: 'compose-deploy',
        page: 'docker-compose-projects',
      },
      {
        id: 'functions',
        title: 'Functions',
        line: 'A handler in Node.js, Python or Go.',
        description:
          'Write a handler and deploy it. Functions sleep between calls, share one address and can use the same database as your app.',
        code: `# gregale.yaml
functions:
  - name: hello
    root: functions/hello
    entry: true
  - name: invoice
    root: functions/invoice
    routes: ["/invoice", "/invoice/*"]`,
        caption: 'Two functions behind one address.',
        doc: 'functions',
        page: 'functions',
      },
      {
        id: 'compute',
        title: 'Isolated compute',
        line: 'A virtual machine for every app.',
        description:
          'Run your API inside its own Firecracker microVM. Bring your code and packages, within your plan’s runtime and resource limits.',
        diagram: 'compute',
        caption: 'Your app. Its own runtime boundary.',
        doc: 'runtime-node',
        page: 'how-gregale-works',
      },
      {
        id: 'scale',
        title: 'Scale to zero',
        line: 'Idle apps sleep. Requests wake them.',
        description:
          'Let eligible idle applications park and wake when traffic returns. The first request waits for the wake; long-running workers have different lifecycle behavior.',
        diagram: 'scale',
        caption: 'Idle → wake → serve → park',
        doc: 'scale-to-zero',
        page: 'firecracker-scale-to-zero',
      },
      {
        id: 'autoscaling',
        title: 'Autoscaling',
        line: 'More copies when traffic rises.',
        description:
          'Say how many requests one copy should handle. Gregale starts more when traffic rises, stops them when it falls and never goes over your number. From the Hobby plan up.',
        code: `# One copy for every 5 requests a second, six at most
gregale app tickets scale --max-concurrency 6 \\
  --autoscale-target-rps 5

# Keep one copy awake all day
gregale app tickets scale --min 1`,
        caption: 'Two numbers set the range.',
        doc: 'scaling-policy',
        page: 'autoscaling',
      },
      {
        id: 'domains',
        title: 'Custom domains',
        line: 'Your own address, with TLS.',
        description:
          'Put your API on your own domain. Verify DNS and follow certificate issuance in one place.',
        diagram: 'domain',
        caption: 'Your domain → your application',
        doc: 'custom-domains',
        page: 'custom-domains',
      },
      {
        id: 'response-cache',
        title: 'Response cache',
        line: 'Do the work once, answer many times.',
        description:
          'Pick a public route and how long its answer stays good. Visitors get the saved copy, and your app and database do the work once. From the Hobby plan up.',
        code: `# Keep the catalog for a minute
gregale edge cache GET /catalog for 60s --app tickets

# The prices changed
gregale edge cache purge tickets --path /catalog`,
        caption: 'Save a route, then clear it when it changes.',
        doc: 'cache',
        page: 'response-cache',
      },
      {
        id: 'grpc',
        title: 'gRPC & streaming',
        line: 'Normal and streaming calls, over TLS.',
        description:
          'Serve gRPC on your public address. Streamed messages reach the client as your app sends them, and a call wakes a sleeping app. From the Hobby plan up.',
        code: `# Listen on $PORT with HTTP/2. Gregale adds TLS
gregale deploy --name quotes --app-protocol grpc`,
        caption: 'Clients connect on port 443.',
        doc: 'networking',
      },
    ],
  },
  {
    title: 'Data',
    features: [
      {
        id: 'postgres',
        title: 'Managed Postgres',
        line: 'Restore any second of the last 7 days.',
        description:
          'Add a PostgreSQL database with one command. Restore it to any second of the last 7 days, or test a migration on a copy. From the Hobby plan up.',
        diagram: 'postgres',
        caption: 'A restore makes a copy and leaves the original alone.',
        doc: 'postgres',
        page: 'managed-postgres',
      },
      {
        id: 'branches',
        title: 'Database branches',
        line: 'A copy of production for risky work.',
        description:
          'Copy your database in seconds, run the risky change there and look at the result. The copy removes itself. From the Hobby plan up.',
        code: `# A copy of production, deleted after two hours
gregale postgres branch shop-db try-cleanup --ttl 2h

# Run the change there and look
gregale postgres query try-cleanup \\
  "select count(*) from customers"`,
        caption: 'Your production database stays as it was.',
        doc: 'postgres-branches',
        page: 'database-branches',
      },
      {
        id: 'backups',
        title: 'Tested backups',
        line: 'Every night, a restore that is checked.',
        description:
          'Gregale restores a copy of your database on a schedule, looks for the rows you named and deletes the copy. It can email you when a restore fails. From the Hobby plan up.',
        code: `# Every night, restore a copy and check the rows
gregale postgres drill schedule set shop-db \\
  --every 24h --checks ./checks.json

# Email me when the last good one is too old
gregale postgres recovery alerts set shop-db --max-age 7d`,
        caption: 'A backup you have seen work.',
        doc: 'postgres-restore-drills',
        page: 'tested-backups',
      },
      {
        id: 'undelete',
        title: 'Undo a delete',
        line: 'Apps and databases come back for 7 days.',
        description:
          'A deleted app returns with its secrets, schedules and alerts, and a deleted database with every row. You have 7 days to change your mind.',
        code: `# The wrong app was deleted
gregale app restore my-api

# The wrong database was deleted
gregale postgres recover orders`,
        caption: 'Two mistakes, one command each.',
        doc: 'postgres-delete-recover',
        page: 'recover-deleted-data',
      },
      {
        id: 'vector',
        title: 'Search by meaning',
        line: 'Vector search in the Postgres you have.',
        description:
          'Someone types “stop charging me every month” and finds “Cancel your subscription”. There is no second database to run. From the Hobby plan up.',
        code: `-- In a migration
create extension if not exists vector;
alter table articles add column embedding vector(384);
create index on articles
  using hnsw (embedding vector_cosine_ops);`,
        caption: 'pgvector, in your own database.',
        doc: 'data-api-vector-search',
        page: 'vector-search',
      },
      {
        id: 'data-api',
        title: 'Data API',
        line: 'Your tables, straight from the browser.',
        description:
          'Read and write Postgres tables from the browser with supabase-js. Rules in the database decide which rows each user can see. From the Hobby plan up.',
        diagram: 'dataApi',
        caption: 'Alice sees her order. Bob does not.',
        doc: 'data-api',
        page: 'data-api',
      },
      {
        id: 'history',
        title: 'Row history',
        line: 'Who changed which field, and when.',
        description:
          'Answer the customer in a minute, and undo one bad change without restoring the database. From the Hobby plan up.',
        code: `# What happened to order 42?
gregale data-api history show shop-data api.orders id=42

# Show what an undo would do. Add --yes to do it
gregale data-api history restore shop-data 1187`,
        caption: 'Read the changes, then take one back.',
        doc: 'data-api-row-history',
        page: 'row-history',
      },
      {
        id: 'objects',
        title: 'Object storage',
        line: 'Files in private S3-compatible buckets.',
        description:
          'Store files in private, S3-compatible buckets outside your app’s runtime. Share them with signed URLs and use any S3 SDK.',
        diagram: 'objects',
        caption: 'Object buckets, not persistent VM disks.',
        doc: 'object-storage',
        page: 'object-storage',
      },
      {
        id: 'triggers',
        title: 'Upload triggers',
        line: 'Run your code when a file arrives.',
        description:
          'Shrink an image, scan a PDF or import a CSV as soon as it lands in a bucket. Your app sleeps until then. From the Hobby plan up.',
        code: `# gregale.yaml
buckets:
  - bucket: uploads
    create: true
    triggers:
      - id: new-image
        prefix: incoming/
        suffix: .png`,
        caption: 'A new .png in incoming/ calls your app.',
        doc: 'object-storage-upload-triggers',
      },
      {
        id: 'cache',
        title: 'Redis-compatible cache',
        line: 'Sessions and counters, kept private.',
        description:
          'Keep sessions and counters in a private cache that works with your Redis library. It sleeps when nobody uses it. From the Hobby plan up.',
        diagram: 'cache',
        caption: 'Reached by a private name, never from the internet.',
        doc: 'redis',
        page: 'redis-compatible-cache',
      },
    ],
  },
  {
    title: 'Background work',
    features: [
      {
        id: 'schedule',
        title: 'Crons & delayed tasks',
        line: 'Every night, or once in 30 minutes.',
        description:
          'Call a path on your app every night, or once in 30 minutes. A sleeping app wakes for it. Delayed tasks start at the Hobby plan.',
        diagram: 'schedule',
        caption: 'A delayed task that fails is tried again.',
        doc: 'crons',
        page: 'scheduled-tasks',
      },
      {
        id: 'background',
        title: 'Background calls',
        line: 'Answer now, do the slow part later.',
        description:
          'Hand slow work to Gregale and answer at once. It calls your app back and tries again when a step fails. From the Hobby plan up.',
        code: `# Hand over the invoice. The key makes sure
# it is made only once
gregale invocation run --async shop --path /invoice \\
  --payload '{"order":"A1"}' \\
  --idempotency-key invoice-A1`,
        caption: 'From your own code it is one HTTPS call.',
        doc: 'async-invocations',
        page: 'background-work',
      },
      {
        id: 'webhooks',
        title: 'Webhooks',
        line: 'Checked, stored, then delivered.',
        description:
          'Receive webhooks from Stripe, GitHub or Shopify. Gregale checks the signature, stores the request and delivers it to your app. From the Hobby plan up.',
        diagram: 'webhooks',
        caption: 'Check → store → deliver',
        doc: 'inbound-webhooks',
        page: 'durable-webhooks-and-workflows',
      },
      {
        id: 'workflows',
        title: 'Workflows',
        line: 'Steps that survive a crash.',
        description:
          'Run a process in steps and wait days for an answer. Finished steps do not run again after a restart. From the Hobby plan up.',
        diagram: 'workflows',
        caption: 'Run a step. Wait for a callback. Continue.',
        doc: 'code-workflows',
        page: 'durable-workflows',
      },
      {
        id: 'stored-workflows',
        title: 'Stored workflows',
        line: 'Build a process in the console.',
        description:
          'Put the steps together in the console and try them with sample data. Start the process by hand, on a schedule or from an event. From the Hobby plan up.',
        code: `# Or start from a template in the terminal
gregale workflow stored init --list
gregale workflow stored init \\
  --template scheduled-report --path daily-report`,
        caption: 'Reports, approvals, contact sync and more.',
        doc: 'stored-workflows',
      },
      {
        id: 'events',
        title: 'Events',
        line: 'Tell every app that cares, once.',
        description:
          'Say once that an order was paid, and stock, email and the CRM each get it. One that is down does not stop the others. From the Hobby plan up.',
        code: `# The same ID twice counts once
gregale event publish --id order-1001 \\
  --source shop.orders --type order.paid \\
  --data '{"order_id": 1001}'

# Did the stock app get it?
gregale event deliveries stock`,
        caption: 'Publish once, deliver to each app.',
        doc: 'events',
        page: 'events',
      },
      {
        id: 'realtime',
        title: 'Realtime',
        line: 'WebSockets while your app sleeps.',
        description:
          'Keep WebSocket and SSE clients connected while your app sleeps, and send them a message from any request. From the Hobby plan up.',
        diagram: 'realtime',
        caption: 'Gregale holds the connection, not your app.',
        doc: 'realtime',
        page: 'realtime-scale-to-zero',
      },
      {
        id: 'failed-work',
        title: 'Failed work',
        line: 'Fix the bug, then run it all again.',
        description:
          'Work that failed every try is kept with its data and its error. Fix the cause and run all of it again with one command. From the Hobby plan up.',
        code: `# What failed?
gregale dlq list shop

# Fix the bug, release, then run them all again
gregale deploy
gregale dlq replay shop --all`,
        caption: 'Nobody types orders in by hand.',
        doc: 'dead-letters',
        page: 'failed-work',
      },
    ],
  },
  {
    title: 'Releases',
    features: [
      {
        id: 'releases',
        title: 'Safe releases',
        line: '1% first, and back by itself on errors.',
        description:
          'A new version starts with 1% of your requests. If it returns more errors than the old one, everyone goes back to the old one by itself.',
        diagram: 'canary',
        caption: '1% → 10% → 50% → 100%, or back.',
        doc: 'rollouts-automatic-canary',
        page: 'database-rollbacks',
      },
      {
        id: 'gradual',
        title: 'Gradual releases',
        line: 'You decide how much the new version gets.',
        description:
          'Start a version beside the old one with no visitors and try it on its own link. Then give it 5%, 20% or all of the requests.',
        code: `# Live, but with no visitors. Prints a link to try it
gregale deploy --no-traffic

# One request in five
gregale release traffic set --app shop \\
  --release v6 --percent 20`,
        caption: 'No requests, some, then all of them.',
        doc: 'rollouts-dark-deploy',
        page: 'gradual-releases',
      },
      {
        id: 'previews',
        title: 'PR previews',
        line: 'An address for every pull request.',
        description:
          'Review eligible GitHub pull requests at their own preview URLs. Previews update on push and have a separate allowance on your plan.',
        diagram: 'previews',
        caption: 'A separate preview, before the merge.',
        doc: 'preview-environments',
        page: 'pull-request-previews',
      },
      {
        id: 'environments',
        title: 'Environments',
        line: 'Staging, made from production.',
        description:
          'Make staging with one command. It has its own address, settings and releases, and it sleeps when nobody is testing. Lasting environments start at the Hobby plan.',
        code: `# Staging, with the settings production has now
gregale environment create shop staging \\
  --from production

# Release only there
gregale deploy --project --env staging`,
        caption: 'Try it there, then release it here.',
        doc: 'project-environments',
        page: 'environments',
      },
      {
        id: 'flags',
        title: 'Feature flags',
        line: 'On for one customer, then for all.',
        description:
          'Turn a feature on for one customer, then for 10%, then for everyone. Turn it off on the next request, without a deploy.',
        diagram: 'flags',
        caption: 'One customer in ten gets the new version.',
        doc: 'flags',
        page: 'feature-flags',
      },
      {
        id: 'scenarios',
        title: 'Scenario tests',
        line: 'Break a service on purpose.',
        description:
          'Run temporary copies of your app and its services, break one of them on purpose and check what a customer would see.',
        diagram: 'scenarios',
        caption: 'The stock service is down. The shop still answers.',
        doc: 'scenario-tests',
        page: 'scenario-tests',
      },
      {
        id: 'scans',
        title: 'Deploy scans',
        line: 'A leaked key stops the deploy.',
        description:
          'Every deploy is checked for live credentials and known vulnerabilities. A key the scan recognizes stops the deploy.',
        diagram: 'scans',
        caption: 'A live key in the source stops the deploy.',
        doc: 'deploy-scans',
        page: 'deploy-scans',
      },
      {
        id: 'commands',
        title: 'One-off commands',
        line: 'A script with your live code and data.',
        description:
          'Import a file, repair 40 orders or make one report, with the code and the database of your live app. It runs beside your visitors, not in their way.',
        code: `# Import a price list with the live code
gregale app exec shop -- node scripts/import-products.js

# A long one: start it and close the laptop
gregale app exec shop --detach -- \\
  node scripts/rebuild-invoices.js`,
        caption: 'Run it now, or look later.',
        doc: 'apps',
        page: 'one-off-commands',
      },
    ],
  },
  {
    title: 'Monitoring & cost',
    features: [
      {
        id: 'logs',
        title: 'Logs',
        line: 'Live, or from an earlier hour.',
        description:
          'Follow your app’s output as it happens, go back to an earlier hour and filter by level, from the CLI or the console.',
        diagram: 'logs',
        caption: 'Every line your app writes, live or later.',
        doc: 'logs',
        page: 'metrics-and-logs',
      },
      {
        id: 'metrics',
        title: 'Metrics',
        line: 'Requests, speed and errors for each app.',
        description:
          'See requests, response times and errors from the first deploy, with nothing to install. Send your logs on to the tool you already use. From the Hobby plan up.',
        code: `gregale metrics shop --range 15m
# Requests:   2223
# Latency:    p50=6.0ms p95=372.3ms p99=474.5ms
# Error rate: 2.36%`,
        caption: 'Output from one of our test apps.',
        page: 'metrics-and-logs',
      },
      {
        id: 'errors',
        title: 'Error tracking',
        line: 'One issue for each failing route.',
        description:
          'Failed requests become one issue with the route and the release that caused it. Get an alert in Slack or PagerDuty. From the Hobby plan up.',
        diagram: 'errors',
        caption: 'Errors went up after a release, and the issue says which.',
        doc: 'issues',
        page: 'error-tracking-and-logs',
      },
      {
        id: 'alerts',
        title: 'Alerts',
        line: 'Slack, PagerDuty or email.',
        description:
          'Get a message when errors rise, the app is down or a nightly task did not run. In our tests the first one came within two minutes. From the Hobby plan up.',
        code: `# The app is down
gregale alert preset enable availability \\
  --app my-api --channel CHANNEL_ID

# A scheduled task has stopped running
gregale alert preset enable cron_missed \\
  --app my-api --channel CHANNEL_ID`,
        caption: 'Two alerts worth having on day one.',
        doc: 'alerts',
        page: 'alerts',
      },
      {
        id: 'debugging',
        title: 'Release debugging',
        line: 'Which route got worse, and by how much.',
        description:
          'After each release Gregale compares every route with the version before it. You get the route, the old and new numbers, and a way back. From the Hobby plan up.',
        code: `gregale debug regressions shop
# ROUTE             P95_MS  P95_BASE_MS  ERRORS
# GET /orders/{id}  310     10           0→20%

# Back to the version that was fine
gregale rollback shop --to v4`,
        caption: 'From “it feels slow” to one line.',
        doc: 'debug-regressions',
        page: 'release-debugging',
      },
      {
        id: 'analytics',
        title: 'Product analytics',
        line: 'Who finishes sign-up, and who returns.',
        description:
          'Send an event when something happens in your app. Ask how many people finish the sign-up and what changed since the last release. From the Hobby plan up.',
        code: `# From sign-up to an order within three days
gregale insight funnel get --project shop \\
  --window 72h signup add_to_cart order_completed`,
        caption: 'One question, answered in the terminal.',
        doc: 'flags',
        section: 'analyze-product-events',
        page: 'product-analytics',
      },
      {
        id: 'costs',
        title: 'Costs by app',
        line: 'What each app and person uses.',
        description:
          'See what each app, each release and each member of your team uses. The app that costs the most is at the top. From the Hobby plan up.',
        code: `# Every app of this month
gregale billing costs

# For a team: by the person who released it
gregale billing costs --org acme --by deployer`,
        caption: 'From one number to one app.',
        doc: 'billing-costs-by-team',
        page: 'costs-by-app',
      },
      {
        id: 'heavy-routes',
        title: 'Heavy routes',
        line: 'One export should not size the app.',
        description:
          'Find the route that needs the most memory and move it to an app of its own. The rest of your app can then run smaller. From the Hobby plan up.',
        code: `# Which route needs the memory?
gregale metric resources my-api --since 24h

# Give it an app of its own
gregale app scale my-api --suggest --apply-split`,
        caption: 'You pay for the big size only when it runs.',
        doc: 'route-splits',
      },
      {
        id: 'spend-cap',
        title: 'Spend cap',
        line: 'A limit you set on extra charges.',
        description:
          'Every paid plan starts with a hard cap on extra charges. Budgets warn you earlier. At the cap your apps stop, and nothing is deleted.',
        code: `# Allow $25 of extra charges a month (in cents)
gregale billing spend-cap 2500`,
        caption: 'You choose the most it can cost.',
        doc: 'cost-controls',
        page: 'strict-budgets',
      },
    ],
  },
  {
    title: 'Security & access',
    features: [
      {
        id: 'secrets',
        title: 'Secrets & config',
        line: 'Sealed, and never in your repository.',
        description:
          'Keep secrets out of your repository. Gregale seals stored values and injects them into your runtime as environment variables.',
        diagram: 'secrets',
        caption: 'Configuration outside your source.',
        doc: 'secrets',
        page: 'secrets-and-keys',
      },
      {
        id: 'outbound',
        title: 'Keys outside your app',
        line: 'Your app never sees the OpenAI key.',
        description:
          'Give the key for Resend or OpenAI to Gregale, not to the app. Gregale adds it to each allowed request, so a leaked log has no key in it. From the Hobby plan up.',
        code: `# Reads the key from your shell once and seals it
gregale add ai --app my-app --provider openai \\
  --name openai --key-env OPENAI_API_KEY`,
        caption: 'The OpenAI library works unchanged.',
        doc: 'outbound-integrations',
        page: 'zero-secret-outbound',
      },
      {
        id: 'firewall',
        title: 'Firewall & rate limits',
        line: 'Rules that run before your app.',
        description:
          'Limit logins, close an admin path and block known attacks with one command each. Your code doesn’t change. The firewall starts at the Pro plan.',
        code: `# At most one login try a second for each visitor
gregale edge rule create --app my-api --kind throttle \\
  --match-host @app --match-path /login \\
  --throttle-requests-per-second 1 \\
  --throttle-burst 5 --throttle-key-by ip`,
        caption: 'One rule, in front of the app.',
        doc: 'edge-rules',
        page: 'edge-security',
      },
      {
        id: 'headers',
        title: 'Security headers & CORS',
        line: 'Set them without a code change.',
        description:
          'Stop other sites from putting your pages in a frame, and choose which frontends may call your API. Browser checks are answered while the app sleeps.',
        code: `# No other site may frame these pages
gregale edge rule create --app my-api --kind headers \\
  --match-host @app --match-path '/**' \\
  --headers-response-set 'X-Frame-Options:DENY'

# This frontend may call the API
gregale edge rule create --app my-api --kind cors \\
  --match-host @app --match-path '/**' \\
  --cors-allow-origin https://app.example.com \\
  --cors-allow-method GET --cors-allow-method POST`,
        caption: 'Two rules, and no change in the app.',
        doc: 'security-headers',
      },
      {
        id: 'request-checks',
        title: 'Request checks',
        line: 'Broken requests never reach the app.',
        description:
          'Describe what a request must look like with a JSON Schema. A wrong one gets a clear 422 answer, and your app does not wake for it.',
        code: `# Check new users before the app sees them
gregale edge rule create --app my-api --kind validate \\
  --match-host @app --match-path /users \\
  --match-method POST \\
  --validate-schema @user.schema.json`,
        caption: 'A wrong request stops here, with a clear answer.',
        doc: 'edge-request-validation',
      },
      {
        id: 'egress',
        title: 'Allowed destinations',
        line: 'Your app connects only where you say.',
        description:
          'List the addresses an app may connect to. Every other connection is refused, even when somebody breaks into the app. From the Hobby plan up.',
        code: `gregale app egress-allowlist add 203.0.113.10/32`,
        caption: 'Everything not on the list is closed.',
        doc: 'networking',
      },
      {
        id: 'services',
        title: 'Private services',
        line: 'Called by name, off the internet.',
        description:
          'Declare your service dependencies. Gregale provides stable addresses, checks permitted callers and can wake parked dependencies on request.',
        diagram: 'services',
        caption: 'A declared caller reaches its dependency by name.',
        doc: 'internal-services',
        page: 'private-services',
      },
      {
        id: 'bindings',
        title: 'Service bindings',
        line: 'What an app may use, in one list.',
        description:
          'See every service, database and bucket an app is connected to, and test from inside the app that it can reach them.',
        code: `# Everything this app is connected to
gregale app binding public-api

# Can it reach all of them?
gregale app binding verify public-api --all`,
        caption: 'Checked where the app runs.',
        doc: 'service-bindings',
      },
      {
        id: 'internal-tools',
        title: 'Internal tools',
        line: 'A login in front of your admin page.',
        description:
          'Close an admin page with an API key, a password or your office network, before the request reaches the app. API keys start at Hobby, the others at Pro.',
        code: `# A user name and password for the team
gregale app update refund-desk --public-auth basic \\
  --basic-user support --basic-pass "$PASS"`,
        caption: 'The tool itself has no login code.',
        doc: 'app-access-control',
        page: 'internal-tools',
      },
      {
        id: 'teams',
        title: 'Teams & audit log',
        line: 'Five roles, and 90 days of history.',
        description:
          'Invite your team with one of five roles, keep deploy keys when someone leaves, and look up every change from the last 90 days. Teams start at the Hobby plan.',
        code: `# Invite a developer
gregale org members invite --org acme \\
  --email ada@example.com --role developer

# What happened in the last day?
gregale audit list --since 24h`,
        caption: 'Who may do what, and who did it.',
        doc: 'account-invite-members',
        page: 'teams',
      },
      {
        id: 'redirects',
        title: 'Redirects & maintenance',
        line: 'Fix a link without a release.',
        description:
          'Send an old link to a new page, or close only the checkout for ten minutes. It works in seconds, and no release is needed.',
        code: `# The newsletter has the wrong link
gregale edge rule create --app shop --kind redirect \\
  --match-host @app --match-path /summer-sale \\
  --redirect-status 302 --redirect-to /sale`,
        caption: 'The old link works again.',
        doc: 'edge-redirects',
        page: 'front-door-rules',
      },
    ],
  },
  {
    title: 'AI & agents',
    features: [
      {
        id: 'agents',
        title: 'Coding agents',
        line: 'Claude Code, ChatGPT, Codex, Cursor.',
        description:
          'Connect the agent you already use. It can deploy, read the logs and go back to an earlier release, inside your account and your limits.',
        code: `# Claude Code. Other agents use the same address
claude mcp add --transport http gregale \\
  https://api.gregale.dev/mcp`,
        caption: 'Nothing to install, and no key to copy.',
        doc: 'agents',
        hub: '/integrations',
      },
      {
        id: 'approvals',
        title: 'Agent approvals',
        line: 'It asks before it touches production.',
        description:
          'Choose what an agent may do alone. A production deploy, a delete or a billing change can wait until a person says yes.',
        code: `# This agent asks a person before any of these
gregale key create shop-agent --agent \\
  --approvals delete,production,billing`,
        caption: 'The agent waits. You decide.',
        doc: 'agent-approval-settings',
      },
      {
        id: 'agent-undo',
        title: 'Undo agent changes',
        line: 'Take back the last two hours.',
        description:
          'Take back what an agent changed: settings, deploys, traffic and most things it created or deleted. You see the plan before anything moves.',
        code: `# Say it to the agent you connected
Undo everything you changed on Gregale in the last two hours. Show me the plan first.`,
        caption: 'The plan comes first.',
        doc: 'agent-undo',
        section: 'an-agent-undoing-its-own-changes',
      },
      {
        id: 'agent-budgets',
        title: 'Agent budgets',
        line: 'Past the limit, it asks a person.',
        description:
          'An agent can add servers that run all day. Each agent has a monthly budget for that, and a change that goes past it waits for a person. From the Hobby plan up.',
        code: `# No agent of the team may add more than $100 a month
gregale org agent policy set --org acme \\
  --agents allow --max-budget 100`,
        caption: 'A person approves what costs more.',
        doc: 'agent-budget',
        section: 'cap-every-agent-in-an-organization',
      },
      {
        id: 'sandboxes',
        title: 'Sandboxes',
        line: 'A computer of its own for risky code.',
        description:
          'Let an agent or a test run commands, change files and open ports in its own virtual machine. It closes after 10 quiet minutes. From the Hobby plan up it can freeze instead, and frozen time is free.',
        code: `# Start one
gregale sandbox session create --kind ephemeral

# Run something in it
gregale sandbox session exec SANDBOX_ID -- uname -a`,
        caption: 'Its own kernel, away from your apps.',
        doc: 'sandbox-beta',
      },
      {
        id: 'ai-gateway',
        title: 'AI gateway',
        line: 'A daily limit for each user.',
        description:
          'Call OpenAI, Anthropic or Gemini without putting the key in your app. Set a daily limit for the app or for each user. From the Hobby plan up.',
        diagram: 'aiGateway',
        caption: 'App → limit → model',
        doc: 'ai-gateway',
        page: 'ai-gateway',
      },
      {
        id: 'prompts',
        title: 'Versioned prompts',
        line: 'Change a prompt without a deploy.',
        description:
          'Keep prompts on Gregale, not in your code. Try a new version on 10% of the calls, and go back with one command. From the Hobby plan up.',
        code: `# Version 2 answers one call in ten
gregale ai prompts canary support-reply 2 --percent 10

# It was better: every call gets it
gregale ai prompts canary support-reply promote

# It was not: version 1 answers every call again
gregale ai prompts canary support-reply stop`,
        caption: 'A prompt gets releases too.',
        doc: 'ai-gateway-managed-prompts',
      },
      {
        id: 'models',
        title: 'Model tests',
        line: 'Try a new model on 10% of the calls.',
        description:
          'Compare errors, speed and cost of two AI models on your own calls. If the new one does worse, all calls go back to the old one. From the Hobby plan up.',
        code: `# One call in ten goes to the new model
gregale ai routes canary ROUTE_ID --position 2 --percent 10

# How is it doing?
gregale ai routes canary ROUTE_ID status`,
        caption: 'Your traffic is the test.',
        doc: 'ai-gateway-model-canaries',
      },
    ],
  },
];
