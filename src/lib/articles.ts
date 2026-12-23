import type { FaqEntry } from './faq.ts';

/**
 * Plain-answer articles: one question a buyer asks, answered first, then how
 * Gregale does it and how other platforms compare. The body lives in
 * `content/articles/<slug>.md`; the questions live here so the visible FAQ and
 * its FAQPage structured data come from the same strings.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface Article {
  slug: string;
  title: string;
  summary: string;
  publishedOn: string;
  updatedOn: string;
  faq: readonly FaqEntry[];
  /** For a roundup of one vendor's alternatives: that vendor's /vs slug. */
  alternativesTo?: string;
  /** For a head-to-head of other vendors: each vendor's /vs slug. */
  comparison?: readonly string[];
}

export interface ArticleTopic {
  id: string;
  title: string;
  description: string;
  solutionSlug?: string;
  slugs: readonly string[];
}

import { ARTICLES_DESCRIPTION, ARTICLES_TITLE } from './collection-meta.ts';

export { ARTICLES_DESCRIPTION, ARTICLES_TITLE };

const CANARY_SLUG = 'canary-deploys';
const MICROVM_SLUG = 'microvm-isolation';
const FASTAPI_JOBS_SLUG = 'fastapi-background-jobs-postgres';
const NODE_WORKER_SLUG = 'nodejs-api-and-worker';
const CLAUDE_CODE_SLUG = 'claude-code-deploy-production-safely';
const APPROVAL_SLUG = 'ai-agent-production-approval';
const UNDO_SLUG = 'undo-ai-agent-changes';
const BUDGET_SLUG = 'ai-agent-hosting-budget';
const MCP_OPERATIONS_SLUG = 'hosting-mcp-server-deploy-logs-rollback';
const DATABASE_ROLLBACK_SLUG = 'rollback-code-and-database';
const COLD_START_SLUG = 'scale-to-zero-without-cold-starts';
const COLD_START_TIMES_SLUG = 'cold-start-times-by-language';
const BEST_CLOUD_AGENTS_SLUG = 'best-cloud-for-ai-coding-agents';
const CURSOR_SLUG = 'cursor-deploy-production-safely';
const CODEX_SLUG = 'codex-deploy-production-safely';
const GEMINI_CLI_SLUG = 'gemini-cli-deploy-production-safely';
const REALTIME_SCALE_ZERO_SLUG = 'websockets-sse-scale-to-zero';
const INBOUND_WEBHOOKS_SLUG = 'durable-inbound-webhooks-scale-to-zero';
const EDGE_CACHE_SLUG = 'declarative-edge-response-cache';
const OUTBOUND_RELAY_SLUG = 'zero-secret-outbound-api-relay';
const OPENAPI_GATE_SLUG = 'openapi-breaking-change-deploy-gate';
const CODE_WORKFLOWS_SLUG = 'durable-code-workflows-scale-to-zero';
const SECRET_ROTATION_SLUG = 'zero-restart-secret-rotation';
const INTERNAL_SERVICES_SLUG = 'private-microservice-networking-no-vpc';
const COMPANIONS_SLUG = 'sidecar-companions-without-kubernetes';
const PULL_QUEUE_WORKERS_SLUG = 'pull-queue-workers-workload-identity';
const SPEND_CAPS_SLUG = 'hard-cloud-spend-caps';
const OTEL_TRACING_SLUG = 'zero-code-otel-sql-regression-tracing';
const AUTOSCALE_LAG_SLUG = 'autoscale-from-zero-kafka-lag-custom-metrics';
const ENV_PROMOTION_SLUG = 'promote-staging-to-production-without-rebuilding';
const SYNTHETIC_CHECKS_SLUG = 'synthetic-uptime-checks-scale-to-zero';
const STATIC_EGRESS_IP_SLUG = 'static-egress-ip-scale-to-zero';
const ATOMIC_RELEASES_SLUG = 'atomic-multi-service-releases';
const BINDING_VERIFICATION_SLUG = 'pre-traffic-service-binding-verification';
const RELEASE_CONTROLS_SLUG = 'deploy-freezes-release-approvals-schedules';
const EDGE_RULES_TRACE_SLUG = 'edge-rules-rate-limiting-trace-testing';
const CRONS_EVENTS_SLUG = 'scale-to-zero-cron-jobs-event-triggers';
const OBJECT_STORAGE_SLUG = 'private-object-storage-without-s3-iam';
const EGRESS_DENYLIST_SLUG = 'ssrf-protection-egress-denylist-paas';
const STORED_WORKFLOW_RECOVERY_SLUG = 'stored-workflow-recovery-missed-schedules';
const CONTAINER_COMPAT_SLUG = 'deploy-docker-container-scale-to-zero-no-rewrite';
const PRIVATE_REGISTRY_SLUG = 'deploy-private-docker-image-ghcr-ecr-docker-hub';
const NEXTJS_POSTGRES_SLUG = 'host-nextjs-postgres-outside-vercel';
const BUN_HONO_SLUG = 'host-bun-hono-postgres-api';
const DJANGO_POSTGRES_SLUG = 'host-django-postgres-migrations-rollback';
const GO_API_SLUG = 'host-go-api-scale-to-zero';
const MIRRORING_SLUG = 'shadow-test-release-traffic-mirroring';
const PG_BRANCH_SLUG = 'test-migration-postgres-branch-ttl';
const BATCH_JOBS_SLUG = 'batch-jobs-fan-out-retry-failed-inputs';
const DEPLOY_GUARD_SLUG = 'block-insecure-deploys-security-policy';
const STATELESS_SLUG = 'what-breaks-when-app-scales-to-zero';
const REDEPLOY_DATA_LOSS_SLUG = 'sqlite-data-lost-after-redeploy';
const TELEGRAM_SLUG = 'telegram-bot-webhook-scale-to-zero';
const DISCORD_SLUG = 'discord-bot-interactions-endpoint-serverless';
const SLACK_SLUG = 'slack-bolt-http-mode-scale-to-zero';
const RAILS_SLUG = 'deploy-rails-postgres';
const COMPOSE_SLUG = 'deploy-docker-compose-app-to-production';
const WAKE_PAGE_SLUG = 'show-waking-up-page-during-cold-start';
const CORS_SLUG = 'fix-cors-errors-without-changing-backend-code';
const SECURITY_HEADERS_SLUG = 'add-security-headers-hsts-csp-without-code';
const RATE_LIMIT_SLUG = 'rate-limit-api-per-ip-without-code';
const RAILWAY_CONFIG_SLUG = 'railway-json-config-as-code-deprecated';
const KOYEB_MISTRAL_SLUG = 'koyeb-mistral-starter-plan-removed';
const REDIS_CACHE_SLUG = 'redis-compatible-cache-scale-to-zero';
const LOG_DRAINS_SLUG = 'log-drains-forward-app-logs';
const EGRESS_ALLOWLIST_SLUG = 'restrict-outbound-traffic-egress-allowlist';
const BLOCK_COUNTRIES_SLUG = 'block-countries-ip-ranges-edge';
const OWASP_WAF_SLUG = 'add-owasp-waf-to-api-without-code';
const BROWSER_CHALLENGE_SLUG = 'block-scrapers-without-captcha-proof-of-work';
const WS_OFFLOAD_SLUG = 'websocket-hibernation-fastly-fanout-pushpin-alternatives';
const ANUBIS_ALT_SLUG = 'anubis-alternative-managed-proof-of-work-scale-to-zero';
const PAUSE_RAM_BILLING_SLUG = 'microvm-suspend-vs-pause-in-ram-fly-koyeb-unikraft';
const PG_ROLE_SEPARATION_SLUG = 'postgres-separate-migration-role-vs-app-role';
const EXCLUSIVE_OPS_SLUG = 'distributed-lock-without-redis-exclusive-operations';
const FEATURE_FLAGS_SLUG = 'built-in-feature-flags-without-launchdarkly';
const PLATFORM_TENANTS_SLUG = 'multi-tenant-saas-customer-onboarding-and-offboarding';
const AUDIT_LOGS_SLUG = 'immutable-paas-audit-log-ai-coding-agents';
const HEROKU_PG15_SLUG = 'heroku-postgres-15-eol-migration-guide';
const PUSHER_ABLY_ALT_SLUG = 'pusher-ably-alternatives-websockets-scale-to-zero';
const DOKPLOY_ALT_SLUG = 'dokploy-alternatives';
const MODAL_ALT_SLUG = 'modal-alternatives';
const ACA_ALT_SLUG = 'azure-container-apps-alternatives';
const DENO_SUNSET_SLUG = 'deno-deploy-shutdown-april-2027-alternatives';
const MCP_CORS_SLUG = 'mcp-streamable-http-cors-session-id-error';
const MCP_OAUTH_401_SLUG = 'mcp-oauth-401-unauthorized-protected-resource-metadata';
const MCP_TOOLS_TIMEOUT_SLUG = 'mcp-tools-list-timeout-schema-drift-deploy';
const PG_FIRST_QUERY_SLUG = 'postgres-slow-first-query-after-idle';
const AUTOSCALE_TARGETS_SLUG = 'autoscale-requests-per-second-cpu-schedule';
const DEPLOY_ALIAS_SLUG = 'stable-url-for-one-deployment-alias';
const PG_UNDO_DELETE_SLUG = 'undo-bad-delete-postgres-point-in-time-restore';
const NIXPACKS_SLUG = 'nixpacks-deprecated-move-to-railpack';
const RUST_AXUM_SLUG = 'host-rust-axum-postgres-scale-to-zero';
const TS_MCP_OAUTH_SLUG = 'host-typescript-mcp-server-oauth-scale-to-zero';
const DIRECT_UPLOADS_SLUG = 'direct-browser-uploads-resumable-multipart-storage';
const DELAYED_TASKS_SLUG = 'delayed-tasks-without-redis-scale-to-zero';
const DEPLOY_DIFF_SLUG = 'preview-deploy-diff-and-environment-drift';
const CRASH_SNAPSHOTS_SLUG = 'debug-production-5xx-crash-snapshots-and-profile-diffs';
const NOT_SCALING_SLUG = 'why-app-not-scaling-to-zero';
const DOMAIN_PENDING_SLUG = 'custom-domain-stuck-pending-dns-ssl';
const SAAS_DOMAINS_SLUG = 'custom-domains-for-saas-customers';
const ENV_UNDO_SLUG = 'undo-bad-environment-variable-change';
const BILL_DRIVER_SLUG = 'find-which-app-endpoint-drives-cloud-bill';
const REQUEST_ANALYTICS_SLUG = 'request-analytics-route-country-referrer-no-script';
const ONE_OFF_SLUG = 'run-one-off-command-in-production';
const CI_DEPLOY_SLUG = 'deploy-from-github-actions-without-api-key';
const ACCESS_CONTROL_SLUG = 'password-protect-app-basic-auth-ip-allowlist';
const UPLOAD_TRIGGER_SLUG = 'run-code-on-file-upload-bucket-trigger';
const WAKE_AHEAD_SLUG = 'chained-cold-starts-wake-services-together';
const S2Z_PRICING_SLUG = 'scale-to-zero-pricing-compared';
const FREE_TIERS_SLUG = 'free-backend-hosting-tiers-compared';
const PG_PRICING_SLUG = 'managed-postgres-pricing-compared';
const WS_PLATFORMS_SLUG = 'websockets-scale-to-zero-platforms-compared';
const GRPC_PLATFORMS_SLUG = 'where-to-host-grpc-api';
const LEAVE_GREGALE_SLUG = 'leave-gregale-export-data';
const STREAMLIT_SLUG = 'host-streamlit-app-without-sleeping';
const LARAVEL_HOSTING_SLUG = 'host-laravel-app-queue-worker-database';
const CRON_SCRIPT_SLUG = 'run-python-script-on-schedule-without-server';
const GRADIO_SLUG = 'host-gradio-demo-scale-to-zero';
const NESTJS_SLUG = 'deploy-nestjs-postgres';
const SCHEDULED_SCRIPTS_SLUG = 'run-script-on-schedule-cron-hosting-compared';
const MCP_COST_SLUG = 'mcp-server-hosting-cost';
const MCP_MONITORING_SLUG = 'monitor-mcp-server-readiness-tool-drift';
const CRON_MISSED_SLUG = 'alert-when-cron-job-stops-running';
const BOOT_CHECK_SLUG = 'test-docker-image-boots-before-deploy';

export const ARTICLES: readonly Article[] = [
  {
    slug: 'deploy-quasar-ssg-on-gregale',
    title: 'Deploy Quasar SSG on Gregale with Caddy and real 404s',
    summary:
      'Serve generated pages, restrict the client fallback to one route family and test missing assets and cache headers.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'Why does an unknown URL return HTTP 200 on my Quasar site?',
        answer:
          'A fallback applied to every URL can return the client shell for a typo. Scope the fallback to client-rendered routes and use the generated 404.html in a separate error handler.',
      },
    ],
  },
  {
    slug: 'deploy-ktor-on-gregale',
    title: 'Deploy Ktor on Gregale and verify a fresh JVM restart',
    summary:
      'Bind Netty to the runtime port, check a synthetic JSON route and compare startup markers before and after a fresh restart.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'Does EXPOSE change the port that Netty listens on?',
        answer:
          'EXPOSE documents a container port. Configure the listener in Ktor and keep the internal port consistent with the value the runtime supplies.',
      },
    ],
  },
  {
    slug: 'deploy-fastify-on-gregale',
    title: 'Deploy Fastify on Gregale and test graceful shutdown',
    summary:
      'Send SIGTERM during a Fastify request, verify the HTTP response and process exit, then check the first request after a deployed app parks.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'How can I tell if Fastify answered a health check?',
        answer:
          'Use a separate route with a response unique to your application. In this example, /checks/ready returns a ready flag. The platform can answer the configured /healthz path at the edge.',
      },
    ],
  },
  {
    slug: 'deploy-panel-on-gregale',
    title: 'Deploy a Panel dashboard on Gregale and test WebSocket recovery',
    summary:
      'Set an exact WebSocket origin, test a live Python callback and check how a brief disconnect affects two Panel sessions.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'Does a successful Panel health check mean the widgets work?',
        answer:
          'The liveness endpoint checks the HTTP server. Change a widget and verify the value returned by Python to test the WebSocket connection too.',
      },
    ],
  },
  {
    slug: 'deploy-lume-on-gregale',
    title: 'Deploy Lume 4 on Gregale with clean URLs',
    summary:
      'Build Markdown and Vento templates with Node, serve the generated files with Caddy and test a nested page and custom 404.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Why does the stylesheet disappear on a nested Lume page?',
        answer:
          'A relative stylesheet link resolves against the current directory. Use /shore.css for a file at the root of the site and confirm that Lume copied it into _site.',
      },
    ],
  },
  {
    slug: 'deploy-vuepress-on-gregale',
    title: 'Deploy VuePress 2 under a subpath on Gregale',
    summary:
      'Match the VuePress base path to the Caddy document root and test direct visits to nested HTML, CSS and JavaScript files.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Why does a VuePress chapter fail when I refresh it?',
        answer:
          'A direct request needs a file at the URL generated by VuePress. With the base set to /manual/, copy the output into /srv/manual/ when Caddy serves /srv.',
      },
    ],
  },
  {
    slug: 'deploy-wagtail-on-gregale',
    title: 'Deploy Wagtail on Gregale with PostgreSQL and private media',
    summary:
      'Build a private Wagtail site, run migrations before release and check that an uploaded image survives a new deployment.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Where should Wagtail store uploads on Gregale?',
        answer:
          'Use private object storage for user uploads. Store the Wagtail records in PostgreSQL and include collected editor assets in the application image.',
      },
    ],
  },
  {
    slug: 'deploy-eleventy-on-gregale',
    title: 'Deploy Eleventy on Gregale with Caddy',
    summary:
      'Build a Markdown site, deploy its static output from the CLI or GitHub, and verify clean URLs, shared CSS and a custom 404 page.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Does an Eleventy site need a running Node.js server?',
        answer:
          'Node.js builds the site. The final container runs Caddy and serves the generated files, so it does not need Node.js or the Eleventy development server.',
      },
    ],
  },
  {
    slug: 'deploy-jekyll-on-gregale',
    title: 'Deploy Jekyll on Gregale with Caddy',
    summary:
      'Build a Jekyll site in Docker, serve pretty permalinks and keep a real 404 status on missing pages. Check all three on the public URL.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Why does my homepage return a small JSON object?',
        answer:
          'A request to the configured health path can be answered by the edge. On a new app, set that path to /ready.txt and verify the actual HTML at / separately.',
      },
    ],
  },
  {
    slug: 'deploy-gleam-on-gregale',
    title: 'Deploy a Gleam HTTP server on Gregale with Mist',
    summary:
      'Read PORT in Gleam, bind Mist to the public interface, export an Erlang shipment and check the deployed server with curl.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'Does the final container need the Gleam compiler?',
        answer:
          'No. The build stage compiles the app and exports a shipment. The runtime image supplies Erlang and runs the entrypoint from that shipment.',
      },
    ],
  },
  {
    slug: 'deploy-ziex-on-gregale',
    title: 'Deploy Ziex on Gregale with Docker',
    summary:
      'Build a native Ziex bundle on Linux, serve its static files alongside a nested page and verify the deployed routes.',
    publishedOn: '2026-12-17',
    updatedOn: '2026-12-17',
    faq: [
      {
        question: 'What needs to travel with the Ziex binary?',
        answer:
          'Copy the full output of the bundle step, including its static files. Request a known stylesheet after deployment to verify that the runtime can find it.',
      },
    ],
  },
  {
    slug: 'public-api-cache-origin-503',
    title: 'What happens to a cached API response when the origin returns 503?',
    summary:
      'Test when a public API cache can return an older response, when the app’s 503 reaches clients, and how to verify recovery.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Does stale-if-error replace every application 503?',
        answer:
          'No. An application returning an HTTP 503 is different from a gateway being unable to wake it. Verify the actual cache decision and keep a separate uncached control.',
      },
    ],
  },
  {
    slug: 'validate-jwt-at-the-edge',
    title: 'Validate JWTs at the edge without changing your API',
    summary:
      'Protect one API route by verifying a bearer access token’s signature, issuer, audience and expiry before it reaches the app.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'Does edge JWT verification replace backend authorization?',
        answer:
          'No. The edge verifies the token. Keep tenant, record and action authorization in your application.',
      },
    ],
  },
  {
    slug: 'shared-cors-allowlist-multiple-apis',
    title: 'Manage CORS for multiple APIs from one allowlist',
    summary:
      'Reference one CORS preset from two APIs and change the allowed browser origin without redeploying either.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Does a shared CORS preset apply to every API?',
        answer:
          'No. It only applies to edge rules referencing the preset. It does not replace authorization.',
      },
    ],
  },
  {
    slug: 'who-triggered-my-deployment',
    title: 'Who triggered this deployment? Trace it in Gregale',
    summary:
      'Find the original deployment request in workspace Activity and distinguish the requester from later traffic changes.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I find who triggered a deployment?',
        answer:
          'Find the deploy.requested event in workspace Activity and match both the app ID and deployment ID. The recorded actor is the original requester, not necessarily the person who promoted it.',
      },
      {
        question: 'Can I tell which person used a deployment API key?',
        answer:
          'The event can identify the recorded API key by label, but it does not prove which person held it. Match it to a CI run or another independent record if you need that detail.',
      },
    ],
  },
  {
    slug: 'per-tenant-api-rate-limiting-without-redis',
    title: 'Per-tenant API rate limiting without Redis',
    summary:
      'Use a verified JWT claim to give each SaaS tenant a separate edge rate limit, even when two tenants share the same client IP.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'How do I rate-limit each tenant in a SaaS API?',
        answer:
          'Verify the JWT at the edge and key the throttle bucket by a trusted tenant claim. Users from one tenant share a bucket while other tenants have separate ones.',
      },
      {
        question: 'Do I need Redis for per-tenant API rate limiting on Gregale?',
        answer:
          'No. Gregale maintains the throttle buckets at the edge. Your app still needs its own tenant authorization and data access checks.',
      },
      {
        question: 'What happens if a tenant exceeds its API rate limit?',
        answer:
          'Gregale returns HTTP 429 for calls whose tenant bucket is empty. Other tenants can keep making requests within their own limits and shared platform ceilings.',
      },
    ],
  },
  {
    slug: 'change-app-cpu-limit-without-redeploy',
    title: 'How to change an app’s CPU limit without redeploying',
    summary:
      'Change a Gregale app’s host CPU cap, verify the compute node applied it, and confirm the same deployment and process keep serving.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Can I change an app’s CPU limit without redeploying?',
        answer:
          'Gregale can apply a CPU cap to a live instance. Update cpu-millicores and check the CPU policy status. In the documented test, the node applied 500m to 250m and back without a new deployment or process.',
      },
      {
        question: 'How do I tell whether the CPU limit took effect?',
        answer:
          'Read the cpu_limit policy status and require a newer active revision with all serving nodes applied. The saved app setting alone is not a runtime confirmation.',
      },
      {
        question: 'Does changing a CPU cap change RAM or the guest vCPU count?',
        answer:
          'No. A CPU cap controls available CPU time. The walkthrough does not cover changing the memory size or the number of virtual CPUs assigned to the guest.',
      },
    ],
  },
  {
    slug: 'deploy-only-changed-monorepo-services',
    title: 'How to deploy only changed services in a monorepo',
    summary:
      'Use separate Docker Compose build contexts so a frontend change can ship without redeploying the API. Rebuild both when they share build inputs.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'How do I deploy only changed services in a monorepo?',
        answer:
          'For Gregale production Docker Compose projects, give each independent service its own Docker build context. Run a dry run to see which services would deploy before applying the source.',
      },
      {
        question: 'What happens when both services use a shared package?',
        answer:
          'Include the shared package in the build contexts of the services that copy it. Changes in a shared repository-root context can rebuild both services; Gregale does not infer the dependency graph from imports.',
      },
      {
        question: 'How can I tell whether the API was skipped?',
        answer:
          'Compare the API’s deployment history before and after applying the frontend change. The existing API deployment ID should stay the same; a fast build alone is not evidence.',
      },
    ],
  },
  {
    slug: 'alert-on-application-error-logs',
    title: 'How to get alerted when your app starts logging errors',
    summary:
      'Send a signed webhook when runtime error logs cross a threshold, even if the API still returns HTTP 200.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'How can I get an alert when an application logs errors?',
        answer:
          'On Gregale, create an app-scoped log_error_lines rule and choose a count and time window. Point it at a signed webhook receiver or a supported notification channel.',
      },
      {
        question: 'Does a log alert require the API to return HTTP 500?',
        answer:
          'No. Runtime error log counts and HTTP status codes are separate signals. A background task can log an error while the API continues to return HTTP 200.',
      },
      {
        question: 'Does the word error in an info log count?',
        answer:
          'No. Use an error-level runtime record, such as JSON with level set to error. An info record mentioning an error and build logs do not count for this metric.',
      },
    ],
  },
  {
    slug: 'prevent-overlapping-cron-jobs',
    title: 'How to stop cron jobs from overlapping without Redis',
    summary:
      'Skip a scheduled run when the previous one is still active, then verify the skipped tick and the next successful run in Gregale.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'How do I stop scheduled cron jobs from overlapping?',
        answer:
          'Set the schedule policy for the Gregale cron to overlap: skip. If an earlier scheduled run is still active, Gregale skips the new tick and records skipped_overlap in occurrence history.',
      },
      {
        question: 'Does skipping an overlapping cron run stop the current run?',
        answer:
          'No. Skip leaves the current run alone. It drops the overlapping scheduled tick and does not replay that tick later.',
      },
      {
        question: 'Do I still need idempotency if cron overlap is disabled?',
        answer:
          'Yes. The policy applies to scheduled occurrences of one cron, not all paths that can trigger the work. Retries, manual runs or another scheduler can still cause repeated work.',
      },
    ],
  },
  {
    slug: 'why-cron-job-did-not-run',
    title: 'Why didn’t my cron job run? Find skipped, late and failed runs',
    summary:
      'Find whether a cron was skipped, queued, or failed, and compare how Render, Railway, Vercel, Heroku and Cloud Scheduler handle overlaps and missed runs.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'Why did my cron job not run?',
        answer:
          'Check the expression, timezone, enabled state, and scheduled occurrences. A schedule can deliberately skip a time when a previous invocation is still active.',
      },
      {
        question: 'How can I tell if a cron was skipped or failed?',
        answer:
          'On Gregale, cron occurrences shows scheduler decisions for scheduled times; cron runs shows executions that started and their outcomes. A skip does not necessarily create a run.',
      },
      {
        question: 'Does manually running a cron change its schedule?',
        answer:
          'No. An explicit Gregale manual run tests the current handler without moving its next scheduled time.',
      },
    ],
  },
  {
    slug: 'spring-boot-docker-memory',
    title: 'Spring Boot Docker memory: a 256 MB vs 512 MB test on Gregale',
    summary:
      'Deploy a Java 21 Spring Boot API with a small Docker runtime and Actuator readiness, then compare 256 MB and 512 MB with the same image and HTTP checks.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Is the Java heap cap the same as container memory?',
        answer:
          'No. The container also needs room for JVM metadata, thread stacks, JIT code, buffers and native libraries. Measure the total with your actual workload.',
      },
      {
        question: 'What port should Spring Boot listen on in Docker?',
        answer:
          'On Gregale bind to 0.0.0.0 and read the PORT environment variable. The sample falls back to 8080 for local Docker runs.',
      },
      {
        question: 'Which Spring Boot readiness endpoint should Gregale check?',
        answer:
          'Enable Spring Boot Actuator probes and configure hosting.health as /actuator/health/readiness. Decide separately which external dependencies should block readiness.',
      },
    ],
  },
  {
    slug: 'send-signed-deployment-webhooks-with-retries',
    title: 'Send signed deployment webhooks with automatic retries',
    summary:
      'Subscribe to a Gregale deployment event, verify its signature, and follow a failed attempt and successful retry under the same delivery ID.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I tell whether an outbound webhook was delivered?',
        answer:
          'Use the webhook delivery ID and attempt history to check what the receiver returned. An event entering the delivery queue is not a receiver acknowledgement.',
      },
      {
        question: 'What should a webhook receiver verify?',
        answer:
          'Verify the signed timestamp, delivery ID, and raw request body together with the configured signing secret. Reject stale signatures before applying effects.',
      },
      {
        question: 'Do automatic retries deliver a webhook exactly once?',
        answer:
          'No. Outbound deliveries are at least once. Keep a durable record keyed by the delivery ID and make business effects idempotent.',
      },
    ],
  },
  {
    slug: 'validate-api-requests-with-json-schema-at-the-edge',
    title: 'Validate API requests with JSON Schema at the edge',
    summary:
      'Roll out API request validation in observe, warn and block modes. Test malformed and valid JSON against one route on Gregale.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'How do I add JSON Schema request validation without breaking existing clients?',
        answer:
          'Begin with an observe rule on one route and review existing traffic. Use warn to add a response header, then block after valid clients are verified.',
      },
      {
        question: 'What happens when a request fails edge validation?',
        answer:
          'Observe and warn let the request reach the app, with a warning header in warn mode. Block returns HTTP 422 with request validation errors.',
      },
      {
        question: 'Does edge JSON Schema validation replace application checks?',
        answer:
          'No. Keep authorization, business rules and validation for entry points not covered by the edge rule in the application.',
      },
    ],
  },

  {
    slug: 'mock-api-in-pr-preview',
    title: 'How to mock an API in a PR preview before the backend is ready',
    summary:
      'Return sample JSON from the Gregale edge on a PR preview, test loading and error states, then switch the same route back to the app.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'How can I mock an API for frontend development without a mock server?',
        answer:
          'On a Gregale PR preview, use a respond edge rule on the exact hostname, method and path. Your frontend calls the same URL and gets the rule’s JSON and status without a backend handler.',
      },
      {
        question: 'Can I use a Gregale respond rule in production?',
        answer:
          'No. Gregale only accepts respond rules on preview apps. Use synthetic data and match only the route and method you want to mock.',
      },
      {
        question: 'How do I switch the mock back to the real API?',
        answer:
          'Disable the respond rule and check that the same URL reaches your app. This rule change does not redeploy the frontend.',
      },
    ],
  },
  {
    slug: 'host-frontend-and-api-on-same-domain',
    title: 'Host your frontend and API on the same domain without Nginx',
    summary:
      'Use one hostname and route /api to a separate Gregale app. Deploy a new API version without redeploying the frontend.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Can a frontend and backend use the same domain?',
        answer:
          'Yes. Serve the frontend at / and configure a path rule so requests under /api are served by a separately deployed backend.',
      },
      {
        question: 'Does routing /api remove the prefix?',
        answer:
          'No. A Gregale route rule selects the app and preserves the request path. Use a separate rewrite if the backend expects a different path.',
      },
      {
        question: 'Does a same-domain route make the API private?',
        answer:
          'No. Use access controls on the target app or intended hostname and verify the backend’s direct URL separately.',
      },
    ],
  },
  {
    slug: 'deployment-health-checks',
    title: 'Deployment health checks: catch a broken release before it gets traffic',
    summary:
      'Deploy a FastAPI app on Gregale, reject a revision that returns 503 on readiness, and verify a fixed candidate before it gets traffic.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'What does a deployment health check do?',
        answer:
          'It checks whether a new revision is ready to serve before it receives traffic. It is separate from building the artifact or checking whether a running process is still alive.',
      },
      {
        question: 'What should a readiness endpoint return?',
        answer:
          'Return HTTP 200 when the app is ready to serve and 503 when it is not. Keep the endpoint lightweight, avoid authentication redirects, and do not include secrets.',
      },
      {
        question: 'How can I check a fixed release without sending users to it?',
        answer:
          'Stage it at 0% traffic, then run gregale release verify on the exact deployment ID and an application-owned route. Check the normal app URL separately before promoting.',
      },
    ],
  },
  {
    slug: 'prisma-migrate-deploy-before-traffic',
    title: 'Run Prisma migrate deploy before your Node.js API takes traffic',
    summary:
      'Use Prisma ORM v7 with a pooled runtime URL and a direct migration URL. Apply committed PostgreSQL migrations as a release step before the new container serves.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-12',
    faq: [
      {
        question: 'Where should I run prisma migrate deploy in production?',
        answer:
          'Run it once in a release step before the candidate takes traffic. Do not run it in the application entrypoint, where it could run on every replica or restart.',
      },
      {
        question: 'How do I set a direct URL for Prisma migrations in v7?',
        answer:
          'Set datasource.url in prisma.config.ts to the direct migration credential. Configure the application driver adapter independently with the pooled DATABASE_URL.',
      },
      {
        question: 'Does blocking a failed release roll the database back?',
        answer:
          'No. The candidate can be blocked while earlier statements have already changed the database. Use backward-compatible migrations and inspect schema state before any retry.',
      },
    ],
  },
  {
    slug: 'deploy-aspnet-core-docker',
    title: 'Deploy an ASP.NET Core .NET 10 API with Docker',
    summary:
      'Build a minimal ASP.NET Core API for Linux, bind Kestrel to the host port, deploy to Gregale, and verify the exact release response.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Can you deploy an ASP.NET Core .NET 10 API to Gregale?',
        answer:
          'Yes, deploy a Linux Dockerfile with the .NET runtime in the image. This guide uses the container path, not a native .NET builder.',
      },
      {
        question: 'What port should ASP.NET Core listen on in Docker?',
        answer:
          'Bind Kestrel to 0.0.0.0 and read the PORT environment variable from the host. This sample falls back to 8080 when PORT is unset.',
      },
      {
        question: 'How do you verify a private deployment without making it public?',
        answer:
          'Use gregale release verify with the exact deployment UUID and your application path. It runs an authenticated GET and does not verify public access.',
      },
    ],
  },
  {
    slug: 'deploy-fastapi-backend-nextjs-vercel',
    title: 'Deploy a FastAPI backend for a Next.js frontend on Vercel',
    summary:
      'Keep Next.js on Vercel, deploy the FastAPI API separately, configure exact CORS origins, and verify the live browser request.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Do I need to move my Next.js frontend?',
        answer: 'No. Keep the Vercel project and point it at the deployed FastAPI HTTPS URL.',
      },
      {
        question: 'Does CORS protect private data?',
        answer:
          'No. Use authentication and authorization separately. The demo only returns a public, fixed message.',
      },
    ],
  },
  {
    slug: 'connect-vercel-preview-to-backend-pr',
    title: 'How to connect a Vercel preview to the right backend PR',
    summary:
      'Pair a Next.js preview on Vercel with the same GitHub PR and commit on Gregale, and reject stale or missing FastAPI previews before writing test data.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'How do I set a different backend URL for each Vercel preview?',
        answer:
          'In a GitHub-connected monorepo, a server-side Next.js route can build the Gregale preview URL from the deployment’s pull request number and a fixed backend app slug. Verify the serving commit before a write.',
      },
      {
        question: 'Does a Vercel preview automatically get a separate backend database?',
        answer:
          'No. A separate frontend or backend URL does not isolate data. Use an independently configured test datastore and test credentials, or a disposable fixture that never touches an external database.',
      },
    ],
  },
  {
    slug: 'migrate-val-town-mcp-server-to-gregale',
    title: 'Migrate a Val Town MCP server to Gregale without breaking existing clients',
    summary:
      'Move a public Streamable HTTP MCP endpoint off Val Town, compare tool schemas and results with two client versions, then switch callers.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'When does Val Town stop letting me edit redirects?',
        answer:
          'December 10, 2026. Hosted execution ends January 10, 2027. Verify direct client calls before you turn on a redirect; a redirect immediately stops traffic to the original val.',
      },
      {
        question: 'Will existing MCP clients follow a cross-origin redirect?',
        answer:
          'Not necessarily. Update the URL in the client configuration when you can. If you need a redirect, test the actual client against a disposable Val Town endpoint first.',
      },
    ],
  },
  {
    slug: 'migrate-val-town-http-to-gregale',
    title: 'Migrate a Val Town HTTP endpoint to Gregale with Bun and Hono',
    summary:
      'Move a stateless HTTP val to Bun and Hono, compare real HTTP responses, and point callers directly at the new URL.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Can I migrate Val Town SQLite with this guide?',
        answer:
          'No. This guide is limited to a public, stateless HTTP endpoint. SQLite, blobs, email and cron have separate migration requirements.',
      },
      {
        question: 'Can callers just follow the old URL?',
        answer:
          'Update webhook callers directly when possible. Not all webhook senders follow redirects.',
      },
    ],
  },
  {
    slug: 'fix-vercel-function-payload-too-large',
    title: 'How to fix Vercel 413 FUNCTION_PAYLOAD_TOO_LARGE on file uploads',
    summary:
      'Send large files directly to private storage. Use Vercel Blob for storage-only uploads, or keep Next.js on Vercel and verify the file on Gregale.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'What is the Vercel Function upload limit?',
        answer:
          'The default request limit is 4.5 MB. Eligible Node.js, Python and Bun Functions with Fluid Compute and Performance (4 GB) memory can opt in to a 20 MiB public beta.',
      },
      {
        question: 'How do I upload a file larger than the Vercel Function limit?',
        answer:
          'Upload directly from the browser to storage with a scoped upload capability. Use Vercel Blob client uploads if you only need to store the file.',
      },
      {
        question: 'Can I keep Next.js on Vercel when a file needs custom processing?',
        answer:
          'Yes. Keep Next.js as the frontend, upload directly to a private bucket, and send a small intent or object reference to a separate worker that verifies and processes the stored object.',
      },
    ],
  },
  {
    slug: 'vercel-function-timeout-limit',
    title: 'Vercel function timeout: the limit on each plan, and how to run longer work',
    summary:
      'Vercel Functions run up to 300 s on Hobby and 800 s on Pro (1,800 s in beta). How to raise maxDuration, and where to run work that needs longer.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-02',
    faq: [
      {
        question: 'What is the Vercel function timeout?',
        answer:
          'With fluid compute, the default is 300 seconds on every plan. Hobby cannot go higher. Pro and Enterprise can set up to 800 seconds, or up to 1,800 seconds per function in a beta.',
      },
      {
        question: 'How do I increase the Vercel function timeout?',
        answer:
          'Export maxDuration from a Next.js App Router route file, set functions.<path>.maxDuration in vercel.json for other runtimes, or change Default Max Duration in the project’s Functions settings. Check the result with vercel inspect <deployment-url> --json.',
      },
      {
        question: 'Why do some guides say the Vercel timeout is 10 seconds?',
        answer:
          'They quote limits from before fluid compute became the default for new projects on April 23, 2025. Vercel’s current docs list a 300-second default on every plan.',
      },
      {
        question: 'What should I do when a task takes longer than Vercel allows?',
        answer:
          'Answer the request with 202 and a job ID, and run the work outside the request: in Vercel Workflows, or in a queue worker or job on another platform. Gregale jobs run up to 30 minutes on Pro and 1 hour on Scale.',
      },
    ],
  },
  {
    slug: 'aws-lambda-timeout-limit',
    title:
      'AWS Lambda timeout: the limit is now 30 minutes, and what to do when a job needs longer',
    summary:
      'AWS raised the Lambda timeout from 15 to 30 minutes on November 19, 2026. The limits, why calls still stop at 29 s, and options past 30 minutes.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-02',
    faq: [
      {
        question: 'What is the maximum AWS Lambda timeout?',
        answer:
          '1,800 seconds (30 minutes) per invocation, since November 19, 2026. It was 900 seconds (15 minutes) before. The default is 3 seconds.',
      },
      {
        question: 'Why does my Lambda behind API Gateway time out after 29 seconds?',
        answer:
          'API Gateway stops waiting before the function does: REST APIs wait 29 seconds by default and HTTP APIs at most 30. The function keeps running, and is billed, until it returns or reaches its own timeout.',
      },
      {
        question: 'How do I increase the Lambda timeout?',
        answer:
          'Set it in seconds with aws lambda update-function-configuration --timeout, the Timeout property in SAM or CloudFormation, or the function’s general configuration in the console, up to 1,800 seconds.',
      },
      {
        question: 'What if a job needs more than 30 minutes?',
        answer:
          'Use Lambda durable functions, which can run for up to a year, chain invocations with Step Functions, split the input over a queue, or run it as a container, for example on Lambda MicroVMs, which run for up to 8 hours.',
      },
    ],
  },
  {
    slug: 'is-heroku-free',
    title: 'Is Heroku free in 2026? What the cheapest plans cost, and free alternatives',
    summary:
      'Heroku has had no free plan since November 2022. What Eco, Basic and the smallest Postgres cost, the student credits, and free hosts to use instead.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-02',
    faq: [
      {
        question: 'Is Heroku free?',
        answer:
          'No. Heroku ended its free dynos and free databases on November 28, 2022. The cheapest plan is Eco: $5 a month for 1,000 dyno hours shared across your apps, which sleep after 30 minutes without traffic.',
      },
      {
        question: 'What is the cheapest way to run an app with a database on Heroku?',
        answer:
          'An Eco dyno ($5) plus Heroku Postgres Essential-0 ($5) is $10 a month, with the app sleeping when idle. A Basic dyno ($7) that stays up plus Essential-0 is $12.',
      },
      {
        question: 'Can students use Heroku for free?',
        answer:
          'GitHub Student Developer Pack members aged 18 or older get Heroku credits worth $13 a month for 24 months. A card is required, and usage beyond the credit is charged to it.',
      },
    ],
  },
  {
    slug: 'why-is-replit-so-expensive',
    title: 'Why is Replit so expensive? Where the money goes, and how to spend less',
    summary:
      'Most of a Replit bill is Agent work, not hosting. What Core and Pro include, how effort-based pricing and the database bill, and how to spend less.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Why is Replit so expensive?',
        answer:
          'Mostly because of AI work. Paid Agent requests in Power and Max mode are billed by effort, one checkpoint per request, planning included, and Core’s $20 of monthly credits also has to cover hosting, data transfer and the production database. Past the credits, usage is billed to your card unless you set a limit.',
      },
      {
        question: 'Is Replit free?',
        answer:
          'Not for new accounts. Since November 2026 the free Starter plan is closed to new builders, who can try Replit Core free for 3 days. Core and Pro include Free Mode, which costs nothing within an allowance that refreshes every five hours.',
      },
      {
        question: 'How much does Replit Core cost?',
        answer:
          '$20 a month, or $18 a month billed yearly, including $20 of monthly credits that don’t roll over. Replit Pro is $100 a month, or $90 billed yearly, with credits that roll over for two months.',
      },
      {
        question: 'How much does it cost to host an app on Replit?',
        answer:
          'Since August 1, 2026, Autoscale bills $0.60 per million compute units and $0.40 per million requests, and goes idle after 15 minutes without traffic. A Reserved VM starts at $15 a month. A production PostgreSQL database costs $0.16 per compute hour while active, plus $0.35 per GiB a month.',
      },
    ],
  },
  {
    slug: 'does-vercel-have-cold-starts',
    title: 'Does Vercel have cold starts? When they still happen, and how to reduce them',
    summary:
      'Yes, but Fluid compute makes them rarer. When Vercel functions still start cold, on Hobby, in previews and after archiving, and how to cut startup time.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Does Vercel have cold starts?',
        answer:
          'Yes. Vercel Functions scale to zero, so a request that finds no running instance waits for one to start. Fluid compute makes this rarer by sharing running instances, caching compiled code in production and, on paid plans, keeping production instances warm.',
      },
      {
        question: 'Does Vercel’s free Hobby plan have cold starts?',
        answer:
          'Yes, more often than paid plans. Vercel keeps production instances warm only on paid plans, and Hobby cron jobs run at most once a day, so a function with little traffic on Hobby usually starts cold.',
      },
      {
        question: 'How long is a Vercel cold start?',
        answer:
          'Vercel doesn’t publish a typical time. It depends mostly on the size of the function and its dependencies, which can take seconds or more to load. A function archived after two weeks without calls adds at least another second.',
      },
      {
        question: 'How do I reduce cold starts on Vercel?',
        answer:
          'Confirm in Observability that startup is the cause, then turn on Fluid compute for projects created before April 23, 2025, run functions in your database’s region, trim dependencies, cache responses with Cache-Control, and keep Next.js up to date.',
      },
    ],
  },
  {
    slug: 'cloud-run-timeout-limit',
    title: 'Cloud Run timeout limits and how to fix HTTP 504 errors',
    summary:
      'Cloud Run requests default to 5 minutes and max out at 60. Find which timeout fired, change it with gcloud, or move longer work to a job.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'What is the maximum timeout for Cloud Run?',
        answer:
          'A Cloud Run service request can run for up to 60 minutes (3,600 seconds); the default is 5 minutes. A Cloud Run job task can run for up to 168 hours (7 days), or 12 hours with GPUs.',
      },
      {
        question: 'How do I increase the Cloud Run timeout?',
        answer:
          'Run gcloud run services update SERVICE --timeout=3600, pass --timeout to gcloud run deploy, set timeoutSeconds in the service YAML, or change Request timeout in the console. Check whether the client, proxy or application server has a shorter limit before changing the service.',
      },
      {
        question: 'Do WebSockets time out on Cloud Run?',
        answer:
          'Yes. A WebSocket connection is a request, so it closes at the service’s request timeout: 5 minutes by default and 60 minutes at most. Clients need to reconnect, and the instance is billed as active while any connection is open.',
      },
      {
        question: 'What happens when a Cloud Run request times out?',
        answer:
          'Cloud Run closes the connection and returns HTTP 504. The container keeps running and may go on working on the request, so a handler should track the time it has left and stop cleanly.',
      },
    ],
  },
  {
    slug: '502-bad-gateway',
    title: '502 Bad Gateway: what it means and how to fix it',
    summary:
      'A 502 Bad Gateway means a proxy got no valid response from your app: it refused, crashed or closed the connection. How to find the cause and fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does 502 Bad Gateway mean?',
        answer:
          'A server in front of the app, such as a proxy, load balancer or CDN, tried to get a response from the app and got a broken one or none at all: the connection was refused or closed, the app crashed, or the response was malformed.',
      },
      {
        question: 'How do I fix a 502 Bad Gateway?',
        answer:
          'Find which hop returned it and read that hop’s error log. Then fix the cause: start the app or correct its port and address, stop it crashing, keep idle connections open longer than the proxy does, or shrink oversized headers.',
      },
      {
        question: 'Why do I get intermittent 502 errors?',
        answer:
          'Most often the app server closes idle keep-alive connections before the proxy does, so a reused connection fails. Set the app’s keep-alive timeout longer than the proxy’s idle timeout, which is 60 seconds by default on an AWS load balancer.',
      },
      {
        question: 'What is the difference between 502 and 504?',
        answer:
          'A 502 means the proxy got a broken response or none, usually quickly. A 504 means the proxy waited for the app and gave up when its time limit ran out.',
      },
      {
        question: 'What is the difference between Cloudflare 502 and 521?',
        answer:
          'A 521 means your server refused Cloudflare’s connection. A Cloudflare 502 means Cloudflare couldn’t reach your server, or your server returned 502 itself.',
      },
      {
        question: 'Is a 502 error my fault as a visitor?',
        answer:
          'No. A 502 is a problem between the site’s own servers, not your browser or connection. Reloading later may work; if it keeps happening, the site’s owner has to fix it.',
      },
    ],
  },
  {
    slug: '503-service-unavailable',
    title: '503 Service Unavailable: what it means and how to fix it',
    summary:
      'A 503 means the server can’t handle the request right now: overload, maintenance, no healthy backend or a rate limit. How to find the cause and retry safely.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 503 Service Unavailable mean?',
        answer:
          'The server can’t handle the request right now but expects to later: it is overloaded, in maintenance, has no healthy app behind it, is rate-limiting, or is reporting a platform error.',
      },
      {
        question: 'How do I fix a 503 error?',
        answer:
          'Find which layer sent it, then check instance health and health checks, capacity limits such as maximum instances, and recent deploys. If a rate limiter sends it, make it answer 429 instead.',
      },
      {
        question: 'Is a 503 error temporary?',
        answer:
          'By definition, yes. Clients should retry after the Retry-After delay or with exponential backoff. A 503 that lasts means the service has no healthy capacity and needs a fix.',
      },
      {
        question: 'What is the difference between 503 and 502?',
        answer:
          'A 502 means a proxy got an invalid response from the app. A 503 means the server or proxy couldn’t serve the request at all right now, for example because no healthy instance was available.',
      },
      {
        question: 'Does a 503 error hurt SEO?',
        answer:
          'Not a short one: Google treats 5xx errors as temporary, slows its crawling and keeps indexed pages. If the errors persist, those pages are eventually dropped from the index.',
      },
      {
        question: 'Should rate limiting return 503 or 429?',
        answer:
          '429, which tells the client that its own request rate is the problem. nginx’s limit_req and limit_conn answer 503 by default; set limit_req_status and limit_conn_status to 429.',
      },
    ],
  },
  {
    slug: 'http-status-codes',
    title: 'HTTP status codes: list, meanings and common fixes',
    summary:
      'Every HTTP status code you meet in web apps and APIs: what 2xx, 3xx, 4xx and 5xx mean, which code to send, which errors to retry, and fix guides.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What are HTTP status codes?',
        answer:
          'Three-digit numbers at the start of every HTTP response that say how the request went. 2xx means success, 3xx redirection, 4xx a problem with the request, and 5xx a server failure.',
      },
      {
        question: 'What is the difference between 4xx and 5xx errors?',
        answer:
          'A 4xx means the request has a problem the client must fix, such as bad input, missing credentials or a rate limit. A 5xx means the server failed to handle a valid request.',
      },
      {
        question: 'Which HTTP errors should a client retry?',
        answer:
          'Retry 408, 429 after its Retry-After, 502, 503 and 504 with exponential backoff, and only for requests that are safe to repeat. Don’t retry 400, 403, 404, 409, 413 or 422 without changing the request.',
      },
      {
        question: 'What status code should an API return for a validation error?',
        answer:
          '400 Bad Request for malformed input such as invalid JSON, and 422 Unprocessable Content, or 400, for well-formed input that fails validation. Put a stable error code in the body.',
      },
      {
        question: 'What is the difference between 301 and 308?',
        answer:
          'Both are permanent redirects. With 301 a browser may change a POST to a GET; with 308 the method and body must stay the same. 302 and 307 are the temporary pair.',
      },
      {
        question: 'What is a 499 status code?',
        answer:
          'nginx logs 499 when the client closed the connection before nginx answered. It is not a standard code and is never sent to the client.',
      },
    ],
  },
  {
    slug: '500-internal-server-error',
    title: '500 Internal Server Error: what it means and how to fix it',
    summary:
      'A 500 means your app hit an error it didn’t handle, usually an uncaught exception. How to find the failed request in the logs and fix the cause.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does 500 Internal Server Error mean?',
        answer:
          'The server hit a condition it didn’t handle and couldn’t finish the request. Usually the app threw an exception that nothing caught, so the framework sent a generic 500.',
      },
      {
        question: 'How do I fix a 500 Internal Server Error?',
        answer:
          'Find the failed request in the app’s logs by its request ID and read the error or stack trace logged with it. Then fix the code or configuration it points to, or roll back if a deploy caused it.',
      },
      {
        question: 'What causes a 500 error?',
        answer:
          'An unhandled exception, missing or wrong configuration such as an environment variable, a failed database or API call, a bad deploy, or on Apache a broken .htaccess file or a PHP fatal error.',
      },
      {
        question: 'What is the difference between 500 and 502?',
        answer:
          'A 500 comes from the app itself: it failed while handling the request. A 502 comes from a proxy in front of the app that got no valid response from it.',
      },
      {
        question: 'Should a client retry a 500 error?',
        answer:
          'Only if the request is safe to repeat, such as a GET or a write with an idempotency key, and with backoff. A write may have partly run before it failed.',
      },
      {
        question: 'Is a 500 error my fault as a visitor?',
        answer:
          'No. A 500 is a problem in the site’s own code or configuration. Reloading later may work; if it keeps happening, the site’s owner has to fix it.',
      },
    ],
  },
  {
    slug: '403-forbidden',
    title: '403 Forbidden: what it means and how to fix it',
    summary:
      'A 403 means the server refuses the request: missing permission, file permissions, a firewall, IP or country block, or CSRF. How to find the cause and fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 403 Forbidden mean?',
        answer:
          'The server understood the request and refuses to serve it. Signing in again won’t help: the credentials lack permission, or a rule such as an IP, country or firewall block refuses the client.',
      },
      {
        question: 'How do I fix a 403 Forbidden error?',
        answer:
          'Find which layer sent it, then check that layer: file permissions or a missing index file on nginx or Apache, a WAF or IP rule, the role or scope of the credentials, or a CSRF token.',
      },
      {
        question: 'Why does nginx return 403 Forbidden?',
        answer:
          'Usually because the directory has no index file and listing is off, or the nginx worker can’t read the file or a parent directory. The error log names which.',
      },
      {
        question: 'What is the difference between 401 and 403?',
        answer:
          '401 means no valid credentials were sent, so signing in may help. 403 means the request is refused even with credentials: they don’t allow it, or the client is blocked.',
      },
      {
        question: 'Why does S3 return 403 for a file that doesn’t exist?',
        answer:
          'When the caller lacks s3:ListBucket on the bucket, S3 answers a missing object with 403 Access Denied rather than 404, so it doesn’t reveal which keys exist.',
      },
      {
        question: 'How do I fix 403 Forbidden as a visitor?',
        answer:
          'Try without a VPN, proxy or browser extension, and clear the site’s cookies. If it still happens, the site is refusing you on purpose or is misconfigured, and only its owner can fix it.',
      },
    ],
  },
  {
    slug: '401-vs-403',
    title: '401 vs 403: Unauthorized vs Forbidden, and which to send',
    summary:
      '401 means no valid credentials; 403 means valid credentials without permission, or a blocked client. Which one an API should send, and how clients react.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is the difference between 401 and 403?',
        answer:
          '401 Unauthorized means the request had no valid credentials, so the client should sign in or refresh its token. 403 Forbidden means the server knows who is asking and refuses the action.',
      },
      {
        question: 'Should an expired token return 401 or 403?',
        answer:
          '401. The credentials are no longer valid, and 401 tells the client to refresh the token or sign in again. RFC 6750 uses 401 with error="invalid_token" for this.',
      },
      {
        question: 'When should an API return 403?',
        answer:
          'When the credentials are valid but don’t allow the action, such as a missing role or scope, or when the request is blocked by an IP, country or firewall rule.',
      },
      {
        question: 'Does a 401 response need a WWW-Authenticate header?',
        answer:
          'Yes. RFC 9110 requires a 401 response to include WWW-Authenticate, naming how to authenticate, for example Bearer.',
      },
      {
        question: 'Should I return 403 or 404 for another user’s resource?',
        answer:
          'Either is valid. 404 hides that the resource exists, which is often safer; 403 is clearer when users can know it exists but may not open it.',
      },
      {
        question: 'Should a client log the user out on a 403?',
        answer:
          'No. A 403 means the user is signed in but lacks access. Show that they don’t have permission. Only a 401 that a token refresh can’t fix means signing in again.',
      },
    ],
  },
  {
    slug: '429-too-many-requests',
    title: '429 Too Many Requests: what it means and how to fix it',
    summary:
      'A 429 means you hit a rate limit. How to read Retry-After and rate-limit headers, retry with backoff, send fewer requests, and send 429 from your own API.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 429 Too Many Requests mean?',
        answer:
          'You sent more requests than the server allows in a period of time: you hit a rate limit. The same request will work later.',
      },
      {
        question: 'How do I fix a 429 error?',
        answer:
          'Wait as long as the Retry-After header says, then send requests more slowly: back off exponentially with jitter, cap concurrency, cache responses and batch requests.',
      },
      {
        question: 'How long should I wait after a 429?',
        answer:
          'As long as the Retry-After header says, in seconds or until the date it gives. Without it, back off exponentially, for example 0.5, 1, 2 and 4 seconds, with random jitter.',
      },
      {
        question: 'What does "exceeded retry limit, last status: 429" mean?',
        answer:
          'The client already retried the rate-limited request several times and gave up. Retrying more won’t help: send fewer requests or wait for the limit to reset.',
      },
      {
        question: 'What is the difference between 429 and 503?',
        answer:
          '429 means this client is sending too much and should slow down. 503 means the server can’t take requests right now, whoever sends them.',
      },
      {
        question: 'Should my API return 429 or 503 for rate limiting?',
        answer:
          '429, with a Retry-After header. nginx’s limit_req answers 503 by default; set limit_req_status 429.',
      },
    ],
  },
  {
    slug: '413-request-entity-too-large',
    title: '413 Request Entity Too Large: causes and fixes',
    summary:
      'A 413 means the request body is over a size limit on the way: CDN, nginx, platform or framework. Each hop’s default limit and how to raise it or avoid it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 413 Request Entity Too Large mean?',
        answer:
          'The request body is bigger than a server on the way will accept: the CDN, the reverse proxy, the platform or the app’s framework. RFC 9110 now calls the status Content Too Large.',
      },
      {
        question: 'How do I fix 413 Request Entity Too Large in nginx?',
        answer:
          'Raise client_max_body_size, which defaults to 1 MB, in the http, server or location block that handles the upload, for example client_max_body_size 50m, then reload nginx.',
      },
      {
        question: 'How do I fix "request entity too large" in Express?',
        answer:
          'Pass a limit to the body parser, for example express.json({ limit: "5mb" }); the default is 100 KB. For file uploads, use a streaming multipart parser instead.',
      },
      {
        question: 'What is the maximum upload size on Cloudflare?',
        answer:
          '100 MB on the Free and Pro plans and 200 MB on Business, with larger limits on Enterprise. Bigger requests get 413 from Cloudflare before they reach your server.',
      },
      {
        question: 'How do I upload files larger than the limit?',
        answer:
          'Upload them straight to object storage with a short-lived signed URL from your API, using multipart uploads for very large files, so the file never passes through your app.',
      },
      {
        question: 'What is the difference between 413 and 414?',
        answer:
          '413 means the request body is too large. 414 URI Too Long means the URL itself is too long, often from a large query string; send that data in the body instead.',
      },
    ],
  },
  {
    slug: '400-bad-request',
    title: '400 Bad Request: what it means and how to fix it',
    summary:
      'A 400 means the request itself is wrong: invalid JSON, a cookie or header that’s too large, plain HTTP to an HTTPS port, a host the app rejects. How to fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 400 Bad Request mean?',
        answer:
          'The server won’t process the request because something in it is wrong, such as invalid JSON, a malformed header, a cookie that’s too large or a badly encoded URL. Sending it again unchanged fails the same way.',
      },
      {
        question: 'How do I fix a 400 Bad Request error?',
        answer:
          'Read the response body, which usually names the field or rule that failed, then fix the request. Compare it with a request that works using curl -v, changing one thing at a time.',
      },
      {
        question: 'Why does nginx say Request Header Or Cookie Too Large?',
        answer:
          'A request header, usually the Cookie header, is longer than nginx’s header buffer, 8 KB by default. Clear the site’s cookies, keep cookies small, or raise large_client_header_buffers.',
      },
      {
        question: 'What is the difference between 400 and 422?',
        answer:
          '400 means the request is malformed or can’t be parsed. 422 means it parses but the values fail validation. Many APIs use 400 for both.',
      },
      {
        question: 'Why does Django return Bad Request (400)?',
        answer:
          'Usually because the Host header isn’t in ALLOWED_HOSTS. Django raises SuspiciousOperation and answers 400. Add the domain, including any custom domain, to ALLOWED_HOSTS.',
      },
    ],
  },
  {
    slug: '404-not-found',
    title: '404 Not Found: what it means and how to fix it',
    summary:
      'A 404 means nothing is at that URL: a moved page, a single-page app route on reload, a case or slash mismatch, a missing file or route. How to fix each.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 404 Not Found mean?',
        answer:
          'The server has nothing at that URL, or won’t say whether it does. It doesn’t tell whether the page is gone for good; 410 Gone is for pages removed permanently.',
      },
      {
        question: 'Why does my React or Vue app return 404 on refresh?',
        answer:
          'The browser asks the server for the route’s path, and the server has no such file. Send unknown paths to index.html, for example with try_files $uri $uri/ /index.html in nginx.',
      },
      {
        question: 'How do I fix 404 errors after moving pages?',
        answer:
          'Redirect each old URL to its new one with a 301, so links, bookmarks and search results keep working and the old page’s ranking moves to the new URL.',
      },
      {
        question: 'Do 404 errors hurt SEO?',
        answer:
          'Google’s guidance is that 404s for pages that no longer exist are normal and don’t harm a site. Google drops those URLs from its index. A page that should exist needs fixing or a redirect.',
      },
      {
        question: 'What is the difference between 404 and 410?',
        answer:
          '404 says nothing is here now. 410 Gone says it existed and was removed for good. Both tell search engines not to index the URL.',
      },
    ],
  },
  {
    slug: '405-method-not-allowed',
    title: '405 Method Not Allowed: what it means and how to fix it',
    summary:
      'A 405 means the URL exists but not for that HTTP method. Read the Allow header, then check the route, redirects that turn POST into GET, and CORS preflights.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 405 Method Not Allowed mean?',
        answer:
          'The URL exists but doesn’t accept the HTTP method you used, such as a POST to a GET-only route. The server must list the methods it accepts in the Allow header.',
      },
      {
        question: 'How do I fix a 405 error?',
        answer:
          'Read the Allow header and send one of the methods it lists, or add the method to the route. If you sent a POST and the server saw a GET, a redirect changed it.',
      },
      {
        question: 'Why does a POST become a GET and return 405?',
        answer:
          'Browsers and many clients follow a 301 or 302 redirect with GET. A POST to http:// redirected to https://, or to a URL without its trailing slash, arrives as a GET. Post to the final URL, or redirect with 307 or 308.',
      },
      {
        question: 'Why does nginx return 405 Not Allowed?',
        answer:
          'nginx serves static files only for GET and HEAD, and answers a POST to a static file with 405. Send the request to the app, or proxy that path to it.',
      },
      {
        question: 'Why does Express return 404 instead of 405?',
        answer:
          'Express doesn’t send 405. A known path with an unhandled method falls through to its 404 page, Cannot POST /path.',
      },
    ],
  },
  {
    slug: '422-unprocessable-entity',
    title: '422 Unprocessable Entity: what it means and how to fix it',
    summary:
      'A 422 means the request parsed but its data fails validation: a missing field, a wrong type, a value out of range. How to read FastAPI and Laravel 422 errors.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does 422 Unprocessable Entity mean?',
        answer:
          'The server could read the request, but the data in it fails validation, such as a missing field or a value of the wrong type. RFC 9110 now calls it 422 Unprocessable Content.',
      },
      {
        question: 'How do I fix a 422 error?',
        answer:
          'Read the response body: it names the field and what’s wrong. Change the request to match the API’s schema; sending it again unchanged fails the same way.',
      },
      {
        question: 'Why does FastAPI return 422?',
        answer:
          'FastAPI answers every request that fails Pydantic validation with 422. Each item in the detail list has a loc that names where the bad value is, such as body and quantity, and a msg.',
      },
      {
        question: 'What is the difference between 400 and 422?',
        answer:
          '400 means the request is malformed or can’t be parsed, like invalid JSON. 422 means it parses but its values fail validation. Many APIs use 400 for both.',
      },
      {
        question: 'Should a client retry a 422?',
        answer: 'No. A 422 needs a different request, not a later one.',
      },
    ],
  },
  {
    slug: '499-client-closed-request',
    title: '499 Client Closed Request: what it means and how to fix it',
    summary:
      'nginx logs 499 when the client closed the connection before the server answered. Find who gave up, usually a timeout in front of a slow response, and fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does status 499 mean?',
        answer:
          'nginx logs 499 when the client closed the connection before nginx sent a response. It isn’t a standard HTTP status, and no client ever receives it.',
      },
      {
        question: 'Is 499 a client or a server error?',
        answer:
          'The client closed the connection, but the reason is often the server: a response slow enough that a browser, load balancer or other client gave up.',
      },
      {
        question: 'How do I fix 499 errors in nginx?',
        answer:
          'Log $request_time to see how long clients waited. If the 499s share one duration, that’s the timeout of something in front. Make the response faster, move long work to a background job, or raise that timeout.',
      },
      {
        question: 'What does proxy_ignore_client_abort do?',
        answer:
          'With proxy_ignore_client_abort on, nginx keeps the connection to the app open after the client leaves, so the app can finish the request. By default nginx closes it.',
      },
      {
        question: 'What is the AWS load balancer equivalent of 499?',
        answer:
          'An AWS Application Load Balancer logs 460 when the client closed the connection before the load balancer’s idle timeout ran out.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-520',
    title: 'Cloudflare error 520: unknown error, and how to fix it',
    summary:
      'Cloudflare shows 520 when the origin sends an empty, malformed or unexpected response: a crash, headers over 128 KB, broken HTTP/2. How to find the cause.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does Cloudflare error 520 mean?',
        answer:
          'Your origin server answered Cloudflare with something it couldn’t use: an empty response, a connection closed before the headers, or headers larger than Cloudflare accepts.',
      },
      {
        question: 'How do I fix Cloudflare error 520?',
        answer:
          'Check the origin’s error logs at the time of the error for a crash, then request the origin directly with curl --resolve to see what it returns. Cloudflare also lists oversized headers and broken HTTP/2 setups as causes.',
      },
      {
        question: 'Can too many cookies cause a 520?',
        answer:
          'Yes. Cloudflare returns 520 when the response headers exceed 128 KB, which is often caused by too many or too-large cookies.',
      },
      {
        question: 'Can a visitor fix a 520 error?',
        answer:
          'No. It’s about the connection between Cloudflare and the site’s server, so only the site’s owner or host can fix it.',
      },
      {
        question: 'What is the difference between 520 and 521?',
        answer:
          '520 means the origin answered with something unusable. 521 means the origin refused the connection.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-521',
    title: 'Cloudflare error 521: web server is down, how to fix it',
    summary:
      'Cloudflare shows 521 when the origin refuses its connection: a stopped web server, a port that doesn’t match the SSL mode, or a firewall rejecting Cloudflare.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does Cloudflare error 521 mean?',
        answer:
          'Your origin server refused Cloudflare’s connection: nothing listens on the port Cloudflare uses, or a firewall rejects Cloudflare’s IP addresses.',
      },
      {
        question: 'How do I fix Cloudflare error 521?',
        answer:
          'Start the web server and check it listens on port 80 for Flexible SSL or 443 for Full and Full (strict). Then allow all of Cloudflare’s IP ranges in every firewall in front of the server.',
      },
      {
        question: 'Can fail2ban cause Cloudflare errors?',
        answer:
          'Yes. Behind Cloudflare, every visitor reaches your server from Cloudflare’s IP addresses, so a tool that bans by IP can ban Cloudflare itself: a 521 if the ban rejects connections, a 522 if it drops them.',
      },
      {
        question: 'What is the difference between 521 and 522?',
        answer:
          '521 means the origin refused the connection. 522 means it didn’t answer in time. A firewall that rejects packets gives a 521; one that drops them gives a 522.',
      },
      {
        question: 'Can a visitor fix a 521 error?',
        answer:
          'No. Only the site’s owner or host can, by bringing the web server back or unblocking Cloudflare.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-522',
    title: 'Cloudflare error 522: connection timed out, how to fix it',
    summary:
      'Cloudflare shows 522 when the origin doesn’t complete a connection in time: a firewall dropping Cloudflare’s traffic, an overloaded server or a wrong origin IP.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does Cloudflare error 522 mean?',
        answer:
          'Cloudflare couldn’t complete a connection to your origin: no answer to its connection attempt within 19 seconds, or no data within 90 seconds after connecting.',
      },
      {
        question: 'How do I fix Cloudflare error 522?',
        answer:
          'Allow all of Cloudflare’s IP ranges at the origin, check that the DNS record points at the server’s current IP, and check the server isn’t overloaded.',
      },
      {
        question: 'What is the most common cause of a 522?',
        answer:
          'Cloudflare names a firewall at the origin that blocks or rate-limits Cloudflare’s IP addresses as the most common cause.',
      },
      {
        question: 'What is the difference between 522 and 524?',
        answer:
          '522 means the connection itself didn’t complete. 524 means it connected but the response didn’t start within Cloudflare’s 125 seconds.',
      },
      {
        question: 'Can a visitor fix a 522 error?',
        answer:
          'No. It’s about the connection between Cloudflare and the site’s server, so only the site’s owner or host can fix it.',
      },
    ],
  },
  {
    slug: 'err-connection-refused',
    title: 'ERR_CONNECTION_REFUSED: what it means and how to fix it',
    summary:
      'Chrome shows ERR_CONNECTION_REFUSED when nothing accepts the connection: a stopped server, one bound to 127.0.0.1, the wrong port, or a rejecting firewall.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does ERR_CONNECTION_REFUSED mean?',
        answer:
          'The browser reached the server’s address, but nothing there accepted a connection on that port: no program listening, a server bound to 127.0.0.1 only, or a firewall rejecting the connection.',
      },
      {
        question: 'How do I fix ERR_CONNECTION_REFUSED on localhost?',
        answer:
          'Check the server is running and listening on the port you open (ss -ltnp shows it). Use http:// for a plain development server, since https:// connects to port 443.',
      },
      {
        question: 'Why can I connect from the server but not from outside?',
        answer:
          'The server listens on 127.0.0.1, which only accepts local connections. Bind it to 0.0.0.0, or check for a firewall rule that rejects outside connections.',
      },
      {
        question: 'What is the difference between connection refused and timed out?',
        answer:
          'Refused means the address answered and turned the connection down. Timed out means nothing answered at all, usually a firewall dropping packets or a wrong IP address.',
      },
      {
        question: 'Can a visitor fix ERR_CONNECTION_REFUSED?',
        answer:
          'Only by checking the URL and turning off a VPN or proxy. If the server isn’t listening, only its owner can fix it.',
      },
    ],
  },
  {
    slug: 'err-ssl-protocol-error',
    title: 'ERR_SSL_PROTOCOL_ERROR: what causes it and how to fix it',
    summary:
      'ERR_SSL_PROTOCOL_ERROR means the HTTPS handshake broke: https:// to a port that speaks plain HTTP, or a server with no certificate for the name.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_SSL_PROTOCOL_ERROR mean?',
        answer:
          'Chrome started an HTTPS handshake and the server broke it, either by answering with something that isn’t TLS or by aborting the handshake with an alert.',
      },
      {
        question: 'Why do I get ERR_SSL_PROTOCOL_ERROR on localhost?',
        answer:
          'The development server speaks plain HTTP and the browser asked for https://. Use http://, or delete the name’s HSTS entry at chrome://net-internals/#hsts if Chrome keeps upgrading it.',
      },
      {
        question: 'How do I find the cause of ERR_SSL_PROTOCOL_ERROR?',
        answer:
          'Run openssl s_client -connect host:443 -servername host. “wrong version number” means the port speaks plain HTTP; an internal-error alert with no certificate means the server has none for that name.',
      },
      {
        question: 'Can a new custom domain cause ERR_SSL_PROTOCOL_ERROR?',
        answer:
          'Yes. A platform that issues certificates on demand aborts the handshake until it can issue one, for example before the domain verifies or while DNS points elsewhere.',
      },
      {
        question: 'Is ERR_SSL_PROTOCOL_ERROR the same as ERR_SSL_VERSION_OR_CIPHER_MISMATCH?',
        answer:
          'No. Chrome shows the cipher mismatch error when the server only offers old TLS versions or ciphers; the protocol error is its catch-all for other handshake failures.',
      },
    ],
  },
  {
    slug: 'err-too-many-redirects',
    title: 'ERR_TOO_MANY_REDIRECTS: how to find and fix a redirect loop',
    summary:
      'ERR_TOO_MANY_REDIRECTS is a redirect loop: usually force-HTTPS behind a proxy the app doesn’t trust, or Cloudflare’s Flexible SSL. How to find and fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_TOO_MANY_REDIRECTS mean?',
        answer:
          'The page redirects in a loop, and the browser stopped following it. Chrome gives up after 20 redirects.',
      },
      {
        question: 'Why does forcing HTTPS cause a redirect loop?',
        answer:
          'Behind a proxy that ends TLS, the app receives plain HTTP. If it doesn’t trust the proxy’s X-Forwarded-Proto header, it redirects every request to HTTPS, forever.',
      },
      {
        question: 'How do I fix ERR_TOO_MANY_REDIRECTS with Cloudflare?',
        answer:
          'Set the SSL/TLS mode to Full (strict) with a valid certificate on the server, or remove the server’s own HTTPS redirect. Flexible mode talks to the server over HTTP, which a server redirect sends back to HTTPS.',
      },
      {
        question: 'How do I see the redirect chain?',
        answer:
          'Run curl -sIL --max-redirs 10 on the URL and read each Location header. The pattern of the hops points at the rule that loops.',
      },
      {
        question: 'Does clearing cookies fix ERR_TOO_MANY_REDIRECTS?',
        answer:
          'Only when a cookie causes the loop, such as a session cookie the browser refuses to keep. Otherwise the fix is on the server.',
      },
    ],
  },
  {
    slug: 'err-cert-common-name-invalid',
    title: 'NET::ERR_CERT_COMMON_NAME_INVALID: causes and how to fix it',
    summary:
      'Chrome shows NET::ERR_CERT_COMMON_NAME_INVALID when the certificate doesn’t list the name you visited: www vs apex, or DNS still pointing at another server.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does NET::ERR_CERT_COMMON_NAME_INVALID mean?',
        answer:
          'The server sent a valid certificate, but not for the name in the address bar: the name isn’t in the certificate’s Subject Alternative Name list.',
      },
      {
        question: 'Why does my site work without www but not with www?',
        answer:
          'The certificate covers one name and not the other. Add both names to the certificate, and redirect one to the other from a server that holds a certificate for both.',
      },
      {
        question: 'Does a wildcard certificate cover the bare domain?',
        answer:
          'No. *.example.com covers api.example.com, but not example.com itself and not names two levels down such as v2.api.example.com.',
      },
      {
        question: 'How do I see which names a certificate covers?',
        answer:
          'Pipe openssl s_client -connect host:443 -servername host into openssl x509 -noout -subject -ext subjectAltName, and compare the list with the name you visited.',
      },
      {
        question: 'Can DNS cause NET::ERR_CERT_COMMON_NAME_INVALID?',
        answer:
          'Yes. A record still pointing at an old host or at a platform without your domain reaches a server that answers with its own certificate.',
      },
    ],
  },
  {
    slug: 'econnrefused',
    title: 'ECONNREFUSED: connection refused, and how to fix it',
    summary:
      'ECONNREFUSED means nothing listens at that address and port: the service is down or still starting, on another host, or localhost means the container itself.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does ECONNREFUSED mean?',
        answer:
          'Your program tried to open a connection and the other side refused it at once: nothing was listening at that address and port, or a firewall rejected it.',
      },
      {
        question: 'Why do I get ECONNREFUSED 127.0.0.1 in Docker?',
        answer:
          'Inside a container, localhost is the container itself. Use the Compose service name, such as db:5432, or host.docker.internal for a service on the host.',
      },
      {
        question: 'What does ECONNREFUSED ::1 mean?',
        answer:
          'Node resolved localhost to the IPv6 address while the service listens on IPv4 only. Connect to 127.0.0.1, or make the service listen on both.',
      },
      {
        question: 'What is the difference between ECONNREFUSED and ETIMEDOUT?',
        answer:
          'ECONNREFUSED is an immediate refusal from a machine that answered. ETIMEDOUT means no answer at all, usually a firewall dropping packets or a wrong address.',
      },
      {
        question: 'How do I stop ECONNREFUSED when the database starts slowly?',
        answer:
          'Wait for the database’s health check before starting the app (depends_on with condition: service_healthy in Compose), and retry the first connection with a short backoff.',
      },
    ],
  },
  {
    slug: 'econnreset-socket-hang-up',
    title: 'ECONNRESET and socket hang up: causes and fixes',
    summary:
      'ECONNRESET and socket hang up mean the connection closed mid-request: a reused idle keep-alive socket, a proxy timeout, a crashed server or a stale pool.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ECONNRESET mean?',
        answer:
          'The other side closed the connection abruptly, with a reset, while your program was still using it.',
      },
      {
        question: 'What is socket hang up in Node.js?',
        answer:
          'An ECONNRESET from the http client: the connection closed before a response arrived. Node also reports a request your own code destroyed this way.',
      },
      {
        question: 'Why does ECONNRESET happen after the app was idle?',
        answer:
          'A keep-alive or pooled connection was closed by the server, a pooler or a firewall while idle, and the next request reused it. Keep client idle timeouts shorter than the server’s and retry idempotent requests once.',
      },
      {
        question: 'Why does ECONNRESET happen after exactly 30 or 60 seconds?',
        answer:
          'A proxy or load balancer timed the request out and closed the connection. Raise its timeout, or move slow work to a background job.',
      },
      {
        question: 'How do I stop ECONNRESET from database connection pools?',
        answer:
          'Set the pool’s idle timeout below the server’s, such as idleTimeoutMillis in node-postgres, and handle the pool’s error event so an idle client’s error doesn’t crash the process.',
      },
    ],
  },
  {
    slug: 'exit-code-137-oomkilled',
    title: 'Exit code 137 (OOMKilled): why the process was killed, and the fix',
    summary:
      'Exit code 137 means SIGKILL (128 + 9), usually from the out-of-memory killer. How to confirm it was memory, and fix it with more memory or less use.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does exit code 137 mean?',
        answer:
          'The process was killed with SIGKILL. Shells and container runtimes report death by signal N as 128 + N, and SIGKILL is 9.',
      },
      {
        question: 'Is exit code 137 always out of memory?',
        answer:
          'No, but usually. kill -9, docker kill and a stop that runs past its grace period send SIGKILL too. docker inspect’s State.OOMKilled or Kubernetes’ OOMKilled reason confirms memory.',
      },
      {
        question: 'What is the difference between exit codes 137 and 143?',
        answer:
          '137 is SIGKILL, which can’t be caught. 143 is SIGTERM, a normal stop request. A 137 after a stop request means the app ignored SIGTERM until it was killed.',
      },
      {
        question: 'How do I fix OOMKilled?',
        answer:
          'Raise the memory limit if the normal working set doesn’t fit, find what grows if memory climbs steadily, and cap runtime heaps below the limit, such as Node’s --max-old-space-size.',
      },
      {
        question: 'Why does the log show nothing before exit code 137?',
        answer:
          'SIGKILL can’t be caught, so the process gets no chance to log. Look at the kernel log or the orchestrator’s events instead.',
      },
    ],
  },
  {
    slug: 'javascript-heap-out-of-memory',
    title: 'JavaScript heap out of memory in Node.js: how to fix it',
    summary:
      'Node.js crashes with JavaScript heap out of memory when V8 hits its heap limit. Raise it with --max-old-space-size, or find the leak with heap snapshots.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does JavaScript heap out of memory mean?',
        answer:
          'V8 hit its heap limit: the program needed more memory for JavaScript objects than allowed, and garbage collection couldn’t free enough.',
      },
      {
        question: 'How do I increase the Node.js heap size?',
        answer:
          'Pass --max-old-space-size with a size in MiB, such as node --max-old-space-size=4096 server.js, or set NODE_OPTIONS=--max-old-space-size=4096 for npm scripts.',
      },
      {
        question: 'How much heap should I give Node?',
        answer:
          'Less than the memory the process really has. Node’s docs suggest 1536 MiB on a 2 GiB machine, leaving room for buffers and native memory.',
      },
      {
        question: 'Why does my build run out of JavaScript heap?',
        answer:
          'Bundlers and compilers hold large graphs in memory, and big projects outgrow the default. Raise the limit, or reduce the build’s parallelism if the machine is short of memory.',
      },
      {
        question: 'How do I find a memory leak in Node.js?',
        answer:
          'Run with --heapsnapshot-near-heap-limit=1 and open the snapshot in Chrome DevTools’ Memory tab; compare it with an earlier snapshot to see which objects keep growing.',
      },
    ],
  },
  {
    slug: 'no-space-left-on-device',
    title: 'No space left on device (ENOSPC): find what filled it and fix it',
    summary:
      'ENOSPC, no space left on device, means a filesystem ran out of space or inodes. Find what filled it with df and du, then clear logs, Docker data or open files.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does no space left on device mean?',
        answer:
          'A write failed because the filesystem had no free space left, or no free inodes, the entries that track each file.',
      },
      {
        question: 'Why does it say no space left when df shows free space?',
        answer:
          'The filesystem is out of inodes (check df -i), a deleted file is still held open by a process (lsof +L1), or the error is about inotify file watchers.',
      },
      {
        question: 'How do I free space used by Docker?',
        answer:
          'docker system df shows what Docker uses; docker builder prune and docker system prune remove build cache, stopped containers and dangling images. Check volumes before using --volumes.',
      },
      {
        question: 'What is ENOSPC: System limit for number of file watchers reached?',
        answer:
          'Linux ran out of inotify watches, which watch-mode tools use. Raise fs.inotify.max_user_watches with sysctl.',
      },
      {
        question: 'Why isn’t space freed after deleting a log file?',
        answer:
          'A process still has the file open. The space returns when it closes it: restart the process, or truncate the file instead of deleting it.',
      },
    ],
  },
  {
    slug: 'dns-probe-finished-nxdomain',
    title: 'DNS_PROBE_FINISHED_NXDOMAIN: what it means and how to fix it',
    summary:
      "DNS_PROBE_FINISHED_NXDOMAIN means DNS says the name doesn't exist: a typo, a missing record, records at the wrong DNS provider, or an expired domain.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does DNS_PROBE_FINISHED_NXDOMAIN mean?',
        answer:
          "Chrome couldn't resolve the name, ran a DNS probe, and found the DNS servers working, so the name itself doesn't exist in DNS.",
      },
      {
        question: 'How do I fix DNS_PROBE_FINISHED_NXDOMAIN on my own domain?',
        answer:
          "Ask the domain's authoritative nameservers for the name with dig. If they answer NXDOMAIN, create the record there, at the provider the domain's NS records point to.",
      },
      {
        question: 'Why does a record I just added still give NXDOMAIN?',
        answer:
          'Resolvers cache a “doesn’t exist” answer for a time set by the zone’s SOA record. Query a resolver that hasn’t seen it, such as 1.1.1.1, and clear Chrome’s host cache.',
      },
      {
        question: 'Can a CNAME cause DNS_PROBE_FINISHED_NXDOMAIN?',
        answer:
          'Yes. If the CNAME’s target doesn’t exist, the lookup for your name ends in NXDOMAIN even though your own record is there.',
      },
      {
        question: 'What is the difference from ERR_NAME_NOT_RESOLVED?',
        answer:
          'ERR_NAME_NOT_RESOLVED is the lookup failure itself. DNS_PROBE_FINISHED_NXDOMAIN is the more specific result Chrome shows when its follow-up probe finds DNS working.',
      },
    ],
  },
  {
    slug: 'err-name-not-resolved',
    title: "ERR_NAME_NOT_RESOLVED: why the site can't be found, and the fix",
    summary:
      "ERR_NAME_NOT_RESOLVED means the name didn't resolve to an IP address: a missing DNS record, or a local cache, VPN or DNS setting blocking the lookup.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_NAME_NOT_RESOLVED mean?',
        answer:
          'The browser couldn’t turn the host name into an IP address, so it never tried to connect.',
      },
      {
        question: 'How do I tell a DNS problem from a problem on my computer?',
        answer:
          'Run dig against public resolvers such as 1.1.1.1 and 8.8.8.8. If they answer and your machine doesn’t, the problem is local; if nobody answers, the domain’s DNS is the problem.',
      },
      {
        question: 'How do I clear the DNS cache for ERR_NAME_NOT_RESOLVED?',
        answer:
          'Clear Chrome’s cache at chrome://net-internals/#dns, then the system’s: dscacheutil -flushcache on macOS, ipconfig /flushdns on Windows, resolvectl flush-caches on Linux.',
      },
      {
        question: 'Can a VPN or ad blocker cause ERR_NAME_NOT_RESOLVED?',
        answer:
          'Yes. VPNs, filtering DNS services and ad blockers can refuse to resolve names. Turn them off and retry.',
      },
      {
        question: 'What does Node.js show for the same failure?',
        answer: 'getaddrinfo ENOTFOUND, which means DNS has no address for the host name.',
      },
    ],
  },
  {
    slug: 'err-connection-timed-out',
    title: 'ERR_CONNECTION_TIMED_OUT: what it means and how to fix it',
    summary:
      "ERR_CONNECTION_TIMED_OUT means nothing answered: a firewall dropping packets, DNS pointing at the wrong IP, a server that's down, or a blocked port.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_CONNECTION_TIMED_OUT mean?',
        answer:
          'The browser asked to connect and got no answer at all before it gave up: no acceptance and no refusal.',
      },
      {
        question: 'What is the difference between timed out and refused?',
        answer:
          'A refusal means a machine answered and turned the connection down. A timeout means nothing answered, usually because a firewall dropped the packets or the address is wrong.',
      },
      {
        question: 'Why does my new server time out?',
        answer:
          'Usually port 80 or 443 is missing from the cloud provider’s security group or the server’s firewall, which drop traffic silently.',
      },
      {
        question: 'Why does a site time out on one network only?',
        answer:
          'That network blocks the port or address, as work, school and public Wi-Fi networks sometimes do.',
      },
      {
        question: 'Does a slow app cause ERR_CONNECTION_TIMED_OUT?',
        answer:
          'Not usually. The connection is accepted first; a slow app makes the page load slowly or ends in a gateway timeout from a proxy instead.',
      },
    ],
  },
  {
    slug: 'err-connection-reset',
    title: 'ERR_CONNECTION_RESET: causes and how to fix it',
    summary:
      'ERR_CONNECTION_RESET means the connection was cut off with a TCP reset: a crashed server process, a firewall, antivirus or VPN, or a proxy timing out.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_CONNECTION_RESET mean?',
        answer:
          'The connection was opened, then the server or a device in between ended it abruptly with a TCP reset.',
      },
      {
        question: 'Why do I get ERR_CONNECTION_RESET on one network only?',
        answer:
          'A firewall or filter on that network resets connections it blocks. Try another network or turn off the VPN, proxy or antivirus web scanning.',
      },
      {
        question: 'Can a crashed server cause ERR_CONNECTION_RESET?',
        answer:
          'Yes. When the process handling the connection dies or closes it with unread data waiting, the operating system sends a reset.',
      },
      {
        question: 'How do I find who sends the reset?',
        answer:
          'Reproduce with curl -v to see when it happens, then capture packets with tcpdump filtered on the RST flag to see which address sends it.',
      },
      {
        question: 'Is ERR_CONNECTION_RESET the same as ECONNRESET?',
        answer:
          'It’s the same TCP event seen by a browser. ECONNRESET is how Node.js and other runtimes report it to server code.',
      },
    ],
  },
  {
    slug: 'err-connection-closed',
    title: 'ERR_CONNECTION_CLOSED: what it means and how to fix it',
    summary:
      "ERR_CONNECTION_CLOSED means the connection was closed before the page arrived, often in the HTTPS handshake by a server, proxy or filter that won't serve it.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_CONNECTION_CLOSED mean?',
        answer:
          'The server, or something between you and it, closed the connection normally (a TCP FIN) before the page arrived.',
      },
      {
        question: 'Why does ERR_CONNECTION_CLOSED happen during HTTPS?',
        answer:
          'Some servers and load balancers close the TLS connection when asked for a name they have no site or certificate for. Chrome reports that close as ERR_CONNECTION_CLOSED.',
      },
      {
        question: 'How is it different from ERR_CONNECTION_RESET?',
        answer:
          'A reset is an abrupt TCP RST. ERR_CONNECTION_CLOSED is an orderly close at the wrong moment.',
      },
      {
        question: 'Can antivirus cause ERR_CONNECTION_CLOSED?',
        answer:
          'Yes. HTTPS-scanning antivirus, corporate proxies and network filters close connections they block. Test with them turned off.',
      },
      {
        question: 'Does a closed keep-alive connection cause this error?',
        answer:
          'Rarely. Chrome resends a request once when a reused connection closes before any response arrives.',
      },
    ],
  },
  {
    slug: 'err-empty-response',
    title: 'ERR_EMPTY_RESPONSE: why the server sent nothing, and the fix',
    summary:
      'ERR_EMPTY_RESPONSE means the server closed the connection without sending any data: a crash mid-request, HTTP sent to an HTTPS port, or oversized headers.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_EMPTY_RESPONSE mean?',
        answer:
          'The server accepted the connection, then closed it without sending any data, not even a status line.',
      },
      {
        question: 'What causes ERR_EMPTY_RESPONSE most often?',
        answer:
          'A server process that crashed or was killed while handling the request, often a memory kill on one heavy page.',
      },
      {
        question: 'Can cookies cause ERR_EMPTY_RESPONSE?',
        answer:
          'Yes. Some servers close the connection when request headers are too large, and oversized cookies are a common cause. Test in a private window.',
      },
      {
        question: 'How do I check whether the request reached my app?',
        answer:
          'Look for it in the app’s access log, and check the process manager or orchestrator for a restart at that moment.',
      },
      {
        question: 'What does curl show for ERR_EMPTY_RESPONSE?',
        answer: 'curl reports “Empty reply from server”.',
      },
    ],
  },
  {
    slug: 'err-http2-protocol-error',
    title: 'ERR_HTTP2_PROTOCOL_ERROR: causes and how to fix it',
    summary:
      'ERR_HTTP2_PROTOCOL_ERROR means an HTTP/2 stream was reset or broke the protocol: often a response cut off mid-way by a crash, timeout or proxy limit.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_HTTP2_PROTOCOL_ERROR mean?',
        answer:
          'The HTTP/2 stream carrying the page was reset by the server or a proxy, or the response broke HTTP/2’s rules.',
      },
      {
        question: 'Why does ERR_HTTP2_PROTOCOL_ERROR happen on large downloads?',
        answer:
          'The response started and couldn’t finish: the app crashed, ran out of memory or hit a timeout, and the server reset the stream rather than send half a file as if it were whole.',
      },
      {
        question: 'Can headers cause ERR_HTTP2_PROTOCOL_ERROR?',
        answer:
          'Yes. HTTP/2 forbids connection-specific headers such as Connection and Transfer-Encoding and requires lowercase names; a response with them is malformed.',
      },
      {
        question: 'How do I debug ERR_HTTP2_PROTOCOL_ERROR?',
        answer:
          'Fetch the URL with curl --http2 and with --http1.1, compare where each fails, and read the app and proxy logs at that moment.',
      },
      {
        question: 'Does Chrome show this error for every stream reset?',
        answer:
          'For most of them. A reset with NO_ERROR after a complete response, REFUSED_STREAM, and HTTP_1_1_REQUIRED are handled separately.',
      },
    ],
  },
  {
    slug: 'err-ssl-version-or-cipher-mismatch',
    title: 'ERR_SSL_VERSION_OR_CIPHER_MISMATCH: causes and fixes',
    summary:
      'ERR_SSL_VERSION_OR_CIPHER_MISMATCH means no shared TLS version or cipher: a server stuck on TLS 1.0 or 1.1, or a CDN with no certificate for the name.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does ERR_SSL_VERSION_OR_CIPHER_MISMATCH mean?',
        answer:
          'The browser and server had no TLS version and cipher suite in common, or the server had no certificate it could use for the name.',
      },
      {
        question: 'Why does Cloudflare show ERR_SSL_VERSION_OR_CIPHER_MISMATCH?',
        answer:
          'Cloudflare lists a certificate that isn’t active yet, an unproxied record, an expired custom certificate, and multi-level subdomains its default certificate doesn’t cover.',
      },
      {
        question: 'Does TLS 1.0 or 1.1 cause this error?',
        answer:
          'Yes. TLS 1.0 and 1.1 are deprecated and current browsers no longer offer them, so a server that only supports them fails with this error.',
      },
      {
        question: 'How do I test which TLS versions a server supports?',
        answer:
          'Run openssl s_client with -tls1_2 and with -tls1_3 against the host and see which connects.',
      },
      {
        question: 'What does Firefox show instead?',
        answer: 'SSL_ERROR_NO_CYPHER_OVERLAP.',
      },
    ],
  },
  {
    slug: 'err-cert-authority-invalid',
    title: 'NET::ERR_CERT_AUTHORITY_INVALID: causes and how to fix it',
    summary:
      "NET::ERR_CERT_AUTHORITY_INVALID means the browser doesn't trust the certificate's signer: self-signed, a private CA, a staging cert, or a missing intermediate.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does NET::ERR_CERT_AUTHORITY_INVALID mean?',
        answer: 'The certificate doesn’t lead back to a certificate authority the browser trusts.',
      },
      {
        question: 'Why does a Let’s Encrypt certificate give ERR_CERT_AUTHORITY_INVALID?',
        answer:
          'Usually it’s a staging certificate, whose issuer name starts with (STAGING) and whose roots browsers don’t trust, or the server isn’t sending the intermediate certificate.',
      },
      {
        question: 'How do I fix a missing intermediate certificate?',
        answer:
          'Configure the server with the full chain file, often fullchain.pem, instead of the certificate alone.',
      },
      {
        question: 'Why do I see ERR_CERT_AUTHORITY_INVALID on every site?',
        answer:
          'Something on your machine or network re-signs HTTPS traffic, such as antivirus scanning, corporate inspection or a Wi-Fi login page.',
      },
      {
        question: 'Is it safe to click through ERR_CERT_AUTHORITY_INVALID?',
        answer:
          'Not on a site that handles logins or payments. The error can mean someone is intercepting the connection.',
      },
    ],
  },
  {
    slug: 'err-cert-date-invalid',
    title: 'NET::ERR_CERT_DATE_INVALID: expired certificate or wrong clock',
    summary:
      "NET::ERR_CERT_DATE_INVALID means the certificate is expired or not yet valid by your clock: renewal stopped, or the computer's date and time are wrong.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What does NET::ERR_CERT_DATE_INVALID mean?',
        answer: 'By the computer’s clock, the site’s certificate has expired or isn’t valid yet.',
      },
      {
        question: 'How do I know whether it’s my clock or the site?',
        answer:
          'If many HTTPS sites fail at once, check your date and time. If only one site fails and your clock is right, its certificate expired.',
      },
      {
        question: 'Why did my certificate expire when renewal is automated?',
        answer:
          'The renewal job was removed, the ACME challenge started failing after a DNS or firewall change, or the server renewed the file but never reloaded it.',
      },
      {
        question: 'How do I check when a certificate expires?',
        answer:
          'Pipe openssl s_client -connect host:443 -servername host into openssl x509 -noout -dates and read notAfter.',
      },
      {
        question: 'How long do Let’s Encrypt certificates last?',
        answer: '90 days by default, with newer profiles at 45 days and about 160 hours.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-1016',
    title: 'Cloudflare error 1016 (Origin DNS error): causes and fix',
    summary:
      "Cloudflare error 1016 means it can't resolve your origin: a proxied CNAME to a hostname that doesn't exist, or a missing A record. How to find and fix it.",
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is Cloudflare error 1016?',
        answer:
          'An Origin DNS error: Cloudflare couldn’t find an IP address for the origin behind a proxied record.',
      },
      {
        question: 'What causes error 1016?',
        answer:
          'Usually a CNAME whose target doesn’t resolve, or a missing A record with an origin IP. Load Balancer pools, Workers and Cloudflare for SaaS setups can cause it too.',
      },
      {
        question: 'How do I fix Cloudflare error 1016?',
        answer:
          'Copy the record’s target from the Cloudflare dashboard, resolve it with dig, and fix the record if the target doesn’t resolve.',
      },
      {
        question: 'Can a visitor fix error 1016?',
        answer:
          'No. It’s a DNS problem in the site’s Cloudflare zone, so only the owner can fix it.',
      },
      {
        question: 'Why did error 1016 appear after a migration?',
        answer:
          'The record still points at a target on the old platform, which no longer exists. Point it at the new host’s target.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-524',
    title: 'Cloudflare error 524: a timeout occurred, and how to fix it',
    summary:
      'Cloudflare error 524 means your origin took longer than 125 seconds to answer. Return a 202 and poll, start the response sooner, or find the slow request.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does Cloudflare error 524 mean?',
        answer:
          'Cloudflare connected to the origin server, but the origin did not send an HTTP response within the 125-second Proxy Read Timeout.',
      },
      {
        question: 'Is the Cloudflare 524 timeout 100 or 125 seconds?',
        answer:
          'Cloudflare’s documentation gives 125 seconds as the default Proxy Read Timeout. Enterprise zones can raise it up to 6,000 seconds.',
      },
      {
        question: 'How do I fix a 524 for a long-running request?',
        answer:
          'Return 202 Accepted with a job ID and let the client poll a status URL, or start the response early and stream progress so the request does not sit silent.',
      },
      {
        question: 'What is the difference between 522 and 524?',
        answer:
          'A 522 means Cloudflare could not open a connection to the origin. A 524 means the connection opened but the response took too long.',
      },
      {
        question: 'Can a visitor fix a 524 error?',
        answer:
          'No. Retrying later can work if the server was only busy, but the fix belongs to the site’s owner or host.',
      },
    ],
  },
  {
    slug: 'context-deadline-exceeded',
    title: 'How to fix context deadline exceeded in Go',
    summary:
      'Trace a Go timeout to DNS, a connection, a database pool or a slow response. Use httptrace and DB.Stats to find where the time went.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does context deadline exceeded mean?',
        answer:
          'It is the message of Go’s context.DeadlineExceeded error: the deadline attached to a call passed before the call finished.',
      },
      {
        question: 'What does Client.Timeout exceeded while awaiting headers mean?',
        answer:
          'The client timed out before it received the response headers. DNS, dialing, TLS, sending the request and waiting for the server can all use that time.',
      },
      {
        question: 'What is the difference between context deadline exceeded and context canceled?',
        answer:
          'Deadline exceeded means time ran out. Canceled means something called cancel() first, often because the client of an HTTP handler went away.',
      },
      {
        question: 'How do I find which step timed out?',
        answer:
          'Use net/http/httptrace to log when DNS, connect, the TLS handshake and the first response byte finished, then fix the step where the time went.',
      },
      {
        question: 'Why do kubectl, Docker or Terraform show context deadline exceeded?',
        answer:
          'They are written in Go, so a network call that runs out of time reports the same error. Check connectivity to the API or registry they call.',
      },
    ],
  },
  {
    slug: 'etimedout',
    title: 'connect ETIMEDOUT in Node.js: causes and how to fix it',
    summary:
      'ETIMEDOUT means a connection got no answer in time: a firewall or IP allowlist dropping traffic, a blocked port such as SMTP 25, or a wrong address.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does connect ETIMEDOUT mean?',
        answer:
          'The TCP connection to the address in the message never completed: no machine accepted or refused it before the operating system gave up.',
      },
      {
        question: 'What is the difference between ETIMEDOUT and ECONNREFUSED?',
        answer:
          'ECONNREFUSED means a machine answered and refused the connection. ETIMEDOUT means nothing answered, usually because a firewall dropped the packets or the address is wrong.',
      },
      {
        question: 'Why does it work locally but time out on the server?',
        answer:
          'The server’s outbound traffic is blocked or not on the destination’s IP allowlist, as with many database services and partner APIs.',
      },
      {
        question: 'Why does nodemailer time out with ETIMEDOUT?',
        answer:
          'Most cloud providers block or restrict outbound port 25. Send through the mail provider’s submission port 587 or 465, or its HTTP API.',
      },
      {
        question: 'What is UND_ERR_CONNECT_TIMEOUT?',
        answer:
          'Node’s built-in fetch, through undici, gave up connecting after its default 10 seconds. The causes are the same as for connect ETIMEDOUT.',
      },
    ],
  },
  {
    slug: 'getaddrinfo-enotfound',
    title: 'getaddrinfo ENOTFOUND: what it means and how to fix it',
    summary:
      'getaddrinfo ENOTFOUND means Node.js could not resolve a hostname: a typo, a URL where a host belongs, an unset variable or a name that only resolves elsewhere.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does getaddrinfo ENOTFOUND mean?',
        answer:
          'Node.js asked the operating system for the address of the hostname in the message and got none, so it could not connect.',
      },
      {
        question: 'Why does the error say getaddrinfo ENOTFOUND undefined?',
        answer:
          'The hostname came from an environment variable that is not set where the code runs, and JavaScript turned undefined into a string.',
      },
      {
        question: 'Why do I get ENOTFOUND with a Docker Compose service name?',
        answer:
          'Compose service names such as db or postgres resolve only between containers on the Compose network, not from your host or another platform.',
      },
      {
        question: 'What is the difference between ENOTFOUND and EAI_AGAIN?',
        answer:
          'ENOTFOUND means the name has no address. EAI_AGAIN means the lookup failed temporarily because the DNS server did not answer.',
      },
    ],
  },
  {
    slug: 'modulenotfounderror-no-module-named',
    title: 'ModuleNotFoundError: No module named: how to fix it in Python',
    summary:
      "ModuleNotFoundError means Python can't find a module: installed for another Python, a different pip name, missing from requirements.txt, or a bad start path.",
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does ModuleNotFoundError: No module named mean?',
        answer:
          'Python searched every directory on its import path and did not find the module, usually because the package is not installed for the interpreter that runs.',
      },
      {
        question: 'Why do I get ModuleNotFoundError after pip install?',
        answer:
          'pip installed the package for a different Python or virtual environment. Install with python -m pip using the interpreter that runs the code.',
      },
      {
        question: 'Why does it work locally but fail after deploying?',
        answer:
          'The package is installed on your machine but missing from requirements.txt or pyproject.toml, so the server’s fresh install does not include it.',
      },
      {
        question: 'Why does pip install cv2 or yaml fail?',
        answer:
          'Some import names differ from package names: cv2 is opencv-python, yaml is PyYAML, PIL is Pillow and sklearn is scikit-learn.',
      },
      {
        question: 'What does "is not a package" mean in the error?',
        answer:
          'A file in your project has the same name as the library, so Python imported it instead. Rename the file and delete its __pycache__ directory.',
      },
    ],
  },
  {
    slug: 'exec-format-error',
    title: 'exec format error: what it means and how to fix it',
    summary:
      'exec format error means the kernel refused to run a file: usually an arm64 image on an amd64 server, a script without a shebang, or a broken download.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does exec format error mean?',
        answer:
          'The kernel refused to run the file because it is not a program for this machine: execve returned ENOEXEC. In containers it is usually an image built for another CPU architecture.',
      },
      {
        question: 'Why do I get exec format error after building on an M1 or M2 Mac?',
        answer:
          'Docker on Apple silicon builds linux/arm64 images by default. An amd64 server cannot run them. Build with docker buildx build --platform linux/amd64.',
      },
      {
        question: 'How do I check which architecture an image is?',
        answer:
          "Run docker image inspect --format '{{.Os}}/{{.Architecture}}' IMAGE, or docker buildx imagetools inspect IMAGE to list every platform a tag offers. For a single binary, use file.",
      },
      {
        question: 'Can a missing shebang cause exec format error?',
        answer:
          'Yes. A script used as the entrypoint must start with a #! line such as #!/bin/sh, or the kernel does not know how to run it.',
      },
      {
        question: 'Does Gregale run arm64 images?',
        answer:
          'No. Gregale runs Linux/amd64. From a multi-platform tag it picks the amd64 image, and an image with no amd64 variant is rejected before it deploys.',
      },
    ],
  },
  {
    slug: 'subprocess-exited-with-error',
    title: 'error: subprocess-exited-with-error: how to fix it in pip',
    summary:
      'subprocess-exited-with-error means pip tried to build a package from source and the build failed. Find the real error above the box, then fix the build.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does error: subprocess-exited-with-error mean?',
        answer:
          'pip had to build a package from source because no wheel matched your Python version or platform, and the build failed. The real cause is in the output above the error box.',
      },
      {
        question: 'How do I fix pg_config executable not found?',
        answer:
          'psycopg2 needs PostgreSQL client headers to build. Install psycopg[binary] or psycopg2-binary instead, or install libpq-dev.',
      },
      {
        question: 'Why does pip install fail on a new Python version?',
        answer:
          'An old pin, such as an old numpy or pandas, has no wheel for the newer Python and its source no longer builds. Upgrade the pin or use the Python version it supports.',
      },
      {
        question: 'Why does pip build from source on Alpine?',
        answer:
          'Alpine uses musl instead of glibc, so many wheels do not apply and pip falls back to building. A slim Debian-based image usually gets wheels.',
      },
      {
        question: 'What happens on Gregale when pip fails during a build?',
        answer:
          "The deploy fails with 422 dep_install_failed and the version already serving keeps serving. gregale logs APP --latest-failure shows pip's full output.",
      },
    ],
  },
  {
    slug: 'externally-managed-environment',
    title: 'error: externally-managed-environment: how to fix pip install',
    summary:
      'externally-managed-environment means pip refused to install into a Python the OS manages (PEP 668). Use a venv, pipx or apt instead of turning it off.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does error: externally-managed-environment mean?',
        answer:
          'The operating system manages that Python, so pip refuses to install packages into it. Debian 12, Ubuntu 23.04 and later, and Homebrew mark their Python this way under PEP 668.',
      },
      {
        question: 'How do I fix externally-managed-environment?',
        answer:
          'Create a virtual environment with python3 -m venv .venv, activate it, and install there. Use pipx for command-line tools and apt for packages the distribution ships.',
      },
      {
        question: 'Is --break-system-packages safe?',
        answer:
          'Only in a throwaway container where nothing else uses the system Python. On a real machine it can break tools the operating system relies on.',
      },
      {
        question: 'How do I fix it in a Dockerfile?',
        answer:
          'Start from an official python:3.x-slim image, whose Python is not marked as managed, or create a venv in the image and put its bin directory first on PATH.',
      },
      {
        question: 'Does Gregale hit this error?',
        answer:
          'Not without a Dockerfile: Python projects build from requirements.txt or pyproject.toml. With your own Dockerfile it builds as it does locally, so the same fixes apply.',
      },
    ],
  },
  {
    slug: 'imagepullbackoff',
    title: 'ImagePullBackOff: what it means and how to fix it',
    summary:
      'ImagePullBackOff means Kubernetes could not pull an image and is waiting to retry: a wrong tag, missing registry credentials, a rate limit or no matching arch.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What does ImagePullBackOff mean?',
        answer:
          'Kubernetes failed to pull the container image and is waiting before it tries again. The first failure shows as ErrImagePull, then the kubelet backs off up to five minutes.',
      },
      {
        question: 'How do I find why an image pull failed?',
        answer:
          'Run kubectl describe pod POD and read the Events at the bottom, or kubectl get events for the pod. The event names the reason.',
      },
      {
        question: 'What is the difference between ErrImagePull and ImagePullBackOff?',
        answer:
          'ErrImagePull is the failed pull itself. ImagePullBackOff is the state that follows while Kubernetes waits longer between retries.',
      },
      {
        question: 'How do I pull from a private registry in Kubernetes?',
        answer:
          'Create a docker-registry secret with a read-only token and list it under imagePullSecrets in the pod spec.',
      },
      {
        question: 'What happens on Gregale when an image cannot be pulled?',
        answer:
          'The deploy fails with an error such as 422 image_not_found or 400 registry_credential_not_found, and the version already serving keeps serving.',
      },
    ],
  },
  {
    slug: 'csrf-verification-failed',
    title: 'CSRF verification failed in Django: causes and fixes',
    summary:
      'Django’s 403 “CSRF verification failed” behind HTTPS usually means the Origin check failed: trust the proxy’s X-Forwarded-Proto or list trusted origins.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does CSRF verification failed. Request aborted. mean?',
        answer:
          'Django’s CSRF middleware rejected a POST. The reason line on the 403 page, or the django.security.csrf log warning, says which check failed.',
      },
      {
        question: 'Why does CSRF fail only in production behind HTTPS?',
        answer:
          'A proxy ends TLS and forwards plain HTTP, so the browser’s https:// Origin does not match the scheme Django sees. Set SECURE_PROXY_SSL_HEADER to the proxy’s X-Forwarded-Proto header.',
      },
      {
        question: 'When do I need CSRF_TRUSTED_ORIGINS?',
        answer:
          'When the form or script posting to Django is on another host, such as www posting to api. Each entry needs its scheme, for example https://www.example.com.',
      },
      {
        question: 'What does CSRF cookie not set mean?',
        answer:
          'The browser sent no csrftoken cookie. Render the form with {% csrf_token %}, and check CSRF_COOKIE_SECURE on plain HTTP and CSRF_COOKIE_DOMAIN.',
      },
      {
        question: 'Should I use csrf_exempt to fix it?',
        answer:
          'No. csrf_exempt removes the protection. Tell Django the real scheme and trusted origins instead.',
      },
    ],
  },
  {
    slug: 'certificate-verify-failed',
    title: 'SSL: CERTIFICATE_VERIFY_FAILED in Python: causes and fixes',
    summary:
      'Python’s CERTIFICATE_VERIFY_FAILED means no trusted chain: no CA bundle, a server missing its intermediate, a company proxy’s root, or requests using certifi.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does unable to get local issuer certificate mean in Python?',
        answer:
          'Python could not find the certificate that issued the server’s certificate: either the machine has no CA bundle, or the server did not send its intermediate certificate.',
      },
      {
        question: 'How do I fix CERTIFICATE_VERIFY_FAILED on macOS?',
        answer:
          'With Python from the python.org installer, run Install Certificates.command from its Applications folder. Homebrew Python uses Homebrew OpenSSL’s bundle instead.',
      },
      {
        question: 'Why does the site work in a browser but fail in Python?',
        answer:
          'Browsers can fetch a missing intermediate certificate themselves and use the operating system’s trust store. Python does neither by default.',
      },
      {
        question: 'How do I make requests trust a company proxy certificate?',
        answer:
          'Set REQUESTS_CA_BUNDLE to a PEM bundle that includes the company root, or call truststore.inject_into_ssl() to use the operating system’s trust store.',
      },
      {
        question: 'Is verify=False a safe fix?',
        answer:
          'No. It accepts any certificate, including an attacker’s. Fix the bundle or the server’s chain instead.',
      },
    ],
  },
  {
    slug: 'unexpected-token-in-json-at-position-0',
    title: 'Unexpected token < in JSON at position 0: why fetch got HTML',
    summary:
      'Unexpected token ’<’ … is not valid JSON means response.json() got an HTML page: an SPA fallback, a wrong URL, a login redirect or a proxy error page.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does Unexpected token < in JSON at position 0 mean?',
        answer:
          'The code parsed a response as JSON, but the response was an HTML page. The < is the start of <!DOCTYPE html> or <html>.',
      },
      {
        question: 'Why does my API return index.html?',
        answer:
          'A single-page app fallback on the static host or dev server answered a path that is not a file. Route /api to the backend, or call the API by its full URL.',
      },
      {
        question: 'How do I see what the server actually returned?',
        answer:
          'Read the body with res.text() and log res.status, the Content-Type header, res.url and the first 200 characters, or run curl -i on the same URL.',
      },
      {
        question: 'What does Unexpected end of JSON input mean?',
        answer:
          'The body was empty, for example a 204 response or an error with no body, so there was nothing to parse.',
      },
      {
        question: 'Is "is not valid JSON" the same error?',
        answer:
          'Yes. Newer V8 versions in Chrome and Node quote the start of the body, as in Unexpected token ’<’, "<!DOCTYPE "... is not valid JSON.',
      },
    ],
  },
  {
    slug: 'attempted-relative-import-with-no-known-parent-package',
    title: 'Attempted relative import with no known parent package: how to fix it',
    summary:
      'Python raises this when a file with from .x import y runs as a script. Run python -m package.module, or give Uvicorn or Gunicorn its dotted path.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does attempted relative import with no known parent package mean?',
        answer:
          'Python loaded the file as a top-level module, usually __main__ from python file.py, so a relative import such as from .db import x has no package to start from.',
      },
      {
        question: 'How do I fix it?',
        answer:
          'Run the module from the directory that contains the package with python -m app.main, or switch to absolute imports such as from app.db import x.',
      },
      {
        question: 'Why does uvicorn main:app fail but uvicorn app.main:app work?',
        answer:
          'Started inside app/, the module is called main and has no parent package. From the project root, app.main belongs to the app package, so relative imports work.',
      },
      {
        question: 'What does attempted relative import beyond top-level package mean?',
        answer:
          'The module has a package, but the import uses .. to climb above the top package. Start from a higher directory or use an absolute import.',
      },
    ],
  },
  {
    slug: 'npm-err-code-elifecycle',
    title: 'npm ERR! code ELIFECYCLE: how to find the real error',
    summary:
      'ELIFECYCLE only says an npm script failed. Read the output above it and the exit code: 1 is a tool error, 127 a missing command, 137 out of memory.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does npm ERR! code ELIFECYCLE mean?',
        answer:
          'An npm script such as build or start exited with a non-zero code. npm reports that it failed; the reason is in the lines the script printed above it.',
      },
      {
        question: 'Why don’t I see ELIFECYCLE with newer npm?',
        answer:
          'npm 7 and later dropped the word. Running a script in the current package they print nothing of their own and exit with the script’s code; pnpm still prints ELIFECYCLE.',
      },
      {
        question: 'What does exit code 137 mean in an npm build?',
        answer:
          'The process was killed from outside, almost always by the out-of-memory killer. Lower Node’s heap with NODE_OPTIONS=--max-old-space-size or use a larger build machine.',
      },
      {
        question: 'Why does the build say command not found?',
        answer:
          'Exit code 127 means the tool is not in node_modules/.bin, often because devDependencies were skipped with --omit=dev or NODE_ENV=production during install.',
      },
    ],
  },
  {
    slug: 'x509-certificate-signed-by-unknown-authority',
    title: 'x509: certificate signed by unknown authority: causes and fixes',
    summary:
      'Go, Docker and kubectl print this when no trusted root signed the server’s certificate: a scratch image without CA certs, a private CA or a company proxy.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does x509: certificate signed by unknown authority mean?',
        answer:
          'A Go program could not trace the server’s certificate to any root certificate it trusts. Docker, kubectl, Helm and Terraform are written in Go and print the same error.',
      },
      {
        question: 'Why does my Go app fail only in Docker?',
        answer:
          'A FROM scratch image has no CA certificates. Copy /etc/ssl/certs/ca-certificates.crt from the build stage, or import golang.org/x/crypto/x509roots/fallback.',
      },
      {
        question: 'How do I fix it for a private Docker registry?',
        answer:
          'Give the Docker daemon the registry’s CA in /etc/docker/certs.d/<registry>:<port>/ca.crt. Docker Desktop reads the operating system’s trust store instead.',
      },
      {
        question: 'Why does it work on my Mac but not in a Linux container?',
        answer:
          'On macOS Go asks the operating system to verify, and it can fetch a missing intermediate certificate. On Linux Go does not, so a server that omits its intermediate fails there.',
      },
      {
        question: 'Should I set InsecureSkipVerify?',
        answer:
          'No. It accepts any certificate. Add the right root to the image or to a CertPool instead.',
      },
    ],
  },
  {
    slug: 'cannot-use-import-statement-outside-a-module',
    title: 'Cannot use import statement outside a module: how to fix it',
    summary:
      'Node loaded a file with import as CommonJS: a "type": "commonjs" package, a .cjs file, TypeScript built to the wrong format, Jest or a browser script.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does Cannot use import statement outside a module mean?',
        answer:
          'A file that uses import was loaded as CommonJS. Node treats .cjs files and .js files under "type": "commonjs" as CommonJS.',
      },
      {
        question: 'How do I fix it in Node?',
        answer:
          'Set "type": "module" in package.json or rename the file to .mjs. If the package must stay CommonJS, use require() or await import() in that file.',
      },
      {
        question: 'Why does it work without a type field?',
        answer:
          'Current Node versions detect import syntax in a package with no "type" field, reparse the file as an ES module and print a MODULE_TYPELESS_PACKAGE_JSON warning.',
      },
      {
        question: 'How do I fix it in Jest?',
        answer:
          'Let Babel transform the ES-module package by excluding it from transformIgnorePatterns, run Jest in ES module mode, or use Node 24.9 or later where Jest can require ES modules.',
      },
      {
        question: 'What about the browser?',
        answer: 'Add type="module" to the script tag that loads the file.',
      },
    ],
  },
  {
    slug: 'websocket-connection-failed',
    title: 'WebSocket connection failed: find the cause and fix it',
    summary:
      'Browsers hide why a WebSocket failed. Check the upgrade response: a dropped Upgrade header, ws:// on HTTPS, an idle timeout, a deploy or no sticky sessions.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does WebSocket connection failed mean?',
        answer:
          'The upgrade request did not get 101 Switching Protocols, or the connection broke before it opened. Browsers leave the error empty and report close code 1006.',
      },
      {
        question: 'How do I find out why a WebSocket failed?',
        answer:
          'Open the browser’s network panel, filter by WS, and read the status of the upgrade request, then check the server or proxy log for the same request.',
      },
      {
        question: 'Why does my WebSocket disconnect after about a minute?',
        answer:
          'A proxy or load balancer closed it for being idle, for example nginx’s 60-second proxy_read_timeout or Heroku’s 55-second window. Send a heartbeat and reconnect on close.',
      },
      {
        question: 'Why does nginx break WebSockets?',
        answer:
          'Upgrade and Connection are hop-by-hop headers. Without proxy_http_version 1.1 and both headers set, nginx forwards a normal request and the app never upgrades.',
      },
      {
        question: 'Do CORS headers affect WebSockets?',
        answer:
          'No. Browsers send an Origin header with the upgrade, and the server’s own origin check decides whether to accept it.',
      },
    ],
  },
  {
    slug: 'request-header-or-cookie-too-large',
    title: '400 Request Header Or Cookie Too Large: causes and fixes',
    summary:
      'nginx answers 400 when one header line, usually Cookie, passes its 8 KB buffer. Find the cookies filling it and keep sessions on the server.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does Request Header Or Cookie Too Large mean?',
        answer:
          'nginx refused the request because one header line, almost always Cookie, is bigger than its buffer: 8 KB by default.',
      },
      {
        question: 'How do I fix it as a visitor?',
        answer:
          'Clear the cookies for that site, including its parent domain, and reload the page.',
      },
      {
        question: 'How do I fix it on my site?',
        answer:
          'Find the largest cookies, keep sessions server-side with only an ID in the cookie, stop setting cookies on the parent domain, and remove duplicate cookies with different paths.',
      },
      {
        question: 'What is the difference between 400 and 431 for large headers?',
        answer:
          'nginx answers 400 Request Header Or Cookie Too Large. Node.js and some load balancers answer 431 Request Header Fields Too Large; Node’s limit is 16 KiB for all headers.',
      },
    ],
  },
  {
    slug: 'crashloopbackoff',
    title: 'CrashLoopBackOff: what it means and how to fix it',
    summary:
      'CrashLoopBackOff means a container keeps exiting and Kubernetes waits longer between restarts. Read kubectl logs --previous and the exit code to find why.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does CrashLoopBackOff mean?',
        answer:
          'A container in the pod keeps exiting, and the kubelet waits before restarting it: 10 seconds, then 20, 40 and so on, up to 5 minutes.',
      },
      {
        question: 'How do I find why a pod is in CrashLoopBackOff?',
        answer:
          'Run kubectl describe pod to read Last State, Reason and Exit Code, and kubectl logs --previous to see what the crashed run printed.',
      },
      {
        question: 'What does exit code 0 in CrashLoopBackOff mean?',
        answer:
          'The process finished instead of running as a server. Run the server in the foreground as the main process, or run the task as a Job.',
      },
      {
        question: 'Can a liveness probe cause CrashLoopBackOff?',
        answer:
          'Yes. A probe on the wrong port or one that starts before a slow app is ready kills the container. Add a startupProbe so liveness checks wait for startup.',
      },
      {
        question: 'How long until Kubernetes resets the back-off?',
        answer:
          'After the container has run for 10 minutes without problems, the kubelet resets the restart delay.',
      },
    ],
  },
  {
    slug: 'gunicorn-workers',
    title: 'Gunicorn workers: how many to run and which worker class to use',
    summary:
      'Gunicorn starts one sync worker unless you set --workers. Start from (2 × cores) + 1, cap it by memory per worker, and add threads for I/O-bound apps.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'How many workers does Gunicorn start by default?',
        answer:
          'One sync worker, unless the WEB_CONCURRENCY environment variable is set. A sync worker serves one request at a time.',
      },
      {
        question: 'How many Gunicorn workers should I use?',
        answer:
          'Start from (2 × CPU cores) + 1, then make sure workers × memory per worker fits in RAM with headroom. For I/O-bound apps, use fewer workers with --threads.',
      },
      {
        question: 'Which setting wins: --workers, WEB_CONCURRENCY or gunicorn.conf.py?',
        answer:
          'The command line wins, then GUNICORN_CMD_ARGS, then gunicorn.conf.py, then WEB_CONCURRENCY. A gunicorn.conf.py in the working directory is loaded automatically.',
      },
      {
        question: 'What does WORKER TIMEOUT mean in Gunicorn?',
        answer:
          'A worker was silent for longer than --timeout (30 seconds by default), so the master killed and replaced it. For sync workers that means one request ran too long.',
      },
      {
        question: 'Is uvicorn.workers.UvicornWorker deprecated?',
        answer:
          'Yes. Uvicorn warns that the uvicorn.workers module is deprecated. Install the uvicorn-worker package and use -k uvicorn_worker.UvicornWorker instead.',
      },
    ],
  },
  {
    slug: 'no-healthy-upstream',
    title: 'no healthy upstream: what the Envoy 503 means and how to fix it',
    summary:
      'no healthy upstream is Envoy’s 503 when it has no backend to send to. Check for ready pods, Service selectors, Istio subsets and outlier detection.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-18',
    faq: [
      {
        question: 'What does no healthy upstream mean?',
        answer:
          'Envoy could not pick a backend for the request, so it answered 503. The cluster for that route had no hosts, or every host was marked unhealthy.',
      },
      {
        question: 'Which response flag goes with no healthy upstream?',
        answer:
          'UH, which Envoy defines as no healthy upstream hosts in the upstream cluster. UF is a failed connection to a host that exists, and NR means no route matched.',
      },
      {
        question: 'How do I fix no healthy upstream in Istio?',
        answer:
          'Check that the Service has ready pods and that its selector matches them, that DestinationRule subsets match running pods, and that outlier detection has not ejected every host.',
      },
      {
        question: 'Why does Envoy sometimes send traffic to unhealthy hosts instead?',
        answer:
          'Panic mode. When fewer hosts than the panic threshold (50% by default) are healthy, Envoy ignores health status and balances across all hosts.',
      },
    ],
  },
  {
    slug: 'postgres-could-not-serialize-access-due-to-concurrent-update',
    title: 'Postgres: could not serialize access due to concurrent update',
    summary:
      'SQLSTATE 40001: another transaction changed a row yours was about to update. Retry the whole transaction with backoff, or use a conditional UPDATE.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does could not serialize access due to concurrent update mean?',
        answer:
          'Your transaction runs at REPEATABLE READ or SERIALIZABLE, and another transaction committed a change to a row this one then tried to update, delete or lock. PostgreSQL cancels it with SQLSTATE 40001 instead of applying the change on top of a version it never saw.',
      },
      {
        question: 'How do I fix a 40001 serialization failure?',
        answer:
          'Retry the whole transaction from BEGIN, redoing its reads, a few times with a short random backoff. If it only adjusts a counter or a balance, one conditional UPDATE at READ COMMITTED avoids the error entirely.',
      },
      {
        question: 'Is READ COMMITTED safer because it never raises 40001?',
        answer:
          'No. In our test, 20 buyers that read the stock and wrote back a value computed in the app took 20 orders for 10 items at READ COMMITTED, with no error. Stricter isolation turns those lost updates into 40001 errors you can retry.',
      },
      {
        question: 'Should I also retry unique violations?',
        answer:
          "PostgreSQL's docs say some 23505 and 23P01 failures can come from concurrent transactions and may be worth retrying, but only where your application can tell they aren't a real duplicate.",
      },
    ],
  },
  {
    slug: 'postgres-deadlock-detected',
    title: 'Postgres deadlock detected (40P01): find and fix it',
    summary:
      "Two transactions waited on each other's row locks, so PostgreSQL cancelled one. Read the server log, lock rows in key order and retry on 40P01.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does ERROR: deadlock detected mean in PostgreSQL?',
        answer:
          'Two or more transactions were each waiting for a lock another held. PostgreSQL found the cycle after deadlock_timeout, 1 second by default, and cancelled one of them with SQLSTATE 40P01. That transaction is rolled back completely.',
      },
      {
        question: 'Where do I find the queries involved in a deadlock?',
        answer:
          "In the PostgreSQL server log. The client error names only process and transaction ids, with a hint to see the server log, which prints each process's statement.",
      },
      {
        question: 'How do I prevent deadlocks?',
        answer:
          'Lock rows in one fixed order in every code path, for example with SELECT ... WHERE id = ANY($1) ORDER BY id FOR UPDATE before updating them. In our test that took deadlocks from 59 to 0.',
      },
      {
        question: 'Should I retry a transaction after a deadlock?',
        answer:
          "Yes, as a safety net: retry the whole transaction from BEGIN. Retries don't remove the cause, though; each deadlock still costs at least deadlock_timeout of waiting.",
      },
    ],
  },
  {
    slug: 'postgres-statement-timeout',
    title: 'Postgres statement_timeout: set it per role and per query',
    summary:
      'Fix canceling statement due to statement timeout (57014): set timeouts per role, raise them with SET LOCAL, and stop pooled SETs leaking.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does canceling statement due to statement timeout mean?',
        answer:
          'A query ran longer than the statement_timeout in effect for its session, so PostgreSQL cancelled it with SQLSTATE 57014. Inside a transaction, the whole transaction is aborted until you roll back.',
      },
      {
        question: 'How do I give batch jobs a longer timeout than web requests?',
        answer:
          "Set it per role: ALTER ROLE web SET statement_timeout = '2s' and ALTER ROLE batch SET statement_timeout = 0. For one slow step, use SET LOCAL statement_timeout inside that transaction.",
      },
      {
        question: 'Why does a request get a timeout it never set?',
        answer:
          'Another request ran a session-level SET on the same pooled connection. In our tests, the setting leaked through a node-postgres pool and through PgBouncer in transaction mode. Use SET LOCAL instead.',
      },
      {
        question: 'Should I set statement_timeout in postgresql.conf?',
        answer:
          "PostgreSQL's docs advise against it, because it would affect all sessions. Set it per role, per database or per transaction instead.",
      },
    ],
  },
  {
    slug: 'postgres-table-bloat',
    title: 'Postgres table bloat: measure it and reclaim the space',
    summary:
      'Dead rows from updates and deletes keep tables large. Measure with pgstattuple, let VACUUM reuse space, and know what VACUUM FULL locks.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What causes table bloat in PostgreSQL?',
        answer:
          'An UPDATE writes a new row version and a DELETE only marks a row dead. Until VACUUM runs, the old versions take space. In our test, four full-table updates took a 47 MB table to 243 MB.',
      },
      {
        question: 'Does VACUUM shrink the table file?',
        answer:
          'Rarely. Plain VACUUM makes the space reusable, so the table stops growing, but it only gives back empty pages at the end of the file. Shrinking needs a rewrite such as VACUUM FULL or pg_repack.',
      },
      {
        question: 'Is VACUUM FULL safe on a production table?',
        answer:
          'It holds an ACCESS EXCLUSIVE lock for the whole run, which blocks reads too. In our test a one-row lookup waited 14.5 seconds. pg_repack holds exclusive locks only briefly.',
      },
      {
        question: 'Why does autovacuum run but dead rows stay?',
        answer:
          'Something holds back the cleanup horizon: a session idle in transaction, a long report, an abandoned prepared transaction or a replica query with hot_standby_feedback on.',
      },
    ],
  },
  {
    slug: 'postgres-replication-slot-lag',
    title: 'Postgres replication slot filling the disk: find and fix it',
    summary:
      "An unread replication slot keeps every WAL file its consumer hasn't confirmed. Find it, drop or resume it, and cap it with max_slot_wal_keep_size.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why is pg_wal growing past max_wal_size?',
        answer:
          'Usually a replication slot whose consumer stopped reading. PostgreSQL keeps all WAL the slot still needs, without limit. In our test an idle logical slot held 366 MB while pg_wal without a slot stayed at 128 MB.',
      },
      {
        question: 'How do I find which slot holds WAL?',
        answer:
          'Query pg_replication_slots and order by pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn). An inactive slot (active = f) with a large value is the usual culprit.',
      },
      {
        question: 'What does max_slot_wal_keep_size do?',
        answer:
          'It caps the WAL a slot may hold. Past it, PostgreSQL removes the WAL and marks the slot lost, so the disk is safe but the consumer must be resynced from a fresh snapshot.',
      },
      {
        question: 'Does reading the slot free the space at once?',
        answer:
          'No. Consuming the changes moves the slot forward, and PostgreSQL removes the old WAL at the following checkpoints.',
      },
    ],
  },
  {
    slug: 'test-new-version-in-production-before-users',
    title: 'How do I test a new version in production before users get it?',
    summary:
      'Deploy the new version with 0% of the traffic, try it on its own URL, then switch. Includes the commands, a small release script and our timings.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'What is a dark deployment?',
        answer:
          'A new version that runs in production with the real settings but gets none of the public traffic. Only people who know its own URL can reach it.',
      },
      {
        question: 'Is it safe to test on the production database?',
        answer:
          "Reading is fine. Don't place real orders or run scripts that change many rows. Both versions share one database, so a migration must also work for the old version.",
      },
      {
        question: 'How long does it take to go back to the old version?',
        answer:
          'In our run on Gregale the old version answered again 4.9 seconds after the rollback command. Nothing is rebuilt, because the old version is still there.',
      },
      {
        question: 'What if a teammate releases while I am testing?',
        answer:
          'Promote with --if-serving and the version you expect to replace. If another version is live by then, the command stops and changes nothing.',
      },
    ],
  },
  {
    slug: 'keep-user-on-one-version-during-canary',
    title: 'How do I keep each user on one version during a canary?',
    summary:
      'Send a stable user ID with each request, or let the platform set a cookie. In our 80/20 test, users who saw both versions went from 12 of 20 to none.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Why do users see two versions during a canary?',
        answer:
          'A canary splits requests, not users. If 20% of requests go to the new version and a page makes ten requests, most visitors get a mix of both.',
      },
      {
        question: 'Which ID should I use to keep a user on one version?',
        answer:
          "Use a customer ID if a whole team should see the same version, or a user ID if people can differ. Any stable text up to 256 bytes works. Don't use an email address.",
      },
      {
        question: 'Do users move back when the canary grows?',
        answer:
          'No. We checked 200 IDs while the share went from 20% to 50%. All 35 that had the new version kept it, and others joined them.',
      },
      {
        question: 'Is this the same as sticky sessions?',
        answer:
          'No. It keeps a user on one version, not on one running instance. Keep sessions in a database or a signed cookie.',
      },
    ],
  },
  {
    slug: 'run-playwright-on-every-pull-request-real-backend',
    title: 'How do I run Playwright on every PR against a real backend?',
    summary:
      'Give each pull request its own address and point Playwright at it. The workflow, a bug that only the browser test found, and private previews.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How does Playwright get the address of the preview?',
        answer:
          "From GitHub's deployment_status event. Run the workflow on that event and pass github.event.deployment_status.environment_url to Playwright as the base URL.",
      },
      {
        question: "Why isn't an API test enough?",
        answer:
          'The page and the API can each be fine alone and not fit together. In our test the API renamed a field and still answered 200, but the page showed no total.',
      },
      {
        question: 'How do I test a preview that needs a login?',
        answer:
          'Keep it closed and give the test its own way in. Gregale gives the job a short browser session for one deployment. Vercel uses a secret in a header.',
      },
      {
        question: 'Why is my browser check green without running?',
        answer:
          'The job may have been skipped or have ended early. Open the log of the first green run and look for the name of your test. Ours was green five times without a browser.',
      },
    ],
  },
  {
    slug: 'know-that-your-fix-worked-in-production',
    title: 'How do I know my fix worked in production?',
    summary:
      'Save the failure before the fix, then compare the same route after it. Includes how many good requests you need, and a real run with 456 requests.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How many successful requests prove that a bug is fixed?',
        answer:
          'It depends on how often it failed. After a failure rate of one in four, 11 good requests in a row are enough. After one in twenty you need 59.',
      },
      {
        question: 'What should I save before I deploy a fix?',
        answer:
          'The route, the number of requests and errors, the version that was live, and one failed request. After the deployment this is hard to get back.',
      },
      {
        question: 'Can I check a fix in a script?',
        answer:
          "Yes. gregale debug verify exits with 0 when the route recovered, 1 when it still fails and 2 when there isn't enough traffic to tell.",
      },
      {
        question: 'Does a green result mean the bug is gone?',
        answer:
          'It means the outage is over. Gregale says recovered when under 5% of at least 50 requests fail, so a rare bug can still be there. Read the counts.',
      },
    ],
  },
  {
    slug: 'which-routes-got-slower-after-deploy',
    title: 'Which routes got slower after my last deploy?',
    summary:
      'Compare each route with itself on the previous version. One command lists the slower and failing routes. See a real run, the limits and the way back.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I find which endpoint got slower after a release?',
        answer:
          'Compare the p95 time of each route on the new version with the same route on the previous version. An average for the whole app hides a single slow route.',
      },
      {
        question: 'How much traffic do I need to detect a slower route?',
        answer:
          'Gregale reports a route when its p95 is at least 1.2 times the old one over at least 100 slower requests. Test quiet routes yourself before the release.',
      },
      {
        question: 'Should I compare with yesterday or with the last version?',
        answer:
          'With the last version. Monday differs from Sunday, and a campaign changes everything. The previous version on the same route is the fair comparison.',
      },
      {
        question: 'Will a bad release roll back by itself?',
        answer:
          'On Gregale a new version starts with 1% of the traffic and is watched for 30 minutes after it reaches 100%. In our run, rising server errors brought the old version back within seconds.',
      },
    ],
  },
  {
    slug: 'let-only-one-service-call-internal-api',
    title: 'How do I let only one service call my internal API?',
    summary:
      'List the allowed callers on the service itself, with methods and paths. Six real requests show what gets through and what is refused with a 403.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Is an internal address enough to protect a service?',
        answer:
          "No. Every other service in the same network can usually still call it. Add a list of allowed callers, so one hacked service can't reach all the others.",
      },
      {
        question: 'Do I need a token between my own services?',
        answer:
          'For most internal calls on Gregale, no. The platform knows which app a call comes from. You still have to check which customer the request is for.',
      },
      {
        question: 'Can I limit a caller to certain methods and paths?',
        answer:
          'Yes. In the Compose file you list methods and path prefixes for each caller. A rule for /charge covers /charge/42 but not /charges.',
      },
      {
        question: 'How do I add a caller list without breaking anything?',
        answer:
          'Start with every caller you find in the logs, release it, and watch for 403 answers for a week. Then remove the methods and paths that nobody uses.',
      },
    ],
  },
  {
    slug: 'several-functions-behind-one-url',
    title: 'How do I put several functions behind one URL?',
    summary:
      'Make one function the entry and give the others their paths. One YAML file, seven real requests, and when a single function is the better choice.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Which function answers when two routes match?',
        answer:
          'On Gregale the longer path wins. With /users/* and /users/admin/*, a request for /users/admin/keys goes to the admin function.',
      },
      {
        question: 'Do I need CORS between the functions?',
        answer:
          'No, if the browser calls all of them through one address. Every path then has the same origin.',
      },
      {
        question: 'Can the functions use different languages?',
        answer:
          'Yes. A Python function can sit next to Node.js and Go functions in the same project. Each one is built and scaled on its own.',
      },
      {
        question: 'Should I split one function into several?',
        answer:
          'Only with a reason, such as one route that needs far more memory, another language or a second team. Each extra function has its own first start after a quiet time.',
      },
    ],
  },
  {
    slug: 'fail-ci-when-production-secret-is-missing',
    title: 'How do I fail CI when production is missing a secret?',
    summary:
      'Keep a list of secret names in the repository and compare it with production in CI. Includes the job, the exit codes and three surprises.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: "Why doesn't CI notice a missing secret by itself?",
        answer:
          "In GitHub Actions a secret that isn't set is an empty string, and the job carries on. You need a step that compares the names with what production has.",
      },
      {
        question: 'Is it safe to keep the list of secret names in Git?',
        answer:
          "Yes, if it holds only names. Never put values in it. The check reads names and status, and doesn't show a value either.",
      },
      {
        question: 'Should the check run before or after the deployment?',
        answer:
          'After it. On Gregale a secret that was set while the app was asleep stays pending until the app starts, and the check reports that as a failure too.',
      },
      {
        question: 'Does the check find a wrong value?',
        answer:
          'No. A test key in production has the right name. Send one real request after each release to catch that.',
      },
    ],
  },
  {
    slug: 'share-one-secret-across-apps',
    title: 'How do I share one secret across several apps?',
    summary:
      'Store the value once and link each app to it. Rotate it everywhere with one command and undo it with another. Tested with two apps in production.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I rotate a key that several apps use?',
        answer:
          'Create the new key at the provider, change the shared value, restart the apps, and send one real request through each. Turn the old key off last.',
      },
      {
        question: 'What happens if one app needs a different value?',
        answer:
          "On Gregale the app's own secret wins over the shared one. That app doesn't change when you rotate the group, and the group's page says so.",
      },
      {
        question: 'Can I undo a wrong secret change?',
        answer:
          'Yes. Earlier values are kept, encrypted, for 30 days, at most ten for each key. After a leak, delete the earlier values too.',
      },
      {
        question: 'Should every app use the same API key?',
        answer:
          "Not if the provider can create several. Give each app its own key with only the permissions it needs, so a leak in one app doesn't open the others.",
      },
    ],
  },
  {
    slug: 'keep-npm-token-out-of-docker-image',
    title: 'How do I keep an npm token out of my Docker image?',
    summary:
      'Mount the token for one build step, so it never lands in the image. The Dockerfile, a way to check it, and what to do if a token has already leaked.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Is it safe to pass an npm token as a build argument?',
        answer:
          'No. Build arguments stay in the image history, and anyone who can pull the image can read them. Use a secret mount.',
      },
      {
        question: 'Can I delete the .npmrc file in a later Dockerfile step?',
        answer:
          'That only hides it. The earlier layer still holds the file and is part of the image. Mount the token so it is never written to a layer.',
      },
      {
        question: 'Can a package steal my npm token during the install?',
        answer:
          'Yes, if it runs an install script while the token is mounted. Use a read-only token, and skip scripts with npm ci --ignore-scripts if your packages allow it.',
      },
      {
        question: 'What do I do if a token was in an image?',
        answer:
          "Create a new token and turn the old one off at npm. A new image doesn't help by itself, because the old one still exists.",
      },
    ],
  },
  {
    slug: 'timeouts-retries-between-services-without-charging-twice',
    title: 'How do I retry calls between services without charging twice?',
    summary:
      'Set a deadline, retry only what is safe, and send one idempotency key per order. Our slow payment service charged twice without the key.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can a payment call fail and still charge the customer?',
        answer:
          "Yes. In our test the caller gave up after two seconds, but the charge was saved a second later. The caller can't tell a lost answer from a lost request.",
      },
      {
        question: 'What should I use as an idempotency key?',
        answer:
          "Something that belongs to the order, such as order-123. Don't make a new key for each try, because then every retry looks like a new payment.",
      },
      {
        question: 'How long should a timeout between services be?',
        answer:
          'A little longer than a slow but healthy answer. If 99 of 100 answers arrive within 800 ms, two seconds is a good start. The outer deadline must be longer than the inner ones.',
      },
      {
        question: 'Is a POST request retried automatically?',
        answer:
          'On Gregale, not unless you allow it. Istio retries twice by default, so check that setting before you put a payment behind it.',
      },
    ],
  },
  {
    slug: 'let-coding-agent-set-up-app-without-seeing-secrets',
    title: 'How can a coding agent set up an app without seeing secrets?',
    summary:
      "The agent asks for a secret by name and you type the value on a one-time page. What that protects, what it doesn't, and how to do it by hand.",
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Is it safe to paste an API key into a coding agent?',
        answer:
          'No. The key ends up in the conversation history, often on a server, and stays valid. If you did it, make a new key at the provider.',
      },
      {
        question: 'Can the agent still get the key from my code?',
        answer:
          "Yes, if it adds code that prints the key and then reads the logs. Use a key with few permissions, and review changes that touch the secret's name.",
      },
      {
        question: 'How long does the one-time link work?',
        answer:
          "15 minutes on Gregale, and only while you are signed in. Somebody else who finds the link can't use it.",
      },
      {
        question: 'How do I do this without a special tool?',
        answer:
          "Ask the agent for the exact command and run it yourself in a terminal it doesn't read. Then tell it that the secret is set.",
      },
    ],
  },
  {
    slug: 'write-deploy-rules-in-agents-md',
    title: 'How do I write deploy rules in AGENTS.md for every agent?',
    summary:
      'Write exact commands, exit codes and what needs your OK. In our small test, agents without the commands planned a wrong deployment four times of four.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'What should AGENTS.md say about deployments?',
        answer:
          'A command that changes nothing, the deploy command with the app name, a way to check the result, what to do after a failure, and what to ask a person first.',
      },
      {
        question: 'Does Claude Code read AGENTS.md?',
        answer:
          'By default only when there is no CLAUDE.md in the folder or above it. If you have one, add the line @AGENTS.md to it.',
      },
      {
        question: 'Can AGENTS.md stop an agent from doing something dangerous?',
        answer:
          "No. An agent usually follows it, but it isn't a lock. Give the agent a key that can't delete, and let risky actions wait for a person.",
      },
      {
        question: 'How long should the deployment section be?',
        answer:
          'Less than a page. The agent reads it at the start of every task. If a deployment has more than three steps, put them in a script and name the script.',
      },
    ],
  },
  {
    slug: 'limit-which-ai-models-an-app-can-call',
    title: 'How do I stop one app from calling an expensive AI model?',
    summary:
      "Give each app a list of allowed models, a top answer size and calls per minute. See what the app gets when it breaks a rule, and what this can't stop.",
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I limit which OpenAI models an app can use?',
        answer:
          "Put a gateway between the app and the provider and give each app a list of allowed models. A provider key alone can't tell your apps apart.",
      },
      {
        question: "What does the app get when a model isn't allowed?",
        answer:
          'On Gregale a 403 with the code outbound_ai_model_not_allowed. In our test it came after 12 ms, and the model provider never saw the call.',
      },
      {
        question: 'Does a rate limit also limit the cost?',
        answer:
          "It slows spending down but doesn't stop it at an amount. Set a daily and a monthly cost limit as well.",
      },
      {
        question: 'Should users be able to choose the model?',
        answer:
          'Let them choose a word such as fast or careful, and pick the model on the server. A model name that comes from the browser can be changed by anyone.',
      },
    ],
  },
  {
    slug: 'remove-personal-data-from-prompts-before-model',
    title: 'How do I keep personal data out of prompts to an AI model?',
    summary:
      'Replace emails, card numbers and IBANs before the model sees them, and refuse prompts with API keys. With a real test of what still gets through.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Which personal data can a pattern filter find?',
        answer:
          'Things with a fixed shape: email addresses, card numbers, IBANs and API keys. It misses names, phone numbers, street addresses and dates of birth.',
      },
      {
        question: 'Should I replace the data or block the prompt?',
        answer:
          "Replace it when the model doesn't need the value. Block the prompt when the value should never have been there, such as an API key.",
      },
      {
        question: "Can personal data come back in the model's answer?",
        answer:
          'Yes, if the model can read your customer data. Check answers too, and make sure the model can only read what this user may see.',
      },
      {
        question: 'Does redacting prompts make me GDPR compliant?',
        answer:
          'No tool does. Sending less data helps, but you still need an agreement with the provider, a legal reason to use the data and a way to delete it.',
      },
    ],
  },
  {
    slug: 'which-team-or-project-drives-hosting-bill',
    title: 'Which team or project is driving my hosting bill?',
    summary:
      'Group the bill by project and owner, not by type of service. The commands, how to read GB-hours, and four steps to find the reason.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I split a hosting bill by team?',
        answer:
          "Put each team's apps into a project of their own and group the costs by project. On Gregale that is gregale billing costs --by project, without tags.",
      },
      {
        question: 'Why does the cost report show zero?',
        answer:
          'Every plan includes some usage, and costs start after it. Look at the GB-hours. The app with the most will be the first to cost you money.',
      },
      {
        question: 'What is a GB-hour?',
        answer:
          'Memory multiplied by running time. An app with 1 GB that runs for ten hours uses ten GB-hours, and so does one with 256 MB that runs for forty.',
      },
      {
        question: 'How do I split the cost of a shared service?',
        answer:
          "Give it a project of its own and don't divide it by guesswork. Otherwise people argue about the split and not about the service.",
      },
    ],
  },
  {
    slug: 'test-real-deployed-copy-with-own-database',
    title: 'Test a real deployed copy with its own database',
    summary:
      'One command deploys your app, its services and an empty Postgres, checks the answers and deletes it all. See the times, the CI setup and the limits.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I test my app against a real deployment in CI?',
        answer:
          'Deploy a temporary copy, send it requests and delete it. On Gregale, gregale test does this from one YAML file, and gregale test ci init writes a GitHub Actions workflow for it.',
      },
      {
        question: 'Does each test run get its own database?',
        answer:
          'Yes, if you set postgres: true. The run gets a new, empty PostgreSQL database, your migration runs against it, and both are deleted afterward. This needs the Hobby plan or above.',
      },
      {
        question: 'How long does a test on a deployed copy take?',
        answer:
          'Ours took just under five minutes for two small Node.js apps and a database. About four of those were the build and deployment. The requests themselves took two seconds.',
      },
      {
        question: 'Should these tests replace unit tests?',
        answer:
          'No. Use a deployed copy for settings, migrations and services finding each other. Keep rules and rare cases in unit tests, which run in seconds on every push.',
      },
    ],
  },
  {
    slug: 'test-app-when-dependency-fails',
    title: 'See what your app does when a service it calls fails',
    summary:
      'Make a dependency return errors or answer slowly on purpose, and check what your customer gets. Our run compares a simple app with a careful one.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I test what happens when an API I depend on is down?',
        answer:
          "Run a copy of your app and make the calls to that service fail on purpose. Then check your app's own answer, what it saved, and whether it works again once the service is back.",
      },
      {
        question: 'What should my app return when a dependency fails?',
        answer:
          "A 503 with a clear code and a Retry-After header if you can't finish the work. Save nothing half-done. A plain 500 tells the caller nothing about whether to try again.",
      },
      {
        question: 'What timeout should I set on calls to other services?',
        answer:
          "Shorter than the time your user will wait, and longer than the service's normal slow answers. One to three seconds suits most calls. The important part is having one at all.",
      },
      {
        question: 'Can I inject faults into production on Gregale?',
        answer:
          'Not with gregale test. It adds faults only to the temporary copies it creates, for at most five minutes, and removes them with the copies. It is in beta on every plan.',
      },
    ],
  },
  {
    slug: 'load-test-ci-compare-with-baseline',
    title: 'Load test in CI and compare with a saved baseline',
    summary:
      'A fixed limit passed while our endpoint got nine times slower. Comparing with a saved run caught it. One YAML file, local or in GitHub Actions.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I fail a build when an endpoint gets slower?',
        answer:
          'Save a load test report from your main branch, run the same test on each change and compare the p95 time. gregale test does this with --baseline and exits with 1 when a step is too slow.',
      },
      {
        question: 'What limit should I use for a performance regression?',
        answer:
          'Run the same code several times and set the limit above the spread. In our test 10% was too strict for answers under a millisecond: the same code failed two of three runs. 100% worked.',
      },
      {
        question: 'Do I need an account to run gregale test locally?',
        answer:
          'No. The local engine starts your app on your machine or CI runner and sends the traffic there. You need an account only for tests on real deployed copies.',
      },
      {
        question: 'Can a CI load test tell me how many users production can handle?',
        answer:
          'No. It runs on one shared machine without your real network, database or scaling. It is good at finding code that became slower. Test capacity on a deployed copy.',
      },
    ],
  },
  {
    slug: 'test-app-survives-sleep-and-wake',
    title: 'Test that your app survives sleep and wake',
    summary:
      'An app that wakes from sleep still has old values in memory. Ours gave out the same order number after every wake. How to test for it and fix it.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What can break when an app wakes from a snapshot?',
        answer:
          'Database connections that the other side has closed, timers, cached credentials, and any ID or random value made at startup. Code that works after a normal start can fail on the first request after a wake.',
      },
      {
        question: 'How do I test the first request after a wake?',
        answer:
          'Put the app to sleep, send one request and check the answer. gregale test does this with --profile restored for a snapshot wake and --profile cold for a fresh start.',
      },
      {
        question: 'Why does my database connection fail after a wake?',
        answer:
          "The app remembers a connection that was closed while it slept. Use a connection pool that opens a new one when an old one fails, and add an error handler so a closed connection doesn't stop the process.",
      },
      {
        question: 'Does every wake use a snapshot?',
        answer:
          "No. If a snapshot is missing or can't be used, the app starts from the beginning. That is slower but always works, so test both paths.",
      },
    ],
  },
  {
    slug: 'postgres-row-history-who-changed-what',
    title: 'See who changed a Postgres row, when, and undo it',
    summary:
      'Record the old value, the new value and the person for each change to a table, then undo one change without a restore. Tested with two users.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How can I see who changed a row in Postgres?',
        answer:
          "Postgres doesn't keep this by default. Add a trigger or an extension that records each change in the same transaction. Gregale's Data API adds it with gregale data-api history add.",
      },
      {
        question: 'Can I undo one change without restoring the database?',
        answer:
          'Yes, if the old values were recorded. Gregale writes them back and refuses if someone has changed the same column since. A restore is better when you lost a whole table.',
      },
      {
        question: 'Should an audit history store sensitive columns?',
        answer:
          'No. Leave out card digits, password hashes and anything you might have to delete on request. On Gregale, --exclude keeps a column out of every entry.',
      },
      {
        question: 'Is row history the same as an audit log?',
        answer:
          "Not quite. It shows who changed what, but a database administrator could edit it, and it doesn't record who read a row. Copy it to storage nobody can change if you need proof.",
      },
    ],
  },
  {
    slug: 'run-code-when-postgres-row-changes',
    title: 'Run code when a Postgres row changes, reliably',
    summary:
      'Send a signed webhook when one column changes to the value you care about. Ours arrived 0.3 seconds later, and only once. Setup and trade-offs.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I call a webhook when a Postgres row changes?',
        answer:
          "Record the change with a trigger in the same transaction, then deliver it from a separate process that retries. Gregale's Data API does both: you name the table, the column and the URL.",
      },
      {
        question: 'Is LISTEN and NOTIFY enough for webhooks?',
        answer:
          'Not on its own. A notification is lost if nobody is listening at that moment. It works well for updating an open screen. For work that must happen, store the change first.',
      },
      {
        question: 'Can the same change be delivered twice?',
        answer:
          'Yes. Delivery is at least once, so a retry can repeat a message. Store the message ID and skip one you have already handled.',
      },
      {
        question: 'Which plan includes change hooks?',
        answer:
          "Hobby, Pro and Scale, as part of the Data API, which is in beta. The webhooks count toward your plan's webhook limit.",
      },
    ],
  },
  {
    slug: 'prove-postgres-backup-restores',
    title: 'Prove that your Postgres backup really restores',
    summary:
      'A restore drill makes a copy from a past moment, checks rows in it and deletes it. See our passing run, one that failed, and a CI check.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I test a Postgres backup?',
        answer:
          'Restore it to a separate database, run a query that would fail if data were missing, and delete the copy. Do it on a schedule, because a backup that worked in spring can be broken by autumn.',
      },
      {
        question: 'What should a restore test check?',
        answer:
          'That a row written just before the restore point is there and one written just after it is not. This proves you got the right moment and not only a database that starts.',
      },
      {
        question: 'How often should I run a restore drill?',
        answer:
          'Once a week suits most small teams, and once a day if the data is your business. Also run one after changing the database version, provider or backup settings.',
      },
      {
        question: 'Does a restore drill affect production?',
        answer:
          "On Gregale the drill works on a temporary copy, and your database and apps aren't changed. The copy uses one branch slot while it exists and is billed like any branch.",
      },
    ],
  },
  {
    slug: 'limit-failed-login-attempts',
    title: 'Stop password guessing without slowing real users',
    summary:
      "Count only failed sign-ins, so correct ones are never limited. One rule, no code in your app, with our test results and what it can't stop.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I limit failed login attempts?',
        answer:
          'Count 401 answers for each IP address and username, and refuse more after a few. On Gregale, a throttle rule with --throttle-count-status 401 does this before the request reaches your app.',
      },
      {
        question: 'How many failed logins should I allow?',
        answer:
          'Five at once and then one every ten seconds is a reasonable start. It gives a person room for typing mistakes and leaves a guessing script about 8,600 tries a day.',
      },
      {
        question: 'Should I limit by IP address or by username?',
        answer:
          'By both together, plus a separate limit for each address. Counting by username alone lets anyone lock a person out. Counting by address alone punishes offices that share one.',
      },
      {
        question: 'Does a login rate limit stop stolen passwords?',
        answer:
          'No. If the password is right, the sign-in looks normal. Use multi-factor sign-in and check new passwords against lists of leaked ones.',
      },
    ],
  },
  {
    slug: 'host-client-backends-for-agency',
    title: 'Host small backends for many agency clients',
    summary:
      'One code base, one sleeping copy for each client. We ran seven, updated five with one script in under five minutes, and did the math for twenty.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the simplest way to host backends for many clients?',
        answer:
          'Write the code once and deploy one copy for each client with a different setting. A broken update then hits one client, and copies that sleep when idle cost nothing while nobody uses them.',
      },
      {
        question: 'Should agency clients share one database?',
        answer:
          "One database with a client column is the least work. Set the client in the app's settings and never read it from the request. Use separate databases when a contract asks for it.",
      },
      {
        question: 'How do I update all client apps at once?',
        answer:
          'Loop over a file with all app names and stop at the first failure. Put your own demo on the first line, so a broken version stops there. Ours took 280 seconds for five clients.',
      },
      {
        question: 'How much does it cost to host 20 small client backends?',
        answer:
          "On Gregale's Pro plan, $30 a month covers 25 apps and 1,000 GB-hours. With 256 MB each, that is about 194 hours of use per client a month, or six hours a day.",
      },
    ],
  },
  {
    slug: 'build-paid-saas-backend-stripe-postgres',
    title: 'Build a paid SaaS backend with Stripe and Postgres',
    summary:
      'Accounts, API keys, a limit for each plan and a payment handler that changes the plan once. Full code, tested in production with repeated events.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I connect a Stripe payment to a customer in my database?',
        answer:
          "Set client_reference_id to your customer's ID when you create the Checkout Session. Stripe sends it back in the checkout.session.completed event, and you change the plan of that customer.",
      },
      {
        question: 'How do I handle the same Stripe webhook twice?',
        answer:
          'Save the event ID in a table with a unique key, in the same transaction as the plan change. If the ID is already there, change nothing and answer 200.',
      },
      {
        question: 'Should I upgrade the plan on the success page?',
        answer:
          "No. The customer can close the browser before it opens, and anyone can type the address. Change the plan only when Stripe's signed event arrives.",
      },
      {
        question: 'Can a small SaaS backend scale to zero?',
        answer:
          "Yes. The API, the payment handler and the database can all sleep when nobody uses them. Stripe's events must be stored somewhere that is awake, which Gregale does for you.",
      },
    ],
  },
  {
    slug: 'build-live-support-chat-scale-to-zero',
    title: 'Build a live support chat that sleeps when it is quiet',
    summary:
      'Visitors stay connected while your app sleeps. A message after seven quiet minutes was saved in half a second. Node.js, Postgres and no chat library.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can an app with WebSockets scale to zero?',
        answer:
          "Yes, if something else holds the connections. On Gregale, managed realtime (beta) keeps the visitor's WebSocket open and calls your app only when a message arrives.",
      },
      {
        question: 'What happens to a chat message when the visitor has left?',
        answer:
          'Save the answer in the database before you send it. When the visitor comes back, load the saved messages after the connection opens.',
      },
      {
        question: 'How many visitors can be connected at once?',
        answer:
          'On Gregale it is 200 on Hobby, 1,000 on Pro and 5,000 on Scale for the whole account. Connect only when someone opens the chat window, because each open tab counts.',
      },
      {
        question: 'Should I build a support chat or buy one?',
        answer:
          "Buy one if chat isn't special for your business. You get an inbox, a phone app and saved answers at once. Build it when the chat must know your own data, such as the open order.",
      },
    ],
  },
  {
    slug: 'build-pdf-intake-extract-data-llm',
    title: 'Turn uploaded PDF invoices into database rows with an LLM',
    summary:
      'The upload starts the work, a model reads the fields, and your code checks the total before it is saved. With the ordering mistake we made first.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I extract data from a PDF invoice with an LLM?',
        answer:
          'Take the text out of the PDF first, for example with unpdf, and ask the model for a few named fields as JSON. Then check the answer against the text before you save it.',
      },
      {
        question: 'How do I stop an LLM from inventing an invoice total?',
        answer:
          "Look for the total in the file's text. If the number isn't printed there, send the invoice to a person. Also tell the model to answer null for anything it can't find.",
      },
      {
        question: 'How do I process a file right after upload?',
        answer:
          'Let the bucket call your app for each new file. On Gregale you add a trigger to the bucket in gregale.yaml, and a failed event is sent again.',
      },
      {
        question: 'Does this work for scanned PDFs?',
        answer:
          'No. A scan has no text, so the app sends it to a person. For many scans, use a service that reads pictures, such as Google Document AI or Amazon Textract.',
      },
    ],
  },
  {
    slug: 'build-ai-assistant-with-history-and-limits',
    title: 'Build an AI assistant with memory and a limit per user',
    summary:
      'Save the chat in Postgres, stream the answer, and give each user a daily limit. Includes why our first limit refused every single question.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I give an AI assistant memory for each user?',
        answer:
          "Save each question and answer in a table with the user's ID. Send the last ten or twenty messages with each new question, because the model itself remembers nothing.",
      },
      {
        question: 'How do I limit AI usage for each user?',
        answer:
          "Count tokens for each user and day, and refuse when the limit is reached. Gregale's AI gateway does it with --user-daily-tokens and a header that names the user.",
      },
      {
        question: 'Why does my token limit refuse the first request?',
        answer:
          'Many gateways count the question plus max_tokens before they send anything. If max_tokens is larger than the limit, no request can pass. Set the limit well above one full answer.',
      },
      {
        question: 'How much chat history should I send to the model?',
        answer:
          'As little as the answer needs. Each old message costs input tokens again with every question. We send the last twelve messages.',
      },
    ],
  },
  {
    slug: 'build-nightly-report-email-postgres',
    title: 'Send a daily sales report by email, exactly once',
    summary:
      'One query, one email API and a table with one row per day. The email service was down in our test, and the report still arrived once.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I send a daily email report from Postgres?',
        answer:
          'Run a scheduled job each morning that sums up yesterday, sends the email and then writes a row for that day. If the row exists, the job stops.',
      },
      {
        question: 'How do I make sure a scheduled email is sent only once?',
        answer:
          'Write a row for the day after sending, and check it first. Also send an idempotency key such as sales-2026-12-21, so the email service ignores a second try.',
      },
      {
        question: 'Why is my daily report missing late sales?',
        answer:
          'The query probably uses UTC days. A sale at 23:30 in New York is already the next day in UTC. Use at time zone with the zone of your business.',
      },
      {
        question: 'What happens if the report job fails?',
        answer:
          'Schedule it two or three times each morning. When the first run fails, the next one sends the report, and the others do nothing. Add an alert for failed runs.',
      },
    ],
  },
  {
    slug: 'build-refund-approval-that-waits-days',
    title: 'Build a refund approval that can wait for days',
    summary:
      'Ask a manager, wait up to a week while the app sleeps, then pay once. In our tests the payment call came twice, and a key saved us.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I pause code for days until someone approves?',
        answer:
          'Use a workflow engine that saves each step. The code waits for an event, the app goes to sleep, and the run continues when the answer arrives. On Gregale this is waitForEvent.',
      },
      {
        question: 'How do I avoid refunding a customer twice?',
        answer:
          'Send an idempotency key with the payment call, the same on every try. Stripe then returns the first result again and makes no second refund.',
      },
      {
        question: 'What happens to waiting approvals when I deploy a new version?',
        answer:
          'In our test on Gregale, runs that were waiting finished on the version on which they had started. Test this on your own system before you change the steps.',
      },
      {
        question: 'What if nobody answers the approval request?',
        answer:
          'Give the wait a limit, such as seven days. When it is over, tell someone and end the run without paying. Never treat silence as a yes.',
      },
    ],
  },
  {
    slug: 'build-internal-admin-tool-postgres-api',
    title: 'Build an internal admin tool with rules in Postgres',
    summary:
      'Support can write notes, only a manager can give credit, and every change has a name. Two tables, a few commands and no server code.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I build an internal admin tool without a backend?',
        answer:
          "Put an API in front of Postgres that checks each person's login, and write the rules in the database. The tool can then be a plain web page that calls the API.",
      },
      {
        question: 'How do I let only managers change a value in Postgres?',
        answer:
          "Use a row rule that checks the role in the person's token. On Gregale, data-api policy add with --write-roles manager writes that rule as a SQL file.",
      },
      {
        question: 'Why does my update return 200 but change nothing?',
        answer:
          'A row rule stopped it. Postgres reports zero changed rows, not an error. Ask for the changed rows in the answer and treat an empty list as not allowed.',
      },
      {
        question: 'Should I use Retool or build my own admin tool?',
        answer:
          'Retool is quicker for many tables and forms. Build your own when you want one small page and rules that also hold for scripts and other tools.',
      },
    ],
  },
  {
    slug: 'build-price-tracker-cron-postgres',
    title: 'Build a price tracker with a schedule and Postgres',
    summary:
      'Read the price from a product page every hour, save it when it changes, and get one message when it is low enough. About 65 lines of Node.js.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I track the price of a product automatically?',
        answer:
          'Run a job every hour that reads the product page, takes the price from its JSON-LD block, and saves it when it has changed. Send a message when it falls below your limit.',
      },
      {
        question: "Where is the price in a product page's HTML?",
        answer:
          'Many shops put it in a script block of type application/ld+json for search engines. It changes less often than the design of the page.',
      },
      {
        question: 'How do I avoid getting the same price alert again and again?',
        answer:
          'Send the message only when the price has just fallen, not each time it is low. Compare it with the last saved price, and save the new one after the message is sent.',
      },
      {
        question: "Is it allowed to read prices from a shop's website?",
        answer:
          'It depends on the shop. Read its terms and its robots.txt, ask rarely, and use its API if there is one. Stop if you are blocked.',
      },
    ],
  },
  {
    slug: 'build-launch-day-waitlist',
    title: 'Build a waitlist page that survives launch day',
    summary:
      'Serve the page from a cache and protect only the form. 998 of 1,000 page views never reached our app. With the setup that broke our cache first.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I keep my waitlist page online during a traffic spike?',
        answer:
          'Serve the page from a cache and keep the form on a second page. In our test, 998 of 1,000 views came from the cache, and the app did almost nothing.',
      },
      {
        question: 'How do I stop bots from filling my waitlist?',
        answer:
          'Limit sign-ups for each address and check that the visitor is a real browser. Later, send an email with a link and count only the people who confirm.',
      },
      {
        question: 'Why does my page skip the cache for some visitors?',
        answer:
          "They probably have a cookie. Many caches don't store or serve pages for requests with cookies. A bot check on the whole site gives everyone a cookie, so put it only on the form.",
      },
      {
        question: 'What should a waitlist say when the email is already on it?',
        answer:
          'The same as for a new address. A different answer lets anyone check whether a certain person has signed up.',
      },
    ],
  },
  {
    slug: 'coding-agent-builds-and-ships-feature',
    title: 'A coding agent ships a feature, and we undo it',
    summary:
      'Claude Code wrote a change, tested the exact new version in production without visitors, and switched. Then we took it back in a second.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can a coding agent deploy to production safely?',
        answer:
          'Yes, if the new version first gets no visitors, the agent tests that exact version, and switching is a separate step. You also need a quick way back.',
      },
      {
        question: 'How do I let Claude Code deploy my app?',
        answer:
          'Connect it with gregale mcp connect and choose in the browser which apps it may touch. It gets its own identity, so you never share a password or an API key.',
      },
      {
        question: 'How do I undo what an agent deployed?',
        answer:
          'Run gregale mcp connection undo with --plan to see the changes, and then undo one or all of them. In our test the old version was back in about one second.',
      },
      {
        question: 'Does undoing a deploy remove new data?',
        answer:
          'No. Bookings made with the new version stayed in the database. Make a backup or a database branch first if a feature changes existing data.',
      },
    ],
  },
  {
    slug: 'why-every-vm-has-the-same-ip',
    title: 'Why every one of our VMs has the same IP address',
    summary:
      'Each app on Gregale believes it is 10.0.0.2. It looks like a mistake, but it is what lets one saved copy of an app start many times.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can two virtual machines have the same IP address?',
        answer:
          'Yes, if each one lives in its own separate network. On Linux that is a network namespace. The host translates the addresses on the way out, so the machines never meet.',
      },
      {
        question: 'Why does a VM snapshot make IP addresses difficult?',
        answer:
          'The address is part of the saved memory. If you start ten copies from one snapshot, all ten have the same address. Changing it after the start takes time and breaks open connections.',
      },
      {
        question: 'How do Firecracker platforms give each VM a network?',
        answer:
          'Usually with a TAP device and address translation on the host. Gregale also puts each machine in its own network namespace, so all of them can use one inner address.',
      },
      {
        question: 'Can my app see its public address from inside?',
        answer:
          'Not on its network interface. It sees 10.0.0.2. Use a setting or the Host header of a request if the app needs its public name.',
      },
    ],
  },
  {
    slug: 'restore-one-snapshot-many-times-random-numbers',
    title: 'One snapshot, many copies: what about random numbers?',
    summary:
      "We woke the same saved app five times. One Go function gave the same number five times. What repeats, what doesn't, and how to repair it.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Do VM snapshots break random numbers?',
        answer:
          "They can. A generator that keeps its state in the program's memory continues from the same point in every copy. Generators that ask the system each time get new numbers.",
      },
      {
        question: 'Is crypto/rand safe after a snapshot restore?',
        answer:
          'In our test it gave a new number after each of five wakes, while math/rand repeated its number. Use crypto/rand for keys, tokens and passwords in any case.',
      },
      {
        question: 'Does Math.random repeat after a snapshot restore?',
        answer:
          "It didn't in our Node.js test on Gregale, and neither did randomUUID. An ID that the app had made at startup was the same in all five copies.",
      },
      {
        question: 'How do I reseed my app after it wakes?',
        answer:
          'Run code after each restore that makes a new seed. For Go apps on Gregale, reseed.OnRestore in the SDK calls your function with 32 fresh random bytes.',
      },
    ],
  },
  {
    slug: 'why-every-build-gets-its-own-vm',
    title: 'Why every build gets its own virtual machine',
    summary:
      'A build runs code from strangers. We give each one a new machine and delete it after. 17 of our own builds show what that costs in seconds.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why is it risky to build apps in shared containers?',
        answer:
          "A build runs install scripts from many packages. Containers on one server share its kernel, so one bad script and one kernel bug can reach other customers' builds.",
      },
      {
        question: 'How long does it take to start a new VM for each build?',
        answer:
          'In 17 of our builds, the machine was ready after 0.2 to 3.8 seconds. The build itself took between 5 and 17 seconds.',
      },
      {
        question: 'How can I check whether my build server is shared?',
        answer:
          'Print the boot ID and the uptime in a build step, and run it twice. A new machine has a different ID each time and has been awake for only a few seconds.',
      },
      {
        question: 'Can a build use as much memory as it wants?',
        answer:
          'No. The size of the virtual machine is the limit. A build that needs more fails alone, and no other build or app on the server becomes slower.',
      },
    ],
  },
  {
    slug: 'why-we-bill-plan-memory-not-measured-memory',
    title: 'Why we bill the memory you set, not what you use',
    summary:
      'Billing by real use sounds fairer. We measured six apps, looked at how others charge, and still chose the size you set. Here is why.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between billing by set memory and used memory?',
        answer:
          'Set memory is the size you choose, times the seconds the app runs. Used memory is measured while it runs, so a leak or a large cache makes the bill grow.',
      },
      {
        question: 'How does Gregale charge for memory?',
        answer:
          "It takes the size you set plus 8 MB, for each second the app is awake. Sleeping apps cost nothing. What the app really uses doesn't change the bill.",
      },
      {
        question: 'How do I choose the right memory size for my app?',
        answer:
          'Look at the highest use over a normal week and add some room. Small Node.js apps in our test used 67 to 122 MB, so 128 or 256 MB was enough.',
      },
      {
        question: 'When is billing by used memory better?',
        answer:
          'When a small app must run all day and its use is low and steady. Then you pay for little. For apps that sleep most of the day, the hours matter more.',
      },
    ],
  },
  {
    slug: 'bugs-we-found-writing-our-own-guides',
    title: 'Six bugs we found by following our own guides',
    summary:
      'We run every command in our guides in production. That found six platform bugs our tests had missed, and four in our own examples.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why should you test your own documentation?',
        answer:
          'A guide starts from zero, uses features together and shows the error messages. That finds bugs that tests miss. Ours found six platform bugs in one week.',
      },
      {
        question: 'How do I test the examples in my docs?',
        answer:
          'Follow the page in a new account and copy each command. Then break one thing on purpose, such as a wrong key, and read the error as a new customer.',
      },
      {
        question: 'Should a company write about its own bugs?',
        answer:
          'We think so, when it says what happened, what is fixed and what is still open. Customers will meet the bugs anyway, and a clear page saves them time.',
      },
      {
        question: 'Do guides replace automated tests?',
        answer:
          'No. They find the first case, and a test keeps it from coming back. For each merged fix on our page there is a new test.',
      },
    ],
  },
  {
    slug: 'move-memory-heavy-route-to-own-app',
    title: 'Move one memory-heavy route to its own app',
    summary:
      'One report route can make you pay for a large server all day. Find which route sets the size, move it to its own app and shrink the rest.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I find which route uses the most memory?',
        answer:
          'Measure memory for each route over a normal day and look for one that is there when memory jumps but runs rarely. On Gregale, gregale metric resources APP shows this for each route. On other hosts, log the memory before and after each request.',
      },
      {
        question: 'Can I give one route more memory than the others?',
        answer:
          'Most hosts set memory for a whole app or service, so the route needs its own. Deploy the same code twice, give one copy more memory, and send the route to it. Gregale can do these steps for you.',
      },
      {
        question: 'Does the address of the route change?',
        answer:
          'No. A rule on the original app sends the route to the new app. Visitors and your code keep using the same address.',
      },
      {
        question: 'When is a split a bad idea?',
        answer:
          'When the route runs all day, because you then pay for two apps, or when it uses data that other routes keep in memory. If it takes minutes, make it a background job instead.',
      },
    ],
  },
  {
    slug: 'cache-api-responses-while-app-sleeps',
    title: 'Serve cached pages while your app stays asleep',
    summary:
      'Visitors got answers for five minutes while the app behind the page slept. The rule, how old an answer can get, and what is never cached.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can a cache answer while my app is scaled to zero?',
        answer:
          'Yes, if the cache is outside the app. An edge cache keeps a copy and serves it without starting the app. In our test the app slept for five minutes while requests kept getting answers.',
      },
      {
        question: 'Why does my app keep waking up even with a cache?',
        answer:
          'Usually because of background refreshes. When a copy gets old, the cache asks the app for a new one. On Gregale, --cache-refresh-only-when-awake stops those requests from waking it.',
      },
      {
        question: 'How old can a cached answer be?',
        answer:
          'Add the two times in the rule. With 30 seconds fresh and 300 seconds stale, up to five and a half minutes. After that the next visitor waits for a new copy.',
      },
      {
        question: 'Is it safe to cache pages for signed-in users?',
        answer:
          'No. Gregale sends every request with a cookie or an Authorization header to your app, and never stores answers that set a cookie or are marked private.',
      },
    ],
  },
  {
    slug: 'run-container-image-once',
    title: 'Run a container image once in the cloud',
    summary:
      'Like docker run, but in the cloud: one command, the output and the exit code. See first and repeat times, limits and when a job fits better.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I run a Docker image in the cloud without creating a service?',
        answer:
          'Yes. gregale run --image starts it once, prints the output and returns its exit code. Fly.io has fly machine run --rm, and Cloud Run has jobs, which stay until you delete them.',
      },
      {
        question: 'How long does a one-time container run take to start?',
        answer:
          'In our test, a small Alpine image took 21 seconds the first time and 3.4 after that. A larger Python image took 80 seconds the first time, most of it pulling and preparing the image.',
      },
      {
        question: 'Can I share a folder from my computer with the container?',
        answer:
          'Not with gregale run. Send a file on standard input with -i, or read and write object storage. If you need a shared folder, use docker run on your own machine.',
      },
      {
        question: 'Which Gregale plans include image runs?',
        answer:
          "Hobby, Pro and Scale. It is a preview feature, so details can change. Runs use your plan's limits for memory, time and number at once.",
      },
    ],
  },
  {
    slug: 'readable-stack-traces-minified-node',
    title: 'Readable stack traces from a minified Node.js app',
    summary:
      'Source maps turn index.js:1:297 back into your file and line, and stop one bug from being filed twice after a build. Tested over three releases.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I get readable stack traces in Node.js?',
        answer:
          'Build with source maps and start with node --enable-source-maps. Your logs then show the original files and lines. No other tool is needed for that.',
      },
      {
        question: 'Why did an old error show up as a new issue after a deploy?',
        answer:
          'The minifier probably gave the function another short name. The tracker compares names, so it sees a new bug. Source maps, or not minifying server code, prevent this.',
      },
      {
        question: 'Should I minify server-side JavaScript?',
        answer:
          'Usually not. Minifying saves download time in a browser, and nobody downloads your server bundle. Leaving it readable makes errors, profiles and debugging easier.',
      },
      {
        question: 'Are my source maps uploaded to Gregale?',
        answer:
          'Not with the setup on this page. The reporter reads the maps inside your app and sends only the original file, function and line.',
      },
    ],
  },
  {
    slug: 'pg-restore-single-table',
    title: 'Restore a single table from a pg_dump backup',
    summary:
      'Restore one table into a scratch database with pg_restore -t, copy back the rows you need, and use a -L list when you need its keys and indexes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I restore one table from a pg_dump file?',
        answer:
          "Restore it into a scratch database with pg_restore -d scratch -t orders backup.dump, then copy the rows you need into production with psql's \\copy. The dump must be in custom, directory or tar format.",
      },
      {
        question: 'Why is my restored table missing its primary key and indexes?',
        answer:
          "pg_restore's -t flag, unlike pg_dump's, doesn't include objects that belong to the table, such as indexes. In our test it also left out the primary key, the foreign key and the id default.",
      },
      {
        question: 'How do I restore a table with its indexes and constraints?',
        answer:
          'Write a list with pg_restore -l, keep the entries for the table, its sequence, default, data, primary key and indexes, and restore with pg_restore -L list.toc.',
      },
      {
        question: 'Can I restore one table from a plain SQL dump?',
        answer:
          'Not with pg_restore. Load the whole .sql file into a scratch database with psql -f, then copy the rows you need across.',
      },
    ],
  },
  {
    slug: 'canary-vs-blue-green-vs-rolling-deployment',
    title: 'Canary vs blue-green vs rolling deploys under a capacity limit',
    summary:
      'Canary, blue-green and rolling deploys under the same bad release and the same check: extra capacity, failed requests and time to recover.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the difference between canary and blue-green deployment?',
        answer:
          'Blue-green starts a full second copy of the app and moves all traffic at once, so it needs double capacity. A canary sends a small share of traffic, such as 1%, to the new release first and moves up only while it stays healthy.',
      },
      {
        question: 'Which deployment strategy fails the fewest requests?',
        answer:
          'In our simulation of a release that failed one request in five, with the same 15-second check, the canary failed 12–14 requests, a rolling deploy 350–369 and blue-green 440.',
      },
      {
        question: 'How much extra capacity does each deployment strategy need?',
        answer:
          'For N serving instances: blue-green needs 2N at its peak, a rolling deploy with maxSurge 1 needs N + 1, and a canary with a traffic router needs N + 1.',
      },
      {
        question: 'Why is rolling back a rolling deployment slow?',
        answer:
          'The rolling deploy has already stopped old instances, so going back means starting them again. In our test that took 9–10 seconds with a 1.5-second startup; blue-green and the canary only moved traffic.',
      },
    ],
  },
  {
    slug: 'github-actions-rollback-after-failed-smoke-test',
    title: 'Roll back from GitHub Actions after a failed smoke test',
    summary:
      'Roll back from GitHub Actions when an external smoke test fails, without undoing a newer release: curl flags that hide failures, and a guarded rollback.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I roll back a deployment in GitHub Actions when a smoke test fails?',
        answer:
          'Run the rollback in a step with if: failure(), and pass it the deployment ID the deploy step created, so it acts only if that release is still the one serving traffic.',
      },
      {
        question: 'Why does my curl smoke test pass when the app returns 500?',
        answer:
          'Without --fail, curl exits 0 for any HTTP status it receives. Add --fail (or -f) so a 4xx or 5xx exits 22, and --max-time so a hanging app fails too.',
      },
      {
        question: 'Should a smoke test use curl --retry?',
        answer:
          'Carefully. curl treats 500 and 503 as transient and retries them; in our test --retry 3 turned a route that failed two requests in three into a pass.',
      },
      {
        question: 'Can a late GitHub Actions job roll back a newer release?',
        answer:
          'Yes, if it rolls back to the previous release. A deploy from another workflow or a laptop skips the concurrency group, so check that your own deployment is still serving before you roll back.',
      },
    ],
  },
  {
    slug: 'block-breaking-schema-change-before-merge',
    title: 'Block a breaking Postgres schema change before merge',
    summary:
      "A migration that applies in CI can still break the release serving traffic. Three checks we tested: a copy with rows, the old release's queries, and squawk.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does a breaking migration pass CI?',
        answer:
          "CI usually migrates an empty database and runs the new code's tests. A NOT NULL column applies to empty tables, and a rename only breaks the previous release, which CI never runs.",
      },
      {
        question: 'How do I test a migration against the release that is still serving?',
        answer:
          'Keep a small file of the SQL each release runs, migrate a copy of the database, and run the file from the last release tag against it. In our test that caught a column rename that applied cleanly.',
      },
      {
        question: 'Does squawk catch breaking Postgres migrations?',
        answer:
          'It flagged both breaking changes in our test, renaming-column and adding-required-field, but it also exited 1 on a safe ADD COLUMN until lock_timeout and statement_timeout were set.',
      },
      {
        question: 'How do I add a NOT NULL column without breaking the old release?',
        answer:
          'Give it a constant default: ADD COLUMN tenant_id bigint NOT NULL DEFAULT 0. On PostgreSQL 11 and later it skips the table rewrite; on 50,000 rows it took 5 ms and the old insert still worked.',
      },
    ],
  },
  {
    slug: 'rds-proxy-vs-pgbouncer',
    title: 'RDS Proxy vs PgBouncer under a burst of short connections',
    summary:
      "A 200-client connection burst through PgBouncer, a SET that leaked to other clients, and RDS Proxy's pinning rules and price per vCPU, checked December 2026.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is RDS Proxy better than PgBouncer?',
        answer:
          "Neither wins everywhere. RDS Proxy is managed and pins clients that change session state, but works only inside the database's VPC and bills per database vCPU. PgBouncer runs anywhere and shares more, but session state leaks unless your code avoids it.",
      },
      {
        question: 'How much does RDS Proxy cost?',
        answer:
          'In US East it is $0.015 per vCPU-hour of the database, minimum 2 vCPUs, so $21.90 a month for a 2 vCPU instance. On Aurora Serverless v2 it is $0.015 per ACU-hour with an 8 ACU minimum, $87.60 a month.',
      },
      {
        question: 'What is RDS Proxy pinning?',
        answer:
          'When a client changes session state, for example with SET, a temporary table or a session advisory lock, RDS Proxy keeps that client on one database connection until it disconnects. No other client can use that connection meanwhile.',
      },
      {
        question: 'What happens to SET in PgBouncer transaction mode?',
        answer:
          "The setting stays on the server connection and the next client gets it. In our test a 50 ms statement_timeout set by one client cancelled another client's 100 ms query. Use SET LOCAL inside a transaction instead.",
      },
    ],
  },
  {
    slug: 'pgvector-hosting-production',
    title: 'pgvector hosting: versions, index memory and restore time',
    summary:
      'What to check before hosting pgvector in production: build memory, restore time and embedding width, with a measured HNSW build and host versions.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Which managed Postgres hosts support pgvector?',
        answer:
          'All the ones we checked on 20 December 2026: Neon and Google Cloud SQL run 0.8.7, Amazon RDS runs 0.8.0 to 0.8.6 depending on the minor version, and Gregale runs 0.8.7 on PostgreSQL 16 to 18.',
      },
      {
        question: 'How much memory does an HNSW index build need?',
        answer:
          'About the size of the finished index. Our 20,000 rows of 1,536-dimension vectors made a 156 MB index; with the 64 MB default it built in 35 seconds, with 512 MB in 9 seconds.',
      },
      {
        question: 'Can pgvector index 3,072-dimension embeddings?',
        answer:
          'Not as the vector type, which HNSW and IVFFlat index only up to 2,000 dimensions. Use halfvec, which indexes up to 4,000 dimensions at half the storage.',
      },
      {
        question: 'Does restoring a pgvector database rebuild the index?',
        answer:
          'A logical restore from pg_dump does: the dump holds the rows and a CREATE INDEX statement, so the HNSW build runs again during the restore.',
      },
    ],
  },
  {
    slug: 'nextjs-prisma-postgres-connection-budget',
    title: 'Keep Next.js and Prisma inside a Postgres connection budget',
    summary:
      'Prisma 7 opens 10 Postgres connections per process by default. Measured leaks from hot reload, pool sizing for Next.js, and the v6 to v7 changes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How many connections does Prisma 7 open?',
        answer:
          "With the pg driver adapter, up to 10 per Prisma Client by default, the pg pool's max. Set max in the PrismaPg options; connection_limit in the URL no longer applies, and in our test it still opened 10.",
      },
      {
        question: 'Why does Next.js development run out of database connections with Prisma?',
        answer:
          'Hot reload re-runs modules, so a module-level new PrismaClient() creates a new pool each time while the old one stays open. In our test 10 reloads held 10 connections; reusing one client on globalThis held 1.',
      },
      {
        question: 'What is the Prisma 7 pool timeout?',
        answer:
          "With the pg adapter, connectionTimeoutMillis defaults to 0, which means no timeout: a query waits for a free connection indefinitely. Prisma 6's pool_timeout was 10 seconds.",
      },
      {
        question: 'Why does prisma generate fail with PrismaConfigEnvError?',
        answer:
          "prisma.config.ts used env() for a variable the build doesn't have. env() throws when the variable is unset; read it with process.env instead so generate works without it.",
      },
    ],
  },
  {
    slug: 'staging-shutdown-schedule-vs-auto-sleep',
    title: 'Staging environments: shutdown schedule or automatic sleep?',
    summary:
      'A dated cost model for 10 staging environments: always on, a weekday shutdown schedule, or sleep on demand, with missed starts and a sensitivity check.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does a staging shutdown schedule save?',
        answer:
          'Stopping weekday nights and weekends, 08:00 to 20:00 on, bills about 261 of 730 hours a month. In our AWS model that cut one environment from $110.49 to $40.96, about 63%.',
      },
      {
        question: 'Does automatic sleep cost less than a schedule for staging?',
        answer:
          'When use is sparse, yes: six 20-minute sessions a weekday with a 5-minute idle timeout bill about 54 hours a month. It stays ahead until an environment is awake about 12 hours every weekday.',
      },
      {
        question: "Why doesn't my staging environment ever sleep?",
        answer:
          'Something keeps sending requests before the idle timeout ends: an uptime check, a test loop or webhook retries. Point monitors at production or run them on a schedule.',
      },
      {
        question: 'Does a stopped RDS instance still cost money?',
        answer:
          'Yes. AWS stops billing instance hours but still bills provisioned storage and backups, and it starts a stopped instance again after 7 days.',
      },
    ],
  },
  {
    slug: 'cloudflare-workers-vs-containers-native-dependencies',
    title: 'Cloudflare Workers vs Containers for native dependencies',
    summary:
      "sharp bundled for a Worker but failed at startup. Measured a WebAssembly fallback's CPU and output size, and what a Container costs instead.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I use sharp in a Cloudflare Worker?',
        answer:
          "No. sharp depends on a compiled libvips binary. In our test Wrangler bundled it into 272.63 KiB without a warning, then the Workers runtime refused to start it because it couldn't load sharp's native code.",
      },
      {
        question: 'What image library works in Cloudflare Workers?',
        answer:
          "WebAssembly libraries such as photon run in a Worker. In our test photon used about 4 times sharp's CPU per JPEG resize (33.9 ms against 8.3 ms), wrote JPEGs twice the size, and its WebP output was lossless.",
      },
      {
        question: 'How much does a Cloudflare Container cost compared with a Worker?',
        answer:
          "For a million resizes a month, our model came to $5.08 on a Worker with photon and $11.93 for a basic 1 GiB Container awake all month, both including the $5 Workers Paid plan. A Container bills memory for every second it's awake.",
      },
      {
        question: 'When should I use a Cloudflare Container instead of a Worker?',
        answer:
          "When the code needs native binaries, more than the Worker's 128 MB of memory, or a full Linux filesystem. If a WebAssembly build does the job within the Worker's CPU limits, the Worker costs less.",
      },
    ],
  },
  {
    slug: 'railway-vs-cloudflare-workers-typescript-api',
    title: 'Railway vs Cloudflare Workers for a TypeScript API',
    summary:
      'Both start at $5 a month. Measured bcrypt at 68 ms of CPU in workerd, Postgres pooling and idle memory to show where each runtime fits.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I use bcrypt in Cloudflare Workers?',
        answer:
          "bcryptjs runs, but at cost 10 it used 68 ms of CPU per hash in our local workerd test, above the Free plan's 10 ms limit per request. On the Paid plan it works and is billed per CPU-millisecond.",
      },
      {
        question: 'Does node-postgres work in Cloudflare Workers?',
        answer:
          "Yes, with the nodejs_compat flag: pg 8 connected and queried in our local workerd test. A Worker can't keep a pool between requests, so use Hyperdrive, which Workers includes, to pool connections near the database.",
      },
      {
        question: 'How much does a small API cost on Railway?',
        answer:
          'Railway Hobby is $5 a month including $5 of usage. Our idle Node API held 41 MB, about $0.41 of memory a month at $10 per GB, plus CPU at $20 per vCPU-month.',
      },
      {
        question: 'How should I hash passwords in Cloudflare Workers?',
        answer:
          "Web Crypto's PBKDF2 runs as native code. In our local workerd test it took 7 ms at 100,000 iterations and 46 ms at the 600,000 that OWASP recommends, against 68 ms for bcryptjs at cost 10.",
      },
    ],
  },
  {
    slug: 'render-bandwidth-pricing-api',
    title: 'Render bandwidth pricing for a JSON API',
    summary:
      "Render charges $0.15 per GB past each plan's allowance. Measured how gzip cut a JSON API's bandwidth bill from $18.13 to $1.79 a month.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Render charge for bandwidth?',
        answer:
          'Workspaces include 5 GB a month on Hobby, 25 GB on Pro and 1 TB on Scale. Beyond that Render charges $0.15 per GB, checked 20 December 2026.',
      },
      {
        question: 'Does gzip reduce my Render bandwidth bill?',
        answer:
          'Yes, for JSON by a lot. Our 50-order list response went from 24,993 bytes to 4,316 gzipped. In a model of 25 million responses a month on Pro, bandwidth past the allowance fell from $18.13 to $1.79.',
      },
      {
        question: 'Is Render Scale worth it for bandwidth alone?',
        answer:
          "No. Past 1 TB both plans pay $0.15 per GB, so Pro stays $327.75 a month less however much you send. Scale's extra allowance is worth $146.25 of Pro overage.",
      },
      {
        question: 'What counts as bandwidth on Render?',
        answer:
          "HTTP and WebSocket responses, outbound calls your services make, and Render Postgres or Key Value responses to clients outside Render. Private network traffic in the same region, inbound requests and log streams don't count.",
      },
    ],
  },
  {
    slug: 'docker-swarm-alternatives-without-kubernetes',
    title: 'Docker Swarm alternatives without Kubernetes',
    summary:
      'Leaving Swarm starts with an inventory: Compose accepted every Swarm key in our stack. What placement, secrets and volumes become elsewhere.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can Docker Compose run a Docker Swarm stack file?',
        answer:
          "Compose 5.3.1 accepted our Swarm stack: docker compose config exited 0 and kept every key. Accepting the file isn't the same as running it the way Swarm did; placement, overlay networks and rolling updates need answers on the new host.",
      },
      {
        question: 'What replaces Docker Swarm without Kubernetes?',
        answer:
          'One host running Compose, or a platform that deploys Compose files. One host has nothing to place or fail over; a platform applies replicas, memory limits and health checks but handles placement and releases itself.',
      },
      {
        question: 'What happens to Docker Swarm secrets when I move?',
        answer:
          "Swarm secrets are encrypted in the swarm and given only to services granted them. They don't travel with the stack file, so recreate each one as a secret or variable on the new host.",
      },
      {
        question: 'How do I test a move off Docker Swarm?',
        answer:
          'Compare docker service inspect with the stack file, move volume data to a bucket, deploy the target beside Swarm with its own URL, smoke-test both, then switch DNS with a lowered TTL and keep Swarm running until the TTL has passed.',
      },
    ],
  },
  {
    slug: 'railway-vs-heroku-workers-scheduled-jobs',
    title: 'Railway vs Heroku for workers and scheduled jobs',
    summary:
      "Heroku gives a worker 30 seconds after SIGTERM; Railway's default is 0. Tested what that does to jobs during deploys, and compared costs.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How long does Railway wait before stopping a worker on deploy?',
        answer:
          '0 seconds by default. Set RAILWAY_DEPLOYMENT_DRAINING_SECONDS to give the old deployment time to finish its job. Heroku waits 30 seconds after SIGTERM before SIGKILL.',
      },
      {
        question: 'Why did my worker send duplicate emails after a deploy?',
        answer:
          'The job was killed after its email went out, and the retry ran it again. In our test, 10 deploys with a 0-second window interrupted a job every time and sent 2 duplicate emails. Use an idempotency key built from the job ID.',
      },
      {
        question: 'How much does Heroku cost for a web process, two workers and Postgres?',
        answer:
          '$27.38 a month in our model: three Basic dynos at $7, Essential-0 Postgres at $5 and about $1.38 of Scheduler dyno time for a 2-minute job every 10 minutes.',
      },
      {
        question: 'How often can Railway cron jobs run?',
        answer:
          'At least 5 minutes apart, and a run is skipped while the previous one is still active. Heroku Scheduler offers every 10 minutes, hourly or daily, and its runs are expected but not guaranteed.',
      },
    ],
  },
  {
    slug: 'render-vs-vercel-nextjs-background-worker',
    title: 'Render vs Vercel for a Next.js app with a background worker',
    summary:
      'A Render worker is $7; the smallest Vercel Daemon uses $15.48 of memory a month. Measured a nightly export that needs no worker at all.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can Vercel run a background worker?',
        answer:
          'Yes, with Vercel Daemons, in beta: a container from a Dockerfile that runs continuously in 1, 2, 4 or 8 GiB sizes. On Pro it bills Provisioned Memory at $0.0212 per GB-hour for every hour it runs, about $15.48 a month for 1 GiB.',
      },
      {
        question: 'Do Vercel Daemons run in preview deployments?',
        answer:
          "No. Vercel doesn't start Daemons in Preview or Development environments. Vercel Queues, also in beta, do work in preview deployments.",
      },
      {
        question: 'Does a nightly export need a background worker?',
        answer:
          "Often not. Our 500,000-row CSV export took about 4 seconds and 71 MB, well inside a Vercel function's 300-second default. Its 33.9 MB file has to be streamed or written to storage, because unstreamed function responses are limited to 4.5 MB.",
      },
      {
        question: 'How much does a Render background worker cost?',
        answer:
          "A Starter background worker is $7 a month for 512 MB, prorated by the second. It runs continuously and doesn't receive network traffic.",
      },
    ],
  },
  {
    slug: 'docker-container-hosting-cost-duty-cycle',
    title: 'Docker container hosting cost by duty cycle',
    summary:
      'Simulated a month of traffic: the idle timeout, more than the request count, decides how long a container stays awake and what it costs.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How long does a scale-to-zero container stay awake?',
        answer:
          'It depends on the idle timeout. In our simulation at 5,000 requests a day, a 1-second timeout kept a container awake 48 hours a month, a 1-minute timeout 663 hours and a 5-minute timeout the whole month.',
      },
      {
        question: 'Does an uptime monitor stop my container from scaling to zero?',
        answer:
          'A check every minute keeps a container with a 1-minute or longer idle timeout awake all month. With a 1-second timeout, the same checks kept it awake about 14.6 hours.',
      },
      {
        question: 'What does a 512 MB container cost on Fly.io with autostop?',
        answer:
          "In our model, $0.71 a month at 50 requests a day and the full $3.69 at 5,000, because Fly's stop loop runs every few minutes. A stopped Machine bills only its root filesystem, $0.15 per GB for 30 days.",
      },
      {
        question: 'Which platform costs least for five small containers?',
        answer:
          'In our model at 5,000 requests a day each, Gregale Hobby was $10, Fly.io $18.45, Railway $25.11, Render $35 and Cloudflare Containers $37.91. For a single container, Fly with autostop was lowest.',
      },
    ],
  },
  {
    slug: 'team-hosting-cost-api-worker-postgres',
    title: 'Team hosting cost for an API, worker and Postgres',
    summary:
      'A team of four with production and staging: about $20 on Railway Pro, $30 on Gregale Pro, $65 on Render and $91 or more on Vercel.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Vercel charge per team member?',
        answer:
          'Vercel Pro includes one deploying seat; each extra Owner, Member or Developer seat is $20 a month. Viewer seats are free.',
      },
      {
        question: 'Does Render charge per user?',
        answer:
          'Not on the Pro workspace, which is $25 a month plus compute and includes unlimited users.',
      },
      {
        question: 'What does a staging environment add to the bill?',
        answer:
          "On Render it's three more services, $20 a month in our stack. On Vercel a custom environment runs its own Daemon, another $15.48. On Railway and Gregale it bills only what it uses.",
      },
      {
        question: 'How many seats does Gregale include?',
        answer: "10 on Hobby, 50 on Pro and 200 on Scale, and they aren't billed per person.",
      },
    ],
  },
  {
    slug: 'queue-worker-cost-when-idle',
    title: 'What a queue worker costs when no jobs arrive',
    summary:
      'An idle worker polling Postgres used 1.95 s of CPU an hour. Memory is what you pay for; polling costs latency and database queries.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Does polling the database every second use much CPU?',
        answer:
          'Not on the worker: our idle Node worker used 1,949 ms of CPU an hour polling every second and 98 ms with LISTEN/NOTIFY. Polling does send 2.63 million queries a month to the database.',
      },
      {
        question: 'How long does a job wait before a polling worker picks it up?',
        answer:
          'In our test a 1-second poll took 575 ms at the median and 926 ms at most; a 5-second poll took 2,676 ms at the median. LISTEN/NOTIFY picked jobs up in 1 ms.',
      },
      {
        question: 'How much does an idle worker cost on Render or Heroku?',
        answer:
          '$7 a month on either: both price an instance by size, so a worker holding 44 MB pays for 512 MB. On Railway, which bills memory used, the same worker came to about $0.45.',
      },
      {
        question: 'Is LISTEN/NOTIFY reliable enough for a job queue?',
        answer:
          "Use it to wake the worker, not as the only signal. Notifications aren't stored, so a worker that's reconnecting misses them; keep a fallback poll every 30 to 60 seconds.",
      },
    ],
  },
  {
    slug: 'railway-vs-coolify-outgrowing-one-server',
    title: 'Railway vs Coolify when you outgrow one server',
    summary:
      'Coolify scales out to standalone servers behind your own load balancer; Railway uses replicas. What moves first, and the cost at two sizes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can Coolify load balance across multiple servers?',
        answer:
          "Not by itself. Coolify can deploy one app to several standalone servers, each with its own instance, but you add a load balancer in front, such as Hetzner's LB11 at 7.49 euros a month.",
      },
      {
        question: 'Does Coolify still support Docker Swarm?',
        answer:
          'Its Swarm support is experimental and deprecated, and Coolify v5 will remove it in favor of native Compose replicas and its own scaling. New deployments should use standalone servers and a load balancer.',
      },
      {
        question: 'Can a Railway service with a volume have replicas?',
        answer:
          "No. A service with a volume can't have replicas, so the database and uploaded files need their own services before you scale out.",
      },
      {
        question: "What doesn't Coolify multi-server support?",
        answer:
          "The application's Servers page doesn't support Docker Compose apps, Coolify won't add a server to an app with persistent storage, and pull request previews deploy only to the primary server.",
      },
    ],
  },
  {
    slug: 'render-vs-netlify-site-with-background-job',
    title: 'Render vs Netlify for a site with a background job',
    summary:
      'Netlify runs jobs as functions with 30-second and 15-minute limits; Render needs a cron or worker. Measured an export and priced both.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How long can a Netlify scheduled function run?',
        answer:
          '30 seconds. Background functions run for up to 15 minutes and synchronous functions for 60 seconds, checked 20 December 2026.',
      },
      {
        question: 'Does Netlify retry background functions?',
        answer:
          'Yes. After an error it retries once after one minute and again two minutes later, so anything the job did before the error can happen again. Make the job safe to repeat.',
      },
      {
        question: 'How much does a Render cron job cost?',
        answer:
          'Render bills cron jobs by the second with a $1 monthly minimum per cron service, and a run stops after 12 hours.',
      },
      {
        question: 'How many Netlify credits does a deploy use?',
        answer:
          "15 credits for each production deploy; Deploy Previews and branch deploys use none. In our scenario, 30 production deploys were 42% of the month's credits.",
      },
    ],
  },
  {
    slug: 'railway-volume-pricing-over-a-year',
    title: 'Railway volume pricing over a year, backups included',
    summary:
      'Railway bills volumes at $0.15 per GB-month used. A year-long model shows backups of a busy Postgres volume costing more than the volume.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does a Railway volume cost?',
        answer:
          "$0.15 per GB-month of space used, billed by the minute. Volumes start at 5 GB on Hobby and 50 GB on Pro, grow without downtime and can't shrink.",
      },
      {
        question: 'How are Railway backups billed?',
        answer:
          'Backups are incremental and copy-on-write; you pay for the data exclusive to them at the volume rate. In our model of a Postgres volume rewriting 0.25 GB a day, all three schedules cost $21.85 in a year against $19.78 for the volume.',
      },
      {
        question: 'Should I store uploads on a Railway volume?',
        answer:
          "Object storage costs less: Railway Buckets are $0.015 per GB-month, a tenth of the volume rate, and don't cause downtime on redeploy. In our uploads case that was $3.06 a year instead of $30.61.",
      },
      {
        question: 'How long does Railway keep scheduled backups?',
        answer:
          'Daily backups are kept 6 days, weekly 27 days and monthly 89 days. Pro workspaces turn all three on by default for new database templates.',
      },
    ],
  },
  {
    slug: 'move-netlify-site-api-background-jobs',
    title: "Move a Netlify site's API and background jobs",
    summary:
      'Keep the site on Netlify and repoint the /api rewrite. A script that lists every function, schedule and form, and where each one goes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I keep my site on Netlify and host the API elsewhere?',
        answer:
          'Yes. Point a rewrite such as /api/* at the new backend with status 200, and the browser stays on one origin. Netlify ends proxied requests after 26 seconds, so a long job has to answer 202 and finish in a worker.',
      },
      {
        question: 'How do I find all the background and scheduled functions in a Netlify project?',
        answer:
          'Check both places each can be declared: background mode in config.background or a -background file name, and schedules in code or in netlify.toml. Our inventory script lists both, plus proxies and Netlify Forms.',
      },
      {
        question: 'What replaces Netlify scheduled functions?',
        answer:
          "Cron jobs on the new host, in UTC like Netlify's. Netlify's scheduled functions run for at most 30 seconds and only on the published deploy.",
      },
      {
        question: 'Do proxied requests still use Netlify credits?',
        answer:
          'Yes. They count as web requests, 2 credits per 10,000, and their responses as bandwidth, 20 credits per GB. The compute credits for the functions you move go away.',
      },
    ],
  },
  {
    slug: 'aws-lambda-alternatives-event-driven',
    title: 'AWS Lambda alternatives for an event-driven backend',
    summary:
      'Moving off Lambda means replacing its triggers. Simulated SQS batch failures: without partial batch responses, 65% extra handler runs.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What happens to an SQS batch when one message fails in Lambda?',
        answer:
          'If the handler throws, the whole batch returns to the queue and messages that succeeded run again. In our simulation of 100,000 messages at batch size 100, that meant 65,300 extra handler runs and 1,700 healthy messages in the dead-letter queue.',
      },
      {
        question: 'How do I stop Lambda from retrying a whole SQS batch?',
        answer:
          'Turn on ReportBatchItemFailures on the event source mapping and return the IDs of the failed messages from the handler. Only those return to the queue.',
      },
      {
        question: "What replaces Lambda's SQS trigger outside AWS?",
        answer:
          "A queue that pushes each message to an HTTP endpoint, such as Google Cloud Tasks, or a worker that pulls. EventBridge schedules become the platform's cron.",
      },
      {
        question: 'How long can a Lambda function run?',
        answer:
          'Up to 30 minutes. AWS recommends an SQS visibility timeout of at least six times the function timeout, so 3 hours for a 30-minute function.',
      },
    ],
  },
  {
    slug: 'move-off-aws-fargate-small-ecs-service',
    title: 'Move off AWS Fargate for a small ECS service',
    summary:
      'One small Fargate task cost $9.01 a month; its load balancer and IPv4 addresses $33.22. What ties a service to AWS before you move it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does my small Fargate service cost so much?',
        answer:
          'Usually the load balancer and addresses, not the task. In our us-east-1 model, a 0.25 vCPU, 0.5 GB task was $9.01 a month, the Application Load Balancer $22.27 and three public IPv4 addresses $10.95.',
      },
      {
        question: 'How much does a public IPv4 address cost on AWS?',
        answer: '$0.005 an hour, whether in use or idle: $3.65 a month for each address.',
      },
      {
        question: 'What stops an ECS service from moving off AWS?',
        answer:
          'A task role that calls AWS without keys, an RDS database in private subnets, Cloud Map or Service Connect discovery, and EFS volumes. Each needs a replacement before the container moves.',
      },
      {
        question: 'How do I see what my ECS service really costs?',
        answer:
          'In Cost Explorer, group a month by usage type and compare the Fargate vCPU and GB hours with LoadBalancerUsage, LCUUsage and PublicIPv4:InUseAddress.',
      },
    ],
  },
  {
    slug: 'elastic-beanstalk-alternatives',
    title: 'Elastic Beanstalk alternatives and what to move',
    summary:
      'Moving off Beanstalk means moving .ebextensions, hooks and cron.yaml. A script lists them; worker routes move as HTTP endpoints.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Does AWS charge for Elastic Beanstalk?',
        answer:
          'No. You pay for the AWS resources it creates, such as EC2 instances, load balancers and S3 storage.',
      },
      {
        question: 'What replaces an Elastic Beanstalk worker environment?',
        answer:
          "Beanstalk's daemon sends each SQS message as an HTTP POST to localhost, so your app already handles jobs as HTTP routes. A queue that pushes HTTP, or a cron that calls the same routes, replaces it.",
      },
      {
        question: 'What replaces Elastic Beanstalk traffic splitting?',
        answer:
          'Canary releases with automatic rollback: a share of traffic goes to the new version for an evaluation period, and the release rolls back if it fails.',
      },
      {
        question: 'What should I check before leaving Elastic Beanstalk?',
        answer:
          'The .ebextensions keys such as packages, commands, container_commands and files; .platform hooks and nginx snippets; the Procfile; cron.yaml; and any files written to host paths such as /etc/cron.d.',
      },
    ],
  },
  {
    slug: 'lambda-vs-fargate-batch-jobs-cost',
    title: 'Lambda vs Fargate for batch jobs: cost per 1,000 files',
    summary:
      "Fargate costs about half Lambda per second of CPU work. A dated model of 1,000 PDF jobs from 10 seconds to 20 minutes, with Lambda's timeout retries.",
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does Lambda or Fargate cost less for CPU-heavy batch jobs?',
        answer:
          'For jobs over about a minute, Fargate. In us-east-1, 1 vCPU and 2 GB on Fargate cost $0.0000137 a second, while Lambda at 1,769 MB, its 1-vCPU size, costs $0.0000288.',
      },
      {
        question: 'When does Lambda win for batch work?',
        answer:
          'For short jobs that would otherwise each start a Fargate task, because Fargate bills at least one minute from the start of the image pull. Lambda also finishes a batch faster by running up to 1,000 jobs at once.',
      },
      {
        question: 'What happens to a Lambda job that runs longer than 15 minutes?',
        answer:
          'It times out at 900 seconds. With asynchronous invocation Lambda retries it twice by default, so a job that always needs longer bills 45 minutes and produces nothing.',
      },
      {
        question: 'How do I stop Lambda from retrying jobs that will time out again?',
        answer:
          "Set the function's maximum retry attempts to 0 with put-function-event-invoke-config, and route large inputs to a container before they start.",
      },
    ],
  },
  {
    slug: 'azure-container-apps-vs-app-service',
    title: 'Azure Container Apps vs App Service for one container',
    summary:
      'One 0.5 vCPU container costs $8 to $16 a month on Container Apps and $57 or more on App Service with a staging slot. Prices, scaling and traffic switching.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does Azure Container Apps cost less than App Service?',
        answer:
          'For a container with quiet hours, usually. Container Apps can scale to zero or bill idle replicas at a reduced rate, while an App Service plan bills every hour whatever the traffic.',
      },
      {
        question: 'Do App Service deployment slots cost extra?',
        answer:
          "No, slots run on the same plan's instances at no extra charge, but they need the Standard, Premium or Isolated tier. The smallest Linux Premium v3 plan, P0v3, is $0.0775 an hour in eastus.",
      },
      {
        question: 'How do I do a staging release on Azure Container Apps?',
        answer:
          'Turn on multiple revision mode, deploy the new revision with a label, test its label URL, then shift traffic by revision weight.',
      },
      {
        question: 'When does a Container Apps replica bill at the idle rate?',
        answer:
          'When it handles no requests, uses under 0.01 vCPU and receives under 1,000 bytes a second, in a revision scaled to its minimum replica count above zero.',
      },
    ],
  },
  {
    slug: 'app-engine-vs-cloud-run-python',
    title: 'App Engine vs Cloud Run: moving a Python app',
    summary:
      'What app.yaml settings become on Cloud Run, from instance classes and static_dir to cron and login: admin, with a tested Flask app and a cost comparison.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'How do I move a Python app from App Engine to Cloud Run?',
        answer:
          'Add a Procfile with your gunicorn command, deploy with gcloud run deploy --source, turn each cron.yaml entry into a Cloud Scheduler job, and replace static_dir and login: admin handlers.',
      },
      {
        question: "What replaces App Engine's F2 instance class on Cloud Run?",
        answer:
          'Cloud Run allows CPU below 1 vCPU only with a maximum concurrency of 1, so an app that served many requests per F2 instance needs 1 vCPU and about 768 MiB.',
      },
      {
        question: 'How do I secure cron routes on Cloud Run?',
        answer:
          'Cloud Run has no X-Appengine-Cron header. Have Cloud Scheduler send an OIDC token from a service account and verify it, or keep task routes on a private service.',
      },
      {
        question: 'Does App Engine or Cloud Run cost less?',
        answer:
          "App Engine's 28 free F-instance hours a day favor a short busy window. Cloud Run's request-based billing favors light traffic spread across the day, because an App Engine instance keeps billing 15 minutes after each request.",
      },
    ],
  },
  {
    slug: 'cloud-run-concurrency-setting',
    title: 'Cloud Run concurrency: what to set it to, tested',
    summary:
      'A load test of one instance with a 10-connection pool: concurrency 10 kept p95 at 25 ms, the default 80 raised it to 183 ms with no extra throughput.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: "What is Cloud Run's default concurrency?",
        answer:
          'Services created with the gcloud CLI or Terraform default to 80 times the number of vCPUs, and the console uses 80. The maximum is 1,000.',
      },
      {
        question: 'How do I choose a Cloud Run concurrency value?',
        answer:
          'Set it near the number of requests one instance can work on before something inside it queues, often the database pool size, then confirm with a load test at a fixed arrival rate.',
      },
      {
        question: 'Why did higher concurrency make latency worse without more throughput?',
        answer:
          'The instance was limited by CPU and by its 10 database connections, so extra requests only waited for a connection inside the app.',
      },
      {
        question: 'How do Cloud Run instances relate to Postgres connections?',
        answer:
          "Each instance opens its own pool, so maximum instances times pool size must fit under the database's connection limit. Cloud Run allows 100 instances per revision by default.",
      },
    ],
  },
  {
    slug: 'digitalocean-app-platform-vs-kubernetes',
    title: 'DigitalOcean App Platform vs DOKS for three services',
    summary:
      'Web, API and worker with Postgres cost about $75 a month on App Platform or DOKS. Where they differ: a 35-line spec, rollback, upgrades and limits.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does DigitalOcean App Platform cost less than Kubernetes?',
        answer:
          'At the smallest highly available size for three services they cost about the same: $75.15 a month on App Platform, and $63 to $75 on DOKS before the optional $40 high-availability control plane.',
      },
      {
        question: 'Can App Platform roll back a deployment?',
        answer:
          'Yes, to any of the ten most recent successful deployments, restoring code, configuration and the app spec for every component. Database data is not rolled back.',
      },
      {
        question: 'What does App Platform not support?',
        answer:
          'Persistent disks, non-AMD64 images, SSH or SMTP ports, and autoscaling on shared instances. It runs containers in the gVisor sandbox, so some system calls are unavailable.',
      },
      {
        question: 'How do DOKS upgrades work?',
        answer:
          'DigitalOcean replaces the control plane, then drains and replaces worker nodes one pool at a time, respecting PodDisruptionBudgets, and forces an upgrade when a version reaches end of support.',
      },
    ],
  },
  {
    slug: 'flyio-vs-hetzner-multi-region',
    title: 'Fly.io vs Hetzner for two regions and a standby',
    summary:
      'Two regions with a standby database cost about $112 on Fly.io and a similar euro sum on Hetzner. How failover, replication and admin differ.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does Fly.io or Hetzner cost less for a two-region app?',
        answer:
          'They come out close: about $112 a month on Fly.io with Managed Postgres Starter, and a similar sum in euros, before VAT, on Hetzner with your own Postgres replica, load balancers and backups.',
      },
      {
        question: 'Does Fly.io Managed Postgres replicate across regions?',
        answer:
          "Its documentation describes high availability with automatic failover inside the region where you create the cluster. A second region's app Machines can still serve, but writes depend on that region.",
      },
      {
        question: 'Can a Hetzner Floating IP fail over between regions?',
        answer:
          'No. A Floating IP moves only between servers in the same network zone, so failover between, for example, Ashburn and Nuremberg needs a DNS change.',
      },
      {
        question: 'Do Fly.io volumes replicate?',
        answer:
          "No. A Fly volume is a slice of one server's NVMe drive attached to one Machine. Fly.io takes daily snapshots, kept 5 days by default, but replication is up to your app.",
      },
    ],
  },
  {
    slug: 'managed-kubernetes-vs-self-managed-cluster',
    title: 'Managed vs self-managed Kubernetes for three nodes',
    summary:
      'Managed control planes cost $0 to $73 a month, or $438 on extended support. What they take off you, and the node failure behavior that stays the same.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'How much does a managed Kubernetes control plane cost?',
        answer:
          "EKS, GKE and AKS Standard charge $0.10 an hour, about $73 a month. GKE's free credit covers one zonal or Autopilot cluster, AKS has a free tier without an uptime SLA, and DOKS charges nothing, or $40 for high availability.",
      },
      {
        question: 'What happens to pods when a Kubernetes node dies?',
        answer:
          'With default settings the node is marked unhealthy after 50 seconds and its pods stay bound for 5 more minutes before Deployments reschedule them. StatefulSet pods with volumes wait until the node is removed or tainted out of service.',
      },
      {
        question: 'Does managed Kubernetes recover from node failure faster?',
        answer:
          'Not by default. The provider may replace the virtual machine, but the pod eviction timings come from Kubernetes itself and apply to both.',
      },
      {
        question: 'What does extended Kubernetes support cost?',
        answer:
          "EKS extended support, GKE's Extended channel and AKS long-term support each cost $0.60 an hour per cluster, about $438 a month, six times the standard fee.",
      },
    ],
  },
  {
    slug: 'docker-compose-vs-kubernetes-single-host',
    title: 'Docker Compose vs Kubernetes on a single server',
    summary:
      'Compose recreates containers in place, which failed 28% of requests during a 3-second boot in our test. When one server outgrows Compose, and k3s costs.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does docker compose up cause downtime?',
        answer:
          'When an image or configuration changes it stops and recreates the container, so nothing listens while the new one boots. In our test that failed 276 of 1,001 requests with a 3-second boot.',
      },
      {
        question: 'Does Docker restart an unhealthy container?',
        answer:
          'No. Restart policies act when a container exits. A Compose health check sets a status and orders startup through depends_on, but a hung process keeps running.',
      },
      {
        question: 'How much RAM does single-node Kubernetes need?',
        answer:
          'k3s lists a minimum of 2 CPU cores and 2 GB of RAM for its server node, before your workloads.',
      },
      {
        question: 'When should I move from Docker Compose to Kubernetes?',
        answer:
          'When you need a second server, rolling deploys and liveness restarts as standard, or resource limits across several teams. For one server and a few services, Compose with a scripted blue-green switch is often enough.',
      },
    ],
  },
  {
    slug: 'paas-vs-caas-container-teams',
    title: 'PaaS vs CaaS: who owns ingress, scaling and rollback',
    summary:
      'How PaaS, serverless containers and Kubernetes split five jobs: ingress, scaling, patching, rollback and recovery, plus a way to price operator time.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'What is the difference between PaaS and CaaS?',
        answer:
          'A PaaS runs your code or image and owns routing, scaling, patching and releases. Containers as a service runs your image and leaves image patching and much of the release process to you.',
      },
      {
        question: 'Who patches the operating system on Cloud Run or Fargate?',
        answer:
          'The platform patches the host, but the base layer of your image is yours: an OS vulnerability means rebuilding and redeploying every service.',
      },
      {
        question: 'Is rollback easier on a PaaS?',
        answer:
          'Usually. Cloud Run, Container Apps and ECS can all go back, but you move traffic to the right revision or task definition yourself; a PaaS restores the previous release.',
      },
      {
        question: 'When is a Kubernetes cluster the right choice for a container team?',
        answer:
          'When many services, several teams, sidecars, volumes or GPUs justify people whose job includes the cluster and its upgrades.',
      },
    ],
  },
  {
    slug: 'api-gateway-vs-load-balancer',
    title: 'API gateway vs load balancer under a slow dependency',
    summary:
      'A slow route pushed a fast one from 7 ms to 30-second timeouts; a gateway timeout made it worse and a per-route concurrency limit fixed it. Who does what.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'What is the difference between an API gateway and a load balancer?',
        answer:
          'A load balancer spreads traffic across healthy copies of a service. An API gateway adds per-client rules in front: API keys, quotas, JWT checks and request validation.',
      },
      {
        question: 'Does a gateway timeout protect other routes from a slow endpoint?',
        answer:
          'No. In our test the backend kept working on abandoned requests and holding database connections, so the fast route still timed out.',
      },
      {
        question: 'How do I stop one slow route from taking down the others?',
        answer:
          'Limit how many requests that route can have in flight at the gateway, for example with nginx limit_conn, so it can never hold every backend connection.',
      },
      {
        question: 'Where should retries happen?',
        answer:
          'In clients, with idempotency keys. Gateways and load balancers should retry only failed connections or calls known to be idempotent.',
      },
    ],
  },
  {
    slug: 'api-gateway-vs-alb-cost',
    title: 'API Gateway vs ALB cost: where the break-even is',
    summary:
      'HTTP APIs cost less than an Application Load Balancer below about 24 million requests a month. A dated calculator with LCUs, IPv4 and large responses.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does API Gateway cost less than an Application Load Balancer?',
        answer:
          'Below about 24 million requests a month, an HTTP API is. An ALB costs about $24 a month before traffic, including two public IPv4 addresses, while HTTP APIs charge $1 per million requests.',
      },
      {
        question: 'How is an ALB LCU calculated?',
        answer:
          'AWS measures new connections, active connections, processed bytes and rule evaluations, and bills only the highest. One LCU covers 25 new connections a second, 3,000 active a minute, 1 GB an hour or 1,000 rule evaluations a second.',
      },
      {
        question: 'Why are REST APIs more expensive than HTTP APIs?',
        answer:
          'They start at $3.50 per million requests and add API keys, usage plans, per-client throttling, request validation, caching and WAF integration.',
      },
      {
        question: 'When does an ALB cost more than API Gateway at high traffic?',
        answer:
          "When responses are large. At 300 KB per response, processed bytes drove the ALB to 54 LCUs and 2.6 times the HTTP API's cost for the same requests.",
      },
    ],
  },
  {
    slug: 'cloudflare-r2-vs-s3-downloads',
    title: 'Cloudflare R2 vs S3 for a download-heavy app',
    summary:
      "500 GB of files cost $7.35 a month on R2 at any download volume and $187 to $4,407 on S3 direct. Where CloudFront's flat-rate plans fit in.",
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does Cloudflare R2 cost less than S3 for downloads?',
        answer:
          'Yes, when downloads dominate. R2 has no egress charge, so you pay for storage and reads, while S3 charges from $0.09 per GB served to the internet.',
      },
      {
        question: "What does CloudFront's flat-rate plan include?",
        answer:
          'Pro is $15 a month for 10 million requests and 50 TB of transfer, and Business $200 for 125 million and 50 TB, with no overage charges. Sustained use above the allowance can lead AWS to adjust delivery.',
      },
      {
        question: "Is R2's storage price changing?",
        answer:
          'Yes. R2 Standard storage goes from $0.015 to $0.0185 per GB-month for subscriptions started on or after 1 January 2027, and for existing ones from 15 March 2027.',
      },
      {
        question: "Can I put Cloudflare's CDN in front of S3 for large downloads?",
        answer:
          "Cloudflare's service terms ask customers below Enterprise to serve video and other large files through R2, Images or Stream rather than the CDN alone, and its CDN caches files only up to 512 MB.",
      },
    ],
  },
  {
    slug: 'cloudfront-vs-cloudflare-private-downloads',
    title: 'CloudFront vs Cloudflare for private signed downloads',
    summary:
      'Signed links on both, and why the cache key decides the bill: with signatures in the key, 0% cache hits; without them, 99% in our 200,000-download test.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'How do signed downloads work on Cloudflare?',
        answer:
          'A WAF custom rule checks an HMAC token in the query string with is_timed_hmac_valid_v0, which needs a Pro plan or higher.',
      },
      {
        question: 'Why are my signed URLs not cached?',
        answer:
          'If the cache key includes the query string, each signature creates its own cache entry. Exclude the signing parameters from the cache key.',
      },
      {
        question: 'Is it safe to cache signed downloads?',
        answer:
          'Yes, when the path identifies the file: CloudFront checks the signature and Cloudflare runs WAF rules before serving from cache. Avoid it if your origin returns different content for one path.',
      },
      {
        question: 'How much do CloudFront invalidations cost?',
        answer:
          'The first 1,000 paths a month are free, then $0.005 per path. Cloudflare lets every plan purge by URL, hostname, tag or prefix, with rate limits.',
      },
    ],
  },
  {
    slug: 'laravel-cloud-vs-aws-pricing',
    title: 'Laravel Cloud vs AWS pricing for one Laravel app',
    summary:
      "Laravel Cloud's own examples cost $73 and $235 a month; the same stacks at AWS on-demand prices cost $128 and $301. Where the difference comes from.",
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Does Laravel Cloud cost less than AWS?',
        answer:
          'At on-demand list prices, for the two examples Laravel Cloud publishes, yes: about $73 against $128 a month for a small SaaS app, and $235 against $301 for one running around the clock.',
      },
      {
        question: 'Why does a small Laravel app cost more on AWS?',
        answer:
          'Nothing sleeps: Fargate runs all month, and the load balancer, public IPv4 addresses and logs are separate lines that Laravel Cloud includes.',
      },
      {
        question: "How much does Laravel Cloud's managed queue cost?",
        answer:
          "In Laravel Cloud's example, about 40 worker-hours and 1 million operations cost $1.22 a month, because workers run only while jobs are waiting.",
      },
      {
        question: 'When does AWS cost less for Laravel?',
        answer:
          'With 1- or 3-year Savings Plans and reserved database nodes, with large steady fleets, or when the VPC, load balancer and logging already exist for other services.',
      },
    ],
  },
  {
    slug: 'coolify-vs-easypanel',
    title: 'Coolify vs Easypanel: backups, updates and servers',
    summary:
      "Coolify is free and open source with database backups; Easypanel's free plan has 3 projects and no backups. How deploys, restores and updates compare.",
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Is Coolify free?',
        answer:
          'Self-hosted Coolify is free and open source. Coolify Cloud, which runs the control plane for you, is $5 a month for 2 servers and $3 for each extra server.',
      },
      {
        question: "Does Easypanel's free plan include backups?",
        answer:
          'No. The free plan allows up to 3 projects; database backups start with the Hobby license at $131.99 a year per server.',
      },
      {
        question: 'Can Coolify manage several servers?',
        answer:
          'Yes. One Coolify instance connects to servers over SSH and runs apps as Docker containers on them, and the apps keep running if the instance is down.',
      },
      {
        question: 'Who updates the server under Coolify or Easypanel?',
        answer:
          'You do on both: operating system patches, Docker upgrades and Ubuntu releases. The panels update themselves only.',
      },
    ],
  },
  {
    slug: 'typescript-hosting-beyond-cloud-functions',
    title: 'TypeScript hosting beyond cloud functions',
    summary:
      'One TypeScript codebase as a Lambda function and as a Node server: bundling, native modules, a 7.9 MB zip, scheduled tasks and when each fits.',
    publishedOn: '2026-12-21',
    updatedOn: '2026-12-21',
    faq: [
      {
        question: 'Can the same TypeScript code run on Lambda and on a Node server?',
        answer:
          'Yes, if business logic lives in plain modules and each platform gets a thin entry point: a Lambda handler for API Gateway events and a node:http or framework server.',
      },
      {
        question: 'Does Node run TypeScript without a build step?',
        answer:
          'Node 23.6 and later strip TypeScript types by default, so a server can run .ts files directly. Lambda runs the JavaScript you upload, so you bundle first.',
      },
      {
        question: 'Why is my Lambda package so large with sharp?',
        answer:
          "sharp ships a native libvips binary per platform. For Lambda you install the Linux build for the function's architecture; in our test that made a 7.9 MB zip.",
      },
      {
        question: "What are Lambda's package and payload limits?",
        answer:
          '50 MB zipped for direct uploads, 250 MB unzipped including layers, 6 MB synchronous request and response bodies, and 15 minutes per invocation.',
      },
    ],
  },
  {
    slug: 'supabase-vs-neon-pull-request-previews',
    title: 'Supabase vs Neon for a preview on every pull request',
    summary:
      'What a pull request gets on each: seed data, test accounts, login addresses and cleanup, with ten previews a month priced at $41.13 and $24.79.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does a Supabase preview branch include production data?',
        answer:
          'Not by default. It runs your migrations and then seed.sql. The dashboard has an option to include data, but the default keeps customer rows out of previews.',
      },
      {
        question: 'Does a Neon branch copy user accounts?',
        answer:
          "Yes. Neon Auth stores users in the database, so a branch has the parent's users, organizations and settings. Sessions don't carry over, so testers sign in again on the branch's own Auth URL.",
      },
      {
        question: 'Which costs less for pull request previews, Supabase or Neon?',
        answer:
          'It depends on idle time. Supabase bills a Micro branch $0.01344 for every hour it exists. Neon bills compute only while a branch is awake, so ten previews used 10 hours each cost $2.65 instead of $16.13.',
      },
      {
        question: 'Are preview branches deleted automatically?',
        answer:
          'Supabase deletes a preview branch when its pull request is merged or closed. On Neon, set an expiration of up to 30 days or delete the branch in CI, because there is no default expiration.',
      },
    ],
  },
  {
    slug: 'convex-vs-supabase-last-booking-slot',
    title: 'Convex vs Supabase when two customers book the last slot',
    summary:
      'A booking race run 200 times on Postgres, how Convex avoids it, what happens after a reconnect, and the monthly cost of 10 to 1,000 live rooms.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I prevent double booking in Supabase?',
        answer:
          'Add a unique constraint on the slot, or an exclusion constraint for overlapping times. In our 200 races, checking first and inserting after double-booked every slot, and either constraint allowed none.',
      },
      {
        question: 'Does Convex prevent double booking?',
        answer:
          'Yes, when one mutation reads the slot and writes the booking. Convex detects that the data changed and reruns the losing mutation, which then sees the slot as taken.',
      },
      {
        question: 'Do Supabase Realtime clients receive events they missed?',
        answer:
          "Row changes sent while a client was offline aren't stored, so fetch the current rows after a reconnect and then resume. Broadcast messages can be stored and replayed for up to 72 hours on private channels.",
      },
      {
        question: 'How are live updates billed on Convex and Supabase?',
        answer:
          'Convex counts each subscription update as a function call, $2.20 per million on Starter after the first million. Supabase counts one message per listening client, $2.50 per million after 5 million on Pro.',
      },
    ],
  },
  {
    slug: 'supabase-vs-aws-small-saas',
    title: 'Supabase vs AWS for a small SaaS team',
    summary:
      'A 20,000-user app priced on RDS, Cognito, S3 and Lambda against Supabase Pro, with engineering hours for teams of two and eight as inputs you can change.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does Supabase cost less than AWS?',
        answer:
          'For our 20,000-user app the service fees were close: $131.50 a month on Supabase with point-in-time recovery, and $121.61 to $216.61 on AWS. Engineering time made AWS more expensive for a team without existing setup.',
      },
      {
        question: 'Which AWS services replace Supabase?',
        answer:
          'RDS for PostgreSQL, Cognito for login, S3 and CloudFront for files, and API Gateway with Lambda for the API. Live updates need another service, such as AppSync or API Gateway WebSockets.',
      },
      {
        question: 'When is AWS the better choice?',
        answer:
          'When the team already runs AWS, when you need a standby database with automatic failover, or when customers require private networking.',
      },
      {
        question: 'What is the largest AWS cost in this comparison?',
        answer:
          'Login. Cognito Essentials costs $0.015 for each monthly user after the first 10,000, which is $150 a month for 20,000 users. The Lite tier is $55.',
      },
    ],
  },
  {
    slug: 'supabase-edge-functions-limits-when-to-use-worker',
    title: 'Supabase Edge Functions limits: what to move to a worker',
    summary:
      'CPU, memory and timeout limits, with measured CSV exports from 50,000 to 1 million rows, three questions for choosing what to move, and what a worker costs.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the timeout for Supabase Edge Functions?',
        answer:
          'A worker can run for 150 seconds on Free and 400 seconds on paid plans. If no response has been sent within 150 seconds, the caller gets a 504 on every plan.',
      },
      {
        question: 'What is the CPU limit for Supabase Edge Functions?',
        answer:
          "2 seconds of CPU time per worker, on all plans. Time spent waiting for a database or an API doesn't count toward it.",
      },
      {
        question: 'What does error 546 mean in Supabase?',
        answer:
          'The function used too much CPU or memory and was stopped, reported as WORKER_RESOURCE_LIMIT. Reduce the work per request or move it to a worker.',
      },
      {
        question: 'Do background tasks avoid the Edge Function limits?',
        answer:
          'No. EdgeRuntime.waitUntil lets you answer the caller early, but the task runs in the same worker with the same CPU, memory and clock limits.',
      },
    ],
  },
  {
    slug: 'supabase-auth-pricing-sso',
    title: 'Supabase Auth pricing when customers ask for SSO',
    summary:
      '5,000 users cost $25 a month with no SSO and $99.25 when all of them use it. How SSO users are counted, against Cognito and Clerk, and when Team matters.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much does Supabase SSO cost?',
        answer:
          'On Pro, 50 monthly SSO users are included and each one after that is $0.015. For 2,000 SSO users that adds $29.25 to the $25 plan.',
      },
      {
        question: 'Is Google login counted as SSO in Supabase?',
        answer:
          'No. SSO users are people who sign in through a SAML 2.0 identity provider. Google and GitHub sign-ins count as ordinary monthly active users, with 100,000 included on Pro.',
      },
      {
        question: 'Do I need the Supabase Team plan to offer SSO to customers?',
        answer:
          "No. SAML for your app's users works on Pro. Team, from $599 a month, adds SSO for your own staff in the Supabase dashboard, SOC 2 reports and longer backups and logs.",
      },
      {
        question: 'What counts as a monthly active user in Supabase?',
        answer:
          "A person who signs in or refreshes a session during the billing cycle, counted once. Users who exist in the table but don't return aren't counted.",
      },
    ],
  },
  {
    slug: 'self-hosted-supabase-vs-cloud',
    title: 'Self-hosted Supabase vs Cloud: a year of running it',
    summary:
      'Who does updates, backups and recovery in each case, a year of server costs and hours, and the features that exist only on the hosted platform.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does self-hosting Supabase save money?',
        answer:
          'Not for a small project. A 4 GB server with daily backups was $374.40 a year in our example, against $360 for Supabase Pro on Small compute. A larger setup saved $751 a year before about 50 hours of work.',
      },
      {
        question: 'What server does self-hosted Supabase need?',
        answer:
          'At least 4 GB of memory, 2 CPU cores and 40 GB of SSD. Supabase recommends 8 GB, 4 cores and 80 GB or more.',
      },
      {
        question: 'What is missing in self-hosted Supabase?',
        answer:
          'Branching, managed backups and point-in-time recovery, advanced metrics, analytics and vector buckets, ETL and the management API. Studio also handles a single project.',
      },
      {
        question: 'Who supports self-hosted Supabase?',
        answer:
          "The community. You're responsible for the server, security, updates, backups, monitoring and recovery.",
      },
    ],
  },
  {
    slug: 'supabase-vs-postgres',
    title: 'Supabase vs Postgres: when you need more than a database',
    summary:
      'One private notes feature built twice, with 23 lines of server code or 4 row-level security policies, the same access tests, and what each service replaces.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Supabase just Postgres?',
        answer:
          'Each project is a full Postgres database, with a generated API, login, file storage, live updates and functions around it. You can use only the database with a normal connection string.',
      },
      {
        question: 'When is plain Postgres enough?',
        answer:
          "When you already have a backend. Django, Rails, Laravel or Express apps have their own queries, login and permissions, so Supabase's services would repeat them.",
      },
      {
        question: 'What happens if a Supabase table has no row-level security?',
        answer:
          'Any role with a grant on the table can read and write all of its rows through the Data API. Enable row-level security and set grants on every exposed table.',
      },
      {
        question: 'Can I leave Supabase and keep my Postgres data?',
        answer:
          'Yes, pg_dump exports it to any Postgres. Policies that call auth.uid(), stored file links and user accounts need separate work.',
      },
    ],
  },
  {
    slug: 'supabase-storage-s3-compatible-client-test',
    title: 'Is Supabase Storage S3 compatible? An SDK test',
    summary:
      "The requests the AWS SDK for JavaScript really sends, checked against Supabase's list: which uploads work, which options fail, and a signed-link checksum trap.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I use the AWS SDK with Supabase Storage?',
        answer:
          "Yes. Set the project's S3 endpoint, turn on path-style addressing and use S3 access keys from the dashboard. Uploads, multipart uploads, signed URLs and batch deletes are supported.",
      },
      {
        question: 'Which S3 features does Supabase Storage not support?',
        answer:
          'ACLs, object tags, storage classes, Object Lock, KMS and customer-provided encryption keys, and bucket CORS rules set through S3.',
      },
      {
        question: 'Do Supabase S3 access keys respect row-level security?',
        answer:
          'No. They have full access to all buckets, so keep them on a server. For per-user access, sign requests with a session token, which applies your policies.',
      },
      {
        question: 'Why does a signed upload link fail with a checksum error?',
        answer:
          'Recent AWS SDKs sign the CRC32 of an empty body into the link by default. Set requestChecksumCalculation to WHEN_REQUIRED before creating the link.',
      },
    ],
  },
  {
    slug: 'clerk-vs-supabase-auth-organizations',
    title: 'Clerk vs Supabase Auth for company accounts',
    summary:
      "One person in two companies, an invitation opened twice and a removed member, tested on Postgres policies and compared with Clerk's organizations and price.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does Supabase Auth have organizations?',
        answer:
          'Not as a built-in feature. You create tables for companies, members and invitations, and use row-level security policies to separate them.',
      },
      {
        question: 'How fast does a removed member lose access?',
        answer:
          "With Clerk, within about a minute, because its session token lasts 60 seconds. With Supabase, at once if policies check the membership table, or up to the token's lifetime if they trust the token.",
      },
      {
        question: 'How much does Clerk cost for B2B apps?',
        answer:
          'Pro is $25 a month, with 100 monthly retained companies of up to 20 members. The $100 add-on removes the member limit, and each company after 100 costs $1 a month.',
      },
      {
        question: 'Can I use Clerk with a Supabase database?',
        answer:
          "Yes. Supabase accepts Clerk as a third-party auth provider, and row-level security policies read the claims in Clerk's token.",
      },
    ],
  },
  {
    slug: 'supabase-auth-nextjs-previews-separate-backend',
    title: 'Supabase Auth with Next.js previews and a separate API',
    summary:
      'Redirect wildcards, per-hostname cookies and token checks tested across production, a pull request preview and its replacement, with backend code.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why does Supabase login on a preview redirect to production?',
        answer:
          "The preview's address isn't in the redirect list, so Supabase falls back to the Site URL. Add a wildcard such as https://*-your-team.vercel.app/** to the list.",
      },
      {
        question: 'Why am I signed out on every new Vercel deployment?',
        answer:
          'The session cookie belongs to one hostname, and each deployment gets a new one. Test on the branch URL, which stays the same for the pull request.',
      },
      {
        question: 'How should a separate backend verify Supabase tokens?',
        answer:
          "Fetch the project's public keys from /auth/v1/.well-known/jwks.json and verify signature, issuer and audience. Use the project that belongs to that environment.",
      },
      {
        question: 'Does signing out of Supabase end other sessions?',
        answer:
          "In the JavaScript client, yes. signOut() uses the global scope by default. Pass scope: 'local' to end only the current session.",
      },
    ],
  },
  {
    slug: 'supabase-edge-function-external-api-retries',
    title: 'Call an external API from a Supabase Edge Function once',
    summary:
      'A slow email API made three retries send three emails. One idempotency key and a stored job made it one. Test results, a Resend example and an outbox table.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I call an external API from a Supabase Edge Function?',
        answer:
          "Use fetch with a timeout, keep the API key in function secrets, and send an idempotency key built from your event, such as order-paid/1042, so that a retry isn't a second action.",
      },
      {
        question: 'Why did my Edge Function send the same email twice?',
        answer:
          'Usually a timeout. The provider accepted the first request but the answer arrived too late, and the retry was treated as a new request because it had no key or a new one.',
      },
      {
        question: 'How long does a Resend idempotency key last?',
        answer:
          '24 hours. After that, the same key sends a new email, so stop retrying earlier and check the stored email ID before replaying an old job.',
      },
      {
        question: 'Do I need a queue if I use idempotency keys?',
        answer:
          'You need stored work of some kind. A key makes retries safe, but if the function stops before retrying, only a table or queue remembers that the call is due.',
      },
    ],
  },
  {
    slug: 'supabase-alternatives',
    title: 'Supabase alternatives: replace one service or all of it',
    summary:
      'What moving Auth, Storage, Realtime and the database each involves, four stacks priced for 10,000 users, and how to keep the database and change one part.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the best alternative to Supabase?',
        answer:
          'It depends on the part you use. Appwrite is the closest hosted bundle, Neon keeps Postgres, and Firebase is strongest for offline mobile apps. If one service is the problem, replace only that one.',
      },
      {
        question: 'Can I keep passwords when I leave Supabase Auth?',
        answer:
          'Yes. Password hashes are in your own database as bcrypt, and Clerk, Better Auth and Appwrite accept them. Active sessions end, so everyone signs in once more.',
      },
      {
        question: 'Is there an open source alternative to Supabase?',
        answer:
          'Supabase itself is open source and can be self-hosted. Appwrite, Nhost and PocketBase are others, though PocketBase advises against production-critical use before version 1.0.',
      },
      {
        question: 'Do separate services cost less than Supabase?',
        answer:
          'Rarely at startup size. For 10,000 users our separate stack was $82.29 a month with a realtime service and $33.29 without one, against $25 for Supabase Pro.',
      },
    ],
  },
  {
    slug: 'supabase-vs-firebase-offline-mobile',
    title: 'Supabase vs Firebase for an app that must work offline',
    summary:
      'Two offline edits replayed in both orders, what each client stores without a network, and monthly cost: $2.71 on Firestore, $74 with Supabase and PowerSync.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does Supabase work offline?',
        answer:
          'Not by itself. In our test the client returned a network error and sent nothing after the connection came back. Teams add a sync layer such as PowerSync, which keeps a SQLite copy and an upload queue.',
      },
      {
        question: 'Is Firebase offline by default?',
        answer:
          'Cloud Firestore is on Android and Apple devices. On the web you have to enable the persistent cache.',
      },
      {
        question: 'How does Firestore handle conflicting offline edits?',
        answer:
          'The last write to arrive wins. update() changes only the named fields, so edits to different fields both survive, while set() without merge replaces the whole document.',
      },
      {
        question: 'What does PowerSync cost with Supabase?',
        answer:
          'PowerSync Pro starts at $49 a month with 30 GB synced and 1,000 devices connected at once, on top of Supabase Pro at $25.',
      },
    ],
  },
  {
    slug: 'appwrite-vs-supabase-pricing',
    title: 'Appwrite vs Supabase pricing from 1,000 to 50,000 users',
    summary:
      'The same users, storage, rows and downloads priced on both Pro plans. Where cache rate and rows read change the winner, and whether passwords can move.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does Appwrite cost less than Supabase?',
        answer:
          'Both Pro plans start at $25. In our model Appwrite was lower at 10,000 users, $27.58 against $31.00, and higher at 50,000 users if Supabase served most downloads from cache, $120.58 against $93.19.',
      },
      {
        question: 'How does Appwrite count database reads?',
        answer:
          'Per row returned, not per request. A list of 50 rows is 50 reads. Pro includes 1.75 million reads a month, then $0.060 per 100,000.',
      },
      {
        question: 'How many users are included?',
        answer:
          'Supabase Pro includes 100,000 monthly active users and Appwrite Pro includes 200,000. Extra users cost $0.00325 each on Supabase and $3 per 1,000 on Appwrite.',
      },
      {
        question: 'Can users keep their passwords when moving between them?',
        answer:
          'Yes in both directions, because both let you export password hashes and import existing ones. People who use Google or GitHub sign in again.',
      },
    ],
  },
  {
    slug: 'railway-vs-supabase',
    title: 'Railway vs Supabase for an API, database and logins',
    summary:
      'Railway runs your server, Supabase provides login and files. Four setups priced from $7.75 to $30 a month, what you still build, and when to use both.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can Supabase replace Railway?',
        answer:
          'Only if your server code fits in Edge Functions, which are limited to 2 seconds of CPU and 256 MB of memory. A long-running API or worker needs a host such as Railway.',
      },
      {
        question: 'Does Railway include user authentication?',
        answer:
          'No. You add a library that stores users in your Postgres, or a login service. Supabase includes login for 100,000 monthly users on Pro.',
      },
      {
        question: 'Can I use Railway and Supabase together?',
        answer:
          "Yes. Use Supabase for data and login, and run the API on Railway. The API verifies Supabase's tokens and connects through the pooled connection string. Our example cost about $30 a month.",
      },
      {
        question: 'Is Railway Postgres managed?',
        answer:
          'Railway maintains a single node. Backups are something you turn on, and automatic failover requires converting the service to a high-availability cluster.',
      },
    ],
  },
  {
    slug: 'supabase-realtime-pricing-chat-room',
    title: 'Supabase Realtime pricing for a growing chat room',
    summary:
      'The same 1.44 million chat messages cost $42.50, $112.50 or $382.50 a month in rooms of 5, 25 and 100. The formula, presence costs and four ways to cut it.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How does Supabase count Realtime messages?',
        answer:
          'A broadcast counts once when sent and once for each other subscriber that receives it. In a room of 25 people, one chat message is billed as 25.',
      },
      {
        question: 'How much does Supabase Realtime cost?',
        answer:
          "Pro includes 5 million messages and 500 peak connections. After that it's $2.50 per million messages and $10 per 1,000 peak connections, both in whole packages.",
      },
      {
        question: 'Does presence cost extra in Supabase?',
        answer:
          'Presence events count as Realtime messages. Each change goes to everyone in the channel, so frequent updates such as typing indicators can cost more than the chat.',
      },
      {
        question: 'How do I lower my Supabase Realtime bill?',
        answer:
          'Subscribe only to the open room, batch messages in busy rooms, disconnect hidden tabs and send from servers with the Broadcast REST API instead of subscribing.',
      },
    ],
  },
  {
    slug: 'lambda-provisioned-concurrency-cost',
    title: 'When is Lambda provisioned concurrency worth paying for?',
    summary:
      'Provisioned concurrency breaks even at 60% utilization. A dated cost model of all-day vs scheduled capacity on one API trace, with spillover counted.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Lambda provisioned concurrency cost?',
        answer:
          'In US East it is $0.0000041667 per GB-second while enabled, about $5.48 a month for one 512 MB environment left on all day, plus a lower duration rate of $0.0000097222 per GB-second for requests it serves.',
      },
      {
        question: 'When does provisioned concurrency save money?',
        answer:
          'When each provisioned environment is busy more than 60% of the time it is enabled: below that, the reservation costs more than the duration discount saves.',
      },
      {
        question: 'Should I schedule Lambda provisioned concurrency?',
        answer:
          'If your traffic has a predictable peak, yes. In our model, 15 environments on weekdays 08:00 to 20:00 cost $126.44 a month against $131.34 with none and $171.28 with 15 all day.',
      },
      {
        question: 'What happens when requests exceed provisioned concurrency?',
        answer:
          'Lambda serves them on standard, unreserved concurrency. Those environments may cold-start; their logs show an Init Duration.',
      },
    ],
  },
  {
    slug: 'aws-app-runner-pricing-quiet-hours',
    title: 'AWS App Runner pricing for a service with quiet hours',
    summary:
      'Price an existing App Runner service month by month: provisioned memory, active vCPU, builds, a scheduled pause, and the payback on moving off it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I still use AWS App Runner?',
        answer:
          'Existing customers can, including creating new services. App Runner stopped accepting new customers on 30 April 2026, and AWS recommends Amazon ECS Express Mode to new ones.',
      },
      {
        question: 'How is App Runner billed when idle?',
        answer:
          "A provisioned instance that isn't handling requests bills memory only, $0.007 per GB-hour in US East. Active instances add $0.064 per vCPU-hour, with a one-minute vCPU minimum each time an instance starts processing.",
      },
      {
        question: 'Does pausing App Runner save money?',
        answer:
          'It stops the memory charge while paused. For a 2 GB service paused on weekday nights and weekends, that saved $6.57 of a $30.04 month in our model, and nothing answers requests while it is paused.',
      },
      {
        question: 'Is it worth migrating off App Runner to save money?',
        answer:
          'Rarely for a small service. A 16-hour migration at $100 an hour takes 53 months to repay on a $30 monthly bill, even if the new platform were free.',
      },
    ],
  },
  {
    slug: 'vercel-ai-gateway-alternatives-customer-spend-limits',
    title: 'Vercel AI Gateway alternatives with per-customer spend limits',
    summary:
      'Eight ways to cap what each of your customers spends on AI, which caps hold under concurrent calls, and what each gateway charges on top of model prices.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can Vercel AI Gateway limit spend per customer?',
        answer:
          'Not directly. Its budgets cover a team, project, API key, team member or Vercel app. To limit one of your own customers, create an API key with a budget for each of them.',
      },
      {
        question: 'Which AI gateway supports budgets for my own customers?',
        answer:
          "Cloudflare AI Gateway can group spend by a customer ID in request metadata, LiteLLM has customer organizations and members, and Gregale's gateway, in beta, takes the customer in a header. With OpenRouter, use one key per customer.",
      },
      {
        question: 'Is an AI gateway budget a hard limit?',
        answer:
          'Often not. Vercel calls its budget a soft cap, and Cloudflare and OpenAI say spend can run slightly over. A gateway that reserves the largest possible cost before each call holds much closer to the cap.',
      },
      {
        question: 'Do gateway budgets count my own provider keys?',
        answer:
          "It depends. On Vercel, spend on your own provider keys doesn't count toward budgets. On OpenRouter it counts only after you turn on a setting. Test the cap with the key you'll use.",
      },
    ],
  },
  {
    slug: 'litellm-proxy-docker-persistent-budgets',
    title: 'LiteLLM proxy in Docker: budgets that survive a restart',
    summary:
      'A Docker Compose setup with Postgres, what happened to a $0.10 budget after a restart, a SIGKILL and 40 calls at once, and what the proxy costs to run.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does LiteLLM need a database?',
        answer:
          "Yes, for virtual keys and budgets. Without Postgres you can route calls, but spend isn't stored. In our test, a key that had used its budget was still refused after the proxy restarted.",
      },
      {
        question: 'Can LiteLLM lose recorded spend?',
        answer:
          'Yes. Spend is written to Postgres in the background. When we killed the process right after three calls, $0.06 was never saved. A normal stop with SIGTERM wrote it.',
      },
      {
        question: 'How much memory does the LiteLLM proxy need?',
        answer:
          'LiteLLM suggests starting load tests with 1 vCPU and 4 GiB of memory per worker, then adjusting to what you measure.',
      },
      {
        question: 'What status code does LiteLLM return when a budget is used up?',
        answer:
          "HTTP 422 with the type budget_exceeded in the version we tested, 1.114.2. It isn't a 429, so code that handles only rate limits will miss it.",
      },
    ],
  },
  {
    slug: 'ai-gateway-vs-mcp-gateway',
    title: 'AI gateway vs MCP gateway: who controls spend and tools?',
    summary:
      'One request followed from prompt to tool call, with a forbidden refund and a looping agent run through each gateway, both and neither.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between an AI gateway and an MCP gateway?',
        answer:
          'An AI gateway handles calls to the model: provider, budget and failover. An MCP gateway handles calls to tools: who may use which tool, and a record of what ran.',
      },
      {
        question: 'Do I need both an AI gateway and an MCP gateway?',
        answer:
          "Use both when agents in your product change customer data. If the agent only reads the user's own data, start with the AI gateway. For staff assistants connected to company systems, start with the MCP gateway.",
      },
      {
        question: 'Can an AI gateway stop an agent from calling a tool?',
        answer:
          "Not reliably. It sees the model asking for the tool, but your app runs it. The permission check belongs in the MCP gateway or in the tool's server.",
      },
      {
        question: 'Can an MCP gateway limit AI costs?',
        answer:
          'No. It sees short tool calls, not the tokens the model reads and writes. In our test, a looping agent made 100 model calls behind an MCP gateway until our own limit stopped it.',
      },
    ],
  },
  {
    slug: 'build-vs-buy-llm-router',
    title: 'Build or buy an LLM router? Failover tests and real costs',
    summary:
      'Three failover policies timed against a failing and a hanging provider, a small router you can copy, and the point where a gateway fee passes your upkeep.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Should I build my own LLM router?',
        answer:
          'Build it for one app, two providers and simple rules. Buy or adopt one when several apps share it or when you need budgets, cost per customer and logs.',
      },
      {
        question: 'How do I switch to another model provider when one fails?',
        answer:
          "Turn off the client's own retries, set a time limit, and call the second provider. Add a circuit breaker that skips the first provider for a few seconds after three failures in a row.",
      },
      {
        question: 'Why is my LLM fallback slow?',
        answer:
          "The client is probably retrying the broken provider first. OpenAI's Node client makes three attempts by default, which added about 1.3 seconds on errors and over 7 seconds on a hanging provider in our test.",
      },
      {
        question: 'Can I switch providers in the middle of a streamed answer?',
        answer:
          'Not without starting the answer again. Set a limit on the time to the first token, and treat a failure after that as an error.',
      },
    ],
  },
  {
    slug: 'openai-api-rate-limits-multi-tenant-fairness',
    title: 'OpenAI API rate limits: sharing one quota between customers',
    summary:
      'One busy customer and nine quiet ones share 2 million tokens a minute: four scheduling policies compared, with the queue code that kept everyone served.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Are OpenAI rate limits per API key or per organization?',
        answer:
          "They apply to your organization and project. Creating more keys or projects doesn't add capacity, because the organization's limit still covers all of them.",
      },
      {
        question: 'How do I stop one customer from using the whole OpenAI rate limit?',
        answer:
          'Keep a queue for each customer and take one request from each in turn. In our simulation, that served every request from nine quiet customers and gave the busy one what was left.',
      },
      {
        question: 'What does the slow_down error mean?',
        answer:
          "It is a 429 for traffic that rose too fast, even if you're under your limit. OpenAI advises raising traffic by no more than 50% every 15 minutes above 1 million tokens a minute.",
      },
      {
        question: 'Do failed requests count toward the OpenAI rate limit?',
        answer:
          'Yes, unsuccessful requests count toward the per-minute limit. Wait for the time in the reset headers, with some random delay, instead of retrying at once.',
      },
    ],
  },
  {
    slug: 'anthropic-prompt-caching-pricing-break-even',
    title: 'Anthropic prompt caching pricing: when does it pay off?',
    summary:
      'Break-even hit rates for the 5-minute and 1-hour cache, cost per 1,000 requests at six traffic levels, and four things that quietly turn hits into writes.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much does Anthropic prompt caching cost?',
        answer:
          'Writing to the 5-minute cache costs 1.25 times the input price, and the 1-hour cache 2 times. Reading costs 0.1 times on most models and 0.05 times on Opus and Sonnet 5.5 and 5.6.',
      },
      {
        question: 'When does prompt caching save money?',
        answer:
          'After one read with the 5-minute cache and two reads with the 1-hour cache. For Sonnet 5.6 that is a hit rate of about 21% and 51%.',
      },
      {
        question: 'Why is my Claude prompt not being cached?',
        answer:
          'It may be below the minimum length, 512 tokens on current models and up to 4,096 on older ones. There is no error. Also check that nothing before the cache marker changes, such as a timestamp.',
      },
      {
        question: 'Is prompt caching the same as response caching?',
        answer:
          'No. Prompt caching lowers the price of reading the same prefix, and the model still writes a new answer. A response cache returns a stored answer without calling the model.',
      },
    ],
  },
  {
    slug: 'openai-batch-api-pricing-vs-live-queue',
    title: 'OpenAI Batch API pricing: when a live queue is better',
    summary:
      '20,000 records a night priced four ways on three models, with a test of late, failed and out-of-order results, and a table design that survives them.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much does the OpenAI Batch API cost?',
        answer:
          'Half the standard token price, on supported models. For 20,000 records a night on GPT-6.1 Terra, we calculated $825 a month instead of $1,650.',
      },
      {
        question: 'How long does an OpenAI batch take?',
        answer:
          'The only stated window is 24 hours. It may finish much sooner, but plan for the full day. For results in 2 or 8 hours, use a background request at 30% or 40% off.',
      },
      {
        question: 'Does the Batch API return results in the same order?',
        answer:
          'Not necessarily. Match each result by custom_id. In our test, matching by line number attached every result to the wrong record.',
      },
      {
        question: 'What happens to a batch that expires?',
        answer:
          'OpenAI keeps and bills the completed requests, and lists the others as batch_expired in the error file. Resubmit only those.',
      },
    ],
  },
  {
    slug: 'openai-streaming-tool-calls-partial-arguments',
    title: "OpenAI streaming tool calls: don't run partial arguments",
    summary:
      'A refund of $1,250 became $1.25 when code ran half-streamed arguments. Three ways to run a tool call, tested on one normal stream and four awkward ones.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'When is a streamed tool call complete?',
        answer:
          'The arguments are complete at response.function_call_arguments.done. For anything that writes or pays, wait for response.completed, because the connection can still drop in between.',
      },
      {
        question: 'How do I combine streamed tool call arguments?',
        answer:
          'Append each delta to a buffer for its item_id, because fragments of parallel calls are mixed. Or skip the buffers and read the finished calls from response.completed.',
      },
      {
        question: 'Why did my tool run twice after a reconnect?',
        answer:
          'The first stream ended after the tool ran, and the retry produced a new response with a new call_id. Use a key made from your own task and the object, not the call_id.',
      },
      {
        question: 'Does strict mode prevent partial arguments?',
        answer:
          'No. Strict mode makes completed arguments match your schema. A call that was cut off is still incomplete, and a wrong value of the right type still passes.',
      },
    ],
  },
  {
    slug: 'openai-structured-outputs-incomplete-refusal',
    title: 'OpenAI structured outputs: refusals and cut-off answers',
    summary:
      'Six responses tested in the official client: which throw, which return null, and code that sorts every record into accepted, refused, split, review or failed.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Do OpenAI structured outputs always match the schema?',
        answer:
          "Only when the response is complete and isn't a refusal. A refusal or an answer cut off at the token limit doesn't contain a valid object.",
      },
      {
        question: 'How do I detect a refusal in structured outputs?',
        answer:
          'Look for a content item of type refusal. The status is still completed, and output_parsed is null, so checking only for errors will miss it.',
      },
      {
        question: 'What should I do when structured output is truncated?',
        answer:
          'Check for status incomplete with the reason max_output_tokens, then retry once with a higher limit. A retry with the same limit pays again and usually fails again.',
      },
      {
        question: 'Can structured outputs contain wrong values?',
        answer:
          'Yes. A number can have the right type and still be wrong. Check values against each other, for example that invoice lines add up to the total.',
      },
    ],
  },
  {
    slug: 'roll-back-ai-agent-code-prompt-model',
    title: 'Roll back an AI agent: code, prompt and model together',
    summary:
      'Eight combinations of old and new parts, five of them broken, one with no error at all. A release record and a six-step rollback you can rehearse.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I roll back an AI agent?',
        answer:
          "Restore the code, the prompt and the model that were released together, as one change. Then run your evaluation set before you turn the agent's tools back on.",
      },
      {
        question: 'Should prompts be in version control?',
        answer:
          'Yes, or in a prompt tool that gives each version a fixed number. The release should name an exact prompt version, never the latest.',
      },
      {
        question: "Why did quality drop when I didn't deploy anything?",
        answer:
          'Someone may have edited a prompt outside the code, or a model alias now points to a newer version. Log the exact prompt version and model with every call.',
      },
      {
        question: 'Does a rollback undo what the agent did?',
        answer:
          'No. It changes future calls only. Log the release ID with every action, so you can find and correct what the bad release did.',
      },
    ],
  },
  {
    slug: 'langsmith-vs-langfuse',
    title: 'LangSmith vs Langfuse: cost, retention and leaving later',
    summary:
      'Four traffic levels priced on both, from $29 to $2,645 a month, with how long traces are kept, who can export them and what self-hosting takes.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Does Langfuse cost less than LangSmith?',
        answer:
          'For most teams, yes. For 100,000 agent runs a month and five people, we calculated $136 on Langfuse Core and $645 on LangSmith Plus. One person with very detailed traces is closer.',
      },
      {
        question: 'Can I self-host LangSmith or Langfuse?',
        answer:
          'Langfuse is available under the MIT license and needs web and worker containers, Postgres, ClickHouse, Redis or Valkey, and S3 storage. Self-hosted LangSmith requires the Enterprise plan.',
      },
      {
        question: 'How long do LangSmith and Langfuse keep traces?',
        answer:
          'LangSmith keeps base traces for 14 days and extended traces for 180. Langfuse gives 30 days on Hobby, 90 days on Core and 3 years on Pro.',
      },
      {
        question: 'Can I send traces to both LangSmith and Langfuse?',
        answer:
          'Yes. Both accept OpenTelemetry over HTTP, so one collector can send the same traces to each while you compare them.',
      },
    ],
  },
  {
    slug: 'langgraph-vs-crewai-approval',
    title: 'LangGraph vs CrewAI for work that waits for approval',
    summary:
      'The same two-approval process built in both, stopped while waiting, approved twice and crashed at the last step. What ran again and what was lost.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can LangGraph and CrewAI wait for human approval?',
        answer:
          'Yes. LangGraph pauses with interrupt() and a checkpointer. CrewAI Flows use the @human_feedback decorator with saved state. Both continued in a new process in our test.',
      },
      {
        question: 'Why does my LangGraph node run twice?',
        answer:
          'When a run resumes after interrupt(), the step starts again from its first line. Put emails and other side effects in a separate step before the pause.',
      },
      {
        question: 'Which recovers better from a crash, LangGraph or CrewAI?',
        answer:
          "LangGraph in our test: it continued at the step that failed. The CrewAI run couldn't be resumed from its saved approval, because the approval had already been used.",
      },
      {
        question: 'Do I need an agent framework for approvals?',
        answer:
          'Not for two steps and one approval. A database row with a status and a page with a button does the same with less to maintain.',
      },
    ],
  },
  {
    slug: 'rag-deployment-architecture-ingestion',
    title: 'RAG deployment architecture: keep ingestion off live queries',
    summary:
      'Three ways to refresh documents while questions arrive: in-place updates mixed old and new content in half the answers, a second generation in none.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I update RAG documents without wrong answers?',
        answer:
          'Write the new documents as a second generation, check it, and switch one pointer. In our test that never mixed old and new content, while in-place updates did in about half of the answers.',
      },
      {
        question: 'Should RAG ingestion run in the same service as queries?',
        answer:
          'No. Parsing uses a lot of memory and embedding uses your rate limit. A separate worker keeps a large upload from slowing down live answers.',
      },
      {
        question: 'How much storage does a second generation need?',
        answer:
          'Twice the space until you remove the old one. A million vectors of 1,536 dimensions with an HNSW index need about 17 GB in each generation.',
      },
      {
        question: 'Do I have to embed unchanged documents again?',
        answer:
          "No. Save a hash of the text with each chunk and copy the stored vector when the hash is the same and the model hasn't changed.",
      },
    ],
  },
  {
    slug: 'pgvector-vs-pinecone',
    title: 'pgvector vs Pinecone: filters, cost and keeping in sync',
    summary:
      'Filtered search measured in pgvector, Pinecone priced with 1 to 100 namespaces, and the work of keeping documents and vectors in two systems.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is pgvector good enough instead of Pinecone?',
        answer:
          "For most apps with up to a few million vectors, yes, especially if the data and permissions are already in Postgres. Pinecone fits better when you want search as a separate service you don't tune.",
      },
      {
        question: 'Why does pgvector return fewer rows than my limit?',
        answer:
          'The HNSW index finds neighbors first and applies the filter afterwards. Set hnsw.iterative_scan to strict_order. In our test, a 5% filter went from 1.8 rows to all 10.',
      },
      {
        question: 'How much does Pinecone cost?',
        answer:
          'Builder is $20 a month flat, and Standard has a $50 minimum. A query is billed by the size of its namespace, so splitting data by customer can lower the cost a lot.',
      },
      {
        question: 'Can I use pgvector with more than 2,000 dimensions?',
        answer:
          'Yes, with halfvec, which supports HNSW indexes up to 4,000 dimensions. A regular vector column can be indexed up to 2,000.',
      },
    ],
  },
  {
    slug: 'embedding-models-for-rag-switch',
    title: 'Embedding models for RAG: how to switch without a gap',
    summary:
      'What six models cost for 2 million chunks, why a new model on an old index finds nothing, and a six-step switch you can reverse with one setting.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Which embedding model should I use for RAG?',
        answer:
          'Start with a small model and keyword search, and test on 100 to 200 of your own questions. Pay for a larger model only if it finds clearly more of the right documents.',
      },
      {
        question: 'Can I change embedding models without embedding everything again?',
        answer:
          "Usually not, because vectors from different models can't be compared. Voyage's 4 series is an exception: the vendor says its models are compatible with each other.",
      },
      {
        question: 'What happens if I query an index with a different embedding model?',
        answer:
          "If the dimensions match, you get results with no error, but they're meaningless. In our test, the right document was in the top 5 zero percent of the time.",
      },
      {
        question: 'How much does it cost to embed 2 million chunks?',
        answer:
          "At 400 tokens each, $16 with OpenAI's text-embedding-3-small and $104 with text-embedding-3-large, at prices from December 2026.",
      },
    ],
  },
  {
    slug: 'rag-evaluation-metrics-release-gate',
    title: 'RAG evaluation metrics: a release gate that can be trusted',
    summary:
      'The metrics that decide a release, a 240-question set that catches stale answers, and how often a gate is wrong with 50, 200 or 800 questions.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Which metrics should I use to evaluate RAG?',
        answer:
          'Retrieval recall, groundedness, correct refusal when no document fits, use of the current document, and cost and time per answer. Report each question type separately.',
      },
      {
        question: 'How many questions does a RAG evaluation need?',
        answer:
          'At least 200 for an automatic gate. In our simulation, a gate for a 5-point drop blocked 20.6% of unchanged releases with 50 questions and 5.1% with 200.',
      },
      {
        question: 'Can I trust an LLM to judge RAG answers?',
        answer:
          "Only after checking it. Mark about 50 answers yourself and compare. Fix the judge's instructions if you agree on fewer than nine in ten.",
      },
      {
        question: "Why isn't an average score enough?",
        answer:
          'It hides rare questions. In our example the average rose 3.7 points while answers affected by outdated documents fell 26.7 points.',
      },
    ],
  },
  {
    slug: 'sqs-fifo-vs-standard',
    title: 'SQS FIFO vs standard: one busy customer, 5,000 events',
    summary:
      "When per-customer order is worth a FIFO queue, how long a busy customer's events take in each type, and why fair queues may be what you need.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between SQS FIFO and standard queues?',
        answer:
          "A FIFO queue keeps events in order inside a message group and removes sends repeated within five minutes. A standard queue doesn't promise order and may deliver an event twice, but has almost no throughput limit.",
      },
      {
        question: 'Does SQS FIFO guarantee exactly-once processing?',
        answer:
          'Only for sending. If your worker finishes the work and crashes before it deletes the message, the message comes back. Save the event ID with the work, so a repeat does nothing.',
      },
      {
        question: 'What are SQS fair queues?',
        answer:
          "A standard queue where you set a message group ID for each customer. When one customer has a large backlog, SQS hands out the other customers' messages first. It doesn't keep messages in order.",
      },
      {
        question: 'Can I change a standard queue to FIFO?',
        answer:
          'No. You create a new queue whose name ends in .fifo, send new messages to it, and let your workers empty the old queue first.',
      },
    ],
  },
  {
    slug: 'sqs-vs-eventbridge',
    title: 'SQS vs EventBridge: what happens when a service is down',
    summary:
      'One order event, two services and a two-hour outage: what SQS, the new EventBridge custom bus and the classic bus each do, with prices for a million events.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Should I use SQS or EventBridge?',
        answer:
          'Use SQS when one service must handle each message. Use EventBridge when several services need the same event. For important events use both: the bus sends each event to one SQS queue per service.',
      },
      {
        question: 'Does EventBridge lose events when a target is down?',
        answer:
          'It can. The classic bus retries for 24 hours. The new custom bus stops after 5 attempts or 300 seconds by default. Set a queue for failed deliveries, or let the bus deliver to SQS.',
      },
      {
        question: 'Can SQS replay old messages?',
        answer:
          'No. A message is gone once a consumer deletes it. EventBridge can send old events again: the new bus from its own history, the classic bus from an archive you set up before.',
      },
      {
        question: 'Is EventBridge more expensive than SQS?',
        answer:
          'It depends on size. In us-east-1 the classic bus costs $1 per million events and SQS $0.40 per million requests. The new bus charges by data, $0.18 per GB in and $0.05 per GB out.',
      },
    ],
  },
  {
    slug: 'rabbitmq-vs-kafka-vs-redis-streams',
    title: 'RabbitMQ vs Kafka vs Redis Streams for customer event feeds',
    summary:
      'We let a subscriber fall behind, added a new one and replayed from the start. One setup lost 14,700 unread events without an error. Here is how to choose.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'When should I use RabbitMQ instead of Kafka?',
        answer:
          'Use RabbitMQ to give jobs to workers, where each message is handled once and then deleted. Use Kafka when several subscribers read the same events, or when a new one must start from old events.',
      },
      {
        question: 'Can Redis Streams replace Kafka?',
        answer:
          "For a short history that fits in memory, yes. Each group keeps its position, and new groups can read from the start. Trim by age and not by length, or a slow subscriber can lose events it hasn't read.",
      },
      {
        question: 'Does RabbitMQ support replay?',
        answer:
          "Its queues don't, but its streams do. A RabbitMQ stream is a log that keeps events, and consumers can start from a point in time.",
      },
      {
        question: 'How much storage do 7 million events need?',
        answer:
          'At about 250 bytes each, Kafka used 263 bytes on disk per event in our test, so about 1.8 GB for one copy. Redis used 310 bytes of memory per event, about 2.2 GB.',
      },
    ],
  },
  {
    slug: 'cloud-tasks-vs-pubsub-webhooks',
    title: 'Cloud Tasks vs Pub/Sub for sending webhooks to customers',
    summary:
      "One customer is slow and one is down. A model of queues per customer against one shared stream, with attempts, waiting time and Google's current limits.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between Cloud Tasks and Pub/Sub?',
        answer:
          "With Cloud Tasks, the sender picks the address, the time and the queue's rate for each task. With Pub/Sub, the sender publishes an event and every subscription gets a copy.",
      },
      {
        question: 'Can Cloud Tasks limit the rate for each customer?',
        answer:
          'Yes, if each customer has a queue. The limits are set on the queue, and the default quota is 1,000 queues per region in a project.',
      },
      {
        question: 'Does Pub/Sub push have a rate limit per subscriber?',
        answer:
          "You can't set one. Pub/Sub sends faster while your endpoint succeeds and slower when it fails, and that backoff applies to all messages in the subscription.",
      },
      {
        question: 'Does Cloud Tasks deliver a task only once?',
        answer:
          "Usually, but Google doesn't promise it. Send an event ID with each webhook so that the receiver can ignore a repeat.",
      },
    ],
  },
  {
    slug: 'upstash-qstash-pricing',
    title: 'Upstash QStash pricing: what 100,000 events really cost',
    summary:
      'QStash counts every delivery attempt to every receiver. See the bill for 1, 3 and 5 receivers with retries, and when the $180 plan starts to pay off.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much does QStash cost?',
        answer:
          '$1 per 100,000 messages on pay as you go, checked on 22 December 2026. Fixed plans start at $180 a month, which pays off above 18 million messages a month.',
      },
      {
        question: 'Do QStash retries count as messages?',
        answer:
          'Yes. Every delivery attempt counts. An endpoint that never answers uses four messages for each event with the default of three retries.',
      },
      {
        question: 'Does a QStash URL group count as one message?',
        answer:
          'No. It counts one message for each address in the group. 100,000 events sent to three addresses are 300,000 messages, or $3.',
      },
      {
        question: 'How long does QStash keep retrying?',
        answer:
          'The default is three retries: after about 12 seconds, 2.5 minutes and 30 minutes. You can raise the number, and later waits grow to a day at most.',
      },
    ],
  },
  {
    slug: 'temporal-self-hosted-cost',
    title: 'What self-hosting Temporal costs: servers, upgrades, restores',
    summary:
      'AWS list prices for one server and for two zones, the hours to add, the break-even with Temporal Cloud, and what a restore from backup did to open orders.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much does it cost to self-host Temporal?',
        answer:
          'About $107 a month on AWS for one server with a small Postgres, or $452 for two zones, at list prices on 22 December 2026. Eight hours of work at $90 add $720.',
      },
      {
        question: 'When is self-hosted Temporal less expensive than Temporal Cloud?',
        answer:
          'At $50 per million actions plus 10% support, the two-zone servers alone match the cloud bill at about 8 million actions a month. With eight hours of work it is about 21 million.',
      },
      {
        question: 'Does self-hosted Temporal need Cassandra or Elasticsearch?',
        answer:
          "No. Postgres can hold both the workflows and the search data. Temporal's guide for small deployments uses one server process and Postgres.",
      },
      {
        question: 'What happens to workflows when I restore a Temporal backup?',
        answer:
          'They go back to the time of the backup. In our test an order that had finished came back as running, and a newer order was gone. Use point-in-time recovery and idempotency keys.',
      },
    ],
  },
  {
    slug: 'prefect-vs-temporal-worker-crash',
    title: 'Prefect vs Temporal: which one survives a worker crash?',
    summary:
      'We killed the worker in the middle of an order. Temporal went on after 11 seconds. Prefect waited for us, then skipped the finished step. When each fits.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between Prefect and Temporal?',
        answer:
          "Prefect schedules and watches Python data flows that run in your process. Temporal keeps each workflow's state on its server and gives the steps to workers, so a workflow continues when a worker dies.",
      },
      {
        question: 'Does Prefect restart a flow after a crash?',
        answer:
          'Not by itself in our test: the run stayed in the running state. With heartbeats and an automation, Prefect can mark a silent run as crashed and start it again.',
      },
      {
        question: 'Does Prefect run finished tasks again?',
        answer:
          'Yes, unless you save their results. Set persist_result and a cache policy on the task, and keep the results where the next worker can read them.',
      },
      {
        question: 'Can Prefect wait for human approval?',
        answer:
          'Yes. A flow can pause for input, or suspend so that its process stops. For thousands of processes that each wait for days, Temporal fits better.',
      },
    ],
  },
  {
    slug: 'bullmq-vs-temporal',
    title: 'BullMQ vs Temporal for an order that waits two days',
    summary:
      "Both survived a worker crash in our test. A Redis crash lost BullMQ's two-day job with default settings. See what state you must store yourself with each.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'When should I move from BullMQ to Temporal?',
        answer:
          'When one process has several steps, waits for days, can be canceled, and support asks where it is stuck. For jobs with one step, such as emails or thumbnails, keep BullMQ.',
      },
      {
        question: 'Are BullMQ delayed jobs safe if Redis restarts?',
        answer:
          'Only if Redis saves them. In our test a two-day job was lost after Redis was killed with its default settings, and kept with the append-only file turned on.',
      },
      {
        question: 'What happens to a BullMQ job when the worker crashes?',
        answer:
          'Another worker picks it up after its lock runs out. That took about 73 seconds with default settings, and the job ran again from its start.',
      },
      {
        question: 'Does BullMQ work without Redis?',
        answer:
          'It now has an optional Postgres backend. BullMQ still uses Redis by default and calls it the better tested choice.',
      },
    ],
  },
  {
    slug: 'restate-vs-temporal-order-workflow',
    title: 'Restate vs Temporal: an order that fails after payment',
    summary:
      'We killed the same order after authorization in both. Compare duplicate calls, recovery, what must keep running, and how a new version affects open orders.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between Restate and Temporal?',
        answer:
          'Restate is one server program that calls your services over HTTP. Temporal has a server with a database, and your workers ask it for work. Both save each finished step.',
      },
      {
        question: 'Can Restate or Temporal charge a customer twice?',
        answer:
          "A finished step isn't run again. A step that was interrupted is, in both. Send the payment provider the same idempotency key on each try.",
      },
      {
        question: 'How do I change a workflow while orders are open?',
        answer:
          'In Restate, register the new version at a new address and keep the old one running until its orders finish. In Temporal, patch the workflow or use worker versions.',
      },
      {
        question: 'Is Restate good for workflows that run for months?',
        answer:
          "Restate's docs advise against handlers that run for days or months, because old deployments must stay up. Split them with delayed calls, or use Temporal.",
      },
    ],
  },
  {
    slug: 'temporal-vs-airflow-backfills',
    title: 'Temporal vs Airflow: backfilling a week with one bad day',
    summary:
      "Seven missed days, one that fails. Airflow ran all seven. Temporal's default schedule setting ran one. Compare reruns, limits, crashes and hosting costs.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Should I use Temporal or Airflow?',
        answer:
          'Use Airflow for dated data loads with backfills and people who watch them. Use Temporal for processes that react to events, wait for people and must continue after a crash.',
      },
      {
        question: 'Can Temporal do backfills?',
        answer:
          'Yes, a schedule can be backfilled for a time range. Set the overlap policy to BufferAll. With the default, Skip, days that are due while another one runs are skipped.',
      },
      {
        question: 'How do I rerun only the failed task in Airflow?',
        answer:
          'Use airflow tasks clear with --only-failed and --downstream for that date. In our test it reran the load and the report, and not the extract.',
      },
      {
        question: 'Can Airflow run two backfills at the same time?',
        answer:
          'Not for the same DAG. In Airflow 3.4.1, the second one was refused until the first had finished.',
      },
    ],
  },
  {
    slug: 'dagster-vs-airflow-backfill',
    title: 'Dagster vs Airflow: one corrected day in a month of data',
    summary:
      "We corrected one old day. Dagster found the affected partition and fixed it in 3 steps instead of 61, but didn't flag the month report. Airflow needs the date.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the main difference between Dagster and Airflow?',
        answer:
          "Dagster tracks tables and which data they were built from. Airflow tracks task runs for each date. That's why Dagster can point to tables that are out of date.",
      },
      {
        question: 'Does Dagster rebuild tables when old data changes?',
        answer:
          'It marks them as unsynced. To rebuild automatically you add an automation rule, and the ready-made eager rule looks only at the latest partition unless you change it.',
      },
      {
        question: 'How do I rerun one day in Airflow?',
        answer:
          'Create a backfill for that date with --reprocess-behavior completed. Then rerun the pipelines that use its result, such as a monthly report.',
      },
      {
        question: 'How much does hosted Dagster cost?',
        answer:
          '$10 a month plus $0.04 per credit for one person, or $100 plus $0.035 for a small team, checked on 22 December 2026. One table built is one credit.',
      },
    ],
  },
  {
    slug: 'cron-vs-airflow',
    title: 'Cron vs Airflow: when a nightly pipeline should move',
    summary:
      'A 10-line change lets cron skip finished steps and find missed days. See the script, what Airflow adds, what it costs to keep on, and five signs to move.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Airflow better than cron?',
        answer:
          'For one or two jobs, no. Airflow adds dependencies, backfills, retries for each step and a dashboard. It also needs a scheduler, an API server and a database that run all the time.',
      },
      {
        question: 'How do I rerun a missed cron job?',
        answer:
          'Give the script the day as an argument, and let the nightly job check the last seven days for a missing marker. Then it repairs missed days by itself.',
      },
      {
        question: 'How much memory does Airflow need?',
        answer:
          'The Airflow docs recommend at least 4 GB. In our small test on a laptop, its 14 processes used about 337 MB with no real work.',
      },
      {
        question: 'Can Airflow use SQLite?',
        answer:
          'Only for development. The docs say not to use it in production, and our first backfill on SQLite stopped with a locked database.',
      },
    ],
  },
  {
    slug: 'trigger-dev-vs-n8n',
    title: 'Trigger.dev vs n8n for customer-facing automations',
    summary:
      'A webhook, a slow API and a retry in code or in a visual flow: versions, rollbacks, crashes, licensing and the price of 2,500, 10,000 and 100,000 runs.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between Trigger.dev and n8n?',
        answer:
          'Trigger.dev runs TypeScript tasks from your repository. n8n runs flows that people build in a visual editor, with ready-made connections to hundreds of apps.',
      },
      {
        question: 'Can I use n8n inside my own product?',
        answer:
          'The free license covers your own internal business use. If your customers use n8n through your product, you need an agreement with n8n.',
      },
      {
        question: 'What happens to running tasks when I deploy with Trigger.dev?',
        answer:
          'They keep the version they started with. New runs use the new version, and you can promote an earlier one to go back.',
      },
      {
        question: 'Does n8n retry a failed step?',
        answer:
          "Yes, with Retry On Fail on the node. In our test on 2.50.18, a run whose worker was killed was marked crashed and wasn't started again.",
      },
    ],
  },
  {
    slug: 'n8n-hosting-managed-vs-self-hosted',
    title: 'n8n hosting: n8n Cloud, a managed host or your own server',
    summary:
      'What 10,000 executions a month cost in money and hours on each option, who owns upgrades, backups and the encryption key, and what the free license allows.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the best n8n hosting?',
        answer:
          'Up to about 10,000 executions a month, n8n Cloud, since it includes upgrades. For more executions choose a managed host, and for private data your own server with Docker.',
      },
      {
        question: 'Is self-hosted n8n free?',
        answer:
          'The Community Edition is free for your own internal business use. You pay for the server and your time. Single sign-on, environments and Git need the Business plan.',
      },
      {
        question: 'Can I run n8n without Docker?',
        answer:
          'Only version 2. Since version 3.0, self-hosted n8n needs Docker, and the npm package gets only security fixes for version 2.',
      },
      {
        question: 'What do I need to back up in n8n?',
        answer:
          "The database, the encryption key and any files stored on disk. Without the same key, the saved logins in a restored database can't be read.",
      },
    ],
  },
  {
    slug: 'n8n-queue-mode-when-to-switch',
    title: 'n8n queue mode with Docker Compose: when to switch',
    summary:
      'Queue waits with one and three workers, a Compose file, and the settings that keep a Redis crash from losing runs. Plus what to try before queue mode.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is n8n queue mode?',
        answer:
          'The main n8n process receives webhooks and shows the editor, and separate workers run the flows. Redis holds the queue and Postgres holds the data.',
      },
      {
        question: 'How many n8n workers do I need?',
        answer:
          'Start with one and raise its concurrency if your flows wait for APIs. Add workers for flows that use a lot of CPU. In our test three workers cut the median wait from 15 to 7 seconds.',
      },
      {
        question: 'Is queue mode free in self-hosted n8n?',
        answer:
          "Yes, it's part of the Community Edition. Running more than one main process and storing files in S3 need a paid license.",
      },
      {
        question: 'Does n8n lose executions when Redis restarts?',
        answer:
          'It can. With default Redis settings, all 20 waiting runs were gone after a crash in our test. Turn on the append-only file.',
      },
    ],
  },
  {
    slug: 'n8n-vs-langgraph-human-approval',
    title: 'n8n vs LangGraph for an agent that needs human approval',
    summary:
      'The same draft, approval and publish flow in both, with a restart during the wait and a crash after the approval. What continued, what ran twice, what it costs.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is n8n or LangGraph better for AI agents?',
        answer:
          "n8n is better when the agent connects business apps and people want to see the flow. LangGraph is better when the agent's logic is code with tests and must continue after a crash.",
      },
      {
        question: 'Can n8n wait for human approval?',
        answer:
          'Yes. A Wait node pauses the run until someone opens its link, and the run survives a restart. n8n also has an approval step for tools that an agent wants to use.',
      },
      {
        question: 'Why does LangGraph send my notification twice?',
        answer:
          'On resume, the node that paused runs again from its first line. Move the notification to its own node before the one that calls interrupt().',
      },
      {
        question: 'Can I use n8n and LangGraph together?',
        answer:
          "Yes. Let n8n receive the event and ask the person, and call your LangGraph service over HTTP for the agent's work.",
      },
    ],
  },
  {
    slug: 'solid-queue-vs-sidekiq',
    title: 'Solid Queue vs Sidekiq for a Rails app on Postgres',
    summary:
      '5,000 jobs through both, then a killed worker: Sidekiq was twice as fast and lost five running jobs, while Solid Queue kept a record of each.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Solid Queue faster than Sidekiq?',
        answer:
          'No. In our test with five threads each, Sidekiq finished 5,000 short jobs in 12 seconds and Solid Queue in 29. For a few thousand jobs an hour, both are fast enough.',
      },
      {
        question: 'Does Sidekiq lose jobs when it crashes?',
        answer:
          'The free version can lose the jobs that were running at that moment. Sidekiq Pro keeps them in Redis with super_fetch. A normal restart is different: Sidekiq puts unfinished jobs back.',
      },
      {
        question: 'Does Solid Queue retry failed jobs?',
        answer:
          'Not by itself. Add retry_on to the job class. Sidekiq retries 25 times over about 20 days without any setup.',
      },
      {
        question: 'Does Solid Queue need Redis?',
        answer:
          'No. It stores jobs in your SQL database, which can be the one your app uses or a separate one. Rails recommends a separate one.',
      },
    ],
  },
  {
    slug: 'laravel-octane-vs-php-fpm',
    title: 'Laravel Octane vs PHP-FPM: is a bigger server worth it?',
    summary:
      'Octane halved CPU time per request in our Laravel test. See what that saves at your traffic, and the shared-state bug to check for first.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Laravel Octane faster than PHP-FPM?',
        answer:
          'Yes, for short requests. In our test a route with one Postgres query used 2.5 ms of CPU with Octane and 5.3 ms with PHP-FPM. A page that waits on slow queries gains little.',
      },
      {
        question: 'Does Laravel Octane use more memory?',
        answer:
          'With four workers each, both used about 200 MB in our test. Octane workers keep growing if your code stores data in static variables, so watch one worker over a few thousand requests.',
      },
      {
        question: 'What can break when I move to Octane?',
        answer:
          "Anything that expects a fresh start for each request: static properties, singletons that hold a user, and lists that only grow. One visitor can then see another visitor's data.",
      },
      {
        question: 'Is FrankenPHP faster than PHP-FPM without Octane?',
        answer:
          'Not in our test. Without worker mode it used about the same CPU per request. It does save you a separate web server in the container.',
      },
    ],
  },
  {
    slug: 'symfony-docker-production',
    title: 'Symfony in Docker for production: warm cache, read-only app',
    summary:
      'A Dockerfile for Symfony 8 with the cache built in, and the read-only setup where pages work but cached values are silently never saved.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Should I warm the Symfony cache in the Docker build?',
        answer:
          'Yes. In our test the first request took 0.11 seconds with a warmed cache and 0.64 without. In a read-only container without a warmed cache, the app returns a 500.',
      },
      {
        question: 'Can Symfony run with a read-only file system?',
        answer:
          'Yes, if the cache is built into the image. Give it one writable folder through APP_SHARE_DIR, set while you build, or move cache.app to Redis.',
      },
      {
        question: 'Why does my Symfony cache never keep values in production?',
        answer:
          "The app probably can't write to its cache folder. Symfony then calculates the value each time and shows no error to the visitor. Check permissions, or use Redis.",
      },
      {
        question: 'Where should Symfony logs go in a container?',
        answer:
          "To stderr, which is what Symfony's default production setup does. A log file inside the container is lost when the container is replaced.",
      },
    ],
  },
  {
    slug: 'spring-boot-vs-quarkus',
    title: 'Spring Boot vs Quarkus: start time and memory compared',
    summary:
      "The same API on both: 2.8 against 1.4 seconds to start and 224 against 160 MB. See how far Java's AOT cache closes the gap without a rewrite.",
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Quarkus faster than Spring Boot?',
        answer:
          'It starts faster: 1.4 seconds against 2.8 in our test. Once running they were close, with medians of 2.0 and 2.6 ms for a database read at 50 requests a second.',
      },
      {
        question: 'Does Quarkus use less memory than Spring Boot?',
        answer:
          'Yes. In our test Quarkus used 160 MB after start and Spring Boot 224 MB, both on the JVM. As a native program, Quarkus used 36 MB.',
      },
      {
        question: 'How can I make Spring Boot start faster?',
        answer:
          "Use Java's AOT cache. It cut the start from 2.8 to 1.3 seconds in our test without code changes. Create the cache with the same Java version and jar that you deploy.",
      },
      {
        question: 'Should I move from Spring Boot to Quarkus?',
        answer:
          'Rarely for start time alone. It makes sense for many small services with a fixed memory budget, or when you want a native program. Try the AOT cache first.',
      },
    ],
  },
  {
    slug: 'quarkus-dockerfile-jvm-vs-native',
    title: 'Quarkus Dockerfile: JVM or native image for a small API?',
    summary:
      'Both Quarkus Dockerfiles, with start time, memory, image size and the 2.8 GiB a native build needed in our test, so you can choose before CI does.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How much memory does a Quarkus native build need?',
        answer:
          "Ours peaked at 2.83 GiB for an API with two routes and took 3 minutes 38 seconds to compile. Larger apps need more, so check your build machine's limit.",
      },
      {
        question: 'Can I build a Quarkus native image on a Mac?',
        answer:
          "Yes, but build it inside a Linux container with -Dquarkus.native.container-build=true. Without that flag you get a Mac program that won't run in the image.",
      },
      {
        question: 'Which base image should I use for Quarkus?',
        answer:
          'The generated files use ubi10/openjdk-25-runtime for the JVM and ubi10-quarkus-micro-image for native. They are 133 MB and 9 MB compressed.',
      },
      {
        question: 'Is a Quarkus native image always better?',
        answer:
          'No. It starts faster and uses less memory, but it builds slowly, and some Java libraries need extra settings. For an API that is always running, the JVM image is simpler.',
      },
    ],
  },
  {
    slug: 'hono-vs-flask',
    title: 'Hono vs Flask for a small JSON API: memory and speed',
    summary:
      'The same two routes and Postgres query on Hono and Flask: 2,588 against 968 requests a second, similar idle memory, and when neither matters.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is Hono faster than Flask?',
        answer:
          'Yes, in our test: 2,588 requests a second against 968, with the same Postgres query. At 50 requests a second the medians were 1.6 and 2.3 ms, which nobody notices.',
      },
      {
        question: 'Does Hono use less memory than Flask?',
        answer:
          'A little. Idle, Hono on Node used 54 MB and Flask with one gunicorn worker 64 MB. A second gunicorn worker brought Flask to 124 MB.',
      },
      {
        question: 'Can Flask run in 256 MB?',
        answer:
          'Yes. Two gunicorn workers used 124 MB in our test. Large packages such as pandas change that, so measure your real app under load.',
      },
      {
        question: 'Should I rewrite a Flask API in Hono?',
        answer:
          'Not to save a few milliseconds. Fix slow queries and set enough gunicorn threads first. Hono makes sense if your team already writes TypeScript.',
      },
    ],
  },
  {
    slug: 'nestjs-prisma-docker-production',
    title: 'NestJS and Prisma in Docker: ship the generated client',
    summary:
      'Why a NestJS image fails on start after a good build and migration, the Prisma generator setting that fixes it, and a flag that cut 371 MB to 97.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why is the Prisma client missing in my Docker image?',
        answer:
          "The older generator writes it to node_modules/.prisma. A fresh production install in the last stage doesn't have that folder. Generate into your source folder, or copy the folder over.",
      },
      {
        question: 'When should I run prisma generate in Docker?',
        answer:
          "In the build stage, after npm ci and before the TypeScript build. Without it, the build stops with error TS2307 because the client's files don't exist.",
      },
      {
        question: 'How do I make a NestJS and Prisma image smaller?',
        answer:
          'Install with --omit=dev and --omit=optional. In our test that took production packages from 371 MB to 97. Check first that no other package needs its optional parts.',
      },
      {
        question: 'Should the container run prisma migrate deploy when it starts?',
        answer:
          'No. Several containers would run it at once. Run it once per release, from the build stage or CI, before the new version gets traffic.',
      },
    ],
  },
  {
    slug: 'kamal-rails-deploy',
    title: 'Kamal for Rails: deploy, roll back and what you still run',
    summary:
      'A checked Kamal 2 configuration for Rails, Sidekiq and Redis, how a rollback works, and the monthly server work that stays with your team.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What does Kamal do for a Rails app?',
        answer:
          'It builds your Docker image, pushes it to a registry, starts it on your servers over SSH, and moves traffic once the new version answers its health check.',
      },
      {
        question: 'How do I roll back with Kamal?',
        answer:
          'Run kamal app containers -q to see the versions still on the server, then kamal rollback with that Git commit. It brings back the code, not the database.',
      },
      {
        question: 'Can Kamal run Sidekiq?',
        answer:
          'Yes. Add a second role with its own command, such as bundle exec sidekiq. It uses the same image and can run on the same server or another one.',
      },
      {
        question: 'Does Kamal back up my database?',
        answer:
          'No. It can start a database as an accessory, but backups, upgrades and restore tests are your job. A managed database takes most of that away.',
      },
    ],
  },
  {
    slug: 'python-docker-multi-stage-build',
    title: 'Docker multi-stage build for Python with native libraries',
    summary:
      'Check whether you need a second stage at all, then keep 227 MB of compiler packages out of a Python image without breaking psycopg on import.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Do I need a multi-stage build for Python?',
        answer:
          'Only if a package has to compile. If every package has a ready-built wheel, one stage on python:3.14-slim is enough, and a second would save almost nothing.',
      },
      {
        question: 'Why does my Python app fail with a missing libpq.so.5?',
        answer:
          "The compiled package is there, but the system library isn't. Install libpq5 in the last stage, or use psycopg[binary], which brings its own copy.",
      },
      {
        question: 'Is Alpine better for Python images?',
        answer:
          'It is a smaller download, 18 MB against 44 for slim. But it needs musl wheels. Packages without them compile from source, which is slower and needs a compiler.',
      },
      {
        question: 'Can I copy a Python virtual environment between stages?',
        answer:
          'Yes, if both stages use the same base image and the same path. It holds full paths and files for one Python version, so it breaks when either changes.',
      },
    ],
  },
  {
    slug: 'docker-volume-backup-restore',
    title: 'Docker volume backup and restore: test it on a fresh host',
    summary:
      'Three live copies of a Postgres volume all started, and all three had wrong totals. How to copy a volume safely, restore it, and prove that it works.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I back up a Docker volume while the container is running?',
        answer:
          'Not if it holds a database. In our test all three live copies of a Postgres volume started normally and had wrong data. Stop the container first, or use pg_dump.',
      },
      {
        question: 'How do I back up a Docker volume?',
        answer:
          'Stop the containers that use it. Then run a small container that mounts the volume read-only and writes a tar file to a folder on the host. Start the containers again.',
      },
      {
        question: "Why won't Postgres start from a restored volume?",
        answer:
          'Usually because of permissions, owner or version. The data folder needs mode 0700 or 0750, the right user ID, and the same major version of Postgres.',
      },
      {
        question: 'Is pg_dump better than copying the volume?',
        answer:
          'For most backups, yes. It works while the database runs and restores into newer versions and other processors. A stopped copy is handy for moving a whole server.',
      },
    ],
  },
  {
    slug: 'cloud-run-max-request-size',
    title: 'Cloud Run max request size: the 32 MiB upload limit',
    summary:
      'What refuses a large upload to Cloud Run, why a 24 MiB file can already fail, and when to use a signed URL or HTTP/2 instead.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the maximum request size on Cloud Run?',
        answer:
          "32 MiB for HTTP/1 requests. With HTTP/2 all the way to your container, Cloud Run sets no limit. Replies that aren't streamed are also limited to 32 MiB.",
      },
      {
        question: 'How do I upload files larger than 32 MB to Cloud Run?',
        answer:
          'Send them to Cloud Storage instead. Your service returns a signed URL, the browser uploads to it, and your service then checks the stored file.',
      },
      {
        question: 'Why does a 25 MB file fail on Cloud Run?',
        answer:
          'It is probably sent as base64 inside JSON, which adds a third. A file of 24 MiB is then already over the 32 MiB limit. Send the raw file.',
      },
      {
        question: 'Can I raise the Cloud Run request size limit?',
        answer:
          'Google lists no higher value for HTTP/1. You can turn on HTTP/2 end to end, but then your container must speak h2c, or every request fails.',
      },
    ],
  },
  {
    slug: 'argo-cd-vs-flux',
    title: 'Argo CD vs Flux: promoting one image to production',
    summary:
      'Promotion is one changed digest in both. What differs is rollback, manual changes, deletion and who can press sync. With settings for the first day.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the main difference between Argo CD and Flux?',
        answer:
          'Argo CD comes with a web interface and its own roles for each app. Flux works through Git and Kubernetes objects, and corrects manual changes at each interval by default.',
      },
      {
        question: 'Can I roll back in Argo CD with auto-sync on?',
        answer:
          'Not with its rollback command: the docs say automated sync must be off. Revert the commit in Git instead, which works in Argo CD and Flux.',
      },
      {
        question: 'How often do Argo CD and Flux check Git?',
        answer:
          'Argo CD checks about every three minutes by default. In Flux you set the interval for each object. Both can react at once if you add a Git webhook.',
      },
      {
        question: 'Do I need GitOps for one app?',
        answer:
          'Usually not. With one app on one cluster, a CI job that applies your files is simpler. GitOps pays off with several apps, teams or clusters.',
      },
    ],
  },
  {
    slug: 'grpc-load-balancing',
    title: 'gRPC load balancing: why one replica gets all the traffic',
    summary:
      'One client sent all 627 calls to one of three replicas in our test. Compare three fixes: a gRPC-aware proxy, round_robin and a connection age limit.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why does gRPC traffic go to only one pod?',
        answer:
          'A gRPC client keeps one HTTP/2 connection open and sends all calls over it. A Kubernetes Service chooses a pod for each connection, so every call lands on the same one.',
      },
      {
        question: 'Does nginx load balance gRPC?',
        answer:
          "Yes, for each call, if you use grpc_pass with an upstream. In our test it shared 604 calls as 202, 201 and 201. As a plain TCP proxy it doesn't.",
      },
      {
        question: 'How do I turn on round_robin in gRPC?',
        answer:
          "Set it in the client's service config and use a name that returns every replica's address, such as a headless Service in Kubernetes.",
      },
      {
        question: 'Does setting a maximum connection age fix gRPC balancing?',
        answer:
          'Only partly. It makes clients connect again, so new replicas get traffic. With few clients, one replica still does all the work at any moment.',
      },
    ],
  },
  {
    slug: 'opentelemetry-sampling-strategy',
    title: 'OpenTelemetry sampling that keeps rare errors',
    summary:
      'Random 5% sampling kept 4 of 24 errors in our test, tail sampling all 24, for about the same number of traces. The Collector setup and its limits.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What is the difference between head and tail sampling?',
        answer:
          'Head sampling decides at the start of a request, before anyone knows if it fails. Tail sampling waits until the trace is complete, so it can keep all errors and slow requests.',
      },
      {
        question: 'How much memory does tail sampling need?',
        answer:
          'In our test 29 MB more than head sampling, at 800 short traces a second with a 10-second wait. It grows with traffic, trace size and the length of the wait.',
      },
      {
        question: 'Can I run tail sampling on several Collectors?',
        answer:
          'Yes, but all spans of a trace must reach the same one. Put a first layer in front that uses the load-balancing exporter with the trace ID as its key.',
      },
      {
        question: 'What sampling rate should I use?',
        answer:
          'Under about 50 traces a second, keep everything. Above that, keep all errors, everything slow and about 5% of the rest, then adjust it to your bill.',
      },
    ],
  },
  {
    slug: 'opentelemetry-vs-datadog',
    title: 'OpenTelemetry vs Datadog: what you can switch later',
    summary:
      'One Flask app, two vendors, no code change: what OpenTelemetry lets you keep when you leave Datadog, what you rebuild, and a priced example.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is OpenTelemetry a replacement for Datadog?',
        answer:
          'No. OpenTelemetry collects and sends data. Datadog stores it, shows it and alerts on it. You can use OpenTelemetry in your code and Datadog as the place it goes.',
      },
      {
        question: 'Can I send OpenTelemetry data to Datadog?',
        answer:
          "Yes, through the Datadog Agent, an OpenTelemetry Collector or straight to Datadog's OTLP address. Datadog recommends an Agent or Collector for production.",
      },
      {
        question: 'What do I lose if I use OpenTelemetry with Datadog?',
        answer:
          "According to Datadog, features such as the Continuous Profiler, Live Debugger and App and API Protection need Datadog's own library or its version of the OpenTelemetry one.",
      },
      {
        question: 'How hard is it to leave Datadog?',
        answer:
          'With OpenTelemetry in your code, sending the data elsewhere is a settings change. Dashboards, alerts and on-call rules must be built again, and that is most of the work.',
      },
    ],
  },
  {
    slug: 'k6-vs-locust',
    title: 'k6 vs Locust: which load test catches a 3-second stall?',
    summary:
      'We froze a server for three seconds. With 10 looping users, k6 and Locust both passed it. The settings that make each of them fail the build.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Is k6 better than Locust?',
        answer:
          'For HTTP APIs in CI, usually: it can send at a fixed rate and has pass or fail rules built in. Locust is better when the test needs Python code or an unusual protocol.',
      },
      {
        question: 'Why did my load test miss a slow server?',
        answer:
          'Probably because its users wait for each answer. When the server freezes, they stop sending, so only a few slow requests are counted. Use a fixed arrival rate or many more users.',
      },
      {
        question: 'How do I make Locust fail a CI build on slow responses?',
        answer:
          'Add a listener for the quitting event and set environment.process_exit_code to 1 if the 95th percentile is too high. By default Locust fails only on failed requests.',
      },
      {
        question: 'What are dropped iterations in k6?',
        answer:
          "Requests k6 should have started but couldn't, because all its users were busy. Set a threshold on dropped_iterations, or a frozen server looks better than it is.",
      },
    ],
  },
  {
    slug: 'nextjs-background-jobs-long-running',
    title: 'Move long-running jobs out of a Next.js request handler',
    summary:
      'Run long Next.js jobs from a job row and a worker, not the request. Tested: reloads, cancel and a killed worker, with one job and one file each time.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I run a background job in Next.js?',
        answer:
          'Have the server action insert a job row and return its ID, run the work in a separate worker process that claims rows with a lease, and let the page poll the row for progress.',
      },
      {
        question: 'Why does my Next.js report run twice?',
        answer:
          'The work runs inside the request. A reload drops the response but not the handler, and the next submit starts another run: in our test two reloads made three runs and three files.',
      },
      {
        question: 'Can I use after() in Next.js for background jobs?',
        answer:
          "Only for best-effort work. Next.js documents that after() runs in the request's process, isn't retried and stops at maxDuration or when the server stops; it points work that must finish to a background job.",
      },
      {
        question: 'How do I cancel a running background job?',
        answer:
          'Store a cancel flag on the job row and have the worker check it between steps. In our test a cancel took effect 115 ms after the request, within one 300 ms step.',
      },
    ],
  },
  {
    slug: 'nightly-batch-cloud-run-jobs-railway-render',
    title: '90-minute nightly batch: Cloud Run Jobs, Railway or Render?',
    summary:
      'A dated cost model for a 90-minute nightly batch with one retry on Cloud Run Jobs, Railway and Render, and what each does when a run hangs.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does a nightly batch job cost on Cloud Run Jobs?',
        answer:
          'At 1 vCPU and 2 GiB, 30 runs of 90 minutes plus one 60-minute failed attempt bill 46 hours: $3.64 at Tier 1 rates before the free tier, in our December 2026 model.',
      },
      {
        question: 'What is the maximum runtime of a cron job on Render?',
        answer:
          'Render stops an active cron job run after 12 hours, and at most one run of a cron job is active at a time.',
      },
      {
        question: 'What happens if a Railway cron job never finishes?',
        answer:
          "Railway doesn't terminate it, keeps billing it, and skips each new scheduled run while the previous one is still active. Make the script exit on its own deadline.",
      },
      {
        question: 'What is the Cloud Run Jobs task timeout?',
        answer:
          '10 minutes by default; you can raise it up to 168 hours. Set it above your slowest normal run so a stuck task stops there.',
      },
    ],
  },
  {
    slug: 'static-outbound-ip-cost-vercel-railway-render',
    title: 'Static outbound IP cost on Vercel, Railway and Render',
    summary:
      "What a fixed outbound IP costs for production and staging on Vercel, Railway and Render, which addresses are shared, and what a proxy can't cover.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much do Vercel static IPs cost?',
        answer:
          '$100 per project per month on Pro or Enterprise, plus Private Data Transfer from $0.15 per GB, checked 20 December 2026. The addresses come from a pool shared with a small group of customers in the region.',
      },
      {
        question: 'Does Railway charge for static outbound IPs?',
        answer:
          'Railway lists no separate fee: they are part of the Pro plan, which has a $20 monthly minimum usage. Railway says the addresses may be shared with other customers.',
      },
      {
        question: 'Does Render have static outbound IPs?',
        answer:
          'Every Render region has shared outbound IP ranges at no charge. Dedicated IPs, a set of three IPv4 addresses in one region, cost $100 a month per set and need a Pro workspace.',
      },
      {
        question: 'Can an HTTP proxy give my app a static IP for database connections?',
        answer:
          'Usually not on its own: an HTTP proxy covers clients that honor HTTPS_PROXY, but database drivers, SMTP and other raw TCP clients need SOCKS support in the driver or a tunnel.',
      },
    ],
  },
  {
    slug: 'websocket-vs-http-latency',
    title: 'WebSocket vs HTTP latency: when does a socket help?',
    summary:
      'Measured p50 and p95 for HTTPS and WebSocket at a 40 ms round trip: warm, cold and reconnecting, plus push vs polling delay for server updates.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is WebSocket faster than HTTP?',
        answer:
          'Not for one request and its reply on a connection that is already open. In our test at a 40 ms round trip, an open WebSocket took 43.4 ms p50 and a reused HTTPS connection 44.1 ms: both are one round trip.',
      },
      {
        question: 'Why is my HTTP API slower than WebSocket?',
        answer:
          'Usually because each request opens a new connection. A new HTTPS connection cost 89.5 ms p50 in our test, about twice a reused one; check that your client keeps connections alive.',
      },
      {
        question: 'When should I use WebSockets instead of HTTP?',
        answer:
          "When the server needs to push updates the client didn't ask for, or the client sends many small messages a second. For occasional request and reply, HTTPS with keep-alive is simpler and as fast.",
      },
      {
        question: 'How long does a WebSocket reconnect take?',
        answer:
          'At least two round trips before the first message: TLS, then the HTTP upgrade. In our test a reconnect plus one message took 131.1 ms p50 at a 40 ms round trip, not counting the TCP handshake.',
      },
    ],
  },
  {
    slug: 'mcp-server-behind-nginx',
    title: 'MCP server behind Nginx: stop buffered event streams',
    summary:
      'Tested Nginx configs for a Streamable HTTP MCP server: what delays progress events, what drops idle calls, and how to keep sessions on one instance.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why are MCP progress events delayed behind Nginx?',
        answer:
          'In our test, gzip on text/event-stream with proxy buffering on held every event until the tool finished. Turn buffering off for /mcp, or leave text/event-stream out of gzip_types.',
      },
      {
        question: 'Does Nginx proxy_buffering break MCP Streamable HTTP?',
        answer:
          'Not on its own in our test with Nginx 1.31.11: events arrived on time with buffering on. The official TypeScript and Python SDKs also send X-Accel-Buffering: no, which turns buffering off for that response.',
      },
      {
        question: 'Why does my MCP tool call fail after 60 seconds behind Nginx?',
        answer:
          'proxy_read_timeout defaults to 60 seconds between reads. A stream that sends nothing for longer is closed; send keepalives every 15 seconds, as the SDKs do by default, or raise the timeout.',
      },
      {
        question: 'Why do I get 404 Session not found with two MCP server instances?',
        answer:
          'Round robin sends requests to an instance that never saw the session. Route by session ID, keep the server stateless, or store sessions outside the process.',
      },
    ],
  },
  {
    slug: 'api-versioning-old-and-new-clients',
    title: 'API versioning while old and new clients are both active',
    summary:
      'Tested URL and header versioning with old and new clients: what breaks in place, how to count who is still on v1, and how to retire it safely.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the best way to version a REST API?',
        answer:
          'Ship breaking changes as a new version next to the old one. URL versions such as /v1/ and /v2/ are the simplest to log, cache and diff; header versions keep one URL but need Vary and a default version.',
      },
      {
        question: 'How do I tell clients an API version is deprecated?',
        answer:
          'Add a Deprecation header with the deprecation time as @ plus a Unix timestamp, a Sunset header with the shutdown date, and a Link with rel="deprecation" pointing to the migration guide.',
      },
      {
        question: 'How do I know when it is safe to remove an old API version?',
        answer:
          'Log the version and API key on every request and list the keys still calling it. Remove the version when that list is empty or the published sunset date has passed.',
      },
      {
        question: 'What is an API brownout?',
        answer:
          'A short, announced window in which the old version refuses some requests, for example with 410 and a link to the migration guide, so clients that ignore deprecation headers notice before the real cutoff.',
      },
    ],
  },
  {
    slug: 'pg-dump-server-version-mismatch',
    title: 'pg_dump: aborting because of server version mismatch',
    summary:
      'Fix the pg_dump server version mismatch error, tested on PostgreSQL 16 and 17: which client to run, which restores fail, and how to verify the data.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does pg_dump server version mismatch mean?',
        answer:
          "Your pg_dump is an older major version than the database server, and pg_dump refuses to dump a newer server. Run a pg_dump at the server's major version or newer.",
      },
      {
        question: 'Can I restore a PostgreSQL 17 dump into PostgreSQL 16?',
        answer:
          "It isn't supported. In our test pg_restore 16 couldn't read a 17 custom-format file, and loading with the 17 client failed on transaction_timeout, though the data arrived. Restore into 17 or newer instead.",
      },
      {
        question: 'What does unsupported version (1.16) in file header mean?',
        answer:
          'The dump was written by a newer pg_dump than the pg_restore reading it. Restore with a pg_restore of the same or a newer major version.',
      },
      {
        question: 'Why does my restore exit 0 but tables are missing?',
        answer:
          'psql continues after errors by default, so an early failure can leave tables out while the exit code stays 0. Rerun with -v ON_ERROR_STOP=1 and fix the first error.',
      },
    ],
  },
  {
    slug: 'drizzle-vs-prisma-production-migrations',
    title: 'Drizzle vs Prisma: queries, migrations and release safety',
    summary:
      'Drizzle vs Prisma on the same transaction, rename and release test: generated SQL, install size, startup, and which tool stops a bad migration.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is Drizzle or Prisma better for production migrations?',
        answer:
          'Prisma has more guard rails: on a column rename it refused to run without a terminal and warned about data loss. Drizzle produced a clean RENAME COLUMN when asked in a terminal, but without one it exited 0 and wrote no migration.',
      },
      {
        question: 'Does Prisma or Drizzle run fewer SQL queries?',
        answer:
          "For a relation read, Drizzle ran one SELECT with a LATERAL json_agg join, and Prisma's include ran two SELECTs, one per table.",
      },
      {
        question: 'How big are Prisma and Drizzle in a production image?',
        answer:
          'In our test the runtime install was 75 MB for Prisma (326 MB with the CLI for migrate deploy) and 17 MB for Drizzle, which can run migrations from drizzle-orm itself.',
      },
      {
        question: 'Is renaming a column safe with either ORM?',
        answer:
          'No. The release still serving traffic reads the old name and fails at once. Add the new column, write both, backfill, switch reads, and drop the old column in a later release.',
      },
    ],
  },
  {
    slug: 'nestjs-bullmq-separate-worker',
    title: 'NestJS + BullMQ: run the worker separately from the API',
    summary:
      'Run NestJS BullMQ processors in their own worker process: module split, shutdown hooks, the BullMQ 6 ioredis gotcha, job serialization and stalled jobs.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I run a BullMQ worker separately in NestJS?',
        answer:
          'Put the queue registration and the @Processor class in a WorkerModule, start it with NestFactory.createApplicationContext and no listen(), and keep the processor out of the API module so the API only adds jobs.',
      },
      {
        question: 'Why does BullMQ say it could not load the optional ioredis package?',
        answer:
          'BullMQ 6 lists ioredis as an optional peer, so it is no longer installed with BullMQ. Run npm install ioredis. Without it our worker logged the error in a loop and wrote 406 MB in seconds.',
      },
      {
        question: 'Why did my NestJS BullMQ job run twice?',
        answer:
          "Without app.enableShutdownHooks(), SIGTERM ended the worker mid-job. The job's lock expired and the stalled-job check gave it to the next worker 60 seconds later, so it ran again.",
      },
      {
        question: 'Why does a Date in my BullMQ job arrive as a string?',
        answer:
          'Job data is stored as JSON. A Date becomes a string, a Set or Map becomes an empty object, class instances lose their methods, and a BigInt throws. Pass ids and plain values.',
      },
    ],
  },
  {
    slug: 'laravel-reverb-production-deploy',
    title: 'Laravel Reverb in production: queue, restarts and limits',
    summary:
      'Run Laravel Reverb with a queue worker and a public WebSocket endpoint: what a restart loses, why queued broadcasts lag, and the 1,024 connection limit.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What processes does Laravel Reverb need in production?',
        answer:
          'Three: the web app, a queue worker that sends ShouldBroadcast events, and the long-running reverb:start server behind a public WebSocket endpoint, kept running by a process manager.',
      },
      {
        question: 'Why do clients miss events after Reverb restarts?',
        answer:
          'Reverb forwards messages only to connected clients and keeps no history. In our test pusher-js took about 15 seconds to reconnect, and 16 events sent in that window reached nobody. Reload state on reconnect.',
      },
      {
        question: 'Why are Laravel broadcasts delayed by up to a second?',
        answer:
          'A queued broadcast waits for the queue worker. With queue:work --sleep=1 the delay was 564 ms at the median. ShouldBroadcastNow skipped the queue and took 2.6 ms.',
      },
      {
        question: 'How many connections can Laravel Reverb handle?',
        answer:
          'Without ext-uv, Reverb uses stream_select, which is typically limited to 1,024 open files. Our Reverb exited at 1,100 connections with exit code 0. Install ext-uv and raise the open file limit.',
      },
    ],
  },
  {
    slug: 'hangfire-postgresql-separate-worker',
    title: 'Hangfire with PostgreSQL and a separate .NET worker',
    summary:
      'Split Hangfire into an API that enqueues and a worker that processes, on PostgreSQL: what we saw on SIGTERM, SIGKILL, polling and schema rights.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I run Hangfire in a separate worker process?',
        answer:
          'Call AddHangfire with the same PostgreSQL storage in the API and the worker, and call AddHangfireServer only in the worker. Both need the assembly that contains the job classes.',
      },
      {
        question: 'Why is my Hangfire job stuck after the worker crashed?',
        answer:
          'A killed worker leaves the job fetched, and with the default 30-minute InvisibilityTimeout no other worker takes it. Turn on UseSlidingInvisibilityTimeout and use a short timeout.',
      },
      {
        question: 'Why does RecurringJob.AddOrUpdate fail in my API?',
        answer:
          'The static RecurringJob class needs JobStorage.Current, which an API without a Hangfire server had not set. Use IRecurringJobManager from dependency injection instead.',
      },
      {
        question: 'How often does Hangfire.PostgreSql poll the database?',
        answer:
          'Every 15 seconds by default (QueuePollInterval). Idle, our API and worker ran 109 transactions a minute; with a 1-second interval it was 328.',
      },
    ],
  },
  {
    slug: 'goose-migrations-go-container',
    title: 'Goose migrations in a Go container, embedded in the binary',
    summary:
      'Embed Goose migrations in a Go binary and run them before traffic: out-of-order files, failed migrations, CONCURRENTLY, and an old build on a new schema.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I ship Goose migrations in a Docker image?',
        answer:
          'Embed the SQL files with //go:embed, create a goose.NewProvider over them, and add a migrate subcommand to the binary. The image then needs no SQL files or goose CLI; our static binary was 11.2 MB.',
      },
      {
        question: 'What does Goose do with a migration merged out of order?',
        answer:
          'It stops with an error: detected 1 missing (out-of-order) migration lower than database version. WithAllowOutofOrder, or -allow-missing in the CLI, applies it.',
      },
      {
        question: 'Why does CREATE INDEX CONCURRENTLY fail in Goose?',
        answer:
          'Goose runs each file in a transaction, and PostgreSQL refuses CONCURRENTLY inside one. Put -- +goose NO TRANSACTION on the first line of that file.',
      },
      {
        question: 'Does Goose warn when the database is newer than the build?',
        answer:
          'No. A build that knew versions 1 and 2, run against a database at version 4, printed database version 4 and exited 0. Add your own check if you need one.',
      },
    ],
  },
  {
    slug: 'pnpm-deploy-monorepo-package',
    title: 'pnpm deploy: ship one package of a monorepo',
    summary:
      'Package one pnpm workspace member for production: build order, --prod, what pnpm deploy copies, and why a reinstall in the output fails.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does pnpm deploy do?',
        answer:
          "It copies one workspace package and its production dependencies, including other workspace packages, into a folder you can run on its own. In our test the API's output was 11 MB with --prod and 88 MB without.",
      },
      {
        question: 'Why does my pnpm deploy output fail with ERR_MODULE_NOT_FOUND?',
        answer:
          "The shared workspace package wasn't built before the deploy. pnpm deploy copies it by its files list, which matched nothing, and still exited 0. Run pnpm --filter app... build first.",
      },
      {
        question: 'Can I run pnpm install inside the pnpm deploy output?',
        answer:
          "No. Its package.json points the workspace dependency at the build machine's path, so the install failed with ERR_PNPM_FS_PACKLIST_IO. Copy the output's node_modules into the image instead.",
      },
      {
        question: 'What does the three-dot filter mean in pnpm?',
        answer:
          '--filter @acme/api... selects the package and every workspace package it depends on, so a build runs the libraries first, in dependency order.',
      },
    ],
  },
  {
    slug: 'liquibase-vs-flyway',
    title: 'Liquibase vs Flyway for reviewing database releases',
    summary:
      'Flyway OSS and Liquibase on the same four changes: SQL preview, undo, checksum errors, failed migrations and drift. What each free edition gives reviewers.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can Flyway show the SQL before it runs?',
        answer:
          'Not in the open-source edition: dryRunOutput failed with Upgrade required. flyway info lists pending versions, so reviewers read the SQL files themselves. Liquibase updateSQL printed the pending SQL in its free edition.',
      },
      {
        question: 'Can Flyway or Liquibase undo a migration?',
        answer:
          'Flyway OSS refused undo; it needs a paid edition. Liquibase rollback undid the last changeset in our test, using the rollback SQL written with it.',
      },
      {
        question: 'Why does Flyway say migration checksum mismatch?',
        answer:
          'An already-applied file changed, even by a comment. Revert the change, or run flyway repair to update the history. Liquibase blocks the same case with ValidationFailedException; clearCheckSums resets it.',
      },
      {
        question: 'Do Flyway or Liquibase detect manual schema changes?',
        answer:
          'Flyway validate compares files with its history table, so it passed after a manual ALTER TABLE. Liquibase diff against a reference database listed the extra column.',
      },
    ],
  },
  {
    slug: 'postgres-vs-redis-cache',
    title: 'Postgres vs Redis cache: when an indexed query is enough',
    summary:
      'When to skip Redis: indexed Postgres reads against a Redis cache at 1 and 32 clients, and how often each invalidation pattern served stale data.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is Postgres fast enough without a Redis cache?',
        answer:
          'For indexed reads of data in memory, often yes. With one client, Postgres had a p50 of 0.06 ms against 0.09 ms for a warm Redis cache. The cache helped at 32 concurrent clients, when requests queued for connections.',
      },
      {
        question: 'When should I add Redis in front of Postgres?',
        answer:
          'When you measure p99 growing with concurrency from pool waits on hot reads. Our cache cut p99 from 2.3–6.2 ms to 0.7–1.0 ms at 32 clients.',
      },
      {
        question: 'Should I delete the cache key before or after the update?',
        answer:
          'After. Deleting first left stale entries 4.5–12.3% of the time in our test, deleting after the update 1.0–1.3%. TTL alone was stale almost every time.',
      },
      {
        question: 'Can a cache-aside pattern serve stale data?',
        answer:
          'Yes. A reader that read the old row just before a write can put it back into the cache after the delete. The stale entry then lives until its TTL expires.',
      },
    ],
  },
  {
    slug: 'websocket-vs-sse-vs-polling-chat',
    title: 'WebSocket vs SSE vs polling for chat with idle users',
    summary:
      'WebSocket, SSE, long polling and short polling for a chat app: what each lost after a dropped connection, and idle traffic per user per hour.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should I use WebSocket or SSE for chat?',
        answer:
          'SSE to receive plus POST to send suits chats where users mostly read. Use a WebSocket when clients send often, and write reconnect code for it, since the WebSocket API has none built in.',
      },
      {
        question: 'Does a WebSocket reconnect automatically?',
        answer:
          "No. When the connection dropped, our client without reconnect code lost 10 of 20 messages. SSE's EventSource reconnected by itself and sent Last-Event-ID so the server could replay.",
      },
      {
        question: 'How much traffic does an idle chat connection use?',
        answer:
          'In our test, per idle user per hour: about 960 bytes for a WebSocket with 30-second pings, 1.4 KB for SSE, 26 KB for long polling and 128 KB for polling every 5 seconds.',
      },
      {
        question: 'Is long polling still useful?',
        answer:
          'As a fallback. It delivered all messages with a 2.8 ms median delay and works through proxies that buffer streaming responses, at the cost of more bytes per idle user.',
      },
    ],
  },
  {
    slug: 'websocket-load-test-k6',
    title: 'Load-test a WebSocket backend with k6',
    summary:
      'A k6 WebSocket load test that measures delivery time, not connect time: results at 1,000 and 4,000 sockets, memory per socket, and three traps.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I load test WebSockets with k6?',
        answer:
          'Use k6/experimental/websockets in k6 1.5, ramp virtual users that each hold a socket, publish messages at your real rate, and record send-to-receive time in a Trend with thresholds.',
      },
      {
        question: 'Why does k6 say unknown dependency k6/websockets?',
        answer:
          "The module isn't in that build. In k6 v1.5.0 the WebSocket API is k6/experimental/websockets, with timers from k6/timers.",
      },
      {
        question: 'What should a WebSocket load test measure?',
        answer:
          'Delivery time from publish to receipt and memory per open socket. In our test connect time stayed low while delivery p99 grew from 35 ms at 1,000 sockets to 309 ms at 4,000.',
      },
      {
        question: "Why does k6 report can't assign requested address?",
        answer:
          'The load generator ran out of local ports. Sockets that close quickly sit in TIME_WAIT; generate large socket counts from several machines or addresses.',
      },
    ],
  },
  {
    slug: 'fastmcp-vs-fastapi',
    title: 'FastMCP vs FastAPI for exposing an existing API to agents',
    summary:
      'FastMCP.from_fastapi against a separate FastMCP server over the same API: tool schemas, auth headers, schema changes and startup, tested.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should I use FastMCP.from_fastapi or write MCP tools by hand?',
        answer:
          'For agents outside your team, write a small separate FastMCP server with a few deliberate tools. from_fastapi is quick, but it exposes every route, turns headers into tool arguments, and changes tools whenever the API changes.',
      },
      {
        question: 'Why does FastMCP from_fastapi return 401?',
        answer:
          "FastMCP strips the client's Authorization header before forwarding, and forward_client_headers didn't restore it in 4.2.10. Declare auth with FastAPI Security() dependencies and copy the header in an httpx event hook.",
      },
      {
        question: 'Why does my generated MCP tool ask for an authorization argument?',
        answer:
          'FastAPI Header() parameters become tool inputs. Declare credentials as Security() dependencies instead so they stay out of the tool schema.',
      },
      {
        question: 'Does FastMCP slow down my FastAPI startup?',
        answer:
          'Importing FastMCP added about 1.1 seconds to process start in our test: 368 ms for the API alone, 1,536 ms with MCP mounted.',
      },
    ],
  },
  {
    slug: 'mcp-server-per-customer-vs-multi-tenant',
    title: 'One MCP server per customer or a shared multi-tenant one',
    summary:
      'Shared vs per-customer MCP servers, tested with two tenants: a tool without a tenant filter, PostgreSQL row-level security, and pooled connections.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should each customer get their own MCP server?',
        answer:
          'Usually not. One shared server with the tenant enforced in the database is simpler to run. Give a customer their own server when they need their own data store, region or release schedule.',
      },
      {
        question: 'How do I isolate tenants in a shared MCP server?',
        answer:
          "Map the caller's token to a tenant on the server, set it per transaction with set_config(..., true), and let PostgreSQL row-level security filter every query. Never take the tenant from tool arguments.",
      },
      {
        question: 'Why does row-level security not filter my queries?',
        answer:
          "The table owner bypasses RLS by default. In our test, a server logged in as the owner returned both tenants' rows; a separate role returned only its tenant's.",
      },
      {
        question: 'Do MCP OAuth scopes isolate tenants?',
        answer:
          'No. Scopes decide which tools a caller can see and call. Which rows a tool returns must be checked in the query or by the database.',
      },
    ],
  },
  {
    slug: 'mcp-tool-failure-logging',
    title: 'What to log when an MCP tool fails in production',
    summary:
      "One structured log line per MCP tool call: fields, outcome classes, trace ids, and the leaks and costs we found in FastMCP's default logging.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What should I log for an MCP tool call?',
        answer:
          'Tool name, call id, trace id, a hash of the caller, argument names and sizes, an outcome class, the downstream status and the duration. That was about 300 bytes per call in our test.',
      },
      {
        question: 'Why are all my FastMCP tool errors the same exception?',
        answer:
          "FastMCP wraps the tool's exception before middleware sees it. Classify the error by e.__cause__, the original exception.",
      },
      {
        question: 'Should MCP tool logs include arguments?',
        answer:
          'Log argument names and sizes, not values. Tool arguments carry emails, addresses and free text copied from the conversation.',
      },
      {
        question: 'How do I stop internal errors reaching the model?',
        answer:
          'Create the server with mask_error_details=True. A bug then shows the client only Error calling tool, while explicit ToolError messages still pass through.',
      },
    ],
  },
  {
    slug: 'graphql-rate-limiting-query-cost',
    title: 'GraphQL rate limiting by query cost and tenant',
    summary:
      'Rate-limit GraphQL by operation cost per tenant: a request limit let heavy reports through, a cost limit returned 429. Estimates, budgets and libraries.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I rate limit a GraphQL API?',
        answer:
          "Estimate each operation's cost before it runs by multiplying list sizes down the selection, reject operations over a maximum, and spend the rest from a per-tenant budget of points per second.",
      },
      {
        question: "Why doesn't a request rate limit work for GraphQL?",
        answer:
          'One request can cost 1 read or 11,051. A 10 requests-per-second limit let every heavy report through in our test, 884,160 reads in 10 seconds.',
      },
      {
        question: 'How do you calculate GraphQL query cost?',
        answer:
          "Add one per object or list field per parent, and multiply child costs by each list's first argument. Our estimate of 11,051 matched the reads the server counted.",
      },
      {
        question: 'Should a GraphQL rate limit return HTTP 429?',
        answer:
          'Yes, with Retry-After, so clients and proxies treat it as an ordinary rate limit. Our plugin returned a GraphQL error with code RATE_LIMITED, which Yoga sent with status 429.',
      },
    ],
  },
  {
    slug: 'grpc-vs-rest-internal-services',
    title: 'gRPC vs REST for high-volume internal service calls',
    summary:
      'gRPC vs REST between Node services, measured: throughput, latency, message size, encoding time, and the keepCase bug that silently dropped fields.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is gRPC faster than REST?',
        answer:
          'Not always. In our Node test, HTTP/1.1 JSON handled 24–26k lookups a second over warm connections against 7.8–9.8k for gRPC. Measure your own language and library.',
      },
      {
        question: 'Is protobuf smaller than JSON?',
        answer:
          'Yes. Our customer record was 250 bytes as protobuf and 665 bytes as JSON. Encoding was slower and decoding slightly faster than JSON in Node.',
      },
      {
        question: 'Why are fields missing from my gRPC messages in Node?',
        answer:
          'Field name casing. proto-loader converts names to camelCase by default, and protobufjs dropped snake_case fields without an error. Set keepCase: true on every side.',
      },
      {
        question: 'When should I choose gRPC over REST?',
        answer:
          'When you want one typed contract for many languages, deadlines carried with each call, or streaming. REST is simpler for browsers and for debugging with curl.',
      },
    ],
  },
  {
    slug: 'sli-slo-sla-intermittent-traffic',
    title: 'SLI vs SLO vs SLA for an API with intermittent traffic',
    summary:
      'SLI, SLO and SLA defined, then tested on a low-traffic week: a night outage no request metric saw, retries that spent the budget, and probes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the difference between an SLI, SLO and SLA?',
        answer:
          'An SLI is a measured ratio of good to valid events. An SLO is your internal target for it over a window. An SLA is a contract with customers, with a remedy such as credits when it is missed.',
      },
      {
        question: 'How do I measure an SLO for an API with little traffic?',
        answer:
          'Count user operations rather than HTTP requests, use a 7- or 28-day window, and add an outside probe so outages with no traffic count. In our simulated week a 40-minute night outage was invisible to every request-based SLI.',
      },
      {
        question: 'Should retries count against the error budget?',
        answer:
          "Count each user action once, by its final attempt. Counting every HTTP attempt let one user's retries spend a whole 99.9% weekly budget in our calculation.",
      },
      {
        question: 'Should the SLA be lower than the SLO?',
        answer:
          'Yes. Set the SLA below the SLO so the team reacts when the SLO is at risk, before the contract is.',
      },
    ],
  },
  {
    slug: 'postgres-gin-jsonb-path-ops',
    title: 'Postgres jsonb_path_ops vs jsonb_ops GIN indexes',
    summary:
      "jsonb_path_ops builds a smaller, faster GIN index for @> queries but can't serve key-exists operators. Measured sizes, plans and when to use each.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the difference between jsonb_ops and jsonb_path_ops?',
        answer:
          'jsonb_ops indexes every key and value separately; jsonb_path_ops indexes a hash of each value with its path. In our test jsonb_path_ops was 28 MB instead of 36 MB and inserts ran more than twice as fast.',
      },
      {
        question: 'Which operators does jsonb_path_ops support?',
        answer:
          "Containment (@>) and the JSON path operators @? and @@. It can't serve the key-exists operators ?, ?| and ?&.",
      },
      {
        question: "Why isn't my GIN index used for attrs->>'color' = 'red'?",
        answer:
          '->> extracts text, and no GIN operator class indexes that. Rewrite it as attrs @> \'{"color":"red"}\', or add a B-tree index on the expression (attrs->>\'color\').',
      },
      {
        question: 'When is jsonb_path_ops slow?',
        answer:
          'PostgreSQL\'s docs note that searching for a structure with no values, such as {"a": {}}, needs a full-index scan, because jsonb_path_ops creates no entries for it.',
      },
    ],
  },
  {
    slug: 'postgres-replica-lag-read-after-write',
    title: 'Postgres replica lag: stop stale reads after a write',
    summary:
      'Reads sent to a Postgres replica right after a commit usually miss it. Measured stale reads, lag under load, and the LSN check that fixed them.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why doesn't my Postgres read replica show the row I just inserted?",
        answer:
          'Streaming replication is asynchronous by default: the primary confirms the commit before the replica replays it. In our test 969 of 1,000 reads sent to the replica straight after a write missed the new row.',
      },
      {
        question: 'How do I get read-after-write consistency with a Postgres replica?',
        answer:
          "Record pg_current_wal_lsn() on the primary after the write, and before the read check that the replica's pg_last_wal_replay_lsn() has reached it. If it hasn't within a short wait, read from the primary.",
      },
      {
        question: 'How far behind can a Postgres replica fall?',
        answer:
          'It depends on write volume and long queries on the replica. In our test the median gap was under 0.1 ms, but under load one read waited 626 ms for the row to appear.',
      },
      {
        question: 'Does synchronous_commit remote_apply prevent stale replica reads?',
        answer:
          'Yes: the commit returns only after the replica has applied it, and we saw 0 stale reads. Every write waits for the replica, and if the replica stops responding, writes stop too.',
      },
    ],
  },
  {
    slug: 'postgres-failover-retries-lost-writes',
    title: 'Postgres failover: retries, lost writes and hung commits',
    summary:
      'What an app sees during a Postgres failover: measured write gaps, a failed write that was already saved, and a copied setting that hung every commit.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How long are Postgres writes down during a failover?',
        answer:
          'As long as detection plus promotion. In our test promotion took about 0.1 seconds, so writes failed for 0.24 seconds when the standby was promoted at once and for 10.3 seconds when promotion waited 10 seconds.',
      },
      {
        question: 'Can a Postgres write that returned an error still be committed?',
        answer:
          'Yes. If the primary fails after committing but before the reply arrives, the client sees an error for a saved write. In our synchronous-standby run one failed write was already on the new primary.',
      },
      {
        question: 'How do I retry Postgres writes safely during a failover?',
        answer:
          'Give each write an idempotency key with a unique constraint, retry with the same key, and insert with on conflict (key) do nothing, so a retry of a write that already committed changes nothing.',
      },
      {
        question: 'Why do writes hang after promoting a Postgres standby?',
        answer:
          'The standby may have inherited synchronous_standby_names from the primary through pg_basebackup. The promoted node then waits for a standby of its own; clear the setting and reload before promoting.',
      },
    ],
  },
  {
    slug: 'postgres-major-version-upgrade-downtime',
    title: 'Postgres major version upgrade: downtime of three methods',
    summary:
      'A 255 MB Postgres 16 to 17 upgrade three ways: write downtime for dump and restore, pg_upgrade --link and logical replication, plus the sequence trap.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How long does a Postgres major version upgrade take?',
        answer:
          'It depends on the method. For a 255 MB database in our test, writes stopped for 4.3 to 4.9 seconds with dump and restore, 2.7 seconds with pg_upgrade --link, and 15 ms with a logical replication cutover.',
      },
      {
        question: 'Does pg_upgrade keep optimizer statistics?',
        answer:
          'Not before PostgreSQL 18: pg_upgrade 17 printed that statistics are not transferred, so run vacuumdb --all --analyze-in-stages after starting. PostgreSQL 18 keeps optimizer statistics, but not extended statistics.',
      },
      {
        question: 'Why do I get duplicate key errors after a logical replication upgrade?',
        answer:
          "Logical replication copies rows with their IDs but not sequence changes, so the new database's sequences stay behind. Before switching writes, set each sequence past the source's last value.",
      },
      {
        question: 'Can I roll back after pg_upgrade --link?',
        answer:
          "Not by starting the old cluster: once the new cluster has started, the old one can't be safely started, because they share data files. Take a backup first, or use logical replication with a reverse subscription.",
      },
    ],
  },
  {
    slug: 'mysql-to-postgres-pgloader-migration',
    title: 'MySQL to Postgres with pgloader: what the defaults lose',
    summary:
      'pgloader exited 0 with an empty orders table. Tested MySQL 8.4 to Postgres 17: zero dates, sequences that reuse IDs, and case-sensitive lookups.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why did pgloader load 0 rows but exit 0?',
        answer:
          'A row failed to convert, so pgloader skipped the table and counted one error, and the exit code stayed 0. In our test, zero dates such as 0000-00-00 emptied the orders table. Check row counts, not the exit code.',
      },
      {
        question: 'How do I convert MySQL zero dates with pgloader?',
        answer:
          'Add cast rules such as type date to date drop not null using zero-dates-to-null. The built-in rules only convert zero dates in columns whose default is a zero date.',
      },
      {
        question: 'Why do new Postgres rows reuse deleted MySQL IDs after pgloader?',
        answer:
          "pgloader sets each sequence to the largest ID it loaded, not to MySQL's AUTO_INCREMENT. Set the sequence to AUTO_INCREMENT minus one before the app writes.",
      },
      {
        question: 'Why are email lookups case-sensitive after moving from MySQL to Postgres?',
        answer:
          "MySQL's default utf8mb4_0900_ai_ci collation ignores case and accents; Postgres text compares exactly. Use citext for the column, or a nondeterministic ICU collation to ignore accents too.",
      },
    ],
  },
  {
    slug: 'sqlite-to-postgres-pgloader-migration',
    title: 'SQLite to Postgres with pgloader: what the defaults get wrong',
    summary:
      'Tested SQLite to Postgres with pgloader: Unix-second dates that empty a table, a missing foreign key under a green summary, and reused user IDs.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does pgloader fail with timestamp out of range on a SQLite file?',
        answer:
          "Some DATETIME values are stored as Unix seconds, and pgloader reads them as date strings: 1780000004 became the year 1780000004. Convert them with datetime(col, 'unixepoch') in a copy of the file first.",
      },
      {
        question: 'Why is my foreign key missing after pgloader finished successfully?',
        answer:
          "SQLite doesn't enforce foreign keys by default, so rows can point at deleted parents. pgloader's ALTER TABLE then fails, and in our test the summary still showed a check mark. Remove or move those rows before loading.",
      },
      {
        question: 'Why are my timestamps off by hours after moving from SQLite to Postgres?',
        answer:
          "SQLite datetime text has no time zone, so Postgres reads it in the server's zone. Load with SET PostgreSQL PARAMETERS timezone to 'UTC' if the values were written in UTC.",
      },
      {
        question: 'How do I set Postgres sequences after migrating from SQLite?',
        answer:
          "Read SELECT name, seq FROM sqlite_sequence and setval each Postgres sequence to that value. pgloader uses the largest remaining ID, so a new row can reuse a deleted row's ID.",
      },
    ],
  },
  {
    slug: 'mongodb-to-postgres-jsonb-or-tables',
    title: 'MongoDB to Postgres: JSONB column or relational tables?',
    summary:
      '100,000 exported MongoDB orders in Postgres two ways: how many a strict schema rejects, query speed, size, and WAL per update for JSONB and tables.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should I store MongoDB documents as JSONB in Postgres?',
        answer:
          'JSONB loads every document as it is and answers indexed containment lookups fast. In our test, typed tables ran a monthly revenue report 2.7 times faster and wrote about a sixth of the WAL per update.',
      },
      {
        question: 'How do I import a mongoexport file into Postgres?',
        answer:
          'Load each line into a jsonb column with \\copy, then insert into your final tables, unwrapping Extended JSON: $oid for IDs, $date for dates and $numberDecimal for decimals.',
      },
      {
        question: 'Why do MongoDB documents fail to load into Postgres tables?',
        answer:
          'Collections drift: in our 100,000 orders, 2,124 pointed at deleted customers, 7,354 had quantities stored as strings and 2,432 had float prices. A strict schema rejected 11,546 orders.',
      },
      {
        question: 'Is updating JSONB in Postgres slower than updating a column?',
        answer:
          'It writes more. Postgres stores a JSONB value as one unit, so changing one quantity in a 456-byte order wrote about 1,000 bytes of WAL, against 176 bytes for one row in a table.',
      },
    ],
  },
  {
    slug: 'firestore-rules-to-postgres-row-level-security',
    title: 'Firestore security rules to Postgres row-level security',
    summary:
      'Firestore rules rewritten as Postgres policies matched for 200 users, then leaked three ways: table owners, a missing UPDATE policy and pooled connections.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I convert Firestore security rules to Postgres?',
        answer:
          "Map each collection to a table with row-level security enabled, each allow to a policy for that action, request.auth.uid to a per-transaction setting such as current_setting('app.uid', true), and get() lookups to EXISTS subqueries.",
      },
      {
        question: 'Why does row-level security not apply to my queries?',
        answer:
          "Superusers and roles with BYPASSRLS always skip policies, and a table's owner skips them unless the table has FORCE ROW LEVEL SECURITY. In our test the owning superuser saw all 1,552 rows.",
      },
      {
        question: 'Why does my UPDATE affect 0 rows with row-level security?',
        answer:
          'No policy covers UPDATE, so Postgres applies its default deny and returns success with 0 rows. Add a FOR UPDATE policy with USING and WITH CHECK clauses.',
      },
      {
        question: 'Is set_config safe for row-level security with a connection pool?',
        answer:
          "Only transaction-local. set_config('app.uid', uid, false) stayed on the connection and showed the previous user's notes to the next request; with true, the setting ended at commit.",
      },
    ],
  },
  {
    slug: 'prisma-accelerate-pricing-retirement',
    title: 'Prisma Accelerate pricing after its December 2026 retirement',
    summary:
      'Prisma Accelerate for outside databases was retired on 8 December 2026. What replaces its pool and cache, a dated cost model and a measured app cache.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is Prisma Accelerate still available?',
        answer:
          "Not for databases outside Prisma Postgres: Prisma retired that on 8 December 2026 and blocks its requests. Hosted Accelerate connections to Prisma Postgres still work for now, with at least 30 days' notice promised before a new cutoff.",
      },
      {
        question: 'What replaces Prisma Accelerate connection pooling?',
        answer:
          "Your database host's pooled connection string, which most managed Postgres hosts include, or Prisma Postgres, which pools connections on every plan.",
      },
      {
        question: 'What replaces Prisma Accelerate caching?',
        answer:
          'Prisma says there is no drop-in replacement and Prisma Postgres has no query cache. Cache results in your app with a time to live, and delete the key when a write changes them.',
      },
      {
        question: 'How much does Prisma Postgres cost per query?',
        answer:
          'It bills operations, one per SQL statement. Checked 20 December 2026: Starter is $10 a month with 1 million included and $8 per extra million; Pro is $49 with 10 million and $2 per extra million.',
      },
    ],
  },
  {
    slug: 'neon-postgres-pricing-bursty-workload',
    title: 'Neon Postgres pricing for a bursty app with preview branches',
    summary:
      'A dated Neon Launch cost model from an hourly trace: compute, storage, restore history and preview branches, and what scale to zero and old branches add.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Neon Postgres cost per month?',
        answer:
          'It depends mostly on compute hours. Our bursty app with 10 GB and 40 preview branches a month came to $27.53 on Launch at the rates checked 20 December 2026: $0.106 per CU-hour and $0.35 per GB-month.',
      },
      {
        question: 'Does disabling scale to zero on Neon cost more?',
        answer:
          'Yes: compute then stays at least at 0.25 CU, 182.5 CU-hours a month or $19.35 on Launch before traffic. In our model it raised the month from $27.53 to $40.20.',
      },
      {
        question: 'How are Neon branches billed?',
        answer:
          'Launch includes 10 branches per project and bills $0.002 an hour for each branch beyond that, plus the compute each branch uses. Branches left in place cost us $17.51 a month in extra branch-hours.',
      },
      {
        question: 'How is Neon restore history billed?',
        answer:
          'At $0.20 per GB-month of change records kept in the history window, which defaults to 1 day and goes up to 7 days on Launch and 30 on Scale. It grows with write volume, not database size.',
      },
    ],
  },
  {
    slug: 'aurora-serverless-v2-cost-between-bursts',
    title: 'Aurora Serverless v2 cost between bursts of traffic',
    summary:
      'A dated minute-level cost model of Aurora Serverless v2 for an intermittent API: minimum ACUs, auto-pause, resumes, and Standard vs I/O-Optimized.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Aurora Serverless v2 cost when idle?',
        answer:
          'Its minimum capacity, all month. At 0.5 ACU that is 365 ACU-hours, $43.80 a month at the $0.12 us-east-1 rate checked 20 December 2026, plus storage. Scaling to 0 ACU with auto-pause leaves only storage while paused.',
      },
      {
        question: 'Can Aurora Serverless v2 scale to zero?',
        answer:
          'Yes, with a minimum capacity of 0 ACU and auto-pause. It pauses when no user connections arrive for an interval from 5 minutes to 1 day; AWS gives about 15 seconds as a typical resume.',
      },
      {
        question: "Why doesn't my Aurora Serverless v2 instance pause?",
        answer:
          "Something connects more often than the pause interval, such as a monitor that queries the database, or the cluster has logical replication enabled. Aurora's own health checks don't count.",
      },
      {
        question: 'When is Aurora I/O-Optimized worth it?',
        answer:
          'AWS positions it for clusters where I/O is more than 25% of Aurora spend. In our model I/O was about 11%, and I/O-Optimized cost $66.59 against $52.51 on Standard.',
      },
    ],
  },
  {
    slug: 'supabase-pricing-production-staging-previews',
    title: 'Supabase pricing for production, staging and previews',
    summary:
      'A dated Supabase Pro cost model for one production app with staging and preview branches: which line item moves the bill, and when Team changes it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Supabase cost with staging and preview branches?',
        answer:
          'In our model, checked 20 December 2026: $51.03 a month for production on Small, staging on Micro and ten 3-day previews on Pro, and $139.46 when ten previews stayed open all month.',
      },
      {
        question: 'How are Supabase preview branches billed?',
        answer:
          'Each branch runs its own instance and bills compute by the hour, $0.01344 an hour on the default Micro size, with no fixed fee per branch. A preview branch is deleted when its pull request is merged or closed.',
      },
      {
        question: 'Does each Supabase project cost extra?',
        answer:
          'Yes. The $25 Pro fee covers the organization and includes $10 of compute credits, enough for one Micro instance; each further Micro project or persistent branch adds about $9.81 a month.',
      },
      {
        question: 'Should staging be a Supabase branch or a separate project?',
        answer:
          "Supabase recommends a persistent branch for staging. On the same compute size it costs the same as a separate project, and it isn't deleted when a pull request closes.",
      },
    ],
  },
  {
    slug: 'supabase-egress-which-downloads-drive-bill',
    title: 'Supabase egress: which downloads drive the bill',
    summary:
      'A dated Supabase egress model: why cache misses cost three times hits, and how smaller responses, CDN hits and fewer function downloads change it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Supabase charge for egress?',
        answer:
          'Checked 20 December 2026: on Pro and Team, 250 GB of uncached and 250 GB of cached egress are included per organization, then $0.09 per GB uncached and $0.03 per GB cached.',
      },
      {
        question: 'What is cached egress on Supabase?',
        answer:
          'Egress its CDN serves from cache, mostly Storage files through the Smart CDN. API responses, Edge Function responses, pooler traffic and cache misses are uncached egress.',
      },
      {
        question: 'How do I reduce Supabase egress?',
        answer:
          'Select only the columns and rows a view needs, serve files from Storage through the CDN instead of streaming them through functions, use public buckets for shared assets, and move large exports off the pooler.',
      },
      {
        question: "Does pg_dump through Supabase's pooler count as egress?",
        answer:
          'Yes. Data a client reads through the shared pooler is counted as Shared Pooler Egress, uncached, so a nightly 3 GB dump adds about 90 GB a month.',
      },
    ],
  },
  {
    slug: 'supabase-storage-cost-image-heavy-app',
    title: 'Supabase Storage cost for an image-heavy app',
    summary:
      'A dated Supabase Storage model for 20,000 photo uploads a month: three retention windows, on-the-fly transformations vs pre-generated sizes, and delivery.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How much does Supabase Storage cost?',
        answer:
          "Checked 20 December 2026: Pro includes 100 GB, then $0.0213 per GB-month, measured in GB-hours so the month's average counts. In our model, 2,096 GB kept for two years cost $42.52 a month.",
      },
      {
        question: 'How are Supabase image transformations billed?',
        answer:
          'Per distinct original image transformed in the billing period, whatever the number of sizes: 100 included on Pro, then $5 per 1,000, billed in whole packages. The count resets every month.',
      },
      {
        question: 'How do I reduce Supabase image transformation costs?',
        answer:
          'Generate the sizes your site uses at upload and store them, so pages request stored files instead of transforms. In our model that removed a $960 monthly charge for $0.20 a month of extra storage per month of uploads.',
      },
      {
        question: 'Does deleting old files lower the Supabase storage bill immediately?',
        answer:
          "No. Storage is billed on the average over the billing period, so a deletion late in the month lowers that month's bill only a little; the full effect shows in the next cycle.",
      },
    ],
  },
  {
    slug: 'planetscale-vs-supabase-schema-changes',
    title: 'PlanetScale vs Supabase for frequent schema changes',
    summary:
      "PlanetScale's non-blocking deploy requests are a Vitess feature; Supabase runs plain Postgres DDL. Measured write stalls per migration, rollback and cost.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Does PlanetScale Postgres support deploy requests?',
        answer:
          'No. PlanetScale documents deploy requests for its Vitess (MySQL-compatible) databases; on PlanetScale Postgres you apply standard DDL on each branch and copy changes to production by hand.',
      },
      {
        question: 'Can I revert a PlanetScale schema change?',
        answer:
          'On Vitess, yes: a deployment can be reverted for up to 30 minutes, and writes made in that time are kept. After 30 minutes it becomes permanent.',
      },
      {
        question: 'Do Supabase migrations lock tables?',
        answer:
          'They run plain Postgres DDL, so it depends on the statement. In our test a constant-default column add stalled writes 0.01 s, a column type change 2.76 s, and any DDL queued behind a long transaction stalled writes until it ended.',
      },
      {
        question: 'How do I stop a Postgres migration from blocking all writes?',
        answer:
          "Set lock_timeout, for example 1 second, so a migration that can't get its lock fails instead of queuing every write behind it, and build indexes with CREATE INDEX CONCURRENTLY.",
      },
    ],
  },
  {
    slug: 'supabase-vs-mongodb-product-catalog',
    title: 'Supabase vs MongoDB for a catalog with changing attributes',
    summary:
      'A 200,000-product catalog in Postgres JSONB, measured: filtered search, index sizes, price updates and new attributes, set against MongoDB Atlas.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is Postgres JSONB a good replacement for MongoDB for a product catalog?',
        answer:
          'For flexible attributes, yes: a GIN index with jsonb_path_ops answers containment filters on any key. In our test a filtered search over 200,000 products took 6.1 ms, and 2.6 ms with two hot attributes as columns.',
      },
      {
        question: 'How do I index unknown attributes in Postgres?',
        answer:
          'Store them in a jsonb column and add a GIN index with jsonb_path_ops for @> containment queries. Add expression or column indexes for the few attributes most filters use.',
      },
      {
        question: 'Is adding a new attribute faster in JSONB or as a column?',
        answer:
          'A new key costs nothing until you backfill it: setting it on 40,000 existing rows wrote 23 MB of WAL. A nullable column added in under a millisecond, because Postgres only changes the catalog.',
      },
      {
        question: 'How much does MongoDB Atlas cost compared with Supabase?',
        answer:
          'Checked 20 December 2026: Atlas dedicated clusters start at $0.08 an hour, $56.94 a month; Supabase Pro starts at $25 a month, with $10 of compute credits that cover a Micro instance.',
      },
    ],
  },
  {
    slug: 'airtable-to-supabase-internal-tool',
    title: 'When to move an internal tool from Airtable to Supabase',
    summary:
      'The thresholds for moving an internal tool from Airtable to Supabase: record and API limits, sync time at 5 requests a second, and lost concurrent edits.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'When should I move from Airtable to a database?',
        answer:
          "When a base nears its record limit (50,000 on Team, 125,000 on Business), a sync needs more than Airtable's 5 requests a second per base, or records carry money and concurrent edits must not be lost.",
      },
      {
        question: 'What is the Airtable API rate limit?',
        answer:
          '5 requests a second per base and 50 a second per user token, checked 20 December 2026. Exceeding it returns 429 and the client must wait 30 seconds. Batches hold up to 10 records, so writes top out at 50 records a second.',
      },
      {
        question: "How do I stop two people overwriting each other's edits in Postgres?",
        answer:
          'Add a version column and save with UPDATE ... WHERE id = $1 AND version = $2. If 0 rows change, someone saved first: reload and retry. In our test that turned 200 lost edits into 200 reported conflicts.',
      },
      {
        question: 'Can Supabase read my Airtable data during a migration?',
        answer:
          "Yes. Supabase's Airtable wrapper lets Postgres read Airtable bases and tables, so you can copy or compare data while both systems run.",
      },
    ],
  },
  {
    slug: 'prisma-p1001-cant-reach-database-server',
    title: "Prisma P1001: Can't reach database server, and the fix",
    summary:
      "Prisma never connected: the host didn't resolve, nothing listened or packets were dropped. Find which, and why it works locally but not in a deploy.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does Prisma error P1001 mean?',
        answer:
          "Prisma couldn't open a network connection to the database: the host name didn't resolve, nothing accepted the connection, or the attempt timed out. Credentials and the database name haven't been checked at that point.",
      },
      {
        question: 'Why does P1001 happen in deploys but not locally?',
        answer:
          "The deploy uses a different URL or network: localhost or a Docker service name that only exists locally, a private host the build step can't reach, an IP allowlist, or a blocked outbound port.",
      },
      {
        question: 'Does Prisma 7 still throw P1001?',
        answer:
          "Model queries with @prisma/adapter-pg raised PrismaClientKnownRequestError with code P1001 in our test, but $queryRaw raised P2010 with the driver's message. The CLI still reports P1001.",
      },
      {
        question: 'Should I run prisma migrate deploy during the Docker build?',
        answer:
          "No. The build often can't reach the database. Run it in a release or pre-deploy step; prisma generate doesn't need a database and can stay in the build.",
      },
    ],
  },
  {
    slug: 'prisma-p3018-migration-failed',
    title: 'Prisma P3018: migration failed, and how to recover',
    summary:
      "A migration's SQL failed and later deploys stop with P3009. Find what was applied, fix the database, then run prisma migrate resolve.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does Prisma error P3018 mean?',
        answer:
          "One of a migration's SQL statements failed in the database. Prisma records the migration as failed, and every later prisma migrate deploy stops with P3009 until you resolve it.",
      },
      {
        question: 'Was any of the failed migration applied?',
        answer:
          'Usually not on PostgreSQL: a script of several statements runs as one implicit transaction, so it rolls back completely. A migration with its own BEGIN and COMMIT can be half applied.',
      },
      {
        question: 'Should I use migrate resolve --rolled-back or --applied?',
        answer:
          "Use --rolled-back when the database has none of the migration's changes, after you fix the data or the SQL. Use --applied when you finished the migration by hand.",
      },
      {
        question: 'Why does CREATE INDEX CONCURRENTLY fail in a Prisma migration?',
        answer:
          'Prisma runs the migration in a transaction, and PostgreSQL refuses CREATE INDEX CONCURRENTLY there, with error 25001. Build it by hand and mark the migration applied, or give it a file of its own.',
      },
    ],
  },
  {
    slug: 'prisma-migrate-deploy-vs-db-push',
    title: 'Prisma migrate deploy vs db push vs migrate dev',
    summary:
      "Which Prisma command belongs in production. db push keeps no history, migrate dev can reset, and migrate deploy doesn't check for drift.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I use prisma db push in production?',
        answer:
          "Avoid it. It changes the schema without migration files or history, so there's nothing to review or replay, and with --accept-data-loss it drops columns and their data.",
      },
      {
        question: 'Why does migrate deploy fail with P3005?',
        answer:
          'The database already has tables but no Prisma migration history, often because it was set up with db push. Baseline it: create a migration matching the schema and mark it applied with migrate resolve --applied.',
      },
      {
        question: 'Does prisma migrate deploy detect drift?',
        answer:
          'No. In our test it printed No pending migrations to apply against a database with a hand-added column. Run prisma migrate diff with --exit-code in CI to catch drift.',
      },
      {
        question: 'Is prisma migrate dev safe on a shared database?',
        answer:
          'No. When it finds drift it offers to reset the schema, which drops all data. Point it only at a local development database.',
      },
    ],
  },
  {
    slug: 'nestjs-typeorm-migrations-production',
    title: 'TypeORM migrations in production for NestJS apps',
    summary:
      'Run compiled TypeORM migrations once per deploy. Why the glob finds nothing, why migrationsRun races across replicas, and why synchronize is off.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does TypeORM say No migrations are pending when they are?',
        answer:
          'The migrations glob matched no files, for example a src/*.ts glob in an image that ships only dist. TypeORM treats that as nothing to do and exits 0. Point the glob at the compiled .js files.',
      },
      {
        question: 'Is migrationsRun: true safe with several instances?',
        answer:
          "No. Every instance runs migrations on boot, and TypeORM doesn't stop two from running the same one. In our test the second replica failed with duplicate key value violates unique constraint pg_class_relname_nsp_index.",
      },
      {
        question: 'Should I use synchronize: true in production?',
        answer:
          "No. TypeORM's docs warn it can lose production data. Generate migrations and run them instead.",
      },
      {
        question: 'Where should TypeORM migrations run?',
        answer:
          'Once per deploy, in a release or pre-deploy step, before the new version serves, with npx typeorm migration:run -d dist/data-source.js.',
      },
    ],
  },
  {
    slug: 'drizzle-migrations-production',
    title: 'Drizzle migrations in production: generate, ship, migrate',
    summary:
      'Generate SQL with drizzle-kit, ship meta/_journal.json, and run migrate() once per deploy. What breaks when files, journals or replicas disagree.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why does Drizzle say Can't find meta/_journal.json file?",
        answer:
          'The migrations folder shipped without its meta directory. Drizzle reads the journal to know which SQL files exist and in which order, so it must be deployed with them.',
      },
      {
        question: 'Why was my hand-written Drizzle migration ignored?',
        answer:
          'Drizzle applies the files its journal lists, not every .sql file. Create custom migrations with drizzle-kit generate --custom --name, which adds an empty file to the journal for you to fill in.',
      },
      {
        question: 'Does Drizzle re-run a migration I edited?',
        answer:
          'No. In our test an edited, already-applied file was skipped with no warning, so environments drift apart. Write a new migration instead.',
      },
      {
        question: 'Can I call migrate() when each instance starts?',
        answer:
          'It races when several instances start together. In our test the second replica failed with duplicate key value violates unique constraint pg_type_typname_nsp_index. Run it once per deploy.',
      },
    ],
  },
  {
    slug: 'sqlalchemy-queuepool-limit-reached',
    title: 'SQLAlchemy QueuePool limit reached: causes and fixes',
    summary:
      "Every connection in the engine's pool was checked out past pool_timeout. Close sessions, size pools per process and budget connections.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does QueuePool limit of size 5 overflow 10 reached mean?',
        answer:
          "All connections in that engine's pool were checked out, and a request waited pool_timeout seconds without getting one. The defaults are pool_size 5, max_overflow 10 and pool_timeout 30.",
      },
      {
        question: 'Does increasing pool_size fix QueuePool timeouts?',
        answer:
          "Only if the process really runs more concurrent database work than the pool allows. If sessions aren't closed, a bigger pool only delays the error.",
      },
      {
        question: 'How do I find a connection leak in SQLAlchemy?',
        answer:
          'Watch engine.pool.checkedout() or engine.pool.status(). A count that only grows means sessions or connections are never returned; use with Session(engine) as session so they close on every path.',
      },
      {
        question: 'How many connections will my app open?',
        answer:
          'Each process has its own pool, so count processes times pool_size plus max_overflow across every replica and worker. In our test four processes with default engines made 60 server connections.',
      },
    ],
  },
  {
    slug: 'api-idempotency-key',
    title: 'Idempotency keys for API retries: a design that holds',
    summary:
      'Make POST retries safe: claim the key in the same transaction as the work, store the response, and reject a reused key with a different body.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is an idempotency key?',
        answer:
          'A unique value a client sends with a request, usually in an Idempotency-Key header, so the server can recognise a retry and return the first result instead of doing the work again.',
      },
      {
        question: "Why isn't checking for the key first enough?",
        answer:
          'Two concurrent requests can both see the key missing and both do the work. In our test, check-then-insert charged twice on a double submit. Claim the key with a unique insert first.',
      },
      {
        question: 'What should a server return when a key is reused with a different body?',
        answer:
          'An error. The IETF Idempotency-Key draft suggests 422 Unprocessable Content, and 409 Conflict while the first request is still running.',
      },
      {
        question: 'How long should idempotency keys be kept?',
        answer:
          "Longer than your clients' retry window. Stripe removes keys after they're at least 24 hours old.",
      },
    ],
  },
  {
    slug: 'node-stdout-maxbuffer-exceeded',
    title: 'Node.js stdout maxBuffer length exceeded: fix it',
    summary:
      'exec killed the child after 1 MiB of output. Stream output with spawn instead of buffering it, or raise maxBuffer only for sized output.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does stdout maxBuffer length exceeded mean?',
        answer:
          'A child process started with exec, execFile or execSync printed more than maxBuffer bytes, 1 MiB by default, so Node.js killed it and kept only the first 1 MiB of output.',
      },
      {
        question: 'Does the child process finish after the maxBuffer error?',
        answer:
          'No. In our test the child was stopped partway and never wrote its final marker, so a migration or build run this way can be left half done.',
      },
      {
        question: 'Why does execSync fail with ENOBUFS?',
        answer:
          'That is how the synchronous APIs report the same limit: an ENOBUFS error and a child killed with SIGTERM. Code that only catches the RangeError misses it.',
      },
      {
        question: 'Should I set maxBuffer to Infinity?',
        answer:
          "No. The whole output then sits in the parent's memory. Use spawn with stdio: 'inherit' or read the stream instead.",
      },
    ],
  },
  {
    slug: 'cloudflare-error-525-526',
    title: 'Cloudflare error 525 vs 526: origin TLS failures',
    summary:
      '525 means the TLS handshake with your origin failed; 526 means Full (strict) rejected its certificate. How to test the origin and fix each one.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the difference between Cloudflare error 525 and 526?',
        answer:
          '525 means the TLS handshake between Cloudflare and the origin failed. 526 means the handshake worked but the origin certificate failed validation, which happens only in Full (strict) mode.',
      },
      {
        question: 'What causes Cloudflare error 525?',
        answer:
          "The origin stops the handshake before sending a certificate, doesn't accept the SNI host name, shares no TLS version, cipher suite or key exchange group with Cloudflare, or times out.",
      },
      {
        question: 'What causes Cloudflare error 526?',
        answer:
          "An expired or revoked certificate, a self-signed one, a host name missing from its Common Name or SAN, or an incomplete chain where the origin doesn't send its intermediate certificate.",
      },
      {
        question: 'Should I switch from Full (strict) to Full to fix 526?',
        answer:
          "Only as a stopgap. Full doesn't validate the origin certificate at all. Fix the certificate, then switch back to Full (strict).",
      },
    ],
  },
  {
    slug: 'postgres-listen-notify-queue',
    title: 'Postgres LISTEN/NOTIFY as a job queue: what gets lost',
    summary:
      'NOTIFY is delivered only to sessions listening at commit. What we lost through poolers and disconnects, and how to pair it with a table you can replay.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I use Postgres LISTEN/NOTIFY as a job queue?',
        answer:
          'Only as a wake-up signal. A notification reaches the sessions listening when the transaction commits and is never stored. Keep the jobs in a table and use NOTIFY to tell workers to look.',
      },
      {
        question: 'Why does LISTEN receive nothing through PgBouncer?',
        answer:
          'In transaction mode, the LISTEN runs on whichever server connection the pooler picked for that transaction, then that connection goes back to the pool. In our test the listener got 0 of 10 notifications with no error; session mode got all 10.',
      },
      {
        question: 'What happens to notifications sent while a listener is disconnected?',
        answer:
          'They are lost. In our test a listener that was away for 0.8 seconds missed 8 of 20 notifications. Replaying from the table with id > last seen recovered all 8.',
      },
      {
        question: 'Is NOTIFY sent if the transaction rolls back?',
        answer:
          'No. A NOTIFY in a rolled-back transaction is never delivered, and one in a committed transaction arrives only after COMMIT. Identical payloads sent in one transaction are folded into one.',
      },
    ],
  },
  {
    slug: 'partition-existing-postgres-table',
    title: 'Partition an existing Postgres table without downtime',
    summary:
      'Convert a live table to a partitioned one: build the new parent beside it, attach the old table as a partition, and swap names in a short lock.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Can I convert an existing Postgres table to a partitioned table in place?',
        answer:
          "No. ALTER TABLE can't turn a regular table into a partitioned one. Create a new partitioned parent, attach the existing table to it as one partition, and swap the names in one short transaction.",
      },
      {
        question: 'How do I attach the old table without a long lock?',
        answer:
          "Add a CHECK constraint matching the partition bounds as NOT VALID, then VALIDATE it, which doesn't block writes. ATTACH PARTITION then skips its scan: 0.54 ms in our test instead of 717.8 ms.",
      },
      {
        question: 'Why does the primary key have to include the partition key?',
        answer:
          'PostgreSQL enforces unique constraints per partition, so a primary key on a partitioned table must contain the partition column, for example (id, created_at).',
      },
      {
        question: 'How do I delete old data from a partitioned table quickly?',
        answer:
          'Detach and drop the partition instead of deleting rows. In our test DETACH PARTITION CONCURRENTLY took 1.9 ms and DROP 18 ms, against 107 ms and 40 MB of WAL for a DELETE that left the table the same size.',
      },
    ],
  },
  {
    slug: 'postgres-logical-replication-ddl',
    title: 'Postgres logical replication and DDL: schema changes',
    summary:
      "Logical replication doesn't copy schema changes. The order to apply DDL on both sides, the errors that stop it, and the sequences to fix at cutover.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Does PostgreSQL logical replication replicate DDL?',
        answer:
          "No. CREATE, ALTER and DROP aren't replicated, so you apply each schema change to the subscriber yourself. Sequences aren't kept in step either.",
      },
      {
        question: 'In what order should I apply a schema change?',
        answer:
          'Add things on the subscriber first, then the publisher: a new column on the subscriber before the publisher writes it. Remove things on the publisher first, then the subscriber.',
      },
      {
        question: 'Why did replication stop after I added a column?',
        answer:
          "The publisher sent rows with a column the subscriber's table doesn't have. The apply worker errors and retries, and nothing else replicates until you add the column on the subscriber.",
      },
      {
        question: 'Why do I get duplicate key errors after switching to the subscriber?',
        answer:
          "Its sequences were never advanced. In our test the subscriber's sequence was at 1001 while max(id) was 2003. Set every sequence past the copied data before writes start.",
      },
    ],
  },
  {
    slug: 'postgres-schema-per-tenant',
    title: 'Postgres schema per tenant vs shared tables with RLS',
    summary:
      'Shared tables with row-level security, a schema per tenant or a database per tenant: what each costs to migrate and run, measured at 10 and 100 tenants.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should each tenant get its own Postgres schema?',
        answer:
          'Usually not. A schema per tenant multiplies every migration and catalog entry by the number of tenants. Shared tables with a tenant_id column and row-level security scale further with one migration.',
      },
      {
        question: 'How do I enforce tenant isolation with row-level security?',
        answer:
          "Add a policy that compares tenant_id with a setting such as current_setting('app.tenant_id', true), enable RLS and FORCE it so the table owner is checked too, and set the tenant per transaction with SET LOCAL.",
      },
      {
        question: "Why does a pooled connection see another tenant's data?",
        answer:
          'A session-level SET of the tenant id stays on the server connection and the pooler hands it to the next request. Use SET LOCAL inside each transaction instead.',
      },
      {
        question: 'What happens if the tenant setting is empty?',
        answer:
          "current_setting with missing_ok returns an empty string once the setting has been used in the session, and casting that to an integer fails. Wrap it in nullif(..., '') so an unset tenant sees no rows.",
      },
    ],
  },
  {
    slug: 'transactional-outbox-postgres',
    title: 'Transactional outbox in Postgres: a pattern that holds',
    summary:
      'Write the event in the same transaction as the change, publish it with a SKIP LOCKED relay, and deduplicate by event id. Tested through crashes.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the transactional outbox pattern?',
        answer:
          'Your app writes the event into an outbox table in the same transaction as the data change. A separate relay reads unpublished rows, publishes them and marks them sent, so the change and its event commit together or not at all.',
      },
      {
        question: 'Can the outbox deliver an event twice?',
        answer:
          "Yes. If the relay crashes after publishing but before marking rows sent, it sends them again. In our test 50 events went out twice, and the consumer's ON CONFLICT on event_id kept one of each.",
      },
      {
        question: 'How do several relays avoid publishing the same row?',
        answer:
          'Select a batch with FOR UPDATE SKIP LOCKED in one transaction. In our test two relays published 400 events with no duplicates.',
      },
      {
        question: 'What goes wrong without an outbox?',
        answer:
          'If the app commits the order and then crashes before publishing, the event is lost. In our test the order was saved and 0 events were delivered, with nothing left to retry.',
      },
    ],
  },
  {
    slug: 'pgvector-ivfflat-vs-hnsw',
    title: 'pgvector IVFFlat vs HNSW: build time, recall and speed',
    summary:
      'Measured on 100,000 vectors: HNSW reached 0.97 recall at 0.5 ms with defaults but built 4x slower. When to pick each index and how to tune it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should I use HNSW or IVFFlat in pgvector?',
        answer:
          'HNSW in most cases: in our test it reached 0.97 recall@10 at 0.5 ms per query with default settings. IVFFlat built 4 to 5 times faster and smaller, but needed probes raised to 40 for the same recall.',
      },
      {
        question: 'Why is my IVFFlat index giving bad results?',
        answer:
          'It was built before the data arrived or probes is left at 1. Built on 1% of the rows, our index found 0.883 of the neighbours at probes 10 against 0.930 after a rebuild.',
      },
      {
        question: 'Why does building an HNSW index take so long?',
        answer:
          "The graph didn't fit in maintenance_work_mem; pgvector prints a notice when that happens. Our build took 39.1 s at the default 64 MB and about 21 s with 1 GB and two parallel workers.",
      },
      {
        question: 'Does an HNSW index slow down inserts?',
        answer:
          'Yes. In our test a single-row insert took 1.70 ms with an HNSW index, 0.42 ms with IVFFlat and 0.33 ms with none. Load bulk data first and build the index after.',
      },
    ],
  },
  {
    slug: 'bullmq-job-deduplication',
    title: 'BullMQ job deduplication: jobId vs deduplication modes',
    summary:
      "A fixed jobId blocks every later job with that id while the old job is kept, silently. How BullMQ's simple, throttle and debounce modes behave.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does BullMQ ignore a job I added?',
        answer:
          "A job with the same jobId still exists, finished or failed. BullMQ returns the existing job's id and adds nothing, with no event and no error. In our test a fixed id ran once and never again.",
      },
      {
        question: 'What is the difference between jobId and deduplication in BullMQ?',
        answer:
          'jobId is a primary key that holds while the job exists. The deduplication option frees its key when the job finishes or fails, or after a ttl, and emits a deduplicated event when it drops a job.',
      },
      {
        question: 'How do I debounce jobs in BullMQ?',
        answer:
          'Add the job with a delay and deduplication { id, ttl, extend: true, replace: true }. Each new add resets the delay and replaces the data, so only the latest job of a burst runs.',
      },
      {
        question: 'Does BullMQ deduplication make my jobs idempotent?',
        answer:
          'No. It stops duplicate adds, but a job retried after a worker crash still runs again. Guard side effects with the job id, for example with a unique constraint in your database.',
      },
    ],
  },
  {
    slug: 'bullmq-global-concurrency',
    title: 'BullMQ global concurrency: one limit for all workers',
    summary:
      'Worker concurrency is per process, so replicas multiply it. Measured: 4 replicas hit a 5-call quota with 20 at once until setGlobalConcurrency(5).',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is BullMQ worker concurrency global?',
        answer:
          'No. The concurrency option limits one Worker in one process. In our test 4 replicas at concurrency 5 sent 20 calls at once to an upstream that allowed 5.',
      },
      {
        question: 'How do I limit concurrency across all BullMQ workers?',
        answer:
          'Call queue.setGlobalConcurrency(n). The limit is stored in Redis and every worker obeys it. In our test 2 or 4 replicas then never exceeded 5 in flight.',
      },
      {
        question: 'Does global concurrency make jobs finish slower?',
        answer:
          "It makes them finish no faster than the limit allows: 300 calls of 100 ms at 5 at a time took 6.5 s with 1, 2 or 4 replicas. That is the point, since the upstream can't take more.",
      },
      {
        question: 'Should I use a rate limiter or global concurrency?',
        answer:
          'Global concurrency when the upstream limits calls in flight. A Worker limiter with max and duration when it limits calls per time window.',
      },
    ],
  },
  {
    slug: 'pg-boss-vs-bullmq',
    title: 'pg-boss vs BullMQ: Postgres or Redis for Node job queues',
    summary:
      'Measured pickup latency, database load and retries for pg-boss 12 and BullMQ 6, and when a job that commits with your data is worth the polling.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is pg-boss slower than BullMQ?',
        answer:
          'At picking up jobs, yes. In our test BullMQ started jobs in 1 ms at the median at 20 to 500 jobs a second. pg-boss with default polling took about a second; tuned, about 0.2 to 0.26 seconds.',
      },
      {
        question: "What can pg-boss do that BullMQ can't?",
        answer:
          'Create a job in the same database transaction as your data, so the job exists if and only if the change committed. With BullMQ you need an outbox for that.',
      },
      {
        question: 'Does pg-boss LISTEN/NOTIFY mode work through PgBouncer?',
        answer:
          'Not in transaction mode. In our test pg-boss logged that its channel registration was lost and pickup took over 6 seconds, worse than plain polling.',
      },
      {
        question: 'Why does pg-boss fail with permission denied on startup?',
        answer:
          "It creates its schema and tables on first start, and the login can't create objects. Install it with a login that can, and start the app with migrate: false and the schema it can read and write.",
      },
    ],
  },
  {
    slug: 'celery-retry-backoff-jitter',
    title: 'Celery retry backoff and jitter: stop retry storms',
    summary:
      'Measured with 200 failing tasks: backoff alone retried in sync bursts, jitter cut the peak from 118 to 26 but stretched the tail to 67 seconds.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does retry_jitter do in Celery?',
        answer:
          "It replaces each backoff wait with a random value between 0 and that wait, so tasks that failed together don't retry together. It is on by default when retry_backoff is on.",
      },
      {
        question: 'Why do Celery retries still overload my API?',
        answer:
          'Without jitter, retries stay synchronized. In our test 200 tasks came back in the same half second, 118 requests at once; with jitter the biggest burst was 26.',
      },
      {
        question: 'Why did my Celery tasks give up before the outage ended?',
        answer:
          'Full jitter halves the average total wait. With max_retries 4, our tasks waited about 7.5 seconds on average and only 21 of 200 outlasted a 12-second outage. Raise max_retries or add expires.',
      },
      {
        question: 'How do I cap the total time a Celery task keeps retrying?',
        answer:
          'Pass expires to apply_async. In our test expires=20 stopped every retry at 20 seconds, whatever max_retries allowed.',
      },
    ],
  },
  {
    slug: 'celery-worker-memory-leak',
    title: 'Celery worker memory keeps growing: find it and cap it',
    summary:
      'Tell a leak from a high-water mark, cap it with max-tasks-per-child or max-memory-per-child, and keep tasks when the kernel kills a child.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why does my Celery worker's memory keep growing?",
        answer:
          'Something keeps a reference between tasks: a module-level list or cache, a client that buffers, or an ORM session that is never closed. In our test a module-level list grew the worker by about 4 MB per task.',
      },
      {
        question: 'What does --max-memory-per-child do?',
        answer:
          'It replaces a pool child once its resident memory passes the limit, in KiB, after the current task finishes. In our test 200000 kept the leaky worker under 199 MB at 36% lower throughput.',
      },
      {
        question: 'Is memory that jumps once and stays flat a leak?',
        answer:
          'Usually not. Python keeps memory it allocated for many small objects. In our test one large task took a worker to 609 MB, where it stayed; a leak keeps climbing.',
      },
      {
        question: 'Does Celery rerun a task when the worker is OOM-killed?',
        answer:
          'Not by default: the task fails with WorkerLostError. With acks_late and reject_on_worker_lost it is requeued and runs again, so it must be safe to repeat.',
      },
    ],
  },
  {
    slug: 'socket-io-connection-state-recovery',
    title: 'Socket.IO connection state recovery: when it works',
    summary:
      'Recovery restores rooms and missed events only if the server still has the session. What failed with the Redis adapter and redeploys, and the fix.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why is socket.recovered always false?',
        answer:
          "The adapter can't store packets, the disconnect was longer than maxDisconnectionDuration, or the process holding the session is gone. In our test the Redis pub/sub adapter never recovered and logged no warning.",
      },
      {
        question: 'Which Socket.IO adapters support connection state recovery?',
        answer:
          "The default in-memory adapter, the Redis Streams adapter and the MongoDB adapter since 0.3.0. The Redis pub/sub adapter doesn't; Postgres and Cluster support was work in progress on 20 December 2026.",
      },
      {
        question: 'Does connection state recovery survive a deploy?',
        answer:
          'Only with a store-backed adapter and a server that closes its sockets before exiting. In our test the Redis Streams adapter recovered in the new process when SIGTERM called io.close(), and lost 20 events without it.',
      },
      {
        question: 'Do I still need a resync if recovery is on?',
        answer:
          'Yes. Recovery fails after long disconnects and lost sessions. Number your events and have the client ask for everything after the last one it saw when socket.recovered is false.',
      },
    ],
  },
  {
    slug: 'socket-io-redis-adapter-multiple-nodes',
    title: 'Socket.IO on multiple nodes: Redis adapter and sticky sessions',
    summary:
      "Broadcasts don't cross servers without an adapter, and polling fails without sticky sessions. What we saw with two nodes, a proxy and a Redis outage.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why don't clients on other servers get my Socket.IO events?",
        answer:
          'Without an adapter, io.to(room).emit() only reaches clients on the server that called it. In our test the client on the second server got 0 of 39 events until we added the Redis adapter.',
      },
      {
        question: 'Why does Socket.IO fail with Session ID unknown?',
        answer:
          "A long-polling request reached a server that didn't create the session, which answers HTTP 400. Turn on sticky sessions or use the WebSocket transport only.",
      },
      {
        question: 'Does the Socket.IO Redis adapter lose events?',
        answer:
          'Events published while a server is disconnected from Redis are lost. In our test a 3-second Redis outage cost the client on the other server 36 events; a pub/sub reconnect alone lost none.',
      },
      {
        question: "Do I need sticky sessions with transports: ['websocket']?",
        answer:
          'No. A WebSocket stays on the server that accepted it, so a round-robin proxy works. In our test the WebSocket-only client got all 40 events where the polling client never connected.',
      },
    ],
  },
  {
    slug: 'spring-boot-flyway-not-running',
    title: 'Spring Boot Flyway migrations not running: the fixes',
    summary:
      'On Spring Boot 4, flyway-core alone no longer runs migrations and logs nothing. Add the starter, then check profiles, locations and the login.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why are my Flyway migrations not running in Spring Boot 4?',
        answer:
          "Boot 4 moved Flyway's auto-configuration into its own module. Add spring-boot-starter-flyway; with flyway-core alone, our app started with no Flyway output and an empty database.",
      },
      {
        question: 'How do I know Flyway ran at startup?',
        answer:
          "Its log prints the Database line, the migrations it applied and Successfully applied N migrations, or that the schema is up to date. No Flyway lines at all means it didn't run.",
      },
      {
        question: 'What does Unsupported Database: PostgreSQL mean in Flyway?',
        answer:
          "The database's Flyway module is missing. Since Flyway 10, PostgreSQL support is the separate flyway-database-postgresql artifact.",
      },
      {
        question: 'Why does Flyway say No migrations found in a container?',
        answer:
          'The location is a filesystem path that only exists on your laptop. Use the default classpath:db/migration and set spring.flyway.fail-on-missing-locations=true so a wrong path stops the start.',
      },
    ],
  },
  {
    slug: 'grpc-status-codes-http-mapping',
    title: 'gRPC status codes to HTTP status codes, both ways',
    summary:
      'The 16 gRPC codes as grpc-gateway and Connect map them to HTTP, and what a gRPC client sees when a proxy returns 404, 429 or 504 instead.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What HTTP status does gRPC NOT_FOUND map to?',
        answer:
          '404, in grpc-gateway and Connect. UNAVAILABLE maps to 503, UNAUTHENTICATED to 401, RESOURCE_EXHAUSTED to 429 and DEADLINE_EXCEEDED to 504.',
      },
      {
        question: 'What gRPC status does an HTTP 404 from a proxy become?',
        answer:
          "UNIMPLEMENTED, under the gRPC spec's HTTP to gRPC mapping. A 400 becomes INTERNAL, and 429, 502, 503 and 504 all become UNAVAILABLE.",
      },
      {
        question: 'What HTTP status does a gRPC error use on the wire?',
        answer:
          '200. The error is in the grpc-status trailer, or in the headers for a Trailers-Only response. In our test NOT_FOUND came back as HTTP/2 200 with grpc-status: 5.',
      },
      {
        question: 'Which gRPC status codes are safe to retry?',
        answer:
          "UNAVAILABLE, the code gRPC's docs describe as transient. A proxy's 504 also turns into UNAVAILABLE and gets retried, so make non-idempotent calls safe to repeat.",
      },
    ],
  },
  {
    slug: 'fastmcp-client-call-tool-test',
    title: "Test MCP tools with the FastMCP client's call_tool",
    summary:
      'list_tools checks schemas, not behaviour. Call tools with known inputs from a FastMCP client and assert results, errors and a deadline after deploys.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I call an MCP tool from Python?',
        answer:
          'Open a FastMCP Client on the server URL in an async with block and await client.call_tool(name, arguments, timeout=...). The result has data, structured_content, content and is_error.',
      },
      {
        question: 'Why did my MCP readiness check pass when a tool was broken?',
        answer:
          'Readiness and drift checks list tools without calling them. In our test a revision that returned the wrong total had identical schemas; only a call_tool assertion caught it.',
      },
      {
        question: "What does FastMCP's call_tool do when the tool fails?",
        answer:
          "It raises ToolError with the tool's message. Pass raise_on_error=False to get the result back with is_error set to True instead.",
      },
      {
        question: 'How do I stop an MCP tool test from hanging?',
        answer:
          'Pass timeout to call_tool. In our test timeout=2 raised RequestTimeoutError after 2.0 seconds, and the same session still worked for the next call.',
      },
    ],
  },
  {
    slug: 'celery-beat-single-scheduler',
    title: 'Celery Beat running twice: keep one scheduler',
    summary:
      'Two Celery Beat processes send every periodic task twice. What we measured with the default scheduler, django-celery-beat and RedBeat, and how to run one Beat.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why do my Celery periodic tasks run twice?',
        answer:
          'Two Celery Beat processes are running, often during a deploy or because Beat was started inside each worker with -B. Beat has no lock of its own, so each process sends every scheduled task. In our test two Beats sent 12 runs where one sent 5.',
      },
      {
        question: 'Does django-celery-beat stop duplicate schedules?',
        answer:
          'No. DatabaseScheduler keeps the schedule in your database so you can edit it in the Django admin, but two Beat processes still both send it. Two Beats with DatabaseScheduler sent 12 runs in our test, the same as the default scheduler.',
      },
      {
        question: 'How does RedBeat prevent two schedulers?',
        answer:
          'RedBeat takes a lock in Redis, and only the process holding it sends tasks. Two RedBeat processes sent 6 runs, once per tick. If the leader is killed, the other waits for the lock to expire, 26 seconds in our test with a 25-second lock.',
      },
      {
        question: 'How many Beat processes should I run?',
        answer:
          'Exactly one, as its own process, separate from your workers. Make the deploy stop the old Beat before the new one starts, and make periodic tasks safe to run twice in case an overlap happens anyway.',
      },
    ],
  },
  {
    slug: 'flask-celery-app-context',
    title: 'Flask + Celery: Working outside of application context',
    summary:
      'Fix Celery\'s "Working outside of application context" error with a context per task, and avoid the shared-session and pre-fork connection bugs we reproduced.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does my Celery task say Working outside of application context?',
        answer:
          'The task used current_app, db.session or another Flask global, and the Celery worker never pushed a Flask app context. The worker is a separate process from your Flask server, so it needs its own context.',
      },
      {
        question: 'How do I give every Celery task a Flask app context?',
        answer:
          "Use the FlaskTask pattern from Flask's Celery guide: a Task subclass whose __call__ runs the task inside with app.app_context(). Each task then gets a fresh context and its own database session.",
      },
      {
        question: 'Can I push one app context when the worker starts?',
        answer:
          'No. One context shares one database session between every task. In our test, after one task hit an IntegrityError, every later task failed because the session was stuck in an aborted transaction.',
      },
      {
        question: 'Why do Celery prefork workers share a database connection?',
        answer:
          'If startup code touches the database before Celery forks its children, they inherit the same connection. In our test that gave a DuplicatePreparedStatement error and 3 lost tasks out of 40. Dispose the engine in each child with worker_process_init.',
      },
    ],
  },
  {
    slug: 'fastapi-celery-separate-workers',
    title: 'FastAPI and Celery: separate queues and workers',
    summary:
      'Route slow and fast Celery tasks to separate queues and workers behind FastAPI, and decide what happens to a task when its worker is killed mid-run.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Should FastAPI and Celery run in the same container?',
        answer:
          'Keep one codebase and one image, but run the API and each Celery worker as separate processes. The API only enqueues tasks and reads their status, so a slow task never blocks a request.',
      },
      {
        question: 'Why do quick Celery tasks wait behind slow ones?',
        answer:
          'They share a worker. With one worker on both queues, an email task waited 15 seconds behind PDF tasks in our test. Routing them to separate queues with their own workers brought the wait to 0.',
      },
      {
        question: 'What happens to a Celery task when its worker is killed?',
        answer:
          "With Celery's defaults and a Redis broker, the task is acknowledged when received, so a killed worker loses it and its status stays PENDING. With acks_late and reject_on_worker_lost, it runs again after the visibility timeout.",
      },
      {
        question: 'How long until a lost Celery task runs again on Redis?',
        answer:
          "After the broker's visibility timeout, 3600 seconds by default, plus the restore interval. With a 20-second timeout it reran at 93.4 seconds in our test, or 21.8 seconds after lowering the restore throttle and interval.",
      },
    ],
  },
  {
    slug: 'celery-vs-dramatiq',
    title: 'Celery vs Dramatiq: retries, crashes and defaults compared',
    summary:
      'Celery and Dramatiq on the same Redis broker: retries, rolling restarts, killed workers and idle memory, measured, with the defaults each gives you.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is Dramatiq better than Celery?',
        answer:
          'Dramatiq gives you retries, acknowledgement after the task and crash recovery by default, with less to configure. Celery has a scheduler (Beat), canvas workflows, result backends and more brokers. Pick by which of those you need.',
      },
      {
        question: 'Does Celery retry failed tasks by default?',
        answer:
          'No. Retries are opt-in in Celery: 3 retries, 180 seconds apart, once you enable them. Dramatiq retries up to 20 times by default, with backoff starting at 15 seconds.',
      },
      {
        question: 'What happens to tasks when a worker is killed?',
        answer:
          'In our test, after a SIGKILL and 150 seconds with a new worker, Celery finished 180 of 200 tasks (184 with acks_late) and Dramatiq 189 of 200. Neither ran any task twice.',
      },
      {
        question: 'Which uses less memory, Celery or Dramatiq?',
        answer:
          'At concurrency 4 on our machine, an idle Celery worker used 5 processes and 142 MiB RSS, and Dramatiq with one process and 4 threads used 3 processes and 98 MiB.',
      },
    ],
  },
  {
    slug: 'django-rq-vs-celery',
    title: 'django-rq vs Celery: when RQ is enough for Django',
    summary:
      'RQ forks a process per job and keeps failures easy to see; Celery is faster for many small tasks. Retries, scheduling and throughput measured in Django.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Is RQ enough for a Django app?',
        answer:
          'Yes, if your jobs are a few per second or less and each does real work, like emails, imports or reports. RQ is simple, keeps failed jobs in a registry you can list, and runs each job in a new process.',
      },
      {
        question: 'Why is RQ slower than Celery for small jobs?',
        answer:
          'RQ forks a new process for every job. In our test 500 tiny jobs took 15.5 seconds on RQ, about 31 ms each, and 1.6 seconds on Celery, which reuses its worker processes.',
      },
      {
        question: 'How do retries work in django-rq?',
        answer:
          'Pass Retry(max=3, interval=[...]) when you enqueue. When the retries run out, the job moves to the FailedJobRegistry with its traceback, where it stays for a year by default.',
      },
      {
        question: 'How do I run periodic jobs with RQ?',
        answer:
          'Use rq cron, a separate process that enqueues jobs on a schedule. Run exactly one: in our test two schedulers ran each job twice, 10 runs where one scheduler ran 5.',
      },
    ],
  },
  {
    slug: 'laravel-horizon-restart-without-losing-jobs',
    title: 'Restart Laravel Horizon without losing or repeating jobs',
    summary:
      "horizon:terminate waits for running jobs, but a platform kill doesn't. How killed jobs come back after retry_after, and the settings that keep charges single.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Does horizon:terminate wait for running jobs?',
        answer:
          'Yes. horizon:terminate, or a plain SIGTERM to the Horizon master, lets running jobs finish before Horizon exits: 17.4 seconds in our test for a 20-second job that was 5 seconds in.',
      },
      {
        question: 'What happens to a Laravel job when Horizon is killed?',
        answer:
          'The job stays reserved in Redis until retry_after passes, 90 seconds by default, then runs again from the start. With tries above 1, our test charged the customer twice.',
      },
      {
        question: 'Why is my Laravel job marked as failed when it succeeded?',
        answer:
          'retry_after was shorter than the job. Another worker started a second attempt while the first still ran, and with tries at 1 the job was also recorded as failed with MaxAttemptsExceededException.',
      },
      {
        question: 'How should timeout and retry_after be set in Horizon?',
        answer:
          "Keep Horizon's timeout above your longest normal job, retry_after several seconds above timeout, and your platform's stop timeout above timeout. Make jobs with side effects idempotent.",
      },
    ],
  },
  {
    slug: 'symfony-messenger-retry-failed-messages',
    title: 'Retry failed Symfony Messenger messages after a bad deploy',
    summary:
      "After a bad release, failed messages pile up in Messenger's failure transport. How to inspect, remove and replay them, and why a retry can quietly fail again.",
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I retry failed messages in Symfony Messenger?',
        answer:
          'Deploy the fix first, then run messenger:failed:show to list them, messenger:failed:remove for any that should never run, and messenger:failed:retry --force for the rest. Check messenger:stats again a few seconds later.',
      },
      {
        question: 'Why are retried messages back in the failure transport?',
        answer:
          'They failed again. In our test, retrying before the fix printed the same success message, but about a second later both messages were back in the failure transport with their retry count one higher.',
      },
      {
        question: 'How many times does Messenger retry before giving up?',
        answer:
          'By default 3 retries, waiting 1, 2 and 4 seconds with 10% jitter, then the message moves to the failure transport if you configured one. Without a failure transport, it is discarded.',
      },
      {
        question: 'Does messenger:failed:retry run in the worker?',
        answer:
          'No. By default it handles the messages in the console process, with the code installed where you run it. Add --redispatch to send them back to their transport for the workers to handle.',
      },
    ],
  },
  {
    slug: 'django-channels-redis-multiple-replicas',
    title: 'Django Channels across multiple replicas with Redis',
    summary:
      'InMemoryChannelLayer only reaches clients on one process. What two replicas, a restart and a hard kill did to group messages with channels-redis.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why don't Django Channels group messages reach every client?",
        answer:
          "With the default InMemoryChannelLayer, groups live in one process's memory. In our test clients on the second replica received 0 of 100 messages, with no error.",
      },
      {
        question: 'Which channel layer should I use with several replicas?',
        answer:
          'A Redis layer from channels-redis, with every replica pointed at the same Redis. RedisChannelLayer is the original layer; RedisPubSubChannelLayer is newer and in beta, per its README. Both delivered 100 of 100 in our test.',
      },
      {
        question: 'Do clients miss messages during a redeploy?',
        answer:
          'Yes. A group message goes only to members connected when it is sent. Clients reconnecting during a restart missed 5 of 100 events in our test, so send missed state from your database when they reconnect.',
      },
      {
        question: 'Why does my Channels group keep members of a dead process?',
        answer:
          "RedisChannelLayer removes members on disconnect, which didn't run when the process stopped. They stay until group_expiry, a day by default, and their inboxes keep receiving messages nobody reads.",
      },
    ],
  },
  {
    slug: 'graphql-subscriptions-multiple-replicas',
    title: 'GraphQL subscriptions across replicas with Redis',
    summary:
      'The default pub/sub only reaches subscribers on one replica. How a Redis event target fixes GraphQL Yoga subscriptions, and how a shared topic leaked data.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why don't GraphQL subscriptions work with multiple replicas?",
        answer:
          "The default pub/sub keeps subscribers in one process's memory, so a mutation on one replica publishes only to subscribers on that replica. In our test subscribers on the other replica got 0 of 100 events.",
      },
      {
        question: 'How do I share GraphQL Yoga subscriptions between servers?',
        answer:
          'Pass createPubSub an eventTarget from @graphql-yoga/redis-event-target, with a publish and a subscribe Redis client. Each replica then holds one Redis subscription per topic and receives every event.',
      },
      {
        question: "Can a GraphQL subscription leak another tenant's data?",
        answer:
          "Yes, if every tenant publishes to one shared topic with no filter. In our test, the other tenant's subscribers received all 100 events. Put the tenant or record id in the topic, taken from the verified session.",
      },
      {
        question: "Does Apollo Server's PubSub work in production?",
        answer:
          "Apollo's docs say the PubSub class from graphql-subscriptions is not recommended for production, because it is in-memory and supports only one server instance. They point to libraries such as graphql-redis-subscriptions.",
      },
    ],
  },
  {
    slug: 'redis-streams-vs-pub-sub',
    title: 'Redis Streams vs pub/sub: which one loses messages',
    summary:
      'Pub/sub keeps nothing for a subscriber that is away; a stream with a consumer group does. Offline readers, crashed consumers and eviction, measured on Redis 8.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What is the difference between Redis Streams and pub/sub?',
        answer:
          'Pub/sub delivers a message to the clients subscribed at that moment and keeps nothing. A stream stores entries, and a consumer group tracks what each consumer has read and acknowledged, so an offline consumer catches up.',
      },
      {
        question: 'Does Redis pub/sub lose messages?',
        answer:
          'Yes. It is at-most-once: a subscriber that is disconnected misses everything published meanwhile. In our test a subscriber offline for 5 seconds received 52 of 100 messages. Redis also drops a subscriber that falls too far behind.',
      },
      {
        question: 'How do I recover messages from a crashed stream consumer?',
        answer:
          "Entries it read but didn't acknowledge stay in the group's pending list. Another consumer takes them over with XAUTOCLAIM after a minimum idle time. They are delivered again, so make the handler idempotent.",
      },
      {
        question: 'Can a Redis stream lose entries?',
        answer:
          'Yes. MAXLEN trims entries whether or not they were read, and an LRU eviction policy can remove the whole stream when memory fills. Size the cap for your longest outage and use noeviction.',
      },
    ],
  },
  {
    slug: 'stripe-checkout-session-completed-fulfill-once',
    title: 'Fulfill a Stripe Checkout order once, not twice',
    summary:
      'Stripe can send checkout.session.completed more than once, at once and out of order. An idempotent fulfillment function, tested with signed events.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why did my Stripe webhook fulfill an order twice?',
        answer:
          'Stripe can deliver the same event more than once, and a retry can overlap a slow first delivery. A handler that checks for a fulfillment and then inserts one lets both through: 3 concurrent deliveries made 3 fulfillments in our test.',
      },
      {
        question: 'How do I make Stripe Checkout fulfillment idempotent?',
        answer:
          'Write fulfillments to a table keyed by order id with INSERT ... ON CONFLICT DO NOTHING, and only send emails or ship when the insert returned a row. Call that one function from both the webhook and the success page.',
      },
      {
        question: 'Should I fulfill on checkout.session.completed?',
        answer:
          'Only when payment_status is paid. Bank debits and other delayed methods complete with payment_status unpaid; fulfill those on checkout.session.async_payment_succeeded instead.',
      },
      {
        question: 'Why does Stripe signature verification fail?',
        answer:
          'Usually because the body was parsed or re-serialized before verifying. Stripe signs the raw bytes, so verify against the raw request body. An event older than the 5-minute tolerance also fails.',
      },
    ],
  },
  {
    slug: 'stripe-subscription-webhooks-access-sync',
    title: 'Keep app access in sync with Stripe subscriptions',
    summary:
      'Out-of-order subscription webhooks can lock out paying customers. A per-subscription row with an event-time guard, replayed in all 120 delivery orders.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: "Why did a Stripe webhook cancel a paying customer's access?",
        answer:
          "An old subscription's cancellation arrived after the new subscription's events, and the handler stored one status per customer. In our replay, that handler gave the wrong final access in 48 of 120 delivery orders.",
      },
      {
        question: 'How do I handle out-of-order Stripe subscription events?',
        answer:
          'Keep one row per subscription and ignore an event whose created time is older than the last one you applied, for example with an upsert guarded on event_created. That gave the right answer in all 120 orders.',
      },
      {
        question: 'Which Stripe subscription statuses should get access?',
        answer:
          "Usually active and trialing, and past_due if you allow a grace period while Stripe retries. Stripe's docs say to revoke access for unpaid. incomplete, incomplete_expired, canceled and paused get none.",
      },
      {
        question: 'Should I refetch the subscription from Stripe in the webhook?',
        answer:
          'It is the simplest way to avoid ordering problems and ties between events in the same second: retrieve the subscription and store what Stripe says now. It costs one API call per event.',
      },
    ],
  },
  {
    slug: 'langgraph-postgres-checkpointer-resume',
    title: 'Resume a LangGraph run after a restart with Postgres',
    summary:
      'Use PostgresSaver and a stable thread_id to resume LangGraph runs after a crash or deploy. What resumed, what ran twice, and how it behaved through PgBouncer.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I resume a LangGraph run after a restart?',
        answer:
          'Compile the graph with PostgresSaver, and after the restart call it with the same thread_id: Command(resume=...) for a run waiting at an interrupt, or None for a run that was cut off. get_state shows which it is.',
      },
      {
        question: 'Why did a LangGraph node run twice after a crash?',
        answer:
          'LangGraph saves a checkpoint after each node, so a node killed mid-way runs again from its first line. In our test, draft started twice while plan ran once. Keep side effects inside a node idempotent.',
      },
      {
        question: 'Why are my LangGraph checkpoints lost on restart?',
        answer:
          'InMemorySaver (or MemorySaver) keeps checkpoints in the process, so a restart loses them. Use a persistent checkpointer such as PostgresSaver, and pass the same thread_id when you resume.',
      },
      {
        question: 'Does PostgresSaver work through PgBouncer?',
        answer:
          "In our test, yes: setup, start, resume and three concurrent threads all worked through PgBouncer 1.26.1 in transaction mode. from_conn_string turns off psycopg's automatic prepared statements.",
      },
    ],
  },
  {
    slug: 'langgraph-streaming-fastapi-reconnect',
    title: 'LangGraph streaming in FastAPI that survives a reconnect',
    summary:
      'Streaming a LangGraph run inside the response restarts it on reconnect. Run it as a task, log events to a Redis stream and replay with Last-Event-ID.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'Why does my LangGraph run restart when the client reconnects?',
        answer:
          "The run streams inside the response, so a dropped connection cancels it, and the client's retry starts a new run. In our test plan and search ran twice.",
      },
      {
        question: 'How do I resume a LangGraph stream after a disconnect?',
        answer:
          "Start the run as its own task, write each event to a Redis stream, and serve events from an SSE endpoint that sets each event's id. On reconnect the browser sends Last-Event-ID and the endpoint replays what was missed.",
      },
      {
        question: 'How fast is the replay after reconnecting?',
        answer:
          'In our test the first missed event arrived in a median of 4 ms after reconnecting, and every node ran once across 5 repeats.',
      },
      {
        question: 'Does the run survive a server restart?',
        answer:
          'Not on its own: a run kept as an asyncio task lives only as long as its process. The events stay in Redis, but to continue the run itself, save state with a checkpointer such as PostgresSaver.',
      },
    ],
  },
  {
    slug: 'mcp-elicitation-example',
    title: 'MCP elicitation example with InputRequiredResult',
    summary:
      'Ask the user for input from an MCP tool on the 2026-07-28 protocol: return InputRequiredResult, verify requestState, and keep the retry from booking twice.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How does elicitation work in MCP 2026-07-28?',
        answer:
          "The tool returns an InputRequiredResult naming what it needs. The client asks the user and calls the same tool again with the answers in inputResponses and the server's requestState echoed back.",
      },
      {
        question: 'Why does ctx.elicit fail on a new MCP connection?',
        answer:
          'Server-initiated elicitation/create requests were removed in the 2026-07-28 protocol. FastMCP raised: elicitation via server-initiated requests is unavailable on 2026-07-28 connections. Return an InputRequiredResult instead.',
      },
      {
        question: 'Why do I get Invalid or expired requestState?',
        answer:
          'The state was changed, expired (600 seconds by default in the MCP Python SDK), or sealed by another process. Without a shared key, FastMCP makes one per process, so a retry after a restart failed in our test.',
      },
      {
        question: 'Can I ask for an API key with MCP elicitation?',
        answer:
          'Not with form mode. The specification says servers must not use form mode for passwords, API keys, access tokens or payment credentials, and must use URL mode for those.',
      },
    ],
  },
  {
    slug: 'mcp-server-rate-limit-expensive-tools',
    title: 'Rate-limit expensive MCP tools, not every request',
    summary:
      'A request-level limiter refuses tools/list and light calls along with costly tools. A per-tool budget in FastMCP middleware, tested against it.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'How do I rate-limit one tool in an MCP server?',
        answer:
          'Charge a cost per tool call in an on_call_tool middleware, keyed on the authenticated user, and leave discovery and light tools free. Refuse with a tool error that says when to retry.',
      },
      {
        question: 'Why is request-level rate limiting a problem for MCP?',
        answer:
          'Every MCP message is a request, so tools/list and light lookups spend the same budget as expensive tools. In our test the client reported failures for 5 calls the server had already run, because its follow-up tools/list requests were refused.',
      },
      {
        question: 'Should a rate-limited MCP tool return an error or a result?',
        answer:
          'A tool result with isError set. The specification reports tool execution errors in the result so the model can act on them, for example wait or use a lighter tool.',
      },
      {
        question: 'Can an edge rate limit see which MCP tool is called?',
        answer:
          'Not usually. Every call is a POST to one endpoint with the tool name inside the JSON-RPC body. Use the edge for a coarse cap per user and keep per-tool budgets in the server.',
      },
    ],
  },
  {
    slug: 'error-loading-asgi-app',
    title: "Error loading ASGI app: fix Uvicorn's import string",
    summary:
      'Uvicorn could not import your app from the module:attribute string. What each of its three messages means and how to fix the path, name or directory.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does Error loading ASGI app mean?',
        answer:
          'Uvicorn could not turn the import string, such as main:app, into an application. The rest of the message says whether the module, the attribute or the string format was wrong.',
      },
      {
        question: 'How do I fix Could not import module main?',
        answer:
          'Run Uvicorn from the directory that contains main.py, or pass --app-dir with the directory that does. For a src layout, use uvicorn api.main:app --app-dir src.',
      },
      {
        question: 'Why does Uvicorn show a ModuleNotFoundError traceback instead?',
        answer:
          "Uvicorn prints the short message only when the module you named is missing. When another module is missing, such as a package your code imports, it re-raises Python's error.",
      },
      {
        question: 'How do I run an app factory with Uvicorn?',
        answer:
          'Pass the factory function and the --factory flag, for example uvicorn main:create_app --factory.',
      },
    ],
  },
  {
    slug: 'eaddrinuse-address-already-in-use',
    title: 'EADDRINUSE: address already in use in Node.js, and the fix',
    summary:
      'listen EADDRINUSE means another socket holds the port. Find the process with lsof, ss or netstat, and stop duplicate listen() calls and stale dev servers.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does EADDRINUSE mean?',
        answer:
          'Your server tried to bind to a port that another socket already holds, so listen() failed. Node emits it as an error event and exits if nothing handles it.',
      },
      {
        question: 'How do I find what is using a port?',
        answer:
          "Run lsof -nP -iTCP:3000 -sTCP:LISTEN on macOS or Linux, ss -ltnp 'sport = :3000' on Linux, or netstat -ano with findstr :3000 on Windows.",
      },
      {
        question: 'Why do I get EADDRINUSE on port 5000 on a Mac?',
        answer:
          'The AirPlay Receiver in Control Center listens on port 5000. Turn it off in System Settings or use another port.',
      },
      {
        question: 'How do I stop EADDRINUSE in tests?',
        answer:
          'Export the app without calling listen() and let the test client bind its own port, or listen on port 0 and read the chosen port from server.address().',
      },
    ],
  },
  {
    slug: 'no-open-ports-detected',
    title: 'No open ports detected on Render: causes and fixes',
    summary:
      'Render found nothing listening on your web service. Bind to 0.0.0.0 on PORT, open the port before slow startup work, or run the process as a worker.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does No open ports detected mean on Render?',
        answer:
          'Render scanned the web service and found no port bound before its scan timed out, so the deploy failed.',
      },
      {
        question: 'Which port does Render expect?',
        answer:
          'The port in the PORT environment variable, 10000 by default, on host 0.0.0.0. Render can usually detect another bound port.',
      },
      {
        question: 'Why does my app work locally but fail on Render?',
        answer:
          "Most dev servers bind to localhost, which only accepts connections from the same machine. Render's port scan and proxy connect from outside, so bind to 0.0.0.0.",
      },
      {
        question: "What if my service doesn't serve HTTP?",
        answer:
          "Run it as a background worker instead of a web service, so Render doesn't expect a port.",
      },
    ],
  },
  {
    slug: 'expected-response-code-220-empty-response',
    title: 'Expected response code 220 but got an empty response (SMTP)',
    summary:
      'Your mailer connected but no SMTP greeting arrived. Match port 465 or 587 to the TLS mode, and check provider limits and blocked outbound mail ports.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does Expected response code 220 but got an empty response mean?',
        answer:
          'The mail library opened a connection to the SMTP server but read nothing where the 220 greeting should be. The connection closed, the TLS mode is wrong, or something in between intercepted it.',
      },
      {
        question: 'Which TLS setting goes with port 465 and port 587?',
        answer:
          'Port 465 uses TLS from the first byte (smtps, or ssl in older Laravel). Port 587 starts in plain text and upgrades with STARTTLS (smtp, or tls in older Laravel).',
      },
      {
        question: 'Why does Symfony Mailer say got empty code?',
        answer:
          'It is the same failure. Symfony Mailer, used by Laravel 9 and later, words it as Expected response code "220" but got empty code.',
      },
      {
        question: 'Can I send mail over SMTP from Gregale?',
        answer:
          "Port 25 and 2525 are closed on every plan. Ports 465 and 587 reach only destinations on the app's egress allowlist, so most apps use their provider's HTTP API.",
      },
    ],
  },
  {
    slug: 'ehostunreach-no-route-to-host',
    title: 'EHOSTUNREACH: no route to host, and how to fix it',
    summary:
      'EHOSTUNREACH means the system found no way to the host: a firewall rejected the connection, the host is down on your network, or no route exists.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does EHOSTUNREACH mean?',
        answer:
          "The operating system reported that the destination host can't be reached: a router or firewall sent back an ICMP host unreachable or prohibited message, the host didn't answer ARP, or the route marks it unreachable.",
      },
      {
        question: 'Why do I get No route to host when ping works?',
        answer:
          'A firewall on the target is probably rejecting the port with icmp-host-prohibited or icmp-admin-prohibited, which the client sees as EHOSTUNREACH.',
      },
      {
        question: 'How is EHOSTUNREACH different from ECONNREFUSED and ETIMEDOUT?',
        answer:
          'ECONNREFUSED means the host answered and the port is closed. ETIMEDOUT means nothing answered. EHOSTUNREACH means the host itself was reported unreachable.',
      },
      {
        question: 'Can an app on Gregale connect to a private 10.x address?',
        answer:
          "No. Gregale refuses outbound connections to private ranges, link-local and metadata addresses. Use the service's public TLS endpoint, or call other Gregale apps by name.",
      },
    ],
  },
  {
    slug: 'current-transaction-is-aborted',
    title: 'current transaction is aborted: fix PostgreSQL error 25P02',
    summary:
      'A statement earlier in the transaction failed, so PostgreSQL ignores every command until rollback. Find the first error, then roll back or use a savepoint.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does current transaction is aborted mean?',
        answer:
          'An earlier statement in the same transaction failed. PostgreSQL ignores every further command until the transaction ends, and COMMIT then rolls back.',
      },
      {
        question: 'How do I find the real error?',
        answer:
          'Look for the first error in that transaction, in the server log or in an exception your code caught and ignored. The aborted error is SQLSTATE 25P02; the first error has its own code.',
      },
      {
        question: 'How do I continue a transaction after an expected error?',
        answer:
          'Set a savepoint before the statement and ROLLBACK TO SAVEPOINT when it fails. For duplicate keys, INSERT ... ON CONFLICT avoids the error.',
      },
      {
        question: 'What is idle in transaction (aborted)?',
        answer:
          "A session whose transaction failed and whose client hasn't rolled back yet. It keeps its connection and any locks until the client ends the transaction.",
      },
    ],
  },
  {
    slug: 'postgres-idle-in-transaction',
    title: 'Postgres idle in transaction: find it, fix it, time it out',
    summary:
      'An idle in transaction session holds locks and a connection while the app does other work. Find it in pg_stat_activity and set a timeout for it.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does idle in transaction mean in PostgreSQL?',
        answer:
          'The session opened a transaction, ran at least one statement and is waiting for the client. The transaction stays open and keeps its locks.',
      },
      {
        question: 'How do I find idle in transaction sessions?',
        answer:
          "Query pg_stat_activity for state LIKE 'idle in transaction%' and sort by xact_start. pg_blocking_pids shows which of them block other sessions.",
      },
      {
        question: 'How do I stop sessions staying idle in transaction?',
        answer:
          'Keep slow work such as HTTP calls outside transactions, end every error path with a rollback, and set idle_in_transaction_session_timeout.',
      },
      {
        question: 'Does idle_in_transaction_session_timeout end only the transaction?',
        answer:
          'No. PostgreSQL closes the whole connection with FATAL: terminating connection due to idle-in-transaction timeout, so the client sees a connection error on its next query.',
      },
    ],
  },
  {
    slug: 'prepared-statement-already-exists',
    title: 'prepared statement already exists: PgBouncer and Prisma fix',
    summary:
      "Transaction pooling moved a named prepared statement onto another client's connection. Enable PgBouncer prepared statement support or turn them off.",
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Why do I get prepared statement s0 already exists?',
        answer:
          'Your app uses a pooler in transaction mode, and two clients prepared a statement with the same name on one shared server connection.',
      },
      {
        question: 'How do I fix it with PgBouncer?',
        answer:
          'On PgBouncer 1.21 or later, set max_prepared_statements above zero; 1.24 and later default to 200. Run 1.26.2 or later, which fixes CVE-2026-145683 and CVE-2026-145681.',
      },
      {
        question: 'Do I still need pgbouncer=true in Prisma?',
        answer:
          'Only with Prisma 6 on PgBouncer below 1.21. Prisma recommends leaving it off on 1.21 and later with max_prepared_statements above zero.',
      },
      {
        question: 'Does max_prepared_statements fix SQL PREPARE and EXECUTE?',
        answer:
          'No. PgBouncer only tracks protocol-level prepared statements from drivers. SQL-level PREPARE, EXECUTE and DEALLOCATE go straight to PostgreSQL.',
      },
      {
        question: 'Why does Django .iterator() fail behind PgBouncer?',
        answer:
          'It opens a server-side cursor, which belongs to one server connection. max_prepared_statements does not track cursors, so set DISABLE_SERVER_SIDE_CURSORS to True.',
      },
    ],
  },
  {
    slug: 'prisma-p2024-connection-pool-timeout',
    title: 'Prisma P2024: connection pool timeout, causes and fixes',
    summary:
      "Every connection in Prisma's pool stayed busy past the pool timeout. Size the pool per instance, shorten transactions and budget for rolling deploys.",
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does Prisma error P2024 mean?',
        answer:
          "A query waited longer than the pool timeout for a free connection, because every connection in that Prisma Client's pool was busy. The message shows the timeout and connection limit in use.",
      },
      {
        question: "Why don't I see P2024 on Prisma 7?",
        answer:
          "Prisma 7 uses driver adapters by default, so the driver's pool handles waiting. With @prisma/adapter-pg, requests queue with no timeout unless you set connectionTimeoutMillis, and then fail with timeout exceeded when trying to connect.",
      },
      {
        question: "What are Prisma 6's default pool settings?",
        answer:
          'connection_limit defaults to the number of physical CPUs times two plus one, and pool_timeout to 10 seconds. Set both as parameters on the connection URL.',
      },
      {
        question: 'Why does P2024 appear during deployments?',
        answer:
          'During a rolling deploy, old and new instances run at once, each with its own pool, so the database briefly sees up to twice the connections. Count peak instances when you size pools.',
      },
    ],
  },
  {
    slug: 'prisma-p1017-server-has-closed-the-connection',
    title: 'Prisma P1017: Server has closed the connection, and the fix',
    summary:
      'The pooled connection Prisma used was already closed by a restart, a timeout or a load balancer. Retire idle connections sooner and retry safely.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What causes Prisma P1017?',
        answer:
          'The database connection was closed before Prisma used it: the server restarted or failed over, a timeout or an admin ended the session, or a load balancer or NAT dropped the idle TCP connection.',
      },
      {
        question: 'What does Prisma 7 show instead of P1017?',
        answer:
          "With a driver adapter you get the driver's error. In our test with @prisma/adapter-pg, a terminated connection raised P2039 with PostgreSQL code 57P01, terminating connection due to administrator command.",
      },
      {
        question: 'How do I stop P1017 errors?',
        answer:
          'Close idle connections before anything on the network does: set max_idle_connection_lifetime on Prisma 6, or idleTimeoutMillis on Prisma 7, below the shortest idle timeout on the path.',
      },
      {
        question: 'Is it safe to retry after P1017?',
        answer:
          'Retry reads. A write may or may not have reached the database, so make it idempotent first, for example with a unique key and INSERT ... ON CONFLICT DO NOTHING.',
      },
    ],
  },
  {
    slug: 'postgres-duplicate-key-violates-unique-constraint',
    title: 'duplicate key value violates unique constraint in Postgres',
    summary:
      'PostgreSQL error 23505: an insert hit an existing key. Reset a sequence left behind by an import, or make replayed writes idempotent with ON CONFLICT.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does duplicate key value violates unique constraint mean?',
        answer:
          'An INSERT or UPDATE tried to store a value that a primary key or unique index already holds. The DETAIL line names the key and the value, and the SQLSTATE is 23505.',
      },
      {
        question: 'Why does a normal insert fail on the id column after an import?',
        answer:
          "The import wrote explicit ids without moving the sequence, so the next generated id already exists. Run setval(pg_get_serial_sequence('table', 'id'), max(id)) to move it past the highest id.",
      },
      {
        question: 'Why does ON CONFLICT still raise a duplicate key error?',
        answer:
          'ON CONFLICT with a target only handles conflicts on that index. If another unique column collides, PostgreSQL raises the error. Target the colliding column, or leave the target out.',
      },
      {
        question: 'Why are there gaps in my ids after errors?',
        answer:
          'PostgreSQL never gives back a sequence value, even when the insert that took it fails or its transaction rolls back. Gaps are normal.',
      },
    ],
  },
  {
    slug: 'canceling-statement-due-to-conflict-with-recovery',
    title: 'canceling statement due to conflict with recovery (Postgres)',
    summary:
      "A read replica cancelled a query so it could keep replaying the primary's changes. Retry, raise max_standby_streaming_delay or use hot_standby_feedback.",
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does canceling statement due to conflict with recovery mean?',
        answer:
          "A query on a hot standby was cancelled because replaying the primary's changes needed to remove rows or take a lock the query still needed, and the query had held up replay past max_standby_streaming_delay.",
      },
      {
        question: 'What is the default max_standby_streaming_delay?',
        answer:
          '30 seconds. It is the total time the replica may spend applying WAL it has received before it cancels conflicting queries, not a per-query timeout.',
      },
      {
        question: 'Does hot_standby_feedback stop these errors?',
        answer:
          'It stops conflicts from VACUUM removing rows a replica query can still see, because the primary keeps those rows. The cost is bloat on the primary while long replica queries run.',
      },
      {
        question: 'Can I just retry the cancelled query?',
        answer:
          "Yes. PostgreSQL's docs say a cancelled query may well succeed if you run it again in a new transaction, since the conflict depends on what was being replayed at the time.",
      },
    ],
  },
  {
    slug: 'postgres-create-index-concurrently',
    title: 'Postgres CREATE INDEX CONCURRENTLY: locks, failures, retries',
    summary:
      "Build an index without blocking writes. Why it can't run in a transaction, what waits on old snapshots, and how to clear an INVALID index.",
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'Does CREATE INDEX block writes in PostgreSQL?',
        answer:
          'Yes. A plain CREATE INDEX blocks inserts, updates and deletes on the table until it finishes. In our test on 3 million rows, an insert waited 10.4 seconds during a 10.5-second build.',
      },
      {
        question: 'Why does CREATE INDEX CONCURRENTLY fail inside a transaction block?',
        answer:
          "PostgreSQL doesn't allow it in a transaction block. Turn off your migration tool's transaction for that migration, as Rails's disable_ddl_transaction! and Alembic's autocommit_block do.",
      },
      {
        question: 'How do I fix an INVALID index after a failed concurrent build?',
        answer:
          "Drop it with DROP INDEX CONCURRENTLY and build it again, or rebuild it with REINDEX INDEX CONCURRENTLY. Don't rely on IF NOT EXISTS, which skips the build and keeps the invalid index.",
      },
      {
        question: 'Why is CREATE INDEX CONCURRENTLY stuck?',
        answer:
          "It waits for transactions that might still see the table's old state, including ones on other tables. pg_stat_progress_create_index shows the phase, such as waiting for old snapshots.",
      },
    ],
  },
  {
    slug: 'alembic-multiple-heads',
    title: 'Alembic multiple heads: merge revisions and fix upgrade head',
    summary:
      'Two migrations share a parent, so alembic upgrade head fails. Merge the heads with alembic merge, and catch forks in CI before they reach a deploy.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does Multiple head revisions are present mean in Alembic?',
        answer:
          "Two revisions have the same down_revision, so the history has two ends. Alembic can't tell which one head means, so upgrade head and revision both fail.",
      },
      {
        question: 'How do I fix multiple heads in Alembic?',
        answer:
          'Run alembic merge -m "merge" heads, which writes a revision whose down_revision lists both heads, then commit it. alembic heads should show one head afterward.',
      },
      {
        question: 'Should I use alembic upgrade heads instead?',
        answer:
          'Only for a deliberate multi-branch setup. It applies both branches but leaves two heads, so the next revision and upgrade head still fail.',
      },
      {
        question: 'How do I stop multiple heads reaching production?',
        answer:
          'Fail CI when alembic heads prints more than one line, for example with test "$(alembic heads | wc -l)" -eq 1.',
      },
    ],
  },
  {
    slug: '415-unsupported-media-type',
    title: '415 Unsupported Media Type: what it means and how to fix it',
    summary:
      "The server refused the body's Content-Type, charset or encoding. Send Content-Type: application/json, keep multipart boundaries, and check what the API accepts.",
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does 415 Unsupported Media Type mean?',
        answer:
          "The server won't process the request body in the format it was sent: the Content-Type isn't accepted, or its charset or Content-Encoding can't be decoded.",
      },
      {
        question: 'Why does curl -d get a 415 from a JSON API?',
        answer:
          'curl -d sends Content-Type: application/x-www-form-urlencoded unless you set the header. Add -H "Content-Type: application/json", or use --json in curl 7.82 and later.',
      },
      {
        question: 'Why does FastAPI return 422 instead of 415?',
        answer:
          'FastAPI validates the body against your model and reports the wrong format as a validation failure. In our test, text/plain got 422 model_attributes_type from FastAPI and 415 from Flask.',
      },
      {
        question: 'What is the difference between 415 and 422?',
        answer:
          "415 means the body's format isn't accepted at all. 422 means the format is fine but the values fail validation.",
      },
    ],
  },
  {
    slug: '421-misdirected-request',
    title: '421 Misdirected Request: what it means and how to fix it',
    summary:
      'The TLS connection and the Host header point at different sites. Fix the SNI your proxy sends, or the TLS settings that differ between the two sites.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-19',
    faq: [
      {
        question: 'What does 421 Misdirected Request mean?',
        answer:
          "The request arrived on a connection the server won't use for that hostname, usually because the TLS handshake chose a different site than the Host header names.",
      },
      {
        question: 'Why does nginx proxy_pass get 421 from an Apache backend?',
        answer:
          'nginx sends no SNI to HTTPS backends unless proxy_ssl_server_name is on, so Apache picks its default site and rejects a Host header for another one. Set proxy_ssl_server_name on and proxy_ssl_name $host.',
      },
      {
        question: 'Can a client retry a 421?',
        answer:
          'Yes. RFC 9110 lets a client retry a 421 over a different connection, whether or not the method is idempotent.',
      },
      {
        question: 'What is SSLVHostSNIPolicy in Apache?',
        answer:
          'A directive added in Apache 2.4.66 that sets how strictly Apache compares the site chosen by SNI with the site named by Host. The default, secure, answers 421 when certificates, ciphers, protocols or client-certificate settings differ.',
      },
    ],
  },
  {
    slug: '504-gateway-timeout',
    title: '504 Gateway Timeout: what it means and how to fix it',
    summary:
      'A 504 means a proxy, load balancer or CDN gave up waiting for your app. Find the hop that timed out, its limit, and how to fix or raise it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-20',
    faq: [
      {
        question: 'What does 504 Gateway Timeout mean?',
        answer:
          'A server in front of the app, such as a proxy, load balancer or CDN, waited for the app to respond and gave up when its time limit ran out. The app may still be working on the request.',
      },
      {
        question: 'What is the difference between a 502 and a 504?',
        answer:
          'A 502 means the proxy got no valid response: the app crashed, refused the connection or sent a broken reply. A 504 means the proxy waited and the app took longer than the proxy’s limit.',
      },
      {
        question: 'What is the difference between Cloudflare 504 and 524?',
        answer:
          'A Cloudflare 524 means Cloudflare reached your server but got no HTTP response within 125 seconds. A Cloudflare 502 or 504 means it couldn’t reach your server, or your server itself returned that status.',
      },
      {
        question: 'How do I fix a 504 in nginx?',
        answer:
          'Find why the upstream is slow first. If the request really needs longer, raise proxy_read_timeout, or fastcgi_read_timeout for PHP-FPM; both default to 60 seconds between two reads. Keep any proxy in front of nginx on a longer limit.',
      },
      {
        question: 'Does a 504 stop the request on the server?',
        answer:
          'Usually not. The proxy stops waiting, but the app can finish the work after the client got the 504. Make writes that clients may retry idempotent, and move long work to a background job.',
      },
      {
        question: 'Is a 504 error my fault as a visitor?',
        answer:
          'No. A 504 comes from the site’s servers, not your browser or connection. Reloading later may work; if it keeps happening, the site’s owner has to fix the slow request or raise the limit.',
      },
    ],
  },
  {
    slug: 'cloudflare-workers-free-tier-limits',
    title:
      'Cloudflare Workers free tier limits: 100,000 requests a day, 10 ms of CPU, and what happens past them',
    summary:
      'Workers Free allows 100,000 requests a day and 10 ms of CPU per request. What fits in that, the error at each limit, and what the $5 Paid plan adds.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Is Cloudflare Workers free?',
        answer:
          'Yes. Workers Free allows 100,000 requests a day, 10 ms of CPU time per request and 128 MB of memory per isolate, and static asset requests are free and unlimited. Workers Paid starts at $5 a month.',
      },
      {
        question: 'What happens when a Worker goes over 100,000 requests a day?',
        answer:
          'It returns Error 1027 until the limit resets at midnight UTC. A route can be set to fail open instead, so requests bypass the Worker as if none were configured.',
      },
      {
        question: 'Does waiting on fetch count toward the 10 ms CPU limit?',
        answer:
          'No. CPU time counts only the time your code is running. Waiting on fetch(), KV reads or database queries doesn’t count, so a Worker that mostly waits can run far longer than 10 ms of wall-clock time.',
      },
      {
        question: 'How much does Cloudflare Workers Paid cost?',
        answer:
          '$5 a month, including 10 million requests and 30 million CPU milliseconds. Past that, requests cost $0.30 per million and CPU time $0.02 per million milliseconds, with no egress charges.',
      },
    ],
  },
  {
    slug: 'can-vercel-run-python-go-docker',
    title: 'Can Vercel run Python, Go or Docker? Yes, with these limits',
    summary:
      'Vercel runs FastAPI, Flask, Django, Go servers and, in beta, any Dockerfile. The limits they share, what a container costs on Hobby, and when to host elsewhere.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Can Vercel run Python?',
        answer:
          'Yes. The Python runtime runs ASGI and WSGI apps such as FastAPI, Flask and Django as Vercel Functions, on Python 3.12 (the default), 3.13 or 3.14, with a 500 MB bundle limit.',
      },
      {
        question: 'Does Vercel support Docker?',
        answer:
          'Yes, in beta on every plan. The Container runtime builds a root Dockerfile or Containerfile, pushes it to Vercel Container Registry and runs it as a Vercel Function with the same limits: on Hobby, 2 GB of memory and 300 seconds per request.',
      },
      {
        question: 'Can Vercel run a Go backend?',
        answer:
          'Yes. The Go runtime, in beta, runs a net/http server, including chi or gin, that listens on $PORT, from a root go.mod and main.go.',
      },
      {
        question: 'Does Vercel support WebSockets?',
        answer:
          'Yes, on every plan. A connection stays on one function instance and closes when the function reaches its maximum duration, so clients should reconnect.',
      },
    ],
  },
  {
    slug: 'can-netlify-host-a-backend',
    title: 'Can Netlify host a backend? Node.js yes; Python, PHP and Docker no',
    summary:
      'Netlify runs TypeScript, JavaScript and Go functions and, in Early Access, a Node.js server. What each allows, and where a Python or PHP backend goes instead.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Can Netlify host a backend?',
        answer:
          'Yes for Node.js. Netlify Server, in Early Access, runs a long-lived Express, Fastify, Hono or Koa server with WebSockets, and Netlify Functions run TypeScript, JavaScript or Go endpoints. It doesn’t run Python, PHP or Docker images.',
      },
      {
        question: 'Can Netlify run Python?',
        answer:
          'Not when a request comes in. Python is in Netlify’s build image for building sites, but functions run TypeScript, JavaScript or Go and Netlify Server runs Node.js, so a Flask, Django or FastAPI backend needs another host.',
      },
      {
        question: 'Can Netlify host PHP?',
        answer:
          'Only during the build. PHP 7.4 to 8.3 is in the build image, but nothing runs PHP when a request comes in, so Laravel or WordPress need another host.',
      },
      {
        question: 'Does Netlify have a database?',
        answer:
          'Yes. Netlify Database is managed Postgres on the credit-based plans, billed by compute at 10 credits per unit. Storage is free for now.',
      },
    ],
  },
  {
    slug: 'where-to-host-spring-boot',
    title: 'Where to host a Spring Boot app in 2026, and how long it takes to cold start',
    summary:
      'Spring Boot on Heroku, Render, Railway, Fly.io, Cloud Run, Lambda, Azure, Koyeb and Gregale, with a measured 4.3 s cold boot against an 87 ms snapshot restore.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Where can I host a Spring Boot app?',
        answer:
          'Heroku, Railway and Koyeb build it from your Maven or Gradle project. Render, Fly.io, Google Cloud Run, Azure Container Apps and Gregale run it from a Docker image, and AWS Lambda runs it through AWS’s Serverless Java Container wrapper.',
      },
      {
        question: 'How long does a Spring Boot cold start take?',
        answer:
          'In our test a minimal Spring Boot 4 API on Java 21 took 4.3 to 4.4 seconds from a fresh boot to its first passing readiness check, and Spring itself logged a 3.2-second start. Restoring the same app from a snapshot took 87 to 99 ms.',
      },
      {
        question: 'How do I avoid Spring Boot cold starts?',
        answer:
          'Resume from a snapshot, as Gregale, Lambda SnapStart and Fly.io’s suspend mode do; keep an instance running, as Heroku Basic, Render Starter or an always-on Fly.io Machine does; or start faster with Cloud Run’s startup CPU boost and class data sharing.',
      },
      {
        question: 'Can I host Spring Boot for free?',
        answer:
          'Render Free runs it from a Docker image with 512 MB, but it spins down after 15 idle minutes and takes about a minute to wake. Koyeb’s Free Instance has 512 MB and 0.1 vCPU, and Railway Free gives $5 of usage a month. Gregale Free’s 256 MB fits a minimal API; most apps need Hobby’s 512 MB at $10 a month.',
      },
      {
        question: 'Is Azure Spring Apps being retired?',
        answer:
          'Yes. Every plan entered a three-year retirement period on March 17, 2025 and retires on March 31, 2028, and the Basic and Standard plans take no new customers. Microsoft recommends Azure Container Apps or AKS instead.',
      },
    ],
  },
  {
    slug: 'free-fastapi-hosting',
    title: 'Free FastAPI hosting in 2026: where to host a FastAPI app for $0',
    summary:
      'Free FastAPI hosting on Render, Vercel, Koyeb, Railway, Cloud Run, Fly.io, Oracle, Gregale and PythonAnywhere’s beta: what each gives and how fast it wakes.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Where can I host a FastAPI app for free?',
        answer:
          'Render, Vercel, Koyeb, Railway, Google Cloud Run, Fly.io, Oracle Cloud and Gregale all have a free option that runs FastAPI, and PythonAnywhere runs it on beta ASGI hosting. They differ in what happens while nobody visits: Render takes about a minute to wake after 15 idle minutes, Koyeb wakes in 1 to 5 seconds after an idle hour, and Gregale parks the app after a minute and wakes it in about 0.2 seconds.',
      },
      {
        question: 'Does PythonAnywhere host FastAPI for free?',
        answer:
          'Only on its ASGI hosting, which is in beta and set up with the pa command-line tool. PythonAnywhere hasn’t settled its price, and a free account reaches only allowlisted sites.',
      },
      {
        question: 'Does Render’s free tier work for FastAPI?',
        answer:
          'Yes, with a wait: Render spins a free web service down after 15 minutes without inbound traffic, and the next request takes about a minute to wake it. A workspace gets 750 free instance hours a month, and local files are lost at every spin-down.',
      },
      {
        question: 'Can I host FastAPI on Vercel for free?',
        answer:
          'Yes, as a Python function on the Hobby plan, which includes 4 hours of Active CPU and 1 million invocations a month. A request can run for up to 300 seconds, and the file system is read-only apart from /tmp.',
      },
      {
        question: 'Is there free FastAPI hosting that never sleeps?',
        answer:
          'Oracle Cloud’s Always Free VMs run all the time if you set up uvicorn, a reverse proxy and TLS yourself, and Fly.io’s $5 monthly credit, with a card, covers a 256 MB Machine running all month.',
      },
    ],
  },
  {
    slug: 'free-flask-hosting',
    title: 'Free Flask hosting in 2026: where to host a Flask app for $0',
    summary:
      'Free Flask hosting on PythonAnywhere, Render, Vercel, Koyeb, Railway, Cloud Run, Fly.io, Oracle and Gregale: what each gives and how fast a sleeping app wakes.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Where can I host a Flask app for free?',
        answer:
          'PythonAnywhere, Render, Vercel, Koyeb, Railway, Google Cloud Run, Fly.io, Oracle Cloud and Gregale all have a free option that runs Flask. They differ in what happens while nobody visits: PythonAnywhere keeps the app loaded but expires it after a month, Render takes about a minute to wake after 15 idle minutes, and Gregale parks it after a minute and wakes it in about half a second.',
      },
      {
        question: 'Is PythonAnywhere free for Flask?',
        answer:
          'Yes. The free Beginner plan runs one web app at your-username.pythonanywhere.com with one worker. It expires after a month, it can reach only allowlisted sites, and a custom domain needs a paid plan.',
      },
      {
        question: 'Does Render’s free tier work for Flask?',
        answer:
          'Yes, with a wait: Render spins a free web service down after 15 minutes without inbound traffic, and the next request takes about a minute to wake it. A workspace gets 750 free instance hours a month, and local files are lost at every spin-down.',
      },
      {
        question: 'Can I host Flask on Vercel for free?',
        answer:
          'Yes, as a Python function on the Hobby plan, which includes 4 hours of Active CPU and 1 million invocations a month. A request can run for up to 300 seconds, and the file system is read-only apart from /tmp.',
      },
      {
        question: 'Is there free Flask hosting that never sleeps?',
        answer:
          'PythonAnywhere keeps a free web app loaded, but it expires after a month. Oracle Cloud’s Always Free VMs run all the time if you set up the server yourself, and Fly.io’s $5 monthly credit, with a card, covers a 256 MB Machine running all month.',
      },
    ],
  },
  {
    slug: 'free-docker-container-hosting',
    title: 'Free and cheap Docker hosting on 9 platforms',
    summary:
      'Compare free Docker hosting by RAM, image limits and sleep rules. See what 100 hours of compute costs on Cloud Run and Gregale, plus Railway’s paid minimum.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'Where can I host a Docker container for free?',
        answer:
          'Render, Google Cloud Run, Azure Container Apps, Vercel, Railway, Fly.io, Oracle Cloud and Gregale can run a container for $0 within their limits. New Koyeb accounts need a paid subscription to use the Free Instance. Check your image size, RAM and how long the service can sleep between requests.',
      },
      {
        question: 'How much does cheap Docker hosting cost after the free tier?',
        answer:
          'For a container with 1 vCPU and 512 MiB in us-central1, 100 billable hours on Cloud Run cost $4.32 with the full monthly request-based free tier available and fewer than 2 million requests. Railway Hobby starts at $5 a month and Gregale Hobby at $10. Network and storage charges can add to those totals.',
      },
      {
        question: 'Is Render free for Docker?',
        answer:
          'Yes. A free Render web service can build from a Dockerfile or pull a prebuilt image from a registry, with 512 MB and 750 instance hours a month per workspace. It spins down after 15 minutes without inbound traffic, and the next request takes about a minute to wake it.',
      },
      {
        question: 'Can I run a Docker Space on Hugging Face for free?',
        answer:
          'Not any more. The CPU Basic hardware still has no hourly cost, but creating a Docker or Gradio Space needs a paid plan: PRO, at $9 a month, for a personal account. Static Spaces stay free.',
      },
      {
        question: 'Is Google Cloud Run free for containers?',
        answer:
          'Up to its free tier: 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month. Sign-up needs a card, and usage past the free tier is billed. Azure Container Apps has the same monthly free grant per subscription.',
      },
      {
        question: 'Is there free Docker hosting that never sleeps?',
        answer:
          'Oracle Cloud’s Always Free VMs run all the time if you install Docker, a reverse proxy and TLS yourself, and Fly.io’s $5 monthly credit, with a card, covers a 256 MB Machine running all month.',
      },
    ],
  },
  {
    slug: 'pythonanywhere-free-tier-fastapi-always-on',
    title: 'PythonAnywhere free tier in 2026: FastAPI, always-on tasks and what runs 24/7',
    summary:
      'PythonAnywhere’s free plan runs one Flask or Django app that expires after a month. FastAPI hosting is in beta, and always-on tasks need the $10 plan.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Does PythonAnywhere support FastAPI?',
        answer:
          'Only on its ASGI hosting, which is in beta: you create the site with the pa command-line tool and a uvicorn command, it has no static file mappings, and PythonAnywhere hasn’t settled its price. Regular PythonAnywhere web apps are WSGI, for Flask, Django and Bottle.',
      },
      {
        question: 'Is PythonAnywhere’s free tier 24/7?',
        answer:
          'The free web app stays loaded between requests, with one worker, but it expires after a month. A process that must run all the time, such as a polling bot or a queue worker, needs an always-on task, and those are only on paid plans.',
      },
      {
        question: 'Does PythonAnywhere support WebSockets?',
        answer:
          'PythonAnywhere documents WebSockets only for Flask-SocketIO, on the same beta hosting as its ASGI sites.',
      },
      {
        question: 'Can I run scheduled tasks on PythonAnywhere for free?',
        answer:
          'Not on an account created since January 15, 2026 (January 8 on the EU system). Older free accounts keep one daily task that can run for up to two hours. The $10 Developer plan has 20 hourly or daily tasks.',
      },
      {
        question: 'What is a free alternative to PythonAnywhere for FastAPI?',
        answer:
          'Gregale’s Free plan runs a FastAPI app deployed from source, with 256 MB, 20 GB-RAM-hours a month and requests up to 30 seconds, and its plans page sets no expiry. The app parks when idle; in our test a parked FastAPI app sent its first byte 184 to 210 ms after a request reached it. Render Free also runs FastAPI, but it spins down after 15 minutes idle and takes about a minute to wake.',
      },
    ],
  },
  {
    slug: 'free-telegram-bot-hosting-24-7',
    title: 'Free Telegram bot hosting 24/7: which free plans keep a bot online',
    summary:
      'A webhook bot runs free on many hosts because Telegram wakes it per message. A polling bot needs a process running all month: which free plans give you one.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can I host a Telegram bot for free 24/7?',
        answer:
          'Yes, if it receives updates by webhook: Telegram sends each message to the bot’s HTTPS URL, so the bot only runs while it answers, and free plans that sleep or scale to zero still answer every message. A polling bot needs a process running all the time, which Fly.io’s Free plan and Oracle Cloud’s Always Free VMs give you.',
      },
      {
        question: 'Why does my Telegram bot stop working on a free host?',
        answer:
          'It probably polls with getUpdates or run_polling(). Polling needs a process that keeps asking Telegram for updates, and free plans that stop idle apps stop it too. Switch to a webhook, and Telegram’s request wakes the bot.',
      },
      {
        question: 'Can I run a Telegram bot on GitHub Actions?',
        answer:
          'No. A job on a GitHub-hosted runner stops after 6 hours, and GitHub’s terms rule out using hosted runners for anything unrelated to the repository’s software.',
      },
      {
        question: 'Does PythonAnywhere’s free plan run a Telegram bot?',
        answer:
          'A webhook bot, yes: run it as the free web app, and api.telegram.org is on the free allowlist. A polling bot, no: always-on tasks are for paid accounts, and consoles are restarted from time to time.',
      },
    ],
  },
  {
    slug: 'free-discord-bot-hosting-24-7',
    title: 'Free Discord bot hosting 24/7: slash commands vs. Gateway',
    summary:
      'Host slash commands on a free HTTP endpoint or price a persistent Gateway worker. Compare nine hosts and check wake times on 256 MB and 512 MB.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Can I host a Discord slash-command bot for free without an always-on server?',
        answer:
          'Yes. Set an Interactions Endpoint URL so Discord sends each command over HTTPS. Gregale Free includes one 256 MB HTTP app and 20 GB-RAM-hours a month. Check that the first reply or deferral reaches Discord within 3 seconds, even after idle.',
      },
      {
        question: 'When does a Discord bot need a Gateway worker?',
        answer:
          'Watching channel messages, member joins or voice activity requires a persistent Gateway connection. Slash commands and buttons can use an HTTP endpoint. You can handle commands over HTTP while a separate Gateway connection listens for other events.',
      },
      {
        question: 'Can I host a Discord bot for free 24/7?',
        answer:
          'A command endpoint can stay available while sleeping between requests. A Gateway worker runs all month. Gregale Free supports HTTP only. A 256 MB worker uses about 185.63 GB-RAM-hours in 30 days and fits the $10 Hobby plan if there is no other usage. A small worker may fit the free allowances on Railway or Fly.io.',
      },
      {
        question: 'Was the Discord wake test on Gregale Free?',
        answer:
          'The November 28 starter ran at 256 MB, the Free memory size. Its account plan was not recorded. The first byte of a PONG took 161 ms after parking and 1.3 seconds without a snapshot. On December 4 a separate 512 MB test recorded 164 to 197 ms to first byte inside Gregale for four requests and 0.62 to 0.74 seconds end to end from a laptop for nine requests. Neither measured delivery to Discord.',
      },
      {
        question: 'Why does my Discord bot say “The application did not respond”?',
        answer:
          'Check whether the first response reached Discord within 3 seconds. A wake, a slow handler or a network delay can use up that time. For slow slash commands, send a deferred response within that deadline and complete the reply within 15 minutes.',
      },
      {
        question: 'Can I run a discord.js or discord.py bot on Vercel or Cloudflare Workers?',
        answer:
          'An HTTP function or Worker can handle slash commands through an Interactions Endpoint URL. If your library opens a Gateway WebSocket, it needs a persistent process. On Vercel, a Daemon uses provisioned memory even while waiting for events.',
      },
      {
        question: 'Does Railway’s free plan keep a Discord bot online?',
        answer:
          'A small Gateway bot, yes. Railway puts a free service to sleep after 5 to 10 minutes without outbound traffic, and the bot’s Gateway connection is outbound traffic. The $5 a month covers 500 MB of memory or 0.25 vCPU running all month, and when it runs out the bot stops until the next billing cycle.',
      },
      {
        question: 'Can I run a Discord bot on GitHub Actions?',
        answer:
          'No. A job on a GitHub-hosted runner stops after 6 hours, and GitHub’s terms rule out using hosted runners for anything unrelated to the repository’s software.',
      },
    ],
  },
  {
    slug: 'host-whatsapp-bot-cloud-api-webhook',
    title: 'How to host a WhatsApp bot for free with the Cloud API webhook',
    summary:
      'A WhatsApp Cloud API bot is a webhook, so it runs only while it answers. The code, the signature check, and what Meta charges per message since October 2026.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'Can I host a WhatsApp bot for free?',
        answer:
          'Yes. A bot on Meta’s WhatsApp Cloud API is a webhook: Meta sends each message to its HTTPS URL, so it fits a free plan that scales to zero. Meta charges for the messages, though: each business phone number gets 1,000 free service messages a month, then pays per message.',
      },
      {
        question: 'Is whatsapp-web.js or Baileys allowed?',
        answer:
          'No. Neither is affiliated with WhatsApp, the whatsapp-web.js README says WhatsApp does not allow bots or unofficial clients, and the number can be blocked. They also keep a connection open, so the bot has to run all the time.',
      },
      {
        question: 'How do I verify the WhatsApp webhook?',
        answer:
          'When you save the callback URL, Meta sends a GET with hub.mode, hub.verify_token and hub.challenge. If the token matches yours, answer 200 with the challenge. Then check the X-Hub-Signature-256 header, an HMAC-SHA256 of the body keyed with your app secret, on every POST.',
      },
      {
        question: 'Why does the webhook have no phone number for some users?',
        answer:
          'WhatsApp is rolling out usernames, and a user who adopts one can hide their phone number. Every message carries a business-scoped user ID in from_user_id; reply to it with recipient instead of to.',
      },
    ],
  },
  {
    slug: 'which-hosting-platforms-scale-to-zero',
    title:
      'Which hosting platforms scale to zero? Cloud Run, Azure, Fly.io, Railway, Render, App Runner and more',
    summary:
      'Cloud Run, Azure Container Apps, Fly.io, Koyeb and Modal scale to zero; Render Free and Heroku Eco sleep. Compare idle timeouts and the next request.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Does Google Cloud Run scale to zero?',
        answer:
          'Yes. Minimum instances default to 0, so a service with no requests scales to zero. Cloud Run may keep an idle instance for up to 15 minutes, but with request-based billing, the default, you pay only while requests are in flight, plus startup and shutdown.',
      },
      {
        question: 'Does AWS App Runner scale to zero?',
        answer:
          'No. A service always keeps at least its minimum number of provisioned instances and pays for their memory. App Runner is also closed to new customers; AWS points them to Amazon ECS Express Mode.',
      },
      {
        question: 'Does Railway scale to zero?',
        answer:
          'Yes. Enable Serverless and redeploy the service. Railway checks outbound activity periodically. An eligible service typically sleeps after 5 to 10 minutes of outbound silence. The next request wakes it.',
      },
      {
        question: 'Does Render scale to zero?',
        answer:
          'Only Free web services: they spin down after 15 minutes without inbound traffic and take about a minute to start again. Paid instances never spin down.',
      },
      {
        question: 'Does DigitalOcean App Platform scale to zero?',
        answer:
          'In a private preview you request from DigitalOcean. Web services sleep after an inactivity period from 10 minutes to 24 hours and are billed at 10% of the standard price while asleep.',
      },
    ],
  },
  {
    slug: 'does-render-free-tier-sleep',
    title: 'Does Render sleep? Free-tier spin-down, how long the wake takes, and how to avoid it',
    summary:
      'Render spins down a Free web service after 15 minutes idle, and it takes about a minute to wake. What that breaks, and how to keep it awake.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-02',
    faq: [
      {
        question: 'Does Render’s free tier sleep?',
        answer:
          'Yes. Render spins down a Free web service after 15 minutes without inbound traffic. The next HTTP request or new WebSocket connection spins it back up, which takes about a minute.',
      },
      {
        question: 'How do I stop my Render app from sleeping?',
        answer:
          'Move the service to a paid instance, which does not spin down; the cheapest is $7 a month for 512 MB. A ping every 10 to 14 minutes also keeps one Free service awake, but it spends the workspace’s 750 free instance hours.',
      },
      {
        question: 'How many free hours does Render give?',
        answer:
          '750 Free instance hours per workspace per month. A spun-down service does not use them. If you use them all, Render suspends every Free web service in the workspace until the next month.',
      },
      {
        question: 'Is there a host that scales to zero without a one-minute wake?',
        answer:
          'Gregale parks idle apps as memory snapshots and restores them on the next request. In our test, restores took 50 to 83 ms and a client saw the first answer in about half a second.',
      },
    ],
  },
  {
    slug: 'fix-n8n-cloud-webhook-timeout-524',
    title: 'How to fix n8n Cloud webhook timeout (524) for long-running jobs',
    summary:
      'Keep n8n Cloud, return a 202 with a job ID, and poll for a slow Python job rather than waiting on the original webhook request.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-16',
    faq: [
      {
        question: 'Why does my n8n Cloud webhook return 524?',
        answer:
          'n8n documents a 100-second response limit for incoming Cloud webhooks. Return a job ID promptly and let the caller check for the result separately.',
      },
      {
        question: 'Does this guide host n8n on Gregale?',
        answer:
          'No. Keep the n8n workflow in n8n Cloud. Gregale runs only the separate FastAPI job service and worker.',
      },
      {
        question: 'How does the caller know a long-running job failed?',
        answer:
          'The status endpoint returns failed with a short error, which is final like succeeded. While a job is pending it returns a 5-second poll hint, so callers neither poll forever nor every second.',
      },
    ],
  },
  {
    slug: 'n8n-cloud-python-libraries-fastapi',
    title: 'Use Python libraries in n8n Cloud with a FastAPI endpoint',
    summary:
      'Run pypdf behind an authenticated FastAPI endpoint, pass a binary PDF from an n8n Cloud workflow, and verify the page order.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'Can I import pypdf inside the n8n Cloud Python Code node?',
        answer:
          'No. Deploy the Python operation as an HTTPS service and call it with an HTTP Request node.',
      },
      {
        question: 'Which API key goes in n8n?',
        answer:
          'Use the dedicated demo app key in an n8n Header Auth credential, not a Gregale account token.',
      },
    ],
  },
  {
    slug: 'lovable-python-backend-fastapi',
    title: 'How to add a Python backend to a Lovable app without leaving Supabase',
    summary:
      'Connect a Lovable frontend to FastAPI on Gregale, keep Supabase Auth and Postgres, and verify private PDF downloads with two test users.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Can a Lovable app use FastAPI as its Python backend?',
        answer:
          'Yes. The Lovable frontend can call a separate HTTPS FastAPI service while keeping its existing Supabase Auth and Postgres.',
      },
      {
        question: 'Do I need to move users or data out of Supabase?',
        answer:
          'No. If your Lovable app uses a Supabase project you control, the browser can send the current Supabase access token to FastAPI, which reads through the Data API under that user’s permissions.',
      },
    ],
  },
  {
    slug: 'cloudflare-worker-proxy-fastapi',
    title: 'Proxy one Cloudflare Worker route to a FastAPI backend',
    summary:
      'Keep your Cloudflare Worker and public URL. Send one path to FastAPI on Gregale and verify the PDF response and origin authentication.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'Can a Cloudflare Worker call a FastAPI backend?',
        answer:
          'Yes. A Worker can fetch an HTTPS FastAPI origin for one route and keep handling all other paths itself.',
      },
      {
        question: 'Does the browser need CORS for this setup?',
        answer:
          'Not if it calls the Worker on the same origin. The Worker-to-FastAPI request runs server-side.',
      },
    ],
  },
  {
    slug: 'fastapi-pr-preview-supabase-branch',
    title: 'Connect a FastAPI pull-request preview to its own Supabase branch',
    summary:
      'Test database changes on an isolated Supabase branch, explicitly bind the FastAPI preview, and verify that misrouted writes are rejected.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'Can a FastAPI pull-request preview use its own Supabase branch?',
        answer:
          'Yes. Bind the PR number to the Supabase branch project ref and publishable key, and verify that the database matches that PR before writing.',
      },
      {
        question: 'Does Gregale automatically pair previews with Supabase branches?',
        answer:
          'This example uses an explicit PR-to-branch mapping. It does not provision or pair hosted Supabase branches automatically.',
      },
    ],
  },
  {
    slug: 'host-python-fastapi-with-supabase',
    title: 'Host a Python FastAPI API with Supabase Auth and Postgres',
    summary:
      'Keep Supabase Auth and data. Deploy Python separately, use the existing user access token, and verify row-level isolation with two test users.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Do I need to move my Supabase database?',
        answer:
          'No. This example queries the Supabase Data API over HTTPS using the signed-in user’s access token.',
      },
      {
        question: 'Should the FastAPI service use a Supabase service role key?',
        answer:
          'No. Use the project publishable key and the user access token so row-level security can enforce the user’s permissions.',
      },
    ],
  },
  {
    slug: CANARY_SLUG,
    title: 'Canary deploys that roll back a bad release automatically',
    summary:
      'Every production release on Gregale goes to 1% of traffic first, moves up in stages on clean evidence, and rolls back on its own on 5xx errors, crash loops or a latency regression.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-22',
    faq: [
      {
        question:
          'Is there a hosting platform that automatically rolls back a bad deploy when it starts throwing errors?',
        answer:
          'Yes. On Gregale every production release is a canary by default (progressive rollouts are in beta): it gets 1% of requests first, then 10%, 50% and 100%, and moves up only while it is as healthy as the version it replaces. If it returns more 5xx errors, crash-loops or gets slower, Gregale rolls it back on its own. Any HTTP app deployed with `gregale deploy` gets this with no code changes.',
      },
      {
        question: 'Do I need to change my app to get canary deploys on Gregale?',
        answer:
          'No. Any HTTP app deployed with `gregale deploy` gets them. For better signal on a quiet app, name up to three cheap, read-only probe paths that answer without a login.',
      },
      {
        question: 'What happens to users who hit the new version before a rollback?',
        answer:
          'The new version keeps serving until the previous one is ready again, so there is no window with nothing serving. A Gregale-Version-Key keeps the user in a cohort at a fixed split. It does not keep an aborted candidate serving after rollback.',
      },
      {
        question: 'Can I turn it off for an urgent hotfix?',
        answer:
          'Yes: `gregale deploy --rollout immediate` for one deploy, or `gregale app my-api --release-policy immediate` for every deploy. `--rollback-on-5xx=false` turns off the automatic rollback.',
      },
      {
        question: 'What about database migrations?',
        answer:
          'Rolling back code does not undo a migration. Rolling back to the release that was serving when the migration ran needs nothing extra. A rollback that would put older code on a newer schema is refused unless you acknowledge it, and automatic rollbacks never cross a migration: they keep the current release serving and tell you. On paid plans you can restore managed Postgres to a second before the migration, as a new database next to the live one.',
      },
      {
        question: 'Does it work with GitHub pushes and Terraform?',
        answer:
          'Yes. Production releases from the GitHub App, `gregale project apply`, the API and Terraform use the same safe rollout.',
      },
    ],
  },
  {
    slug: MICROVM_SLUG,
    title: 'A microVM for every app',
    summary:
      'Gregale runs every app instance in its own Firecracker microVM, with its own kernel, network namespace, memory limit and jailed process. Your existing Dockerfile works unchanged.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-11-24',
    faq: [
      {
        question: 'Does a VM per app make Gregale slow to start?',
        answer:
          'No. Firecracker microVMs boot in a fraction of a second, and an app that has been idle wakes from a memory snapshot of its running process rather than booting from scratch.',
      },
      {
        question: 'Is a microVM the same as a dedicated server?',
        answer:
          'No. Many microVMs share one physical host, but each has its own kernel, memory limit and jailed process, and the hypervisor keeps them apart. It is the isolation model AWS uses for Lambda and Fargate.',
      },
      {
        question: 'If I run several containers together, do they each get a VM?',
        answer:
          'Each deployed app gets its own microVM. Containers you run together as companions inside one deployment (in preview) have separate filesystems and resource limits but share that deployment’s guest kernel, so put workloads that must not trust each other in separate deployments.',
      },
      {
        question: 'Can I run privileged containers or Docker-in-Docker?',
        answer:
          'No. Privileged mode, host devices, host networking and the Docker socket are not supported. Builds run in their own short-lived microVMs, not on a shared Docker daemon.',
      },
      {
        question: 'Does isolation replace my own security work?',
        answer:
          'No. Gregale isolates workloads and filters network egress; you still own application authorization, dependency hygiene and data classification.',
      },
      {
        question: 'Which platforms give containers VM-level isolation at near-native performance?',
        answer:
          'Platforms built on Firecracker microVMs. Gregale runs every app instance in one by default, Fly.io runs each Machine in one, and AWS Lambda and Fargate use them under the hood. Google Cloud Run’s second-generation environment is also a microVM. Heroku, Render and Railway run services in containers.',
      },
    ],
  },
  {
    slug: 'docker-compose-pr-preview-environments',
    title: 'Docker Compose preview environments for every pull request',
    summary:
      'Set up GitHub PR previews for a Docker Compose API and its private service, then verify each preview gets the right data without calling production.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I create Docker Compose preview environments for GitHub pull requests?',
        answer:
          'Deploy the Compose project, connect its repository through the Gregale GitHub App, bind the API workload to the target branch, and open a pull request from a branch in that repository. Declare callable dependencies with depends_on so they join the preview.',
      },
      {
        question:
          'Can a Docker Compose PR preview call the production version of a private service?',
        answer:
          'Gregale first looks for the target preview in the same account, project, and PR. With the project preview service policy set to deny, a missing preview dependency cannot fall back to its production service.',
      },
      {
        question: 'Does closing a pull request immediately remove its Gregale preview?',
        answer:
          'No. Gregale marks the preview closed and allows it to serve during the documented 24-hour grace period before teardown. Other PR previews are separate.',
      },
    ],
  },
  {
    slug: 'preview-environments',
    title: 'Preview environments for every pull request',
    summary:
      'Gregale gives eligible pull requests their own live copy of the app, including same-repository PRs into an unbound feature branch. No CI workflow required.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Do I need a CI workflow for Gregale preview environments?',
        answer:
          'No. Connect the repository through the Gregale GitHub App and eligible same-repository pull requests get a preview at `pr-<number>-<app>.gregale.app`, with a status comment and a `gregale-preview` check on the pull request.',
      },
      {
        question: 'Can Gregale preview a stacked pull request that targets another feature branch?',
        answer:
          'Yes. An eligible same-repository PR gets a preview using the target branch binding if one exists, or the production app binding otherwise. Check the reported commit again after a PR is retargeted.',
      },
      {
        question: 'Do previews get production secrets or databases?',
        answer:
          "No. Production environment values are not copied into previews, and managed database and storage credentials are never given to them. Set test values in the production app's `pr-preview` scope instead.",
      },
      {
        question: 'Do previews work for pull requests from forks?',
        answer:
          'No. Pull requests from forks are skipped for security, so untrusted code from a fork never reaches a Gregale build. The `gregale-preview` check says the preview was skipped.',
      },
      {
        question: 'How long does a preview live?',
        answer:
          'Until 24 hours after the pull request closes, or until its time to live runs out: 7 days by default, settable from 1 hour to 30 days. Reopening the pull request within those 24 hours brings it back.',
      },
      {
        question: 'How can I get a separate database for every pull request?',
        answer:
          'Previews don’t get a database of their own automatically, and they never get production database credentials. Give previews a test database URL in the pr-preview scope. To test a migration against a copy of real data, branch the managed PostgreSQL database with a time limit, for example gregale postgres branch orders pr-42 --ttl 2h; the branch deletes itself when the time is up.',
      },
    ],
  },
  {
    slug: 'what-is-an-mcp-server',
    title: 'What is an MCP server? How MCP works, with examples',
    summary:
      'An MCP server gives Claude, ChatGPT, Cursor and other AI apps tools and data over the Model Context Protocol. How it works, local vs remote, and 2026 changes.',
    publishedOn: '2026-12-07',
    updatedOn: '2026-12-07',
    faq: [
      {
        question: 'What is an MCP server?',
        answer:
          'A program that gives AI applications such as Claude, ChatGPT, Cursor and VS Code tools to call, data to read and prompts to use, through the Model Context Protocol. The application connects to the server, lists what it offers, and lets the model call its tools.',
      },
      {
        question: 'What does MCP stand for?',
        answer:
          'Model Context Protocol: an open protocol, released by Anthropic in November 2024 and now part of the Agentic AI Foundation under the Linux Foundation, for connecting AI applications to tools and data.',
      },
      {
        question: 'Is an MCP server the same as an API?',
        answer:
          'No. An MCP server often wraps an API, but it describes each tool with a JSON Schema in a standard format, so any MCP application can find the tools and call them without integration code written for that API.',
      },
      {
        question: 'Do MCP servers run locally or in the cloud?',
        answer:
          'Either. A local server runs on the user’s machine and talks to the application over stdio. A remote server runs as a web service over Streamable HTTP, usually behind OAuth, so many users and cloud agents can reach it.',
      },
      {
        question: 'What changed in MCP in 2026?',
        answer:
          'The 2026-07-28 specification made MCP stateless: no initialize handshake and no protocol sessions. Every request carries its protocol version, servers implement server/discover, and roots, sampling, logging and the HTTP+SSE transport are deprecated.',
      },
      {
        question: 'Are MCP servers safe to use?',
        answer:
          'Only as safe as the server you connect. The specification treats tools as arbitrary code execution: applications must ask before running a tool, and a tool’s description is untrusted unless the server is. Connect servers you trust, and give remote servers only the access they need.',
      },
    ],
  },
  {
    slug: 'what-is-a-webhook',
    title: 'What is a webhook? How webhooks work, with examples',
    summary:
      'A webhook is an HTTP request an app sends to your URL when something happens. How webhooks work, how to verify them, and how Stripe, GitHub and Shopify retry.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is a webhook in simple terms?',
        answer:
          'A webhook is a message one application sends to another when something happens, as an HTTP request to a URL you registered. Instead of asking over and over whether anything changed, your app is told.',
      },
      {
        question: 'What is the difference between a webhook and an API?',
        answer:
          'With an API, your code calls the other service when it wants something. With a webhook, the other service calls your endpoint when an event happens. The endpoint is itself a small API that the sender calls.',
      },
      {
        question: 'Is a webhook a GET or a POST request?',
        answer:
          'Almost always a POST with a JSON body that describes the event. The sender’s documentation says which method, content type and headers it uses.',
      },
      {
        question: 'How do I secure a webhook endpoint?',
        answer:
          'Verify the signature on every request: usually an HMAC-SHA256 of the raw body, keyed with a secret you share with the sender, compared in constant time. Reject old timestamps, use HTTPS, and trust nothing in the body until it checks out.',
      },
      {
        question: 'What happens if my webhook endpoint is down?',
        answer:
          'It depends on the sender. Stripe retries for up to three days in live mode, Shopify up to eight times over four hours, and GitHub doesn’t retry on its own but lets you redeliver deliveries from the past 3 days.',
      },
      {
        question: 'How do I test a webhook?',
        answer:
          'Point the sender at a webhook tester URL, trigger an event and read the request. Gregale’s free webhook tester shows the headers and body and copies the request as a curl command to replay against your local server.',
      },
    ],
  },
  {
    slug: 'env-file',
    title: 'What is a .env file? Format, loading and keeping secrets safe',
    summary:
      'A .env file holds KEY=value environment variables. How the format works, how Node.js, Python, Docker Compose, Vite and Next.js load it, and what not to commit.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What is a .env file?',
        answer:
          'A plain-text file of KEY=value lines that a library or tool loads into environment variables, so configuration and secrets stay out of the code.',
      },
      {
        question: 'Should I commit my .env file to Git?',
        answer:
          'No. Add .env to .gitignore and commit a .env.example with placeholder values. Rotate any secret that was ever committed, because Git history keeps it.',
      },
      {
        question: 'Does Node.js read .env files without dotenv?',
        answer:
          'Yes, from Node.js 20.6: node --env-file=.env app.js. From 20.12, process.loadEnvFile() loads it from code. Variables already set in the environment win.',
      },
      {
        question: 'Does Docker Compose pass .env variables into the container?',
        answer:
          'Not by itself. A .env beside compose.yaml fills ${VAR} references in the Compose file; the env_file or environment keys put variables inside the container.',
      },
      {
        question: 'Are VITE_ and NEXT_PUBLIC_ variables secret?',
        answer:
          'No. Vite and Next.js copy them into the JavaScript sent to every browser, so they must never hold secrets.',
      },
      {
        question: 'How do I use a .env file in production?',
        answer:
          'Set the values in the hosting platform’s environment variables or secret store instead of shipping the file. Render and Railway can import a .env file’s contents.',
      },
    ],
  },
  {
    slug: 'what-is-paas',
    title: 'What is PaaS? Platform as a service explained, with examples',
    summary:
      'PaaS (platform as a service) runs your app without you managing servers or operating systems. How it compares with IaaS, SaaS and serverless, with examples.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is PaaS in simple terms?',
        answer:
          'PaaS is a cloud service that runs your application for you. You provide the code or a container image; the provider handles the servers, operating system, networking, scaling and deploys.',
      },
      {
        question: 'What is the difference between IaaS and PaaS?',
        answer:
          'With IaaS you rent virtual machines and manage the operating system, runtime, scaling and deploys yourself. With PaaS you hand over an application and the provider runs everything under it.',
      },
      {
        question: 'What is the difference between PaaS and SaaS?',
        answer:
          'A PaaS runs software you build. SaaS is finished software you use, such as Gmail or Slack, where you manage only your settings and data.',
      },
      {
        question: 'Is serverless the same as PaaS?',
        answer:
          'Not quite. Serverless functions run single functions per request and bill per execution, while a PaaS runs a whole long-lived application. Some platforms, such as Cloud Run and Gregale, run whole apps but stop billing when they are idle.',
      },
      {
        question: 'What are examples of PaaS?',
        answer:
          'Heroku, Render, Railway, Fly.io, Google App Engine, AWS Elastic Beanstalk, Azure App Service and Gregale. Dokku and Coolify are open-source PaaS software you run on your own server.',
      },
      {
        question: 'Is AWS a PaaS?',
        answer:
          'AWS is a cloud provider that offers every model: EC2 is IaaS, Elastic Beanstalk is a PaaS, and Lambda runs serverless functions.',
      },
    ],
  },
  {
    slug: 'mcp-server-hosting',
    title: 'MCP server hosting compared across 8 platforms',
    summary:
      'Compare eight remote MCP hosts by OAuth, timeouts and cost. See how per-tool access works in a starter, a Worker and a gateway, with a two-user test.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-15',
    faq: [
      {
        question: 'Where should I host a remote MCP server?',
        answer:
          'On a platform that serves Streamable HTTP over HTTPS, lets you require OAuth access tokens, and allows long tool calls. Gregale does all three and checks each new version as an MCP client before it takes traffic. Cloudflare Workers, Vercel, Google Cloud Run, Azure Functions, AWS Bedrock AgentCore Runtime, Fly.io and Render also document hosting remote MCP servers.',
      },
      {
        question: 'What is MCP server hosting?',
        answer:
          'Running an MCP server as a web service that clients reach over HTTPS with the Streamable HTTP transport, instead of as a local process the client starts over stdio. The host gives the server a URL and TLS, and you add a way to check access tokens and enough request time for long tool calls.',
      },
      {
        question: 'Can I host a stdio MCP server remotely?',
        answer:
          'Not as it is: a stdio server is a local process. Wrap it in a gateway that serves Streamable HTTP, such as supergateway, as Fly.io’s guide shows, or move the server to Streamable HTTP. Google Cloud Run, for example, does not support stdio servers.',
      },
      {
        question: 'Can an MCP server scale to zero on Gregale?',
        answer:
          'Yes. When nobody calls the server, Gregale parks it and stops billing; the next call wakes it. The first call after a park takes longer, and the calls after it run at normal speed.',
      },
      {
        question: 'Where do I enforce per-tool permissions for a remote MCP server?',
        answer:
          'Gregale’s starters read required scopes from the server configuration. On Cloudflare Workers, you can register tools per user or check permissions in a handler. Prefect FastMCP Gateway applies policy in front of existing servers. Test both tool discovery and direct calls with a restricted user.',
      },
      {
        question: 'Can I give different users access to different MCP tools?',
        answer:
          'Yes. Gregale’s starters can require OAuth scopes per tool. The server filters tools/list for each caller and checks permissions again on tools/call. In our local test, a reader could call greet but got HTTP 403 for add. A caller with both math scopes could call both.',
      },
      {
        question: 'What if a new MCP release cannot list its tools?',
        answer:
          'Gregale checks discovery before sending traffic to the new version. If tools/list fails, the previous version keeps serving. A first deployment has no previous version to fall back on. To detect a valid list with a missing tool, compare it with a reviewed catalog.',
      },
      {
        question: 'How do I keep an MCP server private?',
        answer:
          "Create it with `--auth external-oauth` and your provider's issuer and JWKS URL. The server then accepts only JWT access tokens from that issuer with the required scopes, and each tool can require scopes of its own.",
      },
    ],
  },
  {
    slug: MCP_COST_SLUG,
    title:
      'How much does it cost to host an MCP server? Cloudflare, Vercel, Cloud Run, Fly.io and Render compared',
    summary:
      'What a remote MCP server costs a month at 100, 1,000 and 10,000 tool calls a day on Cloudflare Workers, Vercel, Cloud Run, Fly.io, Render and Gregale, with measured cold starts.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'How much does it cost to host an MCP server?',
        answer:
          'Up to 10,000 tool calls a day, $0 to $10 a month on the common platforms. Cloudflare Workers Free, Vercel Hobby and Render Free fit it in a free tier, the Google Cloud Run free tier covers all but $1.44 of it at most, Fly.io costs $2.19 a month for a 256 MB Machine, Render Starter $7 and Gregale Hobby $10 for up to 5 apps. Long tool calls and open streams change the bill more than the price list does.',
      },
      {
        question: 'Can I host an MCP server for free?',
        answer:
          'Yes, within limits. Cloudflare Workers Free allows 100,000 requests a day with 10 ms of CPU each, Vercel Hobby 1 million invocations a month, and Cloud Run 180,000 free vCPU-seconds a month. Render Free spins the server down after 15 idle minutes, and the next call waits about a minute. On Gregale, MCP hosting starts on Hobby at $10 a month.',
      },
      {
        question: 'Do MCP servers have cold starts?',
        answer:
          'Wherever the server stops between calls, the first call after a quiet spell waits for it to start: about a minute on Render Free, and about 2 seconds or more from a stopped Fly.io Machine. Cloudflare Workers runs isolates rather than VMs. In our test on Gregale, the first answer came about 230 ms later when the server was parked as a snapshot and about 60 ms later after a minute idle; a paused server answered as fast as a running one.',
      },
      {
        question: 'Does an idle MCP server cost money?',
        answer:
          'Not between requests on Cloudflare Workers, Vercel or Cloud Run with request-based billing. Fly.io and Render Free bill until they stop the server, several minutes or 15 minutes after the last call, and Render Starter never stops. Gregale stops billing when the server pauses: in our test each session was billed 2 to 5.4 seconds of a 256 MB instance, depending on the gap between calls and its pause setting.',
      },
    ],
  },
  {
    slug: MCP_MONITORING_SLUG,
    title: 'Monitor an MCP server: readiness checks and tool drift',
    summary:
      'Check that an MCP server initializes and lists the right tools before each deploy and every minute, and catch changed tool descriptions. Tested in production.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do I monitor an MCP server in production?',
        answer:
          'Check the protocol, not just HTTP: initialize, ping and tools/list. On Gregale, gregale mcp readiness --app my-mcp --release DEPLOYMENT_ID runs those checks against a deployment, and a readiness policy with monitor enabled probes the live server every 60 seconds or more. The mcp_readiness_unhealthy alert preset sends failures to a webhook, Slack, PagerDuty or email.',
      },
      {
        question: 'Why is an HTTP health check not enough for an MCP server?',
        answer:
          'A 200 from /healthz only says the process is up. The MCP initialize handshake can still fail, tools/list can be empty, or a tool description can change, and MCP clients break or behave differently while the uptime monitor stays green.',
      },
      {
        question: 'How do I detect a changed MCP tool description?',
        answer:
          'Pin the catalog with gregale mcp server lock, then compare: gregale mcp readiness --baseline gregale-mcp.lock.json fails on any difference, descriptions included. gregale mcp server diff names each change; it marks a removed tool as breaking and a changed description as informational.',
      },
      {
        question: 'Do readiness checks call my MCP tools?',
        answer:
          'No. They initialize the server, ping it and list tools, resources and prompts without calling any tool, so they have no side effects. A tool with a broken handler still passes; test handlers with fixtures or in CI.',
      },
      {
        question: 'Which plans include MCP hosting and monitoring?',
        answer: 'Hobby ($10 a month), Pro and Scale.',
      },
    ],
  },
  {
    slug: 'backend-without-devops',
    title: 'Hosting a startup backend without a DevOps engineer',
    summary:
      'What an ops person usually does (builds, safe releases, backups, TLS, scaling, alerts, cost limits) and how Gregale does it for a small team, with what your team still owns and when another option fits better.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Can a startup run production without a DevOps engineer?',
        answer:
          'Yes, if the platform does the operations work: builds, gradual releases with automatic rollback, database backups, TLS, scaling and alerts. Someone on the team still owns the code, the data model and responding to alerts about the app itself.',
      },
      {
        question: 'Do we need Kubernetes to run a startup backend?',
        answer:
          'Not to start. A managed platform runs your containers without a cluster to operate. Gregale runs each app in its own Firecracker microVM and handles releases, scaling and isolation for you.',
      },
      {
        question: 'What does Gregale not do for us?',
        answer:
          'It does not write your authorization rules, schema migrations or alert responses. It runs in one region, has no durable local disk, and does not support privileged containers or Docker-in-Docker.',
      },
    ],
  },
  {
    slug: FASTAPI_JOBS_SLUG,
    title: 'Where to host a FastAPI app with background jobs and Postgres',
    summary:
      'Which background work belongs in BackgroundTasks, crons, jobs or a worker, a Compose setup that runs the API, the worker and managed Postgres on Gregale, and how Render, Railway, Fly.io and Heroku compare.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-11-25',
    faq: [
      {
        question: 'Where should I host a FastAPI app with background jobs and Postgres?',
        answer:
          'On a platform that runs the API, a worker and managed Postgres together and deploys them as one unit. Gregale does this from a Compose file on Hobby and up, runs migrations before each release and rolls a bad release back on its own (in beta). Render, Railway, Fly.io and Heroku also run a web service, a worker and Postgres side by side.',
      },
      {
        question: 'Do I need Redis for FastAPI background jobs?',
        answer:
          "No. FastAPI's `BackgroundTasks` run short work in the same process, and a Postgres-backed queue such as Procrastinate keeps jobs in the database you already have. Celery, Dramatiq, RQ and ARQ need Redis or another broker; on Gregale, point them at a Redis you run elsewhere, because managed Redis is not generally available yet.",
      },
      {
        question: 'Does a background worker scale to zero on Gregale?',
        answer:
          'No. A worker service runs, and is billed, all the time, as it does on other platforms. The API pauses between requests, crons wake the app on a schedule, and jobs (in beta) run only while they work, so move scheduled or batch work there if the worker would mostly wait.',
      },
    ],
  },
  {
    slug: NODE_WORKER_SLUG,
    title: 'Running a Node.js API and a worker together',
    summary:
      'What makes an API and worker setup reliable, a Compose setup for Gregale that keeps both on one version, and what two small always-on processes cost on Fly.io, Railway, Gregale, DigitalOcean, Render and Heroku.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-11-25',
    faq: [
      {
        question: 'What is the cheapest reliable way to run a Node.js API and a worker?',
        answer:
          'Two small processes from one repository, a queue in a managed database, and releases that keep both on the same version. On raw machine price Fly.io is cheapest, at $2.19 a month per 256 MB Machine. Gregale Hobby is $10 a month for both plus a managed PostgreSQL database, with the API unbilled while idle and automatic rollback (in beta).',
      },
      {
        question: 'Do I need Redis for a Node.js job queue?',
        answer:
          'Only for Redis-based queues such as BullMQ. pg-boss and Graphile Worker keep jobs in Postgres, so the database you already have, and its backups, cover the queue too.',
      },
      {
        question: 'Can the API and the worker deploy together on Gregale?',
        answer:
          "Yes. Describe both in a Compose file and deploy them as one project on Hobby or higher. With `depends_on` and `condition: service_healthy`, the worker's new release waits for the API's and fails with it, so the two never run mixed versions.",
      },
    ],
  },
  {
    slug: CLAUDE_CODE_SLUG,
    title: 'Let Claude Code deploy to production safely, with automatic rollback',
    summary:
      'Let Claude Code open a PR, test a preview and require a person to approve the production job. For direct deploys, configure approval categories on a separate Gregale agent key.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-15',
    faq: [
      {
        question:
          'How can I let Claude Code deploy my app to production without it breaking things?',
        answer:
          'Use Claude Code’s `ask` and `deny` rules, require a human reviewer on the production job and roll out gradually. For direct API calls, give Claude Code a dedicated Gregale agent key with production approvals enabled.',
      },
      {
        question: 'Does Claude Code need my cloud credentials?',
        answer:
          "No. It gets its own Gregale agent key, or connects to Gregale's hosted MCP server (in preview) with OAuth. You never paste your own login or a cloud provider's keys into the session.",
      },
      {
        question: 'What can Claude Code do without asking?',
        answer:
          'It can inspect apps, read logs and request previews within its permissions. Gregale’s initial agent approval policy covers billing only. Enable approval for production changes and deletions explicitly. Check the access grant separately if you connect over MCP.',
      },
      {
        question: 'What if a deploy breaks production?',
        answer:
          'A production release gets 1% of traffic first, then 10%, 50% and 100%, and Gregale stops it when its 5xx rate, latency, crashes or memory get worse (progressive rollouts are in beta). `gregale mcp connection undo` reverses everything else the agent changed.',
      },
      {
        question: 'Does this work with Codex, Cursor or Gemini CLI?',
        answer:
          'Yes. They use the same CLI and agent key, and any MCP client can connect to the hosted MCP server. Gregale has a setup guide for each.',
      },
    ],
  },
  {
    slug: APPROVAL_SLUG,
    title: 'AI agent previews with human approval for production',
    summary:
      'Let a coding agent open a PR, check the Gregale preview against the latest commit and require a human reviewer before GitHub Actions deploys to production.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-14',
    faq: [
      {
        question:
          'How can a coding agent deploy a preview while a human approves any production change?',
        answer:
          'Let the agent open a pull request. Gregale’s GitHub App builds eligible previews. Hand production to GitHub Actions, require a reviewer on the production environment and keep production credentials out of the agent’s reach. Check for other deploy paths, including automatic pushes, tags and manual jobs.',
      },
      {
        question: 'Does a Gregale agent key require approval for production by default?',
        answer:
          'The initial account policy covers billing only. Choose `production` for production changes and `delete` for deletions, or set `--approvals all` when creating the key. Organization requirements also apply.',
      },
      {
        question: 'Why did Gregale skip my coding agent’s preview?',
        answer:
          'Gregale checks the PR author. Bot-authored PRs are disabled by default with `preview_bot_prs` set to `false`. Check the eligibility message on the pull request. Forks are skipped independently.',
      },
      {
        question: 'How can I tell whether the preview runs the latest code?',
        answer:
          'Compare the running preview’s commit with the full PR head SHA. The URL can stay the same between pushes. Use `gregale preview wait` with `--commit` and check that all selected workloads are ready.',
      },
      {
        question: 'Can the agent approve its own request?',
        answer:
          'An API key cannot approve. The connecting member or an organization owner or admin reviews the exact request in a signed-in dashboard session. An approval applies to one retry of that request and expires 30 minutes after the original request.',
      },
      {
        question: 'Does a hosted MCP deploy always produce a review link?',
        answer:
          'No. Choosing Deploy and manage apps on the Connect screen authorizes covered deploys, promotions and checked rollbacks. The organization can still require approval for these operations.',
      },
      {
        question: 'Does a release approval prevent all production traffic before review?',
        answer:
          'A Gregale release approval usually pauses a rollout after its first canary stage, when some users may already see the change. Require a reviewer before the production deploy job starts if no traffic should move before review.',
      },
    ],
  },
  {
    slug: UNDO_SLUG,
    title: 'Undo an AI agent’s bad production deploy, migration and config changes',
    summary:
      'Gregale keeps a 7-day log of every change an AI agent makes and can reverse them with one command: deploys and rollbacks, traffic splits, settings, scaling, variables, and the apps, crons, domains and databases it created or deleted.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'An AI agent messed up my production deploy. How do I undo everything it changed?',
        answer:
          'Roll back the deploy, then reverse the rest from the agent’s activity: variables, scaling, crons, domains, and any migration, with a down migration or a database restore. Most platform rollbacks restore only code and part of the configuration. On Gregale, `gregale mcp connection undo` lists what an agent changed (writes are kept for 7 days) and reverses it after you confirm, and `gregale rollback --restore-databases` also rolls back the managed PostgreSQL database.',
      },
      {
        question: 'Is undo the same as rolling back a deploy?',
        answer:
          'No. A rollback restores code. Undo also puts back the settings, scaling, variables, traffic split, crons, domains and databases the agent changed, created or deleted, newest first.',
      },
      {
        question: "What can't undo reverse?",
        answer:
          "A secret the agent set or removed (Gregale keeps no copy of a replaced secret), an app's first deploy, an individual canary step and a deleted bucket. The plan lists anything it cannot reverse and why before you confirm.",
      },
      {
        question: 'What if someone changed the same thing after the agent did?',
        answer:
          "Undo leaves that resource as it is, so it never overwrites a person's later change. Pass `--force` to undo it anyway.",
      },
      {
        question: 'Can the agent undo its own mistakes?',
        answer:
          "It can plan an undo of its own changes, never another key's, with the MCP tools `gregale_plan_undo` and `gregale_apply_undo`. Applying always waits for your approval.",
      },
      {
        question: 'How long are changes kept?',
        answer: 'Seven days. Each change can be undone once.',
      },
    ],
  },
  {
    slug: BUDGET_SLUG,
    title: 'How to stop an AI coding agent from running up your cloud bill',
    summary:
      'Each AI agent on Gregale has a monthly budget for the always-on capacity it adds. Gregale prices every change before it is made; a change past the budget waits for your approval, with its added monthly cost on the review page.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'How do I stop an AI agent from running up my cloud bill?',
        answer:
          'Limit what its credentials can create, set a budget that acts at a threshold instead of only alerting (on AWS, a budget action can apply a deny IAM policy or SCP, or target EC2 and RDS instances), and review changes that add always-on cost before they run. On Gregale, each agent also has a monthly budget: changes that add always-on cost are priced first, and past the budget they wait for your approval.',
      },
      {
        question: 'What does the agent budget count?',
        answer:
          "The always-on cost the agent's changes keep running: warm instances, services and workers, more RAM on warm instances, and prewarming. Traffic-driven usage is not counted; your account's spend cap still bounds it.",
      },
      {
        question: 'What is the default budget?',
        answer:
          "Half of your plan's default spend cap. You can set a budget per agent, make it unlimited, or go back to the default with `gregale mcp connection budget`.",
      },
      {
        question: 'Does the budget reset every month?',
        answer:
          "No. It holds the total always-on cost the agent's changes keep running, so capacity it added last month still counts. Lowering cost never asks and gives the budget back.",
      },
      {
        question: 'Can the agent check the cost before it asks?',
        answer:
          'Yes. `gregale app <slug> scale --plan`, the MCP tool `gregale_plan_scale`, or the header `Gregale-Agent-Preview: budget` prices a change, shows the budget left and whether a person would be asked, and changes nothing.',
      },
      {
        question: 'Can an organization cap every agent?',
        answer:
          "Yes. `gregale org agent policy set --max-budget` sets a ceiling; the lower of the agent's budget and the ceiling applies.",
      },
    ],
  },
  {
    slug: MCP_OPERATIONS_SLUG,
    title: 'Hosting platforms with an MCP server that deploys, reads logs and rolls back',
    summary:
      "Gregale, Vercel and Dokploy ship official MCP servers whose tools let an AI agent deploy, read logs and roll back. Render, Railway, DigitalOcean, Heroku, Cloud Run and Netlify deploy over MCP but have no rollback tool, and Fly.io's hosted server has no deploy tool. Checked on November 26, 2026.",
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-15',
    faq: [
      {
        question:
          'Which hosting platforms have an MCP server that lets an AI agent deploy, read logs and roll back?',
        answer:
          "Gregale, Vercel and Dokploy, as of November 26, 2026. Render, Railway, DigitalOcean App Platform, Heroku, Google Cloud Run and Netlify can deploy over MCP but their servers have no rollback tool. Fly.io's hosted MCP server manages Machines, volumes and secrets but has no deploy or app-log tool.",
      },
      {
        question: 'Can an AI agent roll back a Render or Railway app over MCP?',
        answer:
          'Not with a tool: neither MCP server has one as of November 26, 2026. Both platforms can roll back from the dashboard, so the agent has to fall back to another route or ask you.',
      },
      {
        question:
          "Does an agent need my approval to deploy or roll back over Gregale's MCP server?",
        answer:
          'It depends on your connection. Choosing Deploy and manage apps authorizes covered deploys, promotions and checked rollbacks at connection time. An organization can still require a review. Choose Inspect only for read access.',
      },
      {
        question: "Can I give an agent read-only access to Gregale's MCP server?",
        answer:
          'Yes. Choose "Inspect only" when you connect, and the agent can list apps and deployments and read logs, metrics and health, but cannot deploy or roll back.',
      },
    ],
  },
  {
    slug: DATABASE_ROLLBACK_SLUG,
    title: 'Database rollback: undo a migration in Rails, Django and 10 more tools',
    summary:
      'Undo a migration in Rails, Django and 10 other tools. Compare app rollbacks and Postgres recovery on Gregale, Heroku, Railway and Render.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-15',
    faq: [
      {
        question: 'How do I undo the last database migration?',
        answer:
          'Run your migration tool’s down command: bin/rails db:rollback in Rails, python manage.py migrate <app> <previous migration> in Django, php artisan migrate:rollback in Laravel, npx sequelize-cli db:migrate:undo in Sequelize, knex migrate:rollback in Knex, alembic downgrade -1 in Alembic. Prisma Migrate has no down command; you generate a down script with prisma migrate diff and run it with prisma db execute.',
      },
      {
        question: 'Does a down migration restore deleted data?',
        answer:
          'No. It changes the schema back, so a dropped column or table can come back, but not the values that were in it. Lost rows come back only from a backup or a point-in-time restore of the database.',
      },
      {
        question: 'How do I roll back a bad database migration in production?',
        answer:
          'If the previous release needs the old data, Gregale can switch the app to that release and a restored copy of one managed PostgreSQL database with `gregale rollback my-api --to v41 --restore-databases`. The restore point is the start of the earliest release command being undone.',
      },
      {
        question: 'Can Heroku, Railway or Render restore Postgres with an app rollback?',
        answer:
          'Their app rollback and database recovery procedures are separate. Restore an eligible database to a new copy, verify it and check the app’s connection. On Gregale, an explicit coordinated rollback can switch the app release and one managed migration database together if the restore point and database quota allow it.',
      },
      {
        question: 'Does rolling back a deploy roll back the database?',
        answer:
          'A plain Gregale rollback leaves the database unchanged. Check whether the old code works with the new schema. To restore a managed PostgreSQL database attached for migrations alongside the code, use `--restore-databases`.',
      },
      {
        question: 'What happens to writes made after the migration?',
        answer:
          'Later writes stay on the original database. In three local PostgreSQL 16.15 runs, the copy recovered the earlier order’s edited note, but the second order existed only on the original. Review later inserts and updates before reconciling the two databases.',
      },
      {
        question: 'Is the app down during the rollback?',
        answer:
          'Briefly. It keeps serving until the restored copy is ready and its credentials are verified, then stops while the app switches: usually under a minute, plus a cold start.',
      },
      {
        question: 'Which plans can do this?',
        answer:
          'Hobby, Pro and Scale include a 7-day restore window. A coordinated rollback needs a free permanent slot within the plan limit of 1 on Hobby, 3 on Pro or 10 on Scale. Only a standalone restore can use the temporary extra slot.',
      },
    ],
  },
  {
    slug: COLD_START_TIMES_SLUG,
    title: 'How long is a cold start? Node.js, Python, Go, Bun and Java measured',
    summary:
      'Compare cold boots, snapshot restores and HTTP response times for five Go, Node.js, Bun, Python and Java apps. Download the measured medians as CSV or JSON.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How long does a cold start take?',
        answer:
          'From under 100 ms to several seconds, depending on the platform and on what your app loads at startup. AWS Lambda puts its cold starts between under 100 ms and over a second. In our test on Gregale, small Go, Node.js, Bun and FastAPI apps booted from scratch in about 1.1 seconds and Spring Boot in 4.2 seconds; restoring the same apps from a memory snapshot took 50 to 83 ms at the median.',
      },
      {
        question: 'Which language has the fastest cold start?',
        answer:
          'Go usually starts fastest, because it runs one static binary. In our test the gap between small Go, Node.js, Bun and FastAPI apps was only 65 ms (1,071 to 1,135 ms), while Spring Boot on Java took 4.2 seconds. What the app loads at startup, its framework and imports, matters more than the language.',
      },
      {
        question: 'How do I avoid cold starts without paying for an always-on instance?',
        answer:
          'Use a platform that restores a snapshot of the started app instead of booting it: Lambda SnapStart for Java, Python and .NET, suspend on Fly.io, Light Sleep on Koyeb (in preview), or Gregale, where parked apps can restore a usable snapshot. An unavailable snapshot can mean a cold boot. Otherwise, load less at startup and connect to databases lazily.',
      },
      {
        question: 'Why is Spring Boot so slow to cold start?',
        answer:
          'The JVM has to start and load classes, and Spring Boot scans and wires its application context before it can serve a request. In our test a one-endpoint Spring Boot 4 app took 4.2 seconds to become ready from scratch, and a request that had to wait for such a boot got its first answer after 7.2 seconds. Restored from a snapshot, the same app was ready in 78 ms.',
      },
    ],
  },
  {
    slug: COLD_START_SLUG,
    title: 'Scale to zero and the first HTTP request after an idle hour',
    summary:
      'See HTTPS time to first byte after 1, 10 and 60 minutes idle. Compare 24 snapshot restores from Canada and Istanbul and download the raw timings.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-15',
    faq: [
      {
        question: 'Will Gregale return an HTTP response in a millisecond after an idle hour?',
        answer:
          'A millisecond describes resuming an app paused in memory. After an idle hour, our Canadian client saw the first byte in 371.1 ms and the next request in 89.1 ms. The platform recorded a 69.3 ms snapshot restore during the first call. DNS took 206.2 ms. This was one pair on the Gregale network with a fresh HTTPS connection per request.',
      },
      {
        question: 'How much did client location change time to first byte?',
        answer:
          'Across 12 snapshot restores per client, median HTTPS time to first byte was 206 ms from a second Gregale app in Canada and 843 ms from a Mac in Istanbul. Immediate follow-ups took 30 ms and 594 ms. Both clients called the same Go app in Quebec. Each sample includes connection setup and network transit.',
      },
      {
        question: 'How do I compare a wake benchmark with the first HTTP response?',
        answer:
          'Check where the timer starts and stops. In the five-runtime study the Go app restored in 50 ms. A client on a new TLS connection saw headers in 460 ms after a restore and 312 ms on an already running app. These are separate medians. Adding the restore time to the client time would count the wait twice.',
      },
      {
        question: 'Which hosts can resume an idle app from saved memory?',
        answer:
          'Gregale can pause an app in memory or restore an app snapshot. Fly.io can suspend and resume eligible Machines. AWS Lambda SnapStart restores initialization state from a published version for supported runtimes. These save state at different points.',
      },
      {
        question: 'How do I avoid cold starts when scaling to zero?',
        answer:
          'A paused app resumes in memory. Once parked, Gregale restores a snapshot of the running process if one is usable. Otherwise it boots the app from scratch.',
      },
      {
        question: 'How fast does a parked app wake?',
        answer:
          "In Gregale's published benchmark, 100 snapshot restores of a 256 MiB app took 95 ms at the median and 138 ms at p95, measured inside the platform. A public request also includes network transit and your app's response time.",
      },
      {
        question: 'Am I billed while the app is idle?',
        answer:
          'Paused, frozen and parked instances incur no compute charges. If pausing is unavailable or the app keeps working in the background, it is billed while running.',
      },
      {
        question: 'Can I keep an instance warm anyway?',
        answer:
          'Yes. On Pro and Scale, `gregale app my-api --min 1` keeps one instance running. You pay for its running time.',
      },
    ],
  },
  {
    slug: 'render-vs-railway-vs-flyio',
    comparison: ['render', 'railway', 'fly'],
    title: 'Render vs Railway vs Fly.io for a production API',
    summary:
      'Render, Railway and Fly.io compared for a production API on price, regions, managed Postgres and releases, with where each one fits and where Gregale fits as a fourth option.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Should I use Render, Railway or Fly.io for a production API?',
        answer:
          'Render for a fixed price per instance and a mature managed Postgres, Railway for several databases in one project paid by usage, and Fly.io for users on several continents and control over each Machine. None of them rolls a release back on its own when its error rate rises; Gregale sends each production release to 1%, 10%, 50% and 100% of traffic and rolls it back automatically on errors (in beta).',
      },
      {
        question: 'Which is cheapest for a small production API: Render, Railway or Fly.io?',
        answer:
          'Fly.io, on raw price: a 512 MB Machine is $3.69 a month and Fly.io Managed Postgres starts at $4 a month in its lowest-priced regions. Render is $13 a month for a Starter instance and the smallest paid Render Postgres. Railway bills by usage against a $5 monthly minimum.',
      },
      {
        question: 'Do Render, Railway and Fly.io roll back a bad release automatically?',
        answer:
          'Not when errors rise after a release goes live. Render and Railway send all traffic to a new version once its health check passes and leave rolling back to you. Fly.io replaces Machines one at a time, and its canary strategy health-checks one new Machine first.',
      },
    ],
  },
  {
    slug: S2Z_PRICING_SLUG,
    comparison: ['fly', 'cloud-run', 'railway', 'koyeb', 'render'],
    title: 'Scale-to-zero pricing in 2026: Fly.io vs Cloud Run vs Railway vs Koyeb vs Render',
    summary:
      'Cloud Run stops billing when a request ends, Gregale about a second later, Koyeb after 5 minutes, Railway 5 to 10, Render Free 15. Three bills worked out.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Which platform is cheapest for an app that scales to zero?',
        answer:
          'For one small API with light traffic, Google Cloud Run usually costs nothing: request-based billing charges only while a request is in flight, and each month 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests are free. A Fly.io Machine or Koyeb nano Instance that never sleeps costs $2 to $3 a month. For several services with steady light traffic, Gregale Hobby covers 5 apps for $10 a month and includes a managed Postgres database.',
      },
      {
        question: 'Why does my scale-to-zero app never stop billing?',
        answer:
          'Because it is never quiet for long enough. Fly.io stops a Machine after several idle minutes, Railway sleeps a service 5 to 10 minutes after its last outbound traffic, Koyeb scales Standard Instances to zero after 5 minutes and Render Free spins down after 15. A webhook, poller or uptime check every minute keeps the app running and billed all month. Gregale pauses an app about a second after each request instead, and paused seconds are not billed.',
      },
      {
        question: 'What do I pay while my app is asleep?',
        answer:
          "On Fly.io, $0.15 per GB a month for a stopped Machine's root filesystem, plus any volume in full. On Cloud Run, nothing unless you keep minimum instances, which bill at an idle rate. Railway, Koyeb, Render Free and Gregale charge no compute while an app sleeps.",
      },
    ],
  },
  {
    slug: FREE_TIERS_SLUG,
    comparison: ['cloud-run', 'aws', 'cloudflare-workers', 'render', 'railway', 'fly', 'koyeb'],
    title:
      'Free backend hosting in 2026: Cloud Run vs Lambda vs Workers vs Oracle vs Render vs Railway vs Fly.io',
    summary:
      'Compare nine free backend hosts by compute allowance, sleep behavior and overages. Estimate whether your API fits Gregale Free or needs a paid plan.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Will 1,000 API requests a day fit Gregale Free?',
        answer:
          'Yes, for one 256 MB API with no other usage at 1.75 billed seconds per isolated request. Including 8 MB of overhead gives 264 MB for billing. At 1,000 requests a day for 30 days, that uses 3.76 of the 20 included GB-RAM-hours. Check egress and request timeouts separately.',
      },
      {
        question: 'What is the best free tier for hosting a backend?',
        answer:
          'It depends on whether the app can sleep. For an API with light traffic, Google Cloud Run (180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month) and AWS Lambda (1 million requests and 400,000 GB-seconds) rarely leave their free allowances, but they bill usage past them. Cloudflare Workers, Railway Free, Render Free and Gregale Free stop at their limit instead. For a process that must stay running, Oracle Cloud Always Free gives you small always-on VMs.',
      },
      {
        question: 'Which free backend hosting needs no credit card?',
        answer:
          'Railway Free, Render Free, Neon Free and Gregale Free need no card. Fly.io gives $1 for 7 days without one and $5 of usage a month once a card is added. Google Cloud needs a credit card or other payment method to sign up, even for its free tier.',
      },
      {
        question: 'Which free tier keeps a bot or worker running all the time?',
        answer:
          "Oracle Cloud's Always Free VMs and Fly.io's Free plan, where a 256 MB Machine running all month is $2.19 of the $5. Railway Free keeps a small one awake too, since it sleeps only services that stop sending traffic, and its $5 covers 500 MB of memory or 0.25 vCPU all month. Render Free and Koyeb's Free Instance put idle apps to sleep. A Discord, Telegram or Slack bot can instead receive events over HTTPS, which works on tiers that sleep between requests.",
      },
    ],
  },
  {
    slug: PG_PRICING_SLUG,
    comparison: ['render', 'railway', 'fly', 'heroku', 'digitalocean'],
    title: 'Managed PostgreSQL pricing for small apps on 8 hosts',
    summary:
      'Compare monthly Postgres bills for a database that sleeps and one that stays online. See what a small API adds on Gregale and Railway.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'What is the cheapest managed Postgres?',
        answer:
          'For a database that can sleep, Neon Free: $0 with 100 CU-hours of compute and 1 GB of storage per project, scaling to zero after 5 idle minutes. For a database that must stay on, Fly.io Managed Postgres Developer is $4 a month with 256 MB and storage included up to 5 GB, Heroku Essential-0 is $5 a month with 1 GB of storage, and Render Basic-256mb is $6 a month plus $0.30 per GB of storage.',
      },
      {
        question: 'Which managed Postgres scales to zero?',
        answer:
          'Neon scales compute to zero after 5 idle minutes on every plan, Railway puts a database to sleep after 5 to 10 minutes without outbound traffic on its Free plan, and Gregale suspends a database after 2 idle minutes by default. Supabase, Render, Fly.io, Heroku and DigitalOcean bill a running instance all month.',
      },
      {
        question: 'Which low-cost Postgres plans include point-in-time recovery?',
        answer:
          'DigitalOcean restores to any point in the previous 7 days from $15.15 a month. Render keeps 3 days on a Hobby workspace and 7 on paid workspace plans, Neon Launch up to 7 days with history billed at $0.20 per GB-month, Gregale Hobby 7 days with 1 GiB of history included, and Railway about 4 weeks once you turn it on. Heroku Essential has no rollback, and Supabase sells it as an add-on from $100 a month.',
      },
    ],
  },
  {
    slug: 'neon-alternatives',
    title: 'Neon alternatives: serverless Postgres that scales to zero',
    summary:
      'Neon alternatives compared by scale to zero, wake time, branches and price: Xata, Aurora Serverless v2, Supabase, Prisma Postgres, PlanetScale, Gregale.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What is the best alternative to Neon?',
        answer:
          'It depends on what you would miss. Xata keeps scale to zero and branches, PlanetScale Postgres is the cheapest always-on database, and Supabase has branches with a full backend.',
      },
      {
        question: 'Which Postgres services scale to zero like Neon?',
        answer:
          'Xata, Aurora Serverless v2 and Gregale. Aurora takes about 15 seconds to resume, so it is a poor fit for a user-facing first request.',
      },
      {
        question: 'Is there a cheaper alternative to Neon?',
        answer:
          'For a database alone, Neon Free is hard to beat. PlanetScale Postgres starts at $5 a month for a single node that is always on.',
      },
      {
        question: 'Does Supabase scale to zero?',
        answer:
          'No. A paid Supabase database runs all the time. Free projects pause after a week of inactivity.',
      },
      {
        question: 'How does Gregale Postgres compare with Neon?',
        answer:
          'It suspends after 2 minutes idle by default, has branches with a TTL and 7 days of point-in-time restore, and comes with app hosting from $10 a month. It has no free plan and runs in one zone.',
      },
    ],
  },
  {
    slug: WS_PLATFORMS_SLUG,
    comparison: ['cloudflare-workers', 'aws', 'cloud-run', 'fly', 'vercel'],
    title:
      'Where to host a WebSocket server in 2026: which platforms support it, the free options, and what an idle connection costs',
    summary:
      'Which hosts run a WebSocket server, from Render, Railway and Fly.io to Cloud Run, Vercel and Netlify, the free options, and what a quiet connection costs.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Where can I host a WebSocket server?',
        answer:
          "Render, Railway, Fly.io, Google Cloud Run, Heroku and Gregale's paid plans run an ordinary WebSocket server, such as ws, Socket.IO or a FastAPI endpoint, inside your container, and Vercel Functions do in a public beta on all plans. Netlify Functions can't hold a WebSocket; Netlify Server can, in Early Access. Cloudflare Durable Objects and Amazon API Gateway WebSocket APIs hold the connection for you and run your code when a message arrives.",
      },
      {
        question: 'Can I host a WebSocket server for free?',
        answer:
          "Yes, with a catch on each host. Render Free spins a service down after 15 minutes without inbound traffic, WebSocket messages included. Railway Free includes $5 of usage a month. Cloud Run's instance-based free tier covers about 67 hours of one vCPU a month. Cloudflare Durable Objects on Workers Free allow 100,000 requests and 13,000 GB-s a day, and an object that can hibernate is not billed for duration. Gregale Free serves no WebSockets; Hobby, at $10 a month, does.",
      },
      {
        question: 'Does an open WebSocket stop an app from scaling to zero?',
        answer:
          "On most platforms, yes. Cloud Run treats an instance with any open WebSocket as active and bills it, Fly.io stops the last Machine only when it has no traffic, Railway sleeps only after 5 to 10 minutes without outbound traffic, and Vercel bills an instance's memory until its connections close. Cloudflare Durable Objects with the Hibernation API, Amazon API Gateway WebSocket APIs and Gregale managed realtime hold the connection outside your running code, so the code can sleep.",
      },
      {
        question: 'How long can a WebSocket stay open on serverless platforms?',
        answer:
          "Cloud Run closes it at the request timeout: 5 minutes by default, up to 60. Amazon API Gateway allows 2 hours per connection and closes one after 10 idle minutes. Vercel Functions close it at the function's maximum duration: 300 seconds on Hobby and up to 800 on Pro, or 1,800 in the extended beta. Clients on all three need reconnect logic.",
      },
      {
        question: 'What does an idle WebSocket cost on Cloudflare Durable Objects?',
        answer:
          'With the WebSocket Hibernation API, almost nothing. An object that can hibernate is not billed for duration, protocol pings are answered without waking it, connecting is one request, and incoming messages are billed as requests at a 20:1 ratio. Accepting the socket with accept() instead bills duration for the whole time it is connected.',
      },
    ],
  },
  {
    slug: GRPC_PLATFORMS_SLUG,
    comparison: ['cloud-run', 'heroku', 'koyeb'],
    title: 'Where to host a gRPC API in 2026, and which hosts scale it to zero',
    summary:
      'Which hosts pass gRPC through to your server, from Cloud Run and Fly.io to Render, Railway, Heroku and Koyeb, and which wake on a gRPC call. Tested on Gregale.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Which hosting platforms support gRPC?',
        answer:
          "Google Cloud Run, Fly.io and Gregale serve gRPC on an app's public URL. Fly.io needs h2_backend = true and Gregale needs --app-protocol grpc; Cloud Run needs its HTTP/2 end-to-end setting for streaming calls. Render's docs say it doesn't yet support gRPC over external connections, and Heroku ends HTTP/2 at its router and sends HTTP/1.1 to the app.",
      },
      {
        question: 'Can a gRPC server scale to zero?',
        answer:
          'On Cloud Run, Fly.io and Gregale, yes. Koyeb can scale a service to zero, but its docs say an HTTP/2 request cannot wake a sleeping service. On Gregale the first gRPC call wakes a parked app: in a production run on December 5, 2026, it returned OK in about a second.',
      },
      {
        question: 'Does my gRPC server need TLS?',
        answer:
          'No. Cloud Run, Fly.io and Gregale end TLS at their edge and talk to your server over HTTP/2 without TLS (h2c), so the server listens in plaintext on its port and clients connect with TLS on port 443.',
      },
      {
        question: 'How long can a gRPC stream stay open?',
        answer:
          'On Gregale, about 15 minutes on every plan; clients should open a new stream and resume where they left off. Cloud Run ends a call at its request timeout, 5 minutes by default and up to 60. Railway keeps a request for up to 15 minutes while data flows.',
      },
      {
        question: 'Can I call a gRPC service from another service on Gregale?',
        answer:
          'Yes. Other apps in the account reach it at APP.svc.gregale:10081 with a plaintext channel. In the production run, a health check over that address took 39 ms and a unary call 8 ms.',
      },
    ],
  },
  {
    slug: LEAVE_GREGALE_SLUG,
    comparison: ['heroku'],
    title: 'Leaving Gregale: export your database, files and settings',
    summary:
      'Take everything out of Gregale: pg_dump your Postgres, sync buckets with any S3 tool, export Compose and account records. Tested, with what stays behind.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'Can I export my Postgres database from Gregale?',
        answer:
          'Yes. Run pg_dump inside the app with gregale app exec, where DATABASE_URL is already set, and stream the dump to your machine. In a production run on December 5, 2026, a 292 KB dump took 4.1 seconds and restored into another PostgreSQL with every row count matching.',
      },
      {
        question: 'Can I get my secret values back from Gregale?',
        answer:
          'No. Sealed values are never returned or logged once set, and gregale env pull writes secret names with blank values. Keep the source of truth in your own password manager or secrets store. Fly.io and Railway sealed variables work the same way; Heroku shows config var values.',
      },
      {
        question: 'How do I copy files out of Gregale object storage?',
        answer:
          'Buckets speak the S3 API at https://s3.gregale.dev, so aws s3 sync or rclone copy a whole bucket with its S3 credentials. For one object, gregale bucket download needs no S3 credentials. In our run, a 2 MB file downloaded in 2.6 seconds with a matching SHA-256.',
      },
      {
        question: 'Can I download the container image Gregale built?',
        answer:
          'No. Gregale does not offer image downloads, and the account export lists image digests only. An app with a Dockerfile rebuilds anywhere; for one deployed without a Dockerfile, gregale deploy --preview shows the detected runtime, port and health path to write one from.',
      },
      {
        question: 'What happens to my data when I delete my Gregale account?',
        answer:
          'Deletion waits 30 days, and gregale account restore cancels it until then. The Data Processing Addendum keeps the account export available until that grace period ends, and personal data is deleted within 30 days after it.',
      },
    ],
  },
  {
    slug: CRON_SCRIPT_SLUG,
    title:
      'How to run a Python script on a schedule without a server: GitHub Actions vs Render vs Railway vs Heroku Scheduler',
    summary:
      'Intervals, timezones, missed runs and time limits for scheduled jobs on GitHub Actions, Render, Railway, Heroku Scheduler and Gregale crons.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'How do I run a Python script every hour without keeping a server running?',
        answer:
          'Use a scheduler that starts your code at the scheduled minute: a GitHub Actions schedule, a Render Cron Job, a Railway cron service or Heroku Scheduler starts a process for each run, and a Gregale cron sends an HTTP POST to your app, waking it from a snapshot. In our test, a Gregale cron run against a parked app finished 617 ms after it started.',
      },
      {
        question: 'What is the shortest interval for a scheduled job?',
        answer:
          'Every 5 minutes on GitHub Actions and Railway, every 10 minutes on Heroku Scheduler, and every minute on Gregale crons. Render does not state a minimum; its examples run every 10 minutes.',
      },
      {
        question: 'Can a scheduled job run twice or be skipped?',
        answer:
          'Yes, on every host in some case. GitHub may drop queued scheduled runs under high load, Railway skips a run while the previous one is still active, and Heroku Scheduler occasionally misses a job and very rarely runs one twice. Record each run id in a table before doing the work, and recompute results instead of incrementing them, so a doubled or missed run does no harm.',
      },
      {
        question: 'Can a cron job run in my own timezone?',
        answer:
          'GitHub Actions and Gregale take an IANA timezone, and Gregale follows daylight-saving rules for it. Render, Railway and Heroku Scheduler schedule in UTC, so you add the offset yourself.',
      },
    ],
  },
  {
    slug: CRON_MISSED_SLUG,
    title: 'How to get alerted when a cron job silently stops running',
    summary:
      'Failure alerts miss a cron job that stops running. Alert on scheduled times since the last success instead, with no ping code in the job.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Why did my cron job stop running without any error?',
        answer:
          'A job that never starts produces no failure to report. Common causes are an app that was deleted or has no live deployment, a deploy that dropped the schedule, a spend limit that held it, or a platform that paused it after repeated failures. On Gregale, gregale cron get CRON_ID shows the cron’s last run, its recent failures and why it is suspended, if it is.',
      },
      {
        question: 'How do I monitor a cron job without a dead man’s switch service?',
        answer:
          'Use a check that counts scheduled times since the last successful run. On Gregale, gregale alert preset enable cron_missed --app my-api --channel CHANNEL_ID watches every enabled production cron of the app and alerts once one has gone 3 scheduled times without a success, with no ping in the job’s code.',
      },
      {
        question: 'When does a missed cron run count?',
        answer:
          'A scheduled time counts as missed 15 minutes after it passed if no run has succeeded since, plus the command timeout for a command cron. Changing the schedule, enabling the cron or the end of a pause starts the count again, and crons you disabled yourself are not watched.',
      },
      {
        question: 'Should I alert on failed cron runs too?',
        answer:
          'Yes. A failure rule (failed_invocations with --failure-source cron) fires on the first failed run but never sees a job that stopped starting; a missed-run rule sees both but waits for its threshold. Use both.',
      },
    ],
  },
  {
    slug: 'rename-postgres-column-rolling-deploy',
    title: 'How to rename a PostgreSQL column without breaking a rolling deploy',
    summary:
      'Rename a PostgreSQL column during a rolling deploy. Keep old and new writes in sync, backfill safely, and verify that code rollback preserves the data.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Can I rename a PostgreSQL column during a rolling deploy?',
        answer:
          'A direct rename breaks any live revision that still references the old name. Add a new column, keep the two names in sync, and remove the old column after incompatible releases and rollback targets are retired.',
      },
      {
        question: 'Does rolling back a deployment reverse its database migration?',
        answer:
          'A code-only rollback leaves PostgreSQL as it is. Test that the old version can read and write the expanded schema before treating it as a valid rollback target.',
      },
    ],
  },
  {
    slug: '301-redirects-without-redeploying',
    title: 'How to set up 301 redirects without redeploying your website',
    summary:
      'Move an old URL with a Gregale edge redirect, verify the exact Location in one hop, and confirm the serving deployment did not change.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can I set up a 301 redirect without deploying new code?',
        answer:
          'Yes. An edge redirect rule can return HTTP 301 and a fixed Location for an exact hostname and path without calling your app or creating a new deployment.',
      },
      {
        question: 'How do I verify a permanent redirect after a site migration?',
        answer:
          'Request the old URL without following redirects, check the 301 and exact Location header, then fetch the target and confirm it serves the expected page without another redirect.',
      },
      {
        question: 'Can DNS alone redirect a website path?',
        answer:
          'No. DNS resolves hostnames. Use an HTTP edge or server redirect to send visitors from an old URL path to its new destination.',
      },
    ],
  },
  {
    slug: 'find-which-deployment-caused-a-500',
    title: 'Which deployment caused this HTTP 500? Trace it by request ID',
    summary:
      'Use a failed request ID to find its exact deployment and runtime log on Gregale, even after a newer revision goes live.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I find the logs for one HTTP request?',
        answer:
          'Capture its X-Faas-Request-Id response header and look it up in Gregale HTTP logs with --request. Confirm the route and status before using the resulting deployment ID.',
      },
      {
        question: 'Can I look up an error after deploying a new version?',
        answer:
          'Yes, while the old request is retained. The request row points to the deployment that handled it, which may differ from the one currently serving.',
      },
      {
        question: 'Does an HTTP 500 automatically have an application log?',
        answer:
          'No. The request may have failed before entering the app, or the app may not have logged the request ID. Use the HTTP row as evidence and avoid inventing an application cause.',
      },
    ],
  },
  {
    slug: 'cancel-stuck-deployment',
    title: 'How to cancel a stuck deployment without taking your app offline',
    summary:
      'Cancel an in-flight Gregale deployment by ID, verify the previous release still has traffic, and know when to abort or roll back instead.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Can I cancel a deployment without stopping my app?',
        answer:
          'Use gregale release cancel with the exact pending, building, imaging, or snapshotting deployment ID. Check that the previous release still holds its traffic allocation after cancellation.',
      },
      {
        question: 'Can I cancel a live deployment at 0% traffic?',
        answer:
          'No. Live means the release is ready, not necessarily receiving normal requests. Leave a staged release at 0%, abort an active canary, or roll back a completed rollout.',
      },
      {
        question: 'Does cancelling a deployment undo database migrations?',
        answer:
          'No. Cancellation or traffic rollback does not undo changes already committed to a database or external service. Check those effects separately before retrying.',
      },
    ],
  },
  {
    slug: 'resume-deployment-after-cli-timeout',
    title: 'Deploy command timed out? Resume it without deploying twice',
    summary:
      'Tell a local wait timeout from a failed deployment, then resume the original Gregale deployment by ID from a fresh terminal.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Does a CLI deploy timeout mean the deployment failed?',
        answer:
          'No. A timeout may only have stopped your local wait. If Gregale accepted the deployment, inspect its own state with release get before deciding whether to start another attempt.',
      },
      {
        question: 'Can I resume a Gregale deployment from another terminal?',
        answer:
          'Yes. Authenticate to the same workspace and run gregale release wait with the original deployment ID. This observes the existing deployment without submitting another build or needing the source checkout.',
      },
      {
        question: 'What if the deploy command did not return a deployment ID?',
        answer:
          'Use release resume with a saved session ID if you have it. Otherwise inspect the correct app and environment history and match available evidence before resubmitting.',
      },
    ],
  },
  {
    slug: 'deploy-specific-git-commit',
    title: 'How to deploy a specific Git commit without changing your branch',
    summary:
      'Build an exact Git commit by SHA on Gregale, stage it before serving traffic, and know when to roll back an existing release instead.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Can I deploy a Git commit that was never deployed before?',
        answer:
          'Yes. Select the repository and paste its full 40-character SHA into Ref for an existing Gregale app. This builds a new deployment, unlike a rollback to a retained revision.',
      },
      {
        question: 'Does deploying by SHA change the production branch?',
        answer:
          'No. A reviewed deployment of an exact SHA does not move your Git branch or change an existing Gregale branch binding. Future eligible pushes still follow your normal deployment policy.',
      },
      {
        question: 'How can I verify a pinned commit before it serves traffic?',
        answer:
          'For an eligible request-mode app, stage the reviewed commit at 0% or deploy a detached checkout with --source=head --no-traffic. Verify the candidate by deployment ID and check the traffic table before promoting it.',
      },
    ],
  },
  {
    slug: 'verify-production-deployment',
    title: 'How to verify which version is running in production',
    summary:
      'Verify the exact deployment in CI, then check production traffic separately. Follow a real Gregale release from 0% traffic to a guarded promotion.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I check which Git commit is deployed to production?',
        answer:
          'Record the Git commit used by CI with the exact deployment ID. Compare a build marker from the stable application URL to that commit and check the host’s traffic allocation to see whether other revisions also serve traffic.',
      },
      {
        question: 'Can I verify a Gregale deployment before it receives production traffic?',
        answer:
          'Yes. Stage it with gregale deploy --no-traffic, verify the response on the exact deployment ID, and inspect traffic status separately before promotion.',
      },
      {
        question:
          'Does a successful deployment verification mean the revision is serving production traffic?',
        answer:
          'No. An exact-deployment check can succeed at 0% traffic. Check the production traffic allocation and request the stable app URL to confirm what users reach.',
      },
    ],
  },
  {
    slug: 'vite-failed-to-fetch-dynamically-imported-module-after-deploy',
    title: 'How to fix Vite’s “Failed to fetch dynamically imported module” after a deploy',
    summary:
      'Fix “Failed to fetch dynamically imported module” after a Vite deploy: find the missing chunk, keep old hashed assets, and handle vite:preloadError once.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Why does Vite fail to fetch a dynamically imported module after a deploy?',
        answer:
          'One common cause is that a previously opened tab imports a hashed chunk from the old build after that file has been removed. Check the failed network request before ruling out wrong paths, MIME, CSP or a network problem.',
      },
      {
        question: 'Does Cache-Control: no-cache on index.html fix old tabs?',
        answer:
          'It makes new navigations revalidate HTML. It does not replace HTML and JavaScript in a tab that is already open. Retain the old hashed assets or provide a bounded recovery flow.',
      },
      {
        question: 'What is vite:preloadError?',
        answer:
          'An event Vite dispatches on window when a dynamic import fails. event.payload holds the original error, and calling event.preventDefault() stops Vite from throwing it. A handler can reload the page once so the tab picks up the new build, but keep the old hashed assets too, because a reload can lose unsaved work.',
      },
      {
        question: 'What does the error say in Safari and Firefox?',
        answer:
          'Chrome and Edge say “Failed to fetch dynamically imported module”, Firefox says “error loading dynamically imported module”, and Safari says “Importing a module script failed”. All three are a TypeError from the same failed import, so check the failed request in the Network panel the same way.',
      },
      {
        question: 'Does session affinity keep old Vite assets after the rollout?',
        answer:
          'No. Affinity can keep related requests in a rollout cohort, but it does not guarantee the previous release still serves assets after the new version takes all traffic.',
      },
    ],
  },
  {
    slug: 'fastapi-websocket-reconnect-after-redeploy',
    title: 'How to deploy FastAPI WebSockets that recover after a restart',
    summary:
      'Save FastAPI job progress in PostgreSQL and replay missed WebSocket events after a disconnect or redeploy, with a two-release test.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'How do I reconnect a FastAPI WebSocket without missing events?',
        answer:
          'Save events in a durable store and reconnect with the last event ID the client applied. Replay newer events in sequence and make repeated writes safe with a stable event ID.',
      },
      {
        question: 'Does a WebSocket stay open during a redeploy?',
        answer:
          'A release can terminate existing sockets. Test whether the browser reconnects through the stable URL and resumes from its last event, rather than assuming the same connection stays open.',
      },
    ],
  },
  {
    slug: 'verify-container-image-before-rollback',
    title: 'How to verify a container image before rollback without SSH',
    summary:
      'Verify the exact Docker image and checksum a file without starting the container, then confirm the stable app URL serves the expected deployment after rollback.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How can I verify a file in a Docker image without SSH?',
        answer:
          'Pull the pinned Linux/amd64 image or load a verified archive, create a stopped container, copy out the file, and compare its SHA-256 with a trusted release record.',
      },
      {
        question: 'How do I confirm a container rollback really took effect?',
        answer:
          'Confirm that the completed rollback points to the intended deployment and that the stable app URL returns the exact expected response. A revision-specific probe is not enough.',
      },
    ],
  },
  {
    slug: 'checkout-maintenance-without-taking-website-offline',
    title: 'How to put checkout in maintenance mode without taking your website offline',
    summary:
      'Pause a single checkout route with 503 and Retry-After, keep pricing and robots.txt online, and reopen without redeploying.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can I enable maintenance mode for just one website route?',
        answer:
          'Yes. Scope a maintenance edge rule to the exact hostname and path you need to pause. Gregale sends HTTP 503 with Retry-After for matching requests while other routes continue normally.',
      },
      {
        question: 'Does Retry-After determine when checkout reopens?',
        answer:
          'No. Retry-After advises clients when to retry. Rule expiration or removing the rule controls when requests reach checkout again.',
      },
      {
        question: 'Does pausing the checkout page stop orders already in progress?',
        answer:
          'No. The rule applies to new matching HTTP requests. Order APIs, queued work and payments already in progress need their own safeguards.',
      },
    ],
  },
  {
    slug: 'vercel-cron-timeout-background-export',
    title: 'Vercel cron timing out? Keep the schedule, move the work',
    summary:
      'Keep Next.js and its cron schedule on Vercel, hand off a slow CSV export to Gregale, and verify duplicate triggers produce one completed file.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Why does my Vercel cron job time out?',
        answer:
          'A Vercel Cron Job invokes a Vercel Function, so the configured function duration applies. A long export can be submitted to a worker instead of waiting for it inside the scheduled request.',
      },
      {
        question: 'How do I make sure two cron invocations produce one export?',
        answer:
          'Use the intended schedule window as a database deduplication key, with report and tenant scope if needed. Return the existing run ID for repeated submissions and track completion separately.',
      },
    ],
  },
  {
    slug: 'github-webhook-redelivery-idempotency',
    title: 'How to handle GitHub webhook redeliveries without running the same job twice',
    summary:
      'Verify GitHub webhook signatures, save receipts before responding, and prevent redeliveries from creating duplicate background jobs.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Does GitHub automatically retry failed webhooks?',
        answer:
          'No. Redeliver failed webhooks from the delivery history or through the API. Return success only after recording the verified delivery durably.',
      },
      {
        question: 'How do I avoid running a job twice when a GitHub webhook is redelivered?',
        answer:
          "Store the delivery ID under a unique constraint and use a separate unique key for the business operation. Commit the receipt and job together, and make the worker's effect idempotent too.",
      },
    ],
  },
  {
    slug: 'fix-fastapi-postgres-too-many-connections',
    title: 'How to fix too many connections in FastAPI and PostgreSQL',
    summary:
      'Diagnose FastAPI pool timeouts and PostgreSQL connection limits, budget for replicas and deploys, and test recovery with a two-connection example.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Is a FastAPI pool timeout the same as PostgreSQL too many connections?',
        answer:
          'No. A pool timeout means the application did not obtain a connection before its deadline. PostgreSQL SQLSTATE 53300 means the server refused a connection. Check both logs because a server refusal can also leave a pool unable to fill.',
      },
      {
        question: 'How many PostgreSQL connections can my FastAPI deployment open?',
        answer:
          'With one pool per process, multiply replicas by worker processes and maximum connections per pool. Include overlapping releases, jobs and any overflow connections. A transaction pooler can use fewer PostgreSQL server sessions than it has application clients.',
      },
    ],
  },
  {
    slug: BOOT_CHECK_SLUG,
    title: 'How to test that a Docker image boots before you deploy it',
    summary:
      'Catch a localhost bind, a wrong port, a missing env var, an out-of-memory crash or a failing health check locally, before the deploy fails.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Why does my container work with docker run but fail to deploy?',
        answer:
          'A platform starts the image differently: it sets PORT and sends traffic only there, connects from outside the container, caps memory with no swap, waits for a health path to answer 2xx, and runs linux/amd64. A server bound to 127.0.0.1, a hard-coded port or an app that needs more memory than the cap works on a laptop and fails after the deploy.',
      },
      {
        question: 'How do I check that a Docker image will start before deploying?',
        answer:
          'gregale doctor --image IMAGE --boot runs the image with your local Docker the way Gregale starts it and reports whether it started, listened on 0.0.0.0:$PORT, answered HTTP and stayed up for 10 seconds. It exits 1 on a finding, so it works as a CI step.',
      },
      {
        question: 'How do I find out if my container needs more memory?',
        answer:
          'Boot it with the memory cap it will get: gregale doctor --image IMAGE --boot --ram 256. An app that needs more is killed with boot_oom_killed, as it would be after the deploy. Raise the app’s RAM with gregale app update APP --ram MB or lower its memory use.',
      },
      {
        question: 'Can the deploy refuse a broken image automatically?',
        answer:
          'Yes. gregale deploy --local-image IMAGE --boot runs the same checks before the image is uploaded. A crash, a wrong address or port, an out-of-memory kill or a failing health check stops the deploy, and nothing is uploaded.',
      },
    ],
  },
  {
    slug: GRADIO_SLUG,
    title:
      'Where to host a Gradio demo in 2026 so it wakes fast: Hugging Face Spaces vs Render vs Modal',
    summary:
      'When Hugging Face Spaces, Render, Modal and Gregale put an idle Gradio demo to sleep and how fast each wakes it, with a CPU demo that restores in 75 ms.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Is Hugging Face Spaces still free for Gradio demos?',
        answer:
          'The CPU Basic hardware has no hourly cost and sleeps after 48 hours without use, but creating a Gradio or Docker Space requires a paid plan: PRO at $9 a month for a personal account.',
      },
      {
        question: 'Where can I host a Gradio app so it wakes up quickly?',
        answer:
          'Use a host that restores an idle app instead of starting it again. On Gregale, our Gradio demo was restored from a memory snapshot in 75 ms and sent the first byte of its page about 250 ms after the request; Render Free takes about one minute to spin up, and Hugging Face Spaces restarts a sleeping Space for the next visitor.',
      },
      {
        question: 'How much memory does a Gradio app need?',
        answer:
          'Gradio and its dependencies took 356 MB of installed packages in our test, more than the 256 MB Gregale Free allows, so a Gradio app needs Hobby. A model that needs PyTorch is larger still and belongs on Pro or a GPU host the demo calls.',
      },
      {
        question: 'Why does gradio_client fail with a KeyError on named_endpoints?',
        answer:
          'Gradio’s client first reads /gradio_api/info. If that path is set as the app’s health check on Gregale, the edge answers it for outside visitors and the client gets the edge’s health response instead. Mount Gradio on FastAPI and give the health check its own /healthz route.',
      },
    ],
  },
  {
    slug: NESTJS_SLUG,
    title: 'Deploy NestJS 12 with PostgreSQL: ESM, start:prod and migrations before traffic',
    summary:
      'Start compiled NestJS 12, move to ESM, use node-postgres behind a pooler and run migrations with their own credential. Measured on Gregale.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'Why does NestJS 12 fail with ERR_REQUIRE_ESM or a missing .js import?',
        answer:
          'NestJS 12 is published as an ES module. Set "type": "module" in package.json, use module and moduleResolution nodenext in tsconfig.json, keep experimentalDecorators and emitDecoratorMetadata on, and import local files with a .js extension.',
      },
      {
        question: 'Which command should start NestJS in production?',
        answer:
          'The compiled output, node dist/main, through a start:prod script. Gregale runs npm run build and then npm run start:prod when it exists; a start script that runs nest start --watch or ts-node gets a development_start_command warning.',
      },
      {
        question: 'Do NestJS and node-postgres work with a transaction-mode connection pooler?',
        answer:
          'Yes. node-postgres sends unnamed statements, which work in transaction mode. Set idleTimeoutMillis on the pool so the database can suspend when idle, and close the pool in onModuleDestroy with app.enableShutdownHooks().',
      },
      {
        question: 'How fast does a NestJS app wake on Gregale?',
        answer:
          'Our NestJS 12 notes API was restored from a snapshot in 66 to 74 ms after being parked. Its first request, which also woke the database, got its first byte about 450 ms after it arrived.',
      },
    ],
  },
  {
    slug: LARAVEL_HOSTING_SLUG,
    title:
      'Where to host a Laravel app with a queue worker and a database in 2026: Laravel Cloud vs Forge vs Railway vs Fly.io vs Render vs Vercel',
    summary:
      'How Laravel Cloud, Forge, Railway, Fly.io, Render, Vercel and Gregale run a Laravel app with a queue worker, what each costs, and what idle apps do.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-09',
    faq: [
      {
        question:
          'Where should I host a Laravel app with a queue worker and a database for a small side project?',
        answer:
          "Laravel Cloud's Starter plan ($5 a month plus usage) is the closest to deploy-and-forget: the app sleeps when idle, wakes in a median of 500 ms by Laravel's figure, and managed queues wake on their own when jobs arrive. Forge with a small server ($12 a month plus the server), Railway, Fly.io and Render run queue:work as a process that never stops. On Gregale Hobby ($10 a month, PostgreSQL included), the app parks when idle and a cron works the queue once a minute.",
      },
      {
        question: 'Can I deploy a Laravel app for free?',
        answer:
          "For a demo, yes: Render's Free web services run Laravel from a Dockerfile, but spin down after 15 minutes and take about a minute to come back, and a Free PostgreSQL database expires after 30 days. Fly.io's Free plan gives a personal organization $5 of usage a month, and Laravel Cloud's first month on Starter is free. Gregale's Free plan is too small for a Laravel image and has no crons or database, so Laravel needs Hobby there.",
      },
      {
        question: 'Does Vercel support Laravel?',
        answer:
          "Not with a PHP runtime of its own: Vercel's runtimes do not include PHP, and the community vercel-php runtime, which is not supported by Vercel, was archived on October 29, 2026. Vercel now runs Laravel as a container on Fluid compute. Long-running queue workers and the scheduler don't fit there; Vercel points to Vercel Cron calling an endpoint and to Vercel Queues instead.",
      },
      {
        question: 'How do I run Laravel queues on a host that scales to zero?',
        answer:
          "Use a queue that wakes the app, such as Laravel Cloud's managed queues, or call a route on a schedule that runs schedule:run and then queue:work --stop-when-empty, as a Gregale cron does once a minute. A queue:work process that waits for jobs either keeps the app awake or is stopped with it. A database queue checked every minute also keeps a database that suspends when idle from suspending.",
      },
      {
        question: 'Laravel Cloud vs Vercel: which is better for a Laravel app?',
        answer:
          'Laravel Cloud for an app with queues and a scheduler: its managed queues and scheduler wake a sleeping app. Vercel runs Laravel only as a container, with no worker running and a 300-second request limit on Hobby.',
      },
    ],
  },
  {
    slug: STREAMLIT_SLUG,
    title:
      'Where to host a Streamlit app in 2026 so it does not sleep: Community Cloud vs Hugging Face Spaces vs Render vs Modal',
    summary:
      'Streamlit Community Cloud sleeps an idle app after 12 hours, Hugging Face Spaces after 48, Render Free after 15 minutes. How each host wakes it, and how fast.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Why does my Streamlit app keep going to sleep?',
        answer:
          'Streamlit Community Cloud puts apps to sleep after 12 hours without traffic, and a visitor has to click "Yes, get this app back up!" to restart it. Hugging Face Spaces on free CPU Basic hardware sleep after 48 hours without use, and Render Free web services spin down after 15 minutes without inbound traffic. Each saves resources on idle apps; the difference is how long the next visitor waits.',
      },
      {
        question: 'Where can I host a Streamlit app so it wakes up quickly?',
        answer:
          'Use a host that restores an idle app on the first request instead of rebuilding it. On Gregale, our test app was running again 139 ms into the wake, restored from a memory snapshot, and its first page byte left at 232 ms; Render Free takes about one minute to spin up, and Community Cloud waits for a visitor to click the wake button. Gregale needs the Hobby plan ($10 a month) for Streamlit, because its Free plan does not allow WebSockets.',
      },
      {
        question: 'Does an open browser tab keep a Streamlit app running?',
        answer:
          'Yes, on every host. Each Streamlit tab holds a WebSocket to the server, and Render, Modal and Gregale all treat that connection as activity. In our test on Gregale, the app kept running three minutes past its 60-second idle timeout while a tab was open, and was frozen, no longer billed, 11 seconds after the tab closed.',
      },
      {
        question: 'Is Hugging Face Spaces still free for Streamlit apps?',
        answer:
          'The CPU Basic hardware (2 vCPU, 16 GB) has no hourly cost, but creating a Docker Space, which is how Streamlit runs on Spaces now that its built-in SDK is deprecated, requires a paid plan: PRO at $9 a month for a personal account. Free hardware sleeps after 48 hours without use.',
      },
    ],
  },
  {
    slug: SCHEDULED_SCRIPTS_SLUG,
    title:
      'Cron job hosting in 2026: GitHub Actions vs Cloudflare Workers vs Vercel vs Render vs Railway',
    summary:
      'How often GitHub Actions, Cloudflare Workers, Vercel, Render, Railway and Gregale run a cron job, how late it starts, overlaps, and what a small job costs.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-11-30',
    faq: [
      {
        question: 'How can I run a script on a schedule for free?',
        answer:
          'GitHub Actions runs scheduled workflows free in public repositories, every 5 minutes at most, though runs can be delayed or dropped when GitHub is busy. Cloudflare Workers Cron Triggers run every minute on the free plan with 10 ms of CPU per run and 5 triggers per account. Vercel Hobby runs Cron Jobs once a day, within the scheduled hour.',
      },
      {
        question: 'Why is my GitHub Actions scheduled workflow late or not running?',
        answer:
          'GitHub says the schedule event can be delayed when GitHub Actions is busy, especially at the start of every hour, and that queued jobs can be dropped under high load; it suggests picking another minute of the hour. Schedules also run only on the default branch, and in a public repository they are turned off after 60 days without repository activity.',
      },
      {
        question: 'Can Vercel cron jobs run more than once a day on the Hobby plan?',
        answer:
          'Not with Cron Jobs: on Hobby they run at most once a day, anywhere within the scheduled hour. Vercel Schedules, the beta that replaces Cron Jobs, can run every 15 minutes on Hobby with a 15-minute jitter window and 5,000 runs per billing period. Pro runs both every minute.',
      },
      {
        question: 'Does a scheduled job keep my app running between runs?',
        answer:
          "Not on hosts that start the job per run. Render and Railway bill a cron job only while its command runs. A Gregale cron wakes the app for the run, and an app that sets `pause: between_requests` in gregale.yaml pauses about a second later: in our test a 2-second job was billed about 6 seconds per run at the app's plan RAM. Without that setting, the same app was billed about 35 seconds per run.",
      },
    ],
  },
  {
    slug: 'railway-alternatives',
    alternativesTo: 'railway',
    title: '8 Railway alternatives for APIs, workers and databases',
    summary:
      'Compare eight Railway alternatives by price, idle billing and rollbacks. Work out when staying on Railway Hobby costs less than moving.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'What is the best Railway alternative?',
        answer:
          'It depends on why you are leaving. Render is the closest like-for-like move, Fly.io suits apps that must run in many regions, Google Cloud Run suits teams already on Google Cloud, and Gregale suits small teams that want gradual releases with automatic rollback, apps that stop billing when idle, and a fixed plan with a spend cap.',
      },
      {
        question: 'Which Railway alternative has a free plan?',
        answer:
          'Gregale, Render, Fly.io, Northflank and Google Cloud Run all have a free option. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. DigitalOcean App Platform is free for static sites only, and Heroku has no free plan.',
      },
      {
        question: 'Is there a Railway alternative with automatic rollback?',
        answer:
          'Gregale sends every production release to 1%, then 10%, 50% and 100% of traffic and rolls it back on its own if the new version returns more 5xx errors, on every plan (in beta). Render, Railway and Heroku switch all traffic to a healthy new version and leave rollback to you.',
      },
    ],
  },
  {
    slug: 'heroku-alternatives',
    alternativesTo: 'heroku',
    title: 'Heroku alternatives in 2026',
    summary:
      'Render, Railway, Fly.io, Northflank, Google Cloud Run, DigitalOcean App Platform, Gregale, AWS Elastic Beanstalk and self-hosted Dokku compared on free plans, prices, idle billing and releases, with where each one fits better than Heroku.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Is there a self-hosted Heroku alternative?',
        answer:
          'Yes. Dokku is an open-source PaaS that calls itself an alternative to Heroku: you git push to your own server and it builds the app with Heroku buildpacks. Coolify does the same from a web dashboard. Both are free to self-host, but you rent, pay for and patch the server.',
      },
      {
        question: 'What is the best Heroku alternative now that Heroku is in sustaining mode?',
        answer:
          'Render is the closest match to the Heroku model. Railway suits teams that want several databases in one click, Fly.io suits apps that must run in many regions, and Gregale suits small teams that want the Heroku workflow (it reads your Procfile) with gradual releases, automatic rollback and apps that stop billing when idle.',
      },
      {
        question: 'Can I move a Heroku app to Gregale without code changes?',
        answer:
          'Usually, yes. Gregale reads the same `Procfile`, including its release command, builds Node, Python and Go from source without a Dockerfile, and takes config vars as environment variables and secrets. Heroku Scheduler jobs become crons and worker dynos become background services.',
      },
      {
        question: 'Which Heroku alternative has a free plan?',
        answer:
          'Gregale, Render, Railway, Fly.io, Northflank and Google Cloud Run all have a free option. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. Heroku itself has no free plan: its cheapest option is the $5 Eco plan, which sleeps after 30 minutes idle.',
      },
      {
        question: 'Is Heroku shutting down?',
        answer:
          'No. On February 6, 2026 Heroku moved to a sustaining engineering model focused on stability, security, reliability and support rather than new features. It has named no end date, card customers kept the same prices and service, and new customers can no longer sign an enterprise contract.',
      },
      {
        question: 'When does Heroku-22 stop working?',
        answer:
          'Running apps keep running. Since November 1, 2026 the first build of each Heroku-22 app in every 30 days fails, then every 7 days from February 1, 2027 and every 24 hours from April 1, 2027. From May 1, 2027 Heroku-22 apps can’t be built or deployed.',
      },
    ],
  },
  {
    slug: 'render-alternatives',
    alternativesTo: 'render',
    title: 'Render alternatives in 2026: 8 options compared on price',
    summary:
      'Railway, Fly.io, Heroku, Northflank, Google Cloud Run, DigitalOcean App Platform, Gregale and self-hosted Coolify and Dokploy compared on free plans, prices, idle billing and releases, with where each one fits better than Render.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Render alternative?',
        answer:
          'It depends on what you need. Railway suits teams that want several databases in one click, Fly.io suits apps that must run in many regions, Google Cloud Run suits teams already on Google Cloud, and Gregale suits small teams that want paid apps to stop billing when idle and releases that roll back on their own.',
      },
      {
        question: 'Which Render alternative does not charge for idle apps?',
        answer:
          'On Gregale an idle app pauses about a second after its last request and is not billed while paused, on every plan. Google Cloud Run with request-based billing charges only while a service handles requests. Fly.io Machines can stop when idle and then bill only their root filesystem. Render paid instances run, and bill, all the time.',
      },
      {
        question: 'Is there a Render alternative with automatic rollback?',
        answer:
          'Gregale sends every production release to 1%, then 10%, 50% and 100% of traffic and rolls it back on its own if the new version returns more 5xx errors, on every plan (in beta). Render, Railway and Heroku switch all traffic to a healthy new version and leave rollback to you.',
      },
    ],
  },
  {
    slug: 'flyio-alternatives',
    alternativesTo: 'fly',
    title: 'Fly.io alternatives in 2026: 8 platforms compared on price',
    summary:
      'Render, Railway, Heroku, Northflank, Google Cloud Run, DigitalOcean App Platform, Gregale and self-hosted Coolify compared on free plans, prices, idle billing and releases, with where each one fits better than Fly.io.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Fly.io alternative?',
        answer:
          'Render and Railway suit teams that want Git deploys without infrastructure configuration, Google Cloud Run suits apps that need many regions, and Gregale suits small teams that want Firecracker isolation without managing Machines, with gradual releases and automatic rollback.',
      },
      {
        question: 'Is there a Fly.io alternative that also uses Firecracker microVMs?',
        answer:
          'Yes. Gregale runs every app instance in its own Firecracker microVM, like Fly.io Machines, but manages the instances for you and pauses idle apps automatically. It runs in one region today, where Fly.io runs in many.',
      },
      {
        question: 'Can I move a Fly.io app to Gregale?',
        answer:
          'Usually. If your app builds from a Dockerfile, Gregale can run that image. Apps that rely on a Fly.io volume need their files moved to managed PostgreSQL or object storage, because Gregale instances have no durable local disk.',
      },
    ],
  },
  {
    slug: BEST_CLOUD_AGENTS_SLUG,
    title: 'Best cloud platform for AI coding agents in 2026',
    summary:
      'What makes a cloud safe for Claude Code, Codex, Cursor and Gemini CLI: non-interactive JSON output, scoped agent keys, human approval on production mutations, cost previews, undo and automatic 5xx rollbacks, compared across Gregale, Vercel, Railway, Render, Fly.io and Cloud Run.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'What is the best cloud platform for AI coding agents?',
        answer:
          'Gregale is built for backend APIs, workers, crons and MCP servers deployed by coding agents: it enforces scoped `--agent` keys, configurable approval links for production mutations, per-agent cost previews and budgets, undo for non-code edits, and 1% to 100% canary rollbacks. Vercel fits frontend Next.js apps, and Google Cloud Run fits services tied into a GCP VPC.',
      },
      {
        question: 'Why should an AI coding agent not use my personal cloud login?',
        answer:
          'A dedicated agent identity lets you set a budget and require approval for selected changes. Use `gregale key create coding-agent --agent --approvals all` for review across all supported categories. The initial account default covers billing only.',
      },
      {
        question: 'How do AI agents discover and operate Gregale without scraping HTML?',
        answer:
          'Every doc, article, research study and comparison is available at a `.md` URL and via `Accept: text/markdown` content negotiation, indexed in `/llms.txt` and `/llms-small.txt`, paired with a hosted MCP server (`https://api.gregale.dev/mcp`, discovered via `/.well-known/mcp/server-card.json`) and `gregale --non-interactive --json`.',
      },
      {
        question: 'How can an AI coding agent run database schema migrations safely?',
        answer:
          'Test the migration on a copy of the data, deploy it through a gate, and keep a way back. On Gregale, the agent can branch the managed PostgreSQL database with a time limit to test on real data, a key configured for production approval waits for a person’s decision, and gregale rollback --restore-databases puts code and the database back together if the migration breaks.',
      },
    ],
  },
  {
    slug: 'cloud-run-alternatives',
    alternativesTo: 'cloud-run',
    title: 'Google Cloud Run alternatives in 2026: 7 platforms compared',
    summary:
      'Cloud Run alternatives: Gregale, Fly.io, Render, Railway, Northflank, DigitalOcean and Heroku compared on free tiers, idle billing, Postgres and releases.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Google Cloud Run alternative?',
        answer:
          'Fly.io fits teams wanting multi-region Firecracker containers, Render and Railway fit classic Git-push PaaS with bundled databases, and Gregale fits small teams that want per-second billing that stops when idle alongside bundled PostgreSQL, PR previews and automatic canary rollbacks without configuring GCP IAM or Cloud Deploy.',
      },
      {
        question: 'Which Google Cloud Run alternative includes managed Postgres and previews?',
        answer:
          'Gregale bundles managed PostgreSQL (`DATABASE_URL`), PR preview environments, crons and workers alongside compute. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month, and Hobby adds managed Postgres for $10 a month.',
      },
      {
        question: 'Is there a Cloud Run alternative with automatic canary rollbacks?',
        answer:
          'Gregale sends every production release through 1%, 10%, 50% and 100% of traffic and rolls back automatically if the new version returns more 5xx errors (in beta). Cloud Run requires Cloud Deploy for automated phased rollbacks.',
      },
    ],
  },
  {
    slug: 'vercel-alternatives',
    alternativesTo: 'vercel',
    title: 'Vercel alternatives for backends and full-stack apps in 2026',
    summary:
      'Gregale, Render, Railway, Fly.io, Google Cloud Run, Northflank, DigitalOcean App Platform, Netlify and Cloudflare Workers compared on per-seat pricing, duration limits, bundled Postgres and releases.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Is Netlify a good Vercel alternative?',
        answer:
          'For frontends, yes: Netlify has the same Git deploys, deploy previews and serverless functions. Its Free plan has a 300-credit monthly limit, after which a project pauses until the next month; Personal is $9 a month and Pro is $20 a month with unlimited team members. For backends with workers, crons and Postgres, look at Gregale, Render or Railway.',
      },
      {
        question: 'What is the best Vercel alternative for backend APIs and workers?',
        answer:
          'Render and Railway fit full-stack teams wanting traditional services and databases, Fly.io fits multi-region containers and WebSockets, and Gregale fits teams wanting Firecracker microVMs without function execution timeouts, bundled managed PostgreSQL, no per-seat fee and automatic canary rollbacks.',
      },
      {
        question: 'Which Vercel alternative has a free tier without per-seat fees?',
        answer:
          'Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month with no per-seat charge. Render, Railway, Fly.io, Google Cloud Run and Northflank also offer free compute tiers.',
      },
      {
        question: 'Can I run Next.js and a persistent worker together outside Vercel?',
        answer:
          'Yes. Gregale, Render, Railway and Fly.io all run Next.js servers alongside background worker processes and managed databases with no serverless 300s or 800s execution cutoff.',
      },
    ],
  },
  {
    slug: 'hosting-per-seat-pricing-compared',
    title: 'Per-seat pricing compared: Vercel, Netlify, Render, Railway, Fly.io',
    summary:
      'Which hosting platforms charge per developer seat? Vercel Pro adds $20 a month per extra seat; Netlify, Render, Railway, Fly.io and Supabase do not.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'Does Vercel charge per seat?',
        answer:
          'Yes. Pro is $20 a month with one deploying seat included, and each additional Owner or Member seat is $20 a month. Viewer seats are free.',
      },
      {
        question: 'Which hosting platforms do not charge per seat?',
        answer:
          'Netlify Pro, Render Pro, Railway, Fly.io pay-as-you-go and Supabase list no per-seat fee. Gregale charges per organization, not per seat.',
      },
      {
        question: 'How much does a five-person team pay for seats on Vercel?',
        answer:
          'On Pro, $100 a month before usage: $20 including one seat plus four extra seats at $20 each. Members who only read can take free Viewer seats.',
      },
      {
        question: 'How many members can a Gregale organization have?',
        answer:
          'Hobby ($10 a month) seats 10 members, Pro ($30) 50 and Scale ($99) 200. The Free plan has no team seats.',
      },
      {
        question: 'What roles does a Gregale organization have?',
        answer:
          "Owner, admin, developer, viewer and billing. CI and agents use organization API keys instead of a person's key.",
      },
    ],
  },
  {
    slug: 'koyeb-alternatives',
    alternativesTo: 'koyeb',
    title: 'Koyeb alternatives in 2026: 9 options compared on price',
    summary:
      'Gregale, Fly.io, Render, Railway, Northflank, Google Cloud Run, DigitalOcean App Platform, Cloudflare Containers and self-hosted Coolify compared on scale-to-zero, managed Postgres pricing, volumes and canary rollbacks.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Koyeb alternative?',
        answer:
          'Fly.io fits teams wanting multi-region Firecracker Machines and regional volumes, Render and Railway fit full-stack apps wanting lower paid Postgres entry prices than Koyeb ($29.76/mo Small Postgres), and Gregale fits teams wanting Firecracker microVMs, ~1s idle pause billing, bundled Postgres inside $10/mo Hobby and automatic 1% canary rollbacks.',
      },
      {
        question: 'Which Koyeb alternative has a free plan with no sleeping Postgres timer?',
        answer:
          'Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month (with Postgres starting at Hobby $10/mo), and Northflank Sandbox offers an always-on free database addon. Koyeb Free Postgres sleeps after 5 minutes idle and caps at 50 compute hours a month.',
      },
      {
        question: 'Do any Koyeb alternatives also use Firecracker microVMs?',
        answer:
          'Yes. Both Fly.io and Gregale isolate each app instance in its own Firecracker microVM. Gregale manages instances automatically and pauses billing ~1s after each request.',
      },
      {
        question: 'We’re replacing Koyeb. What should we consider?',
        answer:
          'Start with what you rely on. If it is global edge regions, Light Sleep or serverless GPUs, staying on Koyeb may be right. Otherwise: Northflank for an always-on free sandbox or your own cloud account, Render for fixed monthly instance bills, Cloudflare Containers next to Workers, Coolify or Kamal on your own servers, and Gregale for Firecracker microVMs with about 1-second idle billing, bundled Postgres, PR previews and canary rollbacks.',
      },
    ],
  },
  {
    slug: 'northflank-alternatives',
    alternativesTo: 'northflank',
    title: 'Northflank alternatives in 2026: 9 platforms compared',
    summary:
      'Gregale, Railway, Render, Fly.io, Koyeb, Google Cloud Run, DigitalOcean App Platform, Porter and Qovery compared on idle billing, Kubernetes complexity, BYOC, Postgres and automatic rollbacks.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Northflank alternative?',
        answer:
          'Railway and Render fit teams wanting simpler Git-to-URL PaaS workflows without cluster pipelines, Fly.io and Koyeb fit multi-region Firecracker workloads, and Gregale fits teams wanting ~1s idle pause billing, automatic 1%→100% 5xx canary rollbacks and coding-agent safety guardrails.',
      },
      {
        question: 'Which Northflank alternative stops billing when paid apps are idle?',
        answer:
          'Gregale pauses each app ~1s after its last request and stops billing immediately on every plan (Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month). Google Cloud Run and Koyeb also scale paid containers to zero.',
      },
      {
        question: 'Do these alternatives support Bring-Your-Own-Cloud (BYOC)?',
        answer:
          'Most managed PaaS options run on their own cloud rather than inside your AWS or GCP account. Porter and Qovery both deploy into your own cloud account: Porter charges $13 per vCPU and $6 per GB of RAM a month for the resources you request, and Qovery is free on a Kubernetes cluster you already run. Stay on Northflank if you want BYOC and a managed cloud in one tool.',
      },
    ],
  },
  {
    slug: 'coolify-alternatives',
    alternativesTo: 'coolify',
    title: 'Coolify alternatives and pricing in 2026: self-hosted and managed',
    summary:
      'Self-hosted Dokploy, Dokku, CapRover and Kamal, and managed Gregale, Railway, Render, Fly.io and Northflank, compared with Coolify on cost and server upkeep.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How much does Coolify cost?',
        answer:
          'Self-hosted Coolify is free, with every feature included. Coolify Cloud costs $5 a month for up to 2 connected servers plus $3 a month for each additional server, or 20% less billed yearly. Either way, you also pay for the servers your apps run on.',
      },
      {
        question: 'What is the best self-hosted alternative to Coolify?',
        answer:
          'Dokploy is the closest match: an open-source dashboard for Docker and Compose apps on your own servers, with a managed Dokploy Cloud from $19.99 a month, server included. Dokku suits git push deploys on one server from the command line, CapRover adds Docker Swarm clustering with a small footprint, and Kamal deploys containers over SSH from a config file with no control plane.',
      },
      {
        question: 'What is the best managed alternative to Coolify?',
        answer:
          'Railway and Render offer easy Git-push PaaS workflows, Fly.io fits multi-region Firecracker containers, and Gregale adds ~1s idle pause billing, default hard spend caps, pre-wake OWASP WAF, and automatic 1%→100% 5xx canary rollbacks.',
      },
      {
        question: 'Can Gregale match Coolify VPS pricing for low-traffic apps?',
        answer:
          'For intermittent or low-traffic APIs, Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month at $0, and paid apps pause billing ~1 second after requests complete instead of running 24/7 on a paid VPS.',
      },
      {
        question: 'When should I stay on Coolify instead of moving to a managed PaaS?',
        answer:
          'Stay on Coolify + Hetzner or DigitalOcean when you run steady heavy 24/7 services and want maximum raw RAM/CPU per dollar, durable host volumes, and full Linux root ownership.',
      },
    ],
  },
  {
    slug: 'cloudflare-workers-alternatives',
    alternativesTo: 'cloudflare-workers',
    title: 'Cloudflare Workers alternatives in 2026',
    summary:
      'Gregale, Google Cloud Run, Fly.io, Vercel, AWS Lambda, Railway and Render compared against Cloudflare Workers when you need full CPython/Docker, bundled Postgres and automatic canary rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Is Deno Deploy still a Cloudflare Workers alternative?',
        answer:
          'Not for a new app. The Deno team announced on October 9, 2026 that it is joining Cloudflare, and Deno Deploy will be shut down in April 2027. Google Cloud Run, Fly.io, Vercel and AWS Lambda are the other common choices, and Gregale runs full Python, Node and Go apps that pause billing about a second after each request.',
      },
      {
        question: 'What is the best Cloudflare Workers alternative for Python and Docker APIs?',
        answer:
          'Google Cloud Run, Fly.io and Gregale run full Linux Docker containers without Pyodide or V8 isolate constraints. Gregale adds ~1s idle pause billing, bundled managed PostgreSQL with PITR rollback, and automatic 1%→100% 5xx canary rollbacks.',
      },
      {
        question: 'Does Gregale have a free plan without isolate limits?',
        answer:
          'Yes. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month on full Firecracker microVMs, stopping at the allowance rather than billing overage.',
      },
      {
        question: 'When is Cloudflare Workers still the better fit?',
        answer:
          'Stay on Cloudflare Workers when you need sub-10ms edge execution across 300+ global PoPs, zero egress charges, or tight integration with D1, KV, and Durable Objects.',
      },
    ],
  },
  {
    slug: 'migrate-aws-app-runner-service',
    title: 'How to migrate one AWS App Runner service without moving your database',
    summary:
      'Run a stateless App Runner API and Gregale side by side, check exact responses, then move a test client with a clear route back.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Is AWS App Runner being shut down?',
        answer:
          'AWS closed App Runner to new customers on April 30, 2026. Existing customers can still use it and create services; AWS did not announce a shutdown deadline in that notice.',
      },
      {
        question: 'Do I have to move my database when migrating from App Runner?',
        answer:
          'No. Move a stateless service independently if its new deployment can securely reach the existing database. Private VPC and IAM dependencies need a separate plan; ECS Express Mode is the AWS-native route to evaluate.',
      },
    ],
  },
  {
    slug: 'aws-app-runner-alternatives',
    alternativesTo: 'aws',
    title: 'AWS App Runner alternatives and replacements in 2026',
    summary:
      'AWS App Runner closed to new customers on April 30, 2026. Amazon ECS Express Mode, Gregale, Google Cloud Run, Render, Railway, Fly.io, DigitalOcean App Platform and Northflank compared on idle billing, bundled Postgres, previews and automatic rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Is AWS App Runner still available?',
        answer:
          'Only to existing customers. AWS closed App Runner to new customers on April 30, 2026; existing customers can keep using it, including creating new services, but AWS plans no new features and recommends Amazon ECS Express Mode for new users.',
      },
      {
        question: 'What replaces AWS App Runner?',
        answer:
          'Inside AWS, Amazon ECS Express Mode: one API call with a container image and two IAM roles sets up an ECS service on Fargate with a load balancer and auto scaling, and you pay for the resources it creates. Outside AWS, Gregale, Google Cloud Run, Render, Railway, Fly.io, DigitalOcean App Platform and Northflank run the same container.',
      },
      {
        question: 'What is the best AWS App Runner alternative with bundled PostgreSQL?',
        answer:
          'Render, Railway and Gregale bundle managed PostgreSQL without requiring separate RDS instances or VPC connectors. Gregale also adds ~1s idle pause billing, PR preview environments, hard monthly spend caps and automatic 1%→100% 5xx canary rollbacks.',
      },
      {
        question:
          'Do any AWS App Runner alternatives stop billing without manually pausing services?',
        answer:
          'Yes. Google Cloud Run scales idle revisions to zero when min instances is 0, and Gregale pauses each Firecracker microVM ~1 second after requests stop. On Gregale Free, Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month at $0.',
      },
      {
        question: 'When should I stay on AWS App Runner?',
        answer:
          'Existing customers can stay on AWS App Runner if their containers depend directly on AWS IAM roles, PrivateLink, Amazon RDS inside the same VPC, or consolidated AWS enterprise billing. New users who need to stay on AWS should look at Amazon ECS Express Mode, which AWS recommends instead.',
      },
    ],
  },
  {
    slug: 'digitalocean-app-platform-alternatives',
    alternativesTo: 'digitalocean',
    title: 'DigitalOcean App Platform alternatives in 2026',
    summary:
      'Gregale, Render, Railway, Fly.io, Heroku, Koyeb, Northflank, Google Cloud Run and self-hosted Coolify compared against DigitalOcean App Platform on backend free tiers, ~1s idle pause, Postgres pricing and canary rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question:
          'What is the best DigitalOcean App Platform alternative for intermittent backends?',
        answer:
          "Railway Serverless, Fly.io Machines, Koyeb and Gregale stop compute billing when idle rather than charging a flat monthly container rate 24/7. DigitalOcean's own Scale to Zero is in private preview, on request, for web services only. Gregale pauses ~1 second after each request, includes managed PostgreSQL on the $10 Hobby plan and enforces default 5xx canary rollbacks.",
      },
      {
        question: 'Does Gregale offer a free backend tier unlike DigitalOcean App Platform?',
        answer:
          'Yes. DigitalOcean App Platform free covers static sites only, whereas Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month on full Firecracker microVMs without overage billing.',
      },
      {
        question: 'When is DigitalOcean App Platform still the better fit?',
        answer:
          'Stay on DigitalOcean App Platform when your workloads run steady 24/7 traffic alongside existing DigitalOcean Droplets, Spaces buckets or Managed Databases.',
      },
    ],
  },
  {
    slug: 'replit-alternatives',
    alternativesTo: 'replit',
    title: 'Replit alternatives in 2026',
    summary:
      'Gregale, Railway, Render, Fly.io, Vercel and DigitalOcean App Platform compared for moving Replit and AI-built backends into Git-owned production with spend caps and automatic rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What is the best Replit alternative once my app moves to GitHub?',
        answer:
          'Railway, Render and Gregale deploy directly from GitHub with managed PostgreSQL. Gregale adds Firecracker microVM isolation, ~1s idle pause billing, hard monthly spend caps, scoped AI agent approval gates and automatic 1%→100% 5xx canary rollbacks.',
      },
      {
        question: 'Is there a free plan to try migrating off Replit?',
        answer:
          'Yes. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month at $0 and stops at the allowance rather than billing overages, with PR preview environments included.',
      },
      {
        question: 'When should I stay on Replit?',
        answer:
          'Stay on Replit when you want an integrated browser IDE and built-in visual workspace for rapid prototyping without managing local tools or Git workflows.',
      },
    ],
  },
  {
    slug: CURSOR_SLUG,
    title: 'Let Cursor deploy to production safely',
    summary:
      'Give Cursor a scoped Gregale `--agent` token via `GREGALE_TOKEN` and project rules in `AGENTS.md`, or connect it via `gregale mcp connect --client cursor`, with configurable approvals, budgets, undo and canary rollbacks.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How do I let Cursor deploy to Gregale without risking production?',
        answer:
          'Run `gregale key create cursor-agent --agent --approvals all`, set it as `GREGALE_TOKEN` in Cursor instead of relying on your personal `gregale login`, add `AGENTS.md` via `gregale init --agents`, and let Gregale enforce approval links, per-agent spend caps and 1% canary rollbacks in the API.',
      },
      {
        question: 'Does Cursor support Gregale’s MCP server?',
        answer:
          'Yes. Run `gregale mcp connect --client cursor` to connect Cursor to `https://api.gregale.dev/mcp` over OAuth.',
      },
      {
        question: 'Are `.cursorrules` enough to stop unsafe production commands?',
        answer:
          'No. Give Cursor a dedicated agent key and explicitly require production approval. The Gregale API checks the configured categories and any additional organization requirements.',
      },
    ],
  },
  {
    slug: CODEX_SLUG,
    title: 'Let OpenAI Codex deploy to production safely',
    summary:
      'Configure Codex with a dedicated `gregale key create codex-agent --agent --approvals all` token in `GREGALE_TOKEN`, sandbox network access in `~/.codex/config.toml`, and `AGENTS.md` deploy rules enforced by Gregale API guardrails.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How do I connect OpenAI Codex to Gregale safely?',
        answer:
          'Create a scoped `--agent` key with `gregale key create codex-agent --agent --approvals all`, pass it in `GREGALE_TOKEN`, run `gregale init --agents`, and allow outbound CLI access in `~/.codex/config.toml` under `[sandbox_workspace_write]` (`network_access = true`).',
      },
      {
        question: 'Why use `--non-interactive --json` with Codex?',
        answer:
          'In `--non-interactive --json` mode, `gregale` never pauses for prompts or opens a browser login flow and emits structured JSON error codes on stderr so Codex can inspect errors cleanly.',
      },
      {
        question: 'Can I undo scaling or env changes Codex made?',
        answer:
          'Yes. `gregale mcp connection undo` reverts non-code mutations such as scaling limits, environment variables, crons and domains logged over the last 7 days.',
      },
    ],
  },
  {
    slug: GEMINI_CLI_SLUG,
    title: 'Let Gemini CLI deploy to production safely',
    summary:
      'Authenticate Gemini CLI with a scoped Gregale `--agent` key, load `AGENTS.md` via `.gemini/settings.json`, and configure Gregale’s human approvals, budget previews, undo and 5xx canary rollbacks in production.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How does Gemini CLI load Gregale deployment instructions?',
        answer:
          'Running `gregale init --agents` updates `AGENTS.md` and configures `.gemini/settings.json` when a `.gemini/` directory exists so Gemini CLI reads `AGENTS.md` automatically.',
      },
      {
        question: 'What if I use a personal Google AI account instead of Enterprise Gemini CLI?',
        answer:
          'Free and Google AI Pro/Ultra accounts use Antigravity rather than standalone Gemini CLI; see the Antigravity guide at `/docs/antigravity`. Both share the same `--agent` key and API guardrails.',
      },
      {
        question: 'Can Gemini CLI roll back both code and Postgres after a failed migration?',
        answer:
          'Yes, on paid plans: `gregale rollback --restore-databases` restores managed PostgreSQL to the release point in time and switches the app with earlier code.',
      },
    ],
  },
  {
    slug: REALTIME_SCALE_ZERO_SLUG,
    title: 'Host WebSocket and SSE apps that scale to zero without dropping connections',
    summary:
      'Gregale managed realtime holds client WebSocket and SSE sockets plus heartbeats at the edge while your backend microVM parks at zero billed compute, waking only on client messages or publishes. Core endpoints are in beta on every paid plan; resumable v2, history and channel rules are in per-account preview.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'Can I host a WebSocket app on a platform that scales to zero without dropping connections?',
        answer:
          'Yes, with managed realtime on Gregale’s paid plans (beta). Gregale holds the WebSocket or SSE connection and answers heartbeats at the edge, so clients stay connected while your app is parked and unbilled. The app wakes only when a client sends a message or your backend publishes one.',
      },
      {
        question: 'Can WebSocket and SSE clients stay connected while the backend scales to zero?',
        answer:
          'Yes. With managed realtime (in beta on paid plans), Gregale holds the client WebSocket or SSE socket and answers heartbeats at the edge while your app parks unbilled. Client frames invoke your `/realtime/message` callback, and `gregale realtime publish` pushes updates without keeping the app pinned open.',
      },
      {
        question: 'How is managed realtime priced on Gregale?',
        answer:
          'There is no separate per-connection surcharge. Core realtime is included on Hobby (`200` concurrent connections), Pro (`1,000`), and Scale (`5,000`); delivered messages count toward monthly app egress.',
      },
      {
        question: 'When should I use self-managed WebSockets instead of managed realtime?',
        answer:
          'Use `gregale app <slug> --websocket-enabled` for constant, high-frequency streams such as real-time games or audio signaling where the microVM needs to stay running anyway, or if you need GA retained history before your account has the resumable preview enabled.',
      },
    ],
  },
  {
    slug: INBOUND_WEBHOOKS_SLUG,
    title: 'Never miss a Stripe webhook while your server is down or scaled to zero',
    summary:
      'Gregale verifies Stripe and HMAC-SHA256 webhooks at the edge while your app is parked, persists them to a durable invocation queue, immediately responds `202 Accepted`, and delivers them with async retries and dead-letter replay on Hobby, Pro and Scale.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-14',
    faq: [
      {
        question:
          'How do I make sure I never miss Stripe webhooks while my server is down or restarting?',
        answer:
          'Put a durable receiver in front of your app. On Gregale (Hobby, Pro and Scale), the edge verifies the Stripe signature, stores the event and answers `202 Accepted` even while your app is parked or restarting, then wakes the app and delivers the event with retries. Deliveries that keep failing go to a dead-letter queue you can replay with `gregale dlq replay`.',
      },
      {
        question: 'How does Gregale handle Stripe webhooks when my backend is scaled to zero?',
        answer:
          'On Hobby, Pro and Scale, Gregale verifies the Stripe signature at the edge before waking your app, records the durable receipt with event-ID deduplication, answers `202 Accepted` immediately, and then wakes the app to POST the payload to `delivery_path`.',
      },
      {
        question: 'Why does Gregale omit Stripe-Signature when delivering queued webhooks?',
        answer:
          'The original timestamp inside `Stripe-Signature` can expire during a cold start or async retry. Gregale verifies the provider signature before returning `202`, strips caller-supplied `X-Gregale-Webhook-*` and `X-Gregale-Event-*` headers on public routes, and sets `X-Faas-Invocation-Source: inbound_webhook`.',
      },
      {
        question: 'What happens when a webhook handler fails or secrets rotate?',
        answer:
          'Handler errors, `408` and `429` trigger async retries and dead-letter storage replayable with `gregale dlq replay`. Secret rotation keeps the old secret valid for 24 hours without changing the endpoint URL.',
      },
    ],
  },
  {
    slug: EDGE_CACHE_SLUG,
    title: 'Cache API responses at the edge without setting up Cloudflare or Varnish',
    summary:
      'Serve repeat public API reads while your app is parked. Choose the freshness window, limit refreshes to running instances, and purge cached responses when data changes.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'How can I cache my API responses at the edge without setting up Cloudflare or Varnish myself?',
        answer:
          'On Gregale, `gregale edge cache` caches public `GET` and `HEAD` responses at the platform gateway, with freshness windows, `stale-while-revalidate`, `stale-if-error` and `Cache-Tag` purges. Fresh hits are served without waking your app, and requests with credentials or responses marked private are never cached.',
      },
      {
        question: 'Do edge cache hits wake my app or count toward compute billing?',
        answer:
          'Fresh cache hits skip app execution. A stale hit can start a background refresh that wakes the app. Enable refresh only while the app is running to keep a parked app asleep during the configured stale window. Delivered bytes count toward monthly egress.',
      },
      {
        question: 'How does Gregale prevent leaking authenticated responses from the cache?',
        answer:
          'Requests with credentials such as `Authorization`, an API key, or an application cookie bypass the cache. Responses carrying `Set-Cookie`, `Cache-Control: no-store`, or `Cache-Control: private` are never cached, and cache keys isolate deployment cohorts and query parameter order.',
      },
      {
        question: 'Can I invalidate cached API responses by tag across routes?',
        answer:
          'Yes. Emit `Cache-Tag` headers on cacheable origin responses (stripped before clients see them) and run `gregale edge cache purge <app> --tag <tag>`. Purges are written to a replayable ledger verifiable at `/v1/apps/{slug}/policy/status`.',
      },
    ],
  },
  {
    slug: OUTBOUND_RELAY_SLUG,
    title: 'Call Stripe, OpenAI and third-party APIs without API keys in your app',
    summary:
      'Gregale outbound integrations (in preview per account on Hobby, Pro and Scale) inject sealed `Authorization` credentials outside your microVM at `$GREGALE_OUTBOUND_URL`, enforcing method/path allowlists, circuit breakers and daily request budgets.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question:
          'How can my app call Stripe or OpenAI without holding API keys in environment variables?',
        answer:
          'In the outbound integrations preview (Hobby, Pro and Scale, enabled per account), you upload the `Authorization` header once to Gregale, bind the integration to an app, and call `$GREGALE_OUTBOUND_URL/i/{id}/...` with no credentials in the container.',
      },
      {
        question: 'What guardrails can the outbound relay enforce?',
        answer:
          'Each integration enforces public-IP-only HTTPS origins, allowed HTTP methods and path prefixes (which app bindings can only narrow), per-second rate limits, circuit breakers and optional `daily_request_limit` caps per integration and per app.',
      },
      {
        question: 'Is outbound relay available for every third-party SDK?',
        answer:
          'It is currently in per-account preview and works for HTTPS APIs authenticated with an `Authorization` header. Providers needing custom HMAC request signing headers or client mTLS certificates should keep using `gregale secrets`.',
      },
    ],
  },
  {
    slug: OPENAPI_GATE_SLUG,
    title: 'Catch breaking OpenAPI changes before they get deployed',
    summary:
      'Validate OpenAPI changes with `gregale api spec preview`, `diff` and hash-pinned `apply`—exiting `2` on breaks and `3` on `UNKNOWN` schema changes while blocking promotion—and probe up to ten `x-gregale-hosting-check: true` GET routes on the exact candidate.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'How can I catch breaking API changes before they get deployed?',
        answer:
          'Diff your OpenAPI spec on every deploy and stop the release on a break. Gregale does this with `gregale api spec preview` and `gregale api spec diff`: a confirmed break, such as dropping a required response field, exits with code `2` and blocks promotion, and an ambiguous schema edit exits `3`. It can also probe up to ten read-only routes on the new version before traffic moves.',
      },
      {
        question: 'How does Gregale block breaking OpenAPI changes before deployment?',
        answer:
          'Run `gregale api spec preview`, `diff` and hash-pinned `apply --confirm --preview-sha256`. Confirmed breaks such as dropping a `required` response field exit with code `2`, while ambiguous `oneOf`, `anyOf`, `enum`, or `format` edits report `UNKNOWN` with exit code `3` and block promotion.',
      },
      {
        question: 'How do pre-promotion OpenAPI route checks handle authenticated endpoints?',
        answer:
          'Mark up to ten static, read-only `GET` operations with `x-gregale-hosting-check: true`. Gregale probes the exact new candidate and treats `2xx`, `3xx`, `401`, and `403` as passes while failing `404`, `429`, and `5xx`, proving auth-gated routes exist without storing test credentials.',
      },
      {
        question: 'Do OpenAPI checks replace runtime canary rollouts?',
        answer:
          'No. Route checks confirm candidate reachability and exit `2`/`3` rules catch static schema regressions before traffic shifts, while Gregale canary rollouts monitor real production error rates after promotion.',
      },
    ],
  },
  {
    slug: CODE_WORKFLOWS_SLUG,
    title: 'Durable multi-step workflows with retries, without running Temporal',
    summary:
      'Write durable retries, multi-day sleeps (30 days on Hobby, 90 on Pro, 365 on Scale), and event waits as plain async functions in Node, Python or Go that hold zero running VM while parked (in preview on Hobby and up).',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'I need reliable multi-step background workflows with retries. Is there something simpler than Temporal?',
        answer:
          'If you deploy on Gregale, yes: code-first workflows (preview, Hobby and up) let you write retries, multi-day sleeps and waits for outside events as ordinary async functions in Node, Python or Go, with no Temporal cluster to run. Runs park with no compute between steps and replay from recorded step results when they resume.',
      },
      {
        question: 'Do durable code workflows keep a VM running while sleeping for days?',
        answer:
          'No. In this Hobby+ preview, `wf.sleep` and `wf.waitForEvent` park the workflow run with zero compute running and replay the function from stored step results once a timer fires or an event arrives.',
      },
      {
        question: 'Which languages support code-first workflows on Gregale?',
        answer:
          'Node (`@gregale/sdk-node/workflows`), Python (`faas_sdk.workflows`), and Go (`github.com/gregale-dev/gregale-go`), with local in-process test runners (`runWorkflowLocally`) included.',
      },
      {
        question: 'What limits apply to a code-first workflow run?',
        answer:
          'A run can execute up to 1,000 operations and record 1.5 MiB total, with 960 KiB of JSON per step call result and workflow output. Store larger artifacts in object storage and return their keys.',
      },
    ],
  },
  {
    slug: 'temporal-alternatives',
    title: 'Temporal alternatives in 2026: durable workflows without Workers',
    summary:
      'Temporal, Inngest, Trigger.dev, Hatchet, Restate, DBOS, Cloudflare, AWS and Gregale compared by where your code runs, what they bill and how long a run sleeps.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Do I have to run my own servers with Temporal Cloud?',
        answer:
          'Temporal Cloud runs the Temporal Service, but you run the Workers that execute your workflow and activity code. Serverless Workers, which Temporal starts on AWS Lambda or Google Cloud Run when a task queue has work, were in public preview on December 6, 2026.',
      },
      {
        question: 'What is a Temporal alternative that does not need Workers?',
        answer:
          'Inngest, Hatchet and Upstash Workflow call code you host over HTTP; Trigger.dev runs your TypeScript tasks on its own machines; Cloudflare Workflows and AWS Lambda durable functions run the code on their serverless platforms; DBOS is a library on your Postgres. On Gregale, workflows run inside your Node, Python or Go app, which scales to zero between calls.',
      },
      {
        question: 'How does Temporal Cloud bill a workflow that sleeps?',
        answer:
          'It bills Actions, from $50 per million: a workflow start, each activity started or retried, and each timer started. A run with three activities and one sleep is 5 Actions. Storage is billed separately.',
      },
      {
        question: 'Can a Gregale workflow sleep as long as a Temporal workflow?',
        answer:
          'A Gregale sleep or wait can last 30 days on Hobby, 90 on Pro and 365 on Scale. Temporal’s pricing pages do not state a maximum.',
      },
    ],
  },
  {
    slug: 'inngest-alternatives',
    title: 'Inngest alternatives in 2026: compared by what each one bills',
    summary:
      'Inngest bills executions; Trigger.dev, Hatchet, Upstash, Cloudflare, Vercel, Temporal and Gregale bill seconds, runs, steps, events or Actions, compared.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What counts as an Inngest execution?',
        answer:
          'Inngest says an execution is one function run or one step execution, so a run with five steps uses six. The Free plan includes 50,000 a month; Pro is $99 a month for 1 million, then $50 per million.',
      },
      {
        question: 'Which Inngest alternative bills least for many-step runs?',
        answer:
          'Engines that do not bill per step: Trigger.dev bills compute seconds plus $0.000025 a run, and Gregale bills the seconds the app is awake. Hatchet bills runs, but its pricing page does not say how a multi-step workflow counts.',
      },
      {
        question: 'Is there an Inngest alternative for Python and Go apps?',
        answer:
          'Yes. Temporal, DBOS and Gregale support Python and Go; Inngest itself links Python and Go SDKs too. Trigger.dev tasks are TypeScript.',
      },
    ],
  },
  {
    slug: 'trigger-dev-alternatives',
    title: 'Trigger.dev alternatives in 2026 for Python, Go and in-app workflows',
    summary:
      'Trigger.dev runs TypeScript tasks on its machines. For Python, Go or code in your own app: Inngest, Hatchet, Temporal, DBOS, Cloudflare, AWS Lambda, Gregale.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Does Trigger.dev bill for waits?',
        answer:
          'No. Trigger.dev says a wait longer than 5 seconds does not count towards compute usage at all, and runs have no maximum duration.',
      },
      {
        question: 'Can Trigger.dev run Python?',
        answer:
          'Tasks are TypeScript; Trigger.dev supports running Python scripts from inside a TypeScript task. For workflows written in Python, look at Inngest, DBOS, Temporal or Gregale.',
      },
      {
        question: 'What is a Trigger.dev alternative that runs inside my own app?',
        answer:
          'Inngest calls functions in your app over HTTP, DBOS is a library on your Postgres, and on Gregale the workflow is a handler in your own Node, Python or Go app that scales to zero between calls.',
      },
    ],
  },
  {
    slug: 'workflow-sleep-3-days-cost-compared',
    title: 'What a workflow that sleeps for 3 days costs on 10 engines',
    summary:
      'A run with 3 steps and a 3-day sleep, priced on Temporal, Inngest, Trigger.dev, Cloudflare, Vercel, AWS, Upstash and Gregale at 1,000 and 10,000 runs a month.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Do workflow engines bill compute while a workflow sleeps?',
        answer:
          'None of the engines compared does. Some bill the sleep as a unit: an Upstash sleep is one billed step, a Vercel sleep is 2 events, a Temporal timer is one Action, and a Step Functions Wait state is one state transition. Cloudflare counts a sleeping instance’s state as storage.',
      },
      {
        question: 'What does a workflow with a 3-day sleep cost at 10,000 runs a month?',
        answer:
          'At list prices on December 6, 2026, the engine fee is $0 on the free tiers of Inngest, Trigger.dev, Hatchet and Cloudflare Workers, $0.40 on Upstash or Lambda durable functions, $1.40 on Step Functions, $2.50 on Temporal Cloud and $2.80 on Vercel Workflow. Hosting for the step code is extra on most of them.',
      },
      {
        question: 'What does a sleeping workflow cost on Gregale?',
        answer:
          'Nothing while it sleeps: the app pauses about a second after its last call and is not billed. A 4-step run with a 90-second sleep was billed 0.0010 GB-hours, about 7 seconds of a 520 MB instance. Workflows need Hobby ($10 a month); one Hobby app holds 100 sleeping runs, Pro 1,000.',
      },
    ],
  },
  {
    slug: 'workflow-human-approval-step',
    title: 'Add a human approval step to a workflow that waits for days',
    summary:
      'Pause a workflow until a person approves with waitForEvent: the run parks with no server for up to 365 days and resumes on an event. Node, Python, Go.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I make a workflow wait for a human approval on Gregale?',
        answer:
          'Call wf.waitForEvent with an event name and a timeout (wait_for_event in Python, faas.WorkflowWaitForEvent in Go). The run parks with no instance held. gregale workflow events RUN_ID approved --payload JSON resumes it with that payload; on timeout the wait returns null.',
      },
      {
        question: 'How long can a workflow wait for approval?',
        answer:
          'Up to 30 days on Hobby, 90 on Pro and 365 on Scale. Without a timeout, the wait lasts the plan maximum.',
      },
      {
        question: 'What happens if the approval arrives before the workflow reaches the wait?',
        answer:
          'The event is kept for the wait that asks for it. In the December 6, 2026 test the event was sent during a sleep, and the wait took it the moment the sleep ended.',
      },
    ],
  },
  {
    slug: 'retry-failed-workflow-step',
    title: 'Retry one failed workflow step without re-running the others',
    summary:
      'Retry a failed step in place with gregale workflow retry, or catch WorkflowStepError in a code-first workflow. Earlier steps don’t run again. Tested.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I retry only the failed step of a workflow on Gregale?',
        answer:
          'For a workflow declared as a step list, run gregale workflow retry RUN_ID STEP --wait. It keeps the run ID, input and attempt history, adds one attempt, and reopens the steps that depend on it. The API is POST /v1/workflows/runs/{id}/steps/{step}/retry.',
      },
      {
        question: 'Can I retry a step of a code-first workflow?',
        answer:
          'Not with gregale workflow retry, which only accepts steps that call an HTTP handler. Catch WorkflowStepError in the workflow and run the step again under a new name, after a sleep or an operator event, or start a new run.',
      },
      {
        question: 'Does a retried step run the earlier steps again?',
        answer:
          'No. Their results are recorded, so a retry runs the failed step and the steps after it. In the December 6, 2026 test the extract step did not run again when load was retried.',
      },
    ],
  },
  {
    slug: 'workflow-sleep-days-without-idle-server',
    title: 'Sleep a workflow for days without paying for an idle server',
    summary:
      'Use a durable sleep instead of setTimeout or a polling cron: the run parks, the app scales to zero, and the code resumes after the sleep. Tested on Gregale.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I wait 3 days between two steps without a server running?',
        answer:
          "Put the wait in a durable workflow: await wf.sleep('reminder', '3d') on Gregale. The call records a timer and returns, the app pauses and later parks, and Gregale calls the workflow again when the timer fires.",
      },
      {
        question: 'Is a sleeping workflow billed on Gregale?',
        answer:
          'No. The app pauses about a second after its last call and parks after its idle timeout; neither state is billed. A run with a 90-second sleep was billed about 7 seconds of compute in total.',
      },
      {
        question: 'How many workflows can sleep at once on Gregale?',
        answer:
          'Per app, Hobby holds 100 runs that are sleeping or waiting for an event beyond the 10 it runs at once, Pro 1,000 beyond 50, and Scale 10,000 beyond 200.',
      },
    ],
  },
  {
    slug: 'durable-workflows-python-fastapi',
    title: 'Durable workflows in Python with FastAPI, without Celery or Temporal',
    summary:
      'Write retries, multi-day sleeps and approval waits as one async function in FastAPI: the full app, deploy, production run and local test with the Python SDK.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I install the Gregale Python SDK?',
        answer:
          'Install gregale-sdk from GitHub pinned to a commit (gregale-sdk @ git+https://github.com/gregale-dev/gregale-python@COMMIT) and import faas_sdk. Do not pip install faas-sdk or faas_sdk: that PyPI name belongs to an unrelated package.',
      },
      {
        question: 'How do I serve a workflow from a FastAPI app?',
        answer:
          'serve_workflows([...]) returns an ASGI app. Route POST /WORKFLOW_NAME to it and everything else to FastAPI, and declare the workflow in gregale.yaml with code: run: WORKFLOW_NAME.',
      },
      {
        question: 'Can I test a Python workflow without deploying it?',
        answer:
          'Yes. run_workflow_locally(definition, input, events={...}) runs it in-process: sleeps finish at once and waits take the events you pass or time out.',
      },
    ],
  },
  {
    slug: 'durable-workflows-go',
    title: 'Durable workflows in Go without a Temporal cluster',
    summary:
      'A complete Go net/http program with parallel steps, a sleep, retries and an operator-approved retry, deployed and run on Gregale. No Workers to operate.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do durable workflows work in Go without suspendable functions?',
        answer:
          'The Gregale Go SDK unwinds the workflow function at its first new step, sleep or wait, and Gregale calls it again when the next piece is due. Recorded steps return their saved results, so code outside steps must be deterministic.',
      },
      {
        question: 'How do I run steps in parallel in a Go workflow?',
        answer:
          'faas.WorkflowParallel(wf, steps...) runs them concurrently in one call and returns their results in order; decode each with faas.WorkflowDecode.',
      },
      {
        question: 'How do I install the Gregale Go SDK?',
        answer:
          'go get github.com/gregale-dev/gregale-go@latest. The v0.1.0 release has DefineWorkflow, WorkflowStep, WorkflowParallel, Sleep, WorkflowWaitForEvent and ServeWorkflows.',
      },
    ],
  },
  {
    slug: 'scheduled-workflow-retries-overlap',
    title: 'Scheduled multi-step workflows with retries and overlap protection',
    summary:
      'Put a schedule on a multi-step workflow: steps retry on their own, overlap: skip records skipped_overlap, and schedule replay runs a skipped occurrence later.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What happens when a scheduled workflow is still running at its next fire?',
        answer:
          'With overlap: skip, the default, Gregale skips that minute and records it as skipped_overlap in gregale workflow schedule history. overlap: allow lets runs overlap up to the app’s concurrent-run limit.',
      },
      {
        question: 'Can I run a skipped scheduled occurrence later?',
        answer:
          'Yes. gregale workflow schedule replay --app APP --occurrence-id ID starts it with the current workflow; add --dry-run to check first. While the overlapping run is still going, the dry run answers overlap_active.',
      },
      {
        question: 'Are missed schedules caught up after downtime?',
        answer:
          'No. Minutes missed while the scheduler was down are discarded rather than queued; replay a skipped occurrence explicitly if it must run.',
      },
    ],
  },
  {
    slug: 'durable-workflows-nodejs',
    title: 'Durable workflows in Node.js with Hono or Express',
    summary:
      'A Node.js workflow with steps, parallel calls, a sleep and an event, served from Hono or Express, deployed on Gregale and tested with node --test.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I add durable workflows to an Express app?',
        answer:
          'Wrap serveWorkflows([...]) with toNodeListener and mount it on POST /WORKFLOW_NAME before express.json(). If the JSON parser runs first, it consumes the request body and the workflow call hangs.',
      },
      {
        question: 'How do I install the Gregale Node SDK?',
        answer:
          'It is not on npm yet. Clone gregale-dev/gregale-js, build packages/sdk-node, npm pack it, commit the tarball as packages/gregale-sdk.tgz and npm install it. The SDK needs Node 22.10 or newer.',
      },
      {
        question: 'Can I test a Node workflow without deploying it?',
        answer:
          'Yes. runWorkflowLocally(definition, input, { events }) runs it in-process: sleeps finish at once and waits take the events you pass or time out. It works with node --test.',
      },
    ],
  },
  {
    slug: 'ai-agent-workflow-human-approval',
    title: 'AI agent workflow with human approval and retried tool calls',
    summary:
      "Run an AI agent as a durable workflow: model and tool calls are recorded steps, risky actions wait for approval, and a crash doesn't repeat a refund.",
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-16',
    faq: [
      {
        question: 'How do I stop an AI agent from repeating actions after a crash?',
        answer:
          'Put each model call and each tool call in a workflow step. A finished step returns its recorded result when the run resumes, so the model is not called again for the same plan. Pass the step idempotency key to payment and email APIs, because a step can run more than once.',
      },
      {
        question: 'How does an AI agent wait for a person to approve an action?',
        answer:
          'Call waitForEvent with one event name per action, such as decision_1, and a timeout. The reviewer’s button sends that action’s event to the run through the events API, and null means the timeout passed. A name per action keeps a late click from answering a later action.',
      },
      {
        question: 'What happens when the model API rate-limits a workflow step?',
        answer:
          'The step throws and is retried with exponential back-off. In our test the model answered 429 twice and the third attempt succeeded, with the step set to 4 attempts.',
      },
    ],
  },
  {
    slug: 'workflow-wait-for-webhook',
    title: 'Pause a workflow until a webhook arrives (Stripe, GitHub, any API)',
    summary:
      'Start the payment in a step, pass the run ID as metadata, wait for an event, and let your verified webhook handler send it. Timeout path included.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How does a webhook find the right workflow run?',
        answer:
          'Give the provider the run ID as metadata, for example metadata.run_id on a Stripe PaymentIntent. The webhook handler verifies the signature, reads the run ID back and sends the event to /v1/workflows/runs/RUN_ID/events.',
      },
      {
        question: 'What if the webhook arrives before the workflow starts waiting?',
        answer:
          'Gregale keeps an event sent before the wait starts, and the wait returns it as soon as it begins.',
      },
      {
        question: 'How do I keep a resent webhook from counting twice?',
        answer:
          'Send the event with the provider’s event ID as the Idempotency-Key header. A repeat with the same key and body is the same event.',
      },
    ],
  },
  {
    slug: 'poll-api-until-job-done-workflow',
    title: 'Poll an API until a job finishes, without a cron or a worker',
    summary:
      'A durable workflow loop that checks an export in a step, sleeps between checks and stops when it is done or after a set number of checks.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I poll an API from a durable workflow?',
        answer:
          'Loop: check the status in a step, return when it is done, otherwise sleep and check again. Names repeat in a loop, so Gregale records check, check#2, check#3, and earlier checks are not repeated on replay.',
      },
      {
        question: 'How many times can one workflow run poll?',
        answer:
          'A run records at most 1,000 operations and each loop turn uses 2, a check and a sleep, so just under 500 checks. Every 5 minutes for a day fits; every minute for a day does not.',
      },
    ],
  },
  {
    slug: 'vercel-workflow-cloudflare-workflows-alternatives',
    title: 'Vercel Workflow and Cloudflare Workflows alternatives in 2026',
    summary:
      'Where the workflow code runs, how it bills, steps per run and the longest sleep for Vercel Workflow, Cloudflare Workflows, Inngest, Trigger.dev and Gregale.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Can Vercel Workflow run outside Vercel?',
        answer:
          'Yes, through another World. The Workflow SDK uses the Vercel World on Vercel; elsewhere you pick one such as the Postgres World and run it yourself.',
      },
      {
        question: 'Does Cloudflare Workflows charge while a workflow sleeps?',
        answer:
          'A sleeping or waiting workflow uses no CPU time. Steps and storage are billed: Workers Paid includes 500,000 steps a month, then $0.80 per 100,000.',
      },
      {
        question: 'Is there a Vercel Workflow alternative for Python or Go?',
        answer:
          'Vercel’s Python support is in beta. Gregale runs code-first workflows inside Node, Python and Go apps, and Inngest has TypeScript, Python, Go and Kotlin SDKs.',
      },
    ],
  },
  {
    slug: 'change-workflow-code-while-runs-in-flight',
    title: 'Change workflow code safely while runs are in flight',
    summary:
      'A deploy that renames workflow steps leaves sleeping runs on the old code. What still breaks replay, the nondeterministic workflow error, and how to ship.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What happens to running workflows when I deploy new code on Gregale?',
        answer:
          'Each run stays pinned to the deployment that started it, so a sleeping or waiting run resumes on its old code and finishes there. Runs started after the deploy use the new code.',
      },
      {
        question: 'What is a nondeterministic workflow error?',
        answer:
          'The workflow function replayed and asked for a different operation than the one recorded at that position, for example because it branched on Math.random() outside a step. Gregale stops the run as dead instead of returning a wrong result.',
      },
      {
        question: 'How do I move a waiting run onto fixed workflow code?',
        answer:
          'Pinned runs keep their code, bugs included. Cancel the run with gregale workflow cancel RUN_ID and start a new one; it gets a new run ID and new idempotency keys, so check its steps are safe to repeat.',
      },
    ],
  },
  {
    slug: 'celery-bullmq-to-durable-workflows',
    title: 'Move from Celery or BullMQ to durable workflows',
    summary:
      'Port a Celery chain or a BullMQ flow to one workflow function: tasks become steps, groups become gather, countdowns become sleeps. Both ports tested.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'What replaces a Celery chord in a durable workflow?',
        answer:
          'Run the header tasks as steps inside asyncio.gather, then put the chord body after the gather. The gathered results are what the body received.',
      },
      {
        question: 'Why not use a long Celery countdown for a 3-day delay?',
        answer:
          'Celery’s docs say ETA and countdown tasks wait in the worker’s memory and are not recommended for the distant future. With Redis, a countdown longer than the 1-hour visibility timeout is delivered again. A workflow sleep holds no worker and no message.',
      },
      {
        question: 'What replaces a BullMQ FlowProducer parent and getChildrenValues?',
        answer:
          'Run the children as steps inside Promise.all; the array it returns is what getChildrenValues gave the parent. The parent’s work is the code after it.',
      },
    ],
  },
  {
    slug: SECRET_ROTATION_SLUG,
    title: 'Rotate your database password and secrets without restarting your app',
    summary:
      'New instances start with the new value before the old ones stop. In our test 0 of 90 requests failed. Includes database logins and leaked-key checks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I rotate my database password without restarting or taking down my app?',
        answer:
          'Keep the old password valid until every instance has switched, then revoke it. For managed Postgres on Gregale, `gregale postgres bindings rotate BINDING_ID --wait` does exactly that: both logins work while the binding reports `rotation_pending`, and the old one is revoked only after the runtime refresh is confirmed. For other secrets, `gregale env rotate --restart` swaps instances with a draining rolling restart, and apps that handle a reload signal can pick up the new value in-process.',
      },
      {
        question: 'Can a restored scale-to-zero snapshot serve an old secret after rotation?',
        answer:
          'No. Rotating or deleting a secret immediately invalidates existing memory snapshots, forcing the next wake to cold-boot with the current secret versions before taking a fresh snapshot.',
      },
      {
        question: 'How does zero-restart secret reload verify my app updated its pools?',
        answer:
          'Images with `com.gregale.secret-reload-signal` receive an atomic mode-`0400` snapshot file and process signal, and POST a generation-scoped self-attestation to `FAAS_SECRETS_RELOAD_ACK_ENDPOINT` checked by `--wait-for-ack`.',
      },
      {
        question: 'What happens if my image does not handle reload signals?',
        answer:
          'Use `gregale env rotate --restart` for a draining rolling replacement. Commands with `--wait-for-ack` intentionally fail non-zero rather than pretending a non-reloading container rotated.',
      },
      {
        question:
          'Does the old database password stop working as soon as I rotate a managed Postgres credential?',
        answer:
          'No. `gregale postgres bindings rotate BINDING_ID --wait` keeps the previous login valid until Gregale confirms the rolling runtime refresh, then revokes it. The binding reports `rotation_pending` while both logins work, and the `rest-api-postgres` starters adopt the new credential by swapping their connection pool in-process.',
      },
    ],
  },
  {
    slug: INTERNAL_SERVICES_SLUG,
    title: 'Let your services talk to each other privately without a VPC or Kubernetes',
    summary:
      'Give each service a private name, decide who may call it, and let it sleep when nobody does. The setup, measured call times, and when you still need a VPC.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-22',
    faq: [
      {
        question:
          'How do I let my services talk to each other privately without setting up a VPC or Kubernetes?',
        answer:
          'On Gregale, apps in the same account already reach each other privately on every plan: each app gets the other services’ URLs as `GREGALE_SERVICE_*_URL` environment variables and `.internal` names, with no VPC or subnets to configure. You can limit which apps may call a service, and on which methods and paths, and PR previews are denied by default.',
      },
      {
        question: 'Do I need a VPC or private DNS setup for internal service calls on Gregale?',
        answer:
          'No. Same-account apps reach one another privately on every plan via auto-injected `GREGALE_SERVICE_*_URL` environment variables, `*.svc.gregale:10081`, and `.internal` aliases with no VPC or subnets to configure.',
      },
      {
        question: 'How do I stop other apps or PR previews from calling internal services?',
        answer:
          'Set `x-gregale-allow-callers` and `x-gregale-allow-call-scopes` on target services to enforce allowed callers, HTTP methods and path prefixes before waking the target VM. PR previews also default to `preview_service_policy: deny`.',
      },
      {
        question: 'Can internal calls use HTTPS and signed caller identities?',
        answer:
          'Yes: `x-gregale-service-transport: https` enables `https://<service>.internal` with automatic CA bundles (rolling out per account), and signed 30-second EdDSA `X-Faas-Caller-Assertion` headers are available in preview.',
      },
    ],
  },
  {
    slug: COMPANIONS_SLUG,
    title: 'Run OpenTelemetry, Datadog and proxy sidecars on a PaaS without Kubernetes',
    summary:
      'Declare built-in `opentelemetry`, `sentry` or `datadog-dogstatsd` presets or custom `@sha256` sidecars in `gregale.yaml` with loopback discovery, startup probes, Unix socket directories and per-companion `env_secrets` allowlists.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'How many sidecars can run alongside my app in one microVM?',
        answer:
          'Each deployment can declare up to four long-running companions plus one one-shot setup helper under `companions:` in `gregale.yaml` or `gregale.toml`.',
      },
      {
        question: 'Do companions inherit my main app secrets automatically?',
        answer:
          'No. Each companion receives only secrets explicitly granted in its own `env_secrets` block and never inherits the main app secret set automatically.',
      },
      {
        question: 'Are companion ports exposed publicly or only on loopback?',
        answer:
          'Declaring `port` binds loopback discovery (`FAAS_WORKLOAD_<NAME>_ADDR`) and opens `<app>--<companion>.<apps domain>` publicly. Omit `port` to use shared Unix sockets without opening a hostname, or protect `@app` hosts with edge rules.',
      },
    ],
  },
  {
    slug: PULL_QUEUE_WORKERS_SLUG,
    title: 'Run queue workers in production without managing RabbitMQ or SQS',
    summary:
      'Long-running workers consume Gregale queues without an HTTP listener using `leases`, `ack`, `nack` and `extend`, preview SDK auto-heartbeating (`consumeQueue`), `queue_depth` autoscaling and `gregale:queues` workload tokens that block staging/preview code.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'What’s the easiest way to run queue workers in production without managing RabbitMQ or SQS?',
        answer:
          'Use a platform with a managed queue. On Gregale, a worker with no HTTP listener long-polls a pull queue, leases a batch of messages, keeps the lease alive while it works and acks when done, and the platform autoscales workers on queue depth. Where workload identity is enabled, workers authenticate with a short-lived token instead of stored keys, and staging or PR preview code cannot lease production messages.',
      },
      {
        question: 'How do pull queue workers authenticate without storing API keys in the image?',
        answer:
          'Workers inside a Gregale microVM fetch a short-lived workload-identity token for `gregale:queues` from the guest loopback endpoint (where workload identity is enabled), keeping long-lived keys out of images.',
      },
      {
        question: 'Can a staging deploy or PR preview accidentally drain production queue jobs?',
        answer:
          'No. Workload-identity queue leases only succeed for production deployments; staging or preview apps receive `401` if they try to lease production messages.',
      },
      {
        question: 'What happens if a worker scales in or crashes mid-message?',
        answer:
          'The platform tracks lease ownership to avoid stopping busy instances first during scale-in, and if an instance stops or fails, its leases end so messages redeliver cleanly.',
      },
      {
        question: 'Which platforms scale queue workers automatically when the queue grows?',
        answer:
          'On Kubernetes, KEDA scales a deployment on queue length, down to zero. On Gregale, a worker app declares how much backlog one instance should carry: queue_depth for jobs in Gregale’s own queues, or queue_lag for a backlog still waiting on Kafka, AMQP, NATS, Redis Streams or SQS. Gregale adds or removes instances to hold that target.',
      },
    ],
  },
  {
    slug: SPEND_CAPS_SLUG,
    title: 'Which clouds have a hard spending cap that stops the bill?',
    summary:
      'Every paid Gregale plan enforces a hard monthly overage cap from day one (Hobby $10 default, Pro $50, Scale $150), stopping compute at the ceiling with HTTP 402 instead of alerting after a runaway loop or DDoS spike racks up charges.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'Which platforms enforce a hard spend cap so a runaway loop can’t drain the budget?',
        answer:
          'Few do by default. AWS Budgets and Vercel send alerts unless you set up a stop, and Fly.io and Render document no spend cap. Gregale stops: every paid plan has a hard monthly overage cap from day one. At the cap, running instances stop within one scheduler tick, new requests get `HTTP 402`, managed PostgreSQL pauses without losing data, and charges stop until you raise the cap or the month resets.',
      },
      {
        question: 'Do Gregale spend caps actually stop billing or only send email alerts?',
        answer:
          'They stop billing hard at your cap. Running instances and minimum-instance floors stop within one scheduler tick, new requests return `HTTP 402 admission_refused`, managed PostgreSQL pauses without losing data, and queued webhooks and crons wait until you raise the cap or the month resets.',
      },
      {
        question: 'Can a compromised CI token or AI coding agent raise my spend cap?',
        answer:
          'No. Raising or lowering the spend cap (`gregale billing spend-cap`) requires an `admin`-scoped credential and multi-factor authentication (plus recent step-up in the dashboard); deploy keys and MCP agents cannot raise it.',
      },
      {
        question: 'Can I stop preview environments at a limit while keeping production live?',
        answer:
          'Yes. A budget policy with `"action": "stop_previews"` pauses pull-request preview environments at your chosen dollar threshold while production continues serving.',
      },
    ],
  },
  {
    slug: OTEL_TRACING_SLUG,
    title: 'See which deploy made your SQL queries slower, with built-in OpenTelemetry',
    summary:
      'Add `tracing: { enabled: true }` in `gregale.yaml` for zero-code Node and Python OpenTelemetry spans, in-instance OTLP receivers for Go/containers, normalized SQL queries, PII log redaction and automatic deploy-to-deploy `failure_regression` alerts.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'How do I find out which deploy made my database queries slower?',
        answer:
          'Trace your queries and compare them deploy by deploy. On Gregale, `tracing: { enabled: true }` in `gregale.yaml` records SQL query spans for Node.js and Python apps with no exporter or API key, and Gregale flags SQL latency and failure regressions from one deploy to the next. Go and Docker apps can send OpenTelemetry spans to a local receiver.',
      },
      {
        question: 'Do I need to install an OpenTelemetry exporter or API key to trace requests?',
        answer:
          'No. Set `tracing: { enabled: true }` in `gregale.yaml` (`tracing.enabled = true` in `gregale.toml`) and Gregale auto-instruments managed Node.js (22, 24) and Python (3.12, 3.13) runtimes and provides loopback OTLP receivers (`127.0.0.1:4318` / `4317`) for Go and Docker images.',
      },
      {
        question: 'Does Gregale strip customer PII and SQL values from trace spans?',
        answer:
          'Yes. Gregale folds SQL literals into parameterized patterns (`WHERE customer_id = ?`), drops query values, request headers, user IDs and exception stack traces at ingestion, and redacts emails, card numbers and tokens from linked logs.',
      },
      {
        question: 'Can I still send traces to Grafana, Honeycomb or Datadog?',
        answer:
          'Yes. Set `tracing.forward` with your OTLP/HTTP endpoint and `OTLP_HEADERS` secret to forward complete raw spans, logs and metrics asynchronously via a 4 MiB in-instance buffer alongside the Gregale debugger.',
      },
    ],
  },
  {
    slug: AUTOSCALE_LAG_SLUG,
    title: 'Scale workers on queue backlog or Kafka lag without KEDA or Kubernetes',
    summary:
      'Scale Gregale apps up from zero on upstream Kafka/NATS/SQS `queue_lag`, API-pushed `custom` backlog metrics, or timezone-aware cron warm windows (`scaling.schedules`) with bounded saturation queues—without Kubernetes or KEDA.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'How can I scale my workers based on queue backlog without setting up KEDA on Kubernetes?',
        answer:
          'Use a platform that scales on backlog for you. On Gregale, a `queue_lag` target scales workers on the backlog waiting in Kafka, NATS, Redis Streams or SQS, and on paid plans you can push your own `custom` metric through the API; apps scale up from zero to match. There is no Kubernetes or KEDA to run.',
      },
      {
        question:
          'What is the difference between queue_depth and queue_lag in Gregale autoscaling?',
        answer:
          '`queue_depth` measures messages already inside Gregale’s own queue, whereas `queue_lag` measures backlog still waiting upstream on Kafka, NATS, Redis Streams or SQS brokers (such as summed partition offset lag). Scale broker-backed consumers on `queue_lag`.',
      },
      {
        question: 'Can a parked app at zero instances wake and scale out from a custom metric?',
        answer:
          'Yes, on paid plans. An external cron or database trigger can `PUT /v1/apps/$APP/custom-metrics/<name>` while your app is parked at zero, scaling replicas to match `ceil(value / target)`.',
      },
      {
        question: 'How do scheduled warm windows work with reactive scaling targets?',
        answer:
          '`scaling.schedules` sets a cron + duration floor in any IANA timezone (raising `min_instances` during busy weekday hours while parking overnight), and reactive signals scale above that floor whenever demand spikes further.',
      },
    ],
  },
  {
    slug: ENV_PROMOTION_SLUG,
    title: 'Ship exactly what you tested in staging to production without rebuilding',
    summary:
      'Promote exact staging build artifacts and pinned non-secret config to production with `gregale environment promote --sync-config` while keeping production secrets separate, with dark health rounds, service-graph rewiring and migrations rolling out per account.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question:
          'How do I promote the same build artifact from staging to production without rebuilding?',
        answer:
          'Promote the build instead of rebuilding from Git. On Gregale, `gregale environment promote --from staging --to production --sync-config` reuses the exact staging build artifact and its pinned non-secret settings, while production keeps its own secrets and credentials.',
      },
      {
        question: 'Does promoting from staging to production rebuild the container image?',
        answer:
          'No. `gregale environment promote --from staging --to production --sync-config` reuses the tested staging build artifact and binds pinned non-secret variables without running a fresh build.',
      },
      {
        question: 'Do staging secrets overwrite production secrets during promotion?',
        answer:
          'Never. Production retains its own secrets, secret version pins, authentication credentials and service bindings while receiving only the promoted artifact and approved non-secret configuration.',
      },
      {
        question: 'Which verified promotion features require account enablement today?',
        answer:
          'Health-verified (`--verify`) two-round dark cutovers, complete HTTP service-graph promotion, database migration expansion (`--migrate`) and push-worker promotion (`--workers`) are rolling out per account (contact support); `--release-secrets-file` and combined `--migrate --workers` are not available yet.',
      },
    ],
  },
  {
    slug: SYNTHETIC_CHECKS_SLUG,
    title: 'Uptime monitoring for a scale-to-zero API without keeping it awake',
    summary:
      'Run external 5-, 15-, or 60-minute `GET`/`HEAD` uptime and p95-latency probes (`Gregale-Synthetics/1`) on Hobby+ apps with consecutive-failure alerts and exact per-plan GB-RAM-hour wake-cost tables.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'If my API scales to zero, will uptime monitoring keep it awake all the time?',
        answer:
          'It can. Every probe that reaches the app wakes it and resets its idle timer, so checks that run more often than the idle timeout keep it awake. On Gregale, a 5-minute check keeps Pro (300 s idle timeout) and Scale (600 s) apps warm around the clock, while 15- or 60-minute checks let them park between probes. Hobby apps park after 60 s, so they park between 5-minute checks too.',
      },
      {
        question: 'Do built-in synthetic checks wake a parked scale-to-zero app?',
        answer:
          'Yes. Probes travel through real DNS, TLS and the public edge (`User-Agent: Gregale-Synthetics/1`), so they wake a parked app and keep it up for the plan’s idle timeout (60 s Hobby, 300 s Pro, 600 s Scale).',
      },
      {
        question: 'Why does a 5-minute check keep Pro and Scale apps continuously warm?',
        answer:
          'Pro (300 s) and Scale (600 s) have idle timeouts at or above 5 minutes, so probing every 5 minutes resets the idle timer before the app parks (~726 GB-h/mo on Pro, ~1,446 GB-h/mo on Scale). Choose 15- or 60-minute intervals when you want the app to park between probes.',
      },
      {
        question: 'How many synthetic checks can an app run and on which plans?',
        answer:
          'Up to 5 checks per public app on Hobby, Pro and Scale; Free plans and internal-only apps (`409`) pause or disallow scheduled synthetic checks.',
      },
    ],
  },
  {
    slug: STATIC_EGRESS_IP_SLUG,
    title: 'Static egress IP on scale-to-zero without a NAT Gateway',
    summary:
      'Bind a dedicated outbound static IP per app and region with `gregale app static-egress-ip set` so banks, payment processors and allowlisted databases see one stable IP even while compute scales to zero.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'How do I assign a static outbound IP for IP allowlisting on Gregale?',
        answer:
          'Run `gregale app APP_ID static-egress-ip set 203.0.113.42` (`show` and `clear` inspect or remove it). The address applies to outbound connections from that app in its region without changing inbound routing.',
      },
      {
        question: 'Do I need to configure a VPC or NAT Gateway to get a static egress IP?',
        answer:
          'No. Gregale allocates and routes the outbound static address at the platform level per app and region without VPC subnets or NAT gateway instances.',
      },
      {
        question: 'Is static egress available on every plan and region?',
        answer:
          'No. Static egress is plan- and region-dependent, and the API reports availability and any charge before allocation. Do not hard-code the address in application configuration.',
      },
    ],
  },
  {
    slug: ATOMIC_RELEASES_SLUG,
    title: 'Stop microservice version drift with atomic project releases and release graphs',
    summary:
      'Preflight multi-service projects with `gregale deploy check --project`, pin compatible frontend, API, worker and queue versions with `X-Gregale-Release` and `__Host-gregale_release`, and opt into progressive whole-graph canaries.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'How does Gregale stop API and client versions from drifting during deploys?',
        answer:
          'A project release graph pins which deployment of each service a caller reaches using `X-Gregale-Release` headers and host-only `__Host-gregale_release` cookies across HTTP, WebSockets, internal calls and durable queues.',
      },
      {
        question: 'What does gregale deploy check --project check in CI?',
        answer:
          'It runs a read-only readiness check before uploading source or starting builds—reporting missing keys, invalid dependencies and policy blockers, and exiting `0` for ready, `1` for blocked or `2` for unknown.',
      },
      {
        question:
          'Are progressive multi-service canaries and worker cutovers available to every account?',
        answer:
          'Progressive whole-graph canaries (`--progressive`, 5%/25%/100% stages), atomic worker cutovers (`--workers --worker-health`), schema cleanup contracts and release secret snapshots are opt-in capabilities not yet enabled on every account.',
      },
    ],
  },
  {
    slug: BINDING_VERIFICATION_SLUG,
    title: 'Pre-traffic service binding verification for Postgres, S3 and queues',
    summary:
      'Probe `.internal` service routes, managed PostgreSQL (`SELECT 1`), object storage (`ListObjectsV2`) and push-queue consumers on your exact candidate release with `gregale app binding verify` and enforce gates inside promotion transactions.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'What does gregale app binding verify test before production traffic shifts?',
        answer:
          'It tests private `.internal` service DNS and endpoint health (without waking idle targets), runs `SELECT 1` inside a bounded candidate task for managed Postgres, executes read-only `ListObjectsV2` (`MaxKeys=1`) for S3 buckets and checks push-queue consumer readiness.',
      },
      {
        question: 'How do I block deployment promotion unless candidate bindings pass?',
        answer:
          'Pass `--require-bindings` to `gregale release traffic promote`, or store server-side enforcement via `gregale app binding release-policy set --require-verification --max-age 10m` so requests cannot waive the gate.',
      },
      {
        question: 'What happens if a CI runner disconnects during multi-binding verification?',
        answer:
          'Run `gregale app binding verify --release-policy --durable` to persist a resumable verification receipt (up to 128 steps, 10-minute lifetime, 1-8 concurrency) that you can inspect, resume or diagnose later.',
      },
    ],
  },
  {
    slug: RELEASE_CONTROLS_SLUG,
    title: 'Stop Friday-night outages with deploy freezes, approvals and scheduled rollouts',
    summary:
      'Require signed-in human MFA approvals (`--approvals 2`), enforce recurring weekend or post-rollback deploy freezes (`--after-rollback 1h`), and build releases early to roll out automatically during quiet windows.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Can a CI key or AI agent approve its own production release on Gregale?',
        answer:
          'No. Release approvals require a signed-in human session (and MFA when enabled) on the dashboard approval page; CLI tokens, API keys and CI jobs receive `403 release_approval_session_required`.',
      },
      {
        question: 'Do deploy freezes block emergency rollbacks?',
        answer:
          'Never. Freezes block new production deploys, GitHub pushes and promotions (`release_frozen`), while rollbacks, in-progress rollouts, previews and secret rotations always remain open.',
      },
      {
        question: 'When does a database migration run under release approvals?',
        answer:
          'Releases with a release command wait after building and before executing the migration, so rejecting or timing out the approval leaves production data untouched.',
      },
    ],
  },
  {
    slug: EDGE_RULES_TRACE_SLUG,
    title: 'Programmable edge rules and replayable trace testing without Nginx or Cloudflare',
    summary:
      'Block scrapers, rate-limit routes, verify JWTs and validate JSON Schema requests at the gateway without waking idle VMs, then test rule sets deterministically with versioned `gregale edge rule trace` JSON scenarios.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Do requests refused by edge rules wake a parked Gregale app?',
        answer:
          'No. `ip`, `geo`, `jwt`, `limit`, `throttle`, `validate`, `waf` and `challenge` rules run at the gateway in cheapest-first order, refusing blocked traffic before waking your microVM.',
      },
      {
        question: 'How can I test edge rule changes before applying them to production?',
        answer:
          'Deploy rules first in `mode: log`, inspect matched samples with `gregale edge rule review`, and run deterministic dry-runs against live rules using `gregale edge rule trace --config trace.json`.',
      },
      {
        question: 'Can I undo a broken edge rule change immediately?',
        answer:
          'Yes. Every change creates a versioned snapshot (`gregale edge rule history`) that you can restore in one command with `gregale edge rule rollback`.',
      },
    ],
  },
  {
    slug: CRONS_EVENTS_SLUG,
    title: 'Cron jobs and delayed tasks without an always-on server',
    summary:
      'Schedule a route in the app you already have, run a task once at a later time, and pass events between apps. A scheduled run took 50 ms in our test.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How does Gregale bill scheduled cron jobs on a scale-to-zero app?',
        answer:
          'Cron runs bill only for the seconds your app runs (including wake), then the app scales back to zero. Choosing 15-minute or hourly intervals instead of every-minute runs avoids keeping apps continuously warm.',
      },
      {
        question: 'How do I run one-off future tasks or service-to-service events without SQS?',
        answer:
          'Use `gregale delayed-task add` for scheduled one-shot calls up to 365 days out, or `gregale event send` to place CloudEvents messages directly on another app’s durable invocation queue.',
      },
      {
        question: 'What happens when a scheduled cron or inbox message fails?',
        answer:
          'Failed and dead-lettered invocations stay inspectable and replayable in `gregale dlq list` for at least 30 days on every plan.',
      },
    ],
  },
  {
    slug: OBJECT_STORAGE_SLUG,
    title: 'Private app object storage and direct browser uploads without S3 IAM boilerplate',
    summary:
      'Create private S3-compatible buckets (`https://s3.gregale.dev`) with `gregale add bucket`, sealed env vars outside secret quotas, `$0.03/GiB-month` overage, direct upload routes and upload triggers without waking your app.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Can I use boto3 or AWS SDK v3 with Gregale object storage?',
        answer:
          'Yes. Point any standard S3 client at `https://s3.gregale.dev` (`region: us-east-1`, path-style addressing, SigV4). `gregale add bucket` injects the six sealed credentials automatically.',
      },
      {
        question: 'Are downloads and API requests billed per operation on Gregale buckets?',
        answer:
          'No. Downloads and requests inside your monthly plan allowance (Free 10 GiB/50k, Hobby 100 GiB/500k, Pro 500 GiB/2.5M, Scale 2,000 GiB/10M) carry no separate charge; paid average storage past included GiB costs $0.03 per GiB-month.',
      },
      {
        question: 'Does Gregale object storage support versioning or Object Lock yet?',
        answer:
          'Buckets live in a single OVHcloud storage region that does not yet support versioning or Object Lock, while versioning, lifecycle rules and bucket CORS are gated preview capabilities. Keep external backups of critical files.',
      },
    ],
  },
  {
    slug: EGRESS_DENYLIST_SLUG,
    title: 'Default SSRF protection with platform egress denylists across every plan',
    summary:
      'Block `169.254.169.254` cloud metadata, RFC1918 private networks, IPv6 NAT64 bypasses, SMTP spam ports, SSH/RDP and mining pools automatically on every Gregale app without extra configuration.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can an app allowlist bypass Gregale’s SSRF and metadata IP denylist?',
        answer:
          'No. The blocked IPv4, IPv6 and port rules apply to every app on every plan, and egress allowlist entries or `gregale app egress-ports add` cannot open them.',
      },
      {
        question: 'Why does Gregale block ports 25 and 2525 outbound?',
        answer:
          'Closing raw SMTP ports 25 and 2525 stops abuse and spam relays by default. Apps send mail over HTTPS provider APIs or via allowlisted mail submission ports 465 and 587.',
      },
      {
        question: 'Does Gregale also protect against SSRF during container image pulls?',
        answer:
          'Yes. Container image pulls refuse any registry resolving to loopback (`127.0.0.0/8`), `0.0.0.0/8`, `192.0.0.0/24`, benchmarking (`198.18.0.0/15`), or reserved (`240.0.0.0/4`) IP ranges.',
      },
    ],
  },
  {
    slug: STORED_WORKFLOW_RECOVERY_SLUG,
    title: 'Diagnose and recover failed stored workflows and missed schedules safely',
    summary:
      'Inspect failed DAG blockers with `gregale workflow diagnose`, resume mid-run preserving completed steps (`expected_resume_count`, up to 16 resumptions), opt into `catch_up: latest` schedules and run rate-limited recovery batches.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Does resuming a failed stored workflow re-run already completed steps?',
        answer:
          'No. `gregale workflow resume` preserves completed steps and batch progress, reopening only the failed step and downstream descendants while pinning the original handler deployment.',
      },
      {
        question: 'How does Gregale prevent two operators from double-resuming a failed run?',
        answer:
          'Every resume requires `--expected-resume-count N` and an `--idempotency-key`, rejecting concurrent or stale attempts via generation fencing, and blocking unsafe un-idempotent mutations (`unsafe_mutation`).',
      },
      {
        question:
          'How do scheduled workflows recover after an outage without running 50 backlogged copies?',
        answer:
          'Set `catch_up: latest` with a `catch_up_window` (`1m` to `24h`, default `1h`) so only the most recent missed schedule inside the window fires instead of flooding your app with old runs.',
      },
    ],
  },
  {
    slug: CONTAINER_COMPAT_SLUG,
    title: 'Deploy any Docker container at scale-to-zero without rewriting for serverless',
    summary:
      'Any stateless Linux/amd64 OCI image listening on `0.0.0.0:$PORT` runs inside a Gregale microVM with automatic kernel/Node/Python/Java snapshot reseeding, ECR/Artifact Registry/ACR pulls, Compose support and `HEALTHCHECK` conversion.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question:
          'Do I have to rewrite my Express, Go, Spring or Rust HTTP server as a handler function?',
        answer:
          'No. Any stateless `Linux/amd64` OCI image listening on `0.0.0.0:$PORT` (default 8080) deploys directly with `gregale deploy --image`, preserving ENTRYPOINT, CMD, USER and WORKDIR.',
      },
      {
        question:
          'Why does random number generation sometimes break on snapshot-restored VMs, and how does Gregale fix it?',
        answer:
          'Restoring a memory snapshot without reseeding makes two woken VMs repeat identical PRNG sequences. Gregale automatically reseeds the kernel plus Node, Python and Java 16+ randomness and prevents Gunicorn clock-jump worker restarts on wake.',
      },
      {
        question: 'Can Gregale persist files written to a Docker VOLUME inside a microVM?',
        answer:
          'No. Container filesystems and `/tmp` are ephemeral across scale-to-zero cold fallbacks and deploys; store durable state in managed PostgreSQL or object storage.',
      },
    ],
  },
  {
    slug: PRIVATE_REGISTRY_SLUG,
    title: 'Deploy a private Docker image from GHCR, ECR or Docker Hub',
    summary:
      'Pull a private image from GHCR, Amazon ECR, Docker Hub, Artifact Registry or ACR with one stored credential, and no 12-hour ECR refresh. Vs Render and Railway.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do I deploy a private GHCR image on Gregale?',
        answer:
          'Create a classic GitHub personal access token with read:packages, store it with printf "%s\\n" "$TOKEN" | gregale registry set --app my-api --registry ghcr.io --user my-github-user --password-stdin, then run gregale deploy --image ghcr.io/acme/api@sha256:<digest>.',
      },
      {
        question: 'Do I have to refresh ECR credentials every 12 hours?',
        answer:
          'No. Store an IAM access key with only the AmazonEC2ContainerRegistryReadOnly policy; Gregale exchanges it for ECR’s 12-hour registry password each time it pulls. Render and Railway take the get-login-password output, which expires after 12 hours.',
      },
      {
        question: 'Can Gregale reuse my docker login?',
        answer:
          'Yes. gregale registry set --app my-api --registry ghcr.io --docker-config ~/.docker copies the credential docker login stored, including from credential helpers such as osxkeychain, desktop and ecr-login. A config holding only an identity token can’t be used.',
      },
      {
        question: 'Which plans can pull private images?',
        answer:
          'Registry credentials are on Hobby ($10 a month), Pro and Scale. An image that only exists on your machine can also be deployed without a registry with gregale deploy --local-image.',
      },
      {
        question: 'Can a Dockerfile build use a private base image?',
        answer:
          'Yes. A Dockerfile build uses the app’s registry credentials for its FROM images. For ECR base images, store an ECR password with the username AWS, because an ECR access key can’t be used for FROM images.',
      },
    ],
  },
  {
    slug: 'antigravity-ide-mcp-server-deploy',
    title: 'Connect Antigravity IDE to an MCP server and deploy backends safely',
    summary:
      'Wire Google Antigravity IDE or agy to Gregale’s hosted MCP server in one command, teach repos with AGENTS.md, or host your own Streamable HTTP MCP server at $0 idle.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How do I connect Gregale’s MCP server inside Antigravity IDE?',
        answer:
          'Run `gregale mcp connect --client antigravity` (or `--project` for `.agents/mcp_config.json`), then open Customizations → Installed and select Authenticate next to `gregale`, or run `/mcp` in `agy`.',
      },
      {
        question:
          'Can Antigravity IDE deploy and inspect apps without my personal browser login in CI?',
        answer:
          'Antigravity MCP uses browser OAuth, while headless automation uses `GREGALE_TOKEN` created via `gregale key create <name> --agent --approvals all` with `--non-interactive --json`.',
      },
      {
        question: 'Can I host my own custom MCP server on Gregale for Antigravity IDE?',
        answer:
          'Yes. Run `gregale mcp server init` (Node, Python, or Go), define explicit `auth.tool_scopes` in `gregale-mcp.json`, and deploy to Gregale with scale-to-zero between sessions.',
      },
    ],
  },
  {
    slug: 'stop-bot-traffic-cloud-bill-shock',
    title: 'How to stop bot traffic cloud bill shock without taking your site down',
    summary:
      'Hard spend caps alone convert DDoS and scraper bursts into outages; block hostile requests at the edge with OWASP WAF and proof-of-work challenges before waking compute.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Why does a spend cap alone fail during a bot or scraper spike?',
        answer:
          'On platforms that only pause workloads at a billing ceiling, bots keep hitting your containers until they exhaust your spend limit, knocking real users offline.',
      },
      {
        question: 'Do requests blocked by Gregale WAF or browser challenges cost money?',
        answer:
          'No. Requests refused at the edge with WAF `block`, proof-of-work challenges, rate limits, or access controls never wake parked microVMs and add $0 to compute bills.',
      },
      {
        question: 'Will browser challenges break legitimate API clients or mobile apps?',
        answer:
          'No. Requests carrying a verified API key, consumer key, or JWT bypass the browser challenge automatically.',
      },
    ],
  },
  {
    slug: 'deploy-vibe-coded-app-to-production',
    title: 'How to deploy a vibe-coded app (Claude Code, Cursor, Antigravity) to production safely',
    summary:
      'Ship AI-generated backends from localhost to production with hard default spend caps, scoped agent tokens, deploy secret/CVE scans, 1% canary rollbacks and DB-synced recovery.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'How do I stop an AI coding agent from causing a runaway cloud bill?',
        answer:
          'Use a Free plan (stops at its monthly allowance) or a paid plan with default hard monthly spend caps (`$10`/`$50`/`$150`), and give the agent a scoped `--agent` key with per-agent budgets and `gregale scale --plan` cost previews.',
      },
      {
        question: 'What protects production if an agent pushes a bad migration or bug?',
        answer:
          'Production releases roll out 1% → 10% → 50% → 100% with automatic 5xx rollback (beta), and `gregale rollback --restore-databases` reverts code and managed PostgreSQL together.',
      },
      {
        question:
          'Why aren’t prompt instructions in AGENTS.md or .cursorrules enough on their own?',
        answer:
          'Agents can misread or ignore prompt text; Gregale enforces budgets, approval links, dry-run checks, CVE scans and canary rollbacks server-side in its API.',
      },
    ],
  },
  {
    slug: 'host-python-fastmcp-server',
    title: 'Where to host a Python FastMCP remote MCP server with auth and scale-to-zero',
    summary:
      'Run Streamable HTTP Python MCP servers in full CPython 3.13 Firecracker microVMs without 128 MB Pyodide isolate limits, paying $0 while idle and enforcing per-tool allowlists.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Why run Python MCP servers on Firecracker microVMs instead of edge isolates?',
        answer:
          'Full Linux/amd64 Firecracker microVMs run native CPython 3.13 packages and Dockerfiles cleanly without WebAssembly/Pyodide compatibility workarounds or 128 MB isolate limits.',
      },
      {
        question: 'Does a hosted Python MCP server cost money while nobody is chatting with it?',
        answer:
          'No. Idle instances pause ~1 second after a request completes and park to snapshot at $0 compute cost until the next `/mcp` request arrives.',
      },
      {
        question: 'How are individual MCP tools secured once hosted remotely?',
        answer:
          'List permitted tools in `auth.tool_scopes` inside `gregale-mcp.json`; unlisted tools stay hidden and are rejected with `403 tool_access_denied`.',
      },
    ],
  },
  {
    slug: 'remote-dev-environment-without-docker-desktop',
    title: 'Remote cloud dev environments without Docker Desktop or local KVM',
    summary:
      'Run `gregale dev` for an isolated, auto-expiring Firecracker dev environment with hot reload, managed PostgreSQL and production-identical routing — no local KVM or Docker needed.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-11-26',
    faq: [
      {
        question: 'Do I need Linux, KVM, or Docker Desktop installed to use gregale dev?',
        answer:
          'No. Builds and Firecracker microVMs run remotely on Gregale’s infrastructure while local source edits sync automatically.',
      },
      {
        question: 'Do developer apps count against my production deployed apps quota?',
        answer:
          'No. `gregale dev` has a separate developer-app allowance (1 on Free, 2 Hobby, 5 Pro, 10 Scale) and auto-expires after an idle lease (24h default, configurable per plan).',
      },
      {
        question: 'Can I attach managed PostgreSQL inside a remote dev session?',
        answer:
          'Yes, on Hobby, Pro, and Scale plans pass `gregale dev --postgres` to provision a managed PostgreSQL database wired directly into the dev session.',
      },
    ],
  },
  {
    slug: NEXTJS_POSTGRES_SLUG,
    title: 'Host Next.js 16 and PostgreSQL outside Vercel without DevOps',
    summary:
      'Deploy Next.js 16 Server Components, Route Handlers and Server Actions with automatic standalone sizing (~40 MB), bundled managed PostgreSQL on Hobby ($10/mo), PR previews and 5xx canary rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Does Next.js 16 fit inside Gregale Free with standalone builds?',
        answer:
          'Yes. When package.json uses a plain next start script, Gregale enables standalone output and ships only the standalone bundle (~40 MB instead of ~530 MB), fitting Free’s 256 MB app-layer limit.',
      },
      {
        question: 'Do Server Components and Server Actions work without serverless adapters?',
        answer:
          'Yes. Gregale runs Next.js as a full Node process inside an isolated Firecracker microVM, so Server Components, Route Handlers, Middleware and Postgres connection pools work out of the box.',
      },
      {
        question: 'Can I bundle managed PostgreSQL with Next.js on Gregale?',
        answer:
          'Yes. Managed PostgreSQL is included on Hobby ($10 a month) and higher plans, wired automatically as DATABASE_URL with optional point-in-time rollback alongside app releases.',
      },
    ],
  },
  {
    slug: BUN_HONO_SLUG,
    title: 'Host a Bun and Hono API with PostgreSQL and ~1s idle pause',
    summary:
      'Deploy Bun TypeScript APIs with automatic bun.lock detection, ~95 MB Free-plan footprint, bundled managed PostgreSQL and automatic 5xx canary rollbacks.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'How does Gregale detect and build a Bun + Hono app?',
        answer:
          'A committed bun.lock file switches the builder to install dependencies with bun install --frozen-lockfile and start the TypeScript entrypoint directly with bun run start.',
      },
      {
        question: 'Does a Bun + Hono API fit on Gregale Free?',
        answer:
          'Yes. As long as your start scripts call bun or bunx rather than npm toolchain wrappers, Gregale keeps only Bun (~90 MB) beside your app (~95 MB total), leaving ~160 MB under Free’s 256 MB cap.',
      },
      {
        question: 'What happens to billing between Bun API requests?',
        answer:
          'About a second after its last HTTP request completes, the microVM pauses and stops accruing compute charges until the next request arrives.',
      },
    ],
  },
  {
    slug: DJANGO_POSTGRES_SLUG,
    title: 'Roll back a Django migration: the command, the data and the code',
    summary:
      'Undo a Django migration with manage.py migrate app 0002, what happens to the data, and hosting Django on Postgres so code and database roll back together.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I roll back a Django migration?',
        answer:
          'Run python manage.py migrate with the app and the last migration to keep: python manage.py migrate shop 0002 unapplies every shop migration after 0002, and python manage.py migrate shop zero unapplies all of them. python manage.py showmigrations shop shows which are applied.',
      },
      {
        question: 'Why does a Django migration rollback raise IrreversibleError?',
        answer:
          'The migration has an operation Django can’t reverse, such as a RunPython step without a reverse function. Add a second function that undoes it, even one that does nothing, and run the rollback again.',
      },
      {
        question: 'How does Gregale separate Django runtime and migration database credentials?',
        answer:
          'Runtime instances receive pooled DATABASE_URL with data-only privileges and DISABLE_SERVER_SIDE_CURSORS enabled, while pre-traffic release commands receive MIGRATION_DATABASE_URL scoped to schema migrations.',
      },
      {
        question: 'What if a Django migration breaks production after deploy?',
        answer:
          'Production releases step through 1%, 10%, 50% and 100% traffic and stop automatically on 5xx errors without crossing a migration boundary, while paid plans let you restore code and Postgres together via PITR.',
      },
      {
        question: 'Do I need to configure ALLOWED_HOSTS for Gregale deploys?',
        answer:
          'Yes. Include your default gregale.app domain and any custom domains in DJANGO_ALLOWED_HOSTS before deploying so health and post-deploy verification requests succeed.',
      },
    ],
  },
  {
    slug: GO_API_SLUG,
    title: 'Host Go APIs and MCP servers on scale-to-zero microVMs',
    summary:
      'Compile Go services automatically from go.mod to a small binary under Free’s 256 MB limit, pause billing ~1s after idle, and deploy with canary rollbacks and bundled Postgres.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Do I need a Dockerfile to deploy a Go HTTP API on Gregale?',
        answer:
          'Not for standard module-root services. Gregale detects go.mod, picks the Go toolchain version from your go directive, compiles ./out and runs it automatically.',
      },
      {
        question: 'How fast do scale-to-zero Go microVMs wake and stop billing?',
        answer:
          'An idle HTTP instance typically pauses after about a second and stops accruing compute charges. Resuming in memory takes about a millisecond. A parked instance must restore a snapshot or start cold.',
      },
      {
        question: 'Why avoid a Heroku-style Procfile for Go apps on Gregale?',
        answer:
          'Heroku Go Procfiles often reference a custom binary name installed only by Heroku’s buildpack; on Gregale, remove that Procfile or point hosting start in gregale.yaml at ./out.',
      },
    ],
  },
  {
    slug: MIRRORING_SLUG,
    title: 'Test a new release on real production traffic without users seeing it',
    summary:
      'Mirror a sample of live requests to a dark-deployed release, compare status codes, JSON shape, values, latency and crashes, and discard the copies’ responses.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'What is traffic mirroring?',
        answer:
          'Mirroring copies a share of live production requests to a second version of an app and compares its responses with the serving version’s. Callers always get the serving version’s response; the copy’s response is discarded after the comparison.',
      },
      {
        question: 'How do I mirror traffic to a new release on Gregale?',
        answer:
          'Stage the release with `gregale deploy --no-traffic`, then run `gregale release mirror create --app my-api --source v43 --mirror v44 --percent 10` and read the result with `gregale release mirror summary`. Without `--percent`, 5% of requests are copied.',
      },
      {
        question: 'Does mirroring send POST requests or credentials to the new version?',
        answer:
          'Not by default. POST, PUT, PATCH and DELETE requests are copied only with `--allow-unsafe-methods`, and the Authorization, Cookie, Set-Cookie, X-API-Key, Proxy-Authorization and WWW-Authenticate headers are always removed from the copy.',
      },
      {
        question: 'Which Gregale plans include traffic mirroring?',
        answer:
          'Traffic mirroring is in preview on the Pro and Scale plans: one mirror rule per app on Pro and three on Scale. The candidate’s running time while it answers copies is billed like any instance.',
      },
    ],
  },
  {
    slug: PG_BRANCH_SLUG,
    title: 'Test a migration on a copy of production Postgres that deletes itself',
    summary:
      'Branch a managed PostgreSQL database from its latest point or any time in the 7-day restore window, run migrations on real rows, and let a 5-minute to 30-day TTL purge it.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'What is a Postgres branch on Gregale?',
        answer:
          'A branch is a new database restored from another database’s latest point, a couple of seconds before the request, that shares its source’s storage until it is written to. The source database and the apps that use it are never changed.',
      },
      {
        question: 'How do I test a migration on a copy of production data?',
        answer:
          'Run `gregale postgres branch orders pr-42 --ttl 2h`, attach the branch to a test app twice, once with `--env DATABASE_URL` and once with `--access migration --env MIGRATION_DATABASE_URL` for the schema changes, run the migration and tests, then delete it with `gregale postgres branch delete orders pr-42 --yes` or let the TTL purge it.',
      },
      {
        question: 'How long can a branch live, and do branches count toward my database limit?',
        answer:
          'A TTL can be 5 minutes to 30 days. A branch with a TTL of 7 days or less does not count toward the database limit; Hobby allows 2 of them at once, Pro 5 and Scale 20.',
      },
      {
        question: 'Can I branch from a point in the past?',
        answer:
          'Yes. `--from` with a timestamp branches from any time in the source’s 7-day restore window, which lets you reproduce a bug against the data as it was.',
      },
    ],
  },
  {
    slug: 'download-files-after-a-background-job-finishes',
    title: 'Download files after a background job finishes',
    summary:
      'Save JSON, CSV, and SQLite outputs to private object storage, then collect and verify them after the job exits without starting it again.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Can I download files after a Gregale Job stops?',
        answer:
          'Yes, if the Job uploaded the files before it exited. Pick the exact completed run, find the recorded object keys, and download them from the private bucket. You do not need to start another run.',
      },
      {
        question: 'Can I recover files that a completed job left on its local disk?',
        answer:
          'No. The Job filesystem is ephemeral, not a persistent volume you can browse after the worker exits. Keep any output you need in object storage before the task finishes.',
      },
      {
        question: 'How can I tell that a downloaded report came from the right run?',
        answer:
          'Read the task manifest for the explicit run ID and compare the exact object key, file size, and SHA-256. Use a different object-key prefix for each new run so they cannot overwrite each other.',
      },
    ],
  },
  {
    slug: BATCH_JOBS_SLUG,
    title: 'Fan out a batch job, one task per input, and re-run only the failures',
    summary:
      'Run one microVM task per named input from the CLI or a checksummed manifest, classify failures by exit or outcome code, and replay only the inputs that failed.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'How do I run one task per input in a Gregale job?',
        answer:
          'Pass repeated `--input ID=REF` values to `gregale job run`, or a JSON manifest in object storage with `--input-manifest-uri` and `--input-manifest-sha256`. Each task reads its input from GREGALE_INPUT_ID and GREGALE_INPUT_REF.',
      },
      {
        question: 'How do I re-run only the inputs that failed?',
        answer:
          'Run `gregale job replay nightly RUN_ID` after the run finishes. It creates a linked run that contains only the failed, timed-out, out-of-memory or cancelled inputs, each with a fresh attempt budget, on the same image digest.',
      },
      {
        question: 'Can a job retry some failures and not others?',
        answer:
          'Yes. Failure rules map exit codes or outcome codes that the task writes to its result manifest to `retry` or `fail_partition`, and `uncertain_outcome: hold` keeps a task whose completion receipt was lost instead of running it again.',
      },
      {
        question: 'Which plans include Gregale jobs?',
        answer:
          'Jobs are in beta on Hobby, Pro and Scale. Each task gets 256 MB unless set otherwise, up to 512 MB on Hobby, 2048 MB on Pro and 4096 MB on Scale.',
      },
    ],
  },
  {
    slug: DEPLOY_GUARD_SLUG,
    title: 'Block deploys of vulnerable or unsigned images with a per-app policy',
    summary:
      'Enforce mode refuses a deploy unless the exact image has a fresh, clean scan and a trusted signature, and quarantines a live app whose evidence regresses.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'How do I stop vulnerable images from being deployed on Gregale?',
        answer:
          'Set the app’s policy with `gregale app my-api security --security-policy=enforce`. Deploys then fail before snapshotting unless the image has a fresh, complete scan matched to the deployment with no high, critical or unknown-severity findings.',
      },
      {
        question: 'Why is a scanner in CI not enough?',
        answer:
          'A CI scan blocks only the pipelines that run it, and it describes one image digest. Gregale checks the scan evidence inside the deploy and requires its recorded image reference to match the image being promoted, however the deploy was started.',
      },
      {
        question: 'What are the off, warn and enforce policies?',
        answer:
          '`off`, the default, reports findings without affecting deploys. `warn` keeps deploys flowing while making the policy explicit. `enforce` rejects new deploys while high-severity findings remain and requires scan evidence and a trusted signature for OCI images.',
      },
      {
        question: 'What happens if a live app’s security evidence regresses?',
        answer:
          'Gregale parks the enforce-mode app and quarantines the deployment, refusing its traffic with `security_posture_blocked`. Deploy a newer image and call the recover endpoint, which needs deploy-write scope and MFA.',
      },
    ],
  },
  {
    slug: STATELESS_SLUG,
    title: 'What breaks when your app scales to zero, and how to catch it',
    summary:
      'Local files, /tmp, in-memory sessions, background timers and startup connections do not survive a park. Gregale refuses stateful images and audits writes that will be lost.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'What is lost when an app scales to zero?',
        answer:
          'Anything kept only on the instance: files written to local disk or /tmp, sessions and caches held in memory, and timers meant to run between requests. Data in a database, object storage or the platform’s crons and queues is kept.',
      },
      {
        question: 'How does Gregale warn me that my app writes data it will lose?',
        answer:
          'It refuses datastore images such as postgres:16, and VOLUME directives outside scratch paths such as /tmp, at deploy with `stateless_only_violation`, and records a `stateless.advisory` audit row the first time an app writes to a database-shaped directory such as /data or /var/lib/postgresql.',
      },
      {
        question: 'Do files my app writes survive a redeploy on Railway, Render or Heroku?',
        answer:
          'No. Railway, Render, Heroku, DigitalOcean App Platform, Laravel Cloud and Scalingo all reset the local filesystem on a redeploy, and Railway and Render keep only a path you mount a volume or disk on. Gregale loses them too, at a park or a redeploy, but refuses datastore images at deploy and records an audit row when an app writes to a database-shaped directory.',
      },
      {
        question: 'How do I reconnect to my database after a snapshot restore?',
        answer:
          'Declare an `after_restore` hook in gregale.yaml. Gregale sends one POST to that path on the app’s loopback listener after repairing the clock and entropy; a 2xx answer lets the instance serve, anything else falls back to a cold boot.',
      },
      {
        question: 'Can a snapshot carry one user’s data into other instances?',
        answer:
          'Only if you opt in to warm snapshots on Pro or Scale, or your app was created there before 2026-11-10. A warm snapshot is taken after an instance has served a few requests and keeps what they left in memory, so apps with per-user state in memory should turn it off with `--no-warm-snapshot`.',
      },
      {
        question: 'Do I pay while my app is idle?',
        answer:
          'Not while it is paused. About a second after the last request, with nothing in flight, Gregale pauses the VM in memory, and paused seconds are not billed. An app that keeps itself busy with timers keeps running and is billed while it works.',
      },
    ],
  },
  {
    slug: REDEPLOY_DATA_LOSS_SLUG,
    title: 'SQLite data or uploads lost after a redeploy on Railway, Render or Heroku',
    summary:
      'A redeploy on Railway, Render or Heroku starts from a fresh filesystem, so a SQLite file or uploads on local disk are gone for good. What each platform keeps, and how to keep the data next time.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Why did my SQLite database reset after a redeploy on Railway?',
        answer:
          'The file was on the container’s own filesystem, which Railway treats as ephemeral and wipes on every new deploy. Mount a Railway volume at the path the app writes to, for example /app/data for ./data, or move the records to a managed PostgreSQL database.',
      },
      {
        question: 'Why does my SQLite database on Heroku reset every day?',
        answer:
          'Heroku restarts every dyno at least once a day, and on every deploy, config var change and add-on change, and deletes the dyno’s local file changes when it does. There is no disk to attach, so Heroku’s own advice is Heroku Postgres for records and S3 for files.',
      },
      {
        question: 'Can I recover files lost in a redeploy?',
        answer:
          'Not from the old container. A Railway employee confirmed there is no snapshot or recovery window once a container is removed, and Heroku deletes local changes when a dyno restarts. A Render persistent disk has daily snapshots, but only of files under the disk’s mount path.',
      },
      {
        question: 'Does a Render persistent disk stop the data loss?',
        answer:
          'For files under its mount path, yes, on a paid service. The service then runs a single instance, loses zero-downtime deploys, and can’t reach the disk from its build command, pre-deploy command or one-off jobs.',
      },
      {
        question: 'Does Gregale keep local files across a redeploy?',
        answer:
          'No. Gregale has no persistent disk, and local files are lost on every redeploy and whenever an idle app parks. It refuses datastore images at deploy with `stateless_only_violation`, and records a `stateless.advisory` audit row when an app writes to a directory such as /data. Keep records in managed PostgreSQL, on Hobby and above, and files in object storage.',
      },
    ],
  },
  {
    slug: TELEGRAM_SLUG,
    title: 'Host a Telegram bot that costs nothing while nobody uses it',
    summary:
      'Receive Telegram updates by webhook, not polling, check the secret header, and let the bot park between messages. On Gregale: 75 MB, first byte in 166 ms.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'Why does my Telegram bot stop answering on a free host?',
        answer:
          'A bot that uses long polling (getUpdates) needs a process running all the time to ask Telegram for updates. When the host stops idle apps, nothing is left to ask. With a webhook, Telegram sends each update to your URL, and that request wakes the bot.',
      },
      {
        question: 'How do I stop strangers from sending fake updates to my webhook?',
        answer:
          'Set the webhook with a secret_token. Telegram then sends it in the X-Telegram-Bot-Api-Secret-Token header of every update, and the bot answers 401 to any request without it.',
      },
      {
        question: 'Can the bot reply without its bot token?',
        answer:
          'Yes. A webhook response can itself be a Bot API call: return JSON with a method field, such as sendMessage, and its parameters. You cannot see whether that call succeeded, so call the Bot API with the token when you need the result.',
      },
      {
        question: 'How fast does the bot answer after it has been idle?',
        answer:
          'In our test on Gregale, the first byte of the reply left 166 ms after the update arrived for a bot parked to a snapshot. Telegram also retries an update that fails, so a slow answer delays a reply rather than losing it.',
      },
    ],
  },
  {
    slug: DISCORD_SLUG,
    title: 'Run a Discord bot without an always-on server',
    summary:
      'Give a Discord app an Interactions Endpoint URL, verify each Ed25519 signature, and answer slash commands within 3 seconds from an app that scales to zero.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Does a Discord bot need to run all the time?',
        answer:
          'Only if it uses the Gateway, the WebSocket that delivers messages, presence and voice events. A bot that only handles slash commands and components can use an Interactions Endpoint URL, where Discord sends each interaction as an HTTPS request.',
      },
      {
        question: 'Why does Discord reject my interactions endpoint URL?',
        answer:
          'When you save the URL, Discord sends a PING and also checks that the endpoint verifies signatures. The endpoint must answer the PING with {"type": 1} and answer a request with a bad X-Signature-Ed25519 signature with 401.',
      },
      {
        question: 'How do I stop replayed Discord interactions?',
        answer:
          'Check X-Signature-Timestamp as well as the signature, and refuse a request whose timestamp is more than a few minutes from your server’s clock. Discord signs the timestamp with the body, so it can’t be changed, and a captured request stops working once the window passes. For commands with side effects, also skip an interaction id you have already handled.',
      },
      {
        question: 'What if a command takes longer than 3 seconds?',
        answer:
          'Respond with type 5, which shows a loading state, then edit the reply with PATCH /webhooks/<application_id>/<interaction_token>/messages/@original. The token is valid for 15 minutes, and on Gregale the work after the response keeps running.',
      },
      {
        question: 'How fast does the endpoint answer after it has been idle?',
        answer:
          'On November 27 a parked endpoint sent its first byte in 227 ms. It used 68 MB while serving. The November 28 starter ran at 256 MB and sent its first byte in 161 ms with a snapshot or 1.3 seconds without one. These are platform measurements. The account plans were not recorded.',
      },
    ],
  },
  {
    slug: SLACK_SLUG,
    title: 'Run a Slack Bolt app in HTTP mode on a host that scales to zero',
    summary:
      'Slack wants a 2xx within 3 seconds. A Bolt app in HTTP mode on Gregale answered from a parked snapshot in 270 ms and kept working after ack().',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'Should my Slack app use Socket Mode or HTTP mode?',
        answer:
          'Socket Mode keeps a WebSocket open, so the app has to run all the time. HTTP mode gives Slack a Request URL, Bolt’s /slack/events, and nothing has to run between requests, which lets the app scale to zero.',
      },
      {
        question: 'What happens if my Slack app answers too slowly?',
        answer:
          'Slack retries an Events API request three times: nearly immediately, after 1 minute and after 5 minutes, with x-slack-retry-reason set to http_timeout. A slash command not acknowledged within 3,000 milliseconds shows the user an operation_timeout error.',
      },
      {
        question: 'Does work after ack() keep running on Gregale?',
        answer:
          'Yes. The instance keeps running while the listener works after the acknowledgement, and the reply to a call your app made resumes a paused instance. On AWS Lambda, Bolt needs processBeforeResponse: true instead, which defers the acknowledgement.',
      },
      {
        question: 'Does a Bolt app fit the Free plan?',
        answer:
          'In our test it used 89 MB, inside the Free plan’s 256 MB, and it is billed only while it handles requests: about a second after each one, with nothing in flight, Gregale pauses it.',
      },
    ],
  },
  {
    slug: RAILS_SLUG,
    title: 'Deploy Rails 8 with PostgreSQL and migrations that run before traffic',
    summary:
      'Deploy Rails 8 from its own Dockerfile, migrate with a separate credential despite Rails’ DATABASE_URL precedence, and fit 512 MB. Measured on Gregale.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I deploy a Rails 8 app with PostgreSQL?',
        answer:
          'Build the production Dockerfile Rails generates, give the app a PostgreSQL DATABASE_URL and its RAILS_MASTER_KEY, and run bin/rails db:migrate before the new version serves traffic. With Kamal, Rails’ default, bin/kamal setup and bin/kamal deploy ship the image to your own servers and the entrypoint runs db:prepare when the server starts; Heroku, Render, Railway, Fly.io and Gregale run the migration as a step before each release.',
      },
      {
        question: 'How much memory does a Rails 8 app need on Gregale?',
        answer:
          'A scaffolded Rails 8.1 app on Ruby 4.0 used 257 MB with Puma’s default 3 threads in our test. That needs the Hobby plan’s 512 MB; the Free plan’s 256 MB is too small, and Free has no managed PostgreSQL.',
      },
      {
        question: 'Why does the Rails build fail with lstat /vendor?',
        answer:
          'Gregale leaves vendor folders out of uploads by default, and the Rails Dockerfile copies vendor/. Add a .gregaleignore at the project root with the line !vendor/ to upload it.',
      },
      {
        question: 'How do Rails migrations run on Gregale?',
        answer:
          'Attach the database a second time with --access migration --env MIGRATION_DATABASE_URL and set release.command: ./bin/release in gregale.yaml. Rails prefers the DATABASE_URL environment variable over database.yml, so bin/release sets DATABASE_URL to MIGRATION_DATABASE_URL before running bin/rails db:migrate. Only the release command receives that credential, and if it fails, the previous version keeps serving.',
      },
      {
        question: 'Should I keep Thruster in front of Puma?',
        answer:
          'No. Gregale already terminates HTTPS and proxies requests to the app, so start Puma directly with hosting.start: ./bin/rails server and use Rails’ /up as the health check.',
      },
      {
        question: 'Why create the app with --skip-solid?',
        answer:
          'With Solid Cache, Solid Queue and Solid Cable, Rails 8 gives each its own production database next to the main one. Attaching a Gregale database gives the app a single DATABASE_URL.',
      },
    ],
  },
  {
    slug: DIRECT_UPLOADS_SLUG,
    title: 'Direct browser uploads and resumable multipart storage without waking your backend',
    summary:
      'Accept direct uploads on your domain without waking your app, issue short-lived S3 signed URLs, resume multipart uploads and set CORS presets.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'Do upload routes wake my app microVM?',
        answer:
          'No. POST /uploads/{name} runs on Gregale’s edge gateway, checks the caller’s API key, size limit and MIME allowlist, and streams directly to your bucket without starting your app.',
      },
      {
        question: 'Why does image/* still block SVG uploads?',
        answer:
          'Wildcard allowlists never admit active content such as SVG, HTML, XML, XSL or JavaScript. You must list an active MIME type explicitly, and public bucket mounts refuse active types with HTTP 415.',
      },
      {
        question: 'How long can a resumable multipart upload stay open?',
        answer:
          'Unfinished multipart uploads remain resumable for 24 hours with up to 10,000 parts and 64 MiB per single request or part through s3.gregale.dev.',
      },
      {
        question: 'Why do AWS SDK v3 presigned URLs need requestChecksumCalculation set?',
        answer:
          'Newer AWS SDKs otherwise sign an empty-body CRC32 checksum into presigned PUT URLs, causing real browser file uploads to fail checksum verification.',
      },
    ],
  },
  {
    slug: DELAYED_TASKS_SLUG,
    title: 'Schedule delayed tasks up to a year ahead without Redis or BullMQ',
    summary:
      'Schedule one-off delayed tasks up to one year ahead on scale-to-zero apps and cancel them atomically without running Redis or BullMQ.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'How far ahead can Gregale schedule a delayed task?',
        answer:
          'Up to one year ahead via scheduled_at or delay_seconds, compared with AWS SQS’s 15-minute maximum DelaySeconds ceiling.',
      },
      {
        question: 'Which plans include delayed tasks and how many can be queued?',
        answer:
          'Delayed execution is in beta on Hobby (5 pending delayed tasks per app), Pro (50) and Scale (1,000,000), and is not included on Free.',
      },
      {
        question: 'What happens if I cancel a delayed task that already ran?',
        answer:
          'DELETE /v1/delayed-tasks/{id} only cancels pending tasks and is idempotent. Dispatching or finished tasks stay untouched and return their actual state.',
      },
    ],
  },
  {
    slug: DEPLOY_DIFF_SLUG,
    title: 'Preview deploy diffs, SBOM changes and environment drift in CI',
    summary:
      'Preview config changes and quota breaks before deploying, compare staging and production environment variables, and diff releases without plaintext secrets.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-12',
    faq: [
      {
        question: 'Does POST /v1/apps/{slug}/diff create any release or require MFA?',
        answer:
          'No. The deploy diff preview is strictly read-only, writes no deployment or audit rows, and accepts apps:read or deploy:write bearer keys without MFA.',
      },
      {
        question: 'Can release diffs or env-diff expose secret values?',
        answer:
          'Never. Release diffs only list added, removed or changed key names, and env-diff returns {present, value_hash} per scope without plaintext.',
      },
      {
        question: 'Does POST /v1/apps/{slug}/diff replace OpenAPI breaking-change checks?',
        answer:
          'No. App deploy diff reports quota breaks and text-level runtime or env warnings; response schema compatibility is checked via /v1/apps/{slug}/openapi/diff.',
      },
    ],
  },
  {
    slug: CRASH_SNAPSHOTS_SLUG,
    title: 'Find why a request failed in production, and prove the fix',
    summary:
      'Find the route and release behind a production 5xx, save the evidence, fix it or roll back, then check on real traffic that the errors stopped.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I prove that a production fix worked?',
        answer:
          'Compare the same route on real traffic before and after the change. `gregale debug verify` answers “recovered” only after at least 50 requests with under 5% failures, and “inconclusive” when there was too little traffic to tell.',
      },
      {
        question: 'Will automatic 5xx crash snapshots overload a failing instance?',
        answer:
          'No. Gregale captures only the first 5xx per window, allowing at most one capture in flight and none within 10 minutes of the previous capture.',
      },
      {
        question: 'Does forking a crash snapshot affect live production traffic?',
        answer:
          'No. Forking boots a separate isolated microVM restored from the captured crash memory with its own one-time access token while live traffic continues untouched.',
      },
      {
        question: 'Which plans include crash snapshots vs profile capture diffs?',
        answer:
          'Both features are in preview: profile capture diffs unlock on Hobby, Pro and Scale, while automatic 5xx crash snapshots and crash-snapshot forks unlock on Pro and Scale.',
      },
    ],
  },
  {
    slug: ACCESS_CONTROL_SLUG,
    title: 'Password-protect an app or limit it to your IPs, without code',
    summary:
      'Put HTTP basic auth, an API key or an IP allowlist in front of any app on Gregale with one command. Refused requests never reach or wake the app.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'Do I need to change my app to password-protect it on Gregale?',
        answer:
          'No. `gregale app update my-api --public-auth basic --basic-user team --basic-pass "$PASS"` makes the edge check every request. Your code and Dockerfile stay the same.',
      },
      {
        question: 'Which plans include basic auth and IP allowlists?',
        answer:
          'API-key access (`bearer`) is on Hobby, Pro and Scale. Basic auth and IP allowlists are on Pro and Scale. Pro apps can list 16 IP ranges and Scale apps 64.',
      },
      {
        question: 'Do blocked requests cost anything?',
        answer:
          'No. The edge refuses them before any instance is picked or woken, so they never reach the app and add no running time.',
      },
      {
        question: 'What stops someone from guessing the password?',
        answer:
          'After 10 wrong passwords in a minute from one network (an IPv4 /24 or IPv6 /64), that network gets 429 until the minute is over. Passwords must be 12 to 256 bytes and are stored encrypted.',
      },
      {
        question: 'How do I open the app to everyone again?',
        answer:
          '`gregale app update my-api --public-auth open`. Each mode replaces the previous one.',
      },
    ],
  },
  {
    slug: 'postgres-rest-api-row-level-security',
    title: 'A REST API on Postgres with row-level security, no backend',
    summary:
      'Turn Postgres tables into an API that supabase-js can call. In our test, visitors saw products, users saw only their orders, and a forged row was refused.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I get a REST API from Postgres without writing a backend?',
        answer:
          "Yes. Tools such as PostgREST, Supabase and Gregale's Data API turn each table into an endpoint. Row-level security in the database then decides which rows each caller can read or change.",
      },
      {
        question: 'Is it safe to let the browser query Postgres through an API?',
        answer:
          "It is if every table has row-level security and you test it as a second user. The key in the browser only names the API. Gregale's Data API refuses to serve a table without row-level security.",
      },
      {
        question: 'Can I use supabase-js without Supabase?',
        answer:
          "Yes, with an API that speaks the same protocol. We ran supabase-js 2.121.0 against Gregale's Data API by changing the URL and key and passing our own identity provider's token.",
      },
      {
        question: "Which plan includes Gregale's Data API?",
        answer:
          'Hobby, Pro and Scale. It is in beta. Hobby costs $10 a month and includes one database, so an API and its database fit on it.',
      },
    ],
  },
  {
    slug: 'managed-postgres-scale-to-zero-point-in-time-restore',
    title: 'Managed Postgres that sleeps when idle, with restores',
    summary:
      'One deploy created the database, ran the migration and went live in three minutes. See the wake time, restore time, limits and when to pick another host.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How long does a sleeping Postgres database take to answer?',
        answer:
          'In our test on December 22, 2026, the first connection and query took 1.19 seconds, against 0.15 while the database was awake. You can start the database together with the app to overlap the two waits.',
      },
      {
        question: 'How far back can I restore a Gregale database?',
        answer:
          'To any second of the last seven days, on Hobby, Pro and Scale. The restore makes a new copy and leaves the original alone. Ours was ready in 18 seconds with a small table.',
      },
      {
        question: 'Is Gregale Postgres highly available?',
        answer:
          'No. A database runs in one zone, and there is no standby in another. If you need to survive a zone failure, choose a host that offers a standby, such as Fly.io or Heroku Premium.',
      },
      {
        question: 'Can I connect with a normal Postgres client?',
        answer:
          'Yes. The app gets a standard connection string in DATABASE_URL, and any Postgres driver or ORM works. Versions 15 to 18 are available.',
      },
    ],
  },
  {
    slug: 'ai-gateway-token-caps-per-user',
    title: 'Limit AI tokens for each user before the call is sent',
    summary:
      'Give every user a daily token limit without changing your OpenAI code. In our test, 20 calls at once stopped exactly at the limit. Setup and trade-offs.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'How do I limit OpenAI usage for each user of my app?',
        answer:
          'Send a user ID with each call through a gateway that keeps a daily count for that ID and refuses calls over the limit. On Gregale you set it with gregale ai policy and --user-daily-tokens.',
      },
      {
        question: 'Can many calls at once go over an AI budget?',
        answer:
          "Yes, if the gateway only adds up finished calls. One that reserves the largest possible cost first can't be passed that way. In our test, 20 calls at once stopped at exactly 1,000 tokens.",
      },
      {
        question: 'Do I need to change my OpenAI code to use a gateway?',
        answer:
          'Not for a limit on the whole app. The SDK reads OPENAI_BASE_URL and calls the gateway. For a limit on each user, add one header with an opaque user ID.',
      },
      {
        question: 'Does Gregale charge for AI tokens?',
        answer:
          'No. You use your own provider key and pay the provider. The AI gateway is in beta and included in Hobby, Pro and Scale.',
      },
    ],
  },
  {
    slug: 'error-tracking-without-sdk-grouped-issues',
    title: 'Error tracking without an SDK: issues from your host',
    summary:
      'Every 5xx your app returns becomes a grouped issue tied to a release. In our test a fixed bug came back and the closed issue reopened in 13 seconds.',
    publishedOn: '2026-12-22',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I track errors without installing an SDK?',
        answer:
          'Yes, for server errors. A host that sees every response can group the 5xx ones by route and release. You need an SDK or a few lines of code for stack traces, and for errors in the browser.',
      },
      {
        question: 'What is a regression in error tracking?',
        answer:
          'A failure that comes back after you marked it as fixed. If you name the release with the fix, the issue reopens only when that release or a later one fails, not when an old one is still finishing.',
      },
      {
        question: 'Does Gregale Issues replace Sentry?',
        answer:
          "For server errors on a Gregale app, it can. It doesn't see browser or mobile errors and has no session replay. You can also run the Sentry SDK in your app and use both.",
      },
      {
        question: 'Which Gregale plans include Issues?',
        answer:
          "Hobby, Pro and Scale, with no charge per event. Events are kept for 7, 30 and 90 days. The Free plan doesn't include it.",
      },
    ],
  },
  {
    slug: UPLOAD_TRIGGER_SLUG,
    title: 'Run code when a file is uploaded, without Lambda',
    summary:
      'Add triggers to a bucket in gregale.yaml and every upload calls your app with an S3-style event. No Lambda, queue or IAM policy; the app sleeps between uploads.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'What does my app receive when a file is uploaded?',
        answer:
          'One `POST /` per matching write, as an asynchronous invocation, with the body AWS S3 events use (`Records`, `eventName`, bucket and object key). The object key is URL-encoded; decode it before use.',
      },
      {
        question: 'Can an upload be delivered twice?',
        answer:
          'Yes, delivery is at least once. The `x-gregale-event-id` header stays the same across retries, so record it before applying side effects. Failed deliveries end in the dead-letter queue (`gregale dlq list my-api`).',
      },
      {
        question: 'How long can my upload handler run?',
        answer:
          'Each delivery must be answered within the app’s request timeout: 30 seconds unless you raise it with gregale app my-api --request-timeout, up to 1 minute on Hobby, 5 minutes on Pro and 15 minutes on Scale. A longer attempt counts as a timeout and is retried, so move longer processing into a job.',
      },
      {
        question: 'Do triggers fire for browser uploads through signed URLs?',
        answer:
          'Yes. Writes through S3 SDKs, signed URLs, upload routes and multipart uploads all fire the trigger once the write is confirmed, so the browser never has to call back to say it finished.',
      },
      {
        question: 'Can I react to deletes, or send uploads to a queue?',
        answer:
          'Triggers fire on uploads only. For deletes, queues or another app, set the bucket notification rules with `gregale bucket notifications set`.',
      },
      {
        question: 'Which plans include bucket triggers?',
        answer:
          'Hobby, Pro and Scale. Triggers run app code, so Free answers 402. There is no charge per event; you pay for the time the app runs.',
      },
    ],
  },
  {
    slug: WAKE_AHEAD_SLUG,
    title: 'Stop cold starts from stacking up across services',
    summary:
      'When parked services call each other, each wakes in turn. Gregale wakes the services an app usually calls while the app wakes, so the waits overlap.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-13',
    faq: [
      {
        question: 'Is service wake-ahead on by default?',
        answer:
          'Yes for services in a project under the `project` service policy, the default for new project services. It is off for other apps and for pull-request previews. `gregale wake-ahead my-api off` turns it off.',
      },
      {
        question: 'How does Gregale know which services to wake?',
        answer:
          'Until an app has woken 20 times it wakes the services listed in `depends_on`. From then on it wakes only services the app called after at least half of its wakes and found parked on at least half of those calls.',
      },
      {
        question: 'Does wake-ahead cost extra?',
        answer:
          'A service woken ahead is billed like any running instance from the moment it wakes, and parks again after its idle timeout if nothing calls it. There is no separate fee.',
      },
      {
        question: 'Can wake-ahead wake my whole system at once?',
        answer:
          'No. It wakes at most three services per wake, two levels deep, within your plan concurrency limit, and skips while the platform uses 60% or more of its RAM ceiling.',
      },
    ],
  },
  {
    slug: RAILWAY_CONFIG_SLUG,
    title: 'Migrate railway.json and railway.toml before January 1, 2027',
    summary:
      'Railway is retiring Config as Code. Preview the move to railway.ts, check each environment and see when you can safely delete the old config files.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-16',
    faq: [
      {
        question: 'What is Railway Config as Code?',
        answer:
          'Railway’s name for a railway.json or railway.toml file in the repository that sets one service’s build and deploy settings, such as the builder, start command, pre-deploy command and health check path. Railway has deprecated it in favor of Infrastructure as Code in .railway/railway.ts.',
      },
      {
        question: 'When does Railway stop reading railway.json?',
        answer:
          'On January 1, 2027, a hard cutoff that also covers railway.toml. Until then the files keep working for services that already use them, and new services cannot use them. Earlier versions of Railway’s docs gave December 1, 2026.',
      },
      {
        question: 'What replaces railway.json on Railway?',
        answer:
          'Infrastructure as Code: one .railway/railway.ts file for the project, covering services, databases, volumes, domains and variables. The Railway CLI applies it with railway config plan and railway config apply, locally or from CI; Railway does not read it during deploys.',
      },
      {
        question: 'How do I migrate railway.json to railway.ts?',
        answer:
          'Preview with railway config migrate, then add --apply to write .railway/railway.ts. In each environment, clear the old Config File path with cutover, review railway config plan and apply the changes. Remove the old file once every environment that uses it has migrated.',
      },
      {
        question: 'What happens if I do not migrate?',
        answer:
          'From the cutoff, deploys ignore the file, so a start command, pre-deploy migration, health check or cron schedule that lives only there is dropped on the next deploy, and the service runs with its dashboard settings.',
      },
      {
        question: 'Can I move a railway.json service to Gregale instead?',
        answer:
          'Yes. startCommand becomes hosting.start in gregale.yaml, preDeployCommand becomes release.command, healthcheckPath becomes hosting.health and dockerfilePath becomes build.dockerfile. Add access: public for a public web service, and check the result with gregale deploy --dry-run. Gregale has no persistent volumes.',
      },
      {
        question: 'Can I test my API on Gregale without moving my Railway database or DNS?',
        answer:
          'Yes. Keep Railway serving traffic. Use a temporary Gregale URL, a separate managed PostgreSQL database and synthetic records to check reads, writes and recovery. The Node example tests routing only. Transferring production data is a separate step.',
      },
      {
        question: 'Which Gregale plan can roll back an API and its Postgres database together?',
        answer:
          'With one managed database, Pro at $30 a month is the first plan with room for the original and a restored copy. Hobby has one permanent slot. The release must migrate one managed database and its restore point must be inside the seven-day window. The app pauses during the switch and later writes stay on the original.',
      },
    ],
  },
  {
    slug: NIXPACKS_SLUG,
    title: 'Nixpacks is deprecated: move nixpacks.toml to Railpack',
    summary:
      'Railpack ignores nixpacks.toml. Map each Nixpacks setting to railpack.json, see where Railway, Coolify and Dokploy stand, and test the app on Gregale.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Is Nixpacks deprecated?',
        answer:
          'Nixpacks is in maintenance mode and not under active development; its README recommends Railpack. Railway’s docs list Railpack (the default) and Dockerfile as builders. No end date has been announced, and Coolify and Dokploy still offer Nixpacks.',
      },
      {
        question: 'Does Railpack read nixpacks.toml?',
        answer:
          'No. Railpack reads railpack.json, RAILPACK_ variables and Mise config files. A start command, build step or package that lives only in nixpacks.toml or a NIXPACKS_ variable is dropped on the first Railpack build.',
      },
      {
        question: 'How do I convert nixpacks.toml to railpack.json?',
        answer:
          '[start] cmd becomes deploy.startCommand, [phases.build] cmds becomes steps.build.commands, [phases.install] cmds becomes steps.install.commands, nixPkgs becomes packages (Mise names) and aptPkgs becomes buildAptPackages or deploy.aptPackages. Each NIXPACKS_ variable has a RAILPACK_ counterpart, such as RAILPACK_START_CMD.',
      },
      {
        question: 'Why does my app build but not start after switching to Railpack?',
        answer:
          'Its start command probably lived in nixpacks.toml. On Gregale, a Node app whose start was only there built in 28.6 seconds and then exited with status 0 before serving. Add deploy.startCommand to railpack.json or a start script to package.json.',
      },
      {
        question: 'Can I move a Nixpacks app to Gregale?',
        answer:
          'Yes. Gregale’s source builds detect Node, Python and Go and read railpack.json’s deploy.startCommand and packages; anything else Railpack would install goes in a Dockerfile. In our test the same railpack.json deployed in 77 seconds.',
      },
    ],
  },
  {
    slug: PG_UNDO_DELETE_SLUG,
    title: 'Undo a bad DELETE in Postgres without losing later writes',
    summary:
      'Branch the database from before the mistake and copy the missing rows back while the app keeps serving. Tested on Gregale, with how other hosts restore.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How do I recover rows deleted by mistake in managed Postgres?',
        answer:
          'Make a copy of the database as it was before the DELETE, then insert the rows the live database is missing. On Gregale: gregale postgres branch orders orders-before-delete --from <time> --ttl 2h, attach the branch to the app as RESTORED_DATABASE_URL, and run a script with gregale app exec that inserts each row with ON CONFLICT DO NOTHING.',
      },
      {
        question: 'Why not just restore the whole database to before the mistake?',
        answer:
          'Because everything written after that moment would disappear from what the app sees: new orders, sign-ups and job updates. Copying back only the missing rows keeps those writes. Restore the whole database when the mistake ruined everything after it, such as a migration that rewrote a table.',
      },
      {
        question: 'How far back can Gregale restore a Postgres database?',
        answer:
          'Any moment in the last 7 days, on Hobby, Pro and Scale. gregale postgres get shows the range you can restore from. Hobby includes 1 GiB of restore history, Pro 5 GiB and Scale 20 GiB; history grows with how much the database writes, not with its size.',
      },
      {
        question: 'Does a Postgres branch count toward my database limit?',
        answer:
          'Not if its TTL is 7 days or less. Hobby can have 2 such branches at once, Pro 5 and Scale 20, and each is purged at its TTL with no undo. A branch with a longer TTL, or a gregale postgres restore, is an ordinary database and counts toward the limit.',
      },
      {
        question: 'How long does a point-in-time restore take on Gregale?',
        answer:
          'In a production run on December 5, 2026, the branch command returned in 3 seconds and its connection was ready within about 15 seconds; a restore to a new database was ready 15 seconds after the command started. Copying 1,000 rows back with gregale app exec took 3 seconds, VM start included.',
      },
    ],
  },
  {
    slug: REDIS_CACHE_SLUG,
    title: 'A Redis-compatible cache that scales to zero and keeps its keys',
    summary:
      'Add a Valkey cache to an app with two commands: private address, REDIS_URL set before the first start, keys kept when it parks. Tested on Gregale, with costs.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Is a Gregale cache real Redis?',
        answer:
          'It is Valkey, the BSD-licensed fork of Redis, so Redis client libraries and Redis commands work unchanged. Lua scripts, pub/sub, streams and transactions work; commands that change the server, such as CONFIG, SAVE and REPLICAOF, are refused.',
      },
      {
        question: 'Does the cache keep its data when it scales to zero?',
        answer:
          'Yes. A cache that parks saves its memory with it, and the keys are back when the next command wakes it. A restart, a resize and a Valkey update keep the data too. A crash or a machine failure loses it, because a cache has no disk persistence or replica.',
      },
      {
        question: 'How much does a Redis cache cost on Gregale?',
        answer:
          'A running cache is billed like an app, by its VM memory plus 8 MB per running second, against your plan’s GB-RAM-hours. A 128 MB cache runs in a 208 MB VM, about 154 GB-RAM-hours a month if it never parks; Hobby includes 200 for $10 a month. A parked cache costs only snapshot storage.',
      },
      {
        question: 'Can I connect to the cache from my laptop?',
        answer:
          'Not directly: a cache has no public address, only a private one your bound apps reach. gregale redis exec sends one command from a short task inside a bound app and prints the reply, for example gregale redis exec my-cache GET hits.',
      },
      {
        question: 'Which Gregale plans include a cache?',
        answer:
          'Hobby includes one cache of up to 384 MB, Pro three and Scale ten of up to 512 MB each. Free has none. Caches have their own limit and do not use any of the plan’s app slots.',
      },
    ],
  },
  {
    slug: LOG_DRAINS_SLUG,
    title: 'Log drains: forward app logs over HTTPS or OpenTelemetry',
    summary:
      'Send every line a Gregale app writes to your logging service, as JSON over HTTPS or as OTLP. Tested in production, compared with Render, Vercel and Railway.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is a log drain?',
        answer:
          'A setting that forwards the lines your app writes to stdout and stderr to a logging service of your own as they are written. On Gregale, gregale logs drain create points an app at a public HTTPS URL, as one JSON object per line or as OTLP/HTTP log records.',
      },
      {
        question: 'Which Gregale plans include log drains?',
        answer:
          'Hobby and above: 3 drains per app and 10 per account on Hobby, 10 and 30 on Pro, 25 and 100 on Scale. Free has none. Drains have no separate charge; the bytes they deliver count toward the app’s monthly egress.',
      },
      {
        question: 'How fast are logs delivered?',
        answer:
          'In a production run on December 8, 2026, three lines arrived at the destination 5.2 seconds after the app wrote them, one POST per line, each with the Authorization header the drain was created with.',
      },
      {
        question: 'What happens if my logging service is down?',
        answer:
          'Lines the destination keeps refusing are retried and then dead-lettered, so a broken drain never holds up the app. gregale logs drain health shows the queue, the delivered, failed and dropped counts and the last error.',
      },
      {
        question: 'Can I send logs to an OpenTelemetry collector?',
        answer:
          'Yes. --kind otlp sends OTLP/HTTP log records in batches of up to 100 lines, with the request’s trace id as traceId, the level as severityText and the app’s slug as service.name.',
      },
    ],
  },
  {
    slug: EGRESS_ALLOWLIST_SLUG,
    title: 'Restrict an app’s outbound traffic with an egress allowlist',
    summary:
      'Let an app connect only to the address ranges you list, and see each blocked attempt with the command that would allow it. Tested on Gregale, with other hosts.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is an egress allowlist?',
        answer:
          'A per-app list of address ranges the app may connect to. With one set, every other destination is refused, hostnames included, so a compromised dependency cannot send your data anywhere else.',
      },
      {
        question: 'Can I allowlist a domain name instead of an IP range?',
        answer:
          'No. Entries are CIDR ranges, so list every range a service publishes, such as GitHub’s at api.github.com/meta. A service behind a CDN with changing addresses is hard to pin this way.',
      },
      {
        question: 'How do I see what my app was blocked from reaching?',
        answer:
          'gregale app my-api network blocked lists each refused destination with the reason, such as outside_allowlist, and the command that would allow it. In a December 8, 2026 test it showed the attempts about 20 seconds after they happened.',
      },
      {
        question: 'Which Gregale plans include an egress allowlist?',
        answer:
          'Hobby (8 entries per app), Pro (16) and Scale (64). Without one, an app can reach public hosts on ports 80 and 443 by hostname, on every plan.',
      },
      {
        question: 'Does an allowlist entry open private networks or port 25?',
        answer:
          'No. Private ranges, link-local and cloud metadata addresses, port 25 and the other ports closed on every plan stay refused even when an entry covers them.',
      },
    ],
  },
  {
    slug: BLOCK_COUNTRIES_SLUG,
    title: 'Block countries and IP ranges at the edge, without code',
    summary:
      'Refuse requests from chosen countries or IP ranges at Gregale’s gateway with one command, or keep them in a list rules share. Tested from a blocked country.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'How do I block a country on Gregale?',
        answer:
          "Create a geo rule: gregale edge rule create --app my-api --kind geo --match-host @app --match-path '/**' --geo-deny KP. Requests from that country get 403 geo_denied at the gateway, and the app never wakes for them.",
      },
      {
        question: 'Is country blocking available on the Free plan?',
        answer:
          'Yes: one geo rule per app on Free, 5 on Hobby, 25 on Pro and 100 on Scale. ip rules and reusable lists start at Hobby.',
      },
      {
        question: 'How does Gregale know a visitor’s country?',
        answer:
          'From the DB-IP country database the platform installs and updates monthly, applied to the client IP the platform’s proxy chain vouches for, not to headers the client or a CDN sends.',
      },
      {
        question: 'Can several apps share one list of blocked countries?',
        answer:
          'Yes. gregale edge rule-list create holds countries, IP ranges, ASNs, hosts or strings, and rules can use it with an in_list match. Editing the list updates every rule that uses it; in a December 8, 2026 test a country removed from the list got through 2 seconds later.',
      },
      {
        question: 'Does blocking a country stop VPN users?',
        answer:
          'No. A VPN or proxy in an allowed country gets through. Country blocking filters on network location, not on identity.',
      },
    ],
  },
  {
    slug: OWASP_WAF_SLUG,
    title: 'Add an OWASP Core Rule Set WAF to your API without code',
    summary:
      'Block SQL injection, XSS and path traversal at Gregale’s gateway with the OWASP Core Rule Set: observe, tune, then block. Tested in production, vs Vercel.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do I add a WAF to an API on Gregale?',
        answer:
          'Create a waf edge rule: gregale edge rule create --app my-api --kind waf --match-host @app. It starts in observe mode; review detections with gregale edge rule waf-review, then switch it to block with gregale edge rule update RULE_ID --app my-api --kind waf --waf-mode block. Attacks then get 403 waf_blocked at the gateway.',
      },
      {
        question: 'Which plans include the Gregale WAF?',
        answer:
          'Pro ($30 a month) and Scale. On Free and Hobby, geo and ip edge rules still refuse traffic by country or IP range at the gateway.',
      },
      {
        question: 'What does the WAF block?',
        answer:
          'In block mode it checks the URL, query and headers of every request against the OWASP Core Rule Set at paranoia level 1: SQL injection, cross-site scripting, path traversal, command injection, remote file inclusion, scanners and header injection. In a December 9, 2026 production run, all of these got 403 while a normal request got 200.',
      },
      {
        question: 'How do I fix a WAF false positive?',
        answer:
          'Run gregale edge rule waf-review to see which CRS rule fired on which path, then exclude that rule with gregale edge rule waf-exclude RULE_ID --add 942100. Keep the rule in observe or warn mode until the review shows no legitimate traffic would be blocked.',
      },
      {
        question: 'Does Vercel or Railway have an OWASP WAF?',
        answer:
          'Vercel’s OWASP core ruleset is on Enterprise, and on Pro only for a Priority project. Railway’s WAF is Under Attack Mode, a browser check that turns away non-browser clients, so it doesn’t suit an API. Checked December 9, 2026.',
      },
    ],
  },
  {
    slug: BROWSER_CHALLENGE_SLUG,
    title: 'Block scrapers without a CAPTCHA: a proof-of-work challenge',
    summary:
      'Make browsers solve a small proof of work at Gregale’s gateway and refuse scripts with 403, no CAPTCHA. Tested in production, vs Anubis, Cloudflare, Vercel.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do I block scrapers without a CAPTCHA on Gregale?',
        answer:
          'Create a challenge edge rule: gregale edge rule create --app my-site --kind challenge --match-host @app --match-path \'/*\' --match \'{"field":"verified_bot","op":"missing"}\' --mode log, check the logged events, then switch it on with gregale edge rule update RULE_ID --app my-site --mode enforce. Browsers solve a short proof of work; scripts get 403 challenge_required.',
      },
      {
        question: 'Does the challenge block my API clients or search engines?',
        answer:
          'No. Requests with a verified Gregale API key, consumer key or JWT are never challenged, and the verified_bot missing condition leaves verified search crawlers out of the rule. A request that only claims to be Googlebot in its User-Agent is still challenged.',
      },
      {
        question: 'How long does the challenge take?',
        answer:
          'At the default difficulty of 16 bits, a laptop solves it in a fraction of a second. In a December 9, 2026 production run, a browser on a MacBook Pro was challenged and passed within the same second. The pass then lasts an hour by default.',
      },
      {
        question: 'Which plans include the browser challenge?',
        answer:
          'Hobby ($10 a month) and above: 3 challenge rules per app on Hobby, 10 on Pro and 25 on Scale. Free has none.',
      },
      {
        question: 'How is this different from Anubis?',
        answer:
          'Both make the browser find a SHA-256 hash with leading zeros. Anubis is an open-source reverse proxy you run yourself in front of your app; the Gregale challenge is a rule on the gateway, so there is nothing to run and challenged requests never wake an app that has scaled to zero.',
      },
    ],
  },
  {
    slug: WS_OFFLOAD_SLUG,
    title: 'WebSocket & SSE offload: Durable Objects, Fanout, Pushpin',
    summary:
      'Compare edge socket offload on Cloudflare Durable Objects WebSocket Hibernation, Fastly Fanout, Pushpin GRIP, AWS API Gateway, and Gregale Managed Realtime.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How can my app hold thousands of idle WebSocket or SSE clients at $0 compute?',
        answer:
          'Move socket termination out of your container to an edge offload layer such as Cloudflare Durable Objects (WebSocket Hibernation API), Fastly Fanout, Pushpin GRIP, AWS API Gateway, or Gregale Managed Realtime. Heartbeats stay at the edge while your backend receives short HTTP callbacks only when messages arrive.',
      },
      {
        question: 'Does Cloudflare Durable Objects WebSocket Hibernation cover SSE?',
        answer:
          'Cloudflare’s WebSocket Hibernation API targets WebSocket servers. Gregale Managed Realtime and Fastly Fanout / Pushpin (GRIP) offload both WebSocket and Server-Sent Events (SSE) connections while your backend stays parked.',
      },
      {
        question: 'What are Gregale Managed Realtime plan limits and availability?',
        answer:
          'Original-protocol Managed Realtime is in Beta on Hobby ($10/mo, 200 concurrent connections), Pro ($30/mo, 1,000), and Scale ($99/mo, 5,000), with no separate per-connection surcharge. Resumable v2 cursors, retained history, presence, and channel_rules are in per-account Preview.',
      },
      {
        question: 'When should I run WebSockets inside my own container instead?',
        answer:
          'When clients send continuous high-frequency frames every second (such as multiplayer game state), an always-on container or gregale app <slug> --websocket-enabled avoids callback hops.',
      },
    ],
  },
  {
    slug: ANUBIS_ALT_SLUG,
    title: 'Anubis alternative: pre-wake proof of work at the edge',
    summary:
      'Compare self-hosted Anubis against Gregale gateway challenge + OWASP WAF rules that reject scrapers with 403 challenge_required before waking idle microVMs.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Why does self-hosted Anubis conflict with scale-to-zero hosting?',
        answer:
          'Anubis runs as an HTTP reverse proxy in front of your app: keeping it running 24/7 bills an idle proxy container all month, while scaling it to zero wakes the proxy on every scraper hit.',
      },
      {
        question: 'How does Gregale stop scrapers before waking the app microVM?',
        answer:
          'A challenge edge rule runs on the platform gateway and answers unverified requests with a 6 KB SHA-256 browser proof-of-work page or 403 challenge_required before traffic touches the app.',
      },
      {
        question: 'How do search crawlers and API clients bypass the proof of work?',
        answer:
          'Add --match \'{"field":"verified_bot","op":"missing"}\' so verified crawlers pass, while requests with a verified Gregale API key, consumer key, or JWT skip the challenge automatically.',
      },
      {
        question: 'Which Gregale plans include challenge edge rules?',
        answer:
          'Challenge rules start on Hobby ($10/mo, 3 rules per app; 10 on Pro, 25 on Scale) and are unavailable on Free. Rollout is per account (422 edge_feature_unavailable if not enabled yet).',
      },
    ],
  },
  {
    slug: PAUSE_RAM_BILLING_SLUG,
    title: 'MicroVM pause-in-RAM vs Fly, Koyeb and Unikraft billing',
    summary:
      'Reproducible benchmarks showing why burst vs 30-second traffic changes bills by 42.9% on 1s pause-in-RAM microVMs compared to 5-minute idle timers.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Why did burst vs evenly spaced 30-second requests cut FastAPI compute by 42.9%?',
        answer:
          'On a 256 MB FastAPI container in Gregale’s reproducible 2026-11-24 study, 8 spread requests took 14 awake seconds (3,696 MB-s) versus 8 awake seconds (2,112 MB-s) in bursts because grouped requests share a single ~1-second post-request pause transition.',
      },
      {
        question:
          'Why do Fly.io autostop, Koyeb Standard, and Railway Serverless stay billed at 1 req / 30s?',
        answer:
          'Platforms using 5- to 10-minute idle timers reset their timer on every request arriving every 30 seconds, so the VM stays active for all 730 hours per month.',
      },
      {
        question: 'When does pause-in-RAM cost more than an always-on instance?',
        answer:
          'When continuous traffic leaves gaps shorter than 2 seconds, the VM never pauses; flat always-on tiers on Fly.io ($2.19/mo for 256 MB), Railway, or Render cost less per compute hour.',
      },
      {
        question: 'How do Koyeb Light Sleep and Unikraft Cloud cooldowns differ?',
        answer:
          'Koyeb Light Sleep snapshots containers (~200 ms wake) after a 5-minute default idle period on Standard instances, while Unikraft Cloud uses configurable millisecond cooldowns to capture stateful microVM snapshots.',
      },
    ],
  },
  {
    slug: PG_ROLE_SEPARATION_SLUG,
    title: 'Separate Postgres migration role vs app role in prod',
    summary:
      'Attach managed Postgres twice with MIGRATION_DATABASE_URL in release steps and non-owner DATABASE_URL in serving instances so runtime ALTER/DROP returns 42501.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question:
          'How do I prevent a web app from running ALTER TABLE or DROP TABLE in PostgreSQL?',
        answer:
          'Attach the database twice: bind DATABASE_URL with --access read_write for runtime traffic and MIGRATION_DATABASE_URL with --access migration for release.command. Runtime DDL fails with SQLSTATE 42501 (insufficient_privilege).',
      },
      {
        question: 'Can the running app read MIGRATION_DATABASE_URL from its environment?',
        answer:
          'No. Gregale injects migration credentials only into release commands; serving microVMs never receive MIGRATION_DATABASE_URL, and laptop connect --access migration is also blocked.',
      },
      {
        question: 'What if an app like Windmill expects multiple named Postgres group roles?',
        answer:
          'Declare up to 16 non-login custom roles per database with gregale postgres roles create (Beta on Hobby $10/mo+). Use --bypass-rls carefully: it cannot coexist with Gregale Data API or Auth on the same database.',
      },
      {
        question: 'Does blocking DDL also stop runtime DELETE queries?',
        answer:
          'No. A read_write login can still delete or update rows it is allowed to write; pair role separation with Row-Level Security, --access read_only bindings, and coordinated code + PITR rollbacks.',
      },
    ],
  },
  {
    slug: EXCLUSIVE_OPS_SLUG,
    title: 'Prevent concurrent jobs without Redis: exclusive policies',
    summary:
      'Replace Redis/Redlock and advisory locks with Gregale Exclusive Operation Policies supporting queue, reject, and join_existing contention at trigger admission.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do Gregale Exclusive Operation Policies stop duplicate jobs without Redis?',
        answer:
          'Account-level policies (/v1/account/operation-policies or gregale job lock-policy set) serialize triggers and recurring Jobs using queue, reject, or join_existing before duplicate containers start.',
      },
      {
        question: 'How is security scope enforced on exclusive operation keys?',
        answer:
          'Account and platform-tenant scope are derived strictly from authenticated platform context—the business key only partitions concurrency within that scope and never selects a security boundary.',
      },
      {
        question: 'When does join_existing merge incoming work requests?',
        answer:
          'When two triggers or work intents share both the coordination key and matching equivalence_key (up to 128 chars), join_existing joins the active run instead of starting a second execution.',
      },
      {
        question: 'What happens if I retire an exclusive operation policy?',
        answer:
          'Active operations or trigger bindings block deletion with 409 Conflict. Once idle, DELETE /v1/account/operation-policies/{name} releases the active-policy quota slot while permanently reserving the name and preserving ownership history.',
      },
    ],
  },
  {
    slug: FEATURE_FLAGS_SLUG,
    title: 'Built-in feature flags without LaunchDarkly on Gregale',
    summary:
      'Environment-scoped feature flags on Gregale with expected_version atomic updates, immutable version rollback, and zero-exposure customer inspection.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question:
          'How do Gregale feature flags prevent conflicting updates from teammates or agents?',
        answer:
          'PUT /v1/projects/{slug}/environments/{environment}/flags enforces optimistic concurrency via expected_version (0 for initial creation) and returns 409 Conflict if another publish advanced the version.',
      },
      {
        question:
          'Can I test which rule matches a customer without logging an experiment exposure?',
        answer:
          'Yes. POST .../flags/{key}/inspect simulates evaluation for a customer_id or subject_id against the current or historical version, returning the matching reason and bucket without recording exposure.',
      },
      {
        question: 'Are Gregale feature flags enabled everywhere and available on npm/PyPI?',
        answer:
          'The API requires cluster operator enablement (FAAS_FLAGS_ENABLED), and Gregale’s SDKs are not published on npm or PyPI yet—install them from github.com/gregale-dev SDK repositories or manage flags via CLI/API.',
      },
      {
        question: 'How do rollbacks work for flag configs?',
        answer:
          'POST .../flags/rollback publishes a chosen historical configuration forward as a new immutable version while preserving allocation seeds.',
      },
    ],
  },
  {
    slug: PLATFORM_TENANTS_SLUG,
    title: 'Multi-tenant SaaS onboarding and atomic offboarding',
    summary:
      'Use Gregale Platform Tenants API and CLI for dry-run SaaS onboarding bundles, reconciliation plans, and single-transaction expected_plan_hash offboarding.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How does atomic SaaS customer onboarding work on Gregale?',
        answer:
          'POST /v1/account/platform-tenants/apply creates or reuses a tenant, consumers, tenant surfaces, and hostname intents in one retry-safe call—or validates them read-only with dry_run: true.',
      },
      {
        question: 'How does offboarding avoid race conditions when revoking a customer?',
        answer:
          'Preview first via POST .../offboarding-plan to obtain a 64-hex plan_hash, then submit POST .../offboarding-plan/apply with expected_plan_hash and Idempotency-Key. A stale plan fails with 409 Conflict and leaves state unchanged.',
      },
      {
        question: 'What is preserved vs revoked during platform-tenant offboarding?',
        answer:
          'Confirmed offboarding suspends the tenant, revokes linked consumer keys and tenant-bound tokens, and detaches only platform-managed consumers, surfaces, and hostnames—while retaining unmanaged resources, billing statements, usage history, and durable offboarding receipts.',
      },
      {
        question: 'Are multi-hostname Tenant Surfaces enabled by default?',
        answer:
          'Tenant surface routes (/v1/apps/{slug}/tenant-surfaces) return 503 when FAAS_TENANT_SURFACES_ENABLED is off on a cluster. Per-app custom and wildcard domains (Pro/Scale) remain GA via gregale domain create.',
      },
    ],
  },
  {
    slug: AUDIT_LOGS_SLUG,
    title: 'Immutable PaaS audit logs for humans and AI agents',
    summary:
      'Review live auth events, MFA-gated ISO 27001 post-deletion audit logs, deployment/secret trails, and opt-in gateway request audits on Gregale.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What is the difference between /v1/audit-events and /v1/audit-log on Gregale?',
        answer:
          '/v1/audit-events (gregale audit) reads the append-only live security events table (bounded list up to 100 rows; full pull via /v1/account/export), whereas MFA-gated /v1/audit-log reads the FK-free audit_log table designed to remain replayable after account or resource deletion.',
      },
      {
        question: 'Can another customer enumerate my audit event IDs?',
        answer:
          'No. GET /v1/audit-events/{id} isolates by caller account and returns indistinguishable 404 responses for cross-account IDs, while /v1/audit-log pins account_id and hides anonymous null-account rows.',
      },
      {
        question: 'How does Gregale audit AI coding-agent mutations?',
        answer:
          'Scoped --agent keys record --agent-reason context in approval flows (428 approval_required), leave reversible 7-day non-code changes under gregale mcp connection undo, and trace deploy histories via /v1/deployments/{id}/audit.',
      },
      {
        question: 'How does gateway request audit differ from telemetry?',
        answer:
          'GET /v1/apps/{slug}/audit/requests is opt-in, stores exact per-request gateway records (with verified consumer/tenant IDs) for 30 days (max 31-day query), and requires reviewing undeclared path-segment privacy before enabling.',
      },
    ],
  },
  {
    slug: HEROKU_PG15_SLUG,
    title: 'Heroku Postgres 15 EOL (Feb 2027): upgrade or migrate',
    summary:
      'Heroku Postgres 15 forced upgrades start Jan 28, 2027 before Feb 28 deletion. Upgrade steps and a verified 13.2s zero-laptop 241 MB pg_restore path.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'When does Heroku Postgres 15 reach end of life?',
        answer:
          'Heroku disabled new Postgres 15 database creation on November 11, 2026, begins forced upgrades on January 28, 2027, and restricts access and deletes remaining Postgres 15 databases starting February 28, 2027.',
      },
      {
        question: 'What limits apply to Heroku PGBackups signed URLs?',
        answer:
          'Per Heroku Dev Center docs, PGBackups handles moderately loaded databases up to 20 GB (not supported on Heroku Postgres Advanced) and heroku pg:backups:url returns a public signed custom-format URL expiring after 60 minutes.',
      },
      {
        question: 'Why does Gregale restore inside the release command instead of from a laptop?',
        answer:
          'gregale postgres connect --access migration is blocked from laptops because schema-owning migration credentials are scoped to release commands, while runtime read_write logins cannot create tables in public.',
      },
      {
        question: 'How fast was Gregale’s verified Postgres 15 dump and restore?',
        answer:
          'In a December 4, 2026 verification run (241 MB, 1,100,000 rows), pg_dump took 6s (39,915,512 bytes) and the release task downloaded the archive in 3s and finished pg_restore into PostgreSQL 18.7 in 8s (13.2s total release task).',
      },
      {
        question: 'Does Gregale include managed Redis or Valkey for Heroku Key-Value Store?',
        answer:
          'No. Gregale has no managed Redis or Valkey equivalent (Heroku Valkey 7 faces EOL on February 19, 2027), so keep external Redis/Valkey over TLS or upgrade in place on Heroku.',
      },
    ],
  },
  {
    slug: PUSHER_ABLY_ALT_SLUG,
    title: 'Pusher & Ably alternatives: WebSockets at $0 idle compute',
    summary:
      'Compare Pusher ($49/mo Startup) and Ably ($29/mo Pro) with Durable Objects, Fastly Fanout, Soketi, Centrifugo, and Gregale Managed Realtime.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do Pusher Channels and Ably price real-time connections?',
        answer:
          'Pusher Channels uses fixed tiers (Free Sandbox with 100 connections and 200,000 messages/day; Startup $49/mo for 500 connections) counting every fan-out delivery, while Ably includes 200 connections and 500 MAUs free before MAU-based Pro plans starting at $29/mo billed annually.',
      },
      {
        question: 'How does Gregale Managed Realtime price WebSockets and SSE?',
        answer:
          'Gregale Free has no WebSockets. Managed Realtime is in Beta on Hobby ($10/mo, 200 connections), Pro ($30/mo, 1,000), and Scale ($99/mo, 5,000) with no per-connection fee beyond app egress while your backend parks at $0 idle compute.',
      },
      {
        question: 'When should I stay on Pusher or Ably?',
        answer:
          'Keep Pusher or Ably if you need GA global edge POP delivery, mature presence SDKs, or strict multi-region SLAs today; Gregale’s resumable cursors, 24h retained history, and presence are in per-account Preview.',
      },
      {
        question: 'Which open-source Pusher replacement runs on my own server?',
        answer:
          'Soketi implements a Pusher-compatible protocol and Centrifugo provides standalone pub/sub/presence, though both require keeping a broker container running.',
      },
    ],
  },
  {
    slug: DOKPLOY_ALT_SLUG,
    title: 'Dokploy alternatives: managed PaaS vs self-hosted VPS',
    summary:
      'Compare Dokploy (OSS & Cloud) with Coolify, Railway, Render, Fly.io, and Gregale on idle sleep, VPS upkeep, managed Postgres, and pricing.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Does Dokploy Cloud include compute servers or just the control plane?',
        answer:
          'Dokploy is free open-source software you host on your own VPS, and Dokploy Cloud starts at ~$4.50/mo per connected server—you still supply and pay for the underlying VPS.',
      },
      {
        question: 'How do managed PaaS platforms differ on idle billing?',
        answer:
          'A VPS running Dokploy or Coolify bills 24/7 even with zero traffic. Gregale pauses Firecracker microVMs ~1s after requests end, Railway Serverless sleeps after 5–10m outbound idle, and Fly.io autostops Machines.',
      },
      {
        question: 'What does Gregale trade off against Dokploy?',
        answer:
          'Gregale has a proprietary control plane, single Canada region, no host volumes, and no managed Redis, in exchange for zero VPS maintenance, 7-day Postgres PITR, and coordinated code + DB rollbacks.',
      },
      {
        question: 'Which plan on Gregale includes managed PostgreSQL?',
        answer:
          'Managed PostgreSQL starts on Hobby ($10/mo for 5 apps and 1 DB); Free covers 1 app with no database.',
      },
    ],
  },
  {
    slug: MODAL_ALT_SLUG,
    title: 'Modal alternatives for Python APIs, jobs and MCP servers',
    summary:
      'Compare Modal ($30/mo credit, serverless GPUs) with RunPod, Fly.io, Cloud Run, Railway, and Gregale for Python FastAPI APIs, jobs, and MCP servers.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Does Gregale offer serverless GPUs like Modal or RunPod?',
        answer:
          'No. Gregale runs CPU-only Firecracker microVMs and has no GPUs—stay on Modal (which includes $30/mo Starter credit) or RunPod for GPU inference.',
      },
      {
        question: 'When does moving CPU Python APIs off Modal make sense?',
        answer:
          'When you run PostgreSQL-backed FastAPI backends, non-Python services, or OAuth remote MCP servers where bundled 7-day PITR Postgres, standard Dockerfiles, WAF/PoW edge rules, and hard spend caps simplify operations.',
      },
      {
        question: 'How do Cloud Run and Fly.io compare for CPU Python APIs?',
        answer:
          'Cloud Run bills purely per request with an always-free monthly allowance (separate Cloud SQL), while Fly.io gives multi-region Firecracker Machines and $4+/mo Managed Postgres.',
      },
      {
        question: 'Can Gregale run Python source deploys without Dockerfiles?',
        answer:
          'Yes—Gregale detects Python requirements/Procfile apps directly and supports standard Dockerfiles.',
      },
    ],
  },
  {
    slug: ACA_ALT_SLUG,
    title: 'Azure Container Apps alternatives for scale-to-zero APIs',
    summary:
      'Compare Azure Container Apps (180k vCPU-s free grant, Dapr, KEDA) with Cloud Run, Fly.io, Railway, Render, and Gregale for scale-to-zero APIs.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'What is included in Azure Container Apps free tier and scale-to-zero?',
        answer:
          'Azure Container Apps Consumption includes 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million HTTP requests free monthly, billing $0 when minReplicas is set to 0.',
      },
      {
        question: 'Which alternatives reduce Azure VNet, ACR, and IAM setup overhead?',
        answer:
          'Fly.io, Railway, Render, and Gregale deploy directly from source or Dockerfiles without setting up Azure Resource Groups, ACR registries, Entra ID, or separate database firewalls.',
      },
      {
        question: 'When should a team stay on Azure Container Apps?',
        answer:
          'Stay on ACA when you need Azure VNet peering, Entra ID managed identities, KEDA custom event scalers, Dapr sidecars, or multi-region Azure compliance.',
      },
      {
        question: 'How does Gregale handle outbound service bindings compared to Dapr?',
        answer:
          'Gregale’s Zero-Secret Outbound Relay checks upstream connectivity before releasing traffic without storing third-party tokens inside container env vars.',
      },
    ],
  },
  {
    slug: DENO_SUNSET_SLUG,
    title: 'Deno Deploy sunset (April 2027): Workers vs container PaaS',
    summary:
      'Deno Deploy sunsets in April 2027 after joining Cloudflare. Compare migrating to Workers + Durable Objects vs Deno containers on Fly, Cloud Run, or Gregale.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'When is Deno Deploy shutting down?',
        answer:
          'Following Deno’s October 9, 2026 announcement joining Cloudflare, Deno Deploy documentation states it will be sunset in April 2027.',
      },
      {
        question: 'What breaks if I move Deno KV to Cloudflare Workers KV?',
        answer:
          'Deno KV supports strongly consistent atomic transactions, whereas Cloudflare Workers KV is eventually consistent. Move transactional state to Cloudflare Durable Objects or D1 instead.',
      },
      {
        question: 'Can I run Deno unmodified on Gregale via Docker?',
        answer:
          'Yes—container deployments are GA, though Gregale has no native Deno buildpack, runs in one Canada region, and Deno containers have not been benchmarked on Gregale production.',
      },
      {
        question: 'Is Math.random() safe in Deno containers after a Gregale snapshot restore?',
        answer:
          'No. Deno and Bun do not load Gregale’s Node Math.random PRNG reseed after snapshot wake—always use crypto.randomUUID() or crypto.getRandomValues() for tokens and IDs.',
      },
    ],
  },
  {
    slug: MCP_CORS_SLUG,
    title: 'Fix MCP Streamable HTTP CORS, 406 and session ID errors',
    summary:
      'Debug remote MCP browser CORS failures, missing Mcp-Session-Id Expose-Headers, 406 Accept errors, and empty allowed_origins in gregale-mcp.json.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Why does my MCP server work in Claude Code but fail in browser clients?',
        answer:
          'Browser clients send an Origin header, and gregale-mcp.json defaults allowed_origins to empty ([]), which rejects every request carrying a browser Origin. Add your exact trusted browser origins and redeploy.',
      },
      {
        question: 'Why does initialize succeed in browser DevTools but the next call fails?',
        answer:
          'Browser fetch() hides the Mcp-Session-Id header unless your CORS response explicitly includes Access-Control-Expose-Headers: Mcp-Session-Id.',
      },
      {
        question: 'What causes HTTP 406 Not Acceptable on POST /mcp?',
        answer:
          'MCP Streamable HTTP transports expect Accept: application/json, text/event-stream. Scripts or health checks sending Accept: */* or application/json alone often trigger 406—keep readiness probes on /healthz.',
      },
      {
        question: 'How do I test Streamable HTTP discovery and origin rules locally?',
        answer:
          'Run gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy locally or gregale mcp server doctor --app my-mcp against the live URL.',
      },
    ],
  },
  {
    slug: MCP_OAUTH_401_SLUG,
    title: 'Fix MCP OAuth 401 and protected resource metadata errors',
    summary:
      'Fix 401 Bearer realm="apps", /.well-known/oauth-protected-resource --resource mismatches, and 403 tool_access_denied scope errors on remote MCP servers.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'Why does my MCP endpoint return 401 with Bearer realm="apps"?',
        answer:
          'The app was first deployed via generic gregale deploy, enabling Gregale’s API-key gate. Clear it with gregale app my-mcp --no-require-authn so gregale-mcp.json controls auth instead.',
      },
      {
        question: 'Why do OAuth MCP clients reject valid JWTs at discovery?',
        answer:
          'The --resource flag in gregale-mcp.json must match the exact final public URL (including https:// and /mcp) returned in /.well-known/oauth-protected-resource.',
      },
      {
        question: 'Why is a newly added MCP tool missing or returning 403 tool_access_denied?',
        answer:
          'auth.tool_scopes in gregale-mcp.json acts as an allowlist even on open servers—every registered tool must be listed (empty array [] for open access, or scope strings) or calls return 403 tool_access_denied.',
      },
      {
        question: 'How do I deploy an external-oauth MCP server through pre-cutover checks?',
        answer:
          'Pass a valid client token via --token-env MCP_ACCESS_TOKEN on gregale mcp server deploy so the pre-traffic catalog probe authenticates.',
      },
    ],
  },
  {
    slug: MCP_TOOLS_TIMEOUT_SLUG,
    title: 'Fix MCP tools/list timeouts and schema drift on deploy',
    summary:
      'Fix request_budget_exceeded timeouts on slow MCP tools, failed pre-cutover catalog probes, and schema drift using lock, watch, and readiness alerts.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'Why do slow MCP tools fail at 30s or 60s with request_budget_exceeded?',
        answer:
          'Hobby caps request timeouts at 60s; first mcp server deploy sets 300s on Pro and Scale, and Scale supports up to 900s via gregale app my-mcp --request-timeout 900.',
      },
      {
        question: 'What happens if a new deploy fails tools/list discovery?',
        answer:
          'Gregale connects as an MCP client before shifting traffic; if initialize or tools/list fails, promotion stops and the previously healthy version keeps serving.',
      },
      {
        question: 'How do I catch accidental tool-schema changes?',
        answer:
          'Generate gregale-mcp.lock.json with gregale mcp server lock --app my-mcp and run gregale mcp server watch or gregale mcp readiness --baseline gregale-mcp.lock.json.',
      },
      {
        question: 'How do I alert when a live MCP server stops responding?',
        answer:
          'Enable monitor on PUT /v1/apps/my-mcp/mcp-readiness-policy (60s+ probes) and create an alert on the mcp_readiness_unhealthy metric.',
      },
    ],
  },
  {
    slug: PG_FIRST_QUERY_SLUG,
    title: 'Slow first query after Postgres scales to zero: what to do',
    summary:
      'A suspended database makes the first query wait. Measured on Gregale: 1.1 to 1.75 s to connect cold, 0.26 s awake, 0.92 s with app-wake on, and the trade-offs.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'Why is the first Postgres query slow after idle?',
        answer:
          'The database’s compute suspended while it was idle, and the first connection has to start it again. If the app scaled to zero too, the request waits for the app’s wake and then for the database’s.',
      },
      {
        question: 'How long does a suspended Gregale database take to answer?',
        answer:
          'In a production run on December 8, 2026, connecting to a suspended database took 1.1 to 1.75 seconds, against 0.26 seconds when it was awake, with the database in a different region from the app. A query on an open connection took 25 ms.',
      },
      {
        question: 'What does app-wake do?',
        answer:
          'It starts the database as soon as an app bound to it starts waking, so the two starts overlap; in the same test the cold connect took 0.92 seconds with it on. Every app wake then starts the database, and each start bills at least one suspend timeout of compute.',
      },
      {
        question: 'Can I stop a Gregale database from suspending?',
        answer:
          'Not entirely: always-on compute is not part of the plans. Raise the suspend timeout up to 1 hour with gregale postgres suspend-timeout set, so a database used every few minutes stays up between uses.',
      },
      {
        question: 'How do I find what keeps waking my database?',
        answer:
          'gregale postgres activity orders-db --since 7d lists the starts with a likely cause for each and prints the setting that would fix the largest. Starts are recorded from the usage sweep and can lag by up to an hour.',
      },
    ],
  },
  {
    slug: AUTOSCALE_TARGETS_SLUG,
    title: 'Autoscale on requests per second, CPU or a schedule',
    summary:
      'Declare per-instance targets for requests per second or CPU in gregale.yaml, add warm windows in your time zone, keep a minimum of zero. Tested in production.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'How do I autoscale on requests per second on Gregale?',
        answer:
          'Add a scaling block to gregale.yaml with min_instances, max_instances and a target such as metric: rps, value: 20. Each target is the load one instance should carry, and Gregale adds instances up to the maximum when it is exceeded.',
      },
      {
        question: 'Can I combine CPU and request targets?',
        answer:
          'Yes. List several targets and the app gets as many instances as the most demanding one needs. The targets are concurrent_requests, rps, cpu, queue_depth, queue_lag and custom.',
      },
      {
        question: 'How do I keep instances warm during business hours?',
        answer:
          'Add a schedule with a cron time, a duration and a min_instances, in any IANA time zone. In a December 8, 2026 test, a 5-minute window started an instance at its first minute with no traffic, and the instance was gone 3 seconds after the window closed.',
      },
      {
        question: 'Does an autoscaled app still scale to zero?',
        answer:
          'Yes, if min_instances is 0. Outside every schedule window the app falls back to its minimum and parks when idle. Scheduled instances are billed like any running instance, whether or not traffic arrives.',
      },
      {
        question: 'How many instances can an app scale to?',
        answer:
          'Up to the plan’s instances per app: 1 on Free, 2 on Hobby, 5 on Pro and 20 on Scale. One instance takes up to 80 requests at once before Gregale starts another.',
      },
    ],
  },
  {
    slug: DEPLOY_ALIAS_SLUG,
    title: 'A stable URL for one exact deployment: deployment aliases',
    summary:
      'Name a deployment and get a URL that keeps serving it after newer releases go live. Tested on Gregale, compared with Cloud Run revision tags and Vercel URLs.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-08',
    faq: [
      {
        question: 'What is a deployment alias?',
        answer:
          'A name you give one deployment, with a URL of its own that keeps serving that deployment after newer ones go live. gregale release alias set --app my-api --name candidate --release v44 creates it.',
      },
      {
        question: 'Can I point an alias at an old deployment?',
        answer:
          'Only at a live or in-progress one: a superseded deployment is refused, so roll back to it or redeploy it first. Once set, the alias keeps its deployment’s build, so it keeps working after newer releases.',
      },
      {
        question: 'Does an alias change where production traffic goes?',
        answer:
          'No. It adds a URL and moves none of the main URL’s traffic. To split traffic between two deployments, use a canary deploy.',
      },
      {
        question: 'How many aliases can an app have?',
        answer:
          '5 on Free, 10 on Hobby, 25 on Pro and 50 on Scale. Above the limit, a new alias fails with 403 plan_limit_deployment_aliases; moving an existing alias always works.',
      },
      {
        question: 'How is this different from Vercel’s deployment URLs?',
        answer:
          'Vercel gives every deployment a unique generated URL, kept as long as its retention policy allows. A Gregale alias is a name you choose and can move to another deployment, like a Cloud Run revision tag.',
      },
    ],
  },
  {
    slug: KOYEB_MISTRAL_SLUG,
    title: 'Koyeb after Mistral: no Starter plan for new users',
    summary:
      'Koyeb is joining Mistral AI, and new users must subscribe to Pro at $29 a month. What changed, who should stay, and a Koyeb app moved to Gregale.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'Did Mistral AI buy Koyeb?',
        answer:
          'Koyeb announced a definitive agreement to join Mistral AI on February 17, 2026, subject to closing conditions. Koyeb expects the platform to become a core component of Mistral Compute. As of December 5, 2026, neither Koyeb’s blog nor its changelog had announced that the deal closed.',
      },
      {
        question: 'Does Koyeb still have a free plan?',
        answer:
          'Not for new users. New organizations need a payment method and a Pro, Scale or Enterprise subscription; Pro is $29 a month with $10 of compute included. Each organization still gets one Free Instance (512 MB, 0.1 vCPU) and a free database type limited to 5 hours of compute a month.',
      },
      {
        question: 'What happens to my Koyeb Starter plan?',
        answer:
          'Nothing, according to Koyeb: an organization already on Starter keeps it, Koyeb keeps billing it directly, and no Mistral account is needed. Koyeb has not announced an end date for Starter.',
      },
      {
        question: 'Can I move a Koyeb app to Gregale without code changes?',
        answer:
          'Usually. Gregale reads a Procfile, detects Node, Python and Go, and builds a Dockerfile as is. Koyeb’s own example-fastapi repository deployed unchanged: the image built in 36.4 seconds and the deploy returned after 58 seconds.',
      },
      {
        question: 'How do I move a Koyeb Postgres database?',
        answer:
          'Dump it with pg_dump from your machine, put the file at an HTTPS URL that expires, and restore it in a release command with a migration login. To keep the Koyeb database during the move instead, a Gregale app needs outbound port 5432, which Pro and Scale apps can open.',
      },
    ],
  },
  {
    slug: RUST_AXUM_SLUG,
    title: 'Host a Rust Axum API with PostgreSQL on scale-to-zero microVMs',
    summary:
      'Deploy an Axum and sqlx API from a two-stage Dockerfile, run migrations with their own credential, and pause between requests. Measured on Gregale.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'Does Gregale build Rust without a Dockerfile?',
        answer:
          'No. Gregale builds Node, Python and Go from source. For Rust, add a Dockerfile that compiles with Cargo and copies the binary into a small runtime image such as distroless/cc. Our Axum API compiled in 69 seconds on Gregale’s builder.',
      },
      {
        question: 'How much memory does a Rust API use on Gregale?',
        answer:
          'Our Axum and sqlx API used 8 MB while serving, from a 57 MB image. That fits the Free plan’s 256 MB, but Free has no managed PostgreSQL, so with a database it needs Hobby.',
      },
      {
        question: 'Does sqlx work through Gregale’s connection pooler?',
        answer:
          'Yes. DATABASE_URL goes through a pooler in transaction mode, and sqlx’s prepared statements worked through it in our test with no change to the code or the connection URL.',
      },
      {
        question: 'How do sqlx migrations run on Gregale?',
        answer:
          'The same binary runs them as the release command, for example /app/notes-api migrate, with MIGRATION_DATABASE_URL: a direct connection that can change the schema. The serving app never receives it, and if a migration fails, the previous version keeps serving.',
      },
      {
        question: 'How fast does a parked Rust API wake up?',
        answer:
          'In our test the snapshot restore took 67 ms and the instance was running 109 ms into the wake. The first byte came at 1,181 ms, because the idle database also had to start its compute.',
      },
    ],
  },
  {
    slug: TS_MCP_OAUTH_SLUG,
    title: 'Host a TypeScript MCP server with OAuth 2.1 on scale-to-zero microVMs',
    summary:
      'Check OAuth 2.1 tokens in a remote MCP server built with the official TypeScript SDK: resource metadata, audience checks, 401 and 403. Measured on Gregale.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'What does the MCP spec require of a server that uses OAuth?',
        answer:
          'The MCP server is an OAuth resource server. It publishes protected resource metadata (RFC 9728), answers calls without a valid token with 401 and a WWW-Authenticate header that points to that metadata, and accepts only tokens issued for its own URL (RFC 8707). Sign-in, consent and token issuance are the authorization server’s job.',
      },
      {
        question: 'Which TypeScript SDK helpers handle MCP authorization?',
        answer:
          'In @modelcontextprotocol/sdk 1.x, mcpAuthMetadataRouter serves the protected resource metadata and requireBearerAuth sends the 401 and 403 answers. In version 2 of the SDK they are in @modelcontextprotocol/express. You supply the token verifier, for example jose checking JWTs against your authorization server’s keys.',
      },
      {
        question: 'Why does an OAuth-protected MCP server need access: public on Gregale?',
        answer:
          'Callers present your OAuth tokens, not Gregale API keys. On Hobby and above, an app without access: public asks every caller for a Gregale API key before the request reaches your code.',
      },
      {
        question: 'How fast does a parked MCP server answer the first call?',
        answer:
          'In our test the snapshot restore took 65 ms, the instance was running 115 ms into the wake, and an authenticated tools/call returned its first byte at 368 ms, including fetching the authorization server’s keys.',
      },
      {
        question: 'Which Gregale plan does a TypeScript MCP server need?',
        answer:
          'MCP hosting is available on the Hobby, Pro and Scale plans. Our server used 112 MB, well inside Hobby’s 512 MB per app.',
      },
    ],
  },
  {
    slug: COMPOSE_SLUG,
    title: 'How to deploy a Docker Compose app to production',
    summary:
      'Deploy a docker-compose.yml to production as it is, with database migrations that run before the app starts. Compared with Railway, Fly.io and Render.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-22',
    faq: [
      {
        question: 'Can I deploy a docker-compose.yml to production as it is?',
        answer:
          'On Gregale, yes. Run gregale deploy in the folder with compose.yaml or docker-compose.yml: it shows every service it will create and asks before creating anything. Each service with build: or a stateless image: becomes its own app, and any key Gregale can’t apply is named in the plan with the reason.',
      },
      {
        question: 'What happens to the postgres and redis services in my Compose file?',
        answer:
          'They are not run as containers. A postgres service becomes a managed PostgreSQL database named after the project and service, such as shop-db, on Hobby and above. For redis, mysql and mongo, the plan lists each variable that needs a value from an external provider.',
      },
      {
        question: 'Do Compose volumes work on Gregale?',
        answer:
          'No. volumes and tmpfs get a warning: there are no persistent volumes or bind mounts, and each start gets a fresh filesystem. Keep data in the managed database or in object storage.',
      },
      {
        question: 'How do I run database migrations with Docker Compose in production?',
        answer:
          'Run the migration as its own Compose service that waits for the database with condition: service_healthy, and make the app wait for it with condition: service_completed_successfully. Compose then starts the app only if the migration exits with status 0. On Gregale that step runs as the waiting service’s release command, once before each release goes live, and a failed migration leaves the previous release serving.',
      },
      {
        question: 'Which Gregale plan does a Compose project need?',
        answer:
          'Each Compose service counts toward your plan’s app limit. Free supports a project with one service; two or more services need Hobby ($10 a month) or above.',
      },
    ],
  },
  {
    slug: WAKE_PAGE_SLUG,
    title: 'How to show a “waking up” page instead of a timeout during a cold start',
    summary:
      'Show visitors a waking-up page instead of a blank wait or a 502 while a scaled-to-zero app starts, with no code. How Gregale, Render, Railway and Fly compare.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-11',
    faq: [
      {
        question: 'How do I show a loading page while my app cold-starts?',
        answer:
          'On Gregale there is nothing to build. When a browser page load waits more than 1.5 seconds for a waking app, Gregale’s edge sends a “Waking up your app…” page that checks again every 750 milliseconds and loads the app as soon as it is ready.',
      },
      {
        question: 'Will my API clients get an HTML page instead of JSON?',
        answer:
          'No. Only browser page loads, GET or HEAD requests that ask for text/html, get the page. fetch() and XHR calls, API clients, curl, webhooks and POST requests wait for the app instead.',
      },
      {
        question: 'How often do visitors see the waking page?',
        answer:
          'Rarely. Most wakes restore a memory snapshot within a fraction of a second, well under the 1.5-second threshold. The page appears mostly when an app boots fresh, such as the first start after a deploy, and starts slowly.',
      },
      {
        question: 'How do I make sure no visitor ever waits?',
        answer:
          'Keep an instance running on any paid plan with gregale app my-app --min 1. The app then never parks, and it is billed like any running instance.',
      },
    ],
  },
  {
    slug: CORS_SLUG,
    title: 'How to fix CORS errors without changing your backend code',
    summary:
      'Fix browser CORS errors with one command: the edge answers preflights and adds CORS headers, with no change to your API. Compared with Vercel, Render, Railway.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'How do I fix a CORS error without changing my backend?',
        answer:
          'On Gregale, run gregale edge cors allow my-api https://app.example.com. Gregale’s edge then answers the browser’s preflight and adds the CORS headers to your app’s responses, so your code doesn’t change.',
      },
      {
        question: 'Does a CORS preflight wake a scaled-to-zero app?',
        answer:
          'Not on Gregale. A matched OPTIONS preflight is answered with 204 at the edge, without waking the app, so it adds no cold start and no running time.',
      },
      {
        question: 'Can I allow every origin and still send cookies?',
        answer:
          'No. * can’t be combined with allow_credentials, and neither can a wildcard under a public suffix such as https://*.vercel.app. List your origins, or use a wildcard under your own domain such as https://*.example.com.',
      },
      {
        question: 'Which Gregale plan includes CORS rules?',
        answer:
          'Every plan, Free included; edge rules are in beta. CORS rules count toward the plan’s edge rules per app: 5 on Free, 25 on Hobby, 100 on Pro and 500 on Scale.',
      },
    ],
  },
  {
    slug: SECURITY_HEADERS_SLUG,
    title: 'How to add security headers (HSTS, CSP) without changing your code',
    summary:
      'Add a Content-Security-Policy, X-Frame-Options or any other security header to every response with one edge rule, on top of HSTS defaults. Compared across PaaS.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'Which security headers does Gregale add by default?',
        answer:
          'When your app sets none of them: Strict-Transport-Security, X-Content-Type-Options: nosniff and Referrer-Policy: strict-origin-when-cross-origin. X-Frame-Options and Permissions-Policy are not added by default.',
      },
      {
        question: 'How do I add a Content-Security-Policy without changing my code?',
        answer:
          'Create a headers edge rule: gregale edge rule create --app my-app --kind headers --match-host @app --match-path /** --headers-response-set "Content-Security-Policy:default-src \'self\'". It applies to every response on every host the app serves.',
      },
      {
        question: 'Why does my header rule apply only to the home page?',
        answer:
          'A rule created without --match-path matches only the root path /. Use --match-path /** to cover every path.',
      },
      {
        question: 'Does my app’s own header win over Gregale’s?',
        answer:
          'Over the defaults, yes: when your app sets one of those headers, Gregale sends your value unchanged. A headers rule that sets a header replaces it, so the rule’s value wins over your app’s.',
      },
    ],
  },
  {
    slug: RATE_LIMIT_SLUG,
    title: 'How to rate-limit an API per IP without writing code',
    summary:
      'Rate-limit an API per IP, API key or JWT subject with one edge rule; callers over the limit get 429 before your app wakes. Compared with Vercel and Cloud Run.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-11-27',
    faq: [
      {
        question: 'How do I rate-limit an API per IP without code?',
        answer:
          'On Gregale, create a throttle edge rule keyed by IP: gregale edge rule create --app my-api --kind throttle --match-host @app --match-path /api/** --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20. Callers over the limit get 429 rate_limited from the edge.',
      },
      {
        question: 'Do rate-limited requests wake my app or cost money?',
        answer:
          'No. A refused request is answered at Gregale’s edge, so the app never wakes for it and it adds no running time.',
      },
      {
        question: 'Is the rate limit per server or for the whole app?',
        answer:
          'For the whole app. Buckets are counted across every gateway that serves it, not per gateway.',
      },
      {
        question: 'Can I limit only failed logins?',
        answer:
          'Yes. With count_statuses set to [401], every request is admitted while the bucket has a token, but only 401 responses use one, so failed sign-ins are limited and successful ones are not.',
      },
      {
        question: 'What are the rate limit plan limits?',
        answer:
          'Throttle rules per app: 1 on Free, 5 on Hobby, 25 on Pro and 100 on Scale. A rule’s rate can be at most 5, 20, 100 and 500 requests a second, and its burst 20, 100, 500 and 2,000.',
      },
    ],
  },
  {
    slug: NOT_SCALING_SLUG,
    title: 'Why isn’t my app scaling to zero? How to find what keeps it running',
    summary:
      'Find what keeps an app from scaling to zero with one command: requests, open connections, minimums or background work. Compared with Cloud Run, Fly.io, Railway.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-11',
    faq: [
      {
        question: 'How do I find out why my app is not scaling to zero?',
        answer:
          'On Gregale, run gregale debug running my-api. It names what stopped the scheduler from parking the app, such as request_activity, open_connection, min_instances or tail_tasks, and shows a history of its checks.',
      },
      {
        question: 'How long does an idle app stay running on Gregale?',
        answer:
          'Until its idle timeout passes with no requests: by default 1 minute on Free and Hobby, 5 on Pro and 10 on Scale. Set anything from 10 seconds up to twice the default with gregale app update my-api --idle 30.',
      },
      {
        question: 'Do idle database connections keep my app running?',
        answer:
          'Not in our test. Idle outbound connections the app held, and a connection it wrote to every 3 seconds, did not stop the instance from freezing about 20 seconds after the last request with a 10-second idle timeout.',
      },
      {
        question: 'Am I billed while an instance waits for its idle timeout?',
        answer:
          'Not while it is paused. About a second after its last request an idle instance is paused in memory, and at the idle timeout it is frozen; paused and frozen seconds are not billed. Minimum instances are billed while they run.',
      },
    ],
  },
  {
    slug: DOMAIN_PENDING_SLUG,
    title: 'Custom domain stuck on pending DNS or SSL: how to find the missing record',
    summary:
      'Why a custom domain is stuck on pending DNS or SSL: the dig commands that show the missing record, the usual causes, and a one-command check on Gregale.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'Why is my custom domain stuck on pending?',
        answer:
          'Usually a missing record: the _faas-verify TXT record that proves you own it, or the CNAME that points it at Gregale. gregale domain doctor api.example.com runs five checks and prints the exact record to add or remove.',
      },
      {
        question: 'Why won’t my SSL certificate issue?',
        answer:
          'Gregale issues the certificate only after it sees the TXT record and the name points at Gregale. A proxied (orange-cloud) Cloudflare record or CAA records that don’t allow letsencrypt.org also stop it.',
      },
      {
        question: 'How long does custom domain verification take?',
        answer:
          'Gregale checks a pending domain automatically, and gregale domain verify checks at once, at most every fifteen seconds. Once ownership and routing check out, the certificate is issued on the first HTTPS connection, usually within a minute.',
      },
      {
        question: 'How do I check the DNS records for a custom domain?',
        answer:
          'Ask a public resolver with dig: dig +short CNAME api.example.com @1.1.1.1 shows where the name points, dig +short TXT _faas-verify.api.example.com @1.1.1.1 shows Gregale’s ownership record, and dig +short CAA example.com @1.1.1.1 shows which certificate authorities may issue. Empty output means public DNS doesn’t have the record yet.',
      },
      {
        question: 'Why does dig return SERVFAIL for my domain?',
        answer:
          'If dig +cd returns an answer for the same name, DNSSEC validation is failing, usually because a DS record from your previous DNS provider is still at the registrar. Update the DS record for the new provider or remove it.',
      },
      {
        question: 'Which Gregale plans include custom domains?',
        answer:
          'Every plan, Free included, with certificates at no extra cost. Wildcard domains are on Pro and Scale. The domain doctor is in preview on every plan.',
      },
    ],
  },
  {
    slug: SAAS_DOMAINS_SLUG,
    title: 'Custom domains for SaaS customers: wildcards and tenant domains',
    summary:
      'Give each SaaS customer a subdomain or their own domain on one Gregale app, with automatic HTTPS. Limits and costs vs Vercel, Cloudflare for SaaS and Render.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-09',
    faq: [
      {
        question: 'How do I give every SaaS customer a subdomain on Gregale?',
        answer:
          "Add one wildcard domain to the app with gregale domain create --app my-saas --domain '*.yourapp.com', publish the TXT record at _faas-verify.yourapp.com and the wildcard CNAME it prints, and each subdomain gets its own certificate on its first HTTPS connection. Wildcard domains are on Pro and Scale.",
      },
      {
        question: 'How do customers bring their own domain?',
        answer:
          'Your onboarding calls POST /v1/domains with the domain and your app id. The response lists a TXT record and a CNAME for the customer to publish; GET /v1/domains/{domain}/status reports ownership, routing and HTTPS until the status is ready. Custom domains work on every plan.',
      },
      {
        question: 'Does Gregale charge per custom domain?',
        answer:
          'No. There is no per-domain or per-certificate fee. Only domains still waiting for verification are limited: 20 per app and 100 per account on Pro, 100 and 500 on Scale. Cloudflare for SaaS charges $0.10 a month per hostname past 100, and Render $0.25 a month per domain past the plan allowance.',
      },
      {
        question: 'How many wildcard subdomains can get a certificate?',
        answer:
          'At most 40 new subdomains per wildcard get a certificate in any 7 days, and subdomains that already have one keep it. gregale domain host set lists up to 100 names you serve, so random names can’t use that budget.',
      },
      {
        question: 'How does my app know which customer a request is for?',
        answer:
          'Gregale routes every hostname to the same app, and the app maps the Host header to a tenant. Refuse unknown hosts, keep session cookies host-only, and check that the signed-in user belongs to that tenant on every request.',
      },
    ],
  },
  {
    slug: ENV_UNDO_SLUG,
    title: 'How to undo a bad environment variable change',
    summary:
      'Undo a bad environment variable change: a config guard restores the old values when the app starts failing, and env history lists every change.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'How do I undo a bad environment variable change?',
        answer:
          'On Gregale, a config guard does it when the change makes the app fail: it restores the previous values and restarts the app. For a change that doesn’t cause errors, find the old value with gregale env history my-api and set it again with gregale env set.',
      },
      {
        question: 'When does the config guard roll back a change?',
        answer:
          'When the new config causes at least 5 server errors that are at least half of its requests, judged for 10 minutes from the first request served with it. In our test it restored the previous config 23 seconds after a breaking change.',
      },
      {
        question: 'Can gregale env rollback restore a secret?',
        answer:
          'No. Config revisions never hold secret values, and values set with gregale env set or env push are sealed secrets. env rollback restores plain variables and lists each secret that differs, with both versions, so you can set it again.',
      },
      {
        question: 'Do I need to redeploy after changing an environment variable?',
        answer:
          'No. Pass --restart to env push to apply the values now; otherwise they apply on the next cold wake. Changes invalidate the app’s snapshots, so an old value can’t come back through a restore.',
      },
    ],
  },
  {
    slug: ONE_OFF_SLUG,
    title: 'How to run a one-off command in production (a heroku run alternative)',
    summary:
      'Run migrations and scripts against production in a fresh VM of the live deployment, with its env and secrets, exit codes and timeouts. Compared with heroku run.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'What is the Gregale equivalent of heroku run?',
        answer:
          'gregale app exec my-api -- <command>. It runs the command in a fresh VM built from the app’s live deployment, with its files, environment variables, secrets and bindings, streams the output back and exits with the command’s exit code.',
      },
      {
        question: 'Does a one-off command affect my running app?',
        answer:
          'It runs in its own VM, which never serves traffic and is destroyed when the command ends, so a command that crashes takes no serving instance with it.',
      },
      {
        question: 'How long can a one-off command run?',
        answer:
          'An hour by default. Set --timeout-seconds to stop it sooner; a command stopped by its timeout exits with 124.',
      },
      {
        question: 'Is a one-off command billed?',
        answer:
          'Yes, like a running instance: per second at the app’s memory, from the moment the command starts until it ends, under the app it belongs to.',
      },
    ],
  },
  {
    slug: CI_DEPLOY_SLUG,
    title: 'Deploy from GitHub Actions without storing an API key',
    summary:
      'Deploy from GitHub Actions with GitHub’s OIDC token instead of a stored secret, or from other CI with a deploy token bound to one app. Compared with Fly.io.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-11-28',
    faq: [
      {
        question: 'How do I deploy to Gregale from GitHub Actions without a secret?',
        answer:
          'Run gregale deploy --github to print a workflow, or gregale github setup my-api --repo acme/my-api to write it. The workflow uses id-token: write and trades GitHub’s OIDC token for a short-lived Gregale credential, so the repository stores no Gregale key.',
      },
      {
        question: 'How do I deploy from GitLab or another CI?',
        answer:
          'Mint a deploy token for the app with gregale app deploy-token create --app my-api --label gitlab, store it as GREGALE_TOKEN in the CI secret store, and run gregale deploy --name my-api --wait.',
      },
      {
        question: 'What can a Gregale deploy token do?',
        answer:
          'Deploy its one app and apply the settings the deploy carries. It can’t see other apps, delete or rename its app, add log drains, mint credentials or read crash data. It expires after 90 days by default.',
      },
      {
        question: 'Can I deploy only after my tests pass?',
        answer:
          'Yes. gregale github setup my-api --repo acme/my-api --wait-for CI deploys a push once your CI workflow passes for that commit; a failed run, a pull request run or a run from a fork deploys nothing.',
      },
    ],
  },
  {
    slug: 'per-route-request-timeout',
    title: 'Set a request timeout per API route without redeploying',
    summary:
      'Give API routes different Gregale edge budgets, verify request_budget_exceeded, and update a timeout without deploying again.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can API routes have different request timeouts?',
        answer:
          'Yes. Set a Gregale budget edge rule for a matching path and method. The rule sets its execution budget up to the plan limit without a new deployment.',
      },
      {
        question: 'Does a generic 504 mean the edge budget fired?',
        answer:
          'No. Check the response code and body. The Gregale execution-budget error shown here is HTTP 503 with request_budget_exceeded.',
      },
      {
        question: 'Does a request timeout guarantee the job stopped?',
        answer:
          'No. A failed HTTP request is not proof the application canceled its work. Use a job and a durable receipt when work needs to outlive the client.',
      },
    ],
  },
  {
    slug: 'undo-bad-redirect-without-redeploying',
    title: 'Undo a bad redirect without redeploying your app',
    summary:
      'Inspect a wrong redirect, restore a saved Gregale edge rule set, and verify the same deployment keeps serving.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'How can I fix a wrong redirect without redeploying?',
        answer:
          'If the redirect is configured at the edge, edit that redirect rule. To undo several related changes together, inspect and restore a saved edge rule set.',
      },
      {
        question: 'Does edge rule rollback restore just one redirect?',
        answer:
          'No. It restores the whole saved rule set as a new version. Edit just the redirect if unrelated changes must stay in place.',
      },
      {
        question: 'Does restoring the redirect clear browser caches?',
        answer:
          'No. A browser or intermediary that cached a permanent redirect can still serve it. Inspect a fresh response and the actual destination independently.',
      },
    ],
  },
  {
    slug: 'per-route-upload-size-limits',
    title: 'Set a different upload size limit for each API route',
    summary:
      'Set per-route request body limits at the Gregale edge and verify a 413 on one endpoint while the same file passes another.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Can two API routes have different upload size limits?',
        answer:
          'Yes. Create a Gregale limit edge rule for each route and method. Set each request body limit in bytes, without redeploying the app.',
      },
      {
        question: 'Why does a file smaller than the limit still return HTTP 413?',
        answer:
          'A body limit includes multipart form overhead, not just the file. A smaller cap at another proxy, the hosting plan or the application can also cause a 413.',
      },
      {
        question: 'Does an upload size limit validate file content?',
        answer:
          'No. It limits body size. Keep file type, authorization and content checks in your application or direct upload flow.',
      },
    ],
  },
  {
    slug: 'retry-failed-cron-jobs',
    title: 'How to retry a failed cron job without retrying bad input',
    summary:
      'Use Gregale cron failure rules to retry temporary upstream errors, stop on invalid input, and verify the attempt count on the same invocation.',
    publishedOn: '2026-12-11',
    updatedOn: '2026-12-11',
    faq: [
      {
        question: 'Should every failed cron job retry?',
        answer:
          'No. Retry a temporary failure when another attempt can succeed. Stop on permanent input errors. Hold and reconcile work when it may already have taken effect.',
      },
      {
        question: 'Can a Gregale HTTP cron retry a response with status 200?',
        answer:
          'Yes. The handler can send a mapped X-Gregale-Outcome-Code even with HTTP 200. A retry rule for that code makes the same invocation eligible for another attempt.',
      },
      {
        question: 'How do I prove a cron job retried?',
        answer:
          'Find the invocation ID for the scheduled occurrence and inspect that invocation’s attempt count. Two different invocation IDs could simply be two regular schedules.',
      },
    ],
  },
  {
    slug: 'cron-404-after-rollback',
    title: 'Why your cron job returns 404 after a rollback',
    summary:
      'Find a cron that still points to a newer route after rollback and verify the next scheduled run without deploying again.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-04',
    faq: [
      {
        question: 'Why does my cron endpoint return 404 after rolling back?',
        answer:
          'Gregale restores the selected application release and keeps the current cron settings. The older release may not have a POST handler for the configured path.',
      },
      {
        question: 'Do I need to redeploy to fix a cron path after rollback?',
        answer:
          'No, if the restored release has a compatible handler. Update the existing cron to point at that route and verify the next scheduled run on the restored release.',
      },
      {
        question: 'Can retrying fix a cron that points to a missing route?',
        answer:
          'No. Correct the path or run a version that serves it. Retries are useful for temporary failures, not for a missing handler.',
      },
    ],
  },
  {
    slug: 'private-cron-endpoint',
    title: 'Run a private cron endpoint without exposing it to the internet',
    summary:
      'Schedule an HTTP task on an internal-only Gregale worker and verify that public requests are denied while the internal scheduled run succeeds.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-06',
    faq: [
      {
        question: 'How do I keep a cron endpoint private on Gregale?',
        answer:
          'Place the endpoint on a dedicated internal-only app and use a Gregale HTTP cron to invoke it. Keep your public API on a separate app.',
      },
      {
        question: 'Does internal-only protect just the cron path?',
        answer:
          'No. It sets access for the whole app. Use a dedicated worker if your main application needs public ingress.',
      },
      {
        question: 'How do I tell whether the private cron actually ran?',
        answer:
          'Check its run history and match the successful run ID to the completed invocation and handler result. A saved cron configuration is not proof that the handler ran.',
      },
    ],
  },
  {
    slug: 'deploy-fastapi-sse-streaming',
    title: 'Deploy FastAPI SSE and verify the response is not buffered',
    summary:
      'Deploy a streaming FastAPI endpoint on Gregale and measure when complete server-sent events arrive at the public URL.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'How do I deploy FastAPI Server-Sent Events on Gregale?',
        answer:
          'Return text/event-stream from a FastAPI StreamingResponse and enable response streaming with gregale app update <app> --streaming-enabled. Gregale checks plan eligibility when you change the setting.',
      },
      {
        question: 'How can I tell if my SSE response is buffered?',
        answer:
          'Have your test endpoint send events a known interval apart. Measure the arrival of each complete event and when the response ends. If the events all arrive near the end, the path has not demonstrated incremental delivery.',
      },
      {
        question: 'Does curl -N fix SSE buffering at a reverse proxy?',
        answer:
          'No. It disables curl output buffering, not buffering or compression in an upstream server or proxy.',
      },
    ],
  },
  {
    slug: 'deploy-react-fastapi-same-domain',
    title: 'Deploy React and FastAPI on one domain without CORS',
    summary:
      'Deploy a React Vite frontend and a FastAPI backend separately, send /api to Python with Gregale edge routing, and verify both apps on one hostname.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-01',
    faq: [
      {
        question: 'Can I deploy React and FastAPI on one domain?',
        answer:
          'Yes. Deploy the React build and FastAPI as separate apps, then route /api and its subpaths on the frontend hostname to FastAPI. The browser keeps using that same hostname.',
      },
      {
        question: 'Why does the Vite API proxy stop working in production?',
        answer:
          'Vite server.proxy is a development server setting, not part of the built frontend. Add a production edge route for /api or configure a separate API origin and its CORS policy.',
      },
      {
        question: 'Does a same-origin edge route make a FastAPI backend private?',
        answer:
          'No. A publicly accessible FastAPI app can still be called through its own hostname. Use app authentication and authorization for protected data.',
      },
    ],
  },
  {
    slug: 'verify-cdn-cache-refresh-after-deploy',
    title: 'How to verify your CDN is serving the new version after a deploy',
    summary:
      'Check whether the edge is serving old content, require matching version headers on a group of public pages, and verify the cache receipt and response bodies.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-14',
    faq: [
      {
        question: 'How can I tell if a CDN is still serving old content after a deployment?',
        answer:
          'Compare the actual response version and body for the exact visitor URL with the version at the serving origin. A successful deployment or purge request alone does not prove what the CDN returned.',
      },
      {
        question: 'Can Gregale check several pages before refreshing their cache?',
        answer:
          'Yes. A version-checked group refresh requires every selected public GET response to return the expected X-Content-Version. A mismatch prevents that group from being published.',
      },
      {
        question: 'Does a failed cache refresh roll back the new deployment?',
        answer:
          'No. The refresh and the app deployment are separate. A refused refresh does not roll back the origin release, and cache misses can still reach it.',
      },
    ],
  },
  {
    slug: BILL_DRIVER_SLUG,
    title: 'Which app or endpoint is driving my cloud bill? How to find it',
    summary:
      'Gregale’s invoice has no cost per endpoint. Rank apps by cost, split one by deployment, find the route behind its memory peaks and size it down.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-03',
    faq: [
      {
        question: 'How do I see which app costs the most on Gregale?',
        answer:
          'Run gregale billing costs. It ranks every app and job by usage this month; add --month 2026-10 for an earlier month. gregale app costs my-api then splits one app by deployment, with compute and egress.',
      },
      {
        question: 'How do I find which endpoint uses the most memory?',
        answer:
          'Run gregale metric resources my-api. It lists each route with the share of memory and CPU peaks it was running for. A route with a high peak share that runs in few minutes is the one sizing the app.',
      },
      {
        question: 'How do I lower an app’s compute cost?',
        answer:
          'Compute is billed for the app’s memory while it runs, so give it the memory it uses with gregale app update my-api --ram 384, move a heavy route to a job, and let the app pause or park when idle.',
      },
      {
        question: 'Why does app costs show USD 0.00?',
        answer:
          'Usage within your plan’s included GB-RAM-hours shows as USD 0.00, with the usage in GB-hours beside it. Cost reports cover compute and app egress; subscription fees, tax and credits are on your invoices.',
      },
    ],
  },
  {
    slug: REQUEST_ANALYTICS_SLUG,
    title: 'See which routes, countries and referrers send your traffic',
    summary:
      'gregale metric requests breaks traffic down by route, country, referrer, client type or status, with errors and p95 per group, counted at the gateway. Tested.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-05',
    faq: [
      {
        question: 'How do I see which pages or API routes get the most traffic on Gregale?',
        answer:
          'Run gregale metric requests APP --since 24h --by route. The gateway counts every request that reaches the app through its public URL, so there is nothing to add to your code or pages, and IDs are folded into route templates such as GET /api/orders/{id}.',
      },
      {
        question: 'Can I see where my traffic comes from without Google Analytics?',
        answer:
          'Yes. gregale metric requests APP --by referrer_host groups requests by the host of the Referer header, such as news.ycombinator.com or chatgpt.com, and --by country groups them by country. No script, cookie or IP address is involved.',
      },
      {
        question: 'Does it separate bots from people?',
        answer:
          'Yes. --by ua_family groups requests into kinds of client such as chrome, safari, curl and bot. In the production run, 8 crawler requests were counted as bot, apart from the 16 browser requests.',
      },
      {
        question: 'How long does Gregale keep request analytics?',
        answer:
          '3 days on Hobby, 7 on Pro and 14 on Scale. The Free plan keeps none. For months of history or visitor counts, use a script-based analytics tool alongside it.',
      },
      {
        question: 'What does each breakdown show?',
        answer:
          'For each route, country, referrer, client type or status: the number of requests, the errors (status 400 and above) and the p50, p95 and p99 latency, plus the cold starts and latency of the whole window.',
      },
    ],
  },
];

/** FAQ answers as plain text, for structured data: no Markdown code spans. */
export function plainFaq(entries: readonly FaqEntry[]): FaqEntry[] {
  return entries.map(({ question, answer }) => ({ question, answer: answer.replaceAll('`', '') }));
}

const CANARY_LINK = `[Canary deploys with automatic rollback](/articles/${CANARY_SLUG}) explains the default rollout and what rolls a release back, and compares it with other platforms.`;
const MICROVM_LINK = `[A microVM for every app](/articles/${MICROVM_SLUG}) explains what each app's microVM isolates, and compares it with other platforms.`;

const HEROKU_ALTERNATIVES_LINK =
  '[Heroku alternatives in 2026](/articles/heroku-alternatives) compares the main platforms people move to from Heroku.';
const RENDER_ALTERNATIVES_LINK =
  '[Render alternatives in 2026](/articles/render-alternatives) compares the main platforms people move to from Render.';
const RAILWAY_ALTERNATIVES_LINK =
  '[Railway alternatives in 2026](/articles/railway-alternatives) compares the main platforms people move to from Railway.';
const FLY_ALTERNATIVES_LINK =
  '[Fly.io alternatives in 2026](/articles/flyio-alternatives) compares the main platforms people move to from Fly.io.';
const VERCEL_ALTERNATIVES_LINK =
  '[Vercel alternatives in 2026](/articles/vercel-alternatives) compares the main platforms people move to from Vercel for backends.';
const CLOUD_RUN_ALTERNATIVES_LINK =
  '[Google Cloud Run alternatives in 2026](/articles/cloud-run-alternatives) compares the main platforms people move to from Cloud Run.';
const KOYEB_MISTRAL_LINK = `[Koyeb after Mistral: no Starter plan for new users](/articles/${KOYEB_MISTRAL_SLUG}) explains what changed for new and existing Koyeb users and moves Koyeb's own FastAPI example to Gregale unchanged.`;
const PG_UNDO_DELETE_LINK = `[Undo a bad DELETE in Postgres without losing later writes](/articles/${PG_UNDO_DELETE_SLUG}) branches the database from before the mistake and copies the missing rows back while the app keeps serving.`;
const REDIS_CACHE_LINK = `[A Redis-compatible cache that scales to zero and keeps its keys](/articles/${REDIS_CACHE_SLUG}) adds a Valkey cache to an app with \`gregale add redis\`, then measures it parking and waking with its keys.`;
const KOYEB_ALTERNATIVES_LINK =
  '[Koyeb alternatives in 2026](/articles/koyeb-alternatives) compares the main platforms people move to from Koyeb.';
const NORTHFLANK_ALTERNATIVES_LINK =
  '[Northflank alternatives in 2026](/articles/northflank-alternatives) compares the main platforms people move to from Northflank.';
const DIGITALOCEAN_ALTERNATIVES_LINK =
  '[DigitalOcean App Platform alternatives in 2026](/articles/digitalocean-app-platform-alternatives) compares the main platforms people move to from App Platform.';
const REPLIT_ALTERNATIVES_LINK =
  '[Replit alternatives in 2026](/articles/replit-alternatives) compares the main platforms people move to from Replit.';

const PREVIEW_LINK =
  '[Preview environments for every pull request](/articles/preview-environments) explains what a preview includes and keeps out, and compares it with other platforms.';
const MCP_LINK =
  '[Where to host an MCP server](/articles/mcp-server-hosting) explains what an MCP server needs from a host, and compares the options.';
const MCP_COST_LINK = `[How much does it cost to host an MCP server?](/articles/${MCP_COST_SLUG}) works out a month at 100, 1,000 and 10,000 tool calls a day on Cloudflare Workers, Vercel, Cloud Run, Fly.io, Render and Gregale, with measured cold starts.`;
const MCP_MONITORING_LINK = `[Monitor an MCP server](/articles/${MCP_MONITORING_SLUG}) checks initialize and the tool catalog before each deploy and every minute, and fails on changed tool descriptions.`;
const NO_DEVOPS_LINK =
  '[Hosting a startup backend without a DevOps engineer](/articles/backend-without-devops) lists the operations work Gregale does and what your team still owns.';

const FASTAPI_JOBS_LINK = `[Where to host a FastAPI app with background jobs and Postgres](/articles/${FASTAPI_JOBS_SLUG}) explains where each kind of background work belongs, and compares the options.`;
const NODE_WORKER_LINK = `[Running a Node.js API and a worker together](/articles/${NODE_WORKER_SLUG}) shows how to keep an API and its worker on one version, and what the setup costs on each platform.`;

const PREVIEW_REVIEW_LINK = `[Coding agent previews with human approval for production](/articles/${APPROVAL_SLUG})`;
const AGENT_SAFETY_LINK = `[Best cloud platform for AI coding agents in 2026](/articles/${BEST_CLOUD_AGENTS_SLUG}), [Human approval before an AI agent changes production](/articles/${APPROVAL_SLUG}), [Undo what an AI agent changed in production](/articles/${UNDO_SLUG}), [Cap what an AI agent adds to your hosting bill](/articles/${BUDGET_SLUG}) and [Hosting platforms with an MCP server that deploys, reads logs and rolls back](/articles/${MCP_OPERATIONS_SLUG}) compare platforms and explain the limits Gregale puts on coding agents.`;
const CLAUDE_CODE_LINK = `[Let Claude Code deploy to production safely](/articles/${CLAUDE_CODE_SLUG}) shows the setup and the guardrails that hold whatever the agent runs.`;
const CURSOR_LINK = `[Let Cursor deploy to production safely](/articles/${CURSOR_SLUG}) shows the token, MCP and API guardrails for Cursor. ${AGENT_SAFETY_LINK}`;
const CODEX_LINK = `[Let OpenAI Codex deploy to production safely](/articles/${CODEX_SLUG}) shows the sandbox, token and API guardrails for Codex. ${AGENT_SAFETY_LINK}`;
const GEMINI_CLI_LINK = `[Let Gemini CLI deploy to production safely](/articles/${GEMINI_CLI_SLUG}) shows the settings, token and API guardrails for Gemini CLI. ${AGENT_SAFETY_LINK}`;

const DATABASE_ROLLBACK_LINK = `[Roll back a bad migration: code and database together](/articles/${DATABASE_ROLLBACK_SLUG}) explains why a code rollback is not enough after a migration, and how other platforms handle it.`;
const COLD_START_TIMES_LINK = `[How long is a cold start?](/articles/${COLD_START_TIMES_SLUG}) compares cold boots, restores and client response headers for Go, Node.js, Bun, FastAPI and Spring Boot, with CSV and JSON downloads.`;
const COLD_START_LINK = `[The first HTTP request after an idle hour](/articles/${COLD_START_SLUG}) compares a Go app after 1, 10 and 60 minutes idle and explains how to repeat the test.`;
const REALTIME_SCALE_ZERO_LINK = `[Hold WebSocket and SSE connections while your backend scales to zero](/articles/${REALTIME_SCALE_ZERO_SLUG}) explains how managed realtime holds client sockets at the edge while your microVM parks at zero compute.`;
const INBOUND_WEBHOOKS_LINK = `[Receive Stripe and signed webhooks while scaled to zero](/articles/${INBOUND_WEBHOOKS_SLUG}) explains edge signature verification, durable queuing, deduplication and dead-letter replay.`;
const EDGE_CACHE_LINK = `[Serve public API reads without waking your app](/articles/${EDGE_CACHE_SLUG}) explains declarative \`stale-while-revalidate\`, privacy bypass guarantees and \`Cache-Tag\` purging.`;
const OUTBOUND_RELAY_LINK = `[Call Stripe, OpenAI and third-party APIs without API keys in your app](/articles/${OUTBOUND_RELAY_SLUG}) explains zero-secret credential injection, route allowlists and daily budgets.`;
const OPENAPI_GATE_LINK = `[Block breaking OpenAPI changes and probe routes before traffic shifts](/articles/${OPENAPI_GATE_SLUG}) explains exit code \`2\`/\`3\` schema gates and \`x-gregale-hosting-check\` candidate probes.`;
const CODE_WORKFLOWS_LINK = `[Write durable workflows that sleep for months without a running VM](/articles/${CODE_WORKFLOWS_SLUG}) explains code-first retries, multi-day sleeps, deterministic replay and limits.`;
const SECRET_ROTATION_LINK = `[Rotate and revoke secrets without restarting containers or leaking snapshots](/articles/${SECRET_ROTATION_SLUG}) explains snapshot invalidation, draining restarts, in-process hot reload and revocation proofs.`;
const INTERNAL_SERVICES_LINK = `[Private service-to-service networking with caller allowlists and no VPC](/articles/${INTERNAL_SERVICES_SLUG}) explains zero-VPC discovery, caller scopes, private HTTPS and PR preview isolation.`;
const COMPANIONS_LINK = `[Run OpenTelemetry, Datadog and proxy sidecars on a PaaS without Kubernetes](/articles/${COMPANIONS_SLUG}) explains presets, custom digest-pinned companions, probes and secret grants.`;
const PULL_QUEUE_WORKERS_LINK = `[Run SQS-style pull queue workers with zero-secret workload identity](/articles/${PULL_QUEUE_WORKERS_SLUG}) explains pull leases, SDK heartbeating, scale-in safety and production isolation.`;
const SPEND_CAPS_LINK = `[Hard cloud spend caps that actually stop runaway bills](/articles/${SPEND_CAPS_SLUG}) explains day-one overage caps, MFA enforcement, HTTP 402 freezing and preview-only shutoffs.`;
const OTEL_TRACING_LINK = `[One-line OpenTelemetry tracing with deploy-to-deploy SQL regression detection](/articles/${OTEL_TRACING_SLUG}) explains zero-code instrumentation, SQL normalization, PII redaction and OTLP forwarding.`;
const AUTOSCALE_LAG_LINK = `[Autoscale containers from zero on Kafka lag, custom metrics and schedules](/articles/${AUTOSCALE_LAG_SLUG}) explains queue_lag vs queue_depth, pushed backlog metrics and cron warm windows.`;
const ENV_PROMOTION_LINK = `[Promote tested staging artifacts to production without rebuilding](/articles/${ENV_PROMOTION_SLUG}) explains immutable artifact promotion, secret isolation and verified dark cutovers.`;
const SYNTHETIC_CHECKS_LINK = `[Synthetic uptime checks on scale-to-zero apps without accidental bills](/articles/${SYNTHETIC_CHECKS_SLUG}) explains external probe alerts, failure classes and exact per-plan wake costs.`;
const STATIC_EGRESS_IP_LINK = `[Static egress IP on scale-to-zero without a NAT Gateway](/articles/${STATIC_EGRESS_IP_SLUG}) explains how to bind a dedicated outbound IP per app and region for partner allowlists.`;
const ATOMIC_RELEASES_LINK = `[Stop microservice version drift with atomic project releases and release graphs](/articles/${ATOMIC_RELEASES_SLUG}) explains read-only CI project checks, release-set pinning and coordinated multi-service rollouts.`;
const BINDING_VERIFICATION_LINK = `[Pre-traffic service binding verification for Postgres, S3 and queues](/articles/${BINDING_VERIFICATION_SLUG}) explains candidate-pinned connectivity canaries, transaction-locked promotions and durable CI runs.`;
const RELEASE_CONTROLS_LINK = `[Stop Friday-night outages with deploy freezes, approvals and scheduled rollouts](/articles/${RELEASE_CONTROLS_SLUG}) explains MFA human approvals, recurring/post-rollback freezes and scheduled deployments.`;
const EDGE_RULES_TRACE_LINK = `[Programmable edge rules and replayable trace testing without Nginx or Cloudflare](/articles/${EDGE_RULES_TRACE_SLUG}) explains gateway rate limits, schema validation, log mode and JSON trace scenarios.`;
const CRONS_EVENTS_LINK = `[Cron jobs and delayed tasks without an always-on server](/articles/${CRONS_EVENTS_SLUG}) shows schedules, one-off tasks up to 365 days out, events between apps and failed-run recovery, with measured start times.`;
const OBJECT_STORAGE_LINK = `[Private app object storage and direct browser uploads without S3 IAM boilerplate](/articles/${OBJECT_STORAGE_SLUG}) explains one-command S3 buckets, zero-wake upload routes and plan pricing.`;
const EGRESS_DENYLIST_LINK = `[Default SSRF protection with platform egress denylists across every plan](/articles/${EGRESS_DENYLIST_SLUG}) explains blocked RFC1918/metadata/NAT64 ranges, closed ports and registry SSRF guards.`;
const STORED_WORKFLOW_RECOVERY_LINK = `[Diagnose and recover failed stored workflows and missed schedules safely](/articles/${STORED_WORKFLOW_RECOVERY_SLUG}) explains recovery diagnostics, generation-fenced resumes, schedule catch-up and batch jobs.`;
const CONTAINER_COMPAT_LINK = `[Deploy any Docker container at scale-to-zero without rewriting for serverless](/articles/${CONTAINER_COMPAT_SLUG}) explains the Linux/amd64 OCI contract, snapshot PRNG reseeding and private registry pulls.`;
const PRIVATE_REGISTRY_LINK = `[Deploy a private Docker image from GHCR, ECR or Docker Hub](/articles/${PRIVATE_REGISTRY_SLUG}) stores one read-only credential per app, reuses docker login, and exchanges ECR access keys at pull time.`;
const ANTIGRAVITY_LINK =
  '[Connect Antigravity IDE to an MCP server and deploy backends safely](/articles/antigravity-ide-mcp-server-deploy) covers browser OAuth MCP setup, `AGENTS.md`, scoped CI keys and hosting custom Streamable HTTP MCP servers.';
const BOT_BILL_SHOCK_LINK =
  '[How to stop bot traffic cloud bill shock without taking your site down](/articles/stop-bot-traffic-cloud-bill-shock) compares spend caps that take apps offline against pre-wake OWASP WAF and browser challenges.';
const VIBE_DEPLOY_LINK =
  '[How to deploy a vibe-coded app (Claude Code, Cursor, Antigravity) to production safely](/articles/deploy-vibe-coded-app-to-production) shows default spend caps, scoped agent keys, deploy scans and atomic DB rollbacks.';
const PYTHON_FASTMCP_LINK =
  '[Where to host a Python FastMCP remote MCP server with auth and scale-to-zero](/articles/host-python-fastmcp-server) explains CPython 3.13 support, $0 idle parking and fail-closed tool allowlists.';
const REMOTE_DEV_LINK =
  '[Remote cloud dev environments without Docker Desktop or local KVM](/articles/remote-dev-environment-without-docker-desktop) covers hot-reload remote microVMs, Postgres bindings and auto-expiring leases.';
const NEXTJS_POSTGRES_LINK = `[Host Next.js 16 and managed PostgreSQL outside Vercel](/articles/${NEXTJS_POSTGRES_SLUG}) shows automatic standalone sizing, Server Actions parity, bundled Postgres and canary rollbacks.`;
const BUN_HONO_LINK = `[Host a Bun and Hono API with managed Postgres and scale-to-zero](/articles/${BUN_HONO_SLUG}) explains bun.lock detection, ~95 MB Free-plan fit and ~1s idle pause billing.`;
const DJANGO_POSTGRES_LINK = `[Host Django with pre-traffic migrations and coordinated Postgres rollback](/articles/${DJANGO_POSTGRES_SLUG}) explains separated migration roles, Gunicorn setup and code + PITR rollbacks.`;
const GO_API_LINK = `[Host Go APIs and Go MCP servers on scale-to-zero microVMs](/articles/${GO_API_SLUG}) covers zero-Dockerfile go.mod builds, small binaries and automatic 5xx canary rollbacks.`;
const MIRRORING_LINK = `[Test a new release on real production traffic without users seeing it](/articles/${MIRRORING_SLUG}) shows how to mirror live requests to a dark deploy and compare its answers, and how other platforms handle it.`;
const PG_BRANCH_LINK = `[Test a migration on a copy of production Postgres that deletes itself](/articles/${PG_BRANCH_SLUG}) shows a branch, migrate and expire workflow, plan limits, and how other platforms compare.`;
const BATCH_JOBS_LINK = `[Fan out a batch job, one task per input, and re-run only the failures](/articles/${BATCH_JOBS_SLUG}) explains input manifests, failure rules and replays, and compares Cloud Run jobs and AWS Batch.`;
const DEPLOY_GUARD_LINK = `[Block deploys of vulnerable or unsigned images with a per-app policy](/articles/${DEPLOY_GUARD_SLUG}) explains the off, warn and enforce policies, quarantine and recovery.`;
const BOTS_LINK = `[Telegram bots by webhook](/articles/${TELEGRAM_SLUG}), [Discord interactions endpoints](/articles/${DISCORD_SLUG}) and [Slack Bolt apps in HTTP mode](/articles/${SLACK_SLUG}) show chat bots that answer within each platform's deadline and cost nothing between messages.`;
const RAILS_LINK = `[Deploy Rails 8 with PostgreSQL and migrations that run before traffic](/articles/${RAILS_SLUG}) shows the changes a generated Rails app needs, the release script that migrates with the migration credential, and measured memory and image size.`;
const RAILWAY_CONFIG_LINK = `[railway.json (Config as Code) is deprecated](/articles/${RAILWAY_CONFIG_SLUG}) shows the migration to .railway/railway.ts, the steps that can go wrong, and the same settings in gregale.yaml.`;
const NIXPACKS_LINK = `[Nixpacks is deprecated: move nixpacks.toml to Railpack](/articles/${NIXPACKS_SLUG}) maps each nixpacks.toml setting to railpack.json and shows what Railpack silently drops.`;
const RUST_AXUM_LINK = `[Host a Rust Axum API with PostgreSQL on scale-to-zero microVMs](/articles/${RUST_AXUM_SLUG}) shows the two-stage Dockerfile, sqlx migrations with their own credential and measured wake times.`;
const TS_MCP_OAUTH_LINK = `[Host a TypeScript MCP server with OAuth 2.1](/articles/${TS_MCP_OAUTH_SLUG}) shows the protected resource metadata, audience checks and 401 and 403 answers the MCP spec asks for, tested on Gregale.`;
const COMPOSE_LINK = `[How to deploy a Docker Compose app to production](/articles/${COMPOSE_SLUG}) shows how each Compose key maps, how migrations run, and how other platforms handle a Compose file.`;
const WAKE_PAGE_LINK = `[Show a “waking up” page instead of a timeout during a cold start](/articles/${WAKE_PAGE_SLUG}) explains which requests get the page and how other platforms handle the first visit.`;
const CORS_LINK = `[Fix CORS errors without changing your backend code](/articles/${CORS_SLUG}) maps common browser errors to the fix and compares other platforms.`;
const SECURITY_HEADERS_LINK = `[Add security headers (HSTS, CSP) without changing your code](/articles/${SECURITY_HEADERS_SLUG}) shows the defaults, a safe CSP rollout and how other platforms compare.`;
const RATE_LIMIT_LINK = `[Rate-limit an API per IP without writing code](/articles/${RATE_LIMIT_SLUG}) shows a per-IP limit, log mode, failed-login limits and plan limits.`;
const STATELESS_LINK = `[What breaks when your app scales to zero, and how to catch it](/articles/${STATELESS_SLUG}) lists what does not survive a park, what to use instead, and the checks that catch it.`;
const REDEPLOY_DATA_LOSS_LINK = `[SQLite data or uploads lost after a redeploy on Railway, Render or Heroku](/articles/${REDEPLOY_DATA_LOSS_SLUG}) explains why, what each platform keeps, and how to keep the data next time.`;
const DIRECT_UPLOADS_LINK = `[Direct browser uploads and resumable multipart storage without waking your backend](/articles/${DIRECT_UPLOADS_SLUG}) covers zero-wake edge upload routes, signed PUT URLs, 24-hour multipart uploads and CORS presets.`;
const DELAYED_TASKS_LINK = `[Schedule delayed tasks up to a year ahead without Redis or BullMQ](/articles/${DELAYED_TASKS_SLUG}) shows one-off 365-day delayed callbacks, atomic cancel semantics and plan limits.`;
const DEPLOY_DIFF_LINK = `[Preview deploy diffs, SBOM changes and environment drift in CI](/articles/${DEPLOY_DIFF_SLUG}) covers \`gregale deploy --diff\`, \`blocking\` CI checks, release SBOM diffs and hashed \`env-diff\` matrices.`;
const ACCESS_CONTROL_LINK = `[Password-protect an app or limit it to your IPs, without code](/articles/${ACCESS_CONTROL_SLUG}) compares built-in basic auth and IP allowlists across platforms.`;
const UPLOAD_TRIGGER_LINK = `[Run code when a file is uploaded, without Lambda](/articles/${UPLOAD_TRIGGER_SLUG}) shows a bucket trigger, its event body and retries, and how other platforms compare.`;
const WAKE_AHEAD_LINK = `[Stop cold starts from stacking up across services](/articles/${WAKE_AHEAD_SLUG}) explains service wake-ahead, what it learns and what it costs.`;
const CRASH_SNAPSHOTS_LINK = `[Find why a request failed in production, and prove the fix](/articles/${CRASH_SNAPSHOTS_SLUG}) goes from the failing route to saved evidence, a rollback or fix, and a check on real traffic. It also covers crash snapshots and profile comparison.`;
const NOT_SCALING_LINK = `[Why isn't my app scaling to zero?](/articles/${NOT_SCALING_SLUG}) maps each reason the debugger reports to its fix, with what kept a test app running.`;
const DOMAIN_PENDING_LINK = `[Custom domain stuck on pending DNS or SSL](/articles/${DOMAIN_PENDING_SLUG}) maps each domain doctor check to the record to fix and compares other platforms.`;
const SAAS_DOMAINS_LINK = `[Custom domains for SaaS customers](/articles/${SAAS_DOMAINS_SLUG}) gives each customer a wildcard subdomain or their own domain on one app, with per-hostname HTTPS and no per-domain fee.`;
const ENV_UNDO_LINK = `[How to undo a bad environment variable change](/articles/${ENV_UNDO_SLUG}) shows the config guard restoring a breaking change, env history, and what env rollback can't restore.`;
const BILL_DRIVER_LINK = `[Which app or endpoint is driving my cloud bill?](/articles/${BILL_DRIVER_SLUG}) shows how to rank apps by cost, split one by deployment and find the route behind memory peaks.`;
const REQUEST_ANALYTICS_LINK = `[See which routes, countries and referrers send your app traffic](/articles/${REQUEST_ANALYTICS_SLUG}) breaks requests down by route, referrer, client type and status without a script.`;
const ONE_OFF_LINK = `[Run a one-off command in production](/articles/${ONE_OFF_SLUG}) shows migrations and scripts in a fresh VM of the live deployment, exit codes and timeouts, compared with heroku run.`;
const CI_DEPLOY_LINK = `[Deploy from GitHub Actions without storing an API key](/articles/${CI_DEPLOY_SLUG}) shows the OIDC workflow, per-app deploy tokens for other CI, and what a token can't do.`;

const S2Z_PRICING_LINK = `[Scale-to-zero pricing in 2026](/articles/${S2Z_PRICING_SLUG}) compares when Fly.io, Cloud Run, Railway, Koyeb, Render and Gregale stop billing an idle app, with three monthly bills worked out.`;

const FREE_TIERS_LINK = `[Free backend hosting in 2026](/articles/${FREE_TIERS_SLUG}) compares the free tiers of Cloud Run, Lambda, Cloudflare Workers, Oracle Cloud, Render, Railway, Fly.io and Koyeb with Gregale Free.`;

const PG_PRICING_LINK = `[Managed Postgres pricing in 2026](/articles/${PG_PRICING_SLUG}) compares what a small database costs on Neon, Supabase, Render, Railway, Fly.io, Heroku and DigitalOcean, idle or always on.`;

const WS_PLATFORMS_LINK = `[Where to host a WebSocket server in 2026](/articles/${WS_PLATFORMS_SLUG}) compares which hosts run one and what an open WebSocket or SSE connection costs on Cloudflare Durable Objects, API Gateway, Cloud Run, Fly.io, Vercel and Railway.`;
const GRPC_PLATFORMS_LINK = `[Where to host a gRPC API in 2026](/articles/${GRPC_PLATFORMS_SLUG}) compares gRPC on Cloud Run, Fly.io, Render, Railway, Heroku and Koyeb, and measures a parked gRPC server waking on Gregale.`;
const LEAVE_GREGALE_LINK = `[Leaving Gregale](/articles/${LEAVE_GREGALE_SLUG}) shows how to export your Postgres, buckets, settings and account records, tested in production, and compares Heroku, Render, Railway and Fly.io.`;

const SCHEDULED_SCRIPTS_LINK = `[Cron job hosting compared](/articles/${SCHEDULED_SCRIPTS_SLUG}) shows how often and how punctually GitHub Actions, Cloudflare Workers, Vercel, Render, Railway and Gregale run scheduled jobs, and what they cost.`;

const LARAVEL_HOSTING_LINK = `[Where to host a Laravel app with a queue worker and a database](/articles/${LARAVEL_HOSTING_SLUG}) compares how Laravel Cloud, Forge, Railway, Fly.io, Render, Vercel and Gregale run the app, its queue worker and scheduler, and what each costs.`;
const STREAMLIT_LINK = `[Where to host a Streamlit app in 2026](/articles/${STREAMLIT_SLUG}) compares when Streamlit Community Cloud, Hugging Face Spaces, Render, Modal and Gregale put an idle Streamlit app to sleep, and how fast each wakes it.`;

const GRADIO_LINK = `[Where to host a Gradio demo in 2026](/articles/${GRADIO_SLUG}) compares when Hugging Face Spaces, Render, Modal and Gregale put an idle Gradio demo to sleep, and how fast each wakes it.`;
const ROLLBACK_PROOF_LINK =
  '[Verify a container image before rollback without SSH](/articles/verify-container-image-before-rollback) checks the retained image and the release that actually serves traffic.';
const BOOT_CHECK_LINK = `[Test that a Docker image boots before you deploy it](/articles/${BOOT_CHECK_SLUG}) shows what each boot finding looks like and how to run the check in CI.`;
const CRON_MISSED_LINK = `[Get alerted when a cron job silently stops running](/articles/${CRON_MISSED_SLUG}) sets up missed-run and failed-run alerts for crons.`;
const CRON_SCRIPT_LINK = `[Run a Python script on a schedule without a server](/articles/${CRON_SCRIPT_SLUG}) compares intervals, timezones, missed runs and time limits on GitHub Actions, Render, Railway, Heroku Scheduler and Gregale crons.`;
const NESTJS_LINK = `[Deploy NestJS 12 with PostgreSQL](/articles/${NESTJS_SLUG}) covers ESM-only NestJS 12, start:prod, node-postgres behind a pooler and migrations before traffic.`;

const VAL_TOWN_MIGRATION_LINK =
  '[Migrate a stateless Val Town HTTP endpoint](/articles/migrate-val-town-http-to-gregale) shows how to port a Hono handler to Bun and compare both origins before changing callers.';
const N8N_PYTHON_LINK =
  '[Use Python packages from n8n Cloud](/articles/n8n-cloud-python-libraries-fastapi) shows how to call FastAPI from an n8n workflow and verify the returned PDF.';
const IS_HEROKU_FREE_LINK =
  '[Is Heroku free?](/articles/is-heroku-free) covers what the cheapest Heroku plans cost now that there is no free plan.';
const RENDER_SLEEP_LINK =
  '[Does Render sleep?](/articles/does-render-free-tier-sleep) explains when a Render Free service spins down and how long it takes to wake.';
const WORKERS_FREE_TIER_LINK =
  '[Cloudflare Workers free tier limits](/articles/cloudflare-workers-free-tier-limits) lists the daily request and CPU limits and what happens past them.';
const CF_PROXY_FASTAPI_LINK =
  '[Proxy one Cloudflare Worker route to FastAPI](/articles/cloudflare-worker-proxy-fastapi) keeps the Worker and its URL and sends one path to a FastAPI backend.';
const FASTAPI_PR_PREVIEW_LINK =
  '[Connect a FastAPI preview to its own Supabase branch](/articles/fastapi-pr-preview-supabase-branch) shows how to test database changes on an isolated branch.';
const VERCEL_PAYLOAD_LINK =
  '[Fix Vercel 413 FUNCTION_PAYLOAD_TOO_LARGE](/articles/fix-vercel-function-payload-too-large) shows how to send large uploads straight to storage.';
const VERCEL_TIMEOUT_LINK =
  '[Vercel function timeout](/articles/vercel-function-timeout-limit) lists the limit on each plan and where to run longer work.';
const LAMBDA_TIMEOUT_LINK =
  '[AWS Lambda timeout](/articles/aws-lambda-timeout-limit) covers the 30-minute limit and what to do when a job needs longer.';
const CLOUD_RUN_TIMEOUT_LINK =
  '[Cloud Run timeout](/articles/cloud-run-timeout-limit) covers the 60-minute request limit, what a 504 leaves running, WebSockets and jobs that need longer.';
const VITE_CHUNK_LINK =
  '[Fix Vite’s “Failed to fetch dynamically imported module” after deploy](/articles/vite-failed-to-fetch-dynamically-imported-module-after-deploy) keeps the old hashed chunks for tabs opened before a release.';
const FREE_TELEGRAM_LINK =
  '[Free Telegram bot hosting 24/7](/articles/free-telegram-bot-hosting-24-7) compares which free plans keep a webhook or polling bot online.';
const FREE_FLASK_LINK =
  '[Free Flask hosting](/articles/free-flask-hosting) compares nine free plans for a Flask app and how long each takes to wake.';
const FREE_FASTAPI_LINK =
  '[Free FastAPI hosting](/articles/free-fastapi-hosting) compares nine free plans for a FastAPI app and how long each takes to wake.';
const SPRING_HOSTING_LINK =
  '[Where to host a Spring Boot app](/articles/where-to-host-spring-boot) compares nine hosts and measures a Spring Boot cold boot against a snapshot restore.';
const PYTHONANYWHERE_LINK =
  '[PythonAnywhere free tier](/articles/pythonanywhere-free-tier-fastapi-always-on) covers its FastAPI beta, the 1-month expiry and what runs 24/7.';
const FREE_DISCORD_LINK =
  '[Free Discord bot hosting 24/7](/articles/free-discord-bot-hosting-24-7) compares HTTP interactions with persistent Gateway workers and reports the 256 MB and 512 MB wake tests.';
const FREE_DOCKER_LINK =
  '[Free Docker container hosting](/articles/free-docker-container-hosting) compares nine platforms by memory, sleep rules and the cost of exceeding the free tier.';

const LARAVEL_RUST_DOC_LINK = `[Deploy Laravel Rust with PostgreSQL](/docs/deploy-laravel-rust) covers the Rust framework: a Docker starter with a release migration and a separate, narrower database role for the app.`;
const FASTAPI_POOL_LINK = `[How to fix too many connections in FastAPI and PostgreSQL](/articles/fix-fastapi-postgres-too-many-connections) tells a pool timeout from the server's connection limit and budgets connections for replicas and deploys.`;
const FASTAPI_WS_RESUME_LINK = `[FastAPI WebSockets that recover after a restart](/articles/fastapi-websocket-reconnect-after-redeploy) saves progress in PostgreSQL and replays the events a client missed during a redeploy.`;
const SPRING_MEMORY_LINK = `[Spring Boot Docker memory: 256 MB vs 512 MB](/articles/spring-boot-docker-memory) runs the same Java 21 image at both sizes with a bounded heap and Actuator readiness.`;
const GITHUB_REDELIVERY_LINK = `[Handle GitHub webhook redeliveries without running a job twice](/articles/github-webhook-redelivery-idempotency) verifies the signature, saves a receipt before responding and deduplicates jobs.`;
const LOG_DRAINS_LINK = `[Log drains: forward app logs over HTTPS or OpenTelemetry](/articles/${LOG_DRAINS_SLUG}) forwards an app's output to your own logging service as JSON over HTTPS or as OTLP, with a production run and how other hosts do it.`;
const EGRESS_ALLOWLIST_LINK = `[Restrict an app’s outbound traffic with an egress allowlist](/articles/${EGRESS_ALLOWLIST_SLUG}) limits an app to the address ranges you list and shows every blocked attempt, tested with GitHub's API as the only allowed destination.`;
const BLOCK_COUNTRIES_LINK = `[Block countries and IP ranges at the edge, without code](/articles/${BLOCK_COUNTRIES_SLUG}) refuses chosen countries or IP ranges at the gateway, before the app wakes, and keeps them in lists many rules share.`;
const OWASP_WAF_LINK = `[Add an OWASP Core Rule Set WAF to your API without code](/articles/${OWASP_WAF_SLUG}) blocks SQL injection, XSS and path traversal at the gateway, after an observe period to find false positives.`;
const BROWSER_CHALLENGE_LINK = `[Block scrapers without a CAPTCHA](/articles/${BROWSER_CHALLENGE_SLUG}) makes browsers solve a short proof of work at the gateway and refuses scripts with 403, while API keys and verified crawlers pass.`;
const WS_OFFLOAD_LINK = `[WebSocket & SSE offload compared](/articles/${WS_OFFLOAD_SLUG}) stacks Durable Objects WebSocket Hibernation, Fastly Fanout, Pushpin GRIP, API Gateway and Gregale Managed Realtime side by side.`;
const ANUBIS_ALT_LINK = `[Anubis alternative for scale-to-zero apps](/articles/${ANUBIS_ALT_SLUG}) compares a self-hosted PoW proxy against gateway rules that stop bots before idle microVMs wake.`;
const PAUSE_RAM_BILLING_LINK = `[Why request timing changes microVM bills](/articles/${PAUSE_RAM_BILLING_SLUG}) shows why burst vs 30-second traffic cuts pause-in-RAM compute by 42.9% versus 5-minute sleep timers.`;
const PG_ROLE_SEPARATION_LINK = `[Separate Postgres migration role vs app role](/articles/${PG_ROLE_SEPARATION_SLUG}) blocks runtime DDL with PostgreSQL SQLSTATE 42501 while keeping schema ownership in release commands.`;
const EXCLUSIVE_OPS_LINK = `[Prevent concurrent jobs without Redis](/articles/${EXCLUSIVE_OPS_SLUG}) enforces queue, reject, or join_existing serialization via platform Exclusive Operation Policies.`;
const FEATURE_FLAGS_LINK = `[Built-in feature flags without LaunchDarkly](/articles/${FEATURE_FLAGS_SLUG}) covers atomic expected_version rollouts, zero-exposure customer inspection, and instant version rollback.`;
const PLATFORM_TENANTS_LINK = `[Multi-tenant SaaS customer lifecycle](/articles/${PLATFORM_TENANTS_SLUG}) covers atomic onboarding apply, reconciliation previews, and hash-verified single-transaction offboarding.`;
const AUDIT_LOGS_LINK = `[Immutable PaaS audit logs](/articles/${AUDIT_LOGS_SLUG}) details live security events, MFA-gated post-deletion audit rows, agent undo trails, and opt-in request audits.`;
const HEROKU_PG15_LINK = `[Heroku Postgres 15 EOL: upgrade or migrate](/articles/${HEROKU_PG15_SLUG}) covers the January 28 forced upgrades and February 28, 2027 deletion dates plus a verified 241 MB (1.1M-row) zero-laptop pg_restore path.`;
const PUSHER_ABLY_ALT_LINK = `[Pusher & Ably alternatives](/articles/${PUSHER_ABLY_ALT_SLUG}) compares Pusher and Ably tiers against Durable Objects, Fastly Fanout, Soketi, Centrifugo and Gregale Managed Realtime.`;
const DOKPLOY_ALT_LINK = `[Dokploy alternatives](/articles/${DOKPLOY_ALT_SLUG}) compares self-hosted VPS PaaS control panels against idle-sleeping managed PaaS platforms and Postgres PITR.`;
const MODAL_ALT_LINK = `[Modal alternatives](/articles/${MODAL_ALT_SLUG}) contrasts serverless GPUs on Modal and RunPod against CPU FastAPI, managed Postgres, and MCP hosting.`;
const ACA_ALT_LINK = `[Azure Container Apps alternatives](/articles/${ACA_ALT_SLUG}) compares ACA consumption grants and Dapr/VNet setups against Cloud Run, Fly.io, Railway, Render and Gregale.`;
const DENO_SUNSET_LINK = `[Deno Deploy sunset (April 2027)](/articles/${DENO_SUNSET_SLUG}) covers migrating to Cloudflare Workers + Durable Objects versus running Deno containers (with crypto.randomUUID caveat).`;
const MCP_CORS_LINK = `[Fix MCP Streamable HTTP CORS & 406 errors](/articles/${MCP_CORS_SLUG}) resolves empty allowed_origins, hidden Mcp-Session-Id headers, and 406 Accept mismatches.`;
const MCP_OAUTH_401_LINK = `[Fix MCP OAuth 401 & metadata errors](/articles/${MCP_OAUTH_401_SLUG}) fixes Bearer realm="apps", --resource URL mismatches, and 403 tool_access_denied.`;
const MCP_TOOLS_TIMEOUT_LINK = `[Fix MCP tools/list timeouts & schema drift](/articles/${MCP_TOOLS_TIMEOUT_SLUG}) raises request_budget_exceeded ceilings and verifies catalogs with lock/watch/readiness alerts.`;
const PG_FIRST_QUERY_LINK = `[Slow first query after Postgres scales to zero: what to do](/articles/${PG_FIRST_QUERY_SLUG}) measures the wait for a suspended database and shows the settings that trade first-query latency against compute cost.`;
const AUTOSCALE_TARGETS_LINK = `[Autoscale on requests per second, CPU or a schedule](/articles/${AUTOSCALE_TARGETS_SLUG}) declares requests-per-second and CPU targets plus timezone-aware warm windows in gregale.yaml, with a production run of a scheduled window.`;
const DEPLOY_ALIAS_LINK = `[A stable URL for one exact deployment: deployment aliases](/articles/${DEPLOY_ALIAS_SLUG}) gives one deployment a named URL that keeps serving it after newer releases go live, for testing candidates and side-by-side checks.`;

const NETLIFY_BACKEND_LINK =
  '[Can Netlify host a backend?](/articles/can-netlify-host-a-backend) covers what Netlify Functions run, and where a Python or PHP backend goes instead.';
const WHATSAPP_BOT_LINK =
  '[Host a WhatsApp bot with the Cloud API webhook](/articles/host-whatsapp-bot-cloud-api-webhook) shows the code, the signature check and what Meta charges per message.';
const CDN_REFRESH_LINK =
  '[Verify your CDN is serving the new version after a deploy](/articles/verify-cdn-cache-refresh-after-deploy) checks version headers on a group of public pages and the cache receipt.';
const ORIGIN_503_LINK =
  '[What happens to a cached API response when the origin returns 503?](/articles/public-api-cache-origin-503) tests when the cache serves an older response and how to verify recovery.';
const CORS_ALLOWLIST_LINK =
  '[Manage CORS for multiple APIs from one allowlist](/articles/shared-cors-allowlist-multiple-apis) changes an allowed origin for two APIs without redeploying either.';
const JWT_EDGE_LINK =
  '[Validate JWTs at the edge](/articles/validate-jwt-at-the-edge) checks a bearer token’s signature, issuer, audience and expiry before the request reaches the app.';
const WHICH_SCALE_TO_ZERO_LINK =
  '[Which hosting platforms scale to zero?](/articles/which-hosting-platforms-scale-to-zero) compares when Cloud Run, Fly.io, Railway, Render, App Runner and others stop and wake.';
const WHO_TRIGGERED_LINK =
  '[Who triggered this deployment?](/articles/who-triggered-my-deployment) finds the original request in workspace Activity and tells it apart from later traffic changes.';
const REPLIT_COST_LINK =
  '[Why is Replit so expensive?](/articles/why-is-replit-so-expensive) breaks down where a Replit bill goes and how to spend less.';

const NEON_ALT_LINK = `[Neon alternatives](/articles/neon-alternatives) compares Xata, Aurora Serverless v2, Supabase, Prisma Postgres, PlanetScale and Gregale by scale to zero, wake time, branches and price.`;

const SEAT_PRICING_LINK = `[Per-seat pricing compared](/articles/hosting-per-seat-pricing-compared) shows which hosts charge per developer seat, what a five-person team pays, and how Gregale organization seats work.`;

const EXEC_FORMAT_LINK = `[exec format error](/articles/exec-format-error) explains the architecture mismatch behind it and how to build images for linux/amd64.`;

const IMAGE_PULL_LINK = `[ImagePullBackOff](/articles/imagepullbackoff) lists why image pulls fail, in Kubernetes and on Gregale, and how to fix each one.`;

const PIP_BUILD_LINK = `[subprocess-exited-with-error](/articles/subprocess-exited-with-error) and [externally-managed-environment](/articles/externally-managed-environment) explain the two most common pip failures in a build.`;

const RELATED_ARTICLES: Record<string, string> = {
  plans: `${S2Z_PRICING_LINK} ${FREE_TIERS_LINK}`,
  postgres: `${PG_UNDO_DELETE_LINK} ${PG_BRANCH_LINK} ${DATABASE_ROLLBACK_LINK} ${PG_ROLE_SEPARATION_LINK} ${RAILS_LINK} ${PG_PRICING_LINK} ${FASTAPI_POOL_LINK} ${PG_FIRST_QUERY_LINK} ${NEON_ALT_LINK} ${HEROKU_PG15_LINK}`,
  'scale-to-zero': `${NOT_SCALING_LINK} ${COLD_START_LINK} ${COLD_START_TIMES_LINK} ${STATELESS_LINK} ${WAKE_PAGE_LINK} ${S2Z_PRICING_LINK} ${WHICH_SCALE_TO_ZERO_LINK} ${PAUSE_RAM_BILLING_LINK}`,
  'custom-domains': `${SAAS_DOMAINS_LINK} ${PLATFORM_TENANTS_LINK} ${DOMAIN_PENDING_LINK}`,
  realtime: `${REALTIME_SCALE_ZERO_LINK} ${WS_PLATFORMS_LINK} ${WS_OFFLOAD_LINK} ${PUSHER_ABLY_ALT_LINK}`,
  networking: `${WS_PLATFORMS_LINK} ${WS_OFFLOAD_LINK} ${GRPC_PLATFORMS_LINK} ${STREAMLIT_LINK} ${FASTAPI_WS_RESUME_LINK} ${EGRESS_ALLOWLIST_LINK}`,
  'runtime-python': `${STREAMLIT_LINK} ${GRADIO_LINK} ${PYTHONANYWHERE_LINK} ${FREE_FLASK_LINK} ${FREE_FASTAPI_LINK}`,
  'deploy-flask': FREE_FLASK_LINK,
  'deploy-nestjs': NESTJS_LINK,
  'inbound-webhooks': `${INBOUND_WEBHOOKS_LINK} ${BOTS_LINK} ${FREE_TELEGRAM_LINK} ${FREE_DISCORD_LINK} ${GITHUB_REDELIVERY_LINK} ${WHATSAPP_BOT_LINK}`,
  cache: `${EDGE_CACHE_LINK} ${ORIGIN_503_LINK} ${CDN_REFRESH_LINK}`,
  'outbound-integrations': OUTBOUND_RELAY_LINK,
  'api-hosting-openapi': `${OPENAPI_GATE_LINK} ${PLATFORM_TENANTS_LINK}`,
  'code-workflows': `${CODE_WORKFLOWS_LINK} [Durable workflows in Python with FastAPI](/articles/durable-workflows-python-fastapi) [Durable workflows in Go](/articles/durable-workflows-go) [Add a human approval step](/articles/workflow-human-approval-step) [Retry one failed workflow step](/articles/retry-failed-workflow-step) [Sleep a workflow for days](/articles/workflow-sleep-days-without-idle-server) [Durable workflows in Node.js](/articles/durable-workflows-nodejs) [AI agent workflow with human approval](/articles/ai-agent-workflow-human-approval) [Pause a workflow until a webhook arrives](/articles/workflow-wait-for-webhook) [Poll an API until a job finishes](/articles/poll-api-until-job-done-workflow) [Change workflow code while runs are in flight](/articles/change-workflow-code-while-runs-in-flight) [Move from Celery or BullMQ](/articles/celery-bullmq-to-durable-workflows)`,
  secrets: SECRET_ROTATION_LINK,
  'internal-services': INTERNAL_SERVICES_LINK,
  companions: COMPANIONS_LINK,
  'queue-pull-leases': PULL_QUEUE_WORKERS_LINK,
  'cost-controls': `${BILL_DRIVER_LINK} ${SPEND_CAPS_LINK} ${BOT_BILL_SHOCK_LINK} ${PAUSE_RAM_BILLING_LINK}`,
  billing: BILL_DRIVER_LINK,
  apps: ONE_OFF_LINK,
  'deploy-from-github': `${CI_DEPLOY_LINK} ${DEPLOY_ALIAS_LINK} ${PREVIEW_REVIEW_LINK}`,
  logs: `[Trace an HTTP 500 by request ID](/articles/find-which-deployment-caused-a-500) ${REQUEST_ANALYTICS_LINK} ${LOG_DRAINS_LINK}`,
  tracing: `${OTEL_TRACING_LINK} ${CRASH_SNAPSHOTS_LINK}`,
  troubleshooting: `[Deployment health checks](/articles/deployment-health-checks) ${NOT_SCALING_LINK} ${DOMAIN_PENDING_LINK} ${ENV_UNDO_LINK} ${CRASH_SNAPSHOTS_LINK}`,
  'scaling-policy': `[Change a live CPU cap without redeploying](/articles/change-app-cpu-limit-without-redeploy) ${AUTOSCALE_LAG_LINK} ${AUTOSCALE_TARGETS_LINK}`,
  'environment-promotion': ENV_PROMOTION_LINK,
  'synthetic-checks': SYNTHETIC_CHECKS_LINK,
  'static-egress-ip': STATIC_EGRESS_IP_LINK,
  'project-releases': ATOMIC_RELEASES_LINK,
  'service-release-graphs': ATOMIC_RELEASES_LINK,
  'service-bindings': BINDING_VERIFICATION_LINK,
  'binding-verification-runs': BINDING_VERIFICATION_LINK,
  'edge-rules': `[Per-tenant rate limiting](/articles/per-tenant-api-rate-limiting-without-redis) [Mock an API in a PR preview](/articles/mock-api-in-pr-preview) [Set a per-route request timeout](/articles/per-route-request-timeout) [Limit upload sizes per route](/articles/per-route-upload-size-limits) [Undo a bad redirect](/articles/undo-bad-redirect-without-redeploying) [JSON Schema request validation](/articles/validate-api-requests-with-json-schema-at-the-edge) [Frontend and API on one hostname](/articles/host-frontend-and-api-on-same-domain) ${EDGE_RULES_TRACE_LINK} ${RATE_LIMIT_LINK} ${CORS_LINK} ${SECURITY_HEADERS_LINK} ${CORS_ALLOWLIST_LINK} ${JWT_EDGE_LINK} ${BLOCK_COUNTRIES_LINK} ${OWASP_WAF_LINK} ${BROWSER_CHALLENGE_LINK} ${ANUBIS_ALT_LINK}`,
  'edge-rule-trace': EDGE_RULES_TRACE_LINK,
  crons: `[Retry temporary cron failures](/articles/retry-failed-cron-jobs) [Prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs) ${EXCLUSIVE_OPS_LINK} [Why didn’t my cron job run?](/articles/why-cron-job-did-not-run) [Run a private cron endpoint](/articles/private-cron-endpoint) [Fix a cron after rollback](/articles/cron-404-after-rollback) ${CRON_MISSED_LINK} ${CRONS_EVENTS_LINK} ${CRON_SCRIPT_LINK} ${SCHEDULED_SCRIPTS_LINK} ${DELAYED_TASKS_LINK} ${ONE_OFF_LINK}`,
  'event-driven': `[Send signed deployment webhooks](/articles/send-signed-deployment-webhooks-with-retries) ${CRONS_EVENTS_LINK} ${DELAYED_TASKS_LINK} [Scheduled multi-step workflows with retries and overlap protection](/articles/scheduled-workflow-retries-overlap) [Retry one failed workflow step](/articles/retry-failed-workflow-step) [Pause a workflow until a webhook arrives](/articles/workflow-wait-for-webhook) [Poll an API until a job finishes](/articles/poll-api-until-job-done-workflow)`,
  'object-storage': `${OBJECT_STORAGE_LINK} ${DIRECT_UPLOADS_LINK} ${UPLOAD_TRIGGER_LINK}`,
  storage: `${STATELESS_LINK} ${REDEPLOY_DATA_LOSS_LINK} ${OBJECT_STORAGE_LINK} ${REDIS_CACHE_LINK}`,
  alerts: `[Alert on application error logs](/articles/alert-on-application-error-logs) ${CRON_MISSED_LINK}`,
  'egress-denylist': `${EGRESS_DENYLIST_LINK} ${EGRESS_ALLOWLIST_LINK}`,
  'stored-workflows': STORED_WORKFLOW_RECOVERY_LINK,
  'stored-workflows-recovery': STORED_WORKFLOW_RECOVERY_LINK,
  agents: `${AGENT_SAFETY_LINK} ${VIBE_DEPLOY_LINK} ${AUDIT_LOGS_LINK}`,
  antigravity: ANTIGRAVITY_LINK,
  dev: REMOTE_DEV_LINK,
  'claude-code': CLAUDE_CODE_LINK,
  codex: CODEX_LINK,
  cursor: CURSOR_LINK,
  'gemini-cli': GEMINI_CLI_LINK,
  'deploy-fastapi': `${FASTAPI_JOBS_LINK} ${N8N_PYTHON_LINK} ${CF_PROXY_FASTAPI_LINK} ${FASTAPI_PR_PREVIEW_LINK} ${FASTAPI_POOL_LINK} ${FASTAPI_WS_RESUME_LINK} ${PYTHONANYWHERE_LINK} ${FREE_FASTAPI_LINK} ${MODAL_ALT_LINK}`,
  jobs: `${BATCH_JOBS_LINK} ${FASTAPI_JOBS_LINK} ${EXCLUSIVE_OPS_LINK} ${LAMBDA_TIMEOUT_LINK} ${CLOUD_RUN_TIMEOUT_LINK}`,
  'deploy-express': `${NODE_WORKER_LINK} ${NETLIFY_BACKEND_LINK}`,
  'deploy-nextjs': NEXTJS_POSTGRES_LINK,
  'deploy-nuxt': VITE_CHUNK_LINK,
  'deploy-astro': VITE_CHUNK_LINK,
  'deploy-sveltekit': VITE_CHUNK_LINK,
  'deploy-bun': `${BUN_HONO_LINK} ${VAL_TOWN_MIGRATION_LINK}`,
  'deploy-django': DJANGO_POSTGRES_LINK,
  'deploy-go': GO_API_LINK,
  'deploy-rust': `${RUST_AXUM_LINK} ${LARAVEL_RUST_DOC_LINK}`,
  stacks: LARAVEL_RUST_DOC_LINK,
  'deploy-laravel': `${LARAVEL_HOSTING_LINK} ${LARAVEL_RUST_DOC_LINK}`,
  'deploy-spring-boot': `${SPRING_MEMORY_LINK} ${SPRING_HOSTING_LINK}`,
  'multi-service': `[Deploy only changed monorepo services](/articles/deploy-only-changed-monorepo-services) ${ATOMIC_RELEASES_LINK} ${NODE_WORKER_LINK} ${WAKE_AHEAD_LINK}`,
  'getting-started': NO_DEVOPS_LINK,
  'mcp-hosting': `${MCP_LINK} ${MCP_COST_LINK} ${MCP_MONITORING_LINK} ${TS_MCP_OAUTH_LINK} ${PYTHON_FASTMCP_LINK} ${MCP_CORS_LINK} ${MCP_OAUTH_401_LINK} ${MCP_TOOLS_TIMEOUT_LINK}`,
  'preview-environments': `${PREVIEW_LINK} ${FASTAPI_PR_PREVIEW_LINK} ${PREVIEW_REVIEW_LINK}`,
  'migrate-from-heroku': `${HEROKU_ALTERNATIVES_LINK} ${HEROKU_PG15_LINK} ${IS_HEROKU_FREE_LINK} ${ONE_OFF_LINK} ${REDIS_CACHE_LINK}`,
  'migrate-from-render': `${RENDER_ALTERNATIVES_LINK} ${RENDER_SLEEP_LINK} ${REDEPLOY_DATA_LOSS_LINK}`,
  'migrate-from-railway': `${RAILWAY_CONFIG_LINK} ${NIXPACKS_LINK} ${RAILWAY_ALTERNATIVES_LINK} ${REDEPLOY_DATA_LOSS_LINK} ${REDIS_CACHE_LINK}`,
  'migrate-from-coolify': `${NIXPACKS_LINK} ${DOKPLOY_ALT_LINK}`,
  'migrate-from-fly': FLY_ALTERNATIVES_LINK,
  'migrate-from-vercel': `${VERCEL_ALTERNATIVES_LINK} ${VERCEL_PAYLOAD_LINK} ${VERCEL_TIMEOUT_LINK}`,
  'migrate-cloudflare-workers-static-site': `${WORKERS_FREE_TIER_LINK} ${CF_PROXY_FASTAPI_LINK}`,
  'migrate-from-cloud-run': `${CLOUD_RUN_ALTERNATIVES_LINK} ${CLOUD_RUN_TIMEOUT_LINK} ${ACA_ALT_LINK}`,
  'migrate-from-koyeb': `${KOYEB_MISTRAL_LINK} ${KOYEB_ALTERNATIVES_LINK}`,
  'migrate-from-northflank': NORTHFLANK_ALTERNATIVES_LINK,
  'migrate-from-digitalocean': DIGITALOCEAN_ALTERNATIVES_LINK,
  'migrate-from-replit': `${REPLIT_ALTERNATIVES_LINK} ${REPLIT_COST_LINK}`,
  rollouts: `${MIRRORING_LINK} ${CANARY_LINK} ${FEATURE_FLAGS_LINK}`,
  releases: `${ROLLBACK_PROOF_LINK} ${CANARY_LINK} ${DEPLOY_DIFF_LINK} ${VITE_CHUNK_LINK} ${WHO_TRIGGERED_LINK} ${DEPLOY_ALIAS_LINK}`,
  env: `${ENV_UNDO_LINK} ${DEPLOY_DIFF_LINK}`,
  'release-controls': `${RELEASE_CONTROLS_LINK} ${CANARY_LINK} ${FEATURE_FLAGS_LINK}`,
  security: `${DEPLOY_GUARD_LINK} ${MICROVM_LINK} ${BOT_BILL_SHOCK_LINK} ${SECURITY_HEADERS_LINK} ${BLOCK_COUNTRIES_LINK} ${OWASP_WAF_LINK} ${BROWSER_CHALLENGE_LINK} ${ANUBIS_ALT_LINK} ${PG_ROLE_SEPARATION_LINK} ${AUDIT_LOGS_LINK}`,
  compliance: `${MICROVM_LINK} ${LEAVE_GREGALE_LINK} ${AUDIT_LOGS_LINK}`,
  account: `${LEAVE_GREGALE_LINK} ${SEAT_PRICING_LINK} ${AUDIT_LOGS_LINK}`,
  build: PIP_BUILD_LINK,
  'container-compatibility': `${ROLLBACK_PROOF_LINK} ${BOOT_CHECK_LINK} ${CONTAINER_COMPAT_LINK} ${COMPOSE_LINK} ${RAILS_LINK} ${RUST_AXUM_LINK} ${MICROVM_LINK} ${FREE_DOCKER_LINK} ${PRIVATE_REGISTRY_LINK} ${EXEC_FORMAT_LINK} ${DENO_SUNSET_LINK}`,
  'registry-credentials': `${PRIVATE_REGISTRY_LINK} ${CONTAINER_COMPAT_LINK} ${IMAGE_PULL_LINK}`,
  auth: ACCESS_CONTROL_LINK,
  frameworks: `Step-by-step deploys for more frameworks: [Eleventy](/articles/deploy-eleventy-on-gregale), [Jekyll](/articles/deploy-jekyll-on-gregale), [Lume](/articles/deploy-lume-on-gregale), [VuePress](/articles/deploy-vuepress-on-gregale), [Quasar SSG](/articles/deploy-quasar-ssg-on-gregale), [Wagtail](/articles/deploy-wagtail-on-gregale), [Fastify](/articles/deploy-fastify-on-gregale), [Ktor](/articles/deploy-ktor-on-gregale), [Panel](/articles/deploy-panel-on-gregale), [Gleam](/articles/deploy-gleam-on-gregale) and [Ziex](/articles/deploy-ziex-on-gregale).`,
};

/** Answer articles: how Gregale works, without the vendor roundups or head-to-heads. */
export const ARTICLE_TOPICS: readonly ArticleTopic[] = [
  {
    id: 'safe-releases',
    title: 'Safe releases, rollbacks & governance',
    description:
      'Canary traffic ramps, coordinated Postgres rollbacks, MFA approvals, freezes, binding verification and OpenAPI deploy gates.',
    solutionSlug: 'safe-production-deploys',
    slugs: [
      CANARY_SLUG,
      MIRRORING_SLUG,
      DEPLOY_DIFF_SLUG,
      CRASH_SNAPSHOTS_SLUG,
      DATABASE_ROLLBACK_SLUG,
      PG_BRANCH_SLUG,
      PG_UNDO_DELETE_SLUG,
      PG_ROLE_SEPARATION_SLUG,
      RELEASE_CONTROLS_SLUG,
      BINDING_VERIFICATION_SLUG,
      ENV_PROMOTION_SLUG,
      OPENAPI_GATE_SLUG,
      FEATURE_FLAGS_SLUG,
      SECRET_ROTATION_SLUG,
      DEPLOY_ALIAS_SLUG,
    ],
  },
  {
    id: 'scale-to-zero',
    title: 'Scale-to-zero, caching & cost control',
    description:
      'Millisecond snapshot wakes, hard monthly spend caps, edge caching, managed realtime sockets, inbound webhooks, chat bots, crons and uptime probes.',
    solutionSlug: 'scale-to-zero-apis',
    slugs: [
      COLD_START_SLUG,
      COLD_START_TIMES_SLUG,
      STATELESS_SLUG,
      SPEND_CAPS_SLUG,
      PAUSE_RAM_BILLING_SLUG,
      REALTIME_SCALE_ZERO_SLUG,
      WS_OFFLOAD_SLUG,
      INBOUND_WEBHOOKS_SLUG,
      TELEGRAM_SLUG,
      'free-telegram-bot-hosting-24-7',
      'free-discord-bot-hosting-24-7',
      'host-whatsapp-bot-cloud-api-webhook',
      DISCORD_SLUG,
      SLACK_SLUG,
      EDGE_CACHE_SLUG,
      CRONS_EVENTS_SLUG,
      DELAYED_TASKS_SLUG,
      SYNTHETIC_CHECKS_SLUG,
      WAKE_AHEAD_SLUG,
      PG_FIRST_QUERY_SLUG,
      AUTOSCALE_TARGETS_SLUG,
      'stop-bot-traffic-cloud-bill-shock',
    ],
  },
  {
    id: 'ai-agents',
    title: 'AI coding agents & MCP',
    description:
      'Server-side approval gates, spend ceilings, mutation undo and OAuth MCP hosting for Claude Code, Cursor, Codex, Gemini CLI and Antigravity.',
    solutionSlug: 'ai-coding-agent-guardrails',
    slugs: [
      BEST_CLOUD_AGENTS_SLUG,
      CLAUDE_CODE_SLUG,
      CURSOR_SLUG,
      CODEX_SLUG,
      GEMINI_CLI_SLUG,
      'antigravity-ide-mcp-server-deploy',
      'deploy-vibe-coded-app-to-production',
      APPROVAL_SLUG,
      BUDGET_SLUG,
      UNDO_SLUG,
      AUDIT_LOGS_SLUG,
      MCP_OPERATIONS_SLUG,
      'what-is-an-mcp-server',
      'mcp-server-hosting',
      MCP_COST_SLUG,
      TS_MCP_OAUTH_SLUG,
      'host-python-fastmcp-server',
      MCP_MONITORING_SLUG,
      MCP_CORS_SLUG,
      MCP_OAUTH_401_SLUG,
      MCP_TOOLS_TIMEOUT_SLUG,
    ],
  },
  {
    id: 'networking-security',
    title: 'Networking, security & multi-service ops',
    description:
      'Atomic release graphs, Firecracker microVM isolation, zero-VPC internal routing, static egress IPs, SSRF denylists, pull queues and durable workflows.',
    solutionSlug: 'multi-service-networking',
    slugs: [
      ATOMIC_RELEASES_SLUG,
      MICROVM_SLUG,
      DEPLOY_GUARD_SLUG,
      INTERNAL_SERVICES_SLUG,
      STATIC_EGRESS_IP_SLUG,
      EGRESS_DENYLIST_SLUG,
      EGRESS_ALLOWLIST_SLUG,
      BLOCK_COUNTRIES_SLUG,
      OWASP_WAF_SLUG,
      SAAS_DOMAINS_SLUG,
      PLATFORM_TENANTS_SLUG,
      BROWSER_CHALLENGE_SLUG,
      ANUBIS_ALT_SLUG,
      OUTBOUND_RELAY_SLUG,
      EDGE_RULES_TRACE_SLUG,
      ACCESS_CONTROL_SLUG,
      PULL_QUEUE_WORKERS_SLUG,
      AUTOSCALE_LAG_SLUG,
      STORED_WORKFLOW_RECOVERY_SLUG,
      BATCH_JOBS_SLUG,
      'download-files-after-a-background-job-finishes',
    ],
  },
  {
    id: 'durable-workflows',
    title: 'Durable workflows',
    description:
      'Temporal, Inngest, Trigger.dev, Vercel Workflow and Cloudflare Workflows alternatives, what a sleeping workflow costs, approval steps, AI agent approvals, webhook waits, polling, step retries, multi-day sleeps, Node, Python and Go workflows, moving from Celery or BullMQ, changing code while runs are in flight, and scheduled workflows.',
    slugs: [
      CODE_WORKFLOWS_SLUG,
      EXCLUSIVE_OPS_SLUG,
      'temporal-alternatives',
      'inngest-alternatives',
      'trigger-dev-alternatives',
      'workflow-sleep-3-days-cost-compared',
      'workflow-human-approval-step',
      'retry-failed-workflow-step',
      'workflow-sleep-days-without-idle-server',
      'durable-workflows-python-fastapi',
      'durable-workflows-go',
      'scheduled-workflow-retries-overlap',
      'durable-workflows-nodejs',
      'ai-agent-workflow-human-approval',
      'workflow-wait-for-webhook',
      'poll-api-until-job-done-workflow',
      'vercel-workflow-cloudflare-workflows-alternatives',
      'change-workflow-code-while-runs-in-flight',
      'celery-bullmq-to-durable-workflows',
    ],
  },
  {
    id: 'backend-foundations',
    title: 'Backend foundations, frameworks & storage',
    description:
      'No-DevOps startup architecture, Next.js, Bun, Django, Rails, NestJS, Go, Rust, FastAPI and Node.js workers, PR previews, private S3 storage, zero-code OTel tracing, sidecars and OCI containers.',
    solutionSlug: 'backend-without-devops',
    slugs: [
      'backend-without-devops',
      'what-is-a-webhook',
      'env-file',
      NEXTJS_POSTGRES_SLUG,
      BUN_HONO_SLUG,
      DJANGO_POSTGRES_SLUG,
      RAILS_SLUG,
      NESTJS_SLUG,
      GO_API_SLUG,
      RUST_AXUM_SLUG,
      'deploy-quasar-ssg-on-gregale',
      'deploy-ktor-on-gregale',
      'deploy-fastify-on-gregale',
      'deploy-panel-on-gregale',
      'deploy-lume-on-gregale',
      'deploy-vuepress-on-gregale',
      'deploy-wagtail-on-gregale',
      'deploy-eleventy-on-gregale',
      'deploy-jekyll-on-gregale',
      'deploy-gleam-on-gregale',
      'deploy-ziex-on-gregale',
      FASTAPI_JOBS_SLUG,
      NODE_WORKER_SLUG,
      'preview-environments',
      'remote-dev-environment-without-docker-desktop',
      OBJECT_STORAGE_SLUG,
      DIRECT_UPLOADS_SLUG,
      UPLOAD_TRIGGER_SLUG,
      REDIS_CACHE_SLUG,
      OTEL_TRACING_SLUG,
      REQUEST_ANALYTICS_SLUG,
      LOG_DRAINS_SLUG,
      COMPANIONS_SLUG,
      CONTAINER_COMPAT_SLUG,
      PRIVATE_REGISTRY_SLUG,
    ],
  },
  {
    id: 'how-to',
    title: 'How-to guides',
    description:
      'Task-first answers with commands: deploy a Docker Compose app, fix CORS errors, add security headers, rate-limit an API per IP, show a waking-up page during a cold start, find why an app isn’t scaling to zero, fix a custom domain stuck on pending, undo a bad environment variable change, find what drives the bill, run one-off production commands, deploy from CI without a stored key get alerted when a cron job stops running and test that a Docker image boots before you deploy it.',
    slugs: [
      'public-api-cache-origin-503',
      'validate-jwt-at-the-edge',
      'shared-cors-allowlist-multiple-apis',
      'per-tenant-api-rate-limiting-without-redis',
      'change-app-cpu-limit-without-redeploy',
      'deploy-only-changed-monorepo-services',
      'alert-on-application-error-logs',
      'prevent-overlapping-cron-jobs',
      'why-cron-job-did-not-run',
      'spring-boot-docker-memory',
      'vercel-cron-timeout-background-export',
      'github-webhook-redelivery-idempotency',
      'fix-fastapi-postgres-too-many-connections',
      'fastapi-websocket-reconnect-after-redeploy',
      'deployment-health-checks',
      'send-signed-deployment-webhooks-with-retries',
      'validate-api-requests-with-json-schema-at-the-edge',
      'per-route-request-timeout',
      'mock-api-in-pr-preview',
      'host-frontend-and-api-on-same-domain',
      'cancel-stuck-deployment',
      'resume-deployment-after-cli-timeout',
      'deploy-specific-git-commit',
      'verify-production-deployment',
      'find-which-deployment-caused-a-500',
      'who-triggered-my-deployment',
      'prisma-migrate-deploy-before-traffic',
      'deploy-aspnet-core-docker',
      'deploy-fastapi-backend-nextjs-vercel',
      'connect-vercel-preview-to-backend-pr',
      'fix-vercel-function-payload-too-large',
      'vercel-function-timeout-limit',
      'aws-lambda-timeout-limit',
      'cloud-run-timeout-limit',
      '504-gateway-timeout',
      '502-bad-gateway',
      '503-service-unavailable',
      'http-status-codes',
      '500-internal-server-error',
      '403-forbidden',
      '401-vs-403',
      '429-too-many-requests',
      '413-request-entity-too-large',
      '400-bad-request',
      '404-not-found',
      '405-method-not-allowed',
      '422-unprocessable-entity',
      '499-client-closed-request',
      'cloudflare-error-520',
      'cloudflare-error-521',
      'cloudflare-error-522',
      'err-connection-refused',
      'err-ssl-protocol-error',
      'err-too-many-redirects',
      'err-cert-common-name-invalid',
      'econnrefused',
      'econnreset-socket-hang-up',
      'exit-code-137-oomkilled',
      'javascript-heap-out-of-memory',
      'no-space-left-on-device',
      'dns-probe-finished-nxdomain',
      'err-name-not-resolved',
      'err-connection-timed-out',
      'err-connection-reset',
      'err-connection-closed',
      'err-empty-response',
      'err-http2-protocol-error',
      'err-ssl-version-or-cipher-mismatch',
      'err-cert-authority-invalid',
      'err-cert-date-invalid',
      'cloudflare-error-1016',
      'cloudflare-error-524',
      'context-deadline-exceeded',
      'etimedout',
      'getaddrinfo-enotfound',
      'modulenotfounderror-no-module-named',
      'exec-format-error',
      'subprocess-exited-with-error',
      'externally-managed-environment',
      'imagepullbackoff',
      'csrf-verification-failed',
      'certificate-verify-failed',
      'unexpected-token-in-json-at-position-0',
      'attempted-relative-import-with-no-known-parent-package',
      'npm-err-code-elifecycle',
      'x509-certificate-signed-by-unknown-authority',
      'cannot-use-import-statement-outside-a-module',
      'websocket-connection-failed',
      'request-header-or-cookie-too-large',
      'crashloopbackoff',
      'gunicorn-workers',
      'no-healthy-upstream',
      'postgres-could-not-serialize-access-due-to-concurrent-update',
      'postgres-deadlock-detected',
      'postgres-statement-timeout',
      'postgres-table-bloat',
      'postgres-replication-slot-lag',
      'pg-restore-single-table',
      'test-new-version-in-production-before-users',
      'keep-user-on-one-version-during-canary',
      'run-playwright-on-every-pull-request-real-backend',
      'know-that-your-fix-worked-in-production',
      'which-routes-got-slower-after-deploy',
      'let-only-one-service-call-internal-api',
      'several-functions-behind-one-url',
      'fail-ci-when-production-secret-is-missing',
      'share-one-secret-across-apps',
      'keep-npm-token-out-of-docker-image',
      'timeouts-retries-between-services-without-charging-twice',
      'let-coding-agent-set-up-app-without-seeing-secrets',
      'write-deploy-rules-in-agents-md',
      'limit-which-ai-models-an-app-can-call',
      'remove-personal-data-from-prompts-before-model',
      'which-team-or-project-drives-hosting-bill',
      'test-real-deployed-copy-with-own-database',
      'test-app-when-dependency-fails',
      'load-test-ci-compare-with-baseline',
      'test-app-survives-sleep-and-wake',
      'postgres-row-history-who-changed-what',
      'run-code-when-postgres-row-changes',
      'prove-postgres-backup-restores',
      'limit-failed-login-attempts',
      'move-memory-heavy-route-to-own-app',
      'host-client-backends-for-agency',
      'build-paid-saas-backend-stripe-postgres',
      'build-live-support-chat-scale-to-zero',
      'build-pdf-intake-extract-data-llm',
      'build-ai-assistant-with-history-and-limits',
      'build-nightly-report-email-postgres',
      'build-refund-approval-that-waits-days',
      'build-internal-admin-tool-postgres-api',
      'build-price-tracker-cron-postgres',
      'build-launch-day-waitlist',
      'coding-agent-builds-and-ships-feature',
      'why-every-vm-has-the-same-ip',
      'restore-one-snapshot-many-times-random-numbers',
      'why-every-build-gets-its-own-vm',
      'why-we-bill-plan-memory-not-measured-memory',
      'bugs-we-found-writing-our-own-guides',
      'cache-api-responses-while-app-sleeps',
      'run-container-image-once',
      'readable-stack-traces-minified-node',
      'canary-vs-blue-green-vs-rolling-deployment',
      'github-actions-rollback-after-failed-smoke-test',
      'block-breaking-schema-change-before-merge',
      'rds-proxy-vs-pgbouncer',
      'pgvector-hosting-production',
      'nextjs-prisma-postgres-connection-budget',
      'staging-shutdown-schedule-vs-auto-sleep',
      'cloudflare-workers-vs-containers-native-dependencies',
      'railway-vs-cloudflare-workers-typescript-api',
      'render-bandwidth-pricing-api',
      'docker-swarm-alternatives-without-kubernetes',
      'railway-vs-heroku-workers-scheduled-jobs',
      'render-vs-vercel-nextjs-background-worker',
      'docker-container-hosting-cost-duty-cycle',
      'team-hosting-cost-api-worker-postgres',
      'queue-worker-cost-when-idle',
      'railway-vs-coolify-outgrowing-one-server',
      'render-vs-netlify-site-with-background-job',
      'railway-volume-pricing-over-a-year',
      'move-netlify-site-api-background-jobs',
      'aws-lambda-alternatives-event-driven',
      'move-off-aws-fargate-small-ecs-service',
      'elastic-beanstalk-alternatives',
      'lambda-vs-fargate-batch-jobs-cost',
      'azure-container-apps-vs-app-service',
      'app-engine-vs-cloud-run-python',
      'cloud-run-concurrency-setting',
      'digitalocean-app-platform-vs-kubernetes',
      'flyio-vs-hetzner-multi-region',
      'managed-kubernetes-vs-self-managed-cluster',
      'docker-compose-vs-kubernetes-single-host',
      'paas-vs-caas-container-teams',
      'api-gateway-vs-load-balancer',
      'api-gateway-vs-alb-cost',
      'cloudflare-r2-vs-s3-downloads',
      'cloudfront-vs-cloudflare-private-downloads',
      'laravel-cloud-vs-aws-pricing',
      'coolify-vs-easypanel',
      'typescript-hosting-beyond-cloud-functions',
      'supabase-vs-neon-pull-request-previews',
      'convex-vs-supabase-last-booking-slot',
      'supabase-vs-aws-small-saas',
      'supabase-edge-functions-limits-when-to-use-worker',
      'supabase-auth-pricing-sso',
      'self-hosted-supabase-vs-cloud',
      'supabase-vs-postgres',
      'postgres-rest-api-row-level-security',
      'managed-postgres-scale-to-zero-point-in-time-restore',
      'ai-gateway-token-caps-per-user',
      'error-tracking-without-sdk-grouped-issues',
      'supabase-storage-s3-compatible-client-test',
      'clerk-vs-supabase-auth-organizations',
      'supabase-auth-nextjs-previews-separate-backend',
      'supabase-edge-function-external-api-retries',
      'supabase-alternatives',
      'supabase-vs-firebase-offline-mobile',
      'appwrite-vs-supabase-pricing',
      'railway-vs-supabase',
      'supabase-realtime-pricing-chat-room',
      'lambda-provisioned-concurrency-cost',
      'aws-app-runner-pricing-quiet-hours',
      'nextjs-background-jobs-long-running',
      'nightly-batch-cloud-run-jobs-railway-render',
      'solid-queue-vs-sidekiq',
      'laravel-octane-vs-php-fpm',
      'symfony-docker-production',
      'spring-boot-vs-quarkus',
      'quarkus-dockerfile-jvm-vs-native',
      'hono-vs-flask',
      'nestjs-prisma-docker-production',
      'kamal-rails-deploy',
      'python-docker-multi-stage-build',
      'docker-volume-backup-restore',
      'cloud-run-max-request-size',
      'argo-cd-vs-flux',
      'grpc-load-balancing',
      'opentelemetry-sampling-strategy',
      'opentelemetry-vs-datadog',
      'k6-vs-locust',
      'sqs-fifo-vs-standard',
      'sqs-vs-eventbridge',
      'rabbitmq-vs-kafka-vs-redis-streams',
      'cloud-tasks-vs-pubsub-webhooks',
      'upstash-qstash-pricing',
      'temporal-self-hosted-cost',
      'prefect-vs-temporal-worker-crash',
      'bullmq-vs-temporal',
      'restate-vs-temporal-order-workflow',
      'temporal-vs-airflow-backfills',
      'dagster-vs-airflow-backfill',
      'cron-vs-airflow',
      'trigger-dev-vs-n8n',
      'n8n-hosting-managed-vs-self-hosted',
      'n8n-queue-mode-when-to-switch',
      'n8n-vs-langgraph-human-approval',
      'vercel-ai-gateway-alternatives-customer-spend-limits',
      'litellm-proxy-docker-persistent-budgets',
      'ai-gateway-vs-mcp-gateway',
      'build-vs-buy-llm-router',
      'openai-api-rate-limits-multi-tenant-fairness',
      'anthropic-prompt-caching-pricing-break-even',
      'openai-batch-api-pricing-vs-live-queue',
      'openai-streaming-tool-calls-partial-arguments',
      'openai-structured-outputs-incomplete-refusal',
      'roll-back-ai-agent-code-prompt-model',
      'langsmith-vs-langfuse',
      'langgraph-vs-crewai-approval',
      'rag-deployment-architecture-ingestion',
      'pgvector-vs-pinecone',
      'embedding-models-for-rag-switch',
      'rag-evaluation-metrics-release-gate',
      'static-outbound-ip-cost-vercel-railway-render',
      'websocket-vs-http-latency',
      'mcp-server-behind-nginx',
      'api-versioning-old-and-new-clients',
      'pg-dump-server-version-mismatch',
      'drizzle-vs-prisma-production-migrations',
      'nestjs-bullmq-separate-worker',
      'laravel-reverb-production-deploy',
      'hangfire-postgresql-separate-worker',
      'goose-migrations-go-container',
      'pnpm-deploy-monorepo-package',
      'liquibase-vs-flyway',
      'postgres-vs-redis-cache',
      'websocket-vs-sse-vs-polling-chat',
      'websocket-load-test-k6',
      'fastmcp-vs-fastapi',
      'mcp-server-per-customer-vs-multi-tenant',
      'mcp-tool-failure-logging',
      'graphql-rate-limiting-query-cost',
      'grpc-vs-rest-internal-services',
      'sli-slo-sla-intermittent-traffic',
      'postgres-gin-jsonb-path-ops',
      'postgres-replica-lag-read-after-write',
      'postgres-failover-retries-lost-writes',
      'postgres-major-version-upgrade-downtime',
      'mysql-to-postgres-pgloader-migration',
      'sqlite-to-postgres-pgloader-migration',
      'mongodb-to-postgres-jsonb-or-tables',
      'firestore-rules-to-postgres-row-level-security',
      'prisma-accelerate-pricing-retirement',
      'neon-postgres-pricing-bursty-workload',
      'aurora-serverless-v2-cost-between-bursts',
      'supabase-pricing-production-staging-previews',
      'supabase-egress-which-downloads-drive-bill',
      'supabase-storage-cost-image-heavy-app',
      'planetscale-vs-supabase-schema-changes',
      'supabase-vs-mongodb-product-catalog',
      'airtable-to-supabase-internal-tool',
      'prisma-p1001-cant-reach-database-server',
      'prisma-p3018-migration-failed',
      'prisma-migrate-deploy-vs-db-push',
      'nestjs-typeorm-migrations-production',
      'drizzle-migrations-production',
      'sqlalchemy-queuepool-limit-reached',
      'api-idempotency-key',
      'node-stdout-maxbuffer-exceeded',
      'cloudflare-error-525-526',
      'postgres-listen-notify-queue',
      'partition-existing-postgres-table',
      'postgres-logical-replication-ddl',
      'postgres-schema-per-tenant',
      'transactional-outbox-postgres',
      'pgvector-ivfflat-vs-hnsw',
      'bullmq-job-deduplication',
      'bullmq-global-concurrency',
      'pg-boss-vs-bullmq',
      'celery-retry-backoff-jitter',
      'celery-worker-memory-leak',
      'socket-io-connection-state-recovery',
      'socket-io-redis-adapter-multiple-nodes',
      'spring-boot-flyway-not-running',
      'grpc-status-codes-http-mapping',
      'fastmcp-client-call-tool-test',
      'celery-beat-single-scheduler',
      'flask-celery-app-context',
      'fastapi-celery-separate-workers',
      'celery-vs-dramatiq',
      'django-rq-vs-celery',
      'laravel-horizon-restart-without-losing-jobs',
      'symfony-messenger-retry-failed-messages',
      'django-channels-redis-multiple-replicas',
      'graphql-subscriptions-multiple-replicas',
      'redis-streams-vs-pub-sub',
      'stripe-checkout-session-completed-fulfill-once',
      'stripe-subscription-webhooks-access-sync',
      'langgraph-postgres-checkpointer-resume',
      'langgraph-streaming-fastapi-reconnect',
      'mcp-elicitation-example',
      'mcp-server-rate-limit-expensive-tools',
      'error-loading-asgi-app',
      'eaddrinuse-address-already-in-use',
      'no-open-ports-detected',
      'expected-response-code-220-empty-response',
      'ehostunreach-no-route-to-host',
      'current-transaction-is-aborted',
      'postgres-idle-in-transaction',
      'prepared-statement-already-exists',
      'prisma-p2024-connection-pool-timeout',
      'prisma-p1017-server-has-closed-the-connection',
      'postgres-duplicate-key-violates-unique-constraint',
      'canceling-statement-due-to-conflict-with-recovery',
      'postgres-create-index-concurrently',
      'alembic-multiple-heads',
      '415-unsupported-media-type',
      '421-misdirected-request',
      'migrate-val-town-http-to-gregale',
      'migrate-val-town-mcp-server-to-gregale',
      'migrate-aws-app-runner-service',
      'n8n-cloud-python-libraries-fastapi',
      'fix-n8n-cloud-webhook-timeout-524',
      'fastapi-pr-preview-supabase-branch',
      'host-python-fastapi-with-supabase',
      'cloudflare-worker-proxy-fastapi',
      'docker-compose-pr-preview-environments',
      'lovable-python-backend-fastapi',
      COMPOSE_SLUG,
      CORS_SLUG,
      'undo-bad-redirect-without-redeploying',
      'per-route-upload-size-limits',
      'cron-404-after-rollback',
      'retry-failed-cron-jobs',
      'private-cron-endpoint',
      'deploy-fastapi-sse-streaming',
      'deploy-react-fastapi-same-domain',
      SECURITY_HEADERS_SLUG,
      '301-redirects-without-redeploying',
      RATE_LIMIT_SLUG,
      WAKE_PAGE_SLUG,
      'vite-failed-to-fetch-dynamically-imported-module-after-deploy',
      NOT_SCALING_SLUG,
      DOMAIN_PENDING_SLUG,
      'verify-cdn-cache-refresh-after-deploy',
      ENV_UNDO_SLUG,
      'checkout-maintenance-without-taking-website-offline',
      BILL_DRIVER_SLUG,
      ONE_OFF_SLUG,
      CI_DEPLOY_SLUG,
      CRON_MISSED_SLUG,
      BOOT_CHECK_SLUG,
      'verify-container-image-before-rollback',
      'rename-postgres-column-rolling-deploy',
    ],
  },
  {
    id: 'comparisons',
    title: 'Platform comparisons & alternatives',
    description:
      'Side-by-side pricing, idle billing, isolation and rollback comparisons against Heroku, Render, Railway, Fly.io, Cloud Run, Vercel, Koyeb, Northflank, Coolify, Cloudflare Workers, AWS App Runner, DigitalOcean App Platform and Replit, Streamlit and Gradio hosting on Community Cloud, Hugging Face Spaces and Modal, Laravel hosting on Laravel Cloud and Forge, and scheduled jobs on GitHub Actions, Cloudflare Workers, Vercel, Render, Railway and Heroku Scheduler.',
    slugs: [
      'what-is-paas',
      'render-vs-railway-vs-flyio',
      S2Z_PRICING_SLUG,
      'which-hosting-platforms-scale-to-zero',
      FREE_TIERS_SLUG,
      PG_PRICING_SLUG,
      'neon-alternatives',
      WS_PLATFORMS_SLUG,
      GRPC_PLATFORMS_SLUG,
      LEAVE_GREGALE_SLUG,
      STREAMLIT_SLUG,
      GRADIO_SLUG,
      LARAVEL_HOSTING_SLUG,
      CRON_SCRIPT_SLUG,
      SCHEDULED_SCRIPTS_SLUG,
      'heroku-alternatives',
      HEROKU_PG15_SLUG,
      'is-heroku-free',
      'render-alternatives',
      'does-render-free-tier-sleep',
      'railway-alternatives',
      RAILWAY_CONFIG_SLUG,
      NIXPACKS_SLUG,
      REDEPLOY_DATA_LOSS_SLUG,
      'flyio-alternatives',
      'cloud-run-alternatives',
      'vercel-alternatives',
      'hosting-per-seat-pricing-compared',
      'does-vercel-have-cold-starts',
      'can-vercel-run-python-go-docker',
      'can-netlify-host-a-backend',
      'free-docker-container-hosting',
      'pythonanywhere-free-tier-fastapi-always-on',
      'free-flask-hosting',
      'free-fastapi-hosting',
      'where-to-host-spring-boot',
      'koyeb-alternatives',
      KOYEB_MISTRAL_SLUG,
      'northflank-alternatives',
      'coolify-alternatives',
      'cloudflare-workers-alternatives',
      'cloudflare-workers-free-tier-limits',
      'aws-app-runner-alternatives',
      'digitalocean-app-platform-alternatives',
      'replit-alternatives',
      'why-is-replit-so-expensive',
      PUSHER_ABLY_ALT_SLUG,
      DOKPLOY_ALT_SLUG,
      MODAL_ALT_SLUG,
      ACA_ALT_SLUG,
      DENO_SUNSET_SLUG,
    ],
  },
];

export function groupedArticles(): (ArticleTopic & { articles: Article[] })[] {
  const bySlug = new Map(ARTICLES.map((article) => [article.slug, article]));
  return ARTICLE_TOPICS.map((topic) => ({
    ...topic,
    articles: topic.slugs
      .map((slug) => bySlug.get(slug))
      .filter((entry): entry is Article => Boolean(entry)),
  }));
}

export const ANSWER_ARTICLES = ARTICLES.filter(
  (article) => !article.alternativesTo && !article.comparison
);

/**
 * The answer articles a /vs page links, in the order its comparison lists
 * them. A slug that isn't an answer article is dropped (and fails a test).
 */
export function comparisonGuides(comparison: { articles: string[] }): Article[] {
  return comparison.articles
    .map((slug) => ANSWER_ARTICLES.find((article) => article.slug === slug))
    .filter((article): article is Article => Boolean(article));
}

/** Head-to-head comparisons that include a vendor, by that vendor's /vs slug. */
export function comparisonArticles(comparisonSlug: string): Article[] {
  return ARTICLES.filter((article) => article.comparison?.includes(comparisonSlug));
}

/** The roundup of a vendor's alternatives, by that vendor's /vs slug. */
export function alternativesArticle(comparisonSlug: string): Article | undefined {
  return ARTICLES.find((article) => article.alternativesTo === comparisonSlug);
}

export function withRelatedArticles(slug: string, source: string): string {
  const related = RELATED_ARTICLES[slug];
  return related ? `${source.trimEnd()}\n\n## Related articles\n\n${related}\n` : source;
}

/** How many of the newest articles the site and docs footers link. */
export const LATEST_ARTICLE_COUNT = 12;
/** The most they link when a busy publish day runs past the count. */
export const LATEST_ARTICLE_MAX = 24;

/**
 * The newest articles by publish date: at least `count`, plus every other
 * article from the same day as the last one, up to `max`. Cutting inside a day
 * would drop articles by registry position, and the next day's articles push
 * the rest of that day out, so some would never be listed. Articles from one
 * day keep their registry order, so every build of one commit lists the same.
 */
export function latestArticles(
  count = LATEST_ARTICLE_COUNT,
  articles: readonly Article[] = ARTICLES,
  max = LATEST_ARTICLE_MAX
): Article[] {
  const newest = articles
    .map((article, index) => ({ article, index }))
    .sort((a, b) => b.article.publishedOn.localeCompare(a.article.publishedOn) || a.index - b.index)
    .map(({ article }) => article);
  const lastDay = newest[Math.min(count, newest.length) - 1]?.publishedOn;
  return newest
    .filter((article, index) => index < count || article.publishedOn === lastDay)
    .slice(0, max);
}

export { articleDate } from './collection-meta.ts';
