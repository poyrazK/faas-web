import { PRODUCT_FEATURE_VENDORS } from './product-feature-vendors.ts';
import { RUNNING_FEATURE_VENDORS } from './running-feature-vendors.ts';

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
  'database-rollbacks': {
    heading: 'How Heroku, Render, Railway, Fly.io and Vercel roll back code and databases',
    checkedOn: '2026-11-25',
    rows: [
      {
        platform: 'Heroku',
        approach:
          'Rollback restores the release’s slug or image and its config vars. State stored in add-ons or externally, such as a Heroku Postgres database, is not rolled back; reconciling it is your job.',
      },
      {
        platform: 'Render',
        approach:
          'Rollback redeploys earlier code only. Paid Postgres databases have point-in-time recovery (3 days on Hobby workspaces, 7 on Pro and higher) into a new database you point services at.',
      },
      {
        platform: 'Railway',
        approach:
          'Rollback restores a previous deployment’s Docker image and custom variables, kept for 24 hours to 15 days depending on plan; the docs do not cover databases. Postgres point-in-time recovery restores into a new service and leaves the source untouched.',
      },
      {
        platform: 'Fly.io',
        approach:
          'You roll back by redeploying an old image, which rolls back the VM image, not the database, and does not undo config or secret changes. Managed Postgres Basic and above restore a backup or point in time into a new cluster.',
      },
      {
        platform: 'Vercel',
        approach:
          'Instant Rollback points production domains at a previous build without applying environment-variable changes; databases are not touched. Hobby can roll back only to the previous deployment.',
      },
      {
        platform: 'Gregale',
        approach:
          'gregale rollback --restore-databases switches the app to an earlier release and a restored copy of one managed PostgreSQL database. The original retains later writes. The copy needs a free permanent slot.',
      },
    ],
    sources: [
      {
        label: 'Heroku releases and rollback',
        url: 'https://devcenter.heroku.com/articles/releases',
      },
      {
        label: 'Render PostgreSQL recovery and backups',
        url: 'https://render.com/docs/postgresql-backups',
      },
      {
        label: 'Railway deployment actions',
        url: 'https://docs.railway.com/deployments/deployment-actions',
      },
      {
        label: 'Railway point-in-time recovery',
        url: 'https://docs.railway.com/volumes/point-in-time-recovery',
      },
      { label: 'Fly.io rollback guide', url: 'https://docs.fly.io/blueprints/rollback-guide' },
      { label: 'fly mpg restore', url: 'https://docs.fly.io/flyctl/cmd/fly_mpg_restore' },
      { label: 'Vercel Instant Rollback', url: 'https://vercel.com/docs/instant-rollback' },
      {
        label: 'Gregale rollback limits',
        url: 'https://gregale.dev/docs/rollback-with-database#what-to-expect',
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
    checkedOn: '2026-12-04',
    rows: [
      {
        platform: 'Render',
        approach:
          'WebSockets on web services with no fixed duration limit; a connection closes when the instance is replaced, as in a deploy. Free web services spin down after 15 minutes without inbound traffic.',
      },
      {
        platform: 'Railway',
        approach:
          'WebSockets over HTTP/1.1 with no duration limit, even while idle. A Serverless service sleeps 5 to 10 minutes after its last outbound traffic, so heartbeats keep it awake and billed.',
      },
      {
        platform: 'Fly.io',
        approach:
          'A WebSocket stays open until the app or the client closes it, and the Machine behind it keeps running while it does.',
      },
      {
        platform: 'Heroku',
        approach:
          'The router closes a WebSocket after 55 seconds with no data in either direction; Eco dynos sleep after 30 minutes idle.',
      },
      {
        platform: 'Vercel Functions',
        approach:
          'WebSockets in public beta on all plans; a connection lasts at most the function’s maximum duration, 300 seconds on Hobby and 800 on Pro.',
      },
      {
        platform: 'Cloudflare Durable Objects',
        approach:
          'WebSockets on Workers; the object hibernates while idle and the socket stays open while it does.',
      },
      {
        platform: 'Gregale',
        approach:
          'The Gregale edge holds WebSocket and SSE connections and answers heartbeats while the app stays parked at zero resident RAM; client messages wake the app through HTTP callbacks (Beta, Hobby and up).',
      },
    ],
    sources: [
      { label: 'Render WebSockets', url: 'https://render.com/docs/websocket' },
      { label: 'Render Free instances', url: 'https://render.com/docs/free' },
      {
        label: 'Railway public networking limits',
        url: 'https://docs.railway.com/networking/public-networking/specs-and-limits',
      },
      { label: 'Railway plans', url: 'https://docs.railway.com/pricing/plans' },
      { label: 'Fly.io WebSockets', url: 'https://fly.io/docs/networking/websockets/' },
      { label: 'Heroku WebSockets', url: 'https://devcenter.heroku.com/articles/websockets' },
      { label: 'Heroku HTTP routing', url: 'https://devcenter.heroku.com/articles/http-routing' },
      {
        label: 'WebSockets on Vercel Functions',
        url: 'https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections',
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
    checkedOn: '2026-11-24',
    rows: [
      {
        platform: 'Render',
        approach:
          'Services run as containers. Free web services spin down after 15 minutes without inbound traffic and take about one minute to spin back up; paid instances run all the time.',
      },
      {
        platform: 'Railway',
        approach:
          'Services run as containers, with no per-service VM isolation documented (Railway Sandboxes, in beta, are VMs). Opt-in Serverless sleeps a service 5 to 10 minutes after its last outbound traffic, and the first request may return a 502 Bad Gateway.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Each Machine is a Firecracker microVM that you choose and manage. Machines can be stopped or suspended when the app has excess capacity; a suspended Machine resumes in a few hundred milliseconds and a cold start takes about 2 seconds or more.',
      },
      {
        platform: 'Heroku',
        approach:
          'Dynos are containers. Eco dynos sleep after 30 minutes; Basic and larger dynos run all the time.',
      },
      {
        platform: 'Gregale',
        approach:
          'Every instance is its own Firecracker microVM. Idle instances park to a snapshot on disk at zero resident RAM and restore on the next request, with a cold-boot fallback; waking an app also wakes its declared internal dependencies.',
      },
    ],
    sources: [
      { label: 'Render Free instances', url: 'https://render.com/docs/free' },
      {
        label: 'Render on sandboxes',
        url: 'https://render.com/articles/what-are-sandboxes-and-why-your-agents-should-use-them',
      },
      { label: 'Railway serverless', url: 'https://docs.railway.com/reference/app-sleeping' },
      { label: 'Railway Sandboxes', url: 'https://docs.railway.com/sandboxes' },
      { label: 'Fly Machines', url: 'https://fly.io/docs/machines/' },
      {
        label: 'Fly.io autostop and autostart',
        url: 'https://docs.fly.io/launch/autostop-autostart',
      },
      { label: 'Heroku dynos', url: 'https://devcenter.heroku.com/articles/dynos' },
      { label: 'Heroku pricing', url: 'https://www.heroku.com/pricing/' },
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
    heading: 'How Cloudflare, Vercel, Fly.io and Render host remote MCP servers',
    checkedOn: '2026-11-24',
    rows: [
      {
        platform: 'Cloudflare Workers',
        approach:
          'Scaffold a Worker from Cloudflare’s MCP template and deploy it to workers.dev; build authorization with the Workers OAuth Provider library. The server is written for the Workers runtime.',
      },
      {
        platform: 'Vercel',
        approach:
          'Add an MCP route to a Next.js app with the mcp-handler package; withMcpAuth checks bearer tokens and you bring the authorization server. Each tool call is bounded by the function’s maximum duration, 300 seconds by default and 800 on Pro.',
      },
      {
        platform: 'Fly.io',
        approach:
          'fly launch a project that serves Streamable HTTP, or run stdio servers through fly mcp launch; put a bearer token or OAuth in front of the public URL. With auto_stop_machines set to suspend, an idle Machine suspends between calls.',
      },
      {
        platform: 'Render',
        approach:
          'Run the server as a web service with Render’s MCP templates and bearer tokens; you add OAuth. Free instances spin down when idle and paid ones keep running; for long tools Render suggests returning a job ID to poll.',
      },
      {
        platform: 'Gregale',
        approach:
          'Deploy a Streamable HTTP MCP server from the Node, Go or Python starters; it parks at zero RAM between agent calls and wakes on /mcp requests, and a gregale-mcp.json scope map allowlists tools, resources and prompts (Hobby and up).',
      },
    ],
    sources: [
      {
        label: 'Cloudflare remote MCP server guide',
        url: 'https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/',
      },
      {
        label: 'Cloudflare MCP authorization',
        url: 'https://developers.cloudflare.com/agents/model-context-protocol/authorization/',
      },
      {
        label: 'Deploy MCP servers to Vercel',
        url: 'https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel',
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
    ],
  },
  'strict-budgets': {
    heading: 'How Vercel, Railway, Render, Fly.io and Heroku handle spend limits',
    checkedOn: '2026-12-08',
    rows: [
      {
        platform: 'Vercel',
        approach:
          'Spend Management on Pro sends alerts at 50%, 75% and 100% of a budget and can call a webhook or pause production deployments, but a budget does not stop usage on its own; spend is checked every few minutes.',
      },
      {
        platform: 'Railway',
        approach:
          'A hard limit on every plan (at least $10) takes all workloads offline when usage reaches it, with reminders at 75%, 90% and 100%.',
      },
      {
        platform: 'Render',
        approach:
          'No account-wide spend cap or billing alert is documented; the only spend limit stops build pipeline tasks, including service builds, for the rest of the month.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Spend alerts email org admins at 90% and 100% of an amount you choose but do not stop anything; Pay As You Go has no cap.',
      },
      {
        platform: 'Heroku',
        approach:
          'No spend cap or alert is documented; the usage page shows a current balance updated nightly.',
      },
      {
        platform: 'Gregale',
        approach:
          'A hard spend cap is on from day one on every paid plan: when monthly overage reaches it, running workloads stop and queued work waits, with nothing deleted. The Free plan never bills and stops at its allowance.',
      },
    ],
    sources: [
      { label: 'Vercel Spend Management', url: 'https://vercel.com/docs/spend-management' },
      { label: 'Railway cost control', url: 'https://docs.railway.com/pricing/cost-control' },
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
