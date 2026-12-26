import type { FaqEntry } from './faq.ts';
import { RESTORE_CONTEXT, RESTORE_TARGET } from './platform-claims.ts';
import { featureVendorsMarkdown, vendorsForFeature } from './feature-vendors.ts';
import { productionRunMarkdown, type ProductionRun } from './production-run.ts';
import { templatesForFeature } from './public-templates.ts';

/**
 * Product-level feature pages showcasing Gregale's flagship GA and Beta
 * capabilities (`/features` and `/features/<slug>`).
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface FeatureHighlight {
  title: string;
  detail: string;
}

export interface FeatureComparisonRow {
  capability: string;
  typicalPaas: string;
  gregale: string;
}

export interface FeatureDocLink {
  slug: string;
  label: string;
}

/** Heading a feature sits under on `/features`. Ungrouped entries are platform features. */
export type FeatureGroup = 'overview' | 'product' | 'running' | 'platform';

export interface Feature {
  slug: string;
  group?: FeatureGroup;
  category: string;
  maturity: string;
  plans: string;
  /** Send visitors to plan details when the feature requires a subscription. */
  pricingCta?: string;
  publishedOn?: string;
  title: string;
  headline: string;
  summary: string;
  /** The situation the reader is in before the product is mentioned. */
  problem?: string;
  overview: string;
  updatedOn: string;
  codeTitle: string;
  codeLanguage: string;
  codeSnippet: string;
  proof?: ProductionRun;
  highlights: readonly FeatureHighlight[];
  comparison: readonly FeatureComparisonRow[];
  limits?: readonly string[];
  /** When another tool is the better choice. */
  elsewhere?: readonly string[];
  docSlugs: readonly FeatureDocLink[];
  articleSlugs: readonly string[];
  researchSlugs?: readonly string[];
  faq: readonly FaqEntry[];
}

import { FEATURES_DESCRIPTION, FEATURES_TITLE } from './collection-meta.ts';
import { OVERVIEW_FEATURES, PRODUCT_FEATURES } from './product-features.ts';
import { RUNNING_FEATURES } from './running-features.ts';
import { SERVICE_FEATURES } from './service-features.ts';

export { FEATURES_DESCRIPTION, FEATURES_TITLE };

