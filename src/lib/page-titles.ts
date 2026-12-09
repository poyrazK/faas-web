/**
 * Search titles for public pages whose own title runs past `TITLE_MAX` (70)
 * characters, keyed by path.
 *
 * Bing Webmaster Tools' Site Scan reports every `<title>` longer than 70
 * characters as "Title too long" (on 2026-12-05 it flagged exactly the 115
 * pages over that length), and search results cut long titles off. The page
 * keeps its full title as its heading and in its structured data; only the
 * `<title>` and `og:title` tags read these. `withSiteName` already drops the
 * " · Gregale" suffix when a title would pass the limit with it, so only
 * titles that are too long on their own need an entry.
 *
 * `page-titles.test.ts` fails when a public page's title is too long and has
 * no entry here, and when an entry outlives its page.
 */
export const PAGE_TITLES: Readonly<Record<string, string>> = {
  '/articles/atomic-multi-service-releases':
    'Stop microservice version drift with atomic project releases',
  '/articles/aws-lambda-timeout-limit':
    'AWS Lambda timeout: the 30-minute limit and jobs that need longer',
  '/articles/checkout-maintenance-without-taking-website-offline':
    'Put checkout in maintenance mode without taking your site offline',
  '/articles/cloud-run-timeout-limit':
    'Cloud Run timeout limit: 60 min max request, 5 min default, job limits',
  '/articles/cloudflare-workers-free-tier-limits':
    'Cloudflare Workers free tier: 100,000 requests a day, 10 ms of CPU',
  '/articles/custom-domain-stuck-pending-dns-ssl':
    'Custom domain stuck on pending DNS or SSL? Find the missing record',
  '/articles/declarative-edge-response-cache':
    'Cache API responses at the edge without Cloudflare or Varnish',
  '/articles/deploy-docker-container-scale-to-zero-no-rewrite':
    'Deploy any Docker container with scale to zero, no serverless rewrite',
  '/articles/deploy-freezes-release-approvals-schedules':
    'Deploy freezes, release approvals and scheduled rollouts',
  '/articles/deploy-nestjs-postgres':
    'Deploy NestJS 12 with PostgreSQL: ESM, start:prod and migrations',
  '/articles/deploy-vibe-coded-app-to-production':
    'How to deploy a vibe-coded app to production safely',
  '/articles/deployment-health-checks':
    'Deployment health checks: catch a broken release before traffic',
  '/articles/direct-browser-uploads-resumable-multipart-storage':
    'Direct browser uploads and resumable multipart storage',
  '/articles/does-render-free-tier-sleep':
    'Does Render sleep? Free-tier spin-down, wake time and fixes',
  '/articles/does-vercel-have-cold-starts':
    'Does Vercel have cold starts? When they happen and how to cut them',
  '/articles/durable-inbound-webhooks-scale-to-zero':
    'Never miss a Stripe webhook while your server is down',
  '/articles/edge-rules-rate-limiting-trace-testing':
    'Programmable edge rules with replayable trace tests, no Nginx',
  '/articles/free-backend-hosting-tiers-compared':
    'Free backend hosting in 2026: Cloud Run vs Lambda vs Render & more',
  '/articles/github-webhook-redelivery-idempotency':
    'Handle GitHub webhook redeliveries without running a job twice',
  '/articles/host-gradio-demo-scale-to-zero':
    'Where to host a Gradio demo in 2026 so it wakes fast',
  '/articles/host-laravel-app-queue-worker-database':
    'Where to host a Laravel app with a queue worker and database (2026)',
  '/articles/host-python-fastmcp-server':
    'Host a Python FastMCP remote MCP server with auth and scale to zero',
  '/articles/host-streamlit-app-without-sleeping':
    'Streamlit Community Cloud app sleeping? 5 hosts compared on wake time',
  '/articles/hosting-mcp-server-deploy-logs-rollback':
    'Hosting platforms whose MCP server deploys, reads logs and rolls back',
  '/articles/is-heroku-free': 'Is Heroku free in 2026? Cheapest plans and free alternatives',
  '/articles/managed-postgres-pricing-compared':
    'Managed Postgres pricing in 2026: what a small database really costs',
  '/articles/mcp-server-hosting-cost':
    'How much does it cost to host an MCP server? 5 platforms compared',
  '/articles/migrate-val-town-mcp-server-to-gregale':
    'Migrate a Val Town MCP server without breaking existing clients',
  '/articles/private-microservice-networking-no-vpc':
    'Private service-to-service networking without a VPC or Kubernetes',
  '/articles/private-object-storage-without-s3-iam':
    'Private object storage and browser uploads without S3 IAM',
  '/articles/promote-staging-to-production-without-rebuilding':
    'Promote staging to production without rebuilding the image',
  '/articles/pythonanywhere-free-tier-fastapi-always-on':
    'PythonAnywhere free tier in 2026: FastAPI and always-on tasks',
  '/articles/run-python-script-on-schedule-without-server':
    'How to run a Python script on a schedule without a server',
  '/articles/run-script-on-schedule-cron-hosting-compared':
    'Cron job hosting in 2026: GitHub Actions vs Workers vs Vercel & more',
  '/articles/scale-to-zero-cron-jobs-event-triggers':
    'Scale-to-zero cron jobs, delayed tasks and event queues',
  '/articles/scale-to-zero-pricing-compared':
    'Scale-to-zero pricing in 2026: Fly.io vs Cloud Run vs Railway & more',
  '/articles/show-waking-up-page-during-cold-start':
    'Show a “waking up” page instead of a timeout during a cold start',
  '/articles/sidecar-companions-without-kubernetes':
    'Run OpenTelemetry, Datadog and proxy sidecars without Kubernetes',
  '/articles/sqlite-data-lost-after-redeploy':
    'SQLite data lost after a redeploy on Railway, Render or Heroku',
  '/articles/ssrf-protection-egress-denylist-paas':
    'Default SSRF protection with platform egress denylists',
  '/articles/stored-workflow-recovery-missed-schedules':
    'Recover failed stored workflows and missed schedules safely',
  '/articles/vercel-function-timeout-limit':
    'Vercel function timeout: the limit on each plan and longer work',
  '/articles/vite-failed-to-fetch-dynamically-imported-module-after-deploy':
    'Fix Vite’s “Failed to fetch dynamically imported module” after deploy',
  '/articles/websockets-scale-to-zero-platforms-compared':
    'Where to host a WebSocket server in 2026, and what idle costs',
  '/articles/websockets-sse-scale-to-zero':
    'WebSocket and SSE apps that scale to zero without dropped connections',
  '/articles/where-to-host-spring-boot':
    'Where to host a Spring Boot app in 2026, and its cold start time',
  '/articles/which-hosting-platforms-scale-to-zero':
    'Which hosting platforms scale to zero? Cloud Run, Fly.io & more',
  '/articles/why-is-replit-so-expensive':
    'Why is Replit so expensive? Where the money goes, and how to save',
  '/articles/zero-code-otel-sql-regression-tracing':
    'See which deploy made your SQL queries slower, with OpenTelemetry',
  '/research/paas-intermittent-api-cost-model-2026-11-25':
    'What an intermittent backend costs across 6 PaaS platforms',
  '/research/paas-rollback-and-migration-recovery-matrix-2026-11-26':
    'PaaS rollbacks and Postgres migration recovery across 8 platforms',
  '/solutions/ai-coding-agent-guardrails':
    'Let Claude Code, Cursor, Codex and Gemini CLI deploy safely',
  '/solutions/backend-without-devops':
    'Run production APIs and Postgres without Kubernetes or DevOps',
  '/solutions/multi-service-networking':
    'Connect internal microservices and queues without AWS VPCs',
  '/solutions/safe-production-deploys':
    'Ship every release through canaries, binding checks and rollbacks',
};

/** A page's search title: its entry above, else its own title. */
export function pageTitleFor(path: string, title: string | undefined): string | undefined {
  return PAGE_TITLES[path] ?? title;
}
