import type { Article } from './articles.ts';
import type { FaqEntry } from './faq.ts';
import { productionRunMarkdown, type ProductionRun } from './production-run.ts';
import { solutionCostMarkdown, type CostCatalog, type SolutionCost } from './solution-cost.ts';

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
  /** The plan a team needs for this, and what it costs. */
  cost?: SolutionCost;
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
    kicker: 'APIs with quiet hours',
    pricingCta: 'Compare API plans',
    title: 'API hosting that stops the meter when nobody calls',
    summary:
      'Your API answers whenever somebody calls and uses no compute in between. It comes back with its memory, so a visitor after a quiet hour doesn’t wait for a full start.',
    problemStatement:
      'Most APIs are quiet most of the day. An internal tool, a webhook receiver or a new product with twenty customers works for minutes and waits for hours. On a server you pay for the waiting. On Gregale only running time counts: 50 running hours of a 256 MB API use 12.89 GB-RAM-hours. Free includes 20 GB-RAM-hours a month, and Hobby 200 for $10.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'The server runs all night for three requests.',
        withGregale:
          'An idle app is paused about a second after its last answer. From then on it uses no compute, and you don’t turn anything on for that.',
      },
      {
        before: 'The first visitor in the morning waits while the framework starts.',
        withGregale:
          'The running program is saved and continued, not started again. In our test the first answer after sleeping took 173 ms at the median, on the same network.',
      },
      {
        before: 'Bots knock all day and keep the app awake.',
        withGregale:
          'Rules in front of the app refuse them. We sent 60 attacks to a sleeping app, and it stayed asleep.',
      },
      {
        before: 'A payment event or a reminder arrives while the app is asleep.',
        withGregale:
          'Gregale accepts it, starts the app and hands it over. A reminder for a sleeping app arrived 0.7 seconds after the chosen second.',
      },
    ],
    example: {
      heading: 'There is nothing to configure',
      intro:
        'Sleeping is the default for every app and every plan. These commands show you what happens, and change it if you want to.',
      language: 'bash',
      code: `gregale deploy --name my-api

gregale ps my-api              # running, frozen, or no instances
gregale app costs my-api       # what it has used this month

gregale app my-api --idle 60   # save it to disk after a quiet minute
gregale app my-api --min 1     # never sleep (Hobby and up)`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We called a small Node.js API with 512 MB every 30 seconds for ten minutes, and compared what Gregale counted with a server that runs the whole time. In a second test we put the API to sleep before each call.',
      results: [
        { label: '20 calls in ten minutes, seconds counted', value: '32' },
        { label: 'The same ten minutes on a server that always runs', value: '593' },
        {
          label: 'First answer after sleeping, 12 tries',
          value: '173 ms at the median, 304 ms at worst',
        },
        { label: 'The answer after that one', value: '9 ms at the median' },
        { label: 'Times the program started in 17 sleeps', value: 'Once, on the first deploy' },
      ],
      note: 'The answer times are from another app on Gregale’s network in Canada. From Istanbul they were 629 ms and 472 ms, mostly because of the distance.',
    },
    articleSlugs: [
      'scale-to-zero-without-cold-starts',
      'which-hosting-platforms-scale-to-zero',
      'cache-api-responses-while-app-sleeps',
      'websockets-sse-scale-to-zero',
      'durable-inbound-webhooks-scale-to-zero',
      'delayed-tasks-without-redis-scale-to-zero',
      'why-app-not-scaling-to-zero',
      'deploy-docker-container-scale-to-zero-no-rewrite',
    ],
    docSlugs: [
      { slug: 'scale-to-zero', label: 'How scaling to zero works' },
      { slug: 'scale-to-zero-idle-timeout', label: 'Change the idle time' },
      { slug: 'scale-to-zero-keep-warm', label: 'Keep one copy running' },
      { slug: 'scale-to-zero-reconnect-after-wake', label: 'Reconnect after a wake' },
      { slug: 'plans', label: 'Plan limits' },
      { slug: 'container-compatibility', label: 'Which containers work' },
    ],
    researchSlugs: [
      'firecracker-snapshot-restore-ssd-2026-09-09',
      'intermittent-fastapi-cost-2026-11-24',
      'websocket-sse-idle-cost-matrix-2026-12-09',
    ],
    faq: [
      {
        question: 'How soon does an idle app stop costing money?',
        answer:
          'About a second after its last answer. Work in the background or an open WebSocket keeps it running, and that time counts.',
      },
      {
        question: 'Do I have to change my code?',
        answer:
          'Usually not. A container that listens on the port in PORT works as it is. Two things are worth a look: your database library should connect again after a break, and random values made at the start should be made per request.',
      },
      {
        question: 'Can the app still get webhooks and run scheduled work?',
        answer:
          'Yes. Both wake it. On paid plans Gregale can also hold WebSocket connections open while the app sleeps. That part is in beta.',
      },
      {
        question: 'When is an always-on server the better choice?',
        answer:
          'When the API is busy around the clock, or works in the background all the time. Then there is no quiet time to save, and you should compare the price of running hours.',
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
    updatedOn: '2027-01-01',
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
    cost: {
      heading: 'What safe releases cost a team',
      plan: 'Pro',
      intro:
        'Gradual releases and rollback are on every plan at no extra charge. The plan decides how many pull requests you can try before a release, and how far back you can read when something went wrong.',
      plans: [
        { plan: 'Hobby', holds: '2 pull request previews at a time. Logs go back 7 days.' },
        {
          plan: 'Pro',
          holds:
            '5 pull request previews at a time. Logs go back 30 days. Mirroring, which copies real requests to the new version and compares the answers, is in preview and starts here.',
        },
        { plan: 'Scale', holds: '20 pull request previews at a time. Logs go back 90 days.' },
      ],
      note: 'The release itself uses little. Both versions run while it moves from 1% to 100%, and you pay for both. For an app with 256 MB and few visitors that is about 0.09 GB-RAM-hours. A hundred such releases in a month use 9 of the 1,000 that Pro includes.',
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
    updatedOn: '2027-01-01',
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
    cost: {
      heading: 'What a team pays to let agents deploy',
      plan: 'Pro',
      intro:
        'Approvals, undo and the record of changes are on every plan, with no charge for each agent. The plan decides how many keys and previews your agents can use, and how much one agent may add to the bill before it has to ask.',
      plans: [
        {
          plan: 'Hobby',
          holds:
            '10 API keys and 2 pull request previews at a time. An agent may add $5 a month of capacity that always runs. After that it asks a person.',
        },
        {
          plan: 'Pro',
          holds:
            '50 API keys and 5 pull request previews at a time. An agent may add $25 a month before it asks.',
        },
        {
          plan: 'Scale',
          holds:
            '200 API keys and 20 pull request previews at a time. An agent may add $75 a month before it asks.',
        },
      ],
      note: 'You can set another amount for each agent. Compute that grows with your visitors is held by the spend cap of the account. On Pro that cap starts at $50 above the price, so plan and compute stop at $80 in a month until a person raises it.',
    },
    articleSlugs: [
      'best-cloud-for-ai-coding-agents',
      'claude-code-deploy-production-safely',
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
    kicker: 'Spending limits',
    title: 'Put a hard limit on your cloud bill',
    summary:
      'Set the most your account may spend on extra usage in a month. At that amount your apps stop and the bill stops with them. Previews and agents get limits too.',
    problemStatement:
      'A loop calls itself all night. A bot finds your login page. Someone forgets a preview from March. A budget alert emails you about it and lets it run, so you read the email the next morning, next to the bill.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'A budget alert tells you about the money after it is spent.',
        withGregale:
          'The spend cap stops the spending. At your limit your apps stop, new requests get HTTP 402, and you are billed exactly up to the cap. Databases and files keep their data.',
      },
      {
        before: 'A bot scans your site all night, and every request runs your server.',
        withGregale:
          'Refuse the path before it reaches your app. We sent 60 requests to a blocked path of a sleeping app. All 60 got a 403 and the app stayed asleep.',
      },
      {
        before: 'Pull request previews spend from the same pot as production.',
        withGregale:
          'One budget can stop only the previews when they reach an amount, while production keeps serving.',
      },
      {
        before:
          'A coding agent picks a bigger server, because you asked it to make the app faster.',
        withGregale:
          'Each agent key can have its own monthly budget. Ours had $5. A change that would add $13.69 a month was refused, and the agent could not raise its own limit.',
      },
    ],
    example: {
      heading: 'How to set separate limits',
      intro:
        'This budget stops your pull request previews at $10 of compute and warns you at $8. Production is not touched. Amounts are in thousandths of a cent, so 1000000 is $10. The first command shows the plan and changes nothing. The second one turns it on.',
      language: 'sh',
      code: `cat > previews.json <<'JSON'
{
  "name": "Preview spending",
  "scope": { "kind": "account" },
  "currency": "USD",
  "meters": ["compute"],
  "basis": "net_usage",
  "limit_millicents": 1000000,
  "notify_millicents": [800000],
  "mode": "monitored",
  "action": "stop_previews",
  "drain_seconds": 30,
  "resume_rule": "manual",
  "enabled": true
}
JSON
gregale billing budget-preview --file previews.json
gregale billing budgets create --file previews.json --key previews`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'Every public site gets requests for a WordPress login page, also when it has no WordPress. We put a Next.js app to sleep and sent it 60 of them, first with no rule and then with one edge rule that refuses /wp-*.',
      output: `no rule      60 x 404   the app woke up and answered every one
with a rule  60 x 403   the app stayed asleep`,
      results: [
        { label: 'Blocked requests that woke the app', value: '0 of 60' },
        { label: 'A normal visitor afterwards', value: 'served, HTTP 200' },
        { label: 'Agent change over its $5 budget', value: 'refused' },
        { label: 'Agent key trying to raise its own budget', value: 'refused' },
      ],
      note: 'We did not run into the spend cap itself, because that would have stopped every app in our account. We also did not let a budget stop a real preview. Those two follow the documentation.',
    },
    articleSlugs: [
      'hard-cloud-spend-caps',
      'ai-agent-hosting-budget',
      'edge-rules-rate-limiting-trace-testing',
      'declarative-edge-response-cache',
    ],
    docSlugs: [
      { slug: 'cost-controls', label: 'Spend caps and budgets' },
      { slug: 'spend-cap-reached', label: 'What happens at the cap' },
      { slug: 'billing', label: 'Billing and forecasts' },
      { slug: 'plans', label: 'What each plan includes' },
      { slug: 'edge-ip-rules', label: 'Block addresses and paths' },
      { slug: 'edge-rate-limits', label: 'Limit requests per visitor' },
    ],
    researchSlugs: [
      'paas-intermittent-api-cost-model-2026-11-25',
      'intermittent-fastapi-cost-2026-11-24',
    ],
    faq: [
      {
        question: 'What is the spend cap when I start?',
        answer:
          'Hobby starts at $10 of extra usage a month, Pro at $50 and Scale at $150. You can lower it, or raise it to $75, $200 and $1,000. The Free plan stops at what it includes and never bills extra usage.',
      },
      {
        question: 'Can the cap take my production app offline?',
        answer:
          'Yes. That is what makes it a limit. Set a budget alert below it, so you hear about it before that. Raise the cap, or wait for the next month, and your apps wake on the next request. You don’t deploy again.',
      },
      {
        question: 'Is my data deleted at the cap?',
        answer:
          'No. Databases stop and keep their data, and files stay in storage. Webhooks, scheduled tasks and delayed work wait until the cap lifts.',
      },
      {
        question: 'Can a deploy key or an AI agent raise the cap?',
        answer: 'No. Changing it needs an `admin` credential and two-factor authentication.',
      },
      {
        question: 'Is traffic covered too?',
        answer:
          'Yes. Every plan includes an amount of outgoing traffic, and apps stop there. If you choose to go on, it costs $0.03 per GiB and counts toward the same cap.',
      },
      {
        question: 'Which plan do I need to block requests?',
        answer:
          'Rate limits work on every plan, and so does blocking countries. Rules for IP addresses and tokens need Hobby or higher.',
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
      'direct-browser-uploads-resumable-multipart-storage',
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
    kicker: 'Several services, one project',
    title: 'Split your app into services without building a private network',
    summary:
      'Deploy your Compose file with one command. Each service gets a private address, only the services you name can call it, and a pull request can run them all.',
    problemStatement:
      'The second service is where the infrastructure work starts. Now two deploys have to stay in step. An address has to be copied into a variable. The billing endpoint must answer your API and nobody else. None of that is the feature you split the code for.',
    publishedOn: '2026-11-26',
    updatedOn: '2027-01-01',
    painPoints: [
      {
        before: 'Every service has its own pipeline and its own settings page.',
        withGregale:
          'One command deploys the whole project from the Compose file you already use on your laptop. Our three services were live in 46 seconds.',
      },
      {
        before: 'A private call needs a VPC, subnets, security groups and a DNS zone.',
        withGregale:
          'A service without a public port gets a private address, and your code keeps reading the same BILLING_URL. From the internet that service answers 404.',
      },
      {
        before: 'Anything inside the network can call anything else.',
        withGregale:
          'You write the allowed callers next to the service. Another service in the same project got a 403 in about 15 milliseconds, and our billing code never saw the request.',
      },
      {
        before: 'A change to two services is tested on a shared staging that a colleague is using.',
        withGregale:
          'A pull request can run its own copy of every service. Our previews were ready in 24 and 33 seconds, and they called each other, not production.',
      },
      {
        before: 'Sleeping services wake one after another while the visitor waits.',
        withGregale:
          'Gregale starts the next service while the first is still waking. That took the internal call from 227–405 ms down to 31–61 ms.',
      },
    ],
    example: {
      heading: 'The whole network is one Compose file',
      intro:
        'This is the file we deployed. Only api has a public port. Only api may call billing, so reports is refused even though it lives in the same project. The file still runs with docker compose up, and gregale deploy --diff shows the plan before anything changes.',
      language: 'yaml',
      code: `x-gregale-service-policy: project

services:
  api:
    build: ./api
    ports: ['8080:8080']
    x-gregale-access: public
    depends_on: [billing, reports]
    environment:
      BILLING_URL: http://billing:8080
      REPORTS_URL: http://reports:8080

  reports:
    build: ./reports
    expose: ['8080']
    depends_on: [billing]
    environment:
      BILLING_URL: http://billing:8080

  billing:
    build: ./billing
    expose: ['8080']
    x-gregale-allow-callers: [api]`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We deployed these three Node.js services and called them from outside and from each other. The times are what the calling service measured.',
      output: `api      -> billing   200   196 ms on the first call, then 9 to 25 ms
reports  -> billing   403   13 to 16 ms
                            "target does not allow this service caller"
internet -> billing   404
internet -> reports   404`,
      results: [
        { label: 'First deploy of all three services', value: '46 seconds' },
        { label: 'Private call, once both are awake', value: '9 to 25 ms' },
        { label: 'A refused caller', value: '403 in 13 to 16 ms' },
        { label: 'Two pull request previews of a two-service project', value: '24 and 33 seconds' },
        { label: 'A new push shown in its preview', value: '35 seconds' },
      ],
      note: 'The wake times above come from an earlier run on December 17, 2026, three calls each way.',
    },
    cost: {
      heading: 'What a few services cost',
      plan: 'Pro',
      intro:
        'Private addresses and the list of allowed callers are on every plan at no extra charge. Each service counts as one app, so the number of services decides the plan. Free holds a single service. Copies for pull requests do not count as apps.',
      plans: [
        {
          plan: 'Hobby',
          holds:
            '5 services with up to 512 MB each. 2 pull requests at a time can run their own copy of all of them.',
        },
        {
          plan: 'Pro',
          holds:
            '25 services with up to 1 GB each. 5 pull requests at a time can run their own copy.',
        },
        {
          plan: 'Scale',
          holds:
            '100 services with up to 2 GB each. 20 pull requests at a time can run their own copy.',
        },
      ],
      note: 'Take three services with 512 MB each that never sleep. They use 1,097 GB-RAM-hours in a month of 30 days. On Pro that comes to $34.84: the price of $30, and 97 hours above the 1,000 that are included. Services that sleep between calls use less.',
    },
    articleSlugs: [
      'deploy-docker-compose-app-to-production',
      'private-microservice-networking-no-vpc',
      'let-only-one-service-call-internal-api',
      'docker-compose-pr-preview-environments',
      'chained-cold-starts-wake-services-together',
      'microvm-isolation',
      'ssrf-protection-egress-denylist-paas',
    ],
    docSlugs: [
      { slug: 'compose-deploy', label: 'Deploy a Compose file' },
      { slug: 'compose-service-calls', label: 'Calls between Compose services' },
      { slug: 'internal-services', label: 'Internal services' },
      { slug: 'internal-services-allowed-callers', label: 'Choose who may call a service' },
      { slug: 'service-wake-ahead', label: 'Wake services together' },
      { slug: 'egress-denylist', label: 'What apps can’t connect to' },
    ],
    faq: [
      {
        question: 'Do I need a VPC or a service mesh for this?',
        answer:
          'No. Every service gets its private address when you deploy, and Gregale checks who is calling. You need a VPC when your services must reach a private database at another cloud, or when an auditor asks for flow logs.',
      },
      {
        question: 'Does my code have to change?',
        answer:
          'Not for the first deploy. The Compose address in your environment variables is replaced with the private one. For pull request previews, read `GREGALE_SERVICE_BILLING_URL` first, because it leads to the copy of the same pull request.',
      },
      {
        question: 'Can a preview call my production services?',
        answer:
          'Not unless you allow it. A preview calls the copies from its own pull request, and a call to a production service gets a 403 by default.',
      },
      {
        question: 'Are the services isolated from each other?',
        answer:
          'Yes. Each one runs in its own virtual machine with its own kernel, memory limit and disk. A problem in one gives no access to the memory or files of another.',
      },
      {
        question: 'Do I still have to check the user?',
        answer:
          'Yes. Gregale tells your service which service is calling. Whether this customer may see that invoice is still your code’s decision.',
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
  siteUrl: string,
  catalog: CostCatalog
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
    ...(solution.cost ? [solutionCostMarkdown(solution.cost, catalog, base)] : []),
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