export const FEATURES: readonly Feature[] = [
  ...OVERVIEW_FEATURES,
  ...PRODUCT_FEATURES,
  ...RUNNING_FEATURES,
  ...SERVICE_FEATURES,
  {
    slug: 'database-rollbacks',
    category: 'Releases & recovery',
    maturity: 'GA & Beta',
    plans: 'All plans; restores on Hobby+',
    title: 'Safe releases, rollback and database restore',
    headline: 'A bad release reaches 1% of requests, then goes back by itself',
    summary:
      'Gregale sends a new version 1% of requests first and compares its errors with the version already running. When errors rise, traffic goes back without anyone stepping in.',
    problem:
      'A health check says the new version is up. It does not say that the orders page works. On many hosts the new version takes every visitor the moment it answers that check, and the first person to notice a broken route is a customer.',
    overview:
      'Gradual releases are the default, so there is nothing to configure. After an app’s first production release, each new version moves through 1%, 10%, 50% and 100% of traffic, usually within 3 to 5 minutes. If you go back, only the code changes. Orders and signups that arrived in between stay in the database.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
    codeTitle: 'Ship, go back, or restore data beside the original',
    codeLanguage: 'bash',
    codeSnippet: `# Deploy. The new version starts at 1% of traffic
gregale deploy

# Go back to the release that served before
gregale rollback my-api --wait

# Open the database as it was at 09:00, next to the live one
gregale postgres restore orders --name orders-0900 \\
  --point-in-time 2026-12-25T09:00:00Z`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We shipped a broken version of a small shop on purpose. Version 3 read a database column that does not exist, so every order request failed while its health check still returned 200. A script kept calling the live address the whole time, and nobody touched the release.',
      output: `$ gregale deploy --name corner-shop
Candidate v3 serving 1% of traffic. https://corner-shop.gregale.app
Rollout: 1% traffic · step 1/4 · in progress

$ gregale release summary v3 --app corner-shop
rollout: aborted at 0% traffic (step 1/4)
  last decision: 5xx regression (candidate 8.7%, stable 0.0%;
  2/23 vs 0/318 requests; synthetic probes included)`,
      results: [
        { label: 'From live to stopped', value: '92 seconds' },
        { label: 'Requests that failed', value: '3 of 768' },
        { label: 'Commands we ran to stop it', value: 'None' },
        { label: 'Going back by hand after a later release', value: '16.5 seconds' },
        { label: 'Orders lost', value: 'None' },
      ],
      note: 'The same errors opened one issue with the failing route and the release that caused it. The app has no error-tracking package in it.',
    },
    highlights: [
      {
        title: 'Errors compared, version against version',
        detail:
          'Each step waits until both versions have answered enough requests to compare. More 5xx responses than the running version, or a crash loop, sends traffic back.',
      },
      {
        title: 'Still watching after 100%',
        detail:
          'For 30 minutes after a release takes all traffic, Gregale compares its errors and p95 latency with the version before it. A clear regression rolls it back.',
      },
      {
        title: 'Seven days of Postgres history',
        detail:
          'Open any moment of the last 7 days as a new database or a short-lived branch. The original is never overwritten. In a December 5 test, a restored copy was ready 15 seconds after we started it.',
      },
      {
        title: 'Rows back without losing newer ones',
        detail:
          'In the same test we deleted 500 orders, took a new one, and copied the missing rows back from a branch. The app ended with every old order and the new one.',
      },
    ],
    comparison: [
      {
        capability: 'A version that fails on one route',
        typicalPaas: 'Passes its health check and takes all the traffic',
        gregale: 'Gets 1% first, and its error rate is compared with the running version',
      },
      {
        capability: 'Going back',
        typicalPaas: 'Someone notices, finds the last good deploy and redeploys it',
        gregale: 'Automatic on an error or latency regression, or one command',
      },
      {
        capability: 'Rows deleted by mistake',
        typicalPaas: 'Restore a backup, then work out what changed since',
        gregale: 'Open the database at any moment of the last 7 days beside the live one',
      },
    ],
    limits: [
      'Gradual releases are in beta. Rollback and database restore are generally available.',
      'An app’s first production release goes straight to 100%, because nothing is running to compare it with. Pull request previews and worker apps don’t use a gradual release either.',
      'A few visitors may still meet the broken version before Gregale stops it. In our run it was 3 requests out of 768.',
      'When a migration ran in between, Gregale does not go back by itself. Check that the older code works with the new tables, then confirm the rollback.',
    ],
    elsewhere: [
      'Pick Vercel’s Rolling Releases when the project already lives there and you want a person to press the button for each stage.',
      'Pick Argo Rollouts or Flagger when you run Kubernetes and need your own metrics to decide.',
    ],
    docSlugs: [
      { slug: 'rollouts', label: 'Canary rollouts' },
      { slug: 'rollouts-automatic-canary', label: 'How the default canary decides' },
      { slug: 'rollback-to-revision', label: 'Roll back to a release' },
      { slug: 'postgres-point-in-time-restore', label: 'Restore Postgres to a moment' },
      { slug: 'releases', label: 'Releases & rollbacks' },
      { slug: 'issues', label: 'Issues' },
    ],
    articleSlugs: [
      'canary-deploys',
      'undo-bad-delete-postgres-point-in-time-restore',
      'verify-production-deployment',
      'pre-traffic-service-binding-verification',
    ],
    faq: [
      {
        question: 'Do I have to set up canary releases?',
        answer:
          'No. Every production release after the first one starts at 1% by default. To send a fix to everyone at once, deploy with --rollout immediate. Gregale still watches it for 30 minutes: in a December 22 test, a bad version shipped that way was rolled back 78 seconds after its first failed request.',
      },
      {
        question: 'Does a rollback change my database?',
        answer:
          'No. It brings back the earlier code and leaves every row in place. If a release in between ran a migration, Gregale refuses the rollback and names the releases it would cross, so you can check the older code against the new tables before you confirm.',
      },
      {
        question: 'What if my app has very few visitors?',
        answer:
          'Gregale sends its own requests, twenty a minute split across the routes you choose, to both versions and compares those. The compute they use is billed like any other request, about 0.09 GB-hours for a quiet rollout of a 256 MB app.',
      },
      {
        question: 'How far back can I restore Postgres?',
        answer:
          'Up to 7 days, to any moment. The restored copy counts toward your plan’s database limit, and one restore may go one database past that limit for 7 days. A branch that lasts 7 days or less does not count.',
      },
    ],
  },
  {
    slug: 'edge-security',
    category: 'Edge protection',
    maturity: 'GA & Beta',
    plans: 'Free+ (edge rules), Hobby+ (challenge), Pro+ (WAF)',
    title: 'Pre-wake WAF & edge security',
    headline: 'Block OWASP attacks and scrapers at the edge before your app even wakes',
    summary:
      'In-path OWASP Core Rule Set WAF blocking, adaptive proof-of-work browser challenges, declarative edge caching, and replayable trace tests that reject hostile traffic before waking parked compute.',
    overview:
      'On scale-to-zero platforms without edge enforcement, every scanner probe or credential-stuffing burst wakes a container and bills compute. Gregale evaluates WAF rules, rate limits, IP/country/token checks, and browser challenges in the public edge path so blocked requests receive 403 at $0 compute cost.',
    updatedOn: '2026-12-08',
    codeTitle: 'Trace and test edge rules locally or against a live project environment',
    codeLanguage: 'bash',
    codeSnippet: `# Replay a versioned edge-rule scenario from a JSON file
gregale edge rule trace my-api --file ./edge-trace.json

# Or trace a live project environment against its effective policy
gregale edge rule trace my-api --project shop --environment staging --url https://staging.shop.gregale.app/search`,
    highlights: [
      {
        title: 'In-path OWASP WAF blocking',
        detail:
          'kind=waf rules on Pro and Scale inspect matched headers and URLs against the OWASP Core Rule Set (SQLi, XSS, path traversal, scanners). Block mode rejects with 403 before waking your app at paranoia level 1; paranoia level 2 runs in observe-only preview.',
      },
      {
        title: 'Zero-third-party browser challenge',
        detail:
          'kind=challenge stops scrapers with a lightweight proof-of-work check and signed pass cookie on custom domains too, while verified API keys, consumer keys, and JWTs pass without friction.',
      },
      {
        title: 'Replayable edge rule trace & rollback',
        detail:
          'Verify how a request matches your rules before pushing changes using gregale edge rule trace scenarios, and inspect rule revision history or roll back anytime.',
      },
      {
        title: 'Serve public API reads without waking your app (beta)',
        detail:
          'Serve public reads like /api/pricing from the edge while your app is parked. Set a freshness window, limit background refreshes to running instances, and purge the cache when prices change.',
      },
    ],
    comparison: [
      {
        capability: 'Requests blocked before app wake',
        typicalPaas: 'Traffic reaches container or requires external WAF proxy',
        gregale: 'Refused at the edge (403); parked microVM stays at $0',
      },
      {
        capability: 'OWASP Core Rule Set WAF',
        typicalPaas: 'Usually an enterprise add-on or external CDN layer',
        gregale: 'Built-in kind=waf rules with observe, warn, and block modes',
      },
      {
        capability: 'Scraper challenge without CAPTCHA SaaS',
        typicalPaas: 'External CAPTCHA scripts or Cloudflare enterprise config',
        gregale: 'Native proof-of-work pass cookie that exempts API keys & JWTs',
      },
    ],
    docSlugs: [
      { slug: 'security', label: 'Security & WAF' },
      { slug: 'edge-rules', label: 'Edge rules' },
      { slug: 'edge-rule-trace', label: 'Edge rule trace' },
      { slug: 'cache', label: 'Response caching' },
    ],
    articleSlugs: [
      'edge-rules-rate-limiting-trace-testing',
      'declarative-edge-response-cache',
      'ssrf-protection-egress-denylist-paas',
    ],
    faq: [
      {
        question: 'Do blocked requests wake a parked Gregale app or count toward my bill?',
        answer:
          'No. Requests refused at the edge by WAF block rules, browser challenges, rate limits, or access controls never wake your Firecracker microVM and cost nothing.',
      },
      {
        question: 'Which plans include WAF and browser challenge rules?',
        answer:
          'General edge rules and rate limits are available across plans including Free. Browser challenges (kind=challenge) unlock on Hobby, Pro, and Scale (up to 3, 10, and 25 rules). OWASP WAF rules (kind=waf) unlock on Pro and Scale, with observe/warn/block available per account rollout at paranoia level 1.',
      },
      {
        question: 'Will browser challenge rules break API clients calling my backend?',
        answer:
          'No. Requests carrying a verified API key, consumer key, or JWT bypass the browser challenge automatically so programmatic clients keep working.',
      },
    ],
  },
  {
    slug: 'realtime-scale-to-zero',
    category: 'Realtime',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See realtime plans',
    title: 'Managed WebSocket and SSE hosting for idle apps',
    headline: 'Keep browsers connected while your app sleeps',
    summary:
      'Gregale holds the WebSocket and SSE connections, so your app can sleep between messages. It is part of every paid plan, from $10 a month, with up to 200 connections on Hobby.',
    problem:
      'An order screen, a progress bar or a chat needs an open connection to every browser. If your app holds those connections itself, it has to run day and night for screens that are mostly waiting, and every deploy cuts them off.',
    overview:
      'Browsers connect to an address on your app’s own domain, and Gregale answers their heartbeats. When something happens, your code publishes one message to a channel and everyone listening gets it. A message from a browser reaches your app as a normal HTTP request.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
    codeTitle: 'Create an endpoint, then publish from anywhere',
    codeLanguage: 'bash',
    codeSnippet: `# Browser messages will arrive at your app as HTTP requests
printf '%s\\n' "$CALLBACK_TOKEN" | gregale realtime create my-app \\
  --callback-url https://my-app.example.com \\
  --callback-auth-token-stdin

# Clients connect to wss://my-app.example.com/__gregale/realtime/ENDPOINT_ID
gregale realtime publish my-app "$ENDPOINT_ID" kitchen \\
  --data '{"order":3,"item":"Tea","status":"new"}'`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We connected a client to the “kitchen” channel of a small shop app, put the app to sleep, and published an order from the command line. The client’s own log shows the message arriving while no copy of the app was running.',
      output: `# The client
19:37:39.873Z connected

# The app goes to sleep
$ gregale app park corner-shop
$ gregale app instances corner-shop
corner-shop: no instances (app is parked)

# An order comes in
$ gregale realtime publish corner-shop $ENDPOINT kitchen --data '{"order":3,…}'
Realtime message queued for 1 of 1 targeted connection(s).

# The client
19:38:03.576Z message {"order":3,"item":"Tea","status":"new"}`,
      results: [
        { label: 'Copies of the app running when the message arrived', value: 'None' },
        { label: 'The publish command, start to finish', value: '0.49 seconds' },
        { label: 'Reconnects', value: 'None' },
      ],
      note: 'In a longer test on December 22, a visitor stayed connected for 7 minutes and 19 seconds while the app slept.',
    },
    highlights: [
      {
        title: 'Heartbeats are not your app’s job',
        detail:
          'Gregale keeps each socket open and answers its pings. Your app stays asleep and uses no memory while a hundred screens sit idle.',
      },
      {
        title: 'Messages from browsers are HTTP requests',
        detail:
          'A message, a new connection or a disconnect calls a route in your app. It wakes, handles the request and can sleep again.',
      },
      {
        title: 'Publish from a job, a cron or another service',
        detail:
          'Send to a channel or to one connection with the Node, Python and Go SDKs, the API or the CLI. The sender does not hold a connection.',
      },
      {
        title: 'Deploys don’t drop the screen',
        detail:
          'The connection ends at Gregale, not inside your app, so a new version of the app does not cut it.',
      },
    ],
    comparison: [
      {
        capability: 'A hundred idle browsers',
        typicalPaas: 'Keep the app running, and billed, around the clock',
        gregale: 'Held by Gregale while the app sleeps',
      },
      {
        capability: 'Sending an update from a background job',
        typicalPaas: 'Redis pub/sub and a server that owns the sockets',
        gregale: 'One publish call',
      },
      {
        capability: 'Networks that block WebSockets',
        typicalPaas: 'Write and host a fallback',
        gregale: 'Server-Sent Events on the same endpoint',
      },
    ],
    limits: [
      'Managed realtime is in beta on Hobby, Pro and Scale. Message history, presence and one-time tickets are still in preview.',
      'Hobby allows 200 connections at once, Pro 1,000 and Scale 5,000, counted across your account.',
      'Delivered messages count toward your app’s outgoing traffic.',
    ],
    elsewhere: [
      'Pick Cloudflare Durable Objects when each room needs its own state and code next to the socket.',
      'Open WebSockets inside your own app when it must read every raw frame, as a multiplayer game does. Gregale supports that too, and the app stays running while a socket is open.',
      'Pick Ably when messages must be delivered from many regions of the world.',
    ],
    docSlugs: [
      { slug: 'realtime', label: 'Managed realtime' },
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'sdks', label: 'SDKs' },
      { slug: 'billing', label: 'Billing' },
    ],
    articleSlugs: [
      'websockets-scale-to-zero-platforms-compared',
      'websockets-sse-scale-to-zero',
      'scale-to-zero-without-cold-starts',
      'hard-cloud-spend-caps',
    ],
    researchSlugs: [
      'websocket-sse-idle-cost-matrix-2026-12-09',
      'paas-intermittent-api-cost-model-2026-11-25',
    ],
    faq: [
      {
        question: 'Which plan supports 1,000 concurrent connections?',
        answer:
          'Pro allows 1,000 WebSocket and SSE connections at once across the account. Scale allows 5,000. Count open tabs, not users, and leave room for reconnects.',
      },
      {
        question: 'What does a dashboard with 100 idle connections cost?',
        answer:
          'It fits the Hobby plan, which costs $10 a month and allows 200 connections. Heartbeats use no app compute. Callbacks to your app use compute for as long as they run, and delivered messages use the app’s traffic allowance.',
      },
      {
        question: 'How do I decide who may listen to a channel?',
        answer:
          'Gregale asks your app when a client connects or joins a channel, and your app answers yes or no. Keep account credentials on your backend, never in the browser.',
      },
      {
        question: 'Can I keep WebSockets inside my own app?',
        answer:
          'Yes. Turn on --websocket-enabled for the app. Those sockets end inside your virtual machine, so it stays running, and billed, for as long as one is open.',
      },
    ],
  },
  {
    slug: 'durable-webhooks-and-workflows',
    category: 'Async & workflows',
    maturity: 'GA & Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See workflow plans',
    title: 'Durable webhooks, delayed tasks & workflows',
    headline: 'Queue signed webhooks while your app sleeps',
    summary:
      'On Hobby and higher plans, Gregale verifies incoming signatures and saves each webhook before replying. If your app is asleep, Gregale wakes it to deliver the event and retries failed deliveries.',
    overview:
      'External webhook providers time out or fail deliveries if a sleeping backend takes too long to respond or hits a transient error. Gregale combines signature verification, durable queuing, delayed tasks, batch jobs, crons, and multi-step workflow recovery natively on the same platform.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-13',
    codeTitle: 'Register a durable Stripe webhook and inspect dead-letter entries',
    codeLanguage: 'bash',
    codeSnippet: `curl -X POST https://api.gregale.dev/v1/apps/my-api/inbound-webhooks \\
  -H "Authorization: Bearer $GREGALE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "stripe-primary",
    "provider": "stripe",
    "signing_secret": "whsec_...",
    "delivery_path": "/internal/stripe"
  }'

# Inspect failed deliveries or delayed tasks in the unified dead-letter ledger
gregale dlq list my-api`,
    highlights: [
      {
        title: 'Persist-before-ack inbound webhooks',
        detail:
          'Verifies Stripe or generic HMAC-SHA256 signatures, deduplicates on X-Gregale-Event-ID, persists to the durable queue, and returns 202 Accepted before waking your app.',
      },
      {
        title: 'Delayed one-shot execution',
        detail:
          'Schedule a durable future invocation directly on Gregale without provisioning a separate Redis queue, cron daemon, or external scheduler.',
      },
      {
        title: 'Built-in jobs, crons & pull leases',
        detail:
          'Run HTTP crons or command tasks alongside your app, process large batches with jobs and artifacts, or lease messages directly from workers without an HTTP listener.',
      },
      {
        title: 'Stored & code-first durable workflows',
        detail:
          'Orchestrate multi-step execution with retries, waits, dependencies, scheduled triggers, workflow insights, and configurable recovery policies.',
      },
    ],
    comparison: [
      {
        capability: 'Webhooks arriving while backend sleeps',
        typicalPaas: 'May time out on cold boot or drop on 503',
        gregale: 'Signature checked and queued durably before 202 Accepted',
      },
      {
        capability: 'Delayed tasks, crons & retries',
        typicalPaas: 'Requires Upstash QStash, Inngest, or Temporal add-ons',
        gregale: 'Built into the core API with unified dead-letter ledger',
      },
      {
        capability: 'Pull-queue worker model',
        typicalPaas: 'Manage SQS/RabbitMQ separately',
        gregale: 'Pull leases with capacity-controlled worker acks/nacks',
      },
    ],
    docSlugs: [
      { slug: 'inbound-webhooks', label: 'Inbound webhooks' },
      { slug: 'event-driven', label: 'Event-driven workloads' },
      { slug: 'stored-workflows', label: 'Stored workflows' },
      { slug: 'code-workflows', label: 'Code workflows' },
      { slug: 'jobs', label: 'Jobs' },
      { slug: 'crons', label: 'Scheduled crons' },
      { slug: 'queue-pull-leases', label: 'Pull-queue leases' },
    ],
    articleSlugs: [
      'durable-inbound-webhooks-scale-to-zero',
      'durable-code-workflows-scale-to-zero',
      'stored-workflow-recovery-missed-schedules',
      'scale-to-zero-cron-jobs-event-triggers',
      'pull-queue-workers-workload-identity',
    ],
    faq: [
      {
        question: 'Which webhook providers are supported out of the box?',
        answer:
          'Inbound webhook endpoints support stripe (verifying Stripe signatures with sealed secrets) and generic HMAC-SHA256 senders using X-Gregale-Event-ID, X-Gregale-Event-Type, X-Gregale-Timestamp, and X-Gregale-Signature headers.',
      },
      {
        question: 'What happens if my app returns an error when delivering a queued webhook?',
        answer:
          'Failed deliveries retry according to your plan policy (3, 10, or 25 attempts on Hobby, Pro, and Scale) and land in the app dead-letter queue (gregale dlq list) for inspection and replay.',
      },
      {
        question: 'Can I share one workflow recovery policy across scheduled and manual runs?',
        answer:
          'Yes. Stored workflows, delayed tasks, and async invocations expose run history, status insights, and policy-based recovery in both the dashboard and CLI.',
      },
    ],
  },
  {
    slug: 'firecracker-scale-to-zero',
    category: 'Runtime',
    maturity: 'GA & Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Firecracker microVMs that sleep and wake',
    headline: 'A virtual machine for every app, awake in a third of a second',
    summary:
      'Every instance runs in its own Firecracker microVM with its own kernel. An idle app is saved to disk with its memory intact, so the next request continues from there instead of starting the app again.',
    problem:
      'Most hosts make you choose. Either your app shares a kernel with other customers, or it gets its own machine that runs, and bills, all night for nobody. And when a sleeping container wakes, it starts from zero: load the framework, open the connections, warm up.',
    overview: `Bring a Dockerfile, an image or plain source. If your app calls another of your services and both are asleep, Gregale wakes them together. ${RESTORE_TARGET}. ${RESTORE_CONTEXT}`,
    updatedOn: '2026-12-25',
    codeTitle: 'Refresh connections after a wake, and wake services together',
    codeLanguage: 'yaml',
    codeSnippet: `# gregale.yaml: refresh in-memory connections right after a wake
lifecycle:
  after_restore:
    path: /internal/after-restore
    timeout_ms: 500

# compose.yaml: wake the services this one depends on
services:
  billing:
    build: ./billing
    x-gregale-wake-ahead: true`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We put a small shop API to sleep five times and timed the next request from a laptop in Istanbul. The request reads orders from Postgres, so each number covers the network, the wake, the app and the query. The last line is Gregale’s own timeline of the final wake.',
      output: `request                    1      2      3      4      5   median
first after sleeping   0.875  0.826  0.843  0.822  0.820   0.826 s
the next one           0.492  0.479  0.476  0.484  0.484   0.484 s

restore=76ms readiness=5ms wake_to_running=123ms first_byte=346ms`,
      results: [
        { label: 'What sleeping cost that visitor', value: '0.34 seconds' },
        { label: 'Bringing the saved machine back', value: '76 ms' },
        { label: 'Until the app answered its health check', value: '5 ms more' },
      ],
      note: 'Distance is most of the rest. In a December 15 test, a client in Canada saw a median of 206 ms after sleep and 30 ms while the app was awake, over 12 trials.',
    },
    highlights: [
      {
        title: 'Its own kernel, not a shared one',
        detail:
          'Instances don’t share an operating system with other customers. Each has its own Linux kernel, memory limit and network, held by the hypervisor.',
      },
      {
        title: 'Nothing to start again',
        detail:
          'The snapshot includes the running process and what it has in memory. A framework that takes seconds to load does it once, not on each wake.',
      },
      {
        title: 'Services wake together',
        detail:
          'When an app wakes, the internal services it declares start waking too. In our December 17 test the internal call took 31 to 61 ms that way, and 227 to 405 ms without it.',
      },
      {
        title: 'A cold boot is always there',
        detail:
          'A snapshot is a shortcut, not a requirement. If one is missing, or your after-restore hook fails, Gregale boots the app from its image instead.',
      },
    ],
    comparison: [
      {
        capability: 'What separates you from other customers',
        typicalPaas: 'Often a container on a shared Linux kernel',
        gregale: 'A Firecracker virtual machine with its own kernel',
      },
      {
        capability: 'The first request after a quiet night',
        typicalPaas: 'Starts the process, loads the framework, connects again',
        gregale: 'Continues from saved memory, with a cold boot as the fallback',
      },
      {
        capability: 'An API that calls a sleeping service',
        typicalPaas: 'The caller wakes first, then waits for the next one',
        gregale: 'Declared dependencies wake at the same time',
      },
    ],
    limits: [
      'The first request after a quiet period waits for the wake. Paid plans can keep a minimum number of instances ready.',
      'Local files don’t survive a sleep that ends in a cold boot or a new release. Keep files in a bucket and data in a database.',
      'A database may close a connection while the app sleeps. Most pools open a new one; for the rest, use the after-restore hook, which is in beta.',
    ],
    elsewhere: [
      'Pick Fly.io when you want to manage Firecracker machines yourself, in many regions.',
      'Pick AWS Lambda when the work is short functions inside an AWS account.',
      'Pick a dedicated server when the app is busy around the clock and never sleeps.',
    ],
    docSlugs: [
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'wake-timeline', label: 'Wake timeline' },
      { slug: 'internal-services', label: 'Internal services' },
      { slug: 'multi-service', label: 'Multi-service Compose' },
      { slug: 'container-compatibility', label: 'Container compatibility' },
      { slug: 'scaling-policy', label: 'Scaling policies' },
    ],
    articleSlugs: [
      'scale-to-zero-without-cold-starts',
      'microvm-isolation',
      'private-microservice-networking-no-vpc',
      'deploy-docker-container-scale-to-zero-no-rewrite',
    ],
    researchSlugs: [
      'firecracker-snapshot-restore-ssd-2026-09-09',
      'intermittent-fastapi-cost-2026-11-24',
      'paas-intermittent-api-cost-model-2026-11-25',
    ],
    faq: [
      {
        question: 'What does the snapshot restore target measure?',
        answer: `${RESTORE_TARGET}. ${RESTORE_CONTEXT} The platform interval runs from capacity admission to the first byte from your app: scheduling, restoring the snapshot and the internal proxy.`,
      },
      {
        question: 'Do my Docker images run unchanged?',
        answer:
          'A Linux/amd64 image that serves HTTP and keeps its data outside the container does. Gregale also warns you before a deploy when it sees code that relies on local files.',
      },
      {
        question: 'Do I have to configure anything for services to wake together?',
        answer:
          'Not inside a project: it is on by default for the dependencies you declare. You can turn it on or off per app with gregale app wake-ahead.',
      },
      {
        question: 'Am I billed while the app sleeps?',
        answer:
          'Not for compute. An instance that serves requests also pauses about a second after its last one, and paused time is not billed. An app doing background work keeps running, and is billed, while it works.',
      },
    ],
  },
  {
    slug: 'zero-secret-outbound',
    category: 'Zero-trust security',
    maturity: 'GA & Beta',
    plans: 'Free+ (secrets, OIDC, scans), Hobby+ (outbound integrations)',
    title: 'Zero-secret outbound relay & workload identity',
    headline: 'Call third-party APIs without ever putting the API key in your app’s environment',
    summary:
      'Inject upstream API credentials at Gregale’s outbound relay, exchange short-lived OIDC workload identity tokens, scan deployments for CVEs and leaked secrets, and reload secrets without dropping traffic.',
    overview:
      'Storing raw vendor API keys in container environment variables exposes credentials to application-level RCE, dependency supply-chain leaks, or stale snapshots. Gregale removes static secrets wherever possible and strictly controls every credential that remains.',
    updatedOn: '2026-12-08',
    codeTitle: 'Keep vendor keys in Gregale’s outbound relay and rotate app secrets safely',
    codeLanguage: 'bash',
    codeSnippet: `# Seal a provider Authorization header in Gregale's outbound relay (never exposed in app env)
curl -X PUT https://api.gregale.dev/v1/outbound/integrations/$INTEGRATION_ID/credential \\
  -H "Authorization: Bearer $GREGALE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"authorization": "Bearer re_live_..."}'

# Rotate an app secret cleanly with snapshot invalidation and rolling drain
gregale env rotate --app my-api DATABASE_URL="$NEW_DATABASE_URL" --restart`,
    highlights: [
      {
        title: 'Credential-injecting outbound relay',
        detail:
          'Register provider origin, allowed HTTP methods/paths, and daily limits on an outbound integration (per-account preview on paid plans). The relay attaches Authorization in transit — app code never reads the key.',
      },
      {
        title: 'Short-lived OIDC workload identity',
        detail:
          'Authenticate workloads to external cloud providers with signed short-lived OIDC tokens instead of pasting static cloud access keys.',
      },
      {
        title: 'Automated CVE & secret scanning',
        detail:
          'Every deployment can be scanned for known vulnerabilities and accidentally committed credentials alongside an outbound SSRF egress denylist covering RFC1918, loopback, and IMDS.',
      },
      {
        title: 'Snapshot-safe secret rotation',
        detail:
          'Mutating a secret invalidates prior snapshots immediately; adding --restart queues a rolling replacement that drains old VMs without ever snapshotting old credentials.',
      },
    ],
    comparison: [
      {
        capability: 'Third-party API credentials in app runtime',
        typicalPaas: 'Plain env vars readable by any compromised package',
        gregale: 'Outbound relay injects sealed headers outside the microVM',
      },
      {
        capability: 'Cloud provider auth',
        typicalPaas: 'Static IAM keys copied into env config',
        gregale: 'Short-lived OIDC workload identity tokens (Beta)',
      },
      {
        capability: 'Snapshots after secret rotation',
        typicalPaas: 'Risk of stale memory/env state in warm containers',
        gregale: 'Auto-invalidates snapshots + rolling --restart drain',
      },
    ],
    docSlugs: [
      { slug: 'outbound-integrations', label: 'Outbound integrations' },
      { slug: 'secrets', label: 'Secrets management' },
      { slug: 'security', label: 'Security overview' },
      { slug: 'egress-denylist', label: 'Egress denylist' },
    ],
    articleSlugs: [
      'zero-secret-outbound-api-relay',
      'zero-restart-secret-rotation',
      'pull-queue-workers-workload-identity',
      'ssrf-protection-egress-denylist-paas',
    ],
    faq: [
      {
        question: 'Can my application code read a credential stored on an outbound integration?',
        answer:
          'No. The credential is sealed at rest and never exposed in the microVM environment or API responses (which only report credential_configured: true). Gregale injects it at the outbound relay after checking method, path, and rate policy.',
      },
      {
        question: 'Are outbound integrations enabled by default on all accounts?',
        answer:
          'Outbound integrations are available on Hobby, Pro, and Scale plans as a per-account preview enabled through support. Sealed app secrets, OIDC workload identity, and egress SSRF protection are available independently.',
      },
      {
        question: 'How does secret rotation interact with Firecracker snapshots?',
        answer:
          'Updating or rotating any secret automatically invalidates existing snapshots so no restored microVM can boot with old credentials. Passing --restart runs a rolling cold-boot replacement cleanly.',
      },
    ],
  },
  {
    slug: 'mcp-hosting',
    category: 'AI & MCP',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See MCP hosting plans',
    title: 'MCP server hosting for Node.js, Python and Go',
    headline: 'Put your MCP server online and let it sleep between calls',
    summary:
      'Deploy a Node.js, Python or Go MCP server from its folder and give Claude, Cursor or ChatGPT one HTTPS address. From $10 a month, beside the API and database your tools use.',
    problem:
      'An MCP server on your laptop works for you. The rest of the team needs an address that is always there, and most of the day nobody calls it. Then come the questions a public tool raises: who may call it, how long may a call run, and what happens to connected clients when you ship a new version.',
    overview:
      'Your server is an ordinary app that speaks Streamable HTTP at /mcp, so it gets the same gradual releases, logs and rollback as your API. Three starters come with sample tools, a resource and a prompt. If you already have a server built with FastMCP or an official SDK, deploy that folder instead.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
    codeTitle: 'Create a server, deploy it and call a tool',
    codeLanguage: 'bash',
    codeSnippet: `# A Node.js server with sample tools. Add --runtime python or --runtime go
gregale mcp server init --path ./my-mcp
gregale deploy --name my-mcp --path ./my-mcp

# Let MCP clients in, with longer tool calls
gregale app my-mcp --no-require-authn --request-timeout 300

# Call it the way a client would
gregale mcp client call --url https://my-mcp.gregale.app/mcp \\
  --tool add --arguments '{"a":7,"b":5}'`,
    proof: {
      ranOn: '2026-12-24',
      intro:
        'We deployed an order-lookup server written with FastMCP, the popular Python framework, and called it from its own client. A plain gregale deploy worked the first time.',
      results: [
        { label: 'Folder to live address, two runs', value: '54 and 62 seconds' },
        { label: '100 lookups, 10 at a time', value: '100 correct, median 373 ms' },
        { label: '50 lookups at the same moment', value: '50 of 50 answered' },
        { label: 'A tool that works for 90 seconds', value: 'Finished, with live progress' },
        { label: 'Connect and first answer after sleeping', value: '1.37 seconds' },
        { label: 'The same while awake', value: '1.01 seconds' },
      ],
      note: 'You can try a server that runs on Gregale now. Connect a client to https://mcp-server-node.gregale.app/mcp and ask it to add two numbers. It is public, so don’t send it private data.',
    },
    highlights: [
      {
        title: 'Any language with an HTTP server',
        detail:
          'Official starters for Node.js, Python and Go, or bring a server you already have. The address and the protocol are standard, so clients don’t need a plugin.',
      },
      {
        title: 'You choose who may call',
        detail:
          'Leave a server open, or accept only access tokens from your own sign-in provider. The starters check the token on every request.',
      },
      {
        title: 'Permissions for each tool',
        detail:
          'The starters read a file that maps every tool to the scopes it needs. A tool you forgot to list is hidden, and a call to it is refused.',
      },
      {
        title: 'The database is next door',
        detail:
          'Attach Postgres, a bucket or a cache and your tools get the address as an environment variable. There is no second account to connect.',
      },
    ],
    comparison: [
      {
        capability: 'A server nobody calls at night',
        typicalPaas: 'A machine that runs, and bills, all night',
        gregale: 'Asleep at no compute charge; the monthly plan still applies',
      },
      {
        capability: 'A tool that takes minutes',
        typicalPaas: 'Cut off at the platform’s request limit',
        gregale: 'Up to 300 seconds on Pro and 900 on Scale',
      },
      {
        capability: 'Shipping a broken version',
        typicalPaas: 'Connected clients meet the errors',
        gregale: 'Starts at 1% of requests and goes back when errors rise',
      },
    ],
    limits: [
      'MCP hosting is in beta on Hobby, Pro and Scale.',
      'A new app is closed until you open it, so an MCP client gets HTTP 401 at first. The third command above opens it.',
      'Gregale hosts Streamable HTTP servers. A server that only speaks stdio needs an HTTP wrapper.',
    ],
    elsewhere: [
      'Pick FastMCP Gateway when all your servers are FastMCP projects on GitHub and you want sign-in built in.',
      'Pick Cloudflare Workers for small tools you can write for its runtime.',
      'Pick Vercel when the server is one route in a Next.js app you already host there.',
    ],
    docSlugs: [
      { slug: 'mcp-hosting', label: 'Host an MCP server' },
      { slug: 'agents', label: 'Coding agents' },
      { slug: 'claude-code', label: 'Claude Code' },
      { slug: 'cursor', label: 'Cursor' },
      { slug: 'codex', label: 'Codex' },
      { slug: 'gemini-cli', label: 'Gemini CLI' },
    ],
    articleSlugs: [
      'mcp-server-hosting',
      'host-python-fastmcp-server',
      'mcp-server-hosting-cost',
      'hosting-mcp-server-deploy-logs-rollback',
    ],
    researchSlugs: [
      'mcp-server-hosting-matrix-2026-12-09',
      'agent-ops-guardrails-matrix-2026-11-25',
    ],
    faq: [
      {
        question: 'Which plan fits a slow MCP tool?',
        answer:
          'Hobby allows up to 60 seconds per request. For a 90-second tool, choose Pro or Scale. Pro allows up to 300 seconds. On Scale you can raise the request timeout to 900 seconds. Check the client timeout too.',
      },
      {
        question: 'How does Gregale compare with other MCP hosts?',
        answer:
          'We compared 15 providers on December 24, 2026, from FastMCP Gateway to Google Cloud Run. The table in our guide to MCP server hosting lists what each one runs, who may call it and what it costs to start.',
      },
      {
        question: 'Can a server stay private to my team?',
        answer:
          'Yes. Set the starter to accept only tokens from your sign-in provider, or keep the app closed and give callers a Gregale API key. Don’t open a server whose tools can read private data.',
      },
      {
        question: 'What happens if I forget to list a tool in the scope map?',
        answer:
          'It stays hidden. In the starters, the map in gregale-mcp.json is an allowlist: a tool that is missing from it does not show up in the list, and calling it returns 403.',
      },
    ],
  },
  {
    slug: 'strict-budgets',
    category: 'Cost control',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Hard spend caps and budgets',
    headline: 'A monthly limit that stops your apps, not one that emails you',
    summary:
      'Every paid plan starts with a hard cap on extra charges. Reach it and your workloads stop, with nothing deleted. Budgets warn you earlier and can stop pull request previews on their own.',
    problem:
      'A retry loop, a scraper or a forgotten preview can run up a bill in a night. On many platforms a budget is an email: it tells you what already happened, and the meter keeps running until someone wakes up and reads it.',
    overview:
      'The cap is there from the day you subscribe. Usage past your plan’s allowance is billed up to the cap and never past it. A deploy key in CI or a coding agent can ship code, but cannot raise the cap: that takes an admin sign-in with two-factor authentication.',
    updatedOn: '2026-12-25',
    codeTitle: 'Set the cap, warn earlier and see what each app costs',
    codeLanguage: 'bash',
    codeSnippet: `# Allow $25 of extra charges a month (the amount is in cents)
gregale billing spend-cap 2500

# See what a budget would do before you save it
gregale billing budget-preview --file previews.json
gregale billing budgets create --file previews.json --key previews

# Where this month's money went
gregale app costs my-api`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We ran a small shop for a test session: four deploys, one of them broken on purpose, several wakes and about 800 requests. Then we asked what it had cost, and what a $10 budget for previews would do.',
      output: `$ gregale app costs corner-shop
compute: USD 0.00 (0.0207 GB-hours)

$ gregale billing budget-preview --file previews.json
Budget: Preview spending
Known net_usage cost: USD 0.00 / USD 10.00
At the limit: stop the selected workloads after a 30-second drain.
Pending work stays queued.`,
      results: [
        { label: 'Compute the shop used', value: '0.0207 GB-hours' },
        { label: 'At the $0.05 rate, without a plan allowance', value: 'About $0.001' },
        { label: 'Share of Hobby’s monthly allowance', value: 'About 0.01%' },
      ],
    },
    highlights: [
      {
        title: 'On from the first day',
        detail:
          'The cap starts at $10 on Hobby, $50 on Pro and $150 on Scale. You can lower it, or raise it to $75, $200 and $1,000. A Pro month can cost at most $80 before tax until you change it.',
      },
      {
        title: 'Stopping is not deleting',
        detail:
          'Apps, workers and databases stop and keep their data. Crons, webhooks and delayed tasks wait without using up their retries. Raise the cap and the next request wakes everything, with no redeploy.',
      },
      {
        title: 'Previews can stop first',
        detail:
          'A budget can stop pull request previews at an amount you choose while production keeps serving. Alerts go to email, Slack or PagerDuty.',
      },
      {
        title: 'A price for every app',
        detail:
          'See compute and traffic for each app, a forecast for the month, and a budget alert when the current pace would pass your limit.',
      },
    ],
    comparison: [
      {
        capability: 'Passing the monthly budget',
        typicalPaas: 'An email, while everything keeps running',
        gregale: 'Workloads stop, and the bill stops at the cap',
      },
      {
        capability: 'Protection on the day you sign up',
        typicalPaas: 'Usually off until you find the setting',
        gregale: 'On by default on every paid plan',
      },
      {
        capability: 'Previews nobody closed',
        typicalPaas: 'Often keep running until someone closes them',
        gregale: 'A budget can stop them on its own',
      },
    ],
    limits: [
      'At the cap your apps stop answering: a request gets HTTP 402 until you raise the cap or the month ends. Set an alert below it.',
      'The cap covers charges past your allowance. The price of the plan itself comes on top.',
      'Tax is added after the cap.',
    ],
    elsewhere: [
      'Railway has a similar hard limit on every plan. Pick it when the rest of your stack already runs there.',
      'Pick a fixed-price server when a stopped app would cost you more than a larger bill.',
    ],
    docSlugs: [
      { slug: 'cost-controls', label: 'Cost controls' },
      { slug: 'spend-cap-reached', label: 'When the cap is reached' },
      { slug: 'billing', label: 'Billing & forecasts' },
      { slug: 'plans', label: 'Plans & limits' },
      { slug: 'preview-environments', label: 'Preview environments' },
    ],
    articleSlugs: ['hard-cloud-spend-caps', 'ai-agent-hosting-budget', 'preview-environments'],
    researchSlugs: [
      'paas-intermittent-api-cost-model-2026-11-25',
      'intermittent-fastapi-cost-2026-11-24',
    ],
    faq: [
      {
        question: 'Does reaching the spend cap delete my apps or databases?',
        answer:
          'No. Workloads stop and keep their data, and queued work waits. Raise the cap, or wait for the new UTC month, and the next request wakes your app.',
      },
      {
        question: 'What does the Free plan do at its limit?',
        answer:
          'It stops. Free includes 20 GB-RAM-hours of compute and 10 GiB of traffic a month, never sends a bill and cannot turn on extra charges.',
      },
      {
        question: 'Can a coding agent or a CI job raise the cap?',
        answer:
          'No. Changing it needs an admin credential and two-factor authentication. Deploy keys and agent keys can ship code but not change what you may spend.',
      },
      {
        question: 'Can I pause all spending right now?',
        answer:
          'Yes. Set the cap to 0 and every workload stops, even inside the included allowance. Set it back to an amount to start again. Nothing is deleted.',
      },
      {
        question: 'Can I export costs for my finance team?',
        answer:
          'Yes. gregale billing export writes the month’s invoice lines as a CSV in the FOCUS 1.4 format, with a file that says which columns are covered. The export is in beta and does not cover every column yet.',
      },
    ],
  },
];

