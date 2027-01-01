import { PLATFORM_FEATURE_VENDORS } from './platform-feature-vendors.ts';
import { PRODUCT_FEATURE_VENDORS } from './product-feature-vendors.ts';
import { RUNNING_FEATURE_VENDORS } from './running-feature-vendors.ts';
import { SERVICE_FEATURE_VENDORS } from './service-feature-vendors.ts';
import { WORK_FEATURE_VENDORS } from './work-feature-vendors.ts';

/**
 * Dated "how other platforms handle it" sections for `/features/<slug>`.
 *
 * Each row restates what the vendor's own documentation said on `checkedOn`;
 * `sources` lists the pages read. Re-check a vendor's page before changing
 * its row, and move `checkedOn` only when every row was re-checked.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface FeatureVendorRow {
  platform: string;
  approach: string;
}

export interface FeatureVendorSource {
  label: string;
  url: string;
}

export interface FeatureVendors {
  heading: string;
  checkedOn: string;
  rows: readonly FeatureVendorRow[];
  sources: readonly FeatureVendorSource[];
}

export const FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  ...PRODUCT_FEATURE_VENDORS,
  ...RUNNING_FEATURE_VENDORS,
  ...SERVICE_FEATURE_VENDORS,
  ...WORK_FEATURE_VENDORS,
  ...PLATFORM_FEATURE_VENDORS,
  'database-rollbacks': {
    heading: 'How Heroku, Render, Railway, Fly.io and Vercel handle a bad release',
    checkedOn: '2026-12-25',
    rows: [
      {
        platform: 'Heroku',
        approach:
          'Preboot, on Standard and Performance dynos, starts the new dynos before it stops the old ones, then moves all traffic. heroku rollback restores an earlier release’s code and config vars. It does not touch add-ons such as Heroku Postgres.',
      },
      {
        platform: 'Render',
        approach:
          'A new version must pass its health check before it gets traffic, or the deploy is cancelled. A service with several instances replaces them one at a time. Rollback redeploys an earlier build. Paid Postgres restores to a moment in the last 3 or 7 days, into a new database.',
      },
      {
        platform: 'Railway',
        approach:
          'With a health check set, the new version must answer it before traffic moves. Rollback restores an earlier image and its variables while the image is kept, from 24 hours to 15 days by plan. Postgres restores to a moment in the last 7 days, into a new service.',
      },
      {
        platform: 'Fly.io',
        approach:
          'The canary strategy starts one new Machine and checks its health before replacing the rest; the check is health, not error rate. You go back by deploying an earlier image. Managed Postgres restores into a new cluster.',
      },
      {
        platform: 'Vercel',
        approach:
          'Rolling Releases, on Enterprise and for one project on Pro, send a share of traffic to the new version in stages. You move to the next stage yourself or after a set time, and you decide when to abort. Instant Rollback returns to an earlier build.',
      },
      {
        platform: 'Gregale',
        approach:
          'Every release after the first starts at 1% and moves to 100% in steps, on every plan. If the new version returns more errors than the old one, traffic goes back without anyone stepping in. Postgres restores to any moment of the last 7 days, into a new database.',
      },
    ],
    sources: [
      { label: 'Heroku Preboot', url: 'https://devcenter.heroku.com/articles/preboot' },
      {
        label: 'Heroku releases and rollback',
        url: 'https://devcenter.heroku.com/articles/releases',
      },
      { label: 'Render deploys', url: 'https://render.com/docs/deploys' },
      { label: 'Render rollbacks', url: 'https://render.com/docs/rollbacks' },
      {
        label: 'Render PostgreSQL recovery and backups',
        url: 'https://render.com/docs/postgresql-backups',
      },
      {
        label: 'Railway health checks',
        url: 'https://docs.railway.com/deployments/healthchecks',
      },
      {
        label: 'Railway deployment actions',
        url: 'https://docs.railway.com/deployments/deployment-actions',
      },
      {
        label: 'Railway point-in-time recovery',
        url: 'https://docs.railway.com/volumes/point-in-time-recovery',
      },
      {
        label: 'Fly.io deployment strategies',
        url: 'https://docs.fly.io/blueprints/seamless-deployments',
      },
      { label: 'Fly.io rollback guide', url: 'https://docs.fly.io/blueprints/rollback-guide' },
      { label: 'fly mpg restore', url: 'https://docs.fly.io/flyctl/cmd/fly_mpg_restore' },
      { label: 'Vercel Rolling Releases', url: 'https://vercel.com/docs/rolling-releases' },
      { label: 'Vercel Instant Rollback', url: 'https://vercel.com/docs/instant-rollback' },
      {
        label: 'Gregale canary rules',
        url: 'https://gregale.dev/docs/rollouts-automatic-canary',
      },
    ],
  },
  'edge-security': {
    heading: 'How Vercel, Render, Railway, Fly.io and Heroku handle WAF and edge rules',
    checkedOn: '2026-12-08',
    rows: [
      {
        platform: 'Vercel',
        approach:
          'A WAF on all plans with custom rules (3 on Hobby, 40 on Pro), IP blocking and rate limiting, plus a Bot Protection managed ruleset; the OWASP core ruleset is limited to Enterprise and Pro Priority projects.',
      },
      {
        platform: 'Render',
        approach:
          'Automatic DDoS protection built on Cloudflare for every service, and inbound IP allowlist rules (for services on Scale and Enterprise); custom WAF rules, rate limiting and managed rulesets are not documented.',
      },
      {
        platform: 'Railway',
        approach:
          'A per-service Under Attack Mode browser check that blocks non-browser traffic, and edge rules that block, allow, challenge or redirect by IP or CIDR, host, path or header; rate limiting and managed rulesets are not documented.',
      },
      {
        platform: 'Fly.io',
        approach:
          'No built-in WAF is documented; the security docs point to the Arcjet extension, an SDK inside your app for rate limiting and bot protection.',
      },
      {
        platform: 'Heroku',
        approach:
          'No built-in WAF is documented; Private Spaces allow up to 20 trusted IP ranges, and WAFs come from partner add-ons such as Expedited WAF.',
      },
      {
        platform: 'Gregale',
        approach:
          'WAF rules with observe, warn and block modes run at the edge before the app wakes, so a blocked request gets a 403 and a parked app stays at $0. Edge rules on Free and up, browser challenge on Hobby and up, WAF on Pro and up.',
      },
    ],
    sources: [
      { label: 'Vercel WAF', url: 'https://vercel.com/docs/vercel-firewall/vercel-waf' },
      {
        label: 'Vercel WAF managed rulesets',
        url: 'https://vercel.com/docs/vercel-firewall/vercel-waf/managed-rulesets',
      },
      { label: 'Render DDoS protection', url: 'https://render.com/docs/ddos-protection' },
      { label: 'Render inbound IP rules', url: 'https://render.com/docs/inbound-ip-rules' },
      { label: 'Railway WAF', url: 'https://docs.railway.com/networking/waf' },
      { label: 'Railway edge rules', url: 'https://docs.railway.com/networking/edge-rules' },
      { label: 'Fly.io Arcjet', url: 'https://docs.fly.io/security/arcjet' },
      {
        label: 'Heroku Private Spaces trusted IP ranges',
        url: 'https://devcenter.heroku.com/articles/private-spaces-trusted-ip-ranges',
      },
      { label: 'Heroku Expedited WAF', url: 'https://devcenter.heroku.com/articles/expeditedwaf' },
    ],
  },
  'realtime-scale-to-zero': {
    heading:
      'How Render, Railway, Fly.io, Heroku, Vercel and Cloudflare handle WebSockets on idle apps',
    checkedOn: '2026-12-25',
    rows: [
      {
        platform: 'Render',
        approach:
          'Web services hold WebSockets with no maximum duration. A connection closes when the instance is replaced, as in a deploy. A Free service spins down after 15 minutes without inbound traffic, WebSocket messages included.',
      },
      {
        platform: 'Railway',
        approach:
          'WebSockets run over HTTP/1.1, and an idle one is not closed after 60 seconds as an idle HTTP connection is. A Serverless service sleeps 5 to 10 minutes after its last outbound traffic, so heartbeats keep it awake and billed.',
      },
      {
        platform: 'Fly.io',
        approach:
          'The proxy keeps an idle WebSocket open while the Machine behind it runs. An open socket does not keep the Machine running: when autostop stops it, clients are disconnected with code 1012 and have to reconnect.',
      },
      {
        platform: 'Heroku',
        approach:
          'The router closes a WebSocket after 55 seconds with no data in either direction, so the app or the client has to send pings. Eco dynos sleep after 30 minutes without web traffic.',
      },
      {
        platform: 'Vercel Functions',
        approach:
          'WebSockets work on every plan. A connection ends at the function’s maximum duration: 300 seconds on Hobby, and up to 800 on Pro, with 1,800 in beta. Open sockets keep counting toward memory use.',
      },
      {
        platform: 'Cloudflare Durable Objects',
        approach:
          'With the hibernation API, an idle object leaves memory while its sockets stay open, and duration is not charged during that time. The code is written for the Workers runtime.',
      },
      {
        platform: 'Gregale',
        approach:
          'Gregale holds the WebSocket and SSE connections and answers heartbeats while the app sleeps at zero memory. Messages from clients wake the app as HTTP requests (beta, Hobby and up).',
      },
    ],
    sources: [
      { label: 'Render WebSockets', url: 'https://render.com/docs/websocket' },
      { label: 'Render Free instances', url: 'https://render.com/docs/free' },
      {
        label: 'Railway public networking limits',
        url: 'https://docs.railway.com/networking/public-networking/specs-and-limits',
      },
      { label: 'Railway serverless', url: 'https://docs.railway.com/deployments/serverless' },
      { label: 'Fly.io WebSockets', url: 'https://fly.io/docs/networking/websockets/' },
      { label: 'Heroku HTTP routing', url: 'https://devcenter.heroku.com/articles/http-routing' },
      {
        label: 'Heroku Eco dyno hours',
        url: 'https://devcenter.heroku.com/articles/eco-dyno-hours',
      },
      {
        label: 'WebSockets on Vercel Functions',
        url: 'https://vercel.com/docs/functions/websockets',
      },
      {
        label: 'Cloudflare Durable Objects WebSockets',
        url: 'https://developers.cloudflare.com/durable-objects/best-practices/websockets/',
      },
    ],
  },
  'durable-webhooks-and-workflows': {
    heading:
      'How Heroku, Render, Railway, Fly.io and Vercel handle webhooks sent to a sleeping app',
    checkedOn: '2026-12-04',
    rows: [
      {
        platform: 'Heroku',
        approach:
          'An Eco web dyno sleeps after 30 minutes without web traffic and wakes after a short delay when a request arrives; once the account’s Eco dyno hours run out, Eco dynos sleep for the rest of the month.',
      },
      {
        platform: 'Render',
        approach:
          'A Free web service spins down after 15 minutes without inbound traffic and spins back up on the next HTTP request, which takes about one minute.',
      },
      {
        platform: 'Railway',
        approach:
          'A Serverless service sleeps 5 to 10 minutes after its last outbound traffic; the first request wakes it, and that request may get a 502 Bad Gateway.',
      },
      {
        platform: 'Fly.io',
        approach:
          'With auto_start_machines on, Fly Proxy starts a stopped or suspended Machine and routes the request to it, though a request routed too early can fail; with it off and no Machine running, the request fails.',
      },
      {
        platform: 'Vercel',
        approach:
          'A function can send the event to Vercel Queues (beta on all plans), durable topics whose consumers get automatic retries and at-least-once delivery.',
      },
      {
        platform: 'Hookdeck',
        approach:
          'A separate event gateway gives each source its own URL, can verify the sender’s signature, answers the sender itself and retries delivery automatically.',
      },
      {
        platform: 'Gregale',
        approach:
          'Verifies Stripe or HMAC-SHA256 signatures while the app is parked, writes the event to a durable queue and answers 202, then wakes the app and delivers it with retries and a dead-letter queue (Hobby and up).',
      },
    ],
    sources: [
      {
        label: 'Heroku Eco dyno hours',
        url: 'https://devcenter.heroku.com/articles/eco-dyno-hours',
      },
      { label: 'Render Free instances', url: 'https://render.com/docs/free' },
      { label: 'Railway serverless', url: 'https://docs.railway.com/deployments/serverless' },
      {
        label: 'Fly.io autostop and autostart',
        url: 'https://docs.fly.io/reference/fly-proxy-autostop-autostart',
      },
      { label: 'Vercel Queues', url: 'https://vercel.com/docs/queues' },
      { label: 'Hookdeck retries', url: 'https://hookdeck.com/docs/retries' },
    ],
  },
  'firecracker-scale-to-zero': {
    heading: 'How Render, Railway, Fly.io and Heroku isolate and idle apps',
    checkedOn: '2026-12-25',
    rows: [
      {
        platform: 'Render',
        approach:
          'Services run as containers. A Free web service spins down after 15 minutes without inbound traffic, and the next request waits about a minute. Paid instances run all the time.',
      },
      {
        platform: 'Railway',
        approach:
          'Services run as containers; Railway Sandboxes are the VM product. With Serverless turned on, a service sleeps 5 to 10 minutes after its last outbound traffic, and the first request may get a 502.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Each Machine is a Firecracker microVM that you size and manage. Fly Proxy can stop or suspend idle Machines. A suspended one, best up to 2 GB of memory, resumes in a few hundred milliseconds; a stopped one takes about 2 seconds or more.',
      },
      {
        platform: 'Heroku',
        approach:
          'Dynos are containers. Eco dynos sleep after 30 minutes without web traffic. The other dyno types run all the time.',
      },
      {
        platform: 'Gregale',
        approach:
          'Every instance is a Firecracker microVM that Gregale manages. An idle one uses no memory. The next request restores the machine as it was saved after the deploy, in 41 to 77 ms in our test, and the services it depends on wake with it.',
      },
    ],
    sources: [
      { label: 'Render Free instances', url: 'https://render.com/docs/free' },
      {
        label: 'Render on sandboxes',
        url: 'https://render.com/articles/what-are-sandboxes-and-why-your-agents-should-use-them',
      },
      { label: 'Railway serverless', url: 'https://docs.railway.com/deployments/serverless' },
      { label: 'Railway Sandboxes', url: 'https://docs.railway.com/sandboxes' },
      { label: 'Fly Machines', url: 'https://fly.io/docs/machines/' },
      {
        label: 'Fly.io autostop and autostart',
        url: 'https://docs.fly.io/launch/autostop-autostart',
      },
      {
        label: 'Fly.io suspend and resume',
        url: 'https://docs.fly.io/reference/suspend-resume',
      },
      { label: 'Heroku dynos', url: 'https://devcenter.heroku.com/articles/dynos' },
      {
        label: 'Heroku Eco dyno hours',
        url: 'https://devcenter.heroku.com/articles/eco-dyno-hours',
      },
    ],
  },
  'zero-secret-outbound': {
    heading: 'How Heroku, Render, Railway, Fly.io, Vercel and Cloudflare give apps their API keys',
    checkedOn: '2026-12-06',
    rows: [
      {
        platform: 'Heroku',
        approach:
          'Config vars are exposed to the app’s code as environment variables, so the running process holds each key.',
      },
      {
        platform: 'Render',
        approach:
          'Environment variables, or secret files stored as plaintext files under /etc/secrets, read by the service at runtime.',
      },
      {
        platform: 'Railway',
        approach:
          'Variables reach the running deployment as environment variables; a sealed variable is hidden from the UI and API but is still in the app’s environment.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Secrets are encrypted in a vault and injected into the Machine as environment variables at boot.',
      },
      {
        platform: 'Vercel Connect',
        approach:
          'Stores OAuth and API-key credentials for the team and hands a token to your code when it asks at runtime; an API-key connector returns the stored key to your code.',
      },
      {
        platform: 'Vercel AI Gateway',
        approach:
          'Bring-your-own-key provider credentials are stored with the team and the app authenticates to the gateway instead, for AI model providers.',
      },
      {
        platform: 'Cloudflare AI Gateway',
        approach:
          'Stored keys live in Secrets Store and the gateway adds the provider key to requests, for the AI providers it supports.',
      },
      {
        platform: 'Cloudflare Workers',
        approach:
          'Secrets are encrypted bindings the Worker reads from env at runtime, so the key is inside the Worker.',
      },
      {
        platform: 'Gregale',
        approach:
          'An outbound relay outside the microVM adds sealed credential headers to calls to third-party APIs, so the key never enters the app’s environment (Hobby and up). Short-lived OIDC workload identity tokens are in Beta.',
      },
    ],
    sources: [
      { label: 'Heroku config vars', url: 'https://devcenter.heroku.com/articles/config-vars' },
      {
        label: 'Render environment variables and secrets',
        url: 'https://render.com/docs/configure-environment-variables',
      },
      { label: 'Railway variables', url: 'https://docs.railway.com/variables' },
      { label: 'Fly.io secrets', url: 'https://docs.fly.io/apps/secrets' },
      { label: 'Vercel Connect', url: 'https://vercel.com/docs/connect' },
      {
        label: 'Vercel AI Gateway BYOK',
        url: 'https://vercel.com/docs/ai-gateway/authentication-and-byok/byok',
      },
      {
        label: 'Cloudflare AI Gateway BYOK',
        url: 'https://developers.cloudflare.com/ai-gateway/configuration/bring-your-own-keys/',
      },
      {
        label: 'Cloudflare Workers secrets',
        url: 'https://developers.cloudflare.com/workers/configuration/secrets/',
      },
    ],
  },
  'mcp-hosting': {
    heading: 'How nine other platforms host remote MCP servers',
    checkedOn: '2026-12-24',
    rows: [
      {
        platform: 'FastMCP Gateway',
        approach:
          'Runs FastMCP servers written in Python from a GitHub repository, with sign-in built in and a preview for each pull request. Free for one developer; team prices are not published.',
      },
      {
        platform: 'Cloudflare Workers',
        approach:
          'You write the server for the Workers runtime with Cloudflare’s handler and get a workers.dev address. It is open until you add their OAuth library.',
      },
      {
        platform: 'Vercel',
        approach:
          'The server is a route in your app, added with the mcp-handler package. You check tokens in the route and bring the sign-in server. A call may run 300 seconds by default and 800 on Pro.',
      },
      {
        platform: 'Google Cloud Run',
        approach:
          'A container that serves Streamable HTTP; stdio servers are not supported. Private by default: callers need a Google Cloud role or an identity proxy.',
      },
      {
        platform: 'AWS AgentCore Runtime',
        approach:
          'A container image or a Python project, called with AWS IAM or OAuth. Billed by CPU and memory time.',
      },
      {
        platform: 'Azure Functions',
        approach:
          'A function app on the Flex Consumption plan, called with a function key. Hosting servers built with the official SDKs is a preview feature.',
      },
      {
        platform: 'Fly.io',
        approach:
          'A container on a Machine you manage, or a stdio server through fly mcp launch. You add a bearer token or OAuth. Idle Machines can suspend.',
      },
      {
        platform: 'Render',
        approach:
          'A web service from Git, with official templates that create a bearer token; you add OAuth. Free instances spin down when idle, paid ones keep running.',
      },
      {
        platform: 'Railway',
        approach:
          'A Node.js service that follows Railway’s TypeScript guide. You add the token check yourself.',
      },
      {
        platform: 'Gregale',
        approach:
          'A Node.js, Python or Go server from its folder, in its own virtual machine, with tool permissions in a file and gradual releases. It sleeps between calls and shares an account with your API and database (beta, Hobby and up).',
      },
    ],
    sources: [
      { label: 'FastMCP hosting', url: 'https://gofastmcp.com/deployment/prefect-horizon' },
      {
        label: 'Cloudflare remote MCP server guide',
        url: 'https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/',
      },
      {
        label: 'Deploy MCP servers to Vercel',
        url: 'https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel',
      },
      {
        label: 'Vercel function duration',
        url: 'https://vercel.com/docs/functions/configuring-functions/duration',
      },
      {
        label: 'MCP servers on Cloud Run',
        url: 'https://docs.cloud.google.com/run/docs/host-mcp-servers',
      },
      {
        label: 'MCP servers on AgentCore Runtime',
        url: 'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html',
      },
      {
        label: 'MCP servers on Azure Functions',
        url: 'https://learn.microsoft.com/azure/azure-functions/functions-mcp-tutorial?tabs=self-hosted',
      },
      {
        label: 'Fly.io: host a remote MCP server',
        url: 'https://fly.io/learn/host-a-remote-mcp-server',
      },
      { label: 'Fly.io MCP docs', url: 'https://docs.fly.io/model-context-protocol' },
      {
        label: 'Render: building and hosting MCP servers',
        url: 'https://render.com/articles/building-and-hosting-mcp-servers-a-complete-guide',
      },
      { label: 'Railway MCP server guide', url: 'https://docs.railway.com/guides/mcp-server' },
    ],
  },
  'strict-budgets': {
    heading: 'How Vercel, Railway, Render, Fly.io and Heroku handle spend limits',
    checkedOn: '2026-12-25',
    rows: [
      {
        platform: 'Vercel',
        approach:
          'Budgets send alerts at 50%, 75% and 100% and do not stop anything on their own. You can choose to pause production deployments when a team or project budget is reached. Spending is checked every few minutes.',
      },
      {
        platform: 'Railway',
        approach:
          'A hard limit on every plan, from $10, takes workloads offline when compute usage reaches it. Reminders arrive at 75%, 90% and 100%.',
      },
      {
        platform: 'Render',
        approach:
          'We found no account-wide cap in the docs. The one spend limit covers build pipeline minutes.',
      },
      {
        platform: 'Fly.io',
        approach:
          'One alert per organization sends an email at 90% and 100% of an amount you choose. It does not stop anything.',
      },
      {
        platform: 'Heroku',
        approach:
          'We found no cap or alert in the docs. The billing page shows a balance that is updated every night.',
      },
      {
        platform: 'Gregale',
        approach:
          'A hard cap on extra charges is on from day one on every paid plan. At the cap, workloads stop and queued work waits, with nothing deleted. Free never bills.',
      },
    ],
    sources: [
      { label: 'Vercel Spend Management', url: 'https://vercel.com/docs/spend-management' },
      { label: 'Railway cost control', url: 'https://docs.railway.com/pricing/cost-control' },
      { label: 'Render free plan and usage limits', url: 'https://render.com/docs/free' },
      { label: 'Render build pipeline', url: 'https://render.com/docs/build-pipeline' },
      { label: 'Fly.io cost management', url: 'https://docs.fly.io/about/cost-management' },
      {
        label: 'Heroku usage and billing',
        url: 'https://devcenter.heroku.com/articles/usage-and-billing',
      },
    ],
  },
};

export function vendorsForFeature(slug: string): FeatureVendors | undefined {
  return FEATURE_VENDORS[slug];
}

const cell = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('|', '\\|').trim();

/** Markdown section matching the rendered vendor table on `/features/<slug>`. */
export function featureVendorsMarkdown(vendors: FeatureVendors): string {
  const table = [
    '| Platform | How it works |',
    '|---|---|',
    ...vendors.rows.map((row) => `| ${cell(row.platform)} | ${cell(row.approach)} |`),
  ].join('\n');
  const sources = vendors.sources.map((source) => `[${source.label}](${source.url})`).join(', ');
  return `## ${vendors.heading}\n\n${table}\n\nChecked against each vendor's public documentation on ${vendors.checkedOn}. Sources: ${sources}.`;
}
