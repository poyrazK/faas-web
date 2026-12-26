import type { Article } from './articles.ts';
import type { FaqEntry } from './faq.ts';
import { productionRunMarkdown, type ProductionRun } from './production-run.ts';

/**
 * Problem-first solution hub pages (`/solutions` and `/solutions/<slug>`).
 *
 * Plain TypeScript with explicit `.ts` extensions so `scripts/prerender.mjs`
 * can import this directly in Node without JSX or `?raw` imports.
 */

export interface SolutionPainPoint {
  before: string;
  withGregale: string;
}

export interface SolutionDocLink {
  slug: string;
  label: string;
}

export interface SolutionExample {
  heading: string;
  intro: string;
  language: string;
  code: string;
}

export interface Solution {
  slug: string;
  kicker: string;
  pricingCta?: string;
  title: string;
  summary: string;
  problemStatement: string;
  publishedOn: string;
  updatedOn: string;
  painPoints: readonly SolutionPainPoint[];
  example?: SolutionExample;
  proof?: ProductionRun;
  articleSlugs: readonly string[];
  docSlugs: readonly SolutionDocLink[];
  researchSlugs?: readonly string[];
  faq: readonly FaqEntry[];
}

import { SOLUTIONS_DESCRIPTION, SOLUTIONS_TITLE } from './collection-meta.ts';
import { CUSTOMER_SOLUTIONS } from './customer-solutions.ts';

export { SOLUTIONS_DESCRIPTION, SOLUTIONS_TITLE };