export function findFeature(slug: string): Feature | undefined {
  return FEATURES.find((feature) => feature.slug === slug);
}

export interface FeatureSection {
  id: FeatureGroup;
  heading: string;
  features: readonly Feature[];
}

/** The groups on `/features`, in page order. */
export const FEATURE_SECTIONS: readonly FeatureSection[] = (
  [
    ['overview', 'Start here'],
    ['product', 'Products'],
    ['running', 'Running in production'],
    ['platform', 'Platform features'],
  ] as const
).map(([id, heading]) => ({
  id,
  heading,
  features: FEATURES.filter((feature) => (feature.group ?? 'platform') === id),
}));

const cell = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('|', '\\|').trim();

/** Markdown version of one `/features/<slug>` page for `Accept: text/markdown` and `llms-full.txt`. */
export function featureMarkdown(feature: Feature, siteUrl: string): string {
  const highlights = feature.highlights
    .map((item) => `- **${item.title}:** ${item.detail}`)
    .join('\n');
  const table = [
    '| Capability | Typical PaaS | Gregale |',
    '|---|---|---|',
    ...feature.comparison.map(
      (row) => `| ${cell(row.capability)} | ${cell(row.typicalPaas)} | ${cell(row.gregale)} |`
    ),
  ].join('\n');
  const docs = feature.docSlugs
    .map((doc) => `- [${doc.label}](${siteUrl}/docs/${doc.slug}.md)`)
    .join('\n');
  const articles = feature.articleSlugs
    .map((slug) => `- [${slug}](${siteUrl}/articles/${slug}.md)`)
    .join('\n');
  const faq = feature.faq.map((item) => `### ${item.question}\n\n${item.answer}`).join('\n\n');

  const list = (items: readonly string[]) => items.map((item) => `- ${item}`).join('\n');

  const sections = [
    `# ${feature.title}`,
    `> ${feature.summary}`,
    `Category: ${feature.category} · Maturity: ${feature.maturity} · Plans: ${feature.plans} · Updated ${feature.updatedOn}`,
    ...(feature.pricingCta ? [`[${feature.pricingCta}](${siteUrl}/pricing)`] : []),
    ...(feature.problem ? [`## The problem\n\n${feature.problem}`] : []),
    `## ${feature.codeTitle}\n\n${feature.overview}\n\n\`\`\`${feature.codeLanguage}\n${feature.codeSnippet}\n\`\`\``,
    ...(feature.proof ? [productionRunMarkdown(feature.proof)] : []),
    `## Key capabilities\n\n${highlights}`,
    `## Typical PaaS vs. Gregale\n\n${table}`,
  ];

  const vendors = vendorsForFeature(feature.slug);
  if (vendors) sections.push(featureVendorsMarkdown(vendors));
  if (feature.limits) sections.push(`## Limits\n\n${list(feature.limits)}`);
  if (feature.elsewhere) {
    sections.push(`## When something else fits better\n\n${list(feature.elsewhere)}`);
  }

  sections.push(`## Documentation\n\n${docs}`, `## Related guides\n\n${articles}`);

  if (feature.researchSlugs?.length) {
    const studies = feature.researchSlugs
      .map((slug) => `- [${slug}](${siteUrl}/research/${slug}.md)`)
      .join('\n');
    sections.push(`## Research\n\n${studies}`);
  }

  const starters = templatesForFeature(feature.slug);
  if (starters.length > 0) {
    const starterLines = starters
      .map((entry) => `- [${entry.title}](${entry.repoUrl}) (${entry.runtime}): ${entry.summary}`)
      .join('\n');
    sections.push(
      `## Runnable starters on GitHub\n\n${starterLines}\n\nBrowse all starters: ${siteUrl}/templates.md`
    );
  }

  sections.push(`## Frequently asked questions\n\n${faq}`);
  sections.push(`Canonical URL: ${siteUrl}/features/${feature.slug}`);

  return sections.join('\n\n') + '\n';
}
