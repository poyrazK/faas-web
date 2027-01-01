import type { FaqEntry } from './faq.ts';
import { RESTORE_CONTEXT, RESTORE_TARGET } from './platform-claims.ts';
import { LEAD_HIGHLIGHTS, type FeatureLead } from './feature-lead.ts';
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
  lead?: FeatureLead;
  codeTitle: string;
  codeLanguage: string;
  codeSnippet: string;
  proof?: ProductionRun;
  highlights: readonly FeatureHighlight[];
  /** Every page without a `lead` has one. */
  comparison?: readonly FeatureComparisonRow[];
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
import { PLATFORM_FEATURES } from './platform-features.ts';
import { WORK_FEATURES } from './work-features.ts';

export { FEATURES_DESCRIPTION, FEATURES_TITLE };

export const FEATURES: readonly Feature[] = [
  ...OVERVIEW_FEATURES,
  ...PRODUCT_FEATURES,
  ...RUNNING_FEATURES,
  ...SERVICE_FEATURES,
  ...WORK_FEATURES,
  ...PLATFORM_FEATURES,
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
    plans: 'All plans; firewall on Pro+',
    title: 'Firewall, rate limits and rules in front of your app',
    headline: 'Attacks are refused before they reach your app',
    summary:
      'Limit logins, close an admin path, block known attacks and cache public pages with one command each. The rules run in front of your app, so your code doesn’t change.',
    problem:
      'A few hours after an app goes online, strangers try its login page, ask for /admin and send SQL in the search box. You can write protection into every app, or put another company in front of it and move your domain there. In both cases it is work that no customer sees.',
    overview:
      'On Gregale you add a rule to the app. Rules can limit how often somebody calls, close a path, block countries or addresses, ask for a valid sign-in token, check the shape of a request and keep a copy of an answer. A refused request stops there. It doesn’t start a sleeping app, and it costs you no compute.',
    updatedOn: '2026-12-26',
    codeTitle: 'Four rules for one app',
    codeLanguage: 'bash',
    codeSnippet: `# At most one login try a second for each visitor, and five at once
gregale edge rule create --app my-api --kind throttle --match-host @app \\
  --match-path /login --throttle-requests-per-second 1 --throttle-burst 5 \\
  --throttle-key-by ip

# Block SQL injection, scripts and path tricks everywhere (Pro and Scale)
gregale edge rule create --app my-api --kind waf --waf-mode block \\
  --match-host @app --match-path '/**'

# Close the admin pages to everybody outside the office
gregale edge rule create --app my-api --kind ip --match-host @app \\
  --match-path '/admin/**' --ip-allow 203.0.113.0/24

# Answer the price list from a copy for 30 seconds
gregale edge rule create --app my-api --kind cache --match-host @app \\
  --match-path /prices --cache-max-age-seconds 30`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We put these kinds of rules in front of a small shop API and then attacked it ourselves. The shop had no protection of its own.',
      results: [
        { label: '30 logins at once, limit of 5', value: '5 reached the app, 25 got 429' },
        { label: 'SQL in the search box, 3 variants', value: 'All 403' },
        { label: 'A script tag and a path to /etc/passwd', value: 'Both 403' },
        { label: 'A search for O’Brien', value: 'Worked. The apostrophe alone is fine' },
        { label: '60 attacks on a sleeping app', value: '60 blocked, the app stayed asleep' },
        { label: 'Price list while the app slept', value: 'Answered from the copy' },
        { label: 'Taking back the last rule', value: 'One command' },
      ],
      note: 'We sent the attacks from one laptop. This was a test of the rules, not of a flood from thousands of machines.',
    },
    highlights: [
      {
        title: 'Try a rule before it is live',
        detail:
          'gregale edge rule trace takes a path and an address and tells you which rule would stop the request, and why. The firewall can also start in a mode that only writes down what it would block.',
      },
      {
        title: 'Every change is a version',
        detail:
          'The history shows each change to the rules. If a rule locks out real customers, go back to the version before it. Your app is not deployed again.',
      },
      {
        title: 'You see what was stopped, and why',
        detail:
          'The summary counts refused requests by kind. For a firewall hit it names the rule from the OWASP Core Rule Set and the part of the request that matched. The attack text itself is not stored.',
      },
      {
        title: 'Limits per customer, not only per address',
        detail:
          'Count by visitor address, API key, signed-in user or country. A whole office behind one address doesn’t have to share a limit.',
      },
    ],
    comparison: [
      {
        capability: 'Login tries',
        typicalPaas: 'A library in your app, and a Redis to count in',
        gregale: 'One rule, on every plan',
      },
      {
        capability: 'A firewall for known attacks',
        typicalPaas: 'A second service in front, with your domain moved there',
        gregale: 'One rule on Pro and Scale, on your own domain too',
      },
      {
        capability: 'Bots at night, when nobody uses the app',
        typicalPaas: 'Each request starts the app or keeps it running',
        gregale: 'Refused requests don’t start it',
      },
      {
        capability: 'A rule that was a mistake',
        typicalPaas: 'Find out what it was before',
        gregale: 'Go back to an earlier version of the rules',
      },
    ],
    limits: [
      'Rate limits, country rules and request checks are on every plan. Free includes one country rule. Address rules, sign-in tokens and the response cache start at Hobby, and the firewall at Pro. The cache is in beta.',
      'The firewall checks the address, the query and the headers of each request. It looks at only a small part of the body, and it is no replacement for safe database queries in your code.',
      'With very heavy traffic, about 500 requests a second for one app, some requests pass the firewall unchecked, so that it never slows your app down. They are counted.',
      'A check that makes suspicious browsers prove themselves exists, but it isn’t open to every account yet.',
    ],
    elsewhere: [
      'Pick Cloudflare or a similar network in front of your app when you expect large floods, or need firewall rules written by your own security team.',
    ],
    docSlugs: [
      { slug: 'edge-rules', label: 'All kinds of rules' },
      { slug: 'edge-rate-limits', label: 'Rate limits' },
      { slug: 'waf', label: 'Web application firewall' },
      { slug: 'edge-ip-rules', label: 'Allow or block addresses' },
      { slug: 'edge-geo-blocking', label: 'Block or allow countries' },
      { slug: 'edge-jwt', label: 'Require a sign-in token' },
      { slug: 'cache', label: 'Response cache' },
      { slug: 'edge-rule-testing', label: 'Test a rule first' },
    ],
    articleSlugs: [
      'edge-rules-rate-limiting-trace-testing',
      'rate-limit-api-per-ip-without-code',
      'declarative-edge-response-cache',
      'cache-api-responses-while-app-sleeps',
      'ssrf-protection-egress-denylist-paas',
    ],
    faq: [
      {
        question: 'Do blocked requests wake a sleeping app or cost money?',
        answer:
          'No. We sent 60 attacks to a sleeping app. All of them got 403, and the app was still asleep afterwards. Refused requests use no compute.',
      },
      {
        question: 'Will the firewall block real customers?',
        answer:
          'It can. A search for “O’Brien” passed in our test, but a page where people type code could match an attack rule. Start in observe mode, look at what it found, exclude the rules that are wrong for your app, and then switch to block.',
      },
      {
        question: 'Do the rules work on my own domain?',
        answer:
          'Yes. Use @app as the host, and a rule covers the gregale.app address and every domain of the app. A rule for a single host leaves the others open.',
      },
      {
        question: 'Which plans include the firewall?',
        answer:
          'Pro and Scale. It uses the OWASP Core Rule Set, a public list of attack patterns that many firewalls share. Rate limits are on every plan, Free included.',
      },
      {
        question: 'Do I still need checks in my own code?',
        answer:
          'Yes. Use safe database queries, and check who may see what. The rules stop noise and common attacks. They don’t know that customer 42 must not open the invoice of customer 43.',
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
    title: 'Webhooks, delayed tasks and workflows',
    headline: 'Work that has to happen, even when your app is down',
    summary:
      'Receive a payment event while your app sleeps, send a reminder in three days, or run a process that waits for a person. Gregale keeps the work and tries again until it is done.',
    problem:
      'A customer pays while your app restarts, and the message from Stripe meets a closed door. A reminder waits in a timer that the next deploy deletes. The usual answer is Redis, a queue, a worker that always runs and a page to see what got stuck. That is a second system next to your app.',
    overview:
      'Gregale has these parts built in, and they share one idea: the work is saved first. Then Gregale starts your app, hands the work over, and tries again when it fails. What still fails after the last try goes to a list, where you can read the error and send it again after a fix.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-26',
    codeTitle: 'Schedule a reminder, then repair one that failed',
    codeLanguage: 'bash',
    codeSnippet: `# One request to your own app, three days from now
gregale delayed-task add --app my-shop --delay 72h --path /reminders \\
  --payload '{"order":"1042"}'

# What failed for good, from webhooks, tasks and background calls
gregale dlq list my-shop

# After the fix is live, send it again
gregale dlq replay my-shop EVENT_ID

# Continue a workflow that waits for a person
gregale workflow events RUN_ID approved --payload '{"by":"mia"}'`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We ran all three in one day: a payment function behind Stripe-signed events, reminders for a shop, and a refund process that waited for a person. We broke each of them on purpose.',
      results: [
        { label: 'A payment event for a sleeping app', value: 'Handed over 0.4 s after sending' },
        { label: 'The same event sent twice', value: 'Delivered once' },
        { label: 'The function broken for 4 minutes', value: 'Delivered on the 9th try' },
        { label: 'A forged signature', value: 'Refused, the function never ran' },
        { label: 'A reminder for a sleeping app', value: '0.7 s after the chosen second' },
        {
          label: 'A reminder that failed three times',
          value: 'Sent again after the fix, and it worked',
        },
        { label: 'A refund that waited for a yes', value: 'Ran within a second of the answer' },
      ],
      note: 'The payment events were signed by our own test sender with Stripe’s method. The waits in the refund process were minutes, not days.',
    },
    highlights: [
      {
        title: 'Webhooks: the door is always open',
        detail:
          'Gregale answers Stripe, GitHub or Shopify before your app is even awake. It checks the signature, ignores repeats and delivers when your app is ready.',
      },
      {
        title: 'Delayed tasks: once, later',
        detail:
          'Schedule one request to your app up to a year ahead, and cancel it if the customer pays first. A deploy in between doesn’t matter.',
      },
      {
        title: 'Workflows: several steps with waits',
        detail:
          'Write the process as one function in Node.js, Python or Go. Finished steps are saved, so it continues at the same line after an error, a deploy or a week.',
      },
      {
        title: 'One list for everything that failed',
        detail:
          'Failed webhooks, tasks and background calls are in the same place, with the error and the original data. Send one again, or all of them.',
      },
    ],
    comparison: [
      {
        capability: 'A webhook while the app is asleep or broken',
        typicalPaas: 'The sender tries again later, or gives up',
        gregale: 'Accepted at once, delivered when the app works',
      },
      {
        capability: '“Do this in three days”',
        typicalPaas: 'Redis, a queue library and a worker that always runs',
        gregale: 'One request or one command',
      },
      {
        capability: 'A process with steps and waits',
        typicalPaas: 'Status columns, a cron job and a lot of ifs',
        gregale: 'One function that picks up where it stopped',
      },
    ],
    limits: [
      'All three start at the Hobby plan. Delayed tasks and workflows are in beta.',
      'The number of tries depends on the plan: 3 on Hobby, 10 on Pro, 25 on Scale. By default the first ones come within seconds, so set longer waits if your outages last longer.',
      'Work can arrive twice in rare cases. Each webhook, task and step has an id, and your code should check it before it charges a card.',
      'The longest wait is a year for a delayed task. For a workflow it is 30 days on Hobby, 90 on Pro and 365 on Scale.',
    ],
    elsewhere: [
      'Pick Temporal when many teams and languages share the same workflows, and you have people to run it or a budget for its cloud.',
      'Pick a real message queue, such as SQS or Kafka, for a steady stream of thousands of messages a second.',
    ],
    docSlugs: [
      { slug: 'inbound-webhooks', label: 'Receive webhooks' },
      { slug: 'delayed-tasks', label: 'Delayed tasks' },
      { slug: 'code-workflows', label: 'Workflows in code' },
      { slug: 'async-invocations', label: 'Run a request in the background' },
      { slug: 'crons', label: 'Repeating schedules' },
      { slug: 'event-driven', label: 'All event features' },
    ],
    articleSlugs: [
      'durable-inbound-webhooks-scale-to-zero',
      'delayed-tasks-without-redis-scale-to-zero',
      'durable-code-workflows-scale-to-zero',
      'workflow-human-approval-step',
      'scale-to-zero-cron-jobs-event-triggers',
    ],
    faq: [
      {
        question: 'Which webhook senders work?',
        answer:
          'Stripe, GitHub, Shopify and every service that follows Standard Webhooks, such as those built on Svix. Your own systems can sign with HMAC-SHA256. We tested Stripe’s method and our own sender. For anything else, let your app check the signature on a normal path.',
      },
      {
        question: 'What happens when my app keeps failing?',
        answer:
          'After the last try, the work goes to the list of failed items. gregale dlq list shows it, and gregale dlq replay sends it again. We replayed a failed reminder, and the fixed version had it half a second later.',
      },
      {
        question: 'Should I use a delayed task or a workflow?',
        answer:
          'Use a delayed task for one thing that happens once, such as a reminder. Use a workflow when there are several steps, or when it has to wait for an answer.',
      },
      {
        question: 'Do I pay while something waits?',
        answer:
          'No compute. The app can sleep while a reminder or a workflow waits. You pay for the seconds it runs when the work arrives, and the plan starts at $10 a month.',
      },
    ],
  },
  {
    slug: 'firecracker-scale-to-zero',
    category: 'Runtime',
    maturity: 'GA & Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Firecracker microVMs that sleep and wake',
    headline: 'Firecracker microVMs that sleep and wake: sleeping cost a visitor 0.15 seconds',
    summary:
      'Each app runs in a virtual machine with its own kernel. It sleeps when nobody asks, and the next request wakes it without starting the app again.',
    problem:
      'Your staging, three internal tools and the API for one large customer are quiet most of the day. You can pay for them around the clock. Or you accept containers that share a kernel with other customers and start from zero after each break.',
    overview: `Bring a Dockerfile, an image or plain source. After a deploy Gregale starts the app once and saves the running machine to disk. Each wake continues from that saved state. If your app calls another of your services and both are asleep, they wake together. ${RESTORE_TARGET}. ${RESTORE_CONTEXT}`,
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '0.15 s', label: 'is what sleeping added to the first request' },
        { value: '41 to 77 ms', label: 'to bring the saved machine back' },
        { value: '8 of 8', label: 'wakes continued the started app without a new boot' },
      ],
      picture: {
        name: 'firecracker-scale-to-zero',
        width: 932,
        height: 532,
        mobileWidth: 412,
        mobileHeight: 622,
        alt: 'The list of instances in the Gregale console: six are running and one, nightly-etl, is parked. Each line shows the app and its memory size.',
        caption:
          'Instances in the console, with example data. A parked one uses no memory until the next request.',
      },
      planNote:
        'Every plan can let apps sleep. For the one where each first request must be fast, Pro can keep 3 copies awake all the time and Scale 10.',
    },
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
      ranOn: '2027-01-01',
      intro:
        'We put a small Node.js app to sleep eight times and timed the next request from a laptop in Istanbul. The app counts its requests in memory and reports when its process started.',
      output: `request                  1     2     3     4     5     6     7     8  median
first after sleeping  0.62  0.62  0.61  0.62  0.64  0.63  0.61  0.67  0.62 s
the next one          0.47  0.47  0.46  0.47  0.48  0.46  0.47  0.50  0.47 s`,
      results: [
        { label: 'What sleeping added to the first request', value: '0.15 seconds' },
        { label: 'Bringing the saved machine back', value: '41 to 77 ms' },
        { label: 'Until the app was running', value: '68 to 128 ms' },
        { label: 'The same app, booted from nothing', value: '460 ms' },
        { label: 'Wakes that continued the started app', value: '8 of 8' },
      ],
      note: 'The counter began at the same number after every wake, because each one goes back to the state saved after the deploy. Most of the 0.47 seconds is distance. In a December 15 test, a client in Canada saw a median of 206 ms after sleep and 30 ms while the app was awake, over 12 trials.',
    },
    highlights: [
      {
        title: 'A kernel of its own',
        detail:
          'Each instance has its own Linux kernel, memory limit and network, held by the hypervisor. Other customers are on the other side of that wall.',
      },
      {
        title: 'A slow framework loads once per release',
        detail:
          'The app starts after the deploy, and the saved machine includes the running process with everything it has loaded. A wake does not repeat that work.',
      },
      {
        title: 'Services wake together',
        detail:
          'When an app wakes, the internal services it declares start waking too. In our December 17 test the internal call took 31 to 61 ms that way, and 227 to 405 ms without it.',
      },
      {
        title: 'A cold boot is always there',
        detail:
          'If the saved machine is missing, or your after-restore hook fails, Gregale boots the app from its image instead. Nothing depends on the saved copy.',
      },
    ],
    limits: [
      'The first request after a quiet period waits for the wake. Paid plans can keep a minimum number of instances ready.',
      'After a sleep, memory goes back to the state saved after the deploy. Sessions, counters and caches that live only in the app are gone. Keep them in a database or a cache. A short pause of seconds or minutes usually keeps them, and you should not count on it.',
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
        question: 'Do our Docker images run unchanged?',
        answer:
          'A Linux/amd64 image that serves HTTP and keeps its data outside the container does. Gregale also warns you before a deploy when it sees code that relies on local files.',
      },
      {
        question: 'Do we have to configure anything for services to wake together?',
        answer:
          'Not inside a project: it is on by default for the dependencies you declare. You can turn it on or off per app with gregale app wake-ahead.',
      },
      {
        question: 'Are we billed while the app sleeps?',
        answer:
          'Not for compute. An instance that serves requests also pauses about a second after its last one, and paused time is not billed. An app doing background work keeps running, and is billed, while it works.',
      },
    ],
  },
  {
    slug: 'zero-secret-outbound',
    category: 'Zero-trust security',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Call other services without a key in your app',
    headline: 'Your app uses the key, but never has it',
    summary:
      'Give the key for Stripe, Resend or OpenAI to Gregale, not to the app. Gregale adds it to each allowed request on the way out. A stolen app or a leaked log has no key in it.',
    problem:
      'Most apps carry five or six keys in their settings. Every library you install can read them, and so can a debug page or a coding agent with a shell. A key that gets out works from anywhere in the world, for everything the provider allows.',
    overview:
      'You register a provider once: its address, what your apps may do there, and the key. Then you connect the apps that need it. Inside the app there is only a local address. Gregale knows which app is calling because each one runs in its own virtual machine, checks the request, adds the key and passes it on.',
    updatedOn: '2026-12-26',
    codeTitle: 'Connect an app to OpenAI without giving it the key',
    codeLanguage: 'bash',
    codeSnippet: `# Reads the key from your shell once and stores it sealed
gregale add ai --app my-app --provider openai --name openai \\
  --key-env OPENAI_API_KEY

# At most 5 calls a second
gregale ai request-policy set INTEGRATION_ID --rate 5 --burst 5

# In the app, the OpenAI library works unchanged. Other providers:
# fetch(process.env.GREGALE_OUTBOUND_URL + '/i/INTEGRATION_ID/emails', ...)`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We built a small provider that wants a key, connected one app to it, and then tried to get the key out of that app or do more than it was allowed to.',
      results: [
        { label: 'The key in the app’s settings or process', value: 'Not found' },
        { label: 'An allowed call, there and back', value: '13 to 18 ms' },
        { label: 'DELETE, when only GET and POST are allowed', value: 'Refused' },
        { label: 'An admin path, also through /v1/../', value: 'Refused' },
        { label: 'Another app in the same account', value: 'Refused' },
        { label: '20 calls at once, limit of 5', value: '5 answered, 15 got 429' },
      ],
      note: 'The provider ran on Gregale too, so the times leave out the trip to a service somewhere else. We did not test the daily limit or the pause after repeated errors.',
    },
    highlights: [
      {
        title: 'One key, small permissions',
        detail:
          'Many providers sell only a key that can do everything. Here you allow POST to /emails and nothing else, even if the key could also delete your account.',
      },
      {
        title: 'Limits for calls that cost money',
        detail:
          'Set calls per second and calls per day, for the provider and for each app. A loop in your code stops at the limit, not at the end of your card.',
      },
      {
        title: 'Change a key in one place',
        detail:
          'Store the new key once, and every connected app uses it. The apps don’t change and don’t restart, because they never had the old one.',
      },
      {
        title: 'For the keys that must stay in the app',
        detail:
          'Some do, such as a database password. They are stored sealed, shown to nobody, and an old value can’t come back from a sleeping copy of the app.',
      },
    ],
    comparison: [
      {
        capability: 'The key for an outside service',
        typicalPaas: 'In an environment variable, readable for all code in the app',
        gregale: 'Outside the app. The app sees a local address',
      },
      {
        capability: 'What a stolen app can do',
        typicalPaas: 'Everything the key allows, from anywhere',
        gregale: 'Only the calls you allowed, only from there',
      },
      {
        capability: 'Test copies of the app',
        typicalPaas: 'Often have the production key',
        gregale: 'Are refused. They need a key of their own',
      },
    ],
    limits: [
      'It is in beta on Hobby, Pro and Scale.',
      'The provider has to take its key in the Authorization header, over HTTPS. Services that want each request signed need the key in the app.',
      'Pull request previews and staging can’t use it.',
      'AI providers have a command. For all others you set it up with three requests to the Gregale API.',
      'An account can have 25 providers.',
    ],
    docSlugs: [
      { slug: 'outbound-integrations', label: 'Outbound integrations' },
      { slug: 'ai-gateway', label: 'AI gateway' },
      { slug: 'secrets', label: 'Sealed secrets' },
      { slug: 'secrets-rotate', label: 'Change a secret' },
      { slug: 'egress-denylist', label: 'Blocked destinations' },
      { slug: 'security', label: 'Security overview' },
    ],
    articleSlugs: [
      'zero-secret-outbound-api-relay',
      'let-coding-agent-set-up-app-without-seeing-secrets',
      'zero-restart-secret-rotation',
      'pull-queue-workers-workload-identity',
      'ssrf-protection-egress-denylist-paas',
    ],
    faq: [
      {
        question: 'Can my own code read the key?',
        answer:
          'No. It is stored sealed, no request returns it, and it is added after the request has left the app. In our test we searched the settings and the running process, and it wasn’t there.',
      },
      {
        question: 'What can an attacker inside my app still do?',
        answer:
          'Make the calls that you allowed, from that app, up to your limits. They can’t take the key away and use it elsewhere. Keep the allowed paths and the daily limit small.',
      },
      {
        question: 'Is it slower than calling the provider directly?',
        answer:
          'A little. In our test, a call through the relay and back took 13 to 18 ms with a provider next door. For an email or an AI answer you won’t notice it.',
      },
      {
        question: 'Does it work with my library?',
        answer:
          'If the library lets you set the base address, yes. For OpenAI and Anthropic, Gregale sets it for you. A library with a fixed address, or one that signs requests, needs the key in the app.',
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
    ...(feature.comparison ?? []).map(
      (row) => `| ${cell(row.capability)} | ${cell(row.typicalPaas)} | ${cell(row.gregale)} |`
    ),
  ].join('\n');
  const facts = feature.lead?.facts.map((fact) => `- **${fact.value}** ${fact.label}`).join('\n');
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
    ...(feature.lead
      ? [
          `**${feature.headline}**`,
          `From our own test on ${feature.proof!.ranOn}:\n\n${facts}`,
          `${feature.lead.planNote} [Plans](${siteUrl}/pricing)`,
        ]
      : []),
    ...(feature.pricingCta ? [`[${feature.pricingCta}](${siteUrl}/pricing)`] : []),
    ...(feature.problem ? [`## The problem\n\n${feature.problem}`] : []),
    `## ${feature.codeTitle}\n\n${feature.overview}\n\n\`\`\`${feature.codeLanguage}\n${feature.codeSnippet}\n\`\`\``,
    ...(feature.proof ? [productionRunMarkdown(feature.proof)] : []),
    `## ${feature.lead ? LEAD_HIGHLIGHTS : 'Key capabilities'}\n\n${highlights}`,
    ...(feature.comparison ? [`## Typical PaaS vs. Gregale\n\n${table}`] : []),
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