export const SOLUTIONS: readonly Solution[] = [
  {
    slug: 'scale-to-zero-apis',
    kicker: 'Idle compute & latency',
    pricingCta: 'Compare API plans',
    title: 'Scale-to-zero API hosting for intermittent traffic',
    summary:
      'Run a small HTTP API on Free with 256 MB of RAM and 20 GB-RAM-hours a month. Gregale pauses an idle API about a second after the last request. You pay for app compute only while the instance runs.',
    problemStatement:
      'Count the time every instance runs, including background work. For a 256 MB API with 8 MB of overhead, 50 running hours use 12.89 GB-RAM-hours. At 100 hours you would exceed Free’s 20 GB-RAM-hours and the app would stop. Hobby costs $10 a month and includes 200 GB-RAM-hours shared across up to five apps.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-13',
    painPoints: [
      {
        before: 'Fixed monthly instances keep billing between requests, even overnight.',
        withGregale:
          'An idle HTTP app can pause about a second after a response. Running background work can keep it awake and billed.',
      },
      {
        before:
          'Full container cold boots re-initialize Python, Node or JVM frameworks in seconds.',
        withGregale:
          'Wakes restore directly from Firecracker memory snapshots on local SSD instead of cold-booting from scratch.',
      },
      {
        before:
          'WebSocket pings, Stripe webhooks and health probes keep serverless instances pinned awake.',
        withGregale:
          'On paid plans, managed realtime holds idle connections and durable webhooks queue deliveries. Direct WebSockets keep the app running.',
      },
    ],
    articleSlugs: [
      'scale-to-zero-pricing-compared',
      'free-docker-container-hosting',
      'scale-to-zero-without-cold-starts',
      'websockets-sse-scale-to-zero',
      'durable-inbound-webhooks-scale-to-zero',
      'declarative-edge-response-cache',
      'scale-to-zero-cron-jobs-event-triggers',
      'deploy-docker-container-scale-to-zero-no-rewrite',
    ],
    docSlugs: [
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'plans', label: 'Plan limits' },
      { slug: 'realtime', label: 'Managed realtime' },
      { slug: 'inbound-webhooks', label: 'Inbound webhooks' },
      { slug: 'cache', label: 'Edge response cache' },
      { slug: 'crons', label: 'Scheduled crons' },
      { slug: 'container-compatibility', label: 'Container compatibility' },
    ],
    researchSlugs: [
      'firecracker-snapshot-restore-ssd-2026-09-09',
      'intermittent-fastapi-cost-2026-11-24',
      'websocket-sse-idle-cost-matrix-2026-12-09',
    ],
    faq: [
      {
        question: 'How fast does an idle Gregale app pause billing?',
        answer:
          'An eligible idle HTTP instance pauses about a second after its last response. Paused seconds are free. The plan’s idle timeout controls when an idle app can park. A running worker or a direct WebSocket connection can keep an instance active.',
      },
      {
        question: 'Can my API still accept WebSockets, webhooks and crons while scaled to zero?',
        answer:
          'Yes. Managed realtime (in beta on paid plans) holds WebSocket and SSE clients at the edge, inbound webhook routes verify signatures and return `202` before waking your app, and HTTP crons wake the app only for the duration of each run.',
      },
      {
        question: 'Do I have to rewrite a standard Docker container for scale-to-zero?',
        answer:
          'No. Any stateless Linux/amd64 OCI image listening on `0.0.0.0:$PORT` deploys unchanged, with automatic kernel, Node, Python and Java snapshot randomness reseeding on wake.',
      },
    ],
  },
  {
    slug: 'safe-production-deploys',
    kicker: 'Releases & rollbacks',
    title: 'Safe production deploys with automatic canaries and rollback',
    summary:
      'Every release starts with 1% of requests. If it returns more errors than the version before it, traffic goes back by itself. You ship on a Friday the same way you ship on a Tuesday.',
    problemStatement:
      'Tests pass, the health check is green, and the checkout page is broken. When a deploy moves every visitor at once, a mistake like that is an incident. When it moves one visitor in a hundred, it is a line in a log.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-25',
    painPoints: [
      {
        before: 'A deploy sends every visitor to the new version at once.',
        withGregale:
          'A new version gets 1% of requests, then 10%, 50% and 100%, usually within 3 to 5 minutes. This is the default on every plan, with nothing to configure.',
      },
      {
        before: 'A customer reports the broken page before your team notices it.',
        withGregale:
          'Gregale compares error rates between the old and the new version at every step, and for 30 minutes after the last one. A regression sends traffic back without anyone awake.',
      },
      {
        before: 'The code works, but production is missing a database URL or a permission.',
        withGregale:
          'Start a release at 0%, test that it can reach its database, bucket and services, and let the promotion go through only if those checks still pass.',
      },
      {
        before: 'Going back means finding the last good build and deploying it again.',
        withGregale:
          'One command brings back the release that served before. It took 16.5 seconds in our run, and the database was not touched.',
      },
    ],
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We shipped a version of a small shop whose orders page always failed. Its health check still passed. This is our log of the release, in UTC. Nobody ran a command between the first line and the last.',
      output: `19:41:01  v3 is live with 1% of requests, health check 200
19:41:33  an order request fails with HTTP 500
19:41:51  an order request fails with HTTP 500
19:42:22  an order request fails with HTTP 500
19:42:33  v3 stopped, back to 0% of requests
          5xx regression (candidate 8.7%, stable 0.0%;
          2/23 vs 0/318 requests)`,
      results: [
        { label: 'Requests we sent while it was live and after', value: '768' },
        { label: 'Requests that failed', value: '3' },
        { label: 'From live to stopped', value: '92 seconds' },
        { label: 'The same default in a December 17 test', value: '35 seconds' },
        { label: 'Rolling back by hand later that day', value: '16.5 seconds' },
      ],
    },
    articleSlugs: [
      'canary-deploys',
      'verify-production-deployment',
      'pre-traffic-service-binding-verification',
      'undo-bad-delete-postgres-point-in-time-restore',
      'zero-restart-secret-rotation',
    ],
    docSlugs: [
      { slug: 'rollouts', label: 'Canary rollouts' },
      { slug: 'rollouts-automatic-canary', label: 'How the default canary decides' },
      { slug: 'releases', label: 'Releases & rollbacks' },
      { slug: 'service-bindings-before-promote', label: 'Check bindings before traffic' },
      { slug: 'rollback-to-revision', label: 'Roll back to a release' },
      { slug: 'release-command-failures', label: 'Fix a failed migration' },
    ],
    faq: [
      {
        question: 'Do canary deploys and automatic rollbacks require extra configuration?',
        answer:
          'No. Every production release after an app’s first one moves through 1%, 10%, 50% and 100% by default, on every plan. Gradual releases are in beta; rollback is generally available.',
      },
      {
        question: 'What happens if an automatic rollback crosses a database migration?',
        answer:
          'Gregale doesn’t move older code onto a newer schema by itself. The current release keeps serving and its summary says why. Check that the older code works with the new tables, then confirm the rollback, or ship a fix.',
      },
      {
        question: 'Can I see why a release was stopped?',
        answer:
          'Yes. `gregale release summary v42 --app my-api` names the rule that decided and shows the error rate and request count of both versions.',
      },
      {
        question: 'Can I skip the steps for an urgent fix?',
        answer:
          'Yes. `gregale deploy --rollout immediate` sends everyone to the new version at once. Gregale still watches it for 30 minutes and can roll it back.',
      },
    ],
  },
  {
    slug: 'ai-coding-agent-guardrails',
    kicker: 'AI agent operations',
    title: 'Let Claude Code, Cursor, Codex and Gemini CLI deploy without breaking production',
    summary:
      'Give the agent its own key and choose what it may do alone. Production changes and deletes wait for a person, the spending cap holds, and one command undoes what the agent changed.',
    problemStatement:
      'A rule in AGENTS.md is a request, not a limit. An agent that is trying to get past a failing task can still delete a database or change a production variable, and it does so with the same key you would use.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-25',
    painPoints: [
      {
        before: 'The agent works with your own login, so it can do everything you can.',
        withGregale:
          'It gets its own key, limited to the projects you name. Every change it makes is recorded under that key.',
      },
      {
        before: '“Never touch production” is a sentence in a prompt file.',
        withGregale:
          'You choose which kinds of change ask first. Those requests stop with a link: a person signs in, reads the exact request and answers. A key can’t approve, so the agent can’t say yes to itself.',
      },
      {
        before: 'A loop starts more and more services, and you find out from the invoice.',
        withGregale: 'A hard cap stops compute at the amount you set. An agent key can’t raise it.',
      },
      {
        before: 'Undoing an agent’s afternoon means reading logs and guessing.',
        withGregale:
          'One command lists what the agent changed in the last 7 days and puts it back: deploys, variables, settings, scaling, crons and domains. You see the plan before anything moves.',
      },
    ],
    proof: {
      ranOn: '2026-12-23',
      intro:
        'We gave a test agent a key for one project that has to ask before deletes and production changes, and tried 16 things with it. Five worked, seven stopped to ask a person and four were refused. Then we undid the one thing it had created.',
      output: `$ gregale key create shop-agent --agent --projects shop --approvals delete,production

$ gregale mcp connection undo CONNECTION_ID
  undone          2026-12-23T17:29:30Z  Created cron 3dd51bef-…
Undid 1 change(s); 0 failed.`,
      results: [
        { label: 'Read logs and health, plan a deploy', value: 'Allowed' },
        { label: 'Create a cron job', value: 'Allowed, and recorded' },
        { label: 'Deploy to production', value: 'Asked a person' },
        { label: 'Set a variable, restart the app, run a command in it', value: 'Asked a person' },
        { label: 'Delete the app', value: 'Asked a person' },
        { label: 'Delete the database or drop a table', value: 'Refused' },
        { label: 'Create an app outside its project', value: 'Refused' },
      ],
      note: 'In a second test, undoing a deploy an agent had made took about a second.',
    },
    articleSlugs: [
      'best-cloud-for-ai-coding-agents',
      'claude-code-deploy-production-safely',
      'cursor-deploy-production-safely',
      'codex-deploy-production-safely',
      'gemini-cli-deploy-production-safely',
      'ai-agent-production-approval',
      'ai-agent-hosting-budget',
      'undo-ai-agent-changes',
      'hosting-mcp-server-deploy-logs-rollback',
      'mcp-server-hosting',
    ],
    docSlugs: [
      { slug: 'agents', label: 'AI coding agents' },
      { slug: 'agent-approval-settings', label: 'Choose what asks first' },
      { slug: 'agent-undo', label: 'Undo an agent’s changes' },
      { slug: 'claude-code', label: 'Claude Code guide' },
      { slug: 'cursor', label: 'Cursor guide' },
      { slug: 'codex', label: 'Codex guide' },
      { slug: 'gemini-cli', label: 'Gemini CLI guide' },
    ],
    researchSlugs: [
      'agent-ops-guardrails-matrix-2026-11-25',
      'mcp-server-hosting-matrix-2026-12-09',
    ],
    faq: [
      {
        question: 'Which changes ask a person by default?',
        answer:
          'Only billing changes. Add `production`, `delete` or `credentials` when you create the key with `--approvals`, or set them for every agent on the account. Previews never ask.',
      },
      {
        question: 'Can an agent deploy a preview while a person approves production?',
        answer:
          'Yes. Use the Gregale GitHub App for eligible pull requests and hand production to a GitHub Actions job with a required environment reviewer. Check bot PR eligibility, compare the preview commit to the PR head and keep production credentials with the reviewed job.',
      },
      {
        question: 'What happens after I approve a request?',
        answer:
          'The agent repeats the same request once, within 30 minutes. A deploy from a local folder asks a second time today, so let a reviewed CI job ship those.',
      },
      {
        question: 'Can an AI coding agent raise my cloud spend cap?',
        answer:
          'No. Changing the cap needs an `admin` credential and two-factor authentication. Agent keys and CI deploy tokens can’t do it.',
      },
      {
        question: 'Can an agent undo its own work?',
        answer:
          'A person can always undo it. In our test the agent was refused, because its key was limited to one project. Secrets are the exception: Gregale keeps no copy of a replaced secret, so set it again yourself.',
      },
    ],
  },
  {
    slug: 'hard-cloud-cost-control',
    kicker: 'Spend predictability',
    title: 'Eliminate surprise cloud bills with hard spend caps and idle pause',
    summary:
      'Every paid plan includes a hard monthly overage cap from day one (`HTTP 402` enforcement instead of post-facto alerts), free static cache/edge blocks that do not wake VMs, preview-only shutoff budgets and FOCUS FinOps exports.',
    problemStatement:
      'Soft cloud budget alerts only email you hours after an infinite loop, DDoS scrape or overly chatty uptime monitor burns hundreds of dollars on always-on compute and bandwidth.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    painPoints: [
      {
        before: 'Soft email alerts arrive after runaway webhook loops or bots spike your invoice.',
        withGregale:
          'Hard monthly spend caps (Hobby $10, Pro $50, Scale $150 defaults) freeze compute within one scheduler tick via `HTTP 402` while preserving databases and storage.',
      },
      {
        before: 'Egress overages and 5-minute health pings quietly pin paid containers awake 24/7.',
        withGregale:
          'Egress hard-stops by default unless you opt in ($0.03/GiB), and synthetic-check cost tables prevent unintended 24/7 wakes.',
      },
      {
        before:
          'PR previews rack up charges alongside production with no separate circuit breaker.',
        withGregale:
          'Monitored budgets (`"action": "stop_previews"`) pause pull-request previews at a threshold without disrupting production traffic.',
      },
    ],
    articleSlugs: [
      'hard-cloud-spend-caps',
      'ai-agent-hosting-budget',
      'synthetic-uptime-checks-scale-to-zero',
      'declarative-edge-response-cache',
      'scale-to-zero-without-cold-starts',
      'private-object-storage-without-s3-iam',
    ],
    docSlugs: [
      { slug: 'cost-controls', label: 'Cost controls & spend caps' },
      { slug: 'billing', label: 'Billing & forecasts' },
      { slug: 'plans', label: 'Plans & limits' },
      { slug: 'synthetic-checks', label: 'Synthetic checks' },
      { slug: 'edge-rules', label: 'Edge cache & throttling' },
    ],
    researchSlugs: [
      'paas-intermittent-api-cost-model-2026-11-25',
      'intermittent-fastapi-cost-2026-11-24',
    ],
    faq: [
      {
        question: 'Does Gregale Free ever incur overage charges?',
        answer:
          'Never. Free hard-stops at 20 GB-RAM-hours of compute, 1 GiB of object storage and 10 GiB of monthly egress, and cannot enable overage.',
      },
      {
        question: 'Is data deleted when an account hits its monthly spend cap?',
        answer:
          'No. Running workloads pause (`HTTP 402`), managed PostgreSQL pauses with data intact, object storage remains intact, and queued webhooks/crons wait until you raise the cap or the UTC month resets.',
      },
      {
        question: 'Can traffic filtered by edge rules or gateway cache consume compute quota?',
        answer:
          'No. Requests blocked by IP, geo, rate-limit or JWT edge rules—and responses served from gateway edge cache—never wake your microVM or count toward compute GB-RAM-hours.',
      },
    ],
  },
  {
    slug: 'backend-without-devops',
    kicker: 'Zero-Ops backend platform',
    title: 'Run production APIs, Postgres, workers and storage without Kubernetes or a DevOps team',
    summary:
      'Go from a folder to a live API with Postgres, file storage, HTTPS and gradual releases. One file describes it, one command ships it, and nobody on the team has to run servers.',
    problemStatement:
      'A team of three to fifteen engineers rarely has someone whose job is infrastructure. Yet the first launch asks for a network, certificates, a database with backups, storage permissions, a pipeline and a way back when a release goes wrong. Those weeks come out of the product.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-25',
    painPoints: [
      {
        before:
          'The API, the database and file storage come from different vendors, with passwords copied between them.',
        withGregale:
          'One file names the database and the bucket. Gregale creates what is missing, and the app gets the addresses and credentials as environment variables.',
      },
      {
        before:
          'A pull request is reviewed by reading the diff, because there is nowhere to run it.',
        withGregale:
          'Each eligible pull request gets its own running copy at its own URL, on every plan including Free.',
      },
      {
        before: 'Every release is a switch from all old to all new, and someone has to watch it.',
        withGregale:
          'A new version starts with 1% of requests and goes back on its own when errors rise.',
      },
      {
        before: 'When something breaks at night, the first job is finding the right dashboard.',
        withGregale:
          'Logs sit next to the app. Failed requests become one issue that names the route and the release, with no SDK, in beta from Hobby up.',
      },
    ],
    example: {
      heading: 'One file for the app, its database and its files',
      intro:
        'This gregale.yaml describes a small shop API. The create lines make a new Postgres 17 database and a private bucket on the first deploy. The migration runs before the new version gets a visitor.',
      language: 'yaml',
      code: `access: public
hosting:
  start: node server.js
  health: /healthz
release:
  command: node migrate.js
databases:
  - database: shop
    env: DATABASE_URL
    access: read_write
    create:
      postgres_major: 17
  - database: shop
    env: MIGRATION_DATABASE_URL
    access: migration
buckets:
  - bucket: corner-shop-receipts
    permission: read_write
    prefix: GREGALE_S3_RECEIPTS
    create: true`,
    },
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We deployed that shop from its folder: 75 lines of JavaScript that save orders in Postgres and write each receipt to the bucket. The run used a Postgres database we already had, so only the bucket was new.',
      output: `$ gregale deploy --name corner-shop
Created bucket corner-shop-receipts for corner-shop
Deployed v1. https://corner-shop.gregale.app

$ curl -X POST https://corner-shop.gregale.app/orders \\
    -H 'content-type: application/json' \\
    -d '{"item":"Coffee beans","cents":1850}'
{"id":"1","item":"Coffee beans","cents":1850}

$ curl https://corner-shop.gregale.app/orders/1/receipt
Order 1: Coffee beans, $18.50`,
      results: [
        { label: 'Folder to a checked, live HTTPS address', value: '46 seconds' },
        { label: 'The next deploy', value: '45 seconds' },
        { label: 'Going back to the earlier version', value: '16.5 seconds' },
        { label: 'Passwords, certificates and pipelines we set up', value: 'None' },
      ],
    },
    articleSlugs: [
      'backend-without-devops',
      'fastapi-background-jobs-postgres',
      'nodejs-api-and-worker',
      'preview-environments',
      'private-object-storage-without-s3-iam',
      'error-tracking-without-sdk-grouped-issues',
      'redis-compatible-cache-scale-to-zero',
      'deploy-docker-container-scale-to-zero-no-rewrite',
    ],
    docSlugs: [
      { slug: 'getting-started', label: 'Getting started' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'object-storage', label: 'Object storage' },
      { slug: 'preview-environments', label: 'PR preview environments' },
      { slug: 'custom-domains', label: 'Custom domains' },
      { slug: 'logs', label: 'Logs' },
      { slug: 'rollouts', label: 'Gradual releases' },
    ],
    faq: [
      {
        question: 'Can I keep an API and background worker on the same release without Kubernetes?',
        answer:
          'Yes. Define multiple workloads in a single repository via `gregale.yaml` or `docker-compose.yaml` and deploy them together as one project.',
      },
      {
        question: 'What operations work does Gregale take off my team’s plate?',
        answer:
          'Building the code, isolating it in its own virtual machine, HTTPS certificates, moving traffic in steps, going back when errors rise, database backups with 7 days of history and storage credentials. Your team keeps the application logic, the schema and who may see what.',
      },
      {
        question: 'Do I need a Dockerfile?',
        answer:
          'No. Gregale detects Node.js, Python, Go and other common projects and builds them without one. If the project has a Dockerfile, Gregale uses it.',
      },
      {
        question: 'What if we outgrow it or want to leave?',
        answer:
          'Your code stays ordinary code. It reads environment variables, talks to standard PostgreSQL and uses any S3 library, so there is no framework to remove.',
      },
    ],
  },
  {
    slug: 'multi-service-networking',
    kicker: 'Microservices, security & async scale',
    title:
      'Connect internal microservices, queues and workflows without AWS VPCs or Kafka/KEDA ops',
    summary:
      'Run Firecracker-isolated internal services over `.internal` DNS with zero-VPC caller allowlists, atomic release graphs, platform SSRF denylists, static egress IPs, zero-secret API relays, pull-queue workload identity, Kafka-lag scaling and durable workflows.',
    problemStatement:
      'As backends grow past one service, teams usually get forced into Kubernetes, Istio service meshes, AWS VPC NAT Gateways, KEDA scalers and Temporal clusters just for basic internal reliability and security.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    painPoints: [
      {
        before:
          'Internal service communication demands VPC peering, private hosted zones and manual mTLS certs.',
        withGregale:
          'Apps in the same account discover one another via `GREGALE_SERVICE_*_URL` and `.internal` aliases with target caller allowlists enforced before waking targets.',
      },
      {
        before:
          'Partner IP allowlists or SSRF defense force expensive NAT Gateways and brittle firewall scripts.',
        withGregale:
          'Bind static egress IPs per app/region on demand while platform-wide egress denylists block `169.254.169.254`, RFC1918 and SMTP spam ports across every plan.',
      },
      {
        before:
          'Scaling workers on queue lag or durable workflows means operating KEDA or Temporal.',
        withGregale:
          'Autoscale directly from zero on `queue_lag`, custom metrics or cron schedules, use workload-identity queue leases, and write resumable workflows in plain code or YAML.',
      },
    ],
    articleSlugs: [
      'atomic-multi-service-releases',
      'private-microservice-networking-no-vpc',
      'static-egress-ip-scale-to-zero',
      'ssrf-protection-egress-denylist-paas',
      'zero-secret-outbound-api-relay',
      'edge-rules-rate-limiting-trace-testing',
      'pull-queue-workers-workload-identity',
      'autoscale-from-zero-kafka-lag-custom-metrics',
      'durable-code-workflows-scale-to-zero',
      'stored-workflow-recovery-missed-schedules',
      'microvm-isolation',
    ],
    docSlugs: [
      { slug: 'project-releases', label: 'Atomic project releases' },
      { slug: 'internal-services', label: 'Internal services' },
      { slug: 'static-egress-ip', label: 'Static egress IP' },
      { slug: 'egress-denylist', label: 'Blocked outbound destinations' },
      { slug: 'outbound-integrations', label: 'Outbound integrations' },
      { slug: 'queue-pull-leases', label: 'Pull-queue workers' },
      { slug: 'scaling-policy', label: 'Autoscaling policies' },
      { slug: 'stored-workflows-recovery', label: 'Workflow recovery' },
    ],
    faq: [
      {
        question:
          'Do I need to configure VPC subnets or security groups for private microservice calls?',
        answer:
          'No. Private `.internal` routing and `GREGALE_SERVICE_*_URL` injection work across your account on every plan without configuring VPCs, and target caller allowlists plus default-deny PR preview rules run in the proxy before waking target VMs.',
      },
      {
        question:
          'How does Gregale isolate untrusted workloads compared to shared container clouds?',
        answer:
          'Every app runs in its own Firecracker microVM with an independent guest kernel, memory ceiling and jailed hypervisor boundary—never sharing a host kernel across tenants.',
      },
      {
        question:
          'Can workers authenticate to queues or call Stripe/OpenAI without storing long-lived keys?',
        answer:
          'Yes. Workers with workload identity (preview) fetch short-lived `gregale:queues` tokens on loopback (and block staging/preview reads against production queues), while outbound integrations (preview) inject sealed `Authorization` headers outside the container at `$GREGALE_OUTBOUND_URL`.',
      },
    ],
  },
  ...CUSTOMER_SOLUTIONS,
];

export function findSolution(slug: string): Solution | undefined {
  return SOLUTIONS.find((entry) => entry.slug === slug);
}

/** Markdown representation served at `/solutions/<slug>.md` and in `/llms-full.txt`. */
export function solutionMarkdown(
  solution: Solution,
  articlesBySlug: ReadonlyMap<string, Article>,
  siteUrl: string
): string {
  const base = siteUrl.replace(/\/$/, '');
  const cell = (text: string) => text.replace(/\s+/g, ' ').replaceAll('|', '\\|').trim();
  const painTable = [
    '| Problem without Gregale | How Gregale solves it |',
    '|---|---|',
    ...solution.painPoints.map((row) => `| ${cell(row.before)} | ${cell(row.withGregale)} |`),
  ].join('\n');

  const articles = solution.articleSlugs
    .map((slug) => {
      const article = articlesBySlug.get(slug);
      return article
        ? `- [${article.title}](${base}/articles/${slug}.md): ${article.summary}`
        : `- [${slug}](${base}/articles/${slug}.md)`;
    })
    .join('\n');

  const docs = solution.docSlugs
    .map((doc) => `- [${doc.label}](${base}/docs/${doc.slug}.md)`)
    .join('\n');

  const faq = solution.faq.map((item) => `### ${item.question}\n\n${item.answer}`).join('\n\n');

  const sections = [
    `# ${solution.title}`,
    `Gregale Solutions · ${solution.kicker} · Updated ${solution.updatedOn}`,
    `> ${solution.summary}`,
    solution.problemStatement,
    ...(solution.pricingCta ? [`[${solution.pricingCta}](${base}/pricing)`] : []),
    `## What breaks vs. how Gregale solves it\n\n${painTable}`,
    ...(solution.example
      ? [
          `## ${solution.example.heading}\n\n${solution.example.intro}\n\n\`\`\`${solution.example.language}\n${solution.example.code}\n\`\`\``,
        ]
      : []),
    ...(solution.proof ? [productionRunMarkdown(solution.proof)] : []),
    `## Deep-dive guides\n\n${articles}`,
    `## Documentation\n\n${docs}`,
  ];
  if (solution.researchSlugs?.length) {
    sections.push(
      `## Benchmarks & research\n\n${solution.researchSlugs
        .map((slug) => `- [${slug}](${base}/research/${slug}.md)`)
        .join('\n')}`
    );
  }
  sections.push(`## Questions\n\n${faq}`, `Canonical URL: ${base}/solutions/${solution.slug}`, '');
  return sections.join('\n\n');
}
