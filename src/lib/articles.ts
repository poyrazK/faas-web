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
const EGRESS_DENYLIST_SLUG = 'ssrf-protection-egress-denylist-paas';
const STORED_WORKFLOW_RECOVERY_SLUG = 'stored-workflow-recovery-missed-schedules';
const CONTAINER_COMPAT_SLUG = 'deploy-docker-container-scale-to-zero-no-rewrite';
const PRIVATE_REGISTRY_SLUG = 'deploy-private-docker-image-ghcr-ecr-docker-hub';
const NEXTJS_POSTGRES_SLUG = 'host-nextjs-postgres-outside-vercel';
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
const EXCLUSIVE_OPS_SLUG = 'distributed-lock-without-redis-exclusive-operations';
const FEATURE_FLAGS_SLUG = 'built-in-feature-flags-without-launchdarkly';
const PLATFORM_TENANTS_SLUG = 'multi-tenant-saas-customer-onboarding-and-offboarding';
const AUDIT_LOGS_SLUG = 'immutable-paas-audit-log-ai-coding-agents';
const HEROKU_PG15_SLUG = 'heroku-postgres-15-eol-migration-guide';
const PUSHER_ABLY_ALT_SLUG = 'pusher-ably-alternatives-websockets-scale-to-zero';
const MODAL_ALT_SLUG = 'modal-alternatives';
const DENO_SUNSET_SLUG = 'deno-deploy-shutdown-april-2027-alternatives';
const PG_FIRST_QUERY_SLUG = 'postgres-slow-first-query-after-idle';
const AUTOSCALE_TARGETS_SLUG = 'autoscale-requests-per-second-cpu-schedule';
const DEPLOY_ALIAS_SLUG = 'stable-url-for-one-deployment-alias';
const PG_UNDO_DELETE_SLUG = 'undo-bad-delete-postgres-point-in-time-restore';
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
const PG_PRICING_SLUG = 'managed-postgres-pricing-compared';
const WS_PLATFORMS_SLUG = 'websockets-scale-to-zero-platforms-compared';
const GRPC_PLATFORMS_SLUG = 'where-to-host-grpc-api';
const LEAVE_GREGALE_SLUG = 'leave-gregale-export-data';
const STREAMLIT_SLUG = 'host-streamlit-app-without-sleeping';
const LARAVEL_HOSTING_SLUG = 'host-laravel-app-queue-worker-database';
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
    title: 'Keep your pages up when the database is down or the app answers 503',
    summary:
      'Gregale can show the last good copy of a page while your app can’t make a new one. In a 77-second outage, all 38 visits got the page.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Can visitors still see my page when the database is down?',
        answer:
          'Yes, if the page has a saved copy. With stale-while-revalidate, Gregale keeps showing the last good copy for up to five minutes after its time ran out, and asks your app for a new one in the background.',
      },
      {
        question: 'Does stale-if-error replace every 503?',
        answer:
          'No. On Gregale it helps only when the app can’t be started. A running app that answers 503 is different: use stale-while-revalidate for that case.',
      },
      {
        question: 'Can another customer’s page be shown by mistake?',
        answer:
          'No. Requests with a cookie or an Authorization header always go to the app, and answers with Set-Cookie or Cache-Control: private aren’t saved.',
      },
      {
        question: 'How do I show a new price at once?',
        answer:
          'Run gregale edge cache purge with the app and the path. The next visitor gets a new page from your app.',
      },
    ],
  },
  {
    slug: 'validate-jwt-at-the-edge',
    title: 'Validate JWTs at the edge without changing your API',
    summary:
      'Requests without a good sign-in token get 401 before they reach your app. We tried six kinds of bad tokens, and a sleeping app stayed asleep.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Do I still need checks in my app?',
        answer: 'Yes. The rule says who is calling. Your app decides what this person may see.',
      },
      {
        question: 'How does my app know who is calling?',
        answer:
          'Gregale puts the checked name into the header x-faas-edge-jwt-subject. If a caller sends this header, Gregale throws it away.',
      },
      {
        question: 'Do refused requests start my app?',
        answer:
          'No. They are answered in front of it. In our test, 30 requests without a token didn’t wake a sleeping app.',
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
      'Your app can answer 200 and still fail at its real work. Get a message when error lines pile up in its log. Ours came after 48 seconds.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How can I get an alert when an application logs errors?',
        answer:
          'On Gregale, make a rule with the metric log_error_lines, a number and a time window. It sends a signed webhook, an email, a Slack message or a PagerDuty alert. In our test the message came 48 seconds after the error lines.',
      },
      {
        question: 'Does a log alert require the API to return HTTP 500?',
        answer:
          'No. Error lines and response codes are counted separately. In our test the page answered 200 the whole time while the work behind it failed.',
      },
      {
        question: 'Does the word error in a normal log line count?',
        answer:
          'No. Gregale looks at the level of the line. A JSON line with level error counts, and so does a crash. A normal line that only mentions an error does not.',
      },
      {
        question: 'Which plan do I need for alerts?',
        answer: 'Hobby, Pro or Scale. Free has no alerts.',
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
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'Why did my cron job not run?',
        answer:
          'Look at the run history first. No row means the cron is off, uses another timezone, or was skipped because the run before it was still going. A row with failed or timeout names the reason.',
      },
      {
        question: 'How can I tell if a cron was skipped or failed?',
        answer:
          'On Gregale, cron runs lists every run that started and how it ended, so a failure has a row and a skipped time has none. For a cron with a schedule policy, cron occurrences also lists the skipped times with the reason.',
      },
      {
        question: 'Does manually running a cron change its schedule?',
        answer:
          'No. An explicit Gregale manual run tests the current handler without moving its next scheduled time.',
      },
      {
        question: 'Why does my cron endpoint return 404 after rolling back?',
        answer:
          'Gregale restores the selected application release and keeps the current cron settings. The older release may not have a POST handler for the configured path.',
      },
      {
        question: 'Should every failed cron job retry?',
        answer:
          'No. Retry a temporary failure when another attempt can succeed. Stop on permanent input errors. Hold and reconcile work when it may already have taken effect.',
      },
      {
        question: 'Why does my cron job say success when nothing happened?',
        answer:
          'The app answered, but the job did not run or did not finish. In our test, a redirect to a login page and a 202 answer with work left to do were both recorded as success. Call the exact path with POST, and finish the work before you answer.',
      },
    ],
  },
  {
    slug: 'send-signed-deployment-webhooks-with-retries',
    title: 'Send signed deployment webhooks with automatic retries',
    summary:
      'Get a signed message about a second after a release goes live, or when it fails. If your side is down, Gregale tries again by itself.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I know that a webhook is really from Gregale?',
        answer:
          'Check the signature. It covers the time, the delivery ID and the exact body, with a key that only you and Gregale have. Refuse messages that are older than a few minutes.',
      },
      {
        question: 'What happens when my receiver is down?',
        answer:
          'Gregale tries up to seven times over several hours. After that you can send the message again with gregale webhook retry.',
      },
      {
        question: 'Can the same webhook arrive twice?',
        answer:
          'Yes. Delivery is at least once. Save the delivery ID with your work, and answer 200 when the ID comes back.',
      },
    ],
  },
  {
    slug: 'validate-api-requests-with-json-schema-at-the-edge',
    title: 'Validate API requests with JSON Schema at the edge',
    summary:
      'Roll out API request validation in observe, warn and block modes. Test malformed and valid JSON against one route on Gregale.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'How do I add JSON Schema request validation without breaking existing clients?',
        answer:
          'Begin with an observe rule on one route and review existing traffic. Use warn to add a response header, then block after valid clients are verified.',
      },
      {
        question: 'What happens when a request fails edge validation?',
        answer:
          'Observe and warn let the request reach the app, with a warning header in warn mode. Block returns HTTP 422 with the first problem it found. A content type that is not on the list gets HTTP 415 in every mode.',
      },
      {
        question: 'Does edge JSON Schema validation replace application checks?',
        answer:
          'No. Keep authorization, business rules and validation for entry points not covered by the edge rule in the application.',
      },
      {
        question: 'Do rejected requests wake a sleeping app or cost money?',
        answer:
          'No. We sent 20 bad or oversized requests to a sleeping Gregale app. The edge refused them all, and the app stayed asleep with 0 billed seconds.',
      },
    ],
  },

  {
    slug: 'mock-api-in-pr-preview',
    title: 'How to mock an API in a PR preview before the backend is ready',
    summary:
      'Return sample JSON from the Gregale edge on a PR preview, test loading and error states, then switch the same route back to the app.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-30',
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
      'Send /api to a second app with one rule, and release both on their own. 100 of 100 API requests worked while we released a new version.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'Can a website and an API share one domain?',
        answer:
          'Yes. The website answers at /, and one rule sends everything under /api/ to a second app. The browser sees one website, so you need no CORS settings.',
      },
      {
        question: 'Does the API see the /api part of the address?',
        answer:
          'Yes. The path stays as it is. Add a rewrite rule if your API expects a different path.',
      },
      {
        question: 'Is the API private then?',
        answer:
          'No. It keeps its own address. Add a password, a token check or an address list to the API if only your website may call it.',
      },
      {
        question: 'Why does the Vite API proxy stop working in production?',
        answer:
          'Vite server.proxy is a development server setting, not part of the built frontend. Add a production edge route for /api or configure a separate API origin and its CORS policy.',
      },
    ],
  },
  {
    slug: 'deployment-health-checks',
    title: 'Deployment health checks: catch a broken release before it gets traffic',
    summary:
      'Give Gregale one address that says “ready”, and a broken version gets no visitors. We released a broken shop in production: it was refused after 61 seconds, and all 100 visits got the old version.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What does a deployment health check do?',
        answer:
          'It asks a new version whether it is ready before any visitor gets it. If the answer isn’t yes in time, the release fails and the old version keeps working. A build can be fine and still fail this check.',
      },
      {
        question: 'What should a readiness endpoint return?',
        answer:
          '200 when the app can work, for example because it reaches its database, and 503 when it can’t. Keep it quick, ask for no login, and show no error details, because the address is public.',
      },
      {
        question: 'How can I check a fixed release without sending users to it?',
        answer:
          'Release it with gregale deploy --no-traffic, then run gregale release verify on that version and one of your own pages. Nobody else gets it until you promote it.',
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
    slug: 'connect-vercel-preview-to-backend-pr',
    title: 'How to connect a Vercel preview to the right backend PR',
    summary:
      'Let each Vercel preview call the backend of its own pull request. We tried it with real pull requests: an old or missing backend was refused.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'How do I set a different backend URL for each Vercel preview?',
        answer:
          'Let a server-side Next.js route build the address from the number of the pull request, which Vercel provides. On Gregale, the backend preview of an app answers at pr-NUMBER-APP.gregale.app. Send the commit with the request, so that the backend can refuse when it runs another one.',
      },
      {
        question: 'Does a Vercel preview automatically get a separate backend database?',
        answer:
          'No. A separate address does not separate the data. Give previews their own test database and test keys.',
      },
      {
        question: 'Do I need to move my Next.js frontend?',
        answer: 'No. It stays on Vercel. Only the backend runs on Gregale.',
      },
      {
        question: 'Why does the preview say that the backend is on a different commit?',
        answer:
          'The backend preview keeps one address for the whole pull request, and it changes with each push. A frontend from an older commit is then refused. Open the Vercel address of the newest commit, and make sure that the push also changed the backend.',
      },
    ],
  },
  {
    slug: 'migrate-val-town-http-to-gregale',
    title: 'Migrate a Val Town HTTP endpoint to Gregale with Bun and Hono',
    summary:
      'Move a stateless HTTP val to Bun and Hono, compare real HTTP responses, and point callers directly at the new URL.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-28',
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
      {
        question: 'Will existing MCP clients follow a cross-origin redirect?',
        answer:
          'Not necessarily. Some clients refuse to send a request to another origin. Even if you set a redirect before December 10, update the URL in the client configuration and test a real tool call.',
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
    title: 'Vercel function timeout: the limit on each plan, and how to fix a 504',
    summary:
      'Vercel Functions stop at 300 s on Hobby and 800 s on Pro (1,800 s in beta). Find which timeout you hit, raise maxDuration, or move the work out.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What is the Vercel function timeout?',
        answer:
          'With fluid compute, the default is 300 seconds on every plan. Hobby cannot go higher. Pro and Enterprise can set up to 800 seconds, or up to 1,800 seconds per function in a beta.',
      },
      {
        question: 'How do I increase the Vercel function timeout?',
        answer:
          'Export maxDuration from a Next.js App Router route or page, put it in the exported config object in the Pages Router, set functions.<path>.maxDuration in vercel.json for other runtimes, or change Default Max Duration in the project’s Functions settings. Then redeploy and check the result with vercel inspect <deployment-url> --json.',
      },
      {
        question: 'Why does fetch fail after 300 seconds when maxDuration is 800?',
        answer:
          'Because Node’s built-in fetch has its own limit: 300 seconds to receive the response headers, and 300 seconds between parts of the body. The error is “TypeError: fetch failed” with the cause HeadersTimeoutError. Use undici’s fetch with an Agent that has a higher headersTimeout and bodyTimeout, or let the API send data while it works.',
      },
      {
        question: 'Why do some guides say the Vercel timeout is 10 seconds?',
        answer:
          'They quote limits from before fluid compute became the default for new projects on April 23, 2025. Vercel’s current docs list a 300-second default on every plan.',
      },
      {
        question: 'What should I do when a task takes longer than Vercel allows?',
        answer:
          'Answer the request with 202 and a job ID, and run the work outside the request: in Vercel Workflows if it splits into steps, or in a worker or job on another platform if it is one long run.',
      },
    ],
  },
  {
    slug: 'aws-lambda-timeout-limit',
    title: 'AWS Lambda timeout limit: now 30 minutes, and how to change it',
    summary:
      'The maximum AWS Lambda timeout is 30 minutes since November 19, 2026, up from 15. Change it, and see why calls still stop at 29 seconds or run twice.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'What is the maximum AWS Lambda timeout?',
        answer:
          '1,800 seconds (30 minutes) per invocation for on-demand functions, since November 19, 2026. It was 900 seconds (15 minutes) before. The default is 3 seconds. Lambda Managed Instances allow 90 minutes for asynchronous calls and event source mappings.',
      },
      {
        question: 'Is the Lambda timeout still 15 minutes?',
        answer:
          'No. AWS raised it to 30 minutes on November 19, 2026, in all commercial Regions. Functions created earlier keep the timeout you configured, so raise it yourself if you need it.',
      },
      {
        question: 'How do I increase the Lambda timeout?',
        answer:
          'Set it in seconds with aws lambda update-function-configuration --timeout, the Timeout property in SAM or CloudFormation, timeout in Terraform, or the function’s general configuration in the console, up to 1,800 seconds.',
      },
      {
        question: 'Why does my Lambda behind API Gateway time out after 29 seconds?',
        answer:
          'API Gateway stops waiting before the function does: REST APIs wait 29 seconds by default and HTTP APIs at most 30. The function keeps running, and is billed, until it returns or reaches its own timeout.',
      },
      {
        question: 'Why did one invoke call run my Lambda function three times?',
        answer:
          'The AWS SDK for Python waits 60 seconds by default, then retries. In our test with boto3 1.45.8, one call sent three invocations. Set read_timeout above the function timeout and total_max_attempts to 1.',
      },
      {
        question: 'What SQS visibility timeout do I need for Lambda?',
        answer:
          'At least six times the function’s timeout, so 3 hours for a 30-minute function. Raise the queue before the function, because Lambda doesn’t check the two values when you change the function’s timeout.',
      },
      {
        question: 'Does a longer Lambda timeout cost more?',
        answer:
          'No. You pay for the time the function runs, not for the timeout you set. A high timeout only costs more when a run hangs, because nothing stops it sooner.',
      },
      {
        question: 'What if a job needs more than 30 minutes?',
        answer:
          'Use Lambda durable functions, which can run for up to a year when started asynchronously, chain invocations with Step Functions, split the input over a queue, or run a container on Fargate, ECS, AWS Batch or Lambda MicroVMs.',
      },
    ],
  },
  {
    slug: 'is-heroku-free',
    title: 'Is Heroku free in 2026? What each plan costs, and free alternatives',
    summary:
      'Heroku has had no free plan since 2022. What an app costs a month, from $5 Eco to $128 with a worker and a bigger database, and the free hosts to use instead.',
    publishedOn: '2026-12-02',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Is Heroku free?',
        answer:
          'No. Heroku ended its free dynos and free databases on November 28, 2022. The lowest price is Eco: $5 a month for 1,000 dyno hours shared across your apps, which sleep after 30 minutes without traffic.',
      },
      {
        question: 'How much does Heroku cost per month?',
        answer:
          'A small app that stays awake with a database is $12: a Basic dyno at $7 and Postgres Essential-0 at $5. With a worker it is $19. An app that sleeps is $10. Heroku charges by the second, up to the monthly price.',
      },
      {
        question: 'Is there a free alternative to Heroku?',
        answer:
          'Render, Railway, Fly.io and Gregale each have a free option, and each has a limit. Render’s free service sleeps after 15 minutes, Railway gives $5 of usage a month, Fly.io gives $5 of usage once you add a card, and Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month.',
      },
      {
        question: 'Can students use Heroku for free?',
        answer:
          'GitHub Student Developer Pack members get Heroku credits worth $13 a month for 24 months. A card is required, unused credit doesn’t roll over, and usage beyond the credit is charged to the card.',
      },
    ],
  },
  {
    slug: 'why-is-replit-so-expensive',
    title: 'Why is Replit so expensive? Where the money goes, and how to spend less',
    summary:
      'Most of a Replit bill is Agent work, not hosting. What Core and Pro include, how effort-based pricing and the database bill, and how to spend less.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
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
          'Autoscale has a $2 monthly base fee for each app, plus $0.60 per million compute units and $0.40 per million requests. Replit’s own examples come to $2.39 a month for a small website and $4.50 for an API with 300,000 requests. A Reserved VM starts at $15 a month. A production PostgreSQL database costs $0.16 per compute hour while active, plus $0.35 per GiB a month.',
      },
      {
        question: 'Why is my Replit database so expensive?',
        answer:
          'Because it is billed for every hour it is active, at $0.16, and it stays active for 5 minutes after each query. One query every few minutes, from a health check, a cron job or steady visitors, keeps it on all month: 730 hours, or about $117.',
      },
      {
        question: 'What is the best Replit alternative?',
        answer:
          'It depends on the part you want to replace. For building an app by describing it, Lovable, Bolt or v0. For an agent on your own code, Claude Code or Cursor. For an editor in the browser, GitHub Codespaces. For hosting an app you have already built, Gregale, Railway, Render, Fly.io or Vercel.',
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
    title: 'Cloud Run timeout: max 60 minutes, how to change it and fix HTTP 504',
    summary:
      'Cloud Run requests time out after 5 minutes by default and 60 at most; job tasks run up to 7 days. Change the limit and find which timeout caused a 504.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'What is the maximum timeout for Cloud Run?',
        answer:
          'A Cloud Run service request can run for up to 60 minutes (3,600 seconds), and the default is 5 minutes. A Cloud Run job task can run for up to 168 hours (7 days), or 12 hours with GPUs, which is in preview.',
      },
      {
        question: 'How do I increase the Cloud Run timeout?',
        answer:
          'Run gcloud run services update SERVICE --timeout=3600, pass --timeout to gcloud run deploy, set timeoutSeconds in the service YAML, or open the Scaling tab in the console and change Request timeout. Each change creates a new revision.',
      },
      {
        question: 'What is the maximum timeout for a Cloud Run job?',
        answer:
          'Each task attempt runs for 10 minutes by default and up to 168 hours. Set it with gcloud run jobs update JOB --task-timeout=24h. A job execution has no timeout of its own; it ends when all its tasks are done.',
      },
      {
        question: 'Why do I get a 504 before my Cloud Run timeout?',
        answer:
          'Check the request log. If it has no 504 entry, a proxy, API gateway or load balancer in front gave up first. If the logged latency is below the timeout, your container or a sidecar returned the 504 itself.',
      },
      {
        question: 'Can I set a timeout on the load balancer in front of Cloud Run?',
        answer:
          'No. For serverless network endpoint groups the backend timeout is 60 minutes and can’t be changed. Set the timeout on the Cloud Run service.',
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
      {
        question: 'How do I know that a long streamed response arrived complete?',
        answer:
          'Don’t rely on the status code. It is sent before the stream starts, so a stream that hits a time limit can still end as a 200, as it did in our 17-minute test. Write a last line such as DONE and check for it in the client.',
      },
      {
        question: 'How long can a Cloud Run container take to start?',
        answer:
          '4 minutes by default. You can raise that to 10 minutes, or 30 with GPUs, by configuring a startup probe. The request timeout doesn’t change the startup limit.',
      },
    ],
  },
  {
    slug: '502-bad-gateway',
    title: '502 Bad Gateway: what it means and how to fix it',
    summary:
      '502 Bad Gateway: a server in front of the site got a broken answer from the app. What visitors can do, what each nginx log line means, and how to fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'How do I fix a 502 Bad Gateway error?',
        answer:
          'As a visitor, wait a minute and reload. On your own site, read the error log of the server in front: it says whether the app refused the connection, closed it early or sent headers that are too big. Then fix that one thing.',
      },
      {
        question: 'What does 502 Bad Gateway mean?',
        answer:
          'A server in front of the app, such as nginx, a load balancer or Cloudflare, asked the app for a page and got a broken answer or none.',
      },
      {
        question: 'Is a 502 error my fault?',
        answer:
          'No. The problem is between the site’s own servers. In rare cases a VPN or a company proxy causes it, so try mobile data if only you see it.',
      },
      {
        question: 'Does 502 Bad Gateway mean I’m blocked?',
        answer:
          'No. A block is normally a 403 or a 429. A 502 means that the site’s app did not answer correctly.',
      },
      {
        question: 'Why do I get 502 errors only sometimes?',
        answer:
          'Usually the app closes idle connections before the proxy does. If only form posts fail, that is a strong sign, because nginx repeats a GET by itself but not a POST. Make the app’s keep-alive time longer than the proxy’s.',
      },
      {
        question: 'What is the difference between 502 and 504?',
        answer:
          'A 502 is a broken answer or connection and usually comes fast. A 504 means that the proxy waited for its full time limit and got nothing.',
      },
      {
        question: 'Can a page load with status 200 and still be broken?',
        answer:
          'Yes. If the app stops after it has started to answer, the status is already sent. In our test an answer without a Content-Length arrived as a 200 with only the first 300 bytes. Send a length, or end long answers with a marker the client checks.',
      },
      {
        question: 'What is the difference between Cloudflare 502 and 521?',
        answer:
          'A 521 means that your server refused Cloudflare’s connection. A 502 means that your server sent a 502 itself, or that Cloudflare couldn’t reach it.',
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
    title: 'HTTP status codes: the full list, with meanings and fixes',
    summary:
      'All 61 HTTP status codes and what each one means, plus the nginx, Cloudflare and AWS extras, which code to send, which to retry, and fix guides.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What are HTTP status codes?',
        answer:
          'Three-digit numbers at the start of every HTTP response that say how the request went. 1xx is informational, 2xx means success, 3xx redirection, 4xx a problem with the request, and 5xx a server failure.',
      },
      {
        question: 'What do HTTP 400 and 500 mean?',
        answer:
          '400 Bad Request means the server could not read the request, so the client has to change it. 500 Internal Server Error means the server’s own code failed, so the site’s owner has to fix it.',
      },
      {
        question: 'How many HTTP status codes are there?',
        answer:
          'The official IANA registry has 61 codes in use as of December 2026, from 100 to 511. It also lists 306 and 418 as unused and 104 as temporary. Products such as nginx, Cloudflare and AWS add their own.',
      },
      {
        question: 'When should I use 400 and when 422?',
        answer:
          '400 when the body cannot be parsed, such as broken JSON. 422 when it parses but a value is wrong, such as an end date before the start date. Using 400 for both is fine if you do it everywhere.',
      },
      {
        question: 'What is the difference between 401 and 403?',
        answer:
          '401 means the credentials are missing, wrong or expired, so signing in can help. 403 means the server refuses, and signing in again will not change that.',
      },
      {
        question: 'What is the difference between 301 and 308?',
        answer:
          'Both are permanent redirects. In our test a POST sent through a 301 arrived as a GET without its body, and through a 308 it arrived unchanged. 302 and 307 are the temporary pair.',
      },
      {
        question: 'Which HTTP errors should a client retry?',
        answer:
          'Retry 408, 429 after its Retry-After, 502, 503 and 504 with growing waits, and only for requests that are safe to repeat. Don’t retry 400, 403, 404, 409, 413 or 422 without changing the request.',
      },
    ],
  },
  {
    slug: '500-internal-server-error',
    title: '500 Internal Server Error: what it means and how to fix it',
    summary:
      'A 500 means the site’s own code or setup failed. What a visitor can do, where the owner finds the real error, and fixes for Node, Python, PHP and WordPress.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does 500 Internal Server Error mean?',
        answer:
          'The website’s own code or setup failed while handling your request. Usually the app threw an error that nothing caught, so the framework sent a generic 500.',
      },
      {
        question: 'How do I fix a 500 Internal Server Error?',
        answer:
          'As a visitor, wait a minute and reload. As the owner, find the failed request in the app’s log, read the error or stack trace next to it, and fix the code or setting it names. If a deploy started it, roll back first.',
      },
      {
        question: 'Is a 500 error my fault?',
        answer:
          'No. Your request arrived and the server failed to handle it. Reloading later may work, but only the site’s owner can fix the cause.',
      },
      {
        question: 'Does a 500 error mean the site is down?',
        answer:
          'Not always. A 500 can affect one page, one user or one feature while the rest works. If every page returns it, the site is effectively down.',
      },
      {
        question: 'What causes a 500 error?',
        answer:
          'An error the code didn’t expect, a missing or wrong setting, a failed database or API call, a bad deploy, a broken plugin, or on Apache a mistake in the .htaccess file.',
      },
      {
        question: 'What is the difference between 500 and 502?',
        answer:
          'A 500 comes from the app itself: it failed while handling the request. A 502 comes from a proxy in front of the app that got no valid response from it.',
      },
      {
        question: 'Should a client retry a 500 error?',
        answer:
          'Only if the request is safe to repeat, such as a GET or a write with an idempotency key, and with growing waits. A write may have partly run before it failed.',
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
      '429 Too Many Requests: the server got too many requests from you or your IP address. How long it lasts, how to fix it as a visitor, in code and on your site.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'How do I fix 429 Too Many Requests?',
        answer:
          'Stop reloading, wait a few minutes and try once. If it stays, turn off your VPN or change the network, because the limit often counts per IP address. In code, wait as long as the Retry-After header says and send fewer requests at once.',
      },
      {
        question: 'Does error 429 go away?',
        answer:
          'Yes, when it is a rate limit: it ends by itself after seconds, minutes or hours. A used-up quota or spend limit stays until it resets or until you raise it.',
      },
      {
        question: 'How long does 429 Too Many Requests last?',
        answer:
          'The site decides. If the response has a Retry-After header, it gives the time. Limits per second or minute end in moments, sign-in limits often last 15 minutes or more, and daily quotas last until they reset.',
      },
      {
        question: 'Why do I get a 429 when I did nothing?',
        answer:
          'Other people may share your IP address, for example on a VPN, in an office or on a mobile network. A browser extension or another tab can also send requests in the background.',
      },
      {
        question: 'What does “exceeded retry limit, last status: 429” mean?',
        answer:
          'Your client already tried again several times and gave up. More retries won’t help. Send fewer requests, or wait until the limit resets.',
      },
      {
        question: 'Why does nginx return 503 and not 429 for a rate limit?',
        answer:
          '503 is the default of its limit_req module. Add limit_req_status 429; to the same block. nginx does not add a Retry-After header by itself.',
      },
      {
        question: 'What is the difference between 429 and 503?',
        answer:
          '429 means that you send too much. 503 means that the server can’t take requests now, whoever sends them.',
      },
    ],
  },
  {
    slug: '413-request-entity-too-large',
    title: '413 Request Entity Too Large: find the limit and fix it',
    summary:
      'A 413 means the request body is over a size limit at the CDN, proxy, platform or framework. How to find which one, each default limit, and how to raise it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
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
      {
        question: 'How do I find out which server returned the 413?',
        answer:
          'Look at the body: an HTML page with nginx in the footer comes from nginx, and the plain text request entity too large comes from Express. Then send files of growing size; failing at 1 MB points to nginx, 4.5 MB to Vercel and 100 MB to Cloudflare.',
      },
      {
        question: 'How do I fix 413 on docker push?',
        answer:
          'The proxy in front of your registry refused a layer. Set client_max_body_size 0 in its nginx configuration, which turns the limit off, and reload nginx.',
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
    title: '405 Method Not Allowed: causes and fixes, with FastAPI',
    summary:
      'A 405 means the URL exists but not for that HTTP method. Tested fixes for FastAPI, redirects that turn POST into GET, CORS preflights and static files.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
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
      {
        question: 'Why does FastAPI return {"detail":"Method Not Allowed"}?',
        answer:
          'The path matches a route, but not with that method. Usually a POST route was opened in the browser, which sends GET, or StaticFiles mounted at / caught the request before the API route.',
      },
      {
        question: 'Why does FastAPI return 405 for HEAD requests?',
        answer:
          '@app.get doesn’t add HEAD. Uptime monitors often send HEAD, so declare that route with @app.api_route and methods GET and HEAD.',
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
      'A 499 means the client closed the connection before the server answered. What it means in nginx, Cloudflare, Traefik and Vertex AI, and how to find who gave up.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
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
      {
        question: 'What does a 499 mean in Cloudflare?',
        answer:
          'The visitor’s side closed the connection before the request was complete. It only appears in logs and analytics. A low, steady rate is normal; a rise usually follows a slower origin or more cache misses.',
      },
      {
        question: 'What does 499 CANCELLED mean in Vertex AI?',
        answer:
          'The call was canceled, typically by your own client or SDK when its deadline passed. Raise that timeout or stream the response.',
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
      'Cloudflare shows 521 when your server refuses its connection. Two commands find the cause: a stopped web server, the wrong port, or a firewall that rejects it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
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
      {
        question: 'Is error 521 permanent?',
        answer:
          'No. It goes away as soon as the site’s web server runs again and accepts Cloudflare’s connections.',
      },
      {
        question: 'Why do I get a 521 when the server is running?',
        answer:
          'It listens on the wrong port or only on 127.0.0.1, or a firewall rejects Cloudflare’s addresses. Run ss -ltnp on the server, then call the server directly with curl --resolve.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-522',
    title: 'Cloudflare error 522: connection timed out, how to fix it',
    summary:
      'Error 522 means Cloudflare got no answer from the site’s server. Two commands that find the cause, and fixes for firewalls, load, DNS and Workers.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does error 522 mean?',
        answer:
          'Cloudflare tried to connect to the website’s server and got no answer in time: nothing within 19 seconds, or a connection that stayed silent for 90 seconds.',
      },
      {
        question: 'How do you fix a 522 error?',
        answer:
          'Check that the server is up, that the address in Cloudflare’s DNS is the server’s current one, and that every firewall on the way allows Cloudflare’s IP ranges.',
      },
      {
        question: 'What is the most common cause of a 522?',
        answer:
          'A firewall that blocks or rate-limits Cloudflare’s addresses. All visitors arrive from those few addresses, so security tools take them for an attack.',
      },
      {
        question: 'Is error 522 permanent?',
        answer:
          'No. One caused by a busy server goes away when the load drops. One caused by a firewall or a wrong DNS record stays until the site’s owner fixes it.',
      },
      {
        question: 'Can a visitor fix a 522 error?',
        answer:
          'No. It is about the connection between Cloudflare and the site’s server. Wait a few minutes, then tell the site’s owner and include the Ray ID from the page.',
      },
      {
        question: 'What is the difference between 521, 522 and 524?',
        answer:
          '521 means the server refused the connection at once. 522 means it never answered. 524 means it connected but took more than 125 seconds to send a response.',
      },
    ],
  },
  {
    slug: 'err-connection-refused',
    title: 'ERR_CONNECTION_REFUSED: what it means and how to fix it',
    summary:
      'ERR_CONNECTION_REFUSED means the machine answered, but nothing listens on that port. Fix it on localhost, in Docker, on a server or as a visitor.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_CONNECTION_REFUSED mean?',
        answer:
          'Your browser reached a machine and it said no at once, because no program was listening on that address and port or a firewall rejected the connection.',
      },
      {
        question: 'How do I fix ERR_CONNECTION_REFUSED?',
        answer:
          'On your own computer, check that the server runs, that the port is right and that the address starts with http://. For someone else’s site, check the address, turn off the VPN and proxy, and wait: only the owner can fix the rest.',
      },
      {
        question: 'Why am I getting a connection refused error on localhost?',
        answer:
          'The server stopped, uses another port, or listens on a different address. Run lsof -nP -iTCP:3000 -sTCP:LISTEN with your own port to see what listens and where.',
      },
      {
        question: 'Why does it work on the server but not from outside?',
        answer:
          'The app listens on 127.0.0.1, which only accepts local connections. Make it listen on 0.0.0.0, or put a reverse proxy in front of it.',
      },
      {
        question: 'What is the difference between refused and timed out?',
        answer:
          'A refusal is a fast answer: a machine said no. A timeout means nothing answered, usually because a firewall drops the packets or the address is wrong.',
      },
      {
        question: 'Does clearing the cache fix ERR_CONNECTION_REFUSED?',
        answer:
          'Rarely. The browser never got a page to store. Clearing the DNS cache helps only if the site moved to a new address a short time ago.',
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
      'ERR_TOO_MANY_REDIRECTS is a redirect loop. What visitors can try, and how site owners fix it in Cloudflare, WordPress, nginx, Apache and app frameworks.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'How do I fix err_too_many_redirects?',
        answer:
          'As a visitor, press Reload, then delete cookies and cached files. As the owner, follow the redirects with curl, find the two rules that disagree, and make the app trust X-Forwarded-Proto if a proxy ends HTTPS.',
      },
      {
        question: 'How do I fix the “too many redirects” error in Google Chrome?',
        answer:
          'Press Reload first. Then open the menu, choose Delete browsing data, and select both cookies and cached images and files. If an Incognito window shows the error too, the site itself is broken.',
      },
      {
        question: 'Does clearing cookies fix ERR_TOO_MANY_REDIRECTS?',
        answer:
          'Only when a cookie causes the loop. Permanent redirects are kept in the browser’s cache, not in cookies, and in our test clearing cookies alone didn’t remove them.',
      },
      {
        question: 'Why do I still see the error after I fixed the redirect?',
        answer:
          'Browsers remember 301 and 308 redirects. In our test Chrome showed the same error again without asking the server. Press Reload or clear cached files.',
      },
      {
        question: 'Why does forcing HTTPS cause a redirect loop?',
        answer:
          'Behind a proxy that ends HTTPS, the app receives plain HTTP. If it doesn’t trust the proxy’s X-Forwarded-Proto header, it redirects every request to HTTPS, forever.',
      },
      {
        question: 'How do I fix ERR_TOO_MANY_REDIRECTS with Cloudflare?',
        answer:
          'Set the SSL/TLS mode to Full (strict) with a valid certificate on the server, or remove the server’s own HTTPS redirect. In Flexible mode Cloudflare asks your server over HTTP, so a redirect to HTTPS never ends.',
      },
    ],
  },
  {
    slug: 'err-cert-common-name-invalid',
    title: 'NET::ERR_CERT_COMMON_NAME_INVALID: causes and how to fix it',
    summary:
      'NET::ERR_CERT_COMMON_NAME_INVALID means the certificate is for another name. See whose certificate you got, then fix www, a wildcard, DNS or the server.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does NET::ERR_CERT_COMMON_NAME_INVALID mean?',
        answer:
          'The site sent a certificate that doesn’t list the name in the address bar. It was made for another name, or another server answered.',
      },
      {
        question: 'How do I fix ERR_CERT_COMMON_NAME_INVALID?',
        answer:
          'Click Advanced to see whose certificate it is. If it is your site under another name, add the missing name to the certificate. If it is a stranger’s, fix the DNS record. As a visitor, try with or without www.',
      },
      {
        question: 'Does a wrong clock or a self-signed certificate cause it?',
        answer:
          'No. A wrong clock gives ERR_CERT_DATE_INVALID, and a self-signed certificate gives ERR_CERT_AUTHORITY_INVALID, even when its name is wrong too.',
      },
      {
        question: 'Does a wildcard certificate cover the bare domain?',
        answer:
          'No. *.example.com covers app.example.com, but not example.com and not api.app.example.com. Add those names to the certificate.',
      },
      {
        question: 'Why does Chrome refuse my localhost certificate?',
        answer:
          'Chrome ignores the Common Name and reads only the Subject Alternative Name list. Create the certificate with DNS:localhost and IP:127.0.0.1 in that list, for example with mkcert.',
      },
      {
        question: 'How do I see which names a certificate covers?',
        answer:
          'Pipe openssl s_client -connect host:443 -servername host into openssl x509 -noout -text and read the Subject Alternative Name lines.',
      },
    ],
  },
  {
    slug: 'econnrefused',
    title: 'ECONNREFUSED: connection refused, and how to fix it',
    summary:
      'ECONNREFUSED means nothing listens at that address and port. Read the address in the message to find the cause: a stopped service, Docker, IPv6 or a proxy.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'What does ECONNREFUSED mean?',
        answer:
          'Your program reached a machine and it refused the connection at once, because nothing was listening at that address and port.',
      },
      {
        question: 'How do I fix the ECONNREFUSED error?',
        answer:
          'Check what listens on the port with sudo lsof -nP -iTCP:5432 -sTCP:LISTEN, using your own port. If nothing does, start the service. If something does, compare its address with the one in the error.',
      },
      {
        question: 'Why do I get ECONNREFUSED 127.0.0.1 in Docker?',
        answer:
          'Inside a container, localhost is the container itself. Use the Compose service name and the port inside the container, such as db:5432, or host.docker.internal for a service on your computer.',
      },
      {
        question: 'Why is the message of my AggregateError ECONNREFUSED empty?',
        answer:
          'Node.js tried both addresses of localhost, ::1 and 127.0.0.1, and both were refused. The two messages are in err.errors, or in err.cause.errors with fetch.',
      },
      {
        question: 'What does “Unable to connect. Is the computer able to access the url?” mean?',
        answer:
          'It is Bun’s message. In our test Bun 1.3 printed it both for a refused connection and for a hostname that doesn’t exist, so check the name first with curl -v.',
      },
      {
        question: 'Can a firewall cause ECONNREFUSED?',
        answer:
          'Only a rule that rejects. Most firewalls and hosts drop the packets instead, and then nothing answers. In our test every refusal came back within 7 ms, and every blocked connection was still silent after 6 seconds.',
      },
      {
        question: 'What is the difference between ECONNREFUSED and ECONNRESET?',
        answer:
          'ECONNREFUSED means the connection never opened. ECONNRESET means it opened and the other side cut it later.',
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
    updatedOn: '2026-12-29',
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
        question: 'Does Gunicorn’s “Perhaps out of memory?” prove that memory ran out?',
        answer:
          'No. Gunicorn prints it for every worker that ends with signal 9. In our test it printed the same line when we killed a worker by hand with 154 MB free. Look for the kernel’s “Out of memory: Killed process” line.',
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
    title: 'JavaScript heap out of memory: how to fix it in Node.js',
    summary:
      'Node.js hit its heap limit. How to see your current limit, raise it on Windows, macOS, Docker and CI, fix Next.js, Angular and Jest runs, and find a leak.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-28',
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
      {
        question: 'What is the default heap size in Node.js?',
        answer:
          'Node.js picks it from the memory it can see. Node.js 24 used 259 MB in apps with 256 and 512 MB of memory, 540 MB with 1 GB and 1092 MB with 2 GB. Node.js 26 on a 36 GB Mac printed 4192 MB. Read yours from heap_size_limit in v8.getHeapStatistics().',
      },
      {
        question: 'Why does --max-old-space-size have no effect?',
        answer:
          'The number may be no higher than the limit you already have, or a second value in the npm script wins over NODE_OPTIONS. If the process ends with Killed or 137, the machine or container ran out of memory instead.',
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
    updatedOn: '2026-12-24',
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
    title: 'ERR_NAME_NOT_RESOLVED: why the site can’t be found, and the fix',
    summary:
      'ERR_NAME_NOT_RESOLVED means the browser got no IP address for the site’s name. DNS steps for Windows, Mac and phones, and what each dig result means for owners.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_NAME_NOT_RESOLVED mean?',
        answer:
          'The browser asked DNS for the site’s IP address and didn’t get one, so it never tried to connect.',
      },
      {
        question: 'How do I fix ERR_NAME_NOT_RESOLVED?',
        answer:
          'Check the spelling, restart the router, turn off the VPN and ad blocker, clear the DNS caches, then switch to a DNS server such as 1.1.1.1 or 8.8.8.8. If the site fails on every network, only its owner can fix it.',
      },
      {
        question: 'How do I clear my DNS in Chrome?',
        answer:
          'Open chrome://net-internals/#dns and click “Clear host cache”. Then clear the system’s cache: ipconfig /flushdns on Windows, or sudo dscacheutil -flushcache followed by sudo killall -HUP mDNSResponder on macOS.',
      },
      {
        question: 'Why is my DNS name not resolving?',
        answer:
          'Run dig on it. NXDOMAIN means the record is missing or the domain isn’t delegated, NOERROR with no answer means the name has no address record, and SERVFAIL points at broken name servers or DNSSEC.',
      },
      {
        question: 'How long until a new DNS record works?',
        answer:
          'It can work at once, unless someone looked the name up before you created it. Resolvers then remember that it didn’t exist for the time set in the zone’s SOA record. For unregistered .com names that is 15 minutes.',
      },
      {
        question: 'Can a VPN or ad blocker cause ERR_NAME_NOT_RESOLVED?',
        answer:
          'Yes. VPNs, ad blockers and filtering DNS services can block a site by refusing to give its address. Turn them off and retry.',
      },
    ],
  },
  {
    slug: 'err-connection-timed-out',
    title: 'ERR_CONNECTION_TIMED_OUT: what it means and how to fix it',
    summary:
      'ERR_CONNECTION_TIMED_OUT means nothing answered your browser. Find out if it’s your network, a firewall or DNS, and fix it as a visitor or a site owner.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_CONNECTION_TIMED_OUT mean?',
        answer:
          'Your browser tried to connect to the site and got no answer at all before it gave up. The server is down, a firewall drops the traffic, or the address is wrong.',
      },
      {
        question: 'How do I fix ERR_CONNECTION_TIMED_OUT?',
        answer:
          'Open the site on your phone with Wi-Fi off. If it loads there, restart the router, turn off the VPN and clear the DNS cache. If it fails there too, only the site’s owner can fix it.',
      },
      {
        question: 'What does “took too long to respond” mean in Chrome?',
        answer:
          'It is Chrome’s wording for the same error. The server never answered the connection request, so waiting longer or clearing cookies rarely helps.',
      },
      {
        question: 'How long does Chrome wait before it times out?',
        answer:
          'The operating system decides. In our test on December 24, 2026, Chrome 159 on a Mac waited 75 seconds, not the 30 seconds many guides state.',
      },
      {
        question: 'What is the difference between timed out and refused?',
        answer:
          'A refusal is an answer: a machine said no at once. A timeout means nothing answered, usually because a firewall drops the packets or the address is wrong.',
      },
      {
        question: 'Does a slow website cause ERR_CONNECTION_TIMED_OUT?',
        answer:
          'No. Once the server accepts the connection, Chrome keeps waiting. A slow app usually ends in a 504 from a proxy or a Cloudflare 522 instead.',
      },
    ],
  },
  {
    slug: 'err-connection-reset',
    title: 'ERR_CONNECTION_RESET: causes and how to fix it',
    summary:
      'ERR_CONNECTION_RESET means the connection opened and was then cut. Find out who cut it: your VPN, antivirus or network, or the site’s app, proxy or firewall.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_CONNECTION_RESET mean?',
        answer:
          'Your browser reached the server and the connection opened. Then the server, or something between you and it, cut the connection with a TCP reset.',
      },
      {
        question: 'How do I fix the ERR_CONNECTION_RESET error?',
        answer:
          'Open the site on your phone with Wi-Fi off. If it loads there, turn off the VPN, the proxy and the antivirus web scanning one at a time, then restart the router. If it fails there too, the site’s owner has to fix it.',
      },
      {
        question: 'How do I fix ERR_CONNECTION_RESET in Chrome on Android?',
        answer:
          'Switch between Wi-Fi and mobile data. If only one fails, the problem is that network. Then turn off the VPN and Private DNS, and restart the phone.',
      },
      {
        question: 'What does Firefox show for a connection reset?',
        answer:
          'It says “The connection was reset”. Firefox 155 shows the same page when a server closes the connection without an answer, which Chrome calls ERR_EMPTY_RESPONSE.',
      },
      {
        question: 'Can a crashed server cause ERR_CONNECTION_RESET?',
        answer:
          'Sometimes. Linux sends a reset if the program closes while the visitor’s data is still unread. After a plain crash, Chrome often tries again and shows ERR_CONNECTION_REFUSED. Behind nginx or a load balancer, visitors see a 502.',
      },
      {
        question: 'Is ERR_CONNECTION_RESET the same as ECONNRESET?',
        answer:
          'It is the same TCP event. The browser calls it ERR_CONNECTION_RESET, and Node.js and other server code call it ECONNRESET.',
      },
    ],
  },
  {
    slug: 'err-connection-closed',
    title: 'ERR_CONNECTION_CLOSED: what it means and how to fix it',
    summary:
      'ERR_CONNECTION_CLOSED: something closed the connection before the page arrived. Fixes for visitors on Windows, Mac and phones, and four causes for site owners.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does the “err_connection_closed” error mean?',
        answer:
          'The browser reached the site’s address, but the server, or something between you and it, closed the connection before any page arrived. It usually happens while HTTPS is being set up.',
      },
      {
        question: 'How do I fix err_connection_closed?',
        answer:
          'Reload, then try the site on your phone with Wi-Fi off. If it opens there, turn off your VPN, HTTPS-scanning antivirus and extensions, then restart the router. If it fails there too, only the site’s owner can fix it.',
      },
      {
        question: 'Why does err_connection_closed keep happening?',
        answer:
          'On many sites, a VPN, proxy, antivirus or filter on your side is closing connections. On one site only, its server closes them, often because it has no certificate for that name.',
      },
      {
        question: 'How is it different from ERR_CONNECTION_RESET?',
        answer:
          'A reset is an abrupt end to the connection (a TCP RST). ERR_CONNECTION_CLOSED is an orderly close that came too early.',
      },
      {
        question: 'Can a slow server or a proxy timeout cause ERR_CONNECTION_CLOSED?',
        answer:
          'Usually not. In our test, a proxy that gave up waiting for the app sent a 504 Gateway Timeout page, which is a different error.',
      },
      {
        question: 'Can antivirus cause ERR_CONNECTION_CLOSED?',
        answer:
          'Yes. Antivirus that scans HTTPS, work proxies and network filters can close connections they block. Pause them one at a time to test.',
      },
    ],
  },
  {
    slug: 'err-empty-response',
    title: 'ERR_EMPTY_RESPONSE: what it means and how to fix it',
    summary:
      '“This page isn’t working. It didn’t send any data.” How to tell whether it’s you or the site, and seven server mistakes that cause it, tested with curl.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_EMPTY_RESPONSE mean?',
        answer:
          'The server accepted the connection, then closed it without sending any data, not even a status code. Chrome shows it as “didn’t send any data”.',
      },
      {
        question: 'How do I fix ERR_EMPTY_RESPONSE?',
        answer:
          'As a visitor, reload, try a private window, turn off your VPN and try another network. If only that site fails everywhere, its owner has to fix it. On your own server, look for a crash at that moment.',
      },
      {
        question: 'What causes ERR_EMPTY_RESPONSE most often?',
        answer:
          'A server process that crashed or was killed while handling the request, for example by an uncaught error in Node.js or by running out of memory.',
      },
      {
        question: 'Why do I get ERR_EMPTY_RESPONSE on localhost?',
        answer:
          'Usually the app crashed on that request, you used http:// on an HTTPS port, or the app in a Docker container listens on 127.0.0.1 instead of 0.0.0.0.',
      },
      {
        question: 'Can cookies cause ERR_EMPTY_RESPONSE?',
        answer:
          'Yes, on some servers. If the page works in a private window, clear that site’s cookies. Many servers answer 400 or 431 instead when cookies are too large.',
      },
      {
        question: 'What does curl show for ERR_EMPTY_RESPONSE?',
        answer:
          '“Empty reply from server”, with exit code 52. Exit code 56 is a reset connection, and 7 means nothing accepted the connection.',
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
      'ERR_SSL_VERSION_OR_CIPHER_MISMATCH means the site and Chrome share no TLS setting. Often the server has no certificate for the name. Test it and fix it.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_SSL_VERSION_OR_CIPHER_MISMATCH mean?',
        answer:
          'The browser and the server could not agree on a TLS version and cipher, or the server had no certificate it could use for the name.',
      },
      {
        question: 'How do I fix ERR_SSL_VERSION_OR_CIPHER_MISMATCH?',
        answer:
          'If you own the site, check that a certificate for this exact name is active, then turn on TLS 1.2 and 1.3. As a visitor, try the address with or without www and update an old browser. Only the owner can fix the rest.',
      },
      {
        question: 'How can I ignore ERR_SSL_VERSION_OR_CIPHER_MISMATCH?',
        answer:
          'You can’t. Chrome has no “Proceed” link for this error, because no encrypted connection exists that it could continue with.',
      },
      {
        question: 'How do I fix the “unsupported protocol” error in Chrome?',
        answer:
          'It is the same error. Chrome prints “The client and server don’t support a common SSL protocol version or cipher suite” under it. Check the certificate first, then the TLS versions.',
      },
      {
        question: 'Why does Cloudflare show ERR_SSL_VERSION_OR_CIPHER_MISMATCH?',
        answer:
          'Cloudflare has no active certificate for the name yet. The usual reasons are a new domain whose certificate is pending, or a name two levels deep, such as api.staging.example.com, which the free certificate doesn’t cover.',
      },
      {
        question: 'What does Firefox show instead?',
        answer:
          'SSL_ERROR_NO_CYPHER_OVERLAP when no cipher or certificate fits, and SSL_ERROR_PROTOCOL_VERSION_ALERT when the server is limited to TLS 1.0 or 1.1.',
      },
    ],
  },
  {
    slug: 'err-cert-authority-invalid',
    title: 'NET::ERR_CERT_AUTHORITY_INVALID: causes and how to fix it',
    summary:
      'NET::ERR_CERT_AUTHORITY_INVALID means Chrome doesn’t trust the certificate’s signer. How visitors, site owners and localhost users fix it, with test results.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does ERR_CERT_AUTHORITY_INVALID mean?',
        answer:
          'The site’s certificate wasn’t signed by an authority that the browser trusts, so the browser can’t confirm that the site is the real one.',
      },
      {
        question: 'How do I fix ERR_CERT_AUTHORITY_INVALID in Chrome?',
        answer:
          'On one site, only its owner can fix the certificate. On many sites, sign in to the Wi-Fi network, pause HTTPS scanning in your antivirus, turn off the VPN and update your system.',
      },
      {
        question: 'Is ERR_CERT_AUTHORITY_INVALID a security risk?',
        answer:
          'It can be. It may be a setup mistake, or someone may be intercepting the connection, and Chrome can’t tell which. Don’t type a password or card number on a public site that shows it.',
      },
      {
        question: 'Why does the site work in my browser but fail in curl, Node.js or Python?',
        answer:
          'The server probably doesn’t send its intermediate certificate. In our test, Chrome opened such a site while Node.js and Python refused it. Configure the server with the full chain file, often fullchain.pem.',
      },
      {
        question: 'Can a wrong clock cause ERR_CERT_AUTHORITY_INVALID?',
        answer:
          'That is not the likely cause. A wrong clock on a site with a good certificate gives NET::ERR_CERT_DATE_INVALID.',
      },
      {
        question: 'Why does a Let’s Encrypt certificate give ERR_CERT_AUTHORITY_INVALID?',
        answer:
          'Usually it is a staging certificate, whose issuer name contains (STAGING), or the server isn’t sending the intermediate certificate.',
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
    title: 'Cloudflare error 1016 (Origin DNS error): how to fix it',
    summary:
      'Cloudflare can’t find your origin’s address. Check the record’s target with dig, then fix the CNAME, tunnel, Worker or custom domain behind error 1016.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-25',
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
      {
        question: 'Does a stopped Cloudflare Tunnel cause error 1016?',
        answer:
          'It can. Cloudflare’s tunnel documentation says visitors see 1016 when a tunnel stops, and its error pages list 1033 for a tunnel that isn’t connected. Start cloudflared and run it as a service.',
      },
      {
        question: 'Is Cloudflare blocking me when I see error 1016?',
        answer:
          'No. Cloudflare couldn’t find the site’s server because of a DNS problem on the owner’s side. Nothing on your device causes it.',
      },
    ],
  },
  {
    slug: 'cloudflare-error-524',
    title: 'Cloudflare error 524: a timeout occurred, and how to fix it',
    summary:
      'Error 524 means the server took more than 125 seconds to answer Cloudflare. How to find the slow request, answer with 202 and poll, or stream, with code.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does error 524 mean?',
        answer:
          'Cloudflare reached the website’s server, but the server did not start its answer within 125 seconds. The connection worked; the request was too slow.',
      },
      {
        question: 'How do I fix error 524?',
        answer:
          'On your own site, find the slow request. Then make it faster, answer 202 at once and finish the work in the background, or start sending the response early. A visitor can only wait and try again later.',
      },
      {
        question: 'Is the Cloudflare 524 timeout 100, 120 or 125 seconds?',
        answer:
          '125 seconds by default, according to Cloudflare’s documentation in December 2026. Enterprise plans can raise it to 6,000 seconds. Many older guides say 100.',
      },
      {
        question: 'Does raising the timeout in nginx fix a 524?',
        answer:
          'No. It is Cloudflare that stops waiting, whatever your own server allows. Raising nginx’s timeout only helps if nginx gave up first, which shows as a 504.',
      },
      {
        question: 'What is error code 524 in Roblox?',
        answer:
          'Something else with the same number: you are not authorized to join that experience. It has nothing to do with Cloudflare or your connection.',
      },
      {
        question: 'What is the difference between 522 and 524?',
        answer:
          'A 522 means Cloudflare could not open a connection to the server. A 524 means the connection opened but the answer took too long.',
      },
    ],
  },
  {
    slug: 'context-deadline-exceeded',
    title: 'context deadline exceeded: Docker, Kubernetes and Go fixes',
    summary:
      'A Go program ran out of time. What was slow and how to fix it in docker pull, Helm, readiness probes, Prometheus, Temporal and your own Go code.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-28',
    faq: [
      {
        question:
          'Why does the first call fail with context deadline exceeded and the next one work?',
        answer:
          'The service was asleep or still starting. In our test a 100 ms limit failed three first calls out of three, and each second call worked in about 40 ms. Give the first call a longer limit.',
      },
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
          'Log the steps with net/http/httptrace. If the request was written and no byte came back, the other server is slow. If dialing started and never finished, the network or a firewall drops the packets. If the call failed long before its own limit, the parent context was used up.',
      },
      {
        question: 'Why do kubectl, Docker or Terraform show context deadline exceeded?',
        answer:
          'They are written in Go, so a network call that runs out of time reports the same error. Check connectivity to the API or registry they call.',
      },
      {
        question: 'How do I fix context deadline exceeded in docker pull?',
        answer:
          'Call https://registry-1.docker.io/v2/ with curl from the machine the Docker daemon runs on. A 401 means the registry is reachable; then set the proxy for the daemon in daemon.json, because it ignores your shell’s settings.',
      },
      {
        question: 'Why does Helm say context deadline exceeded?',
        answer:
          'Helm waited until its --timeout, 5 minutes by default, and a hook or pod still wasn’t ready. Check kubectl get events for the pod that failed, fix it, and raise --timeout only if it is just slow.',
      },
      {
        question: 'Why does Prometheus show context deadline exceeded for a target?',
        answer:
          'The scrape took longer than scrape_timeout, 10 seconds by default. Time the metrics page with curl from the Prometheus machine, then make the page smaller or raise the timeout for that job.',
      },
    ],
  },
  {
    slug: 'etimedout',
    title: 'ETIMEDOUT in Node.js, npm and Postman: causes and fixes',
    summary:
      'ETIMEDOUT means a connection got no answer in time: a firewall dropping traffic, a blocked port or a wrong address. Fixes for Node.js, Lambda, npm and Postman.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-25',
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
      {
        question: 'How do I fix npm ETIMEDOUT?',
        answer:
          'Run npm ping, then check npm config get registry, proxy and https-proxy. A proxy setting left over from another network is a common cause; delete it with npm config delete proxy.',
      },
      {
        question: 'Why does my AWS Lambda function time out with ETIMEDOUT?',
        answer:
          'A function attached to a VPC has no internet access until its private subnets route to a NAT gateway. Also check that its security group allows the outbound port.',
      },
      {
        question: 'Should I retry after ETIMEDOUT?',
        answer:
          'Yes, a few times with a growing wait, if the timeouts come and go. Retry only requests that are safe to repeat, because a timeout while waiting for a response doesn’t tell you whether the server did the work.',
      },
    ],
  },
  {
    slug: 'getaddrinfo-enotfound',
    title: 'getaddrinfo ENOTFOUND: what it means and how to fix it',
    summary:
      'getaddrinfo ENOTFOUND means Node.js found no address for a hostname. The name in the message shows why: undefined, a URL, a Docker name or a bad password.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'What does getaddrinfo ENOTFOUND mean?',
        answer:
          'Node.js asked the operating system for the IP address of the hostname in the message and got none, so it never reached the server.',
      },
      {
        question: 'How do I fix getaddrinfo ENOTFOUND?',
        answer:
          'Read the name at the end of the message. If it is undefined, set the variable. If it contains https:// or a port, remove them. If it looks right, test it with nslookup on the same machine.',
      },
      {
        question: 'Why does the error say getaddrinfo ENOTFOUND undefined?',
        answer:
          'The hostname came from an environment variable that is not set where the code runs, and JavaScript turned undefined into text.',
      },
      {
        question: 'Why do I get ECONNREFUSED instead of ENOTFOUND after I deploy?',
        answer:
          'Some hosts run their own name server that answers short names such as undefined or db with an internal address. The lookup then works and the connection is refused. Print the hostname your app uses before you check the database.',
      },
      {
        question: 'Why do I get getaddrinfo ENOTFOUND {{baseUrl}} in Postman?',
        answer:
          'The variable wasn’t filled in. Select the environment that defines it, check its spelling and save its value.',
      },
      {
        question: 'What is getaddrinfo?',
        answer:
          'It is the operating system function that turns a hostname into IP addresses. Node.js calls it through dns.lookup() for http, fetch and most database drivers.',
      },
      {
        question: 'What is the difference between ENOTFOUND and EAI_AGAIN?',
        answer:
          'ENOTFOUND means the name has no address, so a retry won’t help. EAI_AGAIN means the DNS server didn’t give an answer in time, so a retry may work.',
      },
    ],
  },
  {
    slug: 'modulenotfounderror-no-module-named',
    title: 'ModuleNotFoundError: No module named: how to fix it in Python',
    summary:
      'ModuleNotFoundError: No module named means your Python can’t find the package. Fix it when pip says it is installed, for local files, Docker, tkinter and cv2.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'What does ModuleNotFoundError: No module named mean?',
        answer:
          'The Python that runs your code searched every folder on its list and did not find the module. Most often the package is not installed for that Python.',
      },
      {
        question: 'Why do I get No module named when the package is installed?',
        answer:
          'pip installed it for another Python or another virtual environment. Install it with python -m pip install, using the same python command that runs the code.',
      },
      {
        question: 'How do I fix No module named cv2?',
        answer:
          'Run python -m pip install opencv-python. The import name and the pip name are different. The same is true for yaml (PyYAML), PIL (Pillow) and sklearn (scikit-learn).',
      },
      {
        question: 'How do I fix No module named tkinter?',
        answer:
          'tkinter comes with Python, so pip can’t install it. On Debian or Ubuntu run sudo apt install python3-tk. With Homebrew install python-tk for your Python version.',
      },
      {
        question: 'Why can’t Python find my own file or folder?',
        answer:
          'Python searches the folder of the script you start, not the folder you are in. Start the program from the project’s main folder with python -m app.main in place of python app/main.py.',
      },
      {
        question: 'Why does it work locally but fail in Docker or after a deploy?',
        answer:
          'The package is on your machine but not in requirements.txt or pyproject.toml. The build still succeeds, because pip never runs your code, so the error appears in the app’s log when it starts. Install the file into an empty virtual environment to see it before you deploy.',
      },
      {
        question: 'What does “is not a package” mean?',
        answer:
          'A file in your project has the same name as the library, so Python loaded your file. Rename it.',
      },
    ],
  },
  {
    slug: 'exec-format-error',
    title: 'exec format error in Docker and Linux: causes and fixes',
    summary:
      'exec format error means the file isn’t built for this machine: an arm64 image on an amd64 server, a script without a shebang, or a broken download.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-28',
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
      {
        question: 'Why does my script run in the terminal but fail in Docker?',
        answer:
          'It has no shebang. A shell falls back to reading such a script itself, but Docker, systemd, Python and Node.js start the file directly and get exec format error. Put #!/bin/sh on the first line.',
      },
      {
        question: 'Why does docker image inspect say amd64 when I still get exec format error?',
        answer:
          'The label describes the image, not the files in it. An arm64 program copied into an amd64 image builds without a warning and fails when it starts. Run file on the program itself.',
      },
      {
        question: 'How do I fix exec format error in AWS Lambda?',
        answer:
          'Build the image for the function’s architecture, with --platform linux/amd64 for x86_64 or linux/arm64 for arm64, or change the function’s architecture setting to match the image.',
      },
    ],
  },
  {
    slug: 'subprocess-exited-with-error',
    title: 'error: subprocess-exited-with-error: how to fix it in pip',
    summary:
      'pip tried to build a package from source and failed. How to find the real error, 12 messages with their fixes, and what to install on Linux, Windows and Mac.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does error: subprocess-exited-with-error mean?',
        answer:
          'pip had to build a package from source because no ready-made wheel fits your Python or system, and the build failed. The real cause is in the output above the error.',
      },
      {
        question: 'How do I fix subprocess-exited-with-error?',
        answer:
          'Read the lines between “lines of output” and “end of output”. Then check the package name, try its newest version or an older Python, and install a compiler only if that does not help.',
      },
      {
        question: 'How do I fix pg_config executable not found?',
        answer:
          'psycopg2 needs PostgreSQL client files to build. Install psycopg[binary] or psycopg2-binary instead, or install libpq-dev.',
      },
      {
        question: 'How do I fix “Microsoft Visual C++ 14.0 or greater is required”?',
        answer:
          'Install the Microsoft C++ Build Tools and tick “Desktop development with C++”. Often a newer version of the package or a slightly older Python has a ready-made wheel and needs no compiler.',
      },
      {
        question: 'Does upgrading pip and setuptools fix it?',
        answer:
          'Rarely. A very old pip may not recognize newer wheels, but pip builds each package in its own environment, so your setuptools is not the one it uses.',
      },
      {
        question: 'Why does pip install fail on a new Python version?',
        answer:
          'An old pin, such as pandas 1.3.5, has no wheel for the newer Python and its source no longer builds. Raise the pin or use the Python version it supports.',
      },
    ],
  },
  {
    slug: 'externally-managed-environment',
    title: 'error: externally-managed-environment: how to fix pip install',
    summary:
      'pip refuses to install into a Python that your system or Homebrew manages. The fix for projects, tools, Docker and Jupyter: a venv, pipx or uv.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does error: externally-managed-environment mean?',
        answer:
          'Your operating system or Homebrew manages that Python, so pip refuses to install packages into it. Debian 12, Ubuntu 23.04 and later, and Homebrew mark their Python this way under PEP 668.',
      },
      {
        question: 'How do I fix externally-managed-environment?',
        answer:
          'Create a virtual environment with python3 -m venv .venv, activate it with source .venv/bin/activate, and install there. Use pipx for command-line tools and apt for packages that system scripts need.',
      },
      {
        question: 'How do I activate my venv again?',
        answer:
          'Go to the project folder and run source .venv/bin/activate in each new terminal. On Windows it is .venv\\Scripts\\activate. Scripts can skip it and call .venv/bin/python directly.',
      },
      {
        question: 'Is --break-system-packages safe?',
        answer:
          'Only in a throwaway container where nothing else uses that Python. On a real machine it can break tools that your system or Homebrew relies on.',
      },
      {
        question: 'Is pip still used, or is uv better?',
        answer:
          'Both. pip comes with Python and works everywhere. uv is faster, creates the environment for you and installs Python versions, but it is a separate tool to install.',
      },
      {
        question: 'How do I fix it in a Dockerfile?',
        answer:
          'Start from an official python:3.x-slim image, whose Python is not marked as managed, or create a venv in the image and put its bin directory first on PATH.',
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
      'Go, Docker, kubectl and GitLab Runner print this if they don’t trust the CA that signed a certificate. How to find the missing CA and where each tool needs it.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-25',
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
      {
        question: 'How do I fix it for Kubernetes image pulls?',
        answer:
          'Put the registry’s CA on every node in /etc/containerd/certs.d/<registry>/ and name it in that folder’s hosts.toml. An imagePullSecret doesn’t change which CAs the node trusts.',
      },
      {
        question: 'How do I fix it in GitLab Runner?',
        answer:
          'Save your GitLab server’s CA as /etc/gitlab-runner/certs/<hostname>.crt, or set tls-ca-file in config.toml. Jobs that run git or curl inside an image need the CA installed there too.',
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
      'WebSocket connection failed? Chrome’s console gives the reason: a proxy without upgrade headers, a wrong path, ws:// on HTTPS, a refused origin or a timeout.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does WebSocket connection failed mean?',
        answer:
          'The browser asked to open a WebSocket and the server did not answer with 101 Switching Protocols. JavaScript only sees close code 1006, but Chrome’s console shows the reason.',
      },
      {
        question: 'How do I fix a WebSocket error?',
        answer:
          'Read the text after “failed” in Chrome’s console. Unexpected response code: 200 means a proxy dropped the upgrade headers, 404 a wrong path, 403 a refused origin and 502 an app that isn’t running.',
      },
      {
        question: 'Why does nginx break WebSockets?',
        answer:
          'nginx removes the Upgrade and Connection headers unless you set them with proxy_set_header. Without them the app sees a normal request and answers 200 or 404.',
      },
      {
        question: 'What does WebSocket close code 1006 mean?',
        answer:
          'The connection ended without a goodbye: it never opened, or an idle timeout, a crash or the network cut it. Browsers report it; a server can’t send it.',
      },
      {
        question: 'Why does my WebSocket disconnect after 60 seconds?',
        answer:
          'A proxy closed it because it was quiet. nginx does that after 60 seconds by default. Send a small message every 30 seconds and reconnect when it closes.',
      },
      {
        question: 'Why would my network block WebSockets?',
        answer:
          'Some company and school filters, VPNs and antivirus programs break the upgrade request. Try your phone’s hotspot: if it works there, ask the network’s administrator to allow it.',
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
    title: 'Gunicorn workers: how many to run, threads, Docker and Kubernetes',
    summary:
      'How many Gunicorn workers to run: a table by CPU cores, the memory check, when to use threads, and why cpu_count() is wrong in Docker and Kubernetes.',
    publishedOn: '2026-12-18',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'How many workers does Gunicorn start by default?',
        answer:
          'One sync worker, unless the WEB_CONCURRENCY environment variable is set. A sync worker serves one request at a time.',
      },
      {
        question: 'How many Gunicorn workers should I use?',
        answer:
          'Start from (2 × CPU cores) + 1, then make sure workers × memory per worker fits in RAM with headroom. For apps that wait on a database or an API, use fewer workers with --threads.',
      },
      {
        question: 'How many Gunicorn workers should I run in Docker?',
        answer:
          'Set a fixed number that matches the container’s CPU limit, such as WEB_CONCURRENCY=2 with 4 threads for one CPU. Don’t compute it from cpu_count(), which can return every core of the host.',
      },
      {
        question: 'Should I use workers or threads in Gunicorn?',
        answer:
          'Threads for code that waits on a database or another service, because they share memory. Workers for code that uses the CPU. Two workers with four threads served eight one-second requests in 1.0 second in our test, as fast as eight workers.',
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
    slug: 'change-ai-prompt-without-redeploying',
    title: 'How do I change an AI prompt without redeploying?',
    summary:
      'Keep the prompt outside the code, give each change a version, and promote it with one command. Tested: push, go live and roll back in five seconds.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can I change an AI prompt without a new release?',
        answer:
          'Yes. Store the prompt under a name with versions, and let the app ask for it by name. The next call after you promote a version uses the new text.',
      },
      {
        question: 'Should prompts be in Git?',
        answer:
          'Keep the prompt file in Git, so that people can review it. What you avoid is a build and a release of the app for each change of a sentence.',
      },
      {
        question: 'How do I test a new prompt on real users?',
        answer:
          "Give the new version a share of the calls, such as 10%, and compare errors, speed and cost. Read some answers yourself, because numbers don't show a wrong answer.",
      },
      {
        question: 'What happens if a prompt needs a new variable?',
        answer:
          'Release the app that sends the variable first, then promote the prompt. On Gregale a call with a missing variable gets a 400 error before the model is called.',
      },
    ],
  },
  {
    slug: 'try-new-ai-model-on-10-percent-of-traffic',
    title: 'How do I try a new AI model on 10% of traffic?',
    summary:
      'Put both models behind one address, send one call in ten to the new one, and compare errors, speed and cost. Includes a trial that stopped itself.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I A/B test two LLMs in production?',
        answer:
          'Put both behind one route and give the new model a small share of the calls. Compare errors, time to the first byte and cost per call, and read answers from both.',
      },
      {
        question: 'How many calls do I need to compare two models?',
        answer:
          'For errors and speed, start with at least 50 calls on the new model. For the quality of answers, read about twenty from each on the same day.',
      },
      {
        question: 'What happens to users if the new model fails?',
        answer:
          'On a Gregale route the call goes to the first model instead. In our test all 25 trial calls failed, and the app still got an answer to all 200 requests.',
      },
      {
        question: 'Can one conversation get answers from both models?',
        answer:
          'Yes, because the share is per call. For a chat product, choose the model once per conversation in your code.',
      },
    ],
  },
  {
    slug: 'give-reporting-tool-read-only-access-postgres',
    title: 'How do I give a reporting tool read-only access to Postgres?',
    summary:
      'Create a login that can only read, hide private columns behind a view, and set a time limit. With SQL for any Postgres and what we could still see.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I create a read-only user in Postgres?',
        answer:
          "Create a role with LOGIN and grant it pg_read_all_data, which comes with Postgres 14 and later. It can read all tables, including new ones, and can't write.",
      },
      {
        question: 'Can a read-only user see private columns?',
        answer:
          'Yes, all of them. Grant access to a view with only the needed columns, or copy the report into its own database if the data must stay hidden.',
      },
      {
        question: 'Can a read-only query slow down my database?',
        answer:
          'Yes. A large report can run for a long time. Set statement_timeout for the tool, limit it to a few connections, and refresh dashboards less often.',
      },
      {
        question: 'Why did my dashboard break after a migration?',
        answer:
          'GRANT SELECT ON ALL TABLES covers only the tables that exist at that moment. Use pg_read_all_data or set default privileges, so new tables are included.',
      },
    ],
  },
  {
    slug: 'why-postgres-never-scales-to-zero',
    title: 'Why does my Postgres never scale to zero?',
    summary:
      'Something connects more often than the idle time: a cron job, a pool, a health check or an open tool. How to find out which one, and what to change.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'What keeps a serverless Postgres awake?',
        answer:
          'Usually a cron job, a connection pool that never closes, a health check that runs a query, a dashboard that refreshes, or a database tool on a laptop.',
      },
      {
        question: 'Does an open connection stop a database from pausing?',
        answer:
          "On some hosts, yes. AWS says that an Aurora instance with an open user connection doesn't pause, even if the connection runs no query.",
      },
      {
        question: 'How much does a cron job every five minutes cost?',
        answer:
          'With an idle time of two minutes, the database is awake about 40% of the time, or 290 hours a month. Every 15 minutes it is about 13%.',
      },
      {
        question: 'Should I make the idle time shorter?',
        answer:
          "Only with rare traffic. It doesn't help against a query every minute, and the first query after each sleep has to wait for the start.",
      },
    ],
  },
  {
    slug: 'rotate-postgres-password-without-downtime',
    title: 'How do I rotate a Postgres password without downtime?',
    summary:
      'Let the old and the new login work together, move every app, then switch the old one off. The SQL for any Postgres, and a run with no failed request.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Does changing a Postgres password close open connections?',
        answer:
          'No. They stay open, and new connections with the old password fail. That is why problems start some minutes after the change.',
      },
      {
        question: 'Can a Postgres role have two passwords?',
        answer:
          'No, Postgres stores one for each role. For a change without downtime, create a second login with the same rights and move the apps to it.',
      },
      {
        question: 'What do I do if a database password has leaked?',
        answer:
          "Change it at once, end the open connections of that login with pg_terminate_backend, and look for logins and queries that you don't know.",
      },
      {
        question: 'How often should I rotate database passwords?',
        answer:
          'At least when someone with access leaves or a password may have leaked. A fixed date helps you to practice, so that it works on the day you need it.',
      },
    ],
  },
  {
    slug: 'recover-deleted-postgres-database',
    title: 'How do I recover a deleted Postgres database?',
    summary:
      'What five hosts keep after a delete, what to do in the first ten minutes, and a tested recovery with every row counted before and after.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can I restore a Postgres database after I deleted it?',
        answer:
          'It depends on the host. Gregale keeps it for seven days and RDS keeps a final snapshot if you chose one. Render and Supabase keep nothing.',
      },
      {
        question: 'Do daily backups survive when I delete the database?',
        answer:
          "On several hosts they don't, because the backups belong to the database. Keep one copy with another provider.",
      },
      {
        question: 'What should I do first after deleting the wrong database?',
        answer:
          "Stop, don't create a new one with the same name, look for backups and snapshots, and write to support at once. Then collect other copies.",
      },
      {
        question: 'How do I get back a deleted table instead of a database?',
        answer:
          'Use point-in-time restore. Make a copy from a moment before the mistake and take the missing rows from it.',
      },
    ],
  },
  {
    slug: 'serve-images-without-running-your-app',
    title: 'How do I serve images without running my app?',
    summary:
      "Serve them from a storage bucket on your app's own address. In our test the app slept through 20 picture requests. Caching, uploads and limits.",
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can images load while my app is asleep?',
        answer:
          'Yes, if they come from object storage and not from the app. In our test 20 picture requests were answered, and the app stayed asleep.',
      },
      {
        question: 'Why do my uploaded files disappear after a deploy?',
        answer:
          "They were written to the app's own disk, and a new release starts from a fresh image. Store uploads in object storage.",
      },
      {
        question: 'How do I update a cached image?',
        answer:
          "Give it a new name, such as logo.4f2a.png, and change the page. Build tools like Vite do this for you. A query such as ?v=2 doesn't work everywhere.",
      },
      {
        question: 'Is it safe to put user uploads in a public bucket?',
        answer:
          'Not for private files, and not for SVG or HTML, which can hold a script. Use a private bucket and give out links that end after some minutes.',
      },
    ],
  },
  {
    slug: 'how-much-memory-does-my-app-need',
    title: 'How much memory does my app need?',
    summary:
      'Measure rss under load, take the highest value and add a third. Our shop app had 512 MB and used 106. What to measure, and what running out looks like.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How much RAM does a Node.js API need?',
        answer:
          'A small one usually needs 100 to 200 MB. Our test shop with a Postgres driver used 105 MB at rest and 106 MB under load.',
      },
      {
        question: 'Should I look at rss or heapUsed?',
        answer:
          'At rss for the size, because the limit counts all memory. Use heapUsed to find a leak in your own JavaScript objects.',
      },
      {
        question: 'What happens when an app runs out of memory?',
        answer:
          'The system ends the process, often without a line in the log, and running requests get a 502. In a container the exit code is 137.',
      },
      {
        question: 'Does more memory fix a memory leak?',
        answer:
          'No, it only delays the crash. If rss goes up in every round of a load test and never comes down, look for a cache or list without a limit.',
      },
    ],
  },
  {
    slug: 'app-still-sees-old-environment-variable',
    title: 'Why does my app still see the old environment variable?',
    summary:
      'A process reads its variables once, at the start. Five possible reasons, how to tell them apart, and what each platform does after a change.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Do I have to restart my app after changing an environment variable?',
        answer:
          'Yes. A running process keeps the values from its start. Some platforms, such as Heroku, restart the app for you.',
      },
      {
        question: 'Why does NEXT_PUBLIC_ or VITE_ still show the old value?',
        answer:
          "These values are written into the JavaScript files during the build. A restart doesn't change them. Build and release again.",
      },
      {
        question: 'Why does docker compose restart not pick up my change?',
        answer:
          'It starts the same container again with the old values. Run docker compose up -d, which creates a new container.',
      },
      {
        question: 'How do I check a secret without printing it?',
        answer:
          'Print only its last two characters, or its length. Compare that with the value you expect, and remove the line afterwards.',
      },
    ],
  },
  {
    slug: 'add-deploy-button-to-github-readme',
    title: 'How do I add a deploy button to my GitHub README?',
    summary:
      'One line of Markdown, and a repository that starts anywhere. The links for four platforms, a weekly check, and what to fix before you add the button.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How does a deploy button work?',
        answer:
          "It is an image with a link. The link holds the address of your repository, and the platform builds a copy of the app in the visitor's account.",
      },
      {
        question: 'What does my repository need for a deploy button?',
        answer:
          'It must read the port from PORT, start without your own settings, and have a lockfile. Render also needs a render.yaml and Heroku an app.json.',
      },
      {
        question: 'Can the button point to a fixed version?',
        answer:
          "Yes. On Gregale add &ref=v1.0.0 with a branch, a tag or a commit. Then a broken main branch doesn't break the button.",
      },
      {
        question: 'Does a deploy button work with a private repository?',
        answer:
          "Not on Gregale. Its button works for public repositories on GitHub. A visitor couldn't read a private one anyway.",
      },
    ],
  },
  {
    slug: 'call-one-serverless-function-from-another',
    title: 'How do I call one serverless function from another?',
    summary:
      "Use the platform's own client and decide between wait and send. Includes a project with three functions, input checks and measured times.",
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Is it bad to call a Lambda function from another one?',
        answer:
          'AWS advises against long chains that wait, because you pay for every waiting function. One short call for something you need now is fine.',
      },
      {
        question: 'Should I use the public URL to call my own function?',
        answer:
          "Better not. It is slower, and anyone can call the address. Use the platform's internal call and keep the second function private.",
      },
      {
        question: 'What is the difference between call and send?',
        answer:
          'A call waits for the answer. A send puts the work in line, returns at once and tries again after an error. Use send for emails, exports and images.',
      },
      {
        question: 'How fast is a call between two functions?',
        answer:
          'On Gregale we measured 6 to 19 ms when both were awake, and 283 ms when the second one had to wake first.',
      },
    ],
  },
  {
    slug: 'return-response-and-finish-work-in-background',
    title: 'How do I return a response and finish work in the background?',
    summary:
      'Hand the work to something that outlives the request and tries again. Three ways from simple to safe, with a tested example that failed twice first.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can I just not await a promise and return the response?',
        answer:
          'On many platforms the process is stopped after the answer, and the work stops with it. Use waitUntil for small things and a background request for the rest.',
      },
      {
        question: 'What happens if background work fails?',
        answer:
          'With waitUntil it is lost. A queue or an async request tries again. In our test a task that failed twice was done on the third try, after five seconds.',
      },
      {
        question: 'How do I stop background work from running twice?',
        answer:
          'Give each task an ID, save it when the work is done, and look it up first. Send the same idempotency key if the caller tries again.',
      },
      {
        question: 'How does the user know that the work is finished?',
        answer:
          'Save the state in your database and let the page ask for it, or send an email with a link. An email is best for work of more than a minute.',
      },
    ],
  },
  {
    slug: 'find-logs-for-one-failed-request',
    title: 'How do I find the logs for one failed request?',
    summary:
      'Give each request an ID, write it into every log line and show it on the error page. Then one search finds the route, the release and the reason.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'What is a request ID?',
        answer:
          'A unique text for one request. Your host or proxy often creates it and sends it in a header, such as x-request-id. It lets you find all log lines of that request.',
      },
      {
        question: 'Is it safe to show a request ID to users?',
        answer:
          "Yes. It says nothing about the user or your system. Don't show the error message or the stack trace, which can.",
      },
      {
        question: 'How do I add the request ID to every log line in Node.js?',
        answer:
          "Keep it in an AsyncLocalStorage for the time of the request, and let your logger read it. You don't have to pass it to each function.",
      },
      {
        question: 'How do I follow a request through several services?',
        answer:
          'Send the ID along in a header. The W3C standard for it is traceparent, and OpenTelemetry sets it for you.',
      },
    ],
  },
  {
    slug: 'see-what-changed-between-two-releases',
    title: 'How do I see what changed between two releases?',
    summary:
      'The Git diff shows only the code. Compare packages, settings and the database too. A real comparison, and what to do without a platform for it.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: "Why did my app break when the code didn't change?",
        answer:
          'Often a package inside a package, the base image, a setting or the database changed. Compare all of them, not only the Git diff.',
      },
      {
        question: 'Can two builds of the same commit be different?',
        answer:
          'Yes. A tag such as node:24 can point to another version some days later, and packages without a lockfile can move.',
      },
      {
        question: 'How do I compare settings without showing secrets?',
        answer:
          'Compare the names and a hash of each value. Gregale lists settings that were added, removed or changed by name and never shows a value.',
      },
      {
        question: 'Should I look for the reason or go back first?',
        answer: 'If users are affected, go back first. The comparison is still there in an hour.',
      },
    ],
  },
  {
    slug: 'send-production-errors-to-right-team',
    title: 'How do I send production errors to the right team?',
    summary:
      'Use the CODEOWNERS file that you already have. How to import it, why the stack trace matters, and which errors stay without an owner.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Can I use CODEOWNERS for error tracking?',
        answer:
          'Yes. Gregale Issues imports it with a command, and Sentry supports it on its Business and Enterprise plans. The file in the stack trace decides the owner.',
      },
      {
        question: 'Why do some errors have no owner?',
        answer:
          'They arrive without a stack trace, for example as a plain HTTP 500. Report the exception itself, or make a rule for the address.',
      },
      {
        question: 'Should errors go to a person or to a team?',
        answer:
          'To a team. People go on holiday and change jobs. Within the team, one person looks at new issues each day.',
      },
      {
        question: 'What do I do if my code is bundled?',
        answer:
          'Upload source maps with each release. Otherwise every error seems to come from the same file, such as dist/server.js.',
      },
    ],
  },
  {
    slug: 'add-search-to-postgres-without-elasticsearch',
    title: 'How do I add search to my app without Elasticsearch?',
    summary:
      'One column and one index give Postgres a real search. The SQL, a test with 20,002 products, a way to handle typos, and when to use a search engine.',
    publishedOn: '2026-12-23',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'Is Postgres full-text search good enough?',
        answer:
          'For a shop, a help center or a customer list, usually yes. It finds word forms and ranks results. Move on if search is the main part of your product.',
      },
      {
        question: 'Does Postgres search handle typos?',
        answer:
          'Not by itself. The pg_trgm extension does. In our test the typo bckpack found backpacks in 9.8 ms.',
      },
      {
        question: 'How fast is Postgres full-text search?',
        answer:
          'In our test with 20,002 products a search took 0.68 ms in the database with an index. The same search with LIKE took 8.05 ms.',
      },
      {
        question: 'How do I search while the user is typing?',
        answer:
          "Add :* to the last word to find beginnings, as in to_tsquery('english', 'backp:*'). Clean the input first, because to_tsquery fails on text it can't read.",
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
    updatedOn: '2027-01-02',
    faq: [
      {
        question: 'How do I pause code for days until someone approves?',
        answer:
          'Use a workflow engine that saves each step. The code waits for an event, the app goes to sleep, and the run continues when the answer arrives. On Gregale this is waitForEvent.',
      },
      {
        question: 'How do I avoid refunding a customer twice?',
        answer:
          'Send an idempotency key with the payment call, the same on every try. Stripe then returns the first result again and makes no second refund. Before you retry days later, look for an existing refund first, because Stripe only promises to keep a key for 24 hours.',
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
      'A team of four with production and staging: about $20 on Railway Pro, $65 on Render, $91 or more on Vercel, and $30 or $100 on Gregale.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-31',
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
      {
        question: 'Which hosting platforms do not charge per seat?',
        answer:
          'Netlify Pro, Render Pro, Railway Pro, Heroku Teams and Supabase have no per-seat fee. Neither does Fly.io, but its Developer plan stops at 3 users and the Team plan is $250 a month. Gregale charges per organization, not per seat.',
      },
    ],
  },
  {
    slug: 'queue-worker-cost-when-idle',
    title: 'What a queue worker costs when no jobs arrive',
    summary:
      'What an idle queue worker costs in CPU, memory and waiting time, measured on a laptop and on a live platform, and two ways to pay nothing while no jobs arrive.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-29',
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
      {
        question: 'Why does my LISTEN/NOTIFY worker pick up jobs late on a managed database?',
        answer:
          "The connection string probably goes through a pooler in transaction mode, which doesn't pass notifications on. In our test on December 29, 2026, three jobs waited 7, 16 and 29 seconds for the fallback check. Use a direct connection, or check the table every second or two.",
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
    updatedOn: '2026-12-25',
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
        question: 'What happens to a Lambda job that runs longer than 30 minutes?',
        answer:
          'It times out at 1,800 seconds, the maximum since November 19, 2026. With asynchronous invocation Lambda retries it twice by default, so a job that always needs longer bills 90 minutes and produces nothing.',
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
    title: 'Drizzle vs Prisma in production: Prisma 8, Drizzle 1.0, migrations',
    summary:
      'Drizzle vs Prisma on the same transaction and rename: SQL, install size, startup, migration safety, and what Prisma 8 and Drizzle 1.0 change.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Is Drizzle or Prisma better for production migrations?',
        answer:
          'Prisma has more guard rails: on a column rename it refused to run without a terminal and warned about data loss. Drizzle produced a clean RENAME COLUMN when asked in a terminal, but without one it exited 0 and wrote no migration.',
      },
      {
        question: 'Should I start a new project with Prisma 7 or Prisma 8?',
        answer:
          'On PostgreSQL, Prisma 8 saves you a later rewrite, because its query API and migration commands are new. It has been stable only since December 22, 2026. On other databases use Prisma 7, which is maintained until June 22, 2028.',
      },
      {
        question: 'Is Drizzle 1.0 ready for production?',
        answer:
          'It was a release candidate on December 25, 2026, and npm still installs 0.45. Stay on 0.45 in production until 1.0 is the default. The upgrade converts your migrations folder with drizzle-kit up.',
      },
      {
        question: 'Does Prisma or Drizzle run fewer SQL queries?',
        answer:
          "For a relation read, Drizzle ran one SELECT with a LATERAL json_agg join, and Prisma's include ran two SELECTs, one per table.",
      },
      {
        question: 'How big are Prisma and Drizzle in a production image?',
        answer:
          'In our test the runtime install was 75 MB for Prisma 7 (326 MB with the CLI for migrate deploy) and 17 MB for Drizzle, which can run migrations from drizzle-orm itself.',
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
    title: 'Prisma migrate deploy vs db push vs migrate dev (Prisma 7 and 8)',
    summary:
      'Use migrate deploy in production, migrate dev locally and db push for prototypes. Prisma 8 removed all three: see what replaces them and how to pin Prisma 7.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Can I use prisma db push in production?',
        answer:
          "Avoid it. It changes the schema without migration files or history, so there's nothing to review or replay, and with --accept-data-loss it drops columns and their data.",
      },
      {
        question: 'What is the difference between migrate dev and migrate deploy?',
        answer:
          'migrate dev writes a migration file, applies it to a development database and can offer to reset it. migrate deploy only applies committed migration files that have not run yet, and never resets.',
      },
      {
        question: 'Why does prisma migrate deploy say it is not available in Prisma 8?',
        answer:
          'Prisma 8 removed migrate deploy, migrate dev, db push and generate. An unpinned npx prisma downloads it since December 22, 2026. Pin the version, as in npx prisma@7.10.1 migrate deploy, or move to prisma db migrate.',
      },
      {
        question: 'What replaces prisma migrate deploy in Prisma 8?',
        answer:
          'prisma db migrate applies committed migrations. prisma contract emit and prisma migration plan create them. prisma db update changes a development database straight from the schema, as db push did.',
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
    title: 'Drizzle migrations in production: generate, migrate or push?',
    summary:
      'Generate SQL with drizzle-kit and run migrate() once per deploy. Baseline an existing database, use Docker, undo a change, and prepare for Drizzle 1.0.',
    publishedOn: '2026-12-20',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Should I use drizzle-kit push or migrate in production?',
        answer:
          'Use migrate. drizzle-kit push changes the database straight from your schema and leaves no files or history, so it fits prototypes. In production, generate SQL files, review them and apply them once per deploy.',
      },
      {
        question: 'How do I use Drizzle migrations with an existing database?',
        answer:
          'Run drizzle-kit pull, which writes a schema and a first migration with its SQL commented out, then migrate, which records it as applied. In Drizzle 1.0, drizzle-kit pull --init writes the real SQL and marks it applied.',
      },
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
        question: 'Can Drizzle roll back a migration?',
        answer:
          "No. Down migrations are on Drizzle's roadmap. Change the schema back, generate a new migration and deploy that. Data in a dropped column doesn't come back, so take a backup first.",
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
      {
        question: 'What changes for migrations in Drizzle 1.0?',
        answer:
          'drizzle-kit up converts each migration into its own folder and removes the shared journal. The first migrate afterwards adds two columns to the history table and does not run old migrations again. Version 1.0 is still a release candidate.',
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
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'Why does Error loading ASGI app appear only after a deploy?',
        answer:
          'The host often writes the start command for you and guesses main:app. In our test, a variable called api, an app factory and a src folder each failed that way. Set the start command yourself, for example uvicorn main:api --host 0.0.0.0 --port $PORT.',
      },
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
    updatedOn: '2026-12-29',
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
        question: 'What if my app needs a long time to start?',
        answer:
          'Open the port first and do the slow work after it. In our test, an app that warmed up for 40 seconds before listening failed a 30-second startup limit, and the same app passed with the limit at 60 seconds.',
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
    title: 'CREATE INDEX CONCURRENTLY in PostgreSQL: locks, errors and fixes',
    summary:
      'Build a PostgreSQL index without blocking writes. Fix transaction errors, INVALID indexes, stuck builds, lock timeouts and partitioned tables.',
    publishedOn: '2026-12-19',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Does CREATE INDEX block writes in PostgreSQL?',
        answer:
          'Yes. A plain CREATE INDEX blocks inserts, updates and deletes on the table until it finishes. In our test on 3 million rows, an insert waited 10.4 seconds during a 10.5-second build. CREATE INDEX CONCURRENTLY lets writes continue.',
      },
      {
        question: 'Why does CREATE INDEX CONCURRENTLY fail inside a transaction block?',
        answer:
          "PostgreSQL doesn't allow it in a transaction block. Turn off your migration tool's transaction for that migration, as Rails's disable_ddl_transaction! and Alembic's autocommit_block do. Drizzle's migrator always uses a transaction, so build the index outside it.",
      },
      {
        question: 'How do I fix an INVALID index after a failed concurrent build?',
        answer:
          "Drop it with DROP INDEX CONCURRENTLY and build it again, or rebuild it with REINDEX INDEX CONCURRENTLY. Don't rely on IF NOT EXISTS, which skips the build and keeps the invalid index.",
      },
      {
        question: 'Why is CREATE INDEX CONCURRENTLY stuck?',
        answer:
          "It waits for transactions that might still see the table's old state, including ones on other tables. pg_stat_progress_create_index shows the phase, such as waiting for old snapshots, and pg_stat_activity shows the oldest open transaction.",
      },
      {
        question: 'Should I set lock_timeout for CREATE INDEX CONCURRENTLY?',
        answer:
          'No. Its waits for other transactions count as lock waits, so a short lock_timeout cancels the build and leaves an INVALID index. In our test a 2-second limit failed the build after 2.03 seconds.',
      },
      {
        question: 'Can I create an index concurrently on a partitioned table?',
        answer:
          'Not on the parent. Create the index on the parent with ON ONLY, build one on each partition with CONCURRENTLY, and attach them with ALTER INDEX ... ATTACH PARTITION. The parent index becomes valid after the last one.',
      },
      {
        question: 'Can Prisma or Drizzle create an index concurrently?',
        answer:
          'Prisma 7 can: add CONCURRENTLY to the SQL of a migration made with --create-only. Drizzle generates the statement, but its migrator fails because it runs in a transaction.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'Can API routes have different request timeouts?',
        answer:
          'Yes. Set a Gregale budget edge rule for a matching path and method. The rule sets its execution budget up to the plan limit without a new deployment.',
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
    updatedOn: '2026-12-29',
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
      {
        question: 'What can a Worker do in 10 ms of CPU time?',
        answer:
          'Check a signed token, validate a small JSON body or render a short page: in our Node.js test each took under 0.1 ms. A bcrypt password check took 55 ms and PBKDF2 with 600,000 rounds 77 ms, so password hashing needs the paid plan or another service.',
      },
    ],
  },
  {
    slug: 'can-vercel-run-python-go-docker',
    title: 'Can Vercel run Python, Go or Docker? Yes, with these limits',
    summary:
      'Vercel runs FastAPI, Flask, Django, Go servers and, in beta, any Dockerfile. What doesn’t work, the limits they share and what a container really costs.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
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
        question: 'What does a Docker container cost on Vercel?',
        answer:
          'The same as any function: Active CPU while the code computes, memory until the last request in progress finishes, and a price per invocation. The container stays up for 5 minutes after that, and you don’t pay for the wait. On Hobby, 360 GB-hours of memory cover 180 hours with a request in progress.',
      },
      {
        question: 'Does Vercel support WebSockets?',
        answer:
          'Yes, on every plan. A connection stays on one function instance and closes when the function reaches its maximum duration, so clients should reconnect.',
      },
      {
        question: 'Can I use SQLite on Vercel or another serverless host?',
        answer:
          'Not for data you want to keep. On Vercel the file is gone when the instance stops. On Gregale our rows stayed while the app paused and woke up, but the next release started with an empty file. Use a managed database on both.',
      },
    ],
  },
  {
    slug: 'where-to-host-spring-boot',
    title: 'Where to host a Spring Boot app in 2026, and how long it takes to cold start',
    summary:
      'Spring Boot on Heroku, Render, Railway, Fly.io, Cloud Run, Lambda, Azure, Koyeb and Gregale, with a measured 4.3 s cold boot against an 87 ms snapshot restore.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-28',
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
      {
        question: 'Is the Java heap cap the same as container memory?',
        answer:
          'No. The container also needs room for JVM metadata, thread stacks, JIT code, buffers and native libraries. Measure the total with your actual workload.',
      },
    ],
  },
  {
    slug: 'free-fastapi-hosting',
    title: 'Free FastAPI hosting in 2026: where to host a FastAPI app for $0',
    summary:
      'Free FastAPI hosting on Render, Vercel, Koyeb, Railway, Cloud Run, Fly.io, Oracle, Gregale and PythonAnywhere’s beta: what each gives and how fast it wakes.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-28',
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
      {
        question: 'Is PythonAnywhere free for Flask?',
        answer:
          'Yes. The free Beginner plan runs one web app at your-username.pythonanywhere.com with one worker. It expires after a month, it can reach only allowlisted sites, and a custom domain needs a paid plan.',
      },
    ],
  },
  {
    slug: 'free-docker-container-hosting',
    comparison: ['cloud-run', 'aws', 'cloudflare-workers', 'render', 'railway', 'fly', 'koyeb'],
    title: 'Free and cheap Docker hosting on 9 platforms',
    summary:
      'Compare free Docker hosting by RAM, image limits and sleep rules. See what 100 hours of compute costs on Cloud Run and Gregale, plus Railway’s paid minimum.',
    publishedOn: '2026-12-04',
    updatedOn: '2026-12-28',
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
      {
        question: 'Will 1,000 API requests a day fit Gregale Free?',
        answer:
          'Yes, for one 256 MB API with no other usage at 1.75 billed seconds per isolated request. Including 8 MB of overhead gives 264 MB for billing. At 1,000 requests a day for 30 days, that uses 3.76 of the 20 included GB-RAM-hours. Check egress and request timeouts separately.',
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
    comparison: ['fly', 'cloud-run', 'railway', 'koyeb', 'render'],
    title:
      'Which hosting platforms scale to zero? Cloud Run, Azure, Fly.io, Railway, Render, App Runner and more',
    summary:
      'Cloud Run, Azure Container Apps, Fly.io, Koyeb and Modal scale to zero; Render Free and Heroku Eco sleep. Compare idle timeouts and the next request.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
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
      {
        question: 'Which platform costs the least for an app that scales to zero?',
        answer:
          'For one small API with light traffic, Google Cloud Run usually costs nothing: request-based billing charges only while a request is in flight, and each month 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests are free. A 256 MB Fly.io Machine that never sleeps costs $2.19 a month. On Koyeb, new accounts pay $29 a month for the Pro plan, which includes $10 of compute. For several services with steady light traffic, Gregale Hobby covers 5 apps for $10 a month and includes a managed Postgres database.',
      },
      {
        question: 'Why does my scale-to-zero app never stop billing?',
        answer:
          'Because it is never quiet for long enough. Fly.io stops a Machine after several idle minutes, Railway sleeps a service 5 to 10 minutes after its last outbound traffic, Koyeb scales Standard Instances to zero after 5 minutes and Render Free spins down after 15. A webhook, poller or uptime check every minute keeps the app running and billed all month. Gregale pauses an app about a second after each request instead, and paused seconds are not billed.',
      },
      {
        question: 'What keeps an app from scaling to zero?',
        answer:
          'Open streams and WebSockets on every host, and regular traffic on hosts that wait for minutes of silence. In our test on Gregale, one open browser stream was billed for the whole 510 seconds, an uptime check once a minute for 19 seconds, and an app nobody used for 4 seconds.',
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
    slug: 'host-python-fastapi-with-supabase',
    title: 'Host a Python FastAPI API with Supabase Auth and Postgres',
    summary:
      'Keep Supabase for login and data and run FastAPI on Gregale. The code passes on the user’s token. In our test each user saw only their own rows.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'Do I need to move my Supabase database?',
        answer:
          'No. The API asks Supabase’s Data API over HTTPS with the token of the signed-in user. It needs no database password.',
      },
      {
        question: 'Should the FastAPI service use a Supabase service role key?',
        answer:
          'No. That key ignores the rules for rows. Use the publishable key together with the user’s own token, so the database decides what the user may see.',
      },
      {
        question: 'Can a FastAPI pull-request preview use its own Supabase branch?',
        answer:
          'Yes. Keep a list that says which branch belongs to which pull request. The preview reads its number from its own address, for example pr-17-my-api.gregale.app, and refuses to answer when the list has no entry.',
      },
      {
        question: 'Can a Lovable app use FastAPI as its Python backend?',
        answer:
          'Yes. The Lovable frontend can call a separate HTTPS FastAPI service while keeping its existing Supabase Auth and Postgres.',
      },
    ],
  },
  {
    slug: CANARY_SLUG,
    title: 'Canary deploys that roll back a bad release automatically',
    summary:
      'Each new version starts with 1% of your visitors and goes back by itself if it fails. We broke a checkout on purpose: stopped after 59 seconds.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'Which hosting platform rolls back a bad deploy by itself?',
        answer:
          'Gregale does. Every production release starts with 1% of the visitors, then 10%, 50% and 100%, and it moves on only while it works as well as the old version. If it returns more server errors, crashes or gets slower, everybody goes back to the old version. The feature is in beta and is on every plan.',
      },
      {
        question: 'Do I need to change my app for this?',
        answer:
          'No. Every web app that you deploy with `gregale deploy` gets it. For a quiet app, name up to three pages that are quick to open and need no login. Gregale tries those pages itself while the release is moving.',
      },
      {
        question: 'What do visitors see when a release is stopped?',
        answer:
          'Those who had the new version go back to the old one, which kept running the whole time. In our test on December 26, 2026, all 200 requests to the broken page were answered by the old version.',
      },
      {
        question: 'Can I turn it off for an urgent fix?',
        answer:
          'Yes. `gregale deploy --rollout immediate` gives one release to everybody at once. Gregale still watches it and takes it back when it clearly fails, unless you add `--rollback-on-5xx=false`.',
      },
      {
        question: 'Does a rollback also undo a database migration?',
        answer:
          'No. The old code comes back, and the changed tables stay. Gregale doesn’t take a release back by itself if that would put older code on a newer database. It keeps the release online and tells you.',
      },
      {
        question: 'Does it work with GitHub and Terraform?',
        answer:
          'Yes. A push through the GitHub App, `gregale project apply`, the API and Terraform all use the same steps.',
      },
      {
        question: 'What is the difference between canary and blue-green deployment?',
        answer:
          'Blue-green starts a full second copy of the app and moves all traffic at once, so it needs double capacity. A canary sends a small share of traffic, such as 1%, to the new release first and moves up only while it stays healthy.',
      },
    ],
  },
  {
    slug: MICROVM_SLUG,
    title: 'A microVM for every app',
    summary:
      'Every app on Gregale runs in its own Firecracker microVM. We made one app run out of memory while another one kept answering: 76 of 76 requests worked.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Which platforms give containers VM-level isolation at near-native performance?',
        answer:
          'Platforms built on microVMs. Gregale runs every app instance in its own Firecracker microVM by default, Fly.io runs each Machine in one, and AWS Lambda uses them too. Google Cloud Run’s second-generation environment is also a microVM. Heroku and Render run services in containers.',
      },
      {
        question: 'What happens to my other apps if one runs out of memory?',
        answer:
          'Nothing. Each app has its own memory. In our test on December 26, 2026, one app filled its memory, answered one request with a 503 and was back in a new VM about two seconds later. A second app answered 76 of 76 requests in that time.',
      },
      {
        question: 'Does a VM for each app make starts slow?',
        answer:
          'No. An idle app wakes from a saved copy of its memory, so it doesn’t start from the beginning. We publish the measurements.',
      },
      {
        question: 'Is a microVM the same as a dedicated server?',
        answer:
          'No. Many microVMs share one physical machine. Each has its own kernel, memory and network, and the processor keeps them apart.',
      },
      {
        question: 'Can I run privileged containers or Docker-in-Docker?',
        answer:
          'No. Privileged mode, host devices, host networking and the Docker socket don’t work. Builds run in separate VMs that are deleted afterwards.',
      },
      {
        question: 'Does a VM for each app replace my own security work?',
        answer:
          'No. You still decide who may read which data in your app, and you still update the packages you use.',
      },
    ],
  },
  {
    slug: 'docker-compose-pr-preview-environments',
    title: 'Docker Compose preview environments for every pull request',
    summary:
      'Give each pull request its own copy of all services in your Compose file. Tested with two open pull requests: three addresses gave three different answers.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I create Docker Compose preview environments for GitHub pull requests?',
        answer:
          'Deploy the Compose file as a project, install the Gregale GitHub App for the repository, and link the public service to your main branch. Each new pull request then gets its own copy of the services. In our test the previews were ready 24 and 33 seconds after opening.',
      },
      {
        question:
          'Can a Docker Compose PR preview call the production version of a private service?',
        answer:
          'Not by default. A preview calls the services from the same pull request, and calls to production are refused. We checked it with two open pull requests and production: each gave its own answer.',
      },
      {
        question: 'Does a preview get my production passwords?',
        answer:
          'No. It gets the normal settings of production, but none of its secrets. You set test values that only previews see.',
      },
      {
        question: 'Does closing a pull request immediately remove its Gregale preview?',
        answer:
          'No. It stays for a 24-hour grace period and is then deleted. Other previews are not affected.',
      },
    ],
  },
  {
    slug: 'preview-environments',
    title: 'Preview environments for every pull request',
    summary:
      'Every pull request gets a running copy of your app, and on paid plans its own database copy. We deleted all products in one. Production kept them.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'Do I need a CI workflow for Gregale preview environments?',
        answer:
          'No. Connect the repository through the Gregale GitHub App, and pull requests from the same repository get a preview, with a comment that has the address and a check called gregale-preview.',
      },
      {
        question: 'Can every pull request have its own database?',
        answer:
          'Yes, on Hobby and higher. Run gregale postgres previews set shop-db copy once, and each preview gets a copy of production’s data that is deleted with it. The setting is in preview. Without it, a preview has no database.',
      },
      {
        question: 'Do previews get production passwords and keys?',
        answer:
          'No. Set test values in the pr-preview scope, for example with gregale env set --app shop-api --env pr-preview STRIPE_KEY=sk_test_... Only previews see them. A copy that you make by hand with gregale environment branch does get the production keys.',
      },
      {
        question: 'Can Gregale preview a stacked pull request that targets another feature branch?',
        answer:
          'Yes. An eligible same-repository PR gets a preview using the target branch binding if one exists, or the production app binding otherwise. Check the reported commit again after a PR is retargeted.',
      },
      {
        question: 'Do previews work for pull requests from forks?',
        answer:
          'No. Pull requests from forks are skipped, so the code of a stranger never runs on your account. The gregale-preview check says that the preview was skipped.',
      },
      {
        question: 'How long does a preview live?',
        answer:
          'Until 24 hours after the pull request closes, or until its time runs out. That is 7 days from the last push by default.',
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
    title: 'MCP server hosting: 15 providers compared in 2026',
    summary:
      'Where to host a remote MCP server: five MCP-only hosts and ten general platforms, with prices, sign-in, limits, what closed in 2026 and a production test.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'Which providers host MCP servers?',
        answer:
          'FastMCP Gateway, Manufact, Alpic, Arcade Deploy and Glama only run MCP servers. Cloudflare Workers, Vercel, Google Cloud Run, AWS Bedrock AgentCore Runtime, Azure Functions, Fly.io, Render, Railway, Modal and Gregale are general platforms that can run one next to the rest of your app.',
      },
      {
        question: 'Where should I host a remote MCP server?',
        answer:
          'For a FastMCP server in GitHub with sign-in included, start with FastMCP Gateway. For small tools, Cloudflare Workers has the lowest bill. For an ordinary Node, Python or Go server with a database beside it, use a general platform such as Gregale, Render, Railway or Fly.io. Check the longest tool call against the request limit first.',
      },
      {
        question: 'Can I still host an MCP server on Smithery or Val Town?',
        answer:
          'No. Smithery shut down its MCP proxy and managed identity on October 31, 2026 and continues as a registry. Val Town stops running code on January 10, 2027. Move the server to another host and give your clients the new URL.',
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
      'What a remote MCP server costs a month at 100, 1,000 and 10,000 tool calls a day on seven general platforms and four MCP-only hosts, with measured cold starts.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'How much does it cost to host an MCP server?',
        answer:
          'Up to 10,000 tool calls a day, $0 to $10 a month on the common platforms. Cloudflare Workers Free, Vercel Hobby, Railway Free and Render Free fit it in a free tier, Google Cloud Run costs $1.44 at most, Fly.io $2.19 for a 256 MB Machine, Render Starter $7 and Gregale Hobby $10 for up to 5 apps. Hosts that charge per tool call cost more at that volume: about $20 on Manufact and $3,025 on Arcade.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'Why do slow MCP tools fail at 30s or 60s with request_budget_exceeded?',
        answer:
          'A request may take 60 seconds on Hobby, 300 on Pro and 900 on Scale. The first gregale mcp server deploy sets 60 on Hobby and 300 on the others. On Scale, raise it with gregale app update my-mcp --request-timeout 900.',
      },
    ],
  },
  {
    slug: 'backend-without-devops',
    title: 'Hosting a startup backend without a DevOps engineer',
    summary:
      'We released a broken checkout and did nothing. It was gone in 93 seconds after 7 failed requests. What a platform does for a small team, and what it doesn’t.',
    publishedOn: '2026-11-24',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Can a startup run production without a DevOps engineer?',
        answer:
          'Yes, if the platform does that work: builds, gradual releases that go back by themselves, backups, certificates, scaling and alerts. Someone on the team still owns the code, the data model and the answer to an alert about the app.',
      },
      {
        question: 'What happens on Gregale when a release is broken?',
        answer:
          'It goes to 1% of visitors first. In our test on December 26, 2026, a version with a broken checkout was removed after 93 seconds without anyone touching it, and 7 of 1,472 requests failed.',
      },
      {
        question: 'Do we need Kubernetes to run a startup backend?',
        answer:
          'Not to start. A managed platform runs your containers without a cluster to look after. Gregale runs each app in its own virtual machine and handles releases and scaling.',
      },
      {
        question: 'What does Gregale not do for us?',
        answer:
          'It doesn’t write your permission rules or database migrations, and it doesn’t answer your alerts. It runs in one region, keeps no files on a local disk, and doesn’t support Docker inside Docker.',
      },
    ],
  },
  {
    slug: FASTAPI_JOBS_SLUG,
    title: 'Where to host a FastAPI app with background jobs and Postgres',
    summary:
      'When to use BackgroundTasks, a cron or a worker with Postgres for FastAPI, and where to host all three. Tested: which jobs get lost, wait or run twice.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'Where should I host a FastAPI app with background jobs and Postgres?',
        answer:
          'On a platform that runs the API, a worker and managed Postgres side by side. Gregale does this from a Compose file on Hobby and up and runs your migrations before each release. Render, Railway, Fly.io and Heroku also run a web service, a worker and Postgres side by side.',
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
      {
        question: 'Do FastAPI BackgroundTasks finish on a host that scales to zero?',
        answer:
          'On Gregale, a task that computes or waits for a network answer finished in our test of December 29, 2026. A task that slept for a second at a time was paused after 2 of 20 steps. Set lifecycle.pause to when_idle, or give such work to a worker.',
      },
    ],
  },
  {
    slug: NODE_WORKER_SLUG,
    title: 'Run a Node.js API and a worker from one Compose file',
    summary:
      'Put a Node.js API, its worker and a Postgres job queue online with one command. We let a job eat all the worker’s memory in production, and the API answered every request. With prices of six platforms.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I run a Node.js API and a worker together?',
        answer:
          'Put both into one Compose file, from the same code, with a job queue in Postgres. On Gregale, `gregale deploy --project` puts them online as two separate machines with a managed database. The API gets a public address, and the worker stays private.',
      },
      {
        question: 'What happens to the API when the worker crashes?',
        answer:
          "Nothing. Each service runs in a machine of its own. In our test on December 26, 2026 a job used up all of the worker's memory. The worker stopped, a fresh one started with the next job, and the API answered 35 of 35 requests in that time.",
      },
      {
        question: 'Do I need Redis for a Node.js job queue?',
        answer:
          'Only for queues that are built on it, such as BullMQ. pg-boss, Graphile Worker and our example keep the jobs in Postgres, so they are in the backups of the database you already have.',
      },
      {
        question: 'What does it cost to run an API and a worker?',
        answer:
          'At the smallest sizes that are always on, checked on December 26, 2026: $4.38 a month on Fly.io, $10 on DigitalOcean, $14 on Render and Heroku. Gregale Hobby is $10 a month for up to 5 apps with a managed PostgreSQL database, and what sleeps uses no running time.',
      },
    ],
  },
  {
    slug: CLAUDE_CODE_SLUG,
    title: 'Let Claude Code deploy to production safely, with automatic rollback',
    summary:
      'Let Claude Code open a PR, test a preview and require a person to approve the production job. For direct deploys, use permission rules and an agent key that asks, and see what it could do in our test.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-28',
    faq: [
      {
        question:
          'How can I let Claude Code deploy my app to production without it breaking things?',
        answer:
          'Use Claude Code’s `ask` and `deny` rules, require a human reviewer on the production job and roll out gradually. For direct API calls, give Claude Code a dedicated Gregale agent key with production approvals enabled.',
      },
      {
        question: 'Do Claude Code’s permission rules protect production?',
        answer:
          'Only on your machine, and only for commands that match. They miss a deploy inside a script, `sh -c` or `npx`, and they don’t cover CI. Claude Code’s documentation says they are not a security boundary. Add a check on the host.',
      },
      {
        question: 'Does Claude Code need my cloud credentials?',
        answer:
          'No. It gets its own Gregale agent key, or connects to Gregale’s hosted MCP server (in preview) with OAuth. You never paste your own login or a cloud provider’s keys into the session.',
      },
      {
        question: 'What can Claude Code do without asking?',
        answer:
          'With an agent key that asks for deletes and production, it can read health and logs, plan a deploy and create a cron job. A deploy, a new variable, a restart or a delete stops with a review link. Without that setting, an agent key asks about billing only.',
      },
      {
        question: 'What if a deploy breaks production?',
        answer:
          'A production release gets 1% of traffic first, then 10%, 50% and 100%, and Gregale stops it when its 5xx rate, latency, crashes or memory get worse (progressive rollouts are in beta). `gregale mcp connection undo` puts back other things the agent changed.',
      },
      {
        question: 'Does this work with Codex, Cursor or Gemini CLI?',
        answer:
          'Yes. They use the same CLI and agent key, and any MCP client can connect to the hosted MCP server. There is a guide for each.',
      },
    ],
  },
  {
    slug: APPROVAL_SLUG,
    title: 'AI agent previews with human approval for production',
    summary:
      'Which AI development platforms ask a person before deploying, how to add an approval step to your own setup, on AWS too, and what one agent key could and could not do in our test.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-23',
    faq: [
      {
        question:
          'How can a coding agent deploy a preview while a human approves any production change?',
        answer:
          'Let the agent open a pull request. Gregale’s GitHub App builds eligible previews. Hand production to GitHub Actions, require a reviewer on the production environment and keep production credentials out of the agent’s reach. Check for other deploy paths, including automatic pushes, tags and manual jobs.',
      },
      {
        question: 'How do I add an approval step before AI-generated code is deployed?',
        answer:
          'Let the agent open a pull request, deploy from CI, and add a required reviewer to the production environment. Keep the production key out of the agent’s reach. If the agent calls your host directly, use a key that asks a person there too.',
      },
      {
        question: 'Which AI development platforms require approval before deploying?',
        answer:
          'Few do by default. Lovable’s agent asks before it publishes. Replit has a setting an admin turns on. GitHub, GitLab and AWS CodePipeline have an approval step you add. On Gregale you set it on the agent’s key. Vercel, Netlify, Render and Railway let you stop automatic publishing, but a token that can deploy may still skip that.',
      },
      {
        question: 'How do I require approval before a coding agent deploys to AWS?',
        answer:
          'Give the agent no role that can deploy. Add a manual approval action in CodePipeline, or a GitHub environment with required reviewers and an AWS role that trusts only that environment. Don’t give the agent `codepipeline:PutApprovalResult`.',
      },
      {
        question: 'Can an agent work normally, with approval only for database resets?',
        answer:
          'Yes. Keep database access off the agent’s key, so a reset is refused. Keep the connection string out of its shell, and ask a person before it runs commands in the app or deploys, because a script or a migration can also reset data.',
      },
      {
        question: 'How do I stop people from clicking through approvals?',
        answer:
          'Ask only for actions that are hard to undo: production deploys, live settings, deletes and new credentials. Let reads, tests, previews and dry runs through. Remove access to the worst actions instead of asking about them.',
      },
      {
        question: 'Does a Gregale agent key require approval for production by default?',
        answer:
          'The initial account policy covers billing only. Choose `production` for production changes and `delete` for deletions, or set `--approvals all` when creating the key. Organization requirements also apply.',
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
    ],
  },
  {
    slug: UNDO_SLUG,
    title: 'Undo what an AI agent changed in production, with one command',
    summary:
      'Gregale keeps a list of every change an AI agent makes for 7 days and puts settings, scaling, schedules, domains and databases back with one command. We let a test agent loose in production and undid it in under a second.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'An AI agent messed up my production app. How do I undo everything it changed?',
        answer:
          "On Gregale, `gregale mcp connection undo` lists what the agent changed in the last 24 hours and puts it back after you confirm: settings, scaling, variables, schedules, domains, databases and traffic. A version that it uploaded from a folder with `gregale deploy` isn't on that list yet, so go back with `gregale rollback`. For lost rows, open a copy of the database from before the change.",
      },
      {
        question: 'Is undo the same as rolling back a deploy?',
        answer:
          'No. A rollback brings back an earlier version of your code. Undo puts back what is around it: settings, scaling, variables, traffic, schedules, domains and databases that the agent changed, created or deleted.',
      },
      {
        question: "What can't undo put back?",
        answer:
          'A version uploaded from a folder with `gregale deploy`, a secret (Gregale keeps no copy of the old value), rows in your database, a migration, an app the agent put to sleep and a deleted bucket. The plan says so for each change before you confirm.',
      },
      {
        question: 'What if a person changed the same thing after the agent did?',
        answer:
          "Undo leaves it alone, so it never overwrites somebody's fix. Add `--force` to undo it anyway.",
      },
      {
        question: 'Can the agent undo its own changes?',
        answer:
          'It can plan an undo of its own changes, never those of another key. A person has to approve it, unless you connected the agent with deploy access.',
      },
      {
        question: 'How long are the changes kept?',
        answer: 'Seven days. Each change can be undone once.',
      },
    ],
  },
  {
    slug: BUDGET_SLUG,
    title: 'How to stop an AI coding agent from running up your cloud bill',
    summary:
      'Give an AI agent a monthly budget. In our test, a $4.85 change went through and a $13.69 one waited for a person. The agent could not raise its own limit.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I stop an AI agent from running up my cloud bill?',
        answer:
          'Give it its own key and a monthly budget. On Gregale, each change that adds cost around the clock is priced before it is made. If it fits the budget it goes through, and if not, it waits until you approve it.',
      },
      {
        question: 'What does the agent budget count?',
        answer:
          'Everything the agent keeps running all the time: copies of an app that never sleep, services and workers, and more memory for them. Usage from visitors isn’t counted. The spending cap of your account covers that.',
      },
      {
        question: 'What is the default budget?',
        answer:
          'Half of your plan’s normal spending cap: $5 on Hobby, $25 on Pro and $75 on Scale. You can set another amount for each agent.',
      },
      {
        question: 'Does the budget reset every month?',
        answer:
          'No. It counts what the agent’s changes keep running, so a copy that it added last month still counts. Turning it off gives the money back to the budget.',
      },
      {
        question: 'Can the agent raise its own budget?',
        answer:
          'No. In our test, the agent’s key was refused when it tried to set its budget to $500, and also when it tried to create another key.',
      },
      {
        question: 'Can a company limit all agents at once?',
        answer:
          'Yes. gregale org agent policy set --max-budget sets a ceiling for all agents of the company. The lower number counts.',
      },
    ],
  },
  {
    slug: MCP_OPERATIONS_SLUG,
    title: 'Hosting platforms with an MCP server that deploys, reads logs and rolls back',
    summary:
      'Gregale, Vercel and Dokploy have MCP servers that deploy, read logs and roll back. Seven other hosts lack a rollback tool. We timed a release with ours.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question:
          'Which hosting platforms have an MCP server that lets an AI agent deploy, read logs and roll back?',
        answer:
          'Gregale, Vercel and Dokploy, as of December 31, 2026. The servers of Render, Railway, Fly.io, DigitalOcean App Platform, Heroku, Google Cloud Run and Netlify can deploy, but we found no rollback tool in them.',
      },
      {
        question: 'Can an AI agent roll back a Render or Railway app over MCP?',
        answer:
          'Not with a tool: neither server had one on December 31, 2026. Both platforms can go back in the dashboard, so the agent has to ask you.',
      },
      {
        question: 'How long does a rollback over MCP take?',
        answer:
          '2.7 seconds in our test on Gregale, for the plan and the rollback together. Finding the error in the logs took 0.3 seconds.',
      },
      {
        question:
          'Does an agent need my approval to deploy or roll back over Gregale’s MCP server?',
        answer:
          'That depends on what you choose when you connect. “Deploy and manage apps” allows deploys, promotions and checked rollbacks without another question. An organization can still ask for a review of each one.',
      },
      {
        question: 'Can I give an agent read-only access to Gregale’s MCP server?',
        answer:
          'Yes. Choose “Inspect only” when you connect. The agent can read apps, deployments, logs and metrics, but it can’t deploy or roll back.',
      },
    ],
  },
  {
    slug: DATABASE_ROLLBACK_SLUG,
    title: 'Database rollback: undo a migration in Rails, Django and 10 more tools',
    summary:
      'Undo a migration in Rails, Django and 10 other tools, and get deleted data back. We dropped a column in production and had the old data back in 20 seconds.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-28',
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
          'If the migration only added something, go back to the earlier version of the app and leave the database alone. If it deleted data, restore the database to the second before the migration and connect the app to that copy. On Gregale, the copy of our small test database was ready after 20 seconds.',
      },
      {
        question: 'Can Heroku, Railway or Render restore Postgres with an app rollback?',
        answer:
          'Not in one step. On all three, going back to an earlier version of the app leaves the database as it is, and a restore makes a second database that you check and connect yourself. Gregale works the same way. It also refuses to go back past a migration without your OK, and prints the restore command with the right time.',
      },
      {
        question: 'Does rolling back a deploy roll back the database?',
        answer:
          'No. The older code runs against the database as it is now. Check that it still works with the new tables, or restore the data first.',
      },
      {
        question: 'What happens to orders that come in after the migration?',
        answer:
          'They stay in the original database and are not in the restored copy. The original is not changed, so you can read the later orders there and add them to the copy. Match them by the payment ID, so that nothing is entered twice.',
      },
      {
        question: 'How do I drop a column without breaking the old version?',
        answer:
          'Use two deploys. First ship code that no longer uses the column, then ship the migration that drops it. When we did it in this order, all 79 requests during the second deploy worked, although 99% of visitors still had the earlier version.',
      },
      {
        question: 'Which Gregale plans can restore a database?',
        answer:
          'Hobby, Pro and Scale, to any second of the last 7 days. The copy counts toward the plan’s databases: 1 on Hobby, 3 on Pro and 10 on Scale. At the limit, one restore may go one over for 7 days.',
      },
      {
        question: 'Why does a Django migration rollback raise IrreversibleError?',
        answer:
          'The migration has an operation Django can’t reverse, such as a RunPython step without a reverse function. Add a second function that undoes it, even one that does nothing, and run the rollback again.',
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
    title: 'How fast does an app that scaled to zero answer?',
    summary:
      'An app that slept answered in 173 ms at the median. See every wake we measured, from Canada and Istanbul, the raw data, and how other hosts wake an app.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Will Gregale return an HTTP response in a millisecond after an idle hour?',
        answer:
          'No. A millisecond is what it takes to continue an app that is paused in memory. After an idle hour, our client in Canada had the first byte in 371.1 ms and the next answer in 89.1 ms. Looking up the address took 206 ms of that.',
      },
      {
        question: 'How much does distance change the first answer?',
        answer:
          'A lot. Across 12 wakes each, the first byte took 206 ms at the median from Canada, where our machines are, and 843 ms from Istanbul. The next request took 30 ms and 594 ms. The wake itself was the same.',
      },
      {
        question: 'How fast does a parked app wake?',
        answer:
          'In Gregale’s published study, 100 snapshot restores of a 256 MiB app took 95 ms at the median and 138 ms at p95, measured inside the platform. A visitor also waits for the network and for your app.',
      },
      {
        question: 'Does my app start again after sleeping?',
        answer:
          'No. Gregale saves the running program and continues it. In our test, an app had slept 17 times and its process still had the start time of the first deploy. If there is no snapshot to use, Gregale does a normal start.',
      },
      {
        question: 'Am I billed while the app is idle?',
        answer:
          'No compute. Paused, frozen and parked apps are free of compute charges. An app that keeps working in the background is running, and you pay for that.',
      },
      {
        question: 'Can I keep one copy running?',
        answer:
          'Yes, on every paid plan: gregale app my-api --min 1. You pay for the time it runs.',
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
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Neon?',
        answer:
          'It depends on what you would miss. Xata keeps scale to zero and branches but is moving to ClickHouse, PlanetScale Postgres has the lowest price for a database that is always on, and Supabase has branches with a full backend.',
      },
      {
        question: 'Is Xata still an alternative to Neon?',
        answer:
          'Yes, with a question mark. ClickHouse announced on November 9, 2026 that it is buying Xata. New sign-ups are open, but Xata plans to move its customers to ClickHouse’s managed Postgres later, without a date, and its pricing page no longer lists prices.',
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
      {
        question: 'How much does Neon Postgres cost per month?',
        answer:
          'It depends mostly on compute hours. Our bursty app with 10 GB and 40 preview branches a month came to $27.53 on Launch at the rates checked 20 December 2026: $0.106 per CU-hour and $0.35 per GB-month.',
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
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'Where can I host a WebSocket server?',
        answer:
          "Render, Railway, Fly.io, Google Cloud Run, Heroku and Gregale's paid plans run an ordinary WebSocket server, such as ws, Socket.IO or a FastAPI endpoint, inside your container, and Vercel Functions do on all plans since October 2026. Netlify Functions can't hold a WebSocket; Netlify Server can, in Early Access until January 7, 2027. Cloudflare Durable Objects and Amazon API Gateway WebSocket APIs hold the connection for you and run your code when a message arrives.",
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
      {
        question: 'Does Cloudflare Durable Objects WebSocket Hibernation cover SSE?',
        answer:
          'Cloudflare’s WebSocket Hibernation API targets WebSocket servers. Gregale Managed Realtime and Fastly Fanout / Pushpin (GRIP) offload both WebSocket and Server-Sent Events (SSE) connections while your backend stays parked.',
      },
    ],
  },
  {
    slug: GRPC_PLATFORMS_SLUG,
    comparison: ['cloud-run', 'heroku', 'koyeb'],
    title: 'Where to host a gRPC API in 2026, and which hosts scale it to zero',
    summary:
      'Which hosts pass gRPC through, from Cloud Run and Fly.io to Render and Koyeb, which wake on a call, and what a release or a large message does to a client.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-29',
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
      {
        question: 'What happens to open gRPC streams when I deploy a new version?',
        answer:
          'On Gregale, a stream that was open during a normal release finished on the old version, all 100 messages, in our test of December 29, 2026. With --rollout immediate, the stream ended early with UNKNOWN. Write clients so they can open a new stream and continue.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'Does edge rule rollback restore just one redirect?',
        answer:
          'No. It restores the whole saved rule set as a new version. Edit just the redirect if unrelated changes must stay in place.',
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
    updatedOn: '2026-12-29',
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
      {
        question: 'Is an old commit rebuilt exactly as it was?',
        answer:
          'Only the source is the same. The build uses today’s tools: in our test a 2023 commit that asked for Node >=14 got Node 24. Keep a lock file, an exact runtime version and base images pinned by digest in Git if you need the same build again.',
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
    title: 'Failed to fetch dynamically imported module: how to fix it in Vite',
    summary:
      'Failed to fetch dynamically imported module: an open tab asks for a file the new deploy deleted. Fixes for Vite, React, Vue and nginx, tested in two browsers.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'What does “Failed to fetch dynamically imported module” mean?',
        answer:
          'The browser asked for a JavaScript file through import() and did not get a usable one. After a deploy, the usual reason is a tab that was open before it and asks for a file that no longer exists.',
      },
      {
        question: 'How do I fix “Failed to fetch dynamically imported module”?',
        answer:
          'Keep the files of the previous build on the server, send Cache-Control: no-cache with the HTML, and reload the page once when vite:preloadError fires. If new tabs fail too, check the base path and that missing files return a 404.',
      },
      {
        question: 'What can I do if I see this error on a website?',
        answer:
          'Save what you typed and reload the page. That loads the current version. If it still fails, turn off your ad blocker for that site.',
      },
      {
        question: 'What is vite:preloadError?',
        answer:
          'An event that Vite sends on window when a lazy import or its CSS fails to load. event.payload holds the original error. Call event.preventDefault() only if you reload the page, because the import then returns undefined.',
      },
      {
        question: 'Does Cache-Control: no-cache on index.html fix old tabs?',
        answer:
          'No. It helps the next page load. A tab that is already open still asks for the old files, so keep them or reload the page.',
      },
      {
        question: 'What does the error say in Safari and Firefox?',
        answer:
          'Firefox says “error loading dynamically imported module” and Safari says “Importing a module script failed”. Firefox is the most useful one, because it names the file that is really missing.',
      },
      {
        question: 'Can I retry the import without a reload?',
        answer:
          'Only for a network problem. Chrome 159 and Firefox 155 ask the server again on the second import() of the same address. After a deploy the old file is gone, so a retry fails too. React.lazy never retries by itself.',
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
      'One command closes the checkout in under a second and leaves the rest of the shop open. No code change and no deploy.',
    publishedOn: '2026-12-01',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Can I close just one part of my website?',
        answer:
          'Yes. A maintenance rule closes one path, such as /checkout and everything below it. Visitors there get 503 with your message, and the rest of the site works as before.',
      },
      {
        question: 'Does Retry-After decide when the checkout opens again?',
        answer:
          'No. It only tells browsers and search engines when to come back. The checkout opens when you delete the rule or when its end time is reached.',
      },
      {
        question: 'What happens to payments that are already running?',
        answer:
          'They go on. The rule stops new requests only. Background jobs and your payment company aren’t affected either.',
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
    title: 'Where to host a Gradio app: Spaces, Render, Cloud Run, Modal',
    summary:
      'Six ways to host a Gradio app, with current prices: Hugging Face Spaces, ZeroGPU, Render, Cloud Run, Modal and Gregale, and how fast each one wakes.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'Where can I host a Gradio app?',
        answer:
          'On Hugging Face Spaces if it needs a GPU, on Render for a fixed monthly price, on Google Cloud Run or Modal to pay per use, or on Gregale if it should sleep between visitors and open quickly. Any host that runs a container works.',
      },
      {
        question: 'Is Hugging Face Spaces still free for Gradio demos?',
        answer:
          'The CPU Basic hardware has no hourly cost, but creating a Gradio Space on it requires a paid plan: PRO at $9 a month. Free personal accounts in good standing can host up to 2 Gradio Spaces on ZeroGPU.',
      },
      {
        question: 'How long does a Gradio share link last?',
        answer:
          'One week. A share=True link is a tunnel to the app on your own computer, so it also stops when you close the app or the machine goes to sleep.',
      },
      {
        question: 'Where can I host a Gradio app so it wakes up quickly?',
        answer:
          'Use a host that restores an idle app instead of starting it again. On Gregale, our Gradio demo was restored from a memory snapshot in 75 ms and sent the first byte of its page about 250 ms after the request. Render says its free services take about one minute to spin up.',
      },
      {
        question: 'Why does my Gradio app not load after deploying it?',
        answer:
          'It usually listens on 127.0.0.1, Gradio’s default. Pass server_name="0.0.0.0" to launch(), and read the port from the PORT environment variable.',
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
    title: 'Streamlit hosting in 2026: 7 hosts compared on sleep, wake-up time and price',
    summary:
      'Community Cloud sleeps a Streamlit app after 12 hours. 7 hosts compared on sleep, wake-up time and price, and why a ping doesn’t keep an app awake.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'Why does my Streamlit app keep going to sleep?',
        answer:
          'Streamlit Community Cloud puts apps to sleep after 12 hours without traffic, and a visitor has to click "Yes, get this app back up!" to restart it. There is no setting or paid plan that turns this off. Hugging Face Spaces on free hardware sleep after 48 hours without use, and Render Free web services after 15 minutes.',
      },
      {
        question: 'Can an uptime monitor keep a Streamlit app awake?',
        answer:
          'Do not count on it. A monitor asks for the page and leaves. In our test with Streamlit 1.69.0, plain requests and even a WebSocket without a browser never ran the app’s script; only a real browser tab did. Streamlit’s docs say to visit the app to keep it awake.',
      },
      {
        question: 'Where can I host a Streamlit app so it wakes up quickly?',
        answer:
          'Use a host that restores an idle app on the first request instead of starting it again. On Gregale, our test app was running again 99 ms into the wake, restored from a memory snapshot, and its first page byte left at 157 ms. Render Free takes about one minute to spin up, and Community Cloud waits for a visitor to click the wake button. Gregale needs the Hobby plan ($10 a month) for Streamlit, because its Free plan does not allow WebSockets.',
      },
      {
        question: 'Does an open browser tab keep a Streamlit app running?',
        answer:
          'Yes, on hosts that scale to zero. Each Streamlit tab holds a WebSocket to the server, and Render, Google Cloud Run, Modal and Gregale all treat that connection as activity. In our test on Gregale, the app kept running three minutes past its 60-second idle timeout while a tab was open, and was frozen, no longer billed, 11 seconds after the tab closed.',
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
      'How often GitHub Actions, Cloudflare, Vercel, Render, Railway, Heroku and Gregale run a cron job, how late it starts, and which services just call a URL.',
    publishedOn: '2026-11-30',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'What is the easiest way to run a script on a schedule without a server?',
        answer:
          'For a script on its own, a GitHub Actions workflow with a schedule, if a late run doesn’t matter. For a run that must happen, a Render cron job, from $1 a month. If the script is part of a web app that is already online, let a service such as cron-job.org call a protected route on it.',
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
      {
        question: 'Can a scheduled job run twice or be skipped?',
        answer:
          'Yes, on every host in some case. GitHub may drop queued scheduled runs under high load, Railway skips a run while the previous one is still active, and Heroku Scheduler occasionally misses a job and very rarely runs one twice. Record each run id in a table before doing the work, and recompute results instead of incrementing them, so a doubled or missed run does no harm.',
      },
    ],
  },
  {
    slug: 'railway-alternatives',
    alternativesTo: 'railway',
    title: '8 best Railway alternatives for APIs, workers and databases',
    summary:
      'Eight Railway alternatives by need: fixed prices, more regions, your own cloud or self-hosting. With worker, database and cost tables, and when to stay.',
    publishedOn: '2026-11-24',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best Railway alternative?',
        answer:
          'It depends on why you are leaving. Render is the closest like-for-like move, Fly.io suits apps that must run in several regions, Northflank can run in your own cloud account, and Gregale suits small teams that want gradual releases with automatic rollback and apps that stop billing when idle.',
      },
      {
        question: 'What does Railway cost for a team of five?',
        answer:
          'From $20 a month. Pro has unlimited seats and includes $20 of usage, and in our model an API, a worker and Postgres with a staging copy stay inside it. A Hobby workspace is for one developer. Render comes to $65 for the same two copies, and Gregale to $30 on Pro, or about $100 on Scale when a worker polls the database all day.',
      },
      {
        question: 'What is the biggest competitor of Railway?',
        answer:
          'Render is the most similar service: both deploy web services, workers and PostgreSQL from a Git repository. The main difference is the bill: Render charges a fixed price per instance, and Railway charges for the memory and CPU you use.',
      },
      {
        question: 'Is there a self-hosted alternative to Railway?',
        answer:
          'Yes. Coolify is an open-source dashboard that deploys apps and databases to servers you own. Self-hosting it is free, but you pay for, patch and back up the servers.',
      },
      {
        question: 'Which Railway alternative has a free plan?',
        answer:
          'Gregale, Render, Fly.io, Northflank and Google Cloud Run all have a free option. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. DigitalOcean App Platform is free for static sites only, and Heroku has no free plan.',
      },
      {
        question: 'Does Railway have a spending limit?',
        answer:
          'Yes. You can set a hard limit on usage, and Railway takes all your workloads offline when you reach it. On Gregale, paid plans start with a cap on overage already set.',
      },
      {
        question: 'Why does my Railway service not sleep when Serverless is on?',
        answer:
          'Something in it still sends packets. Railway counts open database connections, connection poolers, telemetry, time checks and traffic to your other services, and a service sleeps only 5 to 10 minutes after the last one. Go, SQLAlchemy and HikariCP keep database connections open by default. The setting also needs a new deployment before it works.',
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
    title: 'Heroku alternatives in 2026: 10 hosts and what they cost',
    summary:
      'Render, Railway, Fly.io, DigitalOcean, Northflank, Google Cloud Run, AWS Elastic Beanstalk, Dokku, Coolify and Gregale compared with Heroku: which to pick, what a web process, worker and Postgres cost on each, and how to move without losing data.',
    publishedOn: '2026-11-24',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Heroku?',
        answer:
          'Render is the closest match: Git deploys, managed Postgres and a fixed price per instance. Railway suits several databases next to the app, Fly.io has the lowest price for processes that run all month, and Gregale suits small teams that want to keep the Procfile and stop paying while apps are idle.',
      },
      {
        question: 'What does Heroku cost for a team of five?',
        answer:
          '$19 a month for two Basic dynos and the smallest Postgres. A Heroku Team of up to 25 members adds nothing, but it can’t use Eco dynos. The same stack is from $20 on Railway Pro, $45 on Render with its Pro workspace, and $30 on Gregale Pro with the database awake up to about 10 hours a day.',
      },
      {
        question: 'Is Heroku shutting down?',
        answer:
          'No. On February 6, 2026 Heroku published a post that many people read as the end. It rewrote the post on December 4, 2026: Heroku isn’t changing for customers who pay by card, new customers can still sign up, and it will keep maintaining and improving the platform. New Enterprise contracts are only available in limited cases.',
      },
      {
        question: 'Which Heroku alternative has a free plan?',
        answer:
          'Gregale, Render, Railway, Fly.io, Northflank and Google Cloud Run all have a free option. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. Heroku itself has no free plan: its lowest price is the $5 Eco plan, which sleeps after 30 minutes idle.',
      },
      {
        question: 'Which Heroku alternative costs the least?',
        answer:
          'For a web process, a worker and Postgres that all run all month, Fly.io comes to $11.38, DigitalOcean to $17, Heroku itself to $19 and Render to $20 plus storage. For apps that are idle most of the day, Gregale Hobby covers them for $10.',
      },
      {
        question: 'Can I move a Heroku app without code changes?',
        answer:
          'Usually, yes. An app that reads PORT and its config vars runs on any of these hosts. Gregale also reads the same Procfile, including its release command, and builds Node, Python and Go without a Dockerfile. Scheduler jobs and add-ons are the parts to replace.',
      },
      {
        question: 'Is there a self-hosted Heroku alternative?',
        answer:
          'Yes. Dokku is an open-source PaaS that calls itself an alternative to Heroku: you git push to your own server and it builds the app with Heroku buildpacks. Coolify does the same from a web dashboard. Both are free to self-host, but you rent, pay for and patch the server.',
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
    title: 'Render alternatives in 2026: 8 hosts compared on price and fit',
    summary:
      '8 Render alternatives compared: what each costs with a database, which Render features it replaces, and how to move the app before the data.',
    publishedOn: '2026-11-24',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best Render alternative?',
        answer:
          'It depends on why you are leaving. Railway fits memory needs between Render’s sizes and usage billing, Fly.io and Google Cloud Run fit apps that need other regions, DigitalOcean App Platform has the lowest fixed price, Northflank can run in your own cloud account, and Gregale fits paid apps that are idle part of the day.',
      },
      {
        question: 'What does Render cost for a team of five?',
        answer:
          'For an API, a worker and Postgres, $45 a month plus storage: $25 for the Pro workspace, which has no limit on people, two $7 instances and a $6 database. The same setup is $25 on DigitalOcean and from $20 on Railway Pro. On Gregale it is $30 on Pro while the database is awake up to about 10 hours a day, and $99 on Scale if it is busy day and night.',
      },
      {
        question: 'Which Render alternative does not charge for idle apps?',
        answer:
          'On Gregale an idle app pauses about a second after its last request and is not billed while paused, on every plan. Google Cloud Run with request-based billing charges only while a service handles requests. Fly.io Machines can stop when idle and then bill only their root filesystem. Render paid instances run, and bill, all the time.',
      },
      {
        question: 'Is there a Render alternative with automatic rollback?',
        answer:
          'Gregale sends every production release to 1%, then 10%, 50% and 100% of traffic and rolls it back on its own if the new version returns more 5xx errors, on every plan (in beta). In our test a version that answered every API call with 500 failed 1 of 991 requests before it was withdrawn. Render, Railway and Heroku switch all traffic to a healthy new version and leave rollback to you.',
      },
      {
        question: 'Does Render still have a free plan?',
        answer:
          'Yes. A free web service has 512 MB, spins down after 15 minutes without traffic and takes about a minute to wake. Each workspace gets 750 free instance hours a month, and a free Render Postgres database expires 30 days after you create it.',
      },
      {
        question: 'Can I leave Render and keep Render Postgres for a while?',
        answer:
          'Yes. Render Postgres has an external URL that accepts connections from other hosts. Queries then cross the public internet, so they are slower, and the answers count toward Render’s outbound bandwidth. Move the database once the app runs well on the new host.',
      },
    ],
  },
  {
    slug: 'flyio-alternatives',
    alternativesTo: 'fly',
    title: 'Fly.io alternatives in 2026: 8 hosts by price and region',
    summary:
      'Fly.io is closing 11 of its 17 regions in early 2027. Which of 8 hosts cover them, what each costs, and what your fly.toml says about the move.',
    publishedOn: '2026-11-24',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best Fly.io alternative?',
        answer:
          'If your Fly.io region is closing, Google Cloud Run covers the most of those cities, and DigitalOcean App Platform covers Amsterdam, Toronto, Sydney and New York at a fixed price. Render and Railway fit teams that want Git deploys without managing Machines. Gregale fits small teams that want Firecracker isolation, gradual releases and idle apps that stop billing, in one region.',
      },
      {
        question: 'What does Fly.io cost for a team of five?',
        answer:
          '$250 a month. The Developer plan has no monthly fee and holds up to 3 users, so a fourth person means the Team plan, which includes $150 of usage and has no limit on people. For comparison, Railway Pro starts at $20, and Render’s Pro workspace at $25 plus the instances. Gregale Pro is $30 for up to 50 people.',
      },
      {
        question: 'Which Fly.io regions are closing in 2027?',
        answer:
          'Amsterdam, Chicago, Dallas, Johannesburg, Los Angeles, Paris, São Paulo, Secaucus, Stockholm, Sydney and Toronto. Fly.io keeps San Jose, Ashburn, London, Frankfurt, Singapore and Tokyo. Managed Postgres clusters start moving on January 15, 2027 and other workloads on February 1, and Fly.io expects to finish by the end of March.',
      },
      {
        question: 'Will my app get slower when Fly.io moves it to another region?',
        answer:
          'A little, if the app and its database move together: each request travels further once. Much more if only one of them moves, because every query then makes the trip. In our test, a page with 20 queries took 0.6 seconds with the database close to the app and 6.2 seconds when all 20 calls crossed the Atlantic.',
      },
      {
        question: 'Does Fly.io still have a free plan?',
        answer:
          'Yes, a small one. With a card on file you get $5 of usage a month, up to 3 Machines and one user. Without a card you get a $1 credit, and each Machine stops after 5 minutes. Once a month’s use passes the $5, the organization moves to the pay-as-you-go Developer plan.',
      },
      {
        question: 'Is there a Fly.io alternative that also uses Firecracker microVMs?',
        answer:
          'Yes. Gregale runs every app instance in its own Firecracker microVM, like Fly.io Machines, but manages the instances for you and pauses idle apps automatically. It runs in one region, near Montreal, where Fly.io keeps six.',
      },
      {
        question: 'Can I move a Fly.io app to Gregale?',
        answer:
          'Usually. If your app builds from a Dockerfile, Gregale can run that image. Apps that rely on a Fly.io volume need their files moved to managed PostgreSQL or object storage, because Gregale instances have no durable local disk.',
      },
      {
        question: 'Which is better: Render, Railway or Fly.io?',
        answer:
          'Render for fixed prices and the least to learn, Railway for several databases next to the app with usage billing, and Fly.io for the lowest price on something always on, or servers on several continents.',
      },
    ],
  },
  {
    slug: BEST_CLOUD_AGENTS_SLUG,
    title: 'Best cloud platform for AI coding agents in 2026',
    summary:
      'Which host to give Claude Code, Codex or Cursor: Gregale, Vercel, Railway, Render, Fly.io and Cloud Run compared on previews, gradual releases, keys and spending limits.',
    publishedOn: '2026-11-25',
    updatedOn: '2026-12-25',
    faq: [
      {
        question: 'What is the best cloud platform for AI coding agents?',
        answer:
          'It depends on what the agent ships. For a backend that the agent deploys and changes on its own, Gregale gives each agent its own key, budget and approval rules. For a Next.js frontend, Vercel. For services inside Google Cloud, Cloud Run. For a simple app where a person clicks deploy, Railway or Render.',
      },
      {
        question: 'Which AI coding agents create a deploy preview for every change?',
        answer:
          'Usually the host creates it. Claude Code on the web, Codex and Cursor’s cloud agents open pull requests, and Vercel, Netlify, Railway, Render and Gregale can build a preview for each one. On Railway you turn it on, and on Render it needs the Pro workspace plan.',
      },
      {
        question: 'How do I roll out a new AI model to my agents gradually?',
        answer:
          'Put both models behind one address, such as an AI gateway, and send about one call in ten to the new one. Compare errors, speed and cost, then raise the share or set it back to zero. This needs no new release of your app.',
      },
      {
        question: 'Why should an AI coding agent not use my personal cloud login?',
        answer:
          'Because everything your login can do is then one mistake away. A key made for the agent can be limited, listed separately and deleted. On Gregale, `gregale key create coding-agent --agent --approvals all` makes a key that asks a person before deletes, production, credential and billing changes.',
      },
    ],
  },
  {
    slug: 'cloud-run-alternatives',
    alternativesTo: 'cloud-run',
    title: 'Google Cloud Run alternatives in 2026: 8 platforms compared',
    summary:
      'Cloud Run alternatives by reason: Azure Container Apps and ECS Express Mode, Render, Railway, Fly.io, Northflank, DigitalOcean and Gregale, with real prices.',
    publishedOn: '2026-11-25',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best Google Cloud Run alternative?',
        answer:
          'It depends on why you’re leaving. Render, Railway and Gregale put the app and its database in one place. Azure Container Apps is the closest match on another big cloud, Fly.io gives containers a real disk, and Northflank runs in your own cloud account.',
      },
      {
        question: 'What does Cloud Run cost for a small team with a worker and a database?',
        answer:
          'About $21 a month at the low end: an API inside the free amount, a worker pool with 1 vCPU at $11.61, and the smallest Cloud SQL instance with 10 GB at $9.37. Google charges nothing per person. That database size has no SLA; the next one brings the total to about $39.',
      },
      {
        question: 'Can I run a Cloud Run container on another host?',
        answer:
          'Yes, if it listens on 0.0.0.0 and the PORT variable, which Cloud Run already requires. We ran Google’s own hello image on Gregale without a change, live in 20.5 seconds. Google credentials, the Cloud SQL socket and variables such as K_SERVICE don’t come along.',
      },
      {
        question: 'What is the AWS equivalent of Google Cloud Run?',
        answer:
          'Amazon ECS Express Mode is the nearest for new customers: you give it an image and two IAM roles, and it creates a Fargate service with a URL and autoscaling. It keeps at least one task running by default. AWS App Runner stopped taking new customers on April 30, 2026.',
      },
      {
        question: 'What is the Azure equivalent of Google Cloud Run?',
        answer:
          'Azure Container Apps. It scales to zero, and its free monthly allowance is the same size: 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests. An HTTP request can last 4 minutes there, against 60 on Cloud Run.',
      },
      {
        question: 'Is Cloud Run expensive?',
        answer:
          'Not for a quiet API: the free allowance covers about 50 hours a month of one busy vCPU. The bill grows with minimum instances, instance-based billing and Cloud SQL, which bills around the clock.',
      },
      {
        question: 'Which Cloud Run alternative also scales to zero?',
        answer:
          'Azure Container Apps does, Fly.io Machines can stop when idle, and Gregale pauses an app about a second after its last request. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month, and Hobby adds managed Postgres for $10 a month.',
      },
      {
        question: 'How do I stop cold starts on Azure Container Apps?',
        answer:
          'Set minReplicas to 1. With 0.25 vCPU and 0.5 GiB, one idle replica costs about $4 a month after the free allowance. A smaller image and a registry in the same region make the remaining cold starts shorter.',
      },
    ],
  },
  {
    slug: 'vercel-alternatives',
    alternativesTo: 'vercel',
    title: 'Vercel alternatives for backends and full-stack apps in 2026',
    summary:
      'Netlify and Cloudflare Workers for the frontend, Render, Railway, Fly.io, Google Cloud Run, Northflank, DigitalOcean and Gregale for the backend: what each costs a team of five, and how to move only the backend off Vercel.',
    publishedOn: '2026-11-25',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Vercel?',
        answer:
          'For the frontend, Netlify: the same Git deploys and previews, with no charge per member on Pro. For a backend with Postgres and workers, Render for fixed prices, Railway for usage billing, or Gregale when the backend is idle most of the day.',
      },
      {
        question: 'What does Vercel cost for a team of five?',
        answer:
          'Five developers who deploy are $100 a month on Pro, with $20 of usage in it, and the database is a separate bill. Viewers are free. With an API, a worker and Postgres included, Render is $45 plus storage, Railway from $20, and Gregale $30 on Pro or $99 on Scale if the database is busy day and night.',
      },
      {
        question: 'Is Netlify better than Vercel?',
        answer:
          'For a site that isn’t Next.js, or a team where many people deploy, often yes: Netlify Pro is $20 a month with unlimited members. For Next.js, Vercel supports every feature first, while the Next.js docs list Netlify’s integration as not verified yet.',
      },
      {
        question: 'Can I host the frontend on Vercel and the backend somewhere else?',
        answer:
          'Yes, and it is the usual first step. Run the API, worker and database on another host, then add a rewrite in next.config.js so the browser still calls your own domain. Pick a region near your Vercel functions, which run in Washington, D.C. unless you change it.',
      },
      {
        question: 'Does a rewrite to another backend remove Vercel’s time limits?',
        answer:
          'Not completely. The function limit no longer applies, but Vercel waits at most 120 seconds for the other server, and next start on your own server waits 30 seconds by default. For slower work, start a job and poll for the result, or call the backend’s own address.',
      },
      {
        question: 'Can I run Next.js without Vercel?',
        answer:
          'Yes. The Next.js docs say a Node.js server or a Docker container supports all Next.js features, image optimization included. You bring your own CDN, and with more than one instance you need a shared cache and one encryption key for Server Functions.',
      },
      {
        question: 'Which Vercel alternative has a free plan for a backend?',
        answer:
          'Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. Render, Railway, Fly.io, Google Cloud Run and Northflank also have free options, each with its own limits on sleep, usage or a card on file.',
      },
    ],
  },
  {
    slug: 'northflank-alternatives',
    alternativesTo: 'northflank',
    title: 'Northflank alternatives in 2026: 9 platforms compared',
    summary:
      'Porter, Qovery, Render, Railway, Fly.io, Cloud Run, Koyeb, DigitalOcean and Gregale compared: own-cloud fees, the same app’s cost, releases and regions.',
    publishedOn: '2026-11-25',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best Northflank alternative?',
        answer:
          'It depends on your cloud account. If apps must run in it, compare Porter and Qovery. If not, Render has a fixed price, Fly.io has several regions, and Gregale rolls bad releases back by itself and stops billing idle apps.',
      },
      {
        question: 'Does Northflank charge per user?',
        answer:
          'No. Every plan has unlimited users, and two small services with a Postgres come to $23.97 a month. Some alternatives do count people: Qovery has 3 users on Starter and 10 on Growth, which is $899 a month billed yearly, and Fly.io needs its $250 Team plan from the fourth person.',
      },
      {
        question: 'Is Northflank legit?',
        answer:
          'Yes. It is an established platform with public prices and documentation. It had a security incident on October 30, 2026, in which 1.8% of stored secret values were copied, and it published a detailed report. If you used it then, replace your keys at each provider.',
      },
      {
        question: 'Is Northflank free?',
        answer:
          'It has a free Sandbox with 2 services, 2 jobs and 1 database that stay on, up to $20 of resources a month, and it asks for a payment method. After that, 0.5 vCPU with 1 GB costs $12 a month.',
      },
      {
        question: 'Which Northflank alternatives run in my own cloud account?',
        answer:
          'Porter runs in AWS, Google Cloud and Azure for $13 per vCPU and $6 per GB of memory a month. Qovery runs in AWS, Google Cloud, Azure and Scaleway, from $299 a month, or free on one cluster that you run. Gregale, Render, Railway and Fly.io don’t.',
      },
      {
        question: 'What can replace Kubernetes for a small team?',
        answer:
          'A host that runs containers for you, such as Google Cloud Run, Render, Fly.io or Gregale. You give it an image or a repository, and it handles servers, certificates and restarts. Docker Compose on one server also works for small apps.',
      },
      {
        question: 'Which Northflank alternative stops billing when an app is idle?',
        answer:
          'Gregale pauses an app about a second after its last request and stops billing. Google Cloud Run and Koyeb can scale to zero, and Fly.io Machines can stop when idle.',
      },
      {
        question: 'How long does it take to replace a leaked key in all apps?',
        answer:
          'On Gregale, one command changed a key that four apps shared, and all four used the new one after 4.2 seconds. Make the new key at its provider first and delete the old one there. A new value in the host alone does not cancel the leaked key.',
      },
    ],
  },
  {
    slug: 'coolify-alternatives',
    alternativesTo: 'coolify',
    title: 'Coolify alternatives in 2026: pricing, licenses and hardening',
    summary:
      'Dokploy, Komodo, Dokku, CapRover, Kamal, Forge and managed platforms next to Coolify: license, price per server, who hardens the VPS, and AI agent deploys.',
    publishedOn: '2026-11-26',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'How much does Coolify cost?',
        answer:
          'Self-hosted Coolify is free, with every feature included. Coolify Cloud costs $5 a month for up to 2 connected servers plus $3 a month for each additional server, or 20% less billed yearly. Either way, you also pay for the servers your apps run on.',
      },
      {
        question: 'What does Coolify cost for a team of five?',
        answer:
          'The same as for one person. Teams and members are unlimited, so you pay for the server, for example $24 a month for 4 GB at DigitalOcean, and $5 more if Coolify hosts the dashboard. Other panels do count people: Laravel Forge needs its $39 Business plan to share a server, and Easypanel its $23.99 Growth plan.',
      },
      {
        question:
          'Which free, self-hosted alternative to Coolify is open source down to the server agent?',
        answer:
          'Komodo. Its central server and its Periphery agent are both GPL 3.0, it builds from Git repositories, and it has no paid edition or server limit. Coolify and its Sentinel agent are both Apache 2.0 too. Kamal and Dokku are MIT and need no separate agent.',
      },
      {
        question: 'Is there a Coolify alternative with a flat price per app on my own VPS?',
        answer:
          'We found none that charges per app. Panels charge per server: Coolify Cloud $5 a month for two, Dokploy Connect from $4.50 each, Hatchbox $15 each with unlimited apps. The price stays the same when traffic goes up, but the server does not grow. For a fixed price per app without a server, Render starts at $7 a month per web service.',
      },
      {
        question: 'Which Coolify alternative hardens an Ubuntu VPS automatically?',
        answer:
          'Laravel Forge blocks every port except 22, 80 and 443 with UFW and applies security updates every week on the servers it sets up. Coolify can turn on automatic security updates, but the firewall and SSH settings are up to you. Ports published by Docker go around UFW, so use the firewall of your server provider.',
      },
      {
        question: 'Can an AI coding agent deploy to my VPS with Coolify?',
        answer:
          'Yes. Coolify has a built-in MCP server, and the agent can do only what its API token allows. Give it read and deploy permissions but not write. Dokploy has an official MCP server too. Neither charges for traffic, but your server provider may above its allowance.',
      },
      {
        question: 'When should I stay on Coolify instead of moving to a managed platform?',
        answer:
          'Stay when your apps are busy all day, fit on one or two servers, need files on local disk, or when you want full control of the server. A managed platform makes sense when apps are quiet most of the day or nobody wants to look after a server.',
      },
      {
        question: 'Is Dokploy or Coolify better?',
        answer:
          'Coolify has every feature in its free edition, including sign-in through an outside provider, and costs less when Coolify hosts the dashboard for several servers. Dokploy has the better support for running one app in copies on several servers with Docker Swarm.',
      },
    ],
  },
  {
    slug: 'cloudflare-workers-alternatives',
    alternativesTo: 'cloudflare-workers',
    title: 'Cloudflare Workers alternatives in 2026',
    summary:
      'Cloudflare Workers alternatives by the limit you hit: memory, CPU, Python, Docker or Postgres. Prices, limits and what one API costs on eight platforms.',
    publishedOn: '2026-11-26',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Cloudflare Workers?',
        answer:
          'It depends on the limit you hit. For Docker images and native packages, use Google Cloud Run, Fly.io or Gregale. For functions with a frontend, Vercel. For functions on AWS, Lambda. For edge code, Fastly Compute or Bunny.',
      },
      {
        question: 'What does a team of five pay for Workers and Postgres?',
        answer:
          'Workers Paid is $5 a month for the account, with no charge per member. PostgreSQL comes from another company: $19.35 a month for Neon’s smallest size awake all month, or $25 for Supabase Pro. Gregale has both on one plan, for $30 on Pro if the database rests at night, or $99 on Scale if it doesn’t.',
      },
      {
        question: 'What are some free alternatives to Cloudflare Workers?',
        answer:
          'Fastly Compute includes 10 million requests a month, AWS Lambda 1 million and Google Cloud Run 2 million. Supabase Edge Functions include 500,000 calls. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a month. You can also run workerd on your own server.',
      },
      {
        question: 'Who is Cloudflare’s biggest competitor?',
        answer:
          'For edge code it is Fastly Compute, and AWS with Lambda and CloudFront. For apps that outgrow Workers, people compare Google Cloud Run, Vercel and Fly.io. No single company replaces all Cloudflare products.',
      },
      {
        question: 'Can Cloudflare Workers run Python and Docker?',
        answer:
          'Python yes, through Pyodide: FastAPI works, but packages with C or Rust code need a WebAssembly build. Docker images don’t run in a Worker. They run in Cloudflare Containers, from $5 a month plus usage.',
      },
      {
        question: 'Can I run Cloudflare Worker code on a normal Node.js server?',
        answer:
          'Yes, with a small server file around it. In our test a Hono Worker ran unchanged in a container: routes, JSON and Web Crypto worked. Bindings such as D1 don’t exist there, and work started with waitUntil can stop halfway on a host that pauses idle apps.',
      },
      {
        question: 'Is there an open-source Cloudflare Workers alternative?',
        answer:
          'Yes. workerd is the Workers runtime itself, under Apache 2.0, and OpenWorkers and Tako run the same kind of code on your own server. You don’t get an edge network with them.',
      },
      {
        question: 'Is Deno Deploy still an alternative?',
        answer:
          'Not for a new app. The Deno team is joining Cloudflare, and Deno Deploy shuts down in April 2027.',
      },
      {
        question: 'When should I stay on Cloudflare Workers?',
        answer:
          'When your code fits in 128 MB, needs little CPU and serves users in many countries. For a small API that is busy all day it is also one of the lowest prices.',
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
    title: 'AWS App Runner alternatives in 2026: what to use now',
    summary:
      'App Runner closed to new customers on April 30, 2026. What to use instead, on AWS and outside it, what each costs for one small service, and how to move without downtime.',
    publishedOn: '2026-11-26',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'Is AWS App Runner still available?',
        answer:
          'Only to existing customers. AWS closed App Runner to new customers on April 30, 2026. Existing customers can keep using it and create new services, but AWS plans no new features.',
      },
      {
        question: 'What does a small team pay after App Runner?',
        answer:
          'For an API, a worker and Postgres, about $60 a month on ECS Express Mode with a small RDS database, before addresses and traffic. AWS adds nothing per person. Outside AWS the same three parts are $25 on DigitalOcean, $45 on Render, and $30 on Gregale Pro if the database is awake up to about 10 hours a day.',
      },
      {
        question: 'Is AWS App Runner shutting down?',
        answer:
          'AWS has not announced a shutdown date. It keeps working on security and availability for existing customers, and recommends Amazon ECS Express Mode.',
      },
      {
        question: 'What replaces AWS App Runner?',
        answer:
          'Inside AWS, Amazon ECS Express Mode: one command with a container image and two IAM roles creates a Fargate service with a load balancer and scaling. Outside AWS, Google Cloud Run is the closest match; Render, Railway, Fly.io, DigitalOcean App Platform, Northflank and Gregale run the same container.',
      },
      {
        question: 'Is ECS Express Mode more expensive than App Runner?',
        answer:
          'For one small, mostly idle service, yes. With 0.25 vCPU and 0.5 GB, App Runner costs about $3 a month, and Express Mode about $25 because a Fargate task and a load balancer run all the time. Up to 25 Express services can share a load balancer.',
      },
      {
        question: 'Can ECS Express Mode build from source code?',
        answer:
          'No. It deploys a container image. If App Runner builds from your repository today, you first need a step that builds an image and pushes it to a registry.',
      },
      {
        question: 'Why does my idle App Runner service show CPU charges?',
        answer:
          'Often because of an uptime check. App Runner bills at least one minute of CPU each time an idle instance starts to handle requests. A check every five minutes adds up to 146 CPU-hours a month, which is $9.34 for 1 vCPU and $2.34 for 0.25 vCPU in US East.',
      },
      {
        question: 'Does pausing App Runner save money?',
        answer:
          'It stops the memory charge while paused. For a 2 GB service paused on weekday nights and weekends, that saved $6.57 of a $30.04 month in our model, and nothing answers requests while it is paused.',
      },
    ],
  },
  {
    slug: REALTIME_SCALE_ZERO_SLUG,
    title: 'Host a WebSocket app that scales to zero without dropping connections',
    summary:
      'Gregale holds the WebSocket connections while your app sleeps, and wakes it when someone writes. Tested for seven minutes with one small Node.js app.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-28',
    faq: [
      {
        question:
          'Can I host a WebSocket app on a platform that scales to zero without dropping connections?',
        answer:
          'Yes, if the platform holds the connections and not your app. Gregale’s managed realtime does that (beta, from the Hobby plan). In our test a client stayed connected while the app slept, and a message reached it in half a second without waking the app.',
      },
      {
        question: 'What wakes the app?',
        answer:
          'A client that connects, writes or leaves. Your app gets a normal web request for each. Messages that you send to clients don’t need the app to be awake.',
      },
      {
        question: 'Does it work with Socket.IO?',
        answer:
          'No. Socket.IO uses its own protocol, so it needs a server that stays awake. You can run one on Gregale with gregale app my-app --websocket-enabled.',
      },
      {
        question: 'What happens to messages while someone is offline?',
        answer:
          'They don’t get them. Save each message in your database and load the last ones after every connect. Saved history on Gregale’s side is in preview.',
      },
      {
        question: 'What does an open connection cost?',
        answer:
          'Nothing extra. Hobby includes 200 open connections, Pro 1,000 and Scale 5,000. Messages count toward your monthly traffic.',
      },
      {
        question: 'How can I tell if my SSE response is buffered?',
        answer:
          'Have your test endpoint send events a known interval apart. Measure the arrival of each complete event and when the response ends. If the events all arrive near the end, the path has not demonstrated incremental delivery.',
      },
    ],
  },
  {
    slug: INBOUND_WEBHOOKS_SLUG,
    title: 'Never miss a Stripe webhook while your server is down',
    summary:
      'Accept Stripe webhooks while your app sleeps or restarts. We broke the receiver for 4 minutes and every event still arrived, once. Setup, retries and limits.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I make sure I never miss a Stripe webhook while my server is down?',
        answer:
          'Put a receiver in front of your app that is always awake. On Gregale (Hobby, Pro and Scale), it checks Stripe’s signature, stores the event, answers 202 and then delivers it to your app, with new tries if your code fails.',
      },
      {
        question: 'Doesn’t Stripe try again by itself?',
        answer:
          'Yes, for up to three days, so one short outage doesn’t lose events. The breaks between its tries get longer, though, and a slow server gets the same event again while the first run is still working. A receiver answers at once, drops the duplicates and tries again within seconds.',
      },
      {
        question: 'How often does Gregale try to deliver an event?',
        answer:
          '3 times on Hobby, 10 on Pro and 25 on Scale. By default the first three tries are over in about 5 seconds. Set base_seconds in the retry_policy of your gregale.yaml to spread them out. With 15 seconds, our tries came after 0, 15 and 46 seconds.',
      },
      {
        question: 'Do I still check the Stripe signature in my code?',
        answer:
          'No. Gregale checks it before it accepts the event. Your code checks that the header x-faas-invocation-source says inbound_webhook. Nobody outside can set that header.',
      },
    ],
  },
  {
    slug: EDGE_CACHE_SLUG,
    title: 'Cache API responses at the edge without setting up Cloudflare or Varnish',
    summary:
      'One command caches a public API route. In our test 224 requests reached the app 5 times, and the cache still answered while the app was asleep.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question:
          'How can I cache my API responses at the edge without setting up Cloudflare or Varnish myself?',
        answer:
          'On Gregale, run gregale edge cache for the route and say how long a copy may live. Gregale then answers repeat visitors in front of your app. In our test on December 26, 2026, 224 requests in a minute reached the app five times. It is in beta from the Hobby plan.',
      },
      {
        question: 'Can the cache answer while my app is asleep?',
        answer:
          'Yes. After 100 seconds without a visitor our app was asleep. The cache answered in half a second and the app stayed asleep, because the rule used --refresh-only-when-awake.',
      },
      {
        question: 'Can a cache show one customer’s data to another?',
        answer:
          'Not through a login. A request with an Authorization header or any cookie always goes to your app, and an answer marked private is never kept. Don’t cache a page that shows private data to anyone who has the link.',
      },
      {
        question: 'How do I clear one product from the cache?',
        answer:
          'Send a Cache-Tag header such as product:42 with the answer, and run gregale edge cache purge my-shop --tag product:42 after a change. The next visitor gets a new answer from your app.',
      },
      {
        question: 'Is this the same as a worldwide CDN?',
        answer:
          'No. The copies sit next to your app in one region. That takes work off the app, but it doesn’t shorten the way to a visitor on another continent.',
      },
    ],
  },
  {
    slug: OUTBOUND_RELAY_SLUG,
    title: 'Call Stripe, OpenAI and other APIs without a key in your app',
    summary:
      'Give the key to Gregale, not to your app. See what one app could and could not do in a real test, how to set it up, and when it doesn’t fit.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How can my app call Stripe or OpenAI without holding the key?',
        answer:
          'On Gregale you store the key on your account and connect the app. The app sends its request to the local address in GREGALE_OUTBOUND_URL, and Gregale adds the key on the way out. It is in beta on Hobby, Pro and Scale.',
      },
      {
        question: 'What can I limit?',
        answer:
          'The methods and paths an app may use, calls per second, calls at the same time and calls per day, for the provider and for each app. In our test, 15 of 20 calls sent at once were refused with 429 because the limit was 5.',
      },
      {
        question: 'Does it work with every library?',
        answer:
          'It works when the library lets you set the base address and the provider takes its key in the Authorization header. Providers that want each request signed, or a client certificate, need the key in the app.',
      },
      {
        question: 'Can a test copy of my app send real email with it?',
        answer:
          'No. Pull request previews and staging are refused. Give them a test key of their own.',
      },
    ],
  },
  {
    slug: OPENAPI_GATE_SLUG,
    title: 'Catch breaking OpenAPI changes before they get deployed',
    summary:
      'Diff your OpenAPI spec with gregale api spec diff, exiting 2 on a confirmed break and 3 on an ambiguous one, and probe up to ten x-gregale-hosting-check: true GET routes on the exact candidate before it goes live.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'How can I catch breaking API changes before they get deployed?',
        answer:
          'Import your OpenAPI description with `gregale api spec import`, then diff a change against it with `gregale api spec diff`: a confirmed break, such as dropping a required response field, exits with code `2` and blocks promotion, and an ambiguous schema edit exits `3`. It can also probe up to ten read-only routes on the new version before traffic moves.',
      },
      {
        question: 'Does Gregale read my OpenAPI file automatically on every deploy?',
        answer:
          'No. The gate only compares against the description you last imported or applied; it doesn’t read a file out of your source tree. Update the description in the same commit as the code, or a real break can deploy unnoticed because there is nothing new to compare against.',
      },
      {
        question: 'Does the diff catch every breaking change?',
        answer:
          'No. In our tests it caught removed and retyped response fields, removed operations and a new enum value. It did not flag a new required query parameter or request-body field, which breaks callers just as much, so review those by eye.',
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
      'Write a process that waits for days as one function in Node.js, Python or Go. Steps are retried, and your app sleeps during the wait. Tested with a refund.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question:
          'I need reliable multi-step background workflows with retries. Is there something simpler than Temporal?',
        answer:
          'If your app runs on Gregale, yes. You write the process as one normal function in Node.js, Python or Go, and Gregale saves each finished step, retries failed ones and continues after a wait. There is no extra server. It is in beta from the Hobby plan ($10 a month).',
      },
      {
        question: 'Does my app keep running while a workflow sleeps for days?',
        answer:
          'No. The app can sleep during the wait. In our test Gregale started it again when the time was up, and the process continued from the next step. The longest wait is 30 days on Hobby, 90 on Pro and 365 on Scale.',
      },
      {
        question: 'Can a step run twice?',
        answer:
          'Yes, now and then. A step runs at least once. Pass the key that Gregale gives each step to your payment provider or database, so a second try is ignored.',
      },
      {
        question: 'How do I wait for a person to approve something?',
        answer:
          'Use wf.waitForEvent in the function, and send the event from your admin page or with gregale workflow events. In our test the refund ran within a second of the approval.',
      },
      {
        question: 'When is Temporal the better choice?',
        answer:
          'When one run needs more than 1,000 steps, when your workflows run in several clouds, or when you can’t use a beta feature for this work.',
      },
    ],
  },
  {
    slug: 'temporal-alternatives',
    title: 'Temporal Cloud alternatives in 2026: managed and open source',
    summary:
      'Eleven workflow engines compared: who runs your code, what 10,000 and 100,000 orders cost, which licenses are open source, and a crash test in production.',
    publishedOn: '2026-12-06',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Temporal Cloud?',
        answer:
          'It depends on who should run your code. Trigger.dev, Cloudflare Workflows, AWS Lambda durable functions and Gregale run it for you. Inngest and Upstash Workflow call your app over HTTP where it already lives. Hatchet and DBOS are MIT licensed and can run on your own servers. If you use queries, updates or child workflows, staying on Temporal is usually less work.',
      },
      {
        question: 'Does Temporal Cloud charge per user?',
        answer:
          'Its price list has no charge per user, and roles, SAML sign-in and audit logs are in the base plan. Some alternatives count people: DBOS Pro holds 2, and Inngest and Trigger.dev hold 5 on their free plans. Gregale includes 10 people on Hobby, 50 on Pro and 200 on Scale.',
      },
      {
        question: 'Which Temporal alternatives are open source?',
        answer:
          'Hatchet and DBOS Transact are MIT licensed, and Conductor and Trigger.dev are Apache 2.0. Temporal itself is MIT. Inngest uses the SSPL, which turns into Apache 2.0 after three years, and Restate uses the Business Source License 1.1. Both of those limit some uses.',
      },
      {
        question: 'How much does Temporal Cloud cost compared with alternatives?',
        answer:
          'For 100,000 orders a month with three steps and one wait each, Temporal Cloud Developer comes to about $20 after its monthly credits, Inngest Pro is $99, Cloudflare Workflows $5, AWS Lambda durable operations $4 and Upstash Workflow $4. With Temporal, Inngest and Upstash you also pay to host your code. Gregale is $30 or $99, depending on how many orders wait at once.',
      },
      {
        question: 'Do I have to run my own servers with Temporal Cloud?',
        answer:
          'Temporal Cloud runs the Temporal Service, but you run the Workers that execute your workflow and activity code. Serverless Workers, which Temporal starts on AWS Lambda or Google Cloud Run when a task queue has work, were in public preview on December 24, 2026.',
      },
      {
        question: 'Can a workflow step run twice after a crash?',
        answer:
          'Yes, so plan for it on any engine: a step is retried when the engine cannot tell whether it finished. In our test on Gregale, a payment step that crashed three times ran five times in total before its result was saved. Every attempt had the same idempotency key, so a payment provider that supports keys would charge once. Steps that had finished were not run again.',
      },
    ],
  },
  {
    slug: 'trigger-dev-alternatives',
    title: 'Trigger.dev alternatives in 2026 for Python, Go and in-app workflows',
    summary:
      'Hatchet, Inngest, DBOS, BullMQ, Temporal, n8n and Gregale compared with Trigger.dev: languages, who runs the code, the cost of the same job, self-hosting.',
    publishedOn: '2026-12-06',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Trigger.dev?',
        answer:
          'For Python or Go tasks, Hatchet or Inngest. For no new service, DBOS on your Postgres. For flows without code, n8n. For an API and its workflows in one app that sleeps between steps, Gregale.',
      },
      {
        question: 'How many team members does Trigger.dev include?',
        answer:
          'Free and Hobby have 5. Pro, at $50 a month, has 25, and each extra person is $20. Inngest has 5 on Free and 15 on Pro, Hatchet 50 once you add a card, and DBOS Pro only 2. Gregale has 10 on Hobby, 50 on Pro and 200 on Scale.',
      },
      {
        question: 'How much does Trigger.dev cost?',
        answer:
          'Free includes $5 of usage a month, Hobby is $10 and Pro is $50, each with the same amount of usage included. A 10-second job on the default machine costs about $0.00036, so 10,000 of them cost $3.63.',
      },
      {
        question: 'Is Trigger.dev better than n8n?',
        answer:
          'For developers, usually yes: the flow is TypeScript in your repository, with reviews and versions. n8n is better when people who don’t write code must change the flow, or when the work is mostly connecting other apps.',
      },
      {
        question: 'Can Trigger.dev run Python?',
        answer:
          'Only as a script that a TypeScript task starts. If you want to write the workflow itself in Python, look at Hatchet, Inngest, DBOS, Temporal or Gregale.',
      },
      {
        question: 'Can I self-host Trigger.dev?',
        answer:
          'Yes, with Docker Compose or Kubernetes, under Apache 2.0. Checkpoints, warm starts and auto-scaling exist only on their cloud, so a task that waits on your own server keeps its machine.',
      },
      {
        question: 'Was Trigger.dev hacked?',
        answer:
          'On November 1, 2026 an attacker got API keys of some customer environments and read their environment variables. Trigger.dev says 0.66% of customers were affected and told by email. Self-hosted installations were not affected.',
      },
      {
        question: 'Is Inngest free?',
        answer:
          'Yes, for 50,000 executions a month and 5 steps at a time. Pro is $99 a month for 1 million executions, then $50 per extra million, falling with volume. You can also host the Inngest server yourself.',
      },
    ],
  },
  {
    slug: 'workflow-human-approval-step',
    title: 'Add a human approval step to a workflow that waits for days',
    summary:
      'Pause a workflow until a person approves with waitForEvent: the run parks with no server for up to 365 days and resumes on an event. Node, Python, Go.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-28',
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
      {
        question: 'How do I stop an AI agent from repeating actions after a crash?',
        answer:
          'Put each model call and each tool call in a workflow step. A finished step returns its recorded result when the run resumes, so the model is not called again for the same plan. Pass the step idempotency key to payment and email APIs, because a step can run more than once.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'What does a workflow with a 3-day sleep cost at 10,000 runs a month?',
        answer:
          'At list prices on December 6, 2026, the engine fee is $0 on the free tiers of Inngest, Trigger.dev, Hatchet and Cloudflare Workers, $0.40 on Upstash or Lambda durable functions, $1.40 on Step Functions, $2.50 on Temporal Cloud and $2.80 on Vercel Workflow. Hosting for the step code is extra on most of them.',
      },
    ],
  },
  {
    slug: 'durable-workflows-python-fastapi',
    title: 'Durable workflows in Python with FastAPI, without Celery or Temporal',
    summary:
      'Write retries, multi-day sleeps and approval waits as one async function in FastAPI: the full app, deploy, production run and local test with the Python SDK.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-28',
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
      {
        question: 'What replaces a Celery chord in a durable workflow?',
        answer:
          'Run the header tasks as steps inside asyncio.gather, then put the chord body after the gather. The gathered results are what the body received.',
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
    slug: 'durable-workflows-nodejs',
    title: 'Durable workflows in Node.js with Hono or Express',
    summary:
      'A Node.js workflow with steps, parallel calls, a sleep and an event, served from Hono or Express, deployed on Gregale and tested with node --test.',
    publishedOn: '2026-12-06',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'How do I add durable workflows to an Express app?',
        answer:
          'Wrap serveWorkflows([...]) with toNodeListener and mount it on POST /WORKFLOW_NAME before express.json(). If the JSON parser runs first, it consumes the request body and the workflow call hangs.',
      },
      {
        question: 'How do I install the Gregale Node SDK?',
        answer: 'Run npm install @gregale/sdk-node. The SDK needs Node 22.10 or newer.',
      },
      {
        question: 'Can I test a Node workflow without deploying it?',
        answer:
          'Yes. runWorkflowLocally(definition, input, { events }) runs it in-process: sleeps finish at once and waits take the events you pass or time out. It works with node --test.',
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
    slug: SECRET_ROTATION_SLUG,
    title: 'Rotate your database password and secrets without restarting your app',
    summary:
      'Change a key while people use your app. In our test the new value was in use after 1.8 seconds and 0 of 100 requests failed. With code for a live reload.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I rotate a secret without downtime?',
        answer:
          'Start new copies of the app with the new value, move the visitors over, and stop the old copies last. On Gregale that is `gregale env rotate --app my-api --from-stdin --restart`. Delete the old key at the provider only after `gregale env list` shows `delivered`.',
      },
      {
        question: 'Can a sleeping app wake up with the old key?',
        answer:
          'No. When a secret changes, Gregale throws away the saved copy of the app’s memory. In our test the first request after the change took 1.69 seconds and already used the new key.',
      },
      {
        question: 'Can an app take a new secret without restarting?',
        answer:
          'Yes, if it is written for it. Add the label `com.gregale.secret-reload-signal` to the image, read the new values when the signal comes, and report back. `--wait-for-ack` waits until every running copy has confirmed. In our test that took 7.2 seconds.',
      },
      {
        question: 'What happens if my app can’t reload secrets?',
        answer:
          'Use `--restart`. It works for every app and needs no code. A command with `--wait-for-ack` fails on purpose when a copy doesn’t confirm, so a script notices it.',
      },
      {
        question: 'Does the old database password stop working at once?',
        answer:
          'No. `gregale postgres bindings rotate BINDING_ID --wait` keeps both logins valid while the list shows `rotation_pending`. Gregale removes the old one after your app has switched.',
      },
    ],
  },
  {
    slug: INTERNAL_SERVICES_SLUG,
    title: 'Let your services talk to each other privately without a VPC or Kubernetes',
    summary:
      'Give each service a private name, decide who may call it, and let it sleep when nobody does. The setup, measured call times, and when you still need a VPC.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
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
      'Declare built-in opentelemetry, sentry or datadog-dogstatsd presets or custom @sha256 sidecars in gregale.yaml with loopback discovery, startup probes, Unix socket directories and per-companion env_secrets allowlists.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-30',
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
          'Declaring `port` binds loopback discovery (`FAAS_WORKLOAD_<NAME>_ADDR`) and also makes the helper reachable from the internet at `<app>--<companion>.<apps domain>`, so a helper with a port has to check its callers itself. Omit `port` to use shared Unix sockets without opening a hostname, or protect `@app` hosts with edge rules.',
      },
      {
        question: 'Can I put my own proxy in front of my app’s real address?',
        answer:
          'Yes, set `primary_ingress: true` on a companion and it takes over the app’s normal hostname. We put Caddy in front of a test app this way and every request to the app’s own address came through it, headers included.',
      },
    ],
  },
  {
    slug: PULL_QUEUE_WORKERS_SLUG,
    title: 'Run queue workers in production without managing RabbitMQ or SQS',
    summary:
      'A queue worker with no RabbitMQ, no SQS and no key inside. We crashed it in the middle of a job, and a new one finished the same job a second later.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question:
          'What’s the easiest way to run queue workers in production without managing RabbitMQ or SQS?',
        answer:
          'Use a platform with a queue built in. On Gregale, the worker is a loop that asks the queue for a job and says when it is done. The number of workers follows the backlog, down to zero. Queues and workers are in beta on Hobby and higher.',
      },
      {
        question: 'How do queue workers sign in without an API key in the image?',
        answer:
          'A worker on Gregale asks the machine it runs on for a short-lived token that is only valid for `gregale:queues`. The SDK does this for you.',
      },
      {
        question: 'What happens if a worker crashes in the middle of a job?',
        answer:
          'The job goes back to the queue, and another process does it again. In our test that took about a second. Because a job can run twice, save its id with the result and check it first.',
      },
      {
        question: 'Can a staging deploy or PR preview accidentally drain production queue jobs?',
        answer:
          'According to our docs, no: only the production version of a worker can take jobs with its token, and staging or preview versions get a 401. We didn’t test that part for this guide.',
      },
      {
        question: 'Which platforms scale queue workers automatically when the queue grows?',
        answer:
          'On Kubernetes, KEDA does it, down to zero. On Gregale, a worker names how many waiting jobs one copy should carry. Raise the app’s own limit too, or it stays at one worker.',
      },
    ],
  },
  {
    slug: SPEND_CAPS_SLUG,
    title: 'Which clouds have a hard spending cap that stops the bill?',
    summary:
      'Gregale stops at a hard cap on every paid plan. Railway can if you set a limit. AWS and Vercel alert until you set up a stop, and Fly.io has no cap.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question:
          'Which platforms enforce a hard spend cap so a runaway loop can’t drain the budget?',
        answer:
          'Gregale does on every paid plan, from the first day. Railway can take workloads offline at a hard limit that you set. Vercel pauses projects only if you turn that on, AWS Budgets needs an action that you configure, and Fly.io says it doesn’t cap your bill. Checked on December 26, 2026.',
      },
      {
        question: 'What happens to my app when it reaches the cap?',
        answer:
          'It stops, and visitors get HTTP 402. Scheduled tasks and webhooks wait, Postgres stops and keeps its data, and files stay available. When you raise the cap or the month ends, the next request starts the app again.',
      },
      {
        question: 'Can a leaked deploy key or an AI agent raise my spend cap?',
        answer:
          'No. Changing the cap needs an admin login and a second factor. Deploy keys and connected AI agents can’t do it.',
      },
      {
        question: 'What is the most I can pay in a month on Gregale?',
        answer:
          'The plan price plus your cap, before tax. On Pro with the default cap that is $80: $30 for the plan and up to $50 of extra usage.',
      },
      {
        question: 'Can I stop preview environments at a limit and keep production online?',
        answer:
          'Yes. A budget can switch off pull request previews at an amount you choose, while production keeps running.',
      },
    ],
  },
  {
    slug: OTEL_TRACING_SLUG,
    title: 'See which deploy made your SQL queries slower, with built-in OpenTelemetry',
    summary:
      'Add tracing: { enabled: true } in gregale.yaml for zero-code Node and Python OpenTelemetry spans, in-instance OTLP receivers for Go/containers, normalized SQL queries, PII log redaction and automatic deploy-to-deploy failure_regression alerts.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'How do I find out which deploy made my database queries slower?',
        answer:
          'Trace your queries and compare them deploy by deploy. On Gregale, `tracing: { enabled: true }` in `gregale.yaml` records SQL query spans for Node.js and Python apps with no exporter or API key, and Gregale flags SQL latency and failure regressions from one deploy to the next, naming the query it suspects. Go and Docker apps can send OpenTelemetry spans to a local receiver.',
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
      'Start more workers when jobs pile up, without KEDA. Three workers cleared our queue in 87 seconds, and five copies behind a NATS broker did not help.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question:
          'How can I scale my workers based on queue backlog without setting up KEDA on Kubernetes?',
        answer:
          'Use a platform that counts the backlog for you. On Gregale, a worker names how many waiting jobs one copy should carry, and Gregale starts and stops copies between zero and your maximum. It can count its own queue, the records waiting in Kafka, NATS or Redis Streams, or a number that you send.',
      },
      {
        question: 'Why does my Gregale worker stay at one copy?',
        answer:
          'A new app may run one copy until you raise its limit. Run `gregale app scale my-worker --max-concurrency 3`. The maximum in gregale.yaml doesn’t change that limit, and there is no warning.',
      },
      {
        question:
          'What is the difference between queue_depth and queue_lag in Gregale autoscaling?',
        answer:
          '`queue_depth` counts jobs in Gregale’s own queue. `queue_lag` counts records that still wait on your Kafka, NATS or Redis Streams broker.',
      },
      {
        question: 'Do more copies make a Kafka or NATS consumer faster on Gregale?',
        answer:
          'Not with one trigger. It has one batch on its way at a time to keep the order. In our test, 1,000 waiting records started five copies, and the speed stayed at about one record a second. Put slow work into a queue instead.',
      },
      {
        question: 'Can a custom metric start an app that has scaled to zero?',
        answer:
          'Yes, on paid plans. Send the number to the custom metrics API, and Gregale starts as many copies as the number divided by your target, up to your maximum. This comes from our docs; we didn’t test it for this guide.',
      },
    ],
  },
  {
    slug: ENV_PROMOTION_SLUG,
    title: 'Ship exactly what you tested in staging to production without rebuilding',
    summary:
      'Move the build you tested in staging to production without building again. It took one second in our test, no request failed, and production kept its keys.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question:
          'How do I promote the same build artifact from staging to production without rebuilding?',
        answer:
          'On Gregale, run `gregale environment promote shop --from staging --to production --wait`. It puts the build that runs in staging live in production. In our test on December 31, 2026 that took one second, and 60 of 60 requests were answered.',
      },
      {
        question: 'Does promoting from staging to production rebuild the container image?',
        answer: 'No. Staging and production ran the same image afterwards, with the same sha256.',
      },
      {
        question: 'Do staging secrets overwrite production secrets during promotion?',
        answer:
          'No. Production keeps its own variables, secrets and databases. A new setting that you added in staging must be added to production too.',
      },
      {
        question: 'Can I undo a promotion?',
        answer:
          'Yes. `gregale environment rollback` puts each service back to the version it had before, which took about a second in our test. It doesn’t undo changes in the database.',
      },
      {
        question: 'Does a promotion run my database migration?',
        answer:
          'No. If a service has a release command, the promotion is refused and names the service. Run the migration on production yourself, then repeat with `--skip-release-command`.',
      },
    ],
  },
  {
    slug: SYNTHETIC_CHECKS_SLUG,
    title: 'Uptime monitoring for a scale-to-zero API without keeping it awake',
    summary:
      'What an uptime check every five minutes really costs a sleeping API, measured, and why a monitor on /healthz can say “ok” for a broken app.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'If my API scales to zero, will uptime monitoring keep it awake all the time?',
        answer:
          'Not by default on Gregale. An idle app is paused about a second after it answers, and paused time isn’t billed: a check every five minutes cost our test app 2 to 4 seconds of running time each. An app set to `pause: when_idle`, or one kept busy by timers, does keep running if checks come more often than its idle timeout.',
      },
      {
        question: 'Why does my uptime monitor say a broken app is healthy?',
        answer:
          'It may be watching the health path. Gregale answers that path, `/healthz` by default, at the edge so that monitors don’t wake sleeping apps. In our test it said `ok` while the app returned `500` on every page. Watch another path with `GET`, or run `gregale app update my-api --health-path-wakes` on Pro or Scale.',
      },
      {
        question: 'Do Gregale’s built-in checks wake a sleeping app?',
        answer:
          'Yes. They go through DNS, TLS and the public edge like a visitor, always reach the app itself, and count as normal requests with the user agent `Gregale-Synthetics/1`.',
      },
      {
        question: 'How many synthetic checks can an app run and on which plans?',
        answer:
          'Up to 5 checks per public app on Hobby, Pro and Scale, every 5, 15 or 60 minutes. The feature is in beta and reaches accounts one by one. Checks stop while an app is internal or on the Free plan.',
      },
    ],
  },
  {
    slug: STATIC_EGRESS_IP_SLUG,
    title: 'Static egress IP on scale-to-zero without a NAT Gateway',
    summary:
      'Bind a dedicated outbound static IP per app and region with gregale app static-egress-ip set so banks, payment processors and allowlisted databases see one stable IP even while compute scales to zero.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'How do I assign a static outbound IP for IP allowlisting on Gregale?',
        answer:
          'Ask Gregale support to assign your account an address, then run `gregale app APP_ID static-egress-ip set ADDRESS` (`show` and `clear` inspect or remove it). It is included in the Scale plan, one address per app, and applies to outbound connections from that app in its region without changing inbound routing.',
      },
      {
        question: 'Do I need to configure a VPC or NAT Gateway to get a static egress IP?',
        answer:
          'No. Gregale allocates and routes the outbound static address at the platform level per app and region without VPC subnets or NAT gateway instances.',
      },
      {
        question: 'Will my outbound address change without pinning one?',
        answer:
          'It can. It stayed the same across eight restarts in our test, but it belongs to the machine your app runs on, not to your app, and changes if the app is later placed elsewhere, so it isn’t safe to put in a partner’s allowlist. Pin one if you need a fixed public address that belongs to your app alone.',
      },
    ],
  },
  {
    slug: ATOMIC_RELEASES_SLUG,
    title: 'Release several services together, in the right order',
    summary:
      'Release a project with several services with one command. If one of them is broken, the services that need it keep their old version. We tested a broken service, a good release and a rollback in production, with visitors on the site.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I deploy several services together?',
        answer:
          "Describe them in one Compose file with depends_on and condition: service_healthy, and run `gregale deploy --project`. Each service waits until the ones it needs are online. A service whose code hasn't changed is left alone.",
      },
      {
        question: 'What happens if one service fails?',
        answer:
          "The services that depend on it aren't released either, and keep their old version. Services that it calls may already be new. In our test on December 26, 2026 a broken service was refused after 49 seconds, and 89 of 89 visits were answered.",
      },
      {
        question: 'How do I roll back several services at once?',
        answer:
          '`gregale project rollback shop --yes` takes back all services that the last release changed, callers first. In our test it took 32 seconds for three services, and all 54 visits were answered.',
      },
      {
        question: 'Do all services switch in the same moment?',
        answer:
          "No, one after the other. For a few seconds an old service can talk to a new one, so make each change fit the version before it. A release with one single switch exists as a preview and isn't open to every account yet.",
      },
    ],
  },
  {
    slug: BINDING_VERIFICATION_SLUG,
    title: 'Check a new version’s database and storage before it goes live',
    summary:
      'Put a new version online without visitors, test its database and bucket from there, and send people to it only when both work. With the commands we ran.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I test database access before a deploy goes live?',
        answer:
          'Put the new version online without visitors (`gregale deploy --no-traffic`), then run `gregale app binding verify my-api --release RELEASE_ID --all --require-complete`. Gregale logs in to the database from that version and runs `SELECT 1`. Send visitors to it only when the check passes.',
      },
      {
        question: 'Why is a health check not enough?',
        answer:
          'Most health checks only say that the program has started. They don’t touch the database or the bucket, so a wrong password shows up when the first customer needs it.',
      },
      {
        question: 'Can I use the check in a script?',
        answer:
          'Yes. The command ends with an error code when a connection fails, so you can put `&&` between it and `gregale release traffic promote`.',
      },
      {
        question: 'Does the check prove that my new version works?',
        answer:
          'No. It proves that the version can reach and log in to what it is connected to. It doesn’t know whether your tables fit the new code. Open the pages that matter as well.',
      },
    ],
  },
  {
    slug: RELEASE_CONTROLS_SLUG,
    title: 'Deploy freezes, release approvals and scheduled releases',
    summary:
      'Freeze deploys for a weekend, a sale or an hour after a rollback, hold a release until a person approves, or build now and release at a quiet hour. With commands and what happened in our test.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How do I freeze production deploys for a weekend?',
        answer:
          'On Gregale, run `gregale release freeze create --all-apps --weekly fri --at 16:00 --for 64h --tz Europe/Istanbul --reason "no weekend releases"`. A deploy in that time is refused with your reason, from the CLI, the API and GitHub.',
      },
      {
        question: 'Do deploy freezes block emergency rollbacks?',
        answer:
          'No. A freeze stops new production releases. Rollbacks, rollouts that already started, previews and changes to variables and secrets still work.',
      },
      {
        question: 'How do I ship a hotfix during a freeze?',
        answer:
          'Run `gregale deploy --override-freeze "reason"`. The override is written to the audit log. A key that can only deploy can’t use it.',
      },
      {
        question: 'Can a CI key or AI agent approve its own production release on Gregale?',
        answer:
          'No. Release approvals require a signed-in person on the dashboard approval page; CLI tokens, API keys and CI jobs receive `403 release_approval_session_required`.',
      },
      {
        question: 'When does a database migration run under release approvals?',
        answer:
          'Releases with a release command wait after building and before the migration runs, so a rejected or expired approval leaves production data untouched.',
      },
    ],
  },
  {
    slug: EDGE_RULES_TRACE_SLUG,
    title: 'Block bad requests before they reach your app, and test rules first',
    summary:
      'Limit requests per visitor, refuse broken JSON and close admin pages with one command each. Then test one exact request, and undo a mistake in a second.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I limit requests per visitor without Nginx or Cloudflare?',
        answer:
          'On Gregale, add a throttle rule with gregale edge rule create. In our test, 12 searches arrived at once with room for 5: five were answered, seven got a 429, and the app saw only the five. This works on every plan.',
      },
      {
        question: 'Do refused requests wake a sleeping app?',
        answer: 'No. The rule answers in front of the app, so a refused request uses no compute.',
      },
      {
        question: 'How can I test a rule before it affects real visitors?',
        answer:
          'Write one request in a file, with the address and country you want to pretend, and run gregale edge rule trace --config trace.json. It says which rule would match and what the visitor would get. A rule with --mode log only counts and stops nothing.',
      },
      {
        question: 'What if a rule locks everyone out?',
        answer:
          'Run gregale edge rule rollback with the version number from before. In our test the command took one second, and the next request worked again.',
      },
      {
        question: 'Does a JSON Schema format check stop a bad email address?',
        answer:
          'Don’t rely on it. In our test an order with the email mia passed "format": "email". The same order was refused after we used a pattern.',
      },
    ],
  },
  {
    slug: CRONS_EVENTS_SLUG,
    title: 'Cron jobs and delayed tasks without an always-on server',
    summary:
      'Give a schedule to a page of the app you already have. The app sleeps between runs. We also made jobs fail and run too long, and show what you see.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I run a cron job without a server that is always on?',
        answer:
          'Put the work behind a page of your app and give that page a schedule: `gregale cron create --app my-api --schedule "0 3 * * *" --path /jobs/nightly`. Gregale wakes the app for each run and lets it sleep again. In our test all four runs worked with the app asleep in between.',
      },
      {
        question: 'What does a scheduled job cost?',
        answer:
          'There is no price per run. You pay for the time your app is awake. A job once a night is almost nothing. A job every minute keeps the app awake for most of the day.',
      },
      {
        question: 'What happens when a scheduled job fails?',
        answer:
          'The run is marked as failed with your app’s own error text, and an alert can tell you. Gregale doesn’t repeat it. The next run starts at its normal time, unless you set up retries.',
      },
      {
        question: 'How long may a scheduled job run?',
        answer:
          'The page has 30 seconds to answer. After that the run is marked as a timeout. For longer work, give the schedule to a job instead of a page.',
      },
      {
        question: 'How do I run a task once at a later time?',
        answer:
          'With `gregale delayed-task add` and a delay or a date, up to 365 days ahead. It is in beta on the paid plans. Add an idempotency key, so that sending the same task twice runs it once.',
      },
    ],
  },
  {
    slug: EGRESS_DENYLIST_SLUG,
    title: 'SSRF protection that is on for every app from the first deploy',
    summary:
      'Private networks, spam ports and mining pools are closed for every Gregale app. See what we tried from inside an app, and what you still have to check yourself.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Do I have to turn SSRF protection on?',
        answer:
          'No. The blocked addresses and ports are the same for every app on every plan, and an allowlist entry can’t open them.',
      },
      {
        question: 'Is a check in my own code still needed?',
        answer:
          'Yes, one. An app can always reach itself, at 127.0.0.1. If your app opens addresses for visitors, refuse local addresses in your code, and check again after each redirect.',
      },
      {
        question: 'How do I see what was blocked?',
        answer:
          'Run gregale app network blocked with the name of your app. It lists each attempt with the reason and, where there is one, the command that allows it.',
      },
      {
        question: 'Can my app send email?',
        answer:
          'Yes, through your mail provider’s HTTPS API, or on ports 465 and 587 to a provider that you allow. Ports 25 and 2525 are always closed.',
      },
    ],
  },
  {
    slug: STORED_WORKFLOW_RECOVERY_SLUG,
    title: 'Diagnose and recover failed stored workflows and missed schedules safely',
    summary:
      'Resume workflows that stopped when a provider went down, without charging anyone twice, and decide what happens to missed schedules. Tested with a real outage.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-29',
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
      {
        question: 'What happens when a scheduled workflow is still running at its next fire?',
        answer:
          'With overlap: skip, the default, Gregale skips that minute and records it as skipped_overlap in gregale workflow schedule history. overlap: allow lets runs overlap up to the app’s concurrent-run limit.',
      },
      {
        question: 'Can I fix my code and then resume the failed workflow run?',
        answer:
          'No. A resumed run stays on the code it started with. We deployed a new version and resumed an old run on December 29, 2026: it finished on the old code. Resume after an outage; after a bug, deploy the fix and start a new run.',
      },
    ],
  },
  {
    slug: CONTAINER_COMPAT_SLUG,
    title: 'Docker hosting compared: price, storage and idle time on 9 hosts',
    summary:
      'What one small Docker container costs on 9 hosts, from $3.69 a month, which ones keep your files, which stop billing while idle, and a tested deploy.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-23',
    faq: [
      {
        question: 'How much does Docker hosting cost?',
        answer:
          'For a 512 MB container that runs all month, checked on December 23, 2026: $3.69 on Fly.io, $4 for a small DigitalOcean server, $5 on DigitalOcean App Platform, $5 plus CPU on Railway and $7 on Render. Gregale Hobby is $10 a month for up to five apps, and more if an app is busy all month.',
      },
      {
        question: 'Which Docker hosts have persistent storage?',
        answer:
          'Fly.io, Railway, Render and Northflank attach a volume or disk to a container, for $0.12 to $0.25 per GB a month. A server of your own has its own disk. DigitalOcean App Platform and Gregale have no volumes: use a managed database or object storage there.',
      },
      {
        question: 'Can I host Label Studio or doccano on an app platform?',
        answer:
          'You can, but a server with a disk is simpler. Label Studio asks for at least 8 GB of memory and suggests 50 GB of disk. We ran doccano on Gregale with managed Postgres instead of its volume: the site and its data worked, and its background worker did not.',
      },
      {
        question: 'Do I have to change my image to deploy it on Gregale?',
        answer:
          'No. A Linux/amd64 image that listens on 0.0.0.0 and the port in $PORT deploys with gregale deploy --image and its digest. The start command, user and working directory stay as they are. You do not write a handler function.',
      },
      {
        question: 'Are files written inside a container saved?',
        answer:
          'Not unless a volume is attached. In our test on Gregale, 3 notes in a local file were still there after 20 idle seconds and gone after the app was parked and opened again. A new version also started without them.',
      },
      {
        question: 'What should a company check before choosing a Docker host?',
        answer:
          'Ask about SAML sign-in, SOC 2 reports, a contractual SLA, isolation between customers, member roles and an audit log. Railway lists SOC 2 and HIPAA on Enterprise, and Render has SAML sign-in from its Scale plan. Gregale has roles, an audit log and a microVM per app, but no SOC 2 report or SAML sign-in.',
      },
    ],
  },
  {
    slug: PRIVATE_REGISTRY_SLUG,
    title: 'Deploy a private Docker image from GHCR, ECR or Docker Hub',
    summary:
      'Pull a private image from GHCR, Amazon ECR, Docker Hub, Artifact Registry or ACR with one stored credential, and no 12-hour ECR refresh. Vs Render and Railway.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'How do I deploy a private GHCR image on Gregale?',
        answer:
          'Log in with docker login ghcr.io and a classic GitHub token that has read:packages. Then run gregale deploy --name my-api --image ghcr.io/acme/api@sha256:<digest> --docker-config ~/.docker. It creates the app, saves the login and deploys.',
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
      {
        question: 'What happens to a running app when the registry token expires?',
        answer:
          'Nothing until the next deploy. Gregale keeps its own copy of a deployed image. We deleted the login and then the whole registry, restarted the app from zero both times, and it came back. A new deploy without a valid login fails, and the old version keeps serving.',
      },
    ],
  },
  {
    slug: 'antigravity-ide-mcp-server-deploy',
    title: 'Deploy with Google Antigravity, and let it fix a bad release',
    summary:
      'Google Antigravity deployed our app, found the error in a broken release and rolled it back in 126 seconds. How to set it up, with or without MCP.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'How do I connect Google Antigravity to Gregale?',
        answer:
          'Run `gregale init --agents` in your project. Antigravity reads the AGENTS.md file that it writes and then uses the Gregale CLI. To add Gregale’s MCP tools too, run `gregale mcp connect --client antigravity` and sign in once in the browser.',
      },
      {
        question: 'Can Antigravity roll back a broken deploy?',
        answer:
          'Yes. In our test on December 31, 2026, agy found the error in the logs, went back to the last version that had worked and tested the page again, in 126 seconds. The rollback itself took 16 seconds.',
      },
      {
        question: 'Can Antigravity deploy from CI without a browser login?',
        answer:
          'Its MCP connection needs a browser. In a pipeline, give the CLI its own key with `gregale key create NAME --agent --approvals all`. A person then approves each deploy.',
      },
      {
        question: 'Can I host my own MCP server for Antigravity on Gregale?',
        answer:
          'Yes, if the feature is on for your account; it reaches accounts one by one. `gregale mcp server init` creates a server in Node.js, Python or Go.',
      },
    ],
  },
  {
    slug: 'stop-bot-traffic-cloud-bill-shock',
    title: 'How to stop bots from running up your hosting bill',
    summary:
      'Refuse scanners, scrapers and fake crawlers before they start your app. We sent 330 requests to a sleeping app, and it didn’t wake up.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Do refused bots cost money on Gregale?',
        answer:
          'No. A request that a rule refuses is answered in front of your app. It doesn’t start the app and adds nothing to your bill. In our test, 330 requests to a sleeping app didn’t wake it.',
      },
      {
        question: 'Will this block Google?',
        answer:
          'No. The bot recipe checks where a request comes from. The real Googlebot gets in, and a visitor who only claims to be Googlebot gets 403. AI crawlers can be refused, so look at the counts in log mode first.',
      },
      {
        question: 'Why isn’t a spend cap enough?',
        answer:
          'A cap limits the bill, but bots can use up the money that your visitors need. Refuse the bots first, and keep the cap as a safety net. Every paid plan starts with a hard cap.',
      },
      {
        question: 'Which plan do I need?',
        answer:
          'Rate limits work on every plan. The bot recipes and saved pages need Hobby, $10 a month. The firewall needs Pro, $30 a month.',
      },
    ],
  },
  {
    slug: 'deploy-vibe-coded-app-to-production',
    title: 'Deploy a vibe-coded app to production without nasty surprises',
    summary:
      'We deployed an app that an AI wrote, with five common mistakes in it. What was caught before a visitor saw it, what wasn’t, and seven steps for your own app.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What usually breaks when an AI-written app goes online?',
        answer:
          'In our test app it was five things: it only listened on the laptop’s own address, it had a payment key in the code, it had no start command, it used old packages with known security holes, and it saved its data in a file that is gone after a restart.',
      },
      {
        question: 'Does Gregale find leaked keys in my code?',
        answer:
          'It refuses a deploy that has values that look like real keys. In our test that took 2.6 seconds and nothing went online. If a key was ever in your repository, replace it at the provider as well. Scans are in beta.',
      },
      {
        question: 'Can I keep my app’s data in a file or in SQLite?',
        answer:
          'Not for anything you want to keep. An app gets a fresh disk when it restarts. In our test, the bookings were gone afterwards. Move the data to Postgres, which you can create together with the app on the Hobby plan and higher.',
      },
      {
        question: 'Is a rule in AGENTS.md enough to keep an agent under control?',
        answer:
          'No. The file helps the agent do the right thing, and an agent can still ignore it. Give it its own key with gregale key create my-agent --agent. Gregale checks the key on every request and asks you before risky changes.',
      },
    ],
  },
  {
    slug: 'host-python-fastmcp-server',
    title: 'How to host a FastMCP server: deploy it, test it and add sign-in',
    summary:
      'Put a Python FastMCP server online: the settings a hosted server needs, a tested deploy, per-tool scopes, slow tools and which host fits.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-24',
    faq: [
      {
        question: 'How do I host a FastMCP server?',
        answer:
          'Start it with transport="http", listen on 0.0.0.0 and the port your host gives you, and set stateless_http=True. Then deploy it like any Python web service. FastMCP Gateway takes a GitHub repository. On Gregale, run gregale deploy in the folder and open the app to MCP clients with gregale app NAME --no-require-authn.',
      },
      {
        question: 'Why does my hosted FastMCP server return 401?',
        answer:
          'On Gregale, a new app is protected by a Gregale API key, so an MCP client gets HTTP 401 until you run gregale app NAME --no-require-authn. If the server uses FastMCP sign-in, the token may be missing, expired or made for another audience.',
      },
      {
        question: 'Can a FastMCP tool run for several minutes?',
        answer:
          'Yes, if the host allows it. In our test a 90-second tool finished on Gregale and sent 18 progress messages. Gregale allows 60 seconds on Hobby, 5 minutes on Pro and 15 on Scale. For longer work, return an ID at once and let the client ask for the result later.',
      },
      {
        question: 'How do I limit a FastMCP tool to certain users?',
        answer:
          'Give the server a JWTVerifier for your identity provider and put auth=require_scopes("orders:refund") on the tool. In our test, a caller without that scope did not see the tool in the list and was refused when calling it by name.',
      },
      {
        question: 'Does a hosted FastMCP server cost money while nobody uses it?',
        answer:
          'It depends on the host. Gregale stops billing compute when the server pauses, about a second after the last request in most cases, and later parks it on disk. An always-on Render or Railway service bills all month.',
      },
    ],
  },
  {
    slug: 'remote-dev-environment-without-docker-desktop',
    title: 'A remote dev environment without Docker Desktop',
    summary:
      'Edit on your laptop and run on Linux in the cloud. In our test a saved change was live after 3 to 6 seconds. When it helps, and when it doesn’t.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'Do I need Linux, KVM, or Docker Desktop installed to use gregale dev?',
        answer:
          'No. The app is built and runs in the cloud. Your laptop only sends the files that you change.',
      },
      {
        question: 'How fast is a change live?',
        answer:
          'After 3.3 to 5.5 seconds in our test with a small Express app. The first start took 27 seconds.',
      },
      {
        question: 'Do developer apps count against my production deployed apps quota?',
        answer:
          'No. You can have 1 environment on Free, 2 on Hobby, 5 on Pro and 10 on Scale, next to your normal apps. They end by themselves 24 hours after the last change, or later if you choose so.',
      },
      {
        question: 'Can I attach managed PostgreSQL inside a remote dev session?',
        answer:
          'Yes, on Hobby, Pro and Scale with `gregale dev --postgres`. Stopping the environment deletes that database, and Gregale asks first.',
      },
    ],
  },
  {
    slug: NEXTJS_POSTGRES_SLUG,
    title: 'Host Next.js and Postgres together, outside Vercel',
    summary:
      'Next.js 16 and a new Postgres database, online in under two minutes with one command and no Dockerfile. A release that couldn’t start never reached a visitor.',
    publishedOn: '2026-11-26',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Do I need a Dockerfile to host Next.js on Gregale?',
        answer:
          'No. Keep the normal next build and next start scripts. In our test, the Next.js 16 app, a new Postgres 17 database and its tables were online 1 minute and 47 seconds after one command.',
      },
      {
        question: 'Do Server Components and Server Actions work outside Vercel?',
        answer:
          'Yes. Gregale runs next start as a normal Node.js server, so Server Components, Route Handlers, Server Actions and a shared pool of database connections work without an adapter.',
      },
      {
        question: 'How long does a visitor wait when the app was asleep?',
        answer:
          'In our test a page took 0.9 seconds after sleep and 0.6 seconds with the app awake, measured from another continent. So sleep added about 0.3 seconds. You can keep one copy awake if that matters.',
      },
      {
        question: 'Does Next.js fit on the Free plan?',
        answer:
          'Usually. When the app is over the size limit of the plan (256 MB on Free), Gregale ships the smaller standalone build by itself. Managed Postgres starts with the Hobby plan.',
      },
    ],
  },
  {
    slug: MIRRORING_SLUG,
    title: 'Test a new release on real production traffic without users seeing it',
    summary:
      'Mirror a sample of live requests to a dark-deployed release, compare status codes, JSON shape, values, latency and crashes, and discard the copies’ responses.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'What is traffic mirroring?',
        answer:
          'Mirroring copies a share of live production requests to a second version of an app and compares its responses with the serving version’s. Callers always get the serving version’s response; the copy’s response is discarded after the comparison.',
      },
      {
        question: 'How do I mirror traffic to a new release on Gregale?',
        answer:
          'Stage the release with `gregale deploy --no-traffic`, then run `gregale release mirror create --app my-api --source v43 --mirror v44 --percent 10` and read the result with `gregale release mirror summary`. Give the candidate enough `--max-concurrency` for your traffic first; the default of 1 rejects most copies.',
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
    slug: BATCH_JOBS_SLUG,
    title: 'Fan out a batch job, one task per input, and re-run only the failures',
    summary:
      'Run one microVM task per named input from the CLI or a checksummed manifest, classify failures by exit or outcome code, and replay only the inputs that failed.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-28',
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
      {
        question: 'Can I download files after a Gregale Job stops?',
        answer:
          'Yes, if the Job uploaded the files before it exited. Pick the exact completed run, find the recorded object keys, and download them from the private bucket. You do not need to start another run.',
      },
    ],
  },
  {
    slug: DEPLOY_GUARD_SLUG,
    title: 'Blocking insecure deploys: what a per-app policy stops today',
    summary:
      'What a per-app security policy does today, tested on a live app: enforce mode stops risky settings, but it also refuses clean apps that Gregale builds from source.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'How do I stop vulnerable images from being deployed on Gregale?',
        answer:
          'Read the posture report with `gregale app my-api security --posture`, which scores findings such as anonymous access and scans your image for known vulnerabilities on every deploy. `--security-policy=enforce` is meant to refuse an unclean deploy outright, but it isn’t usable yet for an app Gregale builds from source: it refused our clean app too.',
      },
      {
        question: 'Why is a scanner in CI not enough?',
        answer:
          'A CI scan blocks only the pipelines that run it, and it describes one image digest. Gregale checks the scan evidence inside the deploy and requires its recorded image reference to match the image being promoted, however the deploy was started.',
      },
      {
        question: 'What are the off, warn and enforce policies?',
        answer:
          '`off`, the default, reports findings without affecting deploys. `warn` makes the policy explicit and still lets every deploy through. `enforce` is meant to reject a deploy with high-severity findings and require a trusted signature; for a source-built app it currently rejects a clean deploy too, since Gregale’s own build signature isn’t in place yet.',
      },
      {
        question: 'Will Gregale catch a secret committed to my code?',
        answer:
          'Not reliably. We planted a key shaped like a live Stripe key and it deployed and ran both times, unflagged. Use a secret scanner on your source before you commit, in addition to anything Gregale reports.',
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
      'The SQLite file was on the container’s own disk. How to copy it out before the next deploy, what can still be recovered, and how to keep it next time.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'Why did my SQLite database reset after a redeploy on Railway?',
        answer:
          'The file was on the container’s own filesystem, which Railway treats as ephemeral and wipes on every new deploy. Mount a Railway volume at the path the app writes to, for example /app/data for ./data, or move the records to a managed PostgreSQL database.',
      },
      {
        question: 'How do I copy a SQLite database out of a running container?',
        answer:
          'Open a shell in the container and run VACUUM INTO or .backup to make a clean copy, then download that copy with the host’s tool: scp on Railway and Render, heroku ps:copy, fly ssh sftp get, or docker cp. Do not copy only the .db file. In WAL mode the newest rows are in a separate -wal file.',
      },
      {
        question: 'Does a restart delete my SQLite database too?',
        answer:
          'On a host without a disk, yes. We wrote 500 rows to a SQLite file and counted them after a restart, after the app slept and woke up, and after a redeploy: 0 rows each time, with no error in the logs. The same app on PostgreSQL kept all 500.',
      },
      {
        question: 'Can I recover files lost in a redeploy?',
        answer:
          'Not from the old container. A Railway employee confirmed there is no snapshot or recovery window once a container is removed, and Heroku deletes local changes when a dyno restarts. A Render persistent disk has daily snapshots, but only of files under the disk’s mount path.',
      },
      {
        question: 'Why do I still lose data after I added a volume?',
        answer:
          'The app probably writes outside the volume’s mount path. In SQLAlchemy, sqlite:///data/app.db is relative to the working directory, and sqlite:////data/app.db is the absolute path /data/app.db. A migration that runs during the build or in a pre-deploy command also writes to a disk that is thrown away.',
      },
      {
        question: 'Why does my SQLite database on Heroku reset every day?',
        answer:
          'Heroku restarts every dyno at least once a day, and on every deploy, config var change and add-on change, and deletes the dyno’s local file changes when it does. There is no disk to attach, so Heroku’s own advice is Heroku Postgres for records and S3 for files.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'Can I run a Telegram bot on GitHub Actions?',
        answer:
          'No. A job on a GitHub-hosted runner stops after 6 hours, and GitHub’s terms rule out using hosted runners for anything unrelated to the repository’s software.',
      },
    ],
  },
  {
    slug: DISCORD_SLUG,
    title: 'Run a Discord bot without an always-on server',
    summary:
      'Give a Discord app an Interactions Endpoint URL, verify each Ed25519 signature, and answer slash commands within 3 seconds from an app that scales to zero.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-28',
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
      {
        question: 'When does a Discord bot need a Gateway worker?',
        answer:
          'Watching channel messages, member joins or voice activity requires a persistent Gateway connection. Slash commands and buttons can use an HTTP endpoint. You can handle commands over HTTP while a separate Gateway connection listens for other events.',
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
    title: 'Upload files straight to storage and resume after a lost connection',
    summary:
      'Let apps send files straight to private storage with short-lived links. A broken 40 MB upload sent only its missing part again. What works from a web page, too.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'Can a web page upload files straight to Gregale storage?',
        answer:
          'Not yet. A browser may send files to another address only if that address allows it, and this setting (CORS) is still in preview for Gregale buckets. Let the page send the file to your own app, which passes it on to storage while it arrives. Mobile apps, desktop apps and scripts can use signed links today.',
      },
      {
        question: 'How does an upload continue after the connection is lost?',
        answer:
          'Send big files in parts. Your app asks the storage which parts have arrived and makes links for the missing ones. In our test, a 40 MB upload stopped after 2 of 3 parts, and only the third part was sent again. An unfinished upload can be continued for 24 hours.',
      },
      {
        question: 'Can somebody use a signed link for a different file?',
        answer:
          'No. In our test, a file that was one byte bigger and a file under another name were both refused with HTTP 403. A link also ends by itself, after 15 minutes at most.',
      },
      {
        question: 'How big can a file be?',
        answer:
          'One request or one part can have up to 64 MiB, and an upload can have up to 10,000 parts. The space is limited by your plan: 1 GiB on Free, and up to 20 GiB on Hobby, 250 GiB on Pro and 1,000 GiB on Scale.',
      },
      {
        question: 'How can my app store private files without setting up AWS IAM?',
        answer:
          'Use storage that comes with your host. On Gregale you add a bucket to gregale.yaml, and the next deploy creates it and gives the app its keys. There is no AWS account and no policy to write, and S3 tools such as the AWS SDK and boto3 keep working.',
      },
    ],
  },
  {
    slug: DELAYED_TASKS_SLUG,
    title: 'Schedule a task for later without Redis or a queue',
    summary:
      'Send a reminder in three days with one request, up to a year ahead. See what happened in our test when the app slept, was deployed or failed.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How far ahead can I schedule a task on Gregale?',
        answer:
          'Up to 365 days. Amazon SQS stops at 15 minutes, and Google Cloud Tasks at 30 days.',
      },
      {
        question: 'What if my app is asleep or was deployed in the meantime?',
        answer:
          'Gregale starts the app when the task is due. In our test it arrived 0.7 seconds after the chosen second. A task that waited during a deploy went to the new version.',
      },
      {
        question: 'What happens when a delayed task fails?',
        answer:
          'Gregale tries again: 3 tries by default on Hobby, 10 on Pro and 25 on Scale. After the last one the task goes to a list, and gregale dlq replay sends it again once your code is fixed.',
      },
      {
        question: 'How many tasks can wait at the same time?',
        answer:
          'For each app, 100 on Hobby, 1,000 on Pro and 1,000,000 on Scale. Delayed tasks are in beta, and Free doesn’t have them.',
      },
      {
        question: 'Can I cancel a delayed task?',
        answer:
          'Yes, until it starts. After that Gregale tells you that the task has already run and changes nothing.',
      },
    ],
  },
  {
    slug: DEPLOY_DIFF_SLUG,
    title: 'Preview deploy diffs, SBOM changes and environment drift in CI',
    summary:
      'See what a deploy would change before you run it, compare two releases or staging with production, and which broken deploys the check misses.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-29',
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
      {
        question: 'Does gregale deploy --diff catch broken code?',
        answer:
          'No. It checks settings, limits and misspelled keys. In our test on December 29, 2026, an app with a syntax error was called ready to deploy; the real deploy then failed after 46 seconds and the old version kept serving. Run your tests and gregale doctor --strict next to it.',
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
      'Put a password, an API key or a list of allowed addresses in front of an app with one command. We tried to get in, and show what came back.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I put a password on a web app without changing its code?',
        answer:
          'On Gregale, run `gregale app update my-api --public-auth basic --basic-user team --basic-pass "$PASS"`. The check happens before a request reaches the app. You don’t deploy anything, and it works a few seconds later.',
      },
      {
        question: 'Which plans include it?',
        answer:
          'API keys (`bearer`) are on Hobby, Pro and Scale. Passwords and address lists are on Pro and Scale. Pro apps can list 16 ranges and Scale apps 64.',
      },
      {
        question: 'Do refused requests cost anything?',
        answer:
          'No. They never reach the app and don’t wake it. In our test an app went to sleep on time while we sent it 16 requests without the password.',
      },
      {
        question: 'What stops someone from guessing the password?',
        answer:
          'After 10 wrong passwords in a minute from one network, that network gets 429 until the minute is over. During that time the right password is refused too.',
      },
      {
        question: 'How do I open the app to everyone again?',
        answer:
          '`gregale app update my-api --public-auth open`. Each command replaces the lock that was there before.',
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
      'A few lines in gregale.yaml call your app for each new file in a bucket. Tested with ten files at once, a broken file and an app that was asleep.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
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
      'When sleeping services call each other, Gregale wakes them at the same time. Three slow services answered in about 5 seconds instead of 11 in our production test. Where it helps, and where it makes no difference.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Do I have to switch this on?',
        answer:
          'Not for services of one project: there it is on from the start. It is off for single apps and for previews of pull requests. `gregale app wake-ahead my-api on` and `off` change it.',
      },
      {
        question: 'How much time does it save?',
        answer:
          'It depends on how slowly your services wake. In our test on December 26, 2026 three services that need 3 seconds each answered in 4.5 to 6 seconds instead of 11. With small services that wake from saved memory there was almost no difference.',
      },
      {
        question: 'How does Gregale know which services to wake?',
        answer:
          'Until an app has woken 20 times, it wakes the services listed under `depends_on`. After that it wakes only those that the app really called after at least half of its wakes and found asleep at least half of the time.',
      },
      {
        question: 'Does it cost extra?',
        answer:
          'There is no fee. A service that is woken early counts as running from that moment, and goes back to sleep after its idle time if nobody calls it.',
      },
      {
        question: 'Can it wake my whole system at once?',
        answer:
          'No. At most three services per wake, two levels deep, and never while the platform is busy.',
      },
    ],
  },
  {
    slug: RAILWAY_CONFIG_SLUG,
    title: 'Migrate railway.json and railway.toml before January 1, 2027',
    summary:
      'Railway ignores railway.json and railway.toml from January 1, 2027. Move to railway.ts in five steps, and see which settings the migrate command drops.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-28',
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
          'Preview with railway config migrate, then add --apply to write .railway/railway.ts. Add the settings it leaves out, run railway config migrate cutover in each environment, then railway config plan and railway config apply. Delete the old file once every environment has moved.',
      },
      {
        question: 'What does railway config migrate leave out?',
        answer:
          'In CLI 5.91.2 it writes cronSchedule only as a comment, and it drops restartPolicyType, restartPolicyMaxRetries, drainingSeconds, overlapSeconds, sleepApplication and the environments block without a warning. Add the first five under deploy in .railway/railway.ts, and use ctx.environment for values that differ per environment.',
      },
      {
        question: 'What happens if I do not migrate?',
        answer:
          'Your running deployment stays up. From the cutoff, new deploys ignore the file, so a start command, pre-deploy migration, health check or cron schedule that lives only there no longer applies, and the service runs with its dashboard settings. Railway does not fail the deploy because of it.',
      },
      {
        question: 'Is railpack.json affected?',
        answer:
          'No. railpack.json configures the Railpack builder and is separate from railway.json and railway.toml. It keeps working.',
      },
      {
        question: 'Can I move a railway.json service to Gregale instead?',
        answer:
          'Yes. startCommand becomes hosting.start in gregale.yaml, preDeployCommand becomes release.command, healthcheckPath becomes hosting.health and dockerfilePath becomes build.dockerfile. Add access: public for a public web service, and check the result with gregale deploy --dry-run. Gregale has no persistent volumes.',
      },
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
    ],
  },
  {
    slug: PG_UNDO_DELETE_SLUG,
    title: 'Undo a bad DELETE in Postgres without losing later writes',
    summary:
      'Copy the database from before the mistake and put the missing rows back while the app stays online. We brought back 500 orders and kept two newer ones.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I recover rows deleted by mistake in managed Postgres?',
        answer:
          'Make a copy of the database from a moment before the DELETE, then insert the rows that the live database is missing. On Gregale that is gregale postgres branch with --from and --ttl, gregale postgres attach for the copy, and one script with gregale app exec.',
      },
      {
        question: 'Why not restore the whole database to before the mistake?',
        answer:
          'Because everything written after that moment would be missing: new orders, new accounts, changed addresses. Bring back only the deleted rows and you keep the rest. Restore the whole database when the mistake damaged everything after it.',
      },
      {
        question: 'How far back can Gregale restore a Postgres database?',
        answer:
          'To any moment in the last 7 days, on Hobby, Pro and Scale. Hobby includes 1 GiB of restore history, Pro 5 GiB and Scale 20 GiB. The history grows with how much your app writes, not with the size of the database.',
      },
      {
        question: 'Does the copy count as one of my databases?',
        answer:
          'Not if it lives for 7 days or less. Hobby can have 2 such copies at once, Pro 5 and Scale 20. Each one is deleted at its time limit and can’t come back.',
      },
      {
        question: 'How long does it take?',
        answer:
          'In our production run on December 26, 2026, the copy was made in 3.5 seconds, the app could read it after 37 seconds, and putting 500 rows back took 1.7 seconds. The app stayed online.',
      },
    ],
  },
  {
    slug: REDIS_CACHE_SLUG,
    title: 'Add a Redis cache to your app that keeps its keys while it sleeps',
    summary:
      'One command gives your app a private Redis-compatible cache. See the login limit and saved report we ran in production, what is kept, and what it costs.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Is a Gregale cache real Redis?',
        answer:
          'It is Valkey, the open-source fork of Redis, so your Redis library works unchanged. Scripts, streams, transactions and pub/sub work. Commands that change the server, such as CONFIG and SAVE, are refused.',
      },
      {
        question: 'Does the cache lose its data when it sleeps?',
        answer:
          'No. In our test the counter went on from 12 to 13 after the cache had slept, and that call took 145 ms. A restart and a resize keep the keys too. A crash loses them, because a cache isn’t written to disk.',
      },
      {
        question: 'How much does a Redis cache cost on Gregale?',
        answer:
          'It uses the compute hours of your plan while it runs. A 128 MB cache that never sleeps uses about 154 GB-RAM-hours a month. Hobby includes 200 for $10 a month, shared with your apps.',
      },
      {
        question: 'Can I connect to the cache from my laptop?',
        answer:
          'Not directly, because it has no public address. The command gregale redis exec runs one Redis command through a connected app and prints the answer.',
      },
      {
        question: 'Which Gregale plans include a cache?',
        answer:
          'Hobby includes one cache of up to 384 MB, Pro three and Scale ten of up to 512 MB each. Free has none. Caches don’t count as apps.',
      },
    ],
  },
  {
    slug: LOG_DRAINS_SLUG,
    title: 'Log drains: forward app logs over HTTPS or OpenTelemetry',
    summary:
      'Send every line that your app writes to your own log service. We switched that service off for a while: the lines waited, and all of them arrived.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What is a log drain?',
        answer:
          'A setting that sends each line your app writes to a log service of your own, a moment after it’s written. On Gregale, gregale logs drain create sends JSON or OpenTelemetry to a public HTTPS address.',
      },
      {
        question: 'What happens if my log service is down?',
        answer:
          'Gregale keeps the lines and tries again. In our test the service refused nine times in 26 seconds, and then all 15 waiting lines arrived in order. The app wasn’t slowed down.',
      },
      {
        question: 'How fast do the lines arrive?',
        answer: 'In our production run on December 26, 2026, in well under a second.',
      },
      {
        question: 'Which plans have log drains?',
        answer:
          'Hobby and up: 3 per app and 10 per account on Hobby, 10 and 30 on Pro, 25 and 100 on Scale. Drains have no price of their own. What they send counts as outgoing traffic of the app.',
      },
      {
        question: 'Can I send logs to an OpenTelemetry collector?',
        answer:
          'Yes. --kind otlp sends OpenTelemetry records over HTTPS, up to 100 lines at a time, with the trace ID of the request.',
      },
    ],
  },
  {
    slug: EGRESS_ALLOWLIST_SLUG,
    title: 'Restrict an app’s outbound traffic, so a bad package can’t leak data',
    summary:
      'Tell Gregale which addresses your app may talk to. In our production test a pretend bad package sent a card key to another server, and with the list in place nothing arrived. Compared with Vercel, Render and Fly.io.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What is an egress allowlist?',
        answer:
          "A list of the addresses that your app may connect to. Everything else is refused, so a bad package in your app can't send your data to a server of its own.",
      },
      {
        question: 'Can I put a domain name on the list?',
        answer:
          'No, only address ranges. Many services publish theirs, such as GitHub at api.github.com/meta. A service that changes its addresses often is hard to list this way.',
      },
      {
        question: 'How do I see what was refused?',
        answer:
          'gregale app my-api network blocked shows each address, the reason and the command that would allow it. Check who an address belongs to before you allow it.',
      },
      {
        question: 'Which Gregale plans include it?',
        answer: 'Hobby (8 entries per app), Pro (16) and Scale (64). The feature is in beta.',
      },
      {
        question: 'Does an entry open private networks or port 25?',
        answer:
          'No. Private networks, the cloud metadata address, port 25 and a few other ports stay closed, even if an entry covers them.',
      },
    ],
  },
  {
    slug: BLOCK_COUNTRIES_SLUG,
    title: 'Block countries and IP ranges at the edge, without code',
    summary:
      'Refuse requests from chosen countries or IP ranges at the edge with one command. We tried over 20 ways to get past the rule from a blocked country.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-29',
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
      {
        question: 'Can a visitor get past a country block by changing the URL or headers?',
        answer:
          'Not in our test on December 29, 2026. Encoded letters, extra slashes, dots and capital letters in the path all ended in 403, and so did 8 headers that claim another address or country. A VPN or a server in an allowed country does get through.',
      },
    ],
  },
  {
    slug: OWASP_WAF_SLUG,
    title: 'Add an OWASP Core Rule Set WAF to your API without code',
    summary:
      'Block SQL injection, XSS and path traversal with the OWASP Core Rule Set at the edge, and get false positives down: 85 test requests, four settings.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-29',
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
          'Run gregale edge rule waf-review to see which CRS rule fired on which path, then exclude that rule with gregale edge rule waf-exclude RULE_ID --add 942100, with commas between several IDs. Keep the rule in observe or warn mode until the review shows no legitimate traffic would be blocked.',
      },
      {
        question: 'Does Vercel or Railway have an OWASP WAF?',
        answer:
          'Vercel’s OWASP core ruleset is on Enterprise, and on Pro only for a Priority project. Railway’s WAF is Under Attack Mode, a browser check that turns away non-browser clients, so it doesn’t suit an API. Checked December 9, 2026.',
      },
      {
        question: 'How many false positives does the OWASP Core Rule Set cause?',
        answer:
          'With the default settings, 10 of our 50 ordinary requests were refused on December 29, 2026, such as a password full of symbols. With the free-text routes in observe mode and four rules excluded, it was 2 of 50, and 30 of 35 attacks were still stopped.',
      },
    ],
  },
  {
    slug: BROWSER_CHALLENGE_SLUG,
    title: 'Block scrapers without a CAPTCHA: a proof-of-work challenge',
    summary:
      'Make browsers solve a small proof of work at Gregale’s gateway and refuse scripts with 403, no CAPTCHA. Tested in production, vs Anubis, Cloudflare, Vercel.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-30',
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
    slug: EXCLUSIVE_OPS_SLUG,
    title: 'A distributed lock without Redis: tested Postgres locks',
    summary:
      'Prevent a job from running twice using a Postgres transaction lock, a lease row, or a cron’s own skip option, tested live against ten and thirty requests at once.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-30',
    faq: [
      {
        question: 'How do I stop a job from running twice without Redis?',
        answer:
          'If your app already has Postgres, take a transaction lock (`pg_try_advisory_xact_lock`) for work that takes seconds, or a lease row for work that takes longer. In our tests both let exactly one of ten or thirty simultaneous runs through; a session lock over a pooled connection let all of them through.',
      },
      {
        question: 'Why doesn’t pg_advisory_lock work over a pooled connection?',
        answer:
          'A pooler in transaction mode can send two statements from your app to two different database connections. A session-level advisory lock belongs to one specific connection, so callers can all be told they hold it at once. Use the `xact` variants, which are tied to a transaction instead.',
      },
      {
        question: 'How do I make a scheduled job skip a run that is still in progress?',
        answer:
          'Add `--skip-if-running` to `gregale cron create`. In our test it never started a new run while the previous one was still going, for that one cron; it does not coordinate separate crons or manual triggers.',
      },
      {
        question: 'Does a lock stop the same event from being processed twice?',
        answer:
          'No. A lock only stops overlap: once the work finishes, the same key can run again. If an event can arrive more than once, for example a repeated webhook, record its ID under a unique constraint and skip it the second time.',
      },
    ],
  },
  {
    slug: FEATURE_FLAGS_SLUG,
    title: 'Feature flags built into your hosting, without LaunchDarkly',
    summary:
      'Turn a feature on for one customer or 10%, and off again on the next request. Flags are part of every Gregale plan, with Node.js, Python and Go SDKs.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Can I use feature flags without paying for LaunchDarkly?',
        answer:
          'Yes, if your app runs on Gregale. Flags are part of every plan, including Free, and are in beta. LaunchDarkly also has a free plan for developers, and then charges for services and monthly users.',
      },
      {
        question: 'How fast does a flag change reach customers?',
        answer:
          'In our test on December 26, 2026, a new checkout was on 2.3 seconds after the command. After the emergency switch, the next request half a second later had the old one.',
      },
      {
        question: 'How do I turn a feature on for one customer only?',
        answer:
          'Add a rule for that customer. Gregale knows who is calling when they use their own API key or login token. In our test Alice got the new checkout and Bob kept the old one.',
      },
      {
        question: 'What stops two people from overwriting each other’s flag change?',
        answer:
          'Each change needs the number of the version it is based on. If someone else published in between, the change is refused and nothing is overwritten.',
      },
      {
        question: 'Do I need a project to use flags on Gregale?',
        answer:
          'Yes. Deploy the app with gregale deploy --project, or start from the flags-node template. An app that is deployed alone can’t read flags.',
      },
    ],
  },
  {
    slug: PLATFORM_TENANTS_SLUG,
    title: 'Add and remove customers of a multi-tenant SaaS without leftovers',
    summary:
      'Add a customer to all your apps in one step that works completely or not at all, and remove them with a plan you check first. What we tested, and what not.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-31',
    faq: [
      {
        question: 'How do I add a new customer to several apps at once?',
        answer:
          'On Gregale, write the customer and the apps into one file and run `gregale api tenant apply --file customer.json --dry-run` to see the plan. Run it again without --dry-run to do it. It either works completely or changes nothing.',
      },
      {
        question: 'What happens if my sign-up script runs twice?',
        answer:
          'Nothing changes. In our test, the second run answered “unchanged” with the same ids. It also didn’t switch a paused customer back on.',
      },
      {
        question: 'How do I remove a customer without forgetting a key?',
        answer:
          'Ask for the offboarding plan. It lists all keys and connections and returns a code for this state. Send that code back to carry it out. If anything has changed since, you get a 409 and nothing is touched.',
      },
      {
        question: 'Is a customer’s data deleted when I remove them?',
        answer:
          'No. Usage, invoices and history stay, and your own database is not part of it. Export and delete the customer’s rows yourself.',
      },
    ],
  },
  {
    slug: AUDIT_LOGS_SLUG,
    title: 'Who changed production? Audit logs for people and AI agents',
    summary:
      'Give each AI agent its own key, then read two logs: what the agent did and why, and what happened in the account. With commands, a real entry from our test, and how other platforms compare.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-28',
    faq: [
      {
        question: 'How do I see what an AI agent changed in production?',
        answer:
          'Give it its own key, then read that key’s activity. On Gregale, `gregale mcp connection activity CONNECTION_ID` lists each write from the last 7 days with the time, the result, the approval and the reason the agent gave.',
      },
      {
        question: 'Can I tell an agent’s changes apart from mine?',
        answer:
          'Only if it has its own key. If the agent uses your login or a shared token, every log shows the same name.',
      },
      {
        question: 'How long does Gregale keep the audit log?',
        answer:
          'The account audit log is kept for 90 days on every plan. An agent’s activity log is kept for 7 days. A separate log, `GET /v1/audit-log`, stays after an app or key is deleted.',
      },
      {
        question: 'Does the audit log show requests that were blocked?',
        answer:
          'Not in the agent’s activity log. Requests that wait for approval are listed with `gregale mcp connection status`, with their review links.',
      },
      {
        question: 'Can I log every request to my app?',
        answer:
          'Yes, with `GET /v1/apps/{slug}/audit/requests`. It is off until you turn it on and keeps 30 days. Paths can contain personal data, so check that first.',
      },
      {
        question: 'How do I find who triggered a deployment?',
        answer:
          'Find the deploy.requested event in workspace Activity and match both the app ID and deployment ID. The recorded actor is the original requester, not necessarily the person who promoted it.',
      },
    ],
  },
  {
    slug: HEROKU_PG15_SLUG,
    title: 'Heroku Postgres 15 EOL (Feb 2027): upgrade or migrate',
    summary:
      'Forced upgrades start January 28, 2027 and deletion on February 28. The Heroku upgrade commands by plan, their downtime, and how to move the database instead.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-25',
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
        question: 'How do I upgrade Heroku Postgres 15 myself?',
        answer:
          'On an Essential plan run heroku pg:upgrade:run with a target version, with maintenance mode on. On Standard and higher plans run pg:upgrade:prepare first, then pg:upgrade:dryrun and pg:upgrade:run at an hour you choose. Heroku expects about 10 minutes of downtime for most databases.',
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
          'Yes, in beta: Redis-compatible caches built on Valkey, from the Hobby plan up and with 512 MB at most. Heroku’s Valkey 7 reaches end of life on February 19, 2027. Move larger or critical data to a dedicated Redis host.',
      },
    ],
  },
  {
    slug: PUSHER_ABLY_ALT_SLUG,
    title: 'Pusher vs Ably in 2026: pricing, limits and 7 alternatives',
    summary:
      'Pusher bills connections, from $49 a month. Ably bills monthly users, from $29. Delivery, limits and cost examples, plus seven alternatives such as Centrifugo.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-29',
    faq: [
      {
        question: 'Is Ably better than Pusher?',
        answer:
          'For reliability, yes: Ably keeps order per publisher and sends missed messages again after a short disconnect, while Pusher’s docs give no guarantee of delivery or order. Pusher is simpler, and costs less when you have many users and few of them online at once.',
      },
      {
        question: 'How much do Pusher and Ably cost?',
        answer:
          'Pusher Channels is free up to 100 connections and 200,000 messages a day, then $49 a month for 500 connections and $99 for 2,000. Ably is free up to 500 monthly users, then from $29 a month for 1,000 users billed yearly, or $35 billed monthly.',
      },
      {
        question: 'What happens when I go over the limit?',
        answer:
          'Pusher refuses new connections or messages until you upgrade. Ably charges $0.05 for each extra monthly user on paid plans and doesn’t cut you off. Free Ably accounts are restricted past 500 users.',
      },
      {
        question: 'What is the best open-source alternative to Pusher?',
        answer:
          'Laravel Reverb for a Laravel app, because it speaks Pusher’s protocol and is still updated. Centrifugo for any language, with history and recovery, but its own client libraries. Soketi is Pusher-compatible too, though its last release is from March 2024.',
      },
      {
        question: 'Can WebSockets stay open while my backend sleeps?',
        answer:
          'Yes, if another service holds them. Pusher, Ably and Cloudflare Durable Objects do that. Gregale managed realtime, in beta on paid plans from $10 a month, does it for apps on Gregale, with 200 connections on Hobby.',
      },
      {
        question: 'How do I get messages that were sent while the client was offline?',
        answer:
          'Store every message with a rising id, and after a reconnect ask your API for everything after the last id. Wait until the channel is subscribed and hold new messages until the answer is there. Without that, our client lost 214 of 300 messages when the API was slow.',
      },
    ],
  },
  {
    slug: MODAL_ALT_SLUG,
    title: 'Modal alternatives in 2026: serverless GPUs and Python API hosting',
    summary:
      'Runpod, Beam, Baseten, Replicate, Cloud Run and Koyeb compared with Modal on GPU prices and idle billing, plus app hosts for Python APIs without a GPU.',
    publishedOn: '2026-12-09',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'What is the best alternative to Modal for GPUs?',
        answer:
          'Runpod if you have your own Docker image, Beam if you want the same style of Python code, Baseten to serve your own model to customers, Replicate or fal to call a model that is already packaged, and Google Cloud Run if you already use Google Cloud.',
      },
      {
        question: 'What does Modal cost for a team of five?',
        answer:
          '$250 a month, because Starter stops at 3 people. The Team plan has unlimited seats and includes $100 of credits. Beam comes to $139 for five, before usage. If only one or two people work on the model, they can stay on Starter while the API and database run on an app host.',
      },
      {
        question: 'Does Gregale have GPUs?',
        answer:
          'No. Gregale runs apps on CPUs only. It fits a Python API that calls a model somewhere else, for example on Modal, OpenAI or Anthropic.',
      },
      {
        question: 'How much does Modal cost?',
        answer:
          'The Starter plan is $0 a month with $30 of credits every month. After that you pay per second: about $0.54 an hour for a T4 GPU, $2.69 for an 80 GB A100 and $4.29 for an H100, plus CPU and memory. A container is billed for 60 seconds after its last input by default.',
      },
      {
        question: 'Can I move a FastAPI app from Modal to another host?',
        answer:
          'Yes. The FastAPI object inside the decorated function is a normal app. Put its packages in requirements.txt, copy the secrets into environment variables, replace Modal volumes with a database or object storage, and start it with uvicorn.',
      },
      {
        question: 'Can I run an embedding model without a GPU?',
        answer:
          'Often, yes. all-MiniLM-L6-v2 as an int8 ONNX model took 12 ms for one text and 162 ms for 64 on a CPU in our test of December 29, 2026, in an app with 512 MB. Language models and image models still need a GPU.',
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
      'Say how much one copy of your app should carry, and Gregale adds copies when it gets busy. From one to four in 2 seconds in our test. With one trap to avoid.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I autoscale an app on Gregale?',
        answer:
          'Add a scaling part to gregale.yaml with max_instances and a target, such as 20 requests at the same time for each copy. Then raise the app’s own limit with gregale app scale my-api --max-concurrency 4 and deploy.',
      },
      {
        question: 'Why does my app stay at one copy?',
        answer:
          'Most likely its own limit is still 1. The max_instances value in gregale.yaml doesn’t raise it. Run gregale app scale with --max-concurrency. In our test three more copies started one second after we did that and sent load again.',
      },
      {
        question: 'Which signal should I choose?',
        answer:
          'Start with concurrent_requests, the number of requests at the same time. Use cpu for work that computes, such as images. You can list several, and the most demanding one decides.',
      },
      {
        question: 'How do I keep a copy ready during working hours?',
        answer:
          'Add a schedule with a start time, a length and min_instances, in your own time zone. In a test on December 8, 2026, the copy started at the first second of the window and was gone 3 seconds after its end.',
      },
      {
        question: 'How many copies can one app have?',
        answer:
          'One on Free, 2 on Hobby, 5 on Pro and 20 on Scale. An app with min_instances 0 still sleeps when nobody uses it.',
      },
    ],
  },
  {
    slug: DEPLOY_ALIAS_SLUG,
    title: 'Give one version of your app a fixed address of its own',
    summary:
      'Call a version “candidate” or “previous” and open it at an address of its own, while customers keep the normal one. We tested how long such an address works. Compared with Cloud Run and Vercel.',
    publishedOn: '2026-12-08',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What is a deployment alias?',
        answer:
          "A name for one version of your app, with an address of its own. gregale release alias set --app my-api --name candidate --release v4 creates it. The normal address of the app doesn't change, and neither does what your customers get.",
      },
      {
        question: 'Can I move the address to another version?',
        answer:
          'Yes. Run the same command with the same name and the next version. The address stays the same, so bookmarks and test scripts keep working.',
      },
      {
        question: 'How long does the address of a version work?',
        answer:
          'Until a normal release replaces that version. Then the address answers 409. If you release with --no-traffic and promote, the older versions stay ready and keep their addresses.',
      },
      {
        question: 'Is the address public?',
        answer:
          'It has the same lock as your app. If the app asks for a password or a key, the address does too. If your app is open, everybody who has the link can open it.',
      },
      {
        question: 'How many addresses can an app have?',
        answer:
          '5 on Free, 10 on Hobby, 25 on Pro and 50 on Scale. You can always move an existing one to another version.',
      },
      {
        question: "How is this different from Vercel's deployment URLs?",
        answer:
          'Vercel gives every version an address by itself and keeps it as long as the version is kept, 30 days by default on Hobby and Pro. On Gregale you choose the name, and it works until a normal release replaces the version.',
      },
    ],
  },
  {
    slug: KOYEB_MISTRAL_SLUG,
    title: 'Koyeb after Mistral: is the Starter plan gone, and what to do now',
    summary:
      'Koyeb is joining Mistral AI and new users need Pro at $29 a month. What changes for Starter accounts, what a small app costs, and how to move one.',
    publishedOn: '2026-12-05',
    updatedOn: '2027-01-01',
    faq: [
      {
        question: 'Did Mistral AI buy Koyeb?',
        answer:
          'Koyeb announced a definitive agreement to join Mistral AI on February 17, 2026, subject to closing conditions. As of December 25, 2026, neither Koyeb’s blog nor its changelog had announced that the deal closed.',
      },
      {
        question: 'Is Koyeb shutting down?',
        answer:
          'No. Koyeb says it stays a serverless platform and becomes a core component of Mistral Compute, with a focus on customers on Pro and above, inference, sandboxes and MCP servers.',
      },
      {
        question: 'What happens to my Koyeb Starter plan?',
        answer:
          'Nothing, according to Koyeb: an organization already on Starter keeps it, Koyeb keeps billing it directly, and no Mistral account is needed. Koyeb has not announced an end date for Starter.',
      },
      {
        question: 'Can a new user still get the Koyeb Starter plan?',
        answer:
          'Not at sign-up. New organizations must choose Pro, Scale or Enterprise. Koyeb’s pricing FAQ still says a Pro customer can switch to Starter, which its announcement contradicts, so ask Koyeb first.',
      },
      {
        question: 'Does Koyeb still have a free plan?',
        answer:
          'Not for new users. Pro is $29 a month with $10 of compute included. Each organization still gets one Free Instance (512 MB, 0.1 vCPU) and a free database type limited to 5 hours of compute a month.',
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
      {
        question: 'Are there Koyeb alternatives with a lower price?',
        answer:
          'For one 512 MB service and Postgres that run all month, Fly.io comes to $7.69, DigitalOcean to $12 and Render to $13 plus storage. Gregale is $10 while the database is awake up to about 3 hours a day, $30 up to about 10, and $99 day and night. A new Koyeb account pays $29 before the database.',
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
    updatedOn: '2026-12-28',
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
      {
        question: 'Why does my MCP endpoint return 401 with Bearer realm="apps"?',
        answer:
          'The app was first deployed via generic gregale deploy, enabling Gregale’s API-key gate. Clear it with gregale app update my-mcp --no-require-authn, so gregale-mcp.json controls auth instead.',
      },
      {
        question: 'Why does my MCP server work in Claude Code but fail in browser clients?',
        answer:
          'Browser clients send an Origin header, and gregale-mcp.json defaults allowed_origins to empty ([]), which rejects every request carrying a browser Origin. Add your exact trusted browser origins and redeploy.',
      },
    ],
  },
  {
    slug: COMPOSE_SLUG,
    title: 'How to deploy a Docker Compose app to production',
    summary:
      'Put a docker-compose.yml online with one command: a plan first, a managed Postgres, private services and migrations. With what went wrong in our test.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Can I deploy a docker-compose.yml to production without rewriting it?',
        answer:
          'On Gregale, mostly yes. Run gregale deploy in the folder with the file. It shows every service it will create and asks first. Each service becomes its own app. If your migration creates tables, give it a second database login with one extra command.',
      },
      {
        question: 'What happens to the postgres and redis services in my Compose file?',
        answer:
          'A postgres service becomes a managed database named after the project, such as shop-db, on Hobby and above. redis, mysql and mongo are not started. The plan lists the variables you have to fill in for them.',
      },
      {
        question: 'Do Compose volumes work on Gregale?',
        answer:
          'No. You get a warning, and each start begins with a fresh disk. Keep data in the managed database or in a bucket.',
      },
      {
        question: 'Which hosts can run a docker-compose.yml online?',
        answer:
          'Your own server with Docker, Coolify or Dokploy runs any file, volumes included. Gregale, Fly.io, Google Cloud Run and Azure Container Apps read the file and support a part of it. On Railway and Render you create each service yourself.',
      },
      {
        question: 'How do I run database migrations with Docker Compose in production?',
        answer:
          'Make the migration a service of its own. Let it wait for the database with service_healthy, and let the app wait for the migration with service_completed_successfully. On Gregale that step runs before each release, and if it fails, the old version stays online.',
      },
      {
        question: 'Which Gregale plan does a Compose project need?',
        answer:
          'Each service counts as one app. Free supports a project with one service. Two or more services, or a managed database, need Hobby ($10 a month) or higher.',
      },
    ],
  },
  {
    slug: WAKE_PAGE_SLUG,
    title: 'How to show a “waking up” page instead of a timeout during a cold start',
    summary:
      'When a sleeping app takes a while to start, visitors see a short waking page that turns into your app by itself. You build nothing. Measured in production, and compared with Render, Railway and Fly.io.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I show a loading page while my app cold-starts?',
        answer:
          "On Gregale you don't build one. If an app takes longer than 1.5 seconds to wake, a browser gets a “Waking up your app…” page. It looks again about every second and turns into your app as soon as it answers.",
      },
      {
        question: 'Will my API clients get an HTML page instead of JSON?',
        answer:
          'No. Only a browser that opens a page gets it. fetch() calls, API clients, curl, webhooks and POST requests wait for the real answer.',
      },
      {
        question: 'How often do visitors see the waking page?',
        answer:
          'Rarely. A sleeping app usually continues from a saved copy of its memory. In our test on December 26, 2026 that took 0.6 to 0.8 seconds, so no page was shown. The page appeared when the app had to start from the beginning.',
      },
      {
        question: 'How do I make sure that nobody ever waits?',
        answer:
          'Keep one copy awake on any paid plan with gregale app my-app --min 1. It costs the same as any other running time.',
      },
    ],
  },
  {
    slug: CORS_SLUG,
    title: 'How to fix CORS errors without changing your backend code',
    summary:
      'Fix browser CORS errors with one command: the edge answers preflights and adds CORS headers, with no change to your API. Compared with Vercel, Render, Railway.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-29',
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
      {
        question: 'Does a shared CORS preset apply to every API?',
        answer:
          'No. It only applies to edge rules referencing the preset. It does not replace authorization.',
      },
      {
        question: 'Does a CORS error mean that the request was not carried out?',
        answer:
          'No. For a plain GET or a form POST, the browser sends the request and only hides the answer. In our test on December 29, 2026, the app had carried out a form POST that the page saw as failed. A JSON POST is stopped earlier, at the preflight.',
      },
    ],
  },
  {
    slug: SECURITY_HEADERS_SLUG,
    title: 'How to add security headers (HSTS, CSP) without changing your code',
    summary:
      'Three security headers are there from the start, and one command adds a Content-Security-Policy and the rest. In our production test it stopped an injected script about a second later, without a deploy.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'Which security headers does Gregale add by default?',
        answer:
          'Strict-Transport-Security, X-Content-Type-Options: nosniff and Referrer-Policy: strict-origin-when-cross-origin, unless your app sends its own. X-Frame-Options and Permissions-Policy are yours to add.',
      },
      {
        question: 'How do I add a Content-Security-Policy without changing my code?',
        answer:
          "Create a headers edge rule: gregale edge rule create --app my-app --kind headers --match-host @app --match-path '/**' --headers-response-set \"Content-Security-Policy:default-src 'self'\". It works about a second later, on every page and every address of the app.",
      },
      {
        question: 'Can a Content-Security-Policy break my site?',
        answer:
          'Yes, if it stops a script that you want. Send Content-Security-Policy-Report-Only first: the browser lists in its console what it would stop, and stops nothing.',
      },
      {
        question: 'Why does my header show up only on the home page?',
        answer:
          "A rule without --match-path matches only the root path. Use --match-path '/**' for every page.",
      },
      {
        question: "Does my app's own header win over Gregale's?",
        answer:
          'Over the three defaults, yes. A rule that sets a header replaces the one your app sends.',
      },
    ],
  },
  {
    slug: RATE_LIMIT_SLUG,
    title: 'How to rate-limit an API per IP without writing code',
    summary:
      'One command stops callers who send too many requests, before they reach your app. In our production test 71 of 100 rapid requests got a 429, and a sleeping app stayed asleep. Compared with Vercel, Cloud Run, Render, Railway and Fly.io.',
    publishedOn: '2026-11-27',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I rate-limit an API per IP without code?',
        answer:
          "On Gregale, create a throttle edge rule keyed by IP: gregale edge rule create --app my-api --kind throttle --match-host @app --match-path '/api/**' --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20. Whoever sends more gets a 429 with the code rate_limited.",
      },
      {
        question: 'Do refused requests wake my app or cost money?',
        answer:
          'No. Gregale answers them before they reach your app. In our test a sleeping app stayed asleep while five requests over the limit came in, so they used no running time.',
      },
      {
        question: 'Does the limit count per server or for the whole app?',
        answer: 'For the whole app. It is counted across every gateway that serves it.',
      },
      {
        question: 'Can I limit only failed logins?',
        answer:
          'Yes. With count_statuses set to [401], only wrong passwords count. People who type theirs correctly are never slowed down.',
      },
      {
        question: 'How many rules can I have?',
        answer:
          'Throttle rules per app: 1 on Free, 5 on Hobby, 25 on Pro and 100 on Scale. The highest rate is 5, 20, 100 and 500 requests a second, with a burst of 20, 100, 500 and 2,000.',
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
      'Give each SaaS customer a subdomain or their own domain on one app, with HTTPS included. The setup, the code that keeps customers apart, and what others charge.',
    publishedOn: '2026-12-09',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I give every SaaS customer a subdomain on Gregale?',
        answer:
          "Add one domain with a star to the app: gregale domain create --app my-saas --domain '*.yourapp.com'. Publish the two records it prints, and every name under it works. Each name gets its own certificate on the first visit. You need the Pro plan or higher.",
      },
      {
        question: 'How do customers bring their own domain?',
        answer:
          'Your sign-up page calls POST /v1/domains with the domain and your app id, and shows the customer the two records from the answer. GET /v1/domains/{domain}/status says what is still missing until the status is ready. This works on every plan.',
      },
      {
        question: 'Does Gregale charge per custom domain?',
        answer:
          'No. Only domains that are still waiting for their proof are limited: 20 per app and 100 per account on Pro, 100 and 500 on Scale. Cloudflare for SaaS charges $0.10 a month for each one past 100, and Render $0.25 a month for each one past the plan’s number.',
      },
      {
        question: 'How many wildcard subdomains can get a certificate?',
        answer:
          'At most 40 new names in any 7 days. Names that have a certificate keep it. List the names you use with gregale domain host set, up to 100, so that random names can’t use them up.',
      },
      {
        question: 'How does my app know which customer a request is for?',
        answer:
          'Your code reads the Host header and looks up the customer. Refuse addresses you don’t know, and check on every request that the signed-in user belongs to that customer.',
      },
    ],
  },
  {
    slug: ENV_UNDO_SLUG,
    title: 'How to undo a bad environment variable change',
    summary:
      'A wrong setting broke our shop. Gregale put the old values back after 17 seconds, by itself. See how, what it can’t catch, and how to go back by hand.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I undo a bad environment variable change?',
        answer:
          'On Gregale you often don’t have to. If a change makes the app fail, the old values come back by themselves. By hand, gregale env history my-api shows the changes and gregale env rollback goes back to an earlier one.',
      },
      {
        question: 'When does Gregale undo a change by itself?',
        answer:
          'When at least 5 requests fail with a server error and they are at least half of the requests, in the 10 minutes after the first request with the new value. In our test that took 17 seconds.',
      },
      {
        question: 'Does going back also restore secrets?',
        answer:
          'Yes. Gregale keeps replaced secret values locked for 30 days, up to 10 for each name, and never shows them. The rollback names every secret it restored, and every one it could not.',
      },
      {
        question: 'Were my other changes undone too?',
        answer:
          'Perhaps. Gregale goes back to the last point it is sure about, so good values that you set a few minutes earlier can be undone with the bad one. Read the history and set them again.',
      },
      {
        question: 'Do I have to deploy again after changing a variable?',
        answer:
          'No. Add --restart to apply the new value now. Without it, the app uses the value the next time it starts fresh.',
      },
    ],
  },
  {
    slug: ONE_OFF_SLUG,
    title: 'How to run a one-off command in production (a heroku run alternative)',
    summary:
      'Run a script against production in a fresh VM with the same code, keys and database. Done in 1.3 seconds in our test, and visitors don’t notice.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'What is the Gregale equivalent of heroku run?',
        answer:
          'gregale app exec my-api -- followed by your command. It runs in a fresh VM made from the live version, with the same code, variables, keys and database. You see the output, and the command’s exit code comes back.',
      },
      {
        question: 'Does a one-off command affect my running app?',
        answer:
          'It runs in a VM of its own that never gets visitors and is gone at the end. In our test the app answered every request meanwhile. A script can of course still change your data, so try it on a copy of the database first.',
      },
      {
        question: 'Can I run a script that isn’t deployed?',
        answer:
          'Yes. Send it along, for example with gregale app exec my-api -- node -e "$(cat fix.js)". It can use the packages that your app has.',
      },
      {
        question: 'How long can a one-off command run?',
        answer:
          'An hour, unless you set --timeout-seconds. A command that is stopped at its limit ends with 124. With --detach you don’t have to wait for it.',
      },
      {
        question: 'Is a one-off command billed?',
        answer:
          'Yes, like a running copy of your app: for each second until it ends, at the app’s memory size.',
      },
    ],
  },
  {
    slug: CI_DEPLOY_SLUG,
    title: 'Deploy from GitHub Actions without storing an API key',
    summary:
      'Push to GitHub, let your tests run, and deploy only if they pass, with no Gregale key in the repository. See a real run, including a failing test.',
    publishedOn: '2026-11-28',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I deploy to Gregale from GitHub Actions without a secret?',
        answer:
          'Run gregale github setup my-api --repo acme/my-api. It writes a workflow that signs in with a short-lived token from GitHub. In our test the repository had no stored secret.',
      },
      {
        question: 'Can I deploy only after my tests pass?',
        answer:
          'Yes. Add --wait-for CI, with the name of your test workflow. A commit with a failing test is not deployed, and the live version stays as it is.',
      },
      {
        question: 'How do I deploy from GitLab or another CI?',
        answer:
          'Create a deploy token for one app with gregale app deploy-token create --app my-api --label gitlab, store it as GREGALE_TOKEN, and run gregale deploy --name my-api --wait.',
      },
      {
        question: 'What can somebody do with a stolen deploy token?',
        answer:
          'Deploy that one app and change its settings, until you delete the token. It can’t see your other apps, delete the app or create more keys. It ends after 90 days by default.',
      },
    ],
  },
  {
    slug: 'per-route-upload-size-limits',
    title: 'Set a different upload size limit for each API route',
    summary:
      'Set per-route request body limits at the Gregale edge and verify a 413 on one endpoint while the same file passes another.',
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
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
      {
        question: 'Does an upload limit count compressed or uncompressed bytes?',
        answer:
          'It counts the bytes that are sent. In our test, 1 MiB of zeros compressed to 1,051 bytes passed a 64 KiB limit. If your framework unpacks request bodies, set a second limit on the unpacked size there.',
      },
    ],
  },
  {
    slug: 'private-cron-endpoint',
    title: 'Run a private cron endpoint without exposing it to the internet',
    summary:
      "Schedule an HTTP task on an app that the internet can't reach. Who gets in and who doesn't, tested, and what a run every minute costs.",
    publishedOn: '2026-12-03',
    updatedOn: '2026-12-29',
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
      {
        question: 'Can my other apps call an internal-only cron endpoint?',
        answer:
          'Yes. internal_only means private to your account. In our test on December 29, 2026, another app in the same account got 200 at the internal address, while its call to the public address got 403. Make the handler safe to run twice.',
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
    title: 'See where your visitors come from, without a script on your pages',
    summary:
      'See pages, websites, countries, bots and errors, counted in front of your app. We sent 190 known visits, and every number was right.',
    publishedOn: '2026-12-05',
    updatedOn: '2026-12-26',
    faq: [
      {
        question: 'How do I see which pages get the most visits?',
        answer:
          'Run gregale metric requests with the name of your app and --by route. Similar addresses become one line, such as GET /api/orders/{id}.',
      },
      {
        question: 'Can I see where my visitors come from without Google Analytics?',
        answer:
          'Yes. --by referrer_host shows the website, such as news.ycombinator.com or chatgpt.com, and --by country shows the country. No script, cookie or saved IP address is involved.',
      },
      {
        question: 'Are bots counted as people?',
        answer: 'No. --by ua_family shows browsers, bots and scripts apart from each other.',
      },
      {
        question: 'How long are the numbers kept?',
        answer: '3 days on Hobby, 7 on Pro and 14 on Scale. The Free plan keeps none.',
      },
    ],
  },
];

/** FAQ answers as plain text, for structured data: no Markdown code spans. */
export function plainFaq(entries: readonly FaqEntry[]): FaqEntry[] {
  return entries.map(({ question, answer }) => ({ question, answer: answer.replaceAll('`', '') }));
}

const CANARY_LINK = `[Canary deploys with automatic rollback](/articles/${CANARY_SLUG}) releases a good and a broken version under traffic, and explains what sends a release back.`;
const MICROVM_LINK = `[A microVM for every app](/articles/${MICROVM_SLUG}) shows what happens to one app when another one runs out of memory, and compares platforms.`;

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
const PG_UNDO_DELETE_LINK = `[Undo a bad DELETE in Postgres without losing later writes](/articles/${PG_UNDO_DELETE_SLUG}) copies the database from before the mistake and puts the missing rows back while the app stays online.`;
const REDIS_CACHE_LINK = `[A Redis-compatible cache that scales to zero and keeps its keys](/articles/${REDIS_CACHE_SLUG}) adds a Valkey cache to an app with \`gregale add redis\`, then measures it parking and waking with its keys.`;
const NORTHFLANK_ALTERNATIVES_LINK =
  '[Northflank alternatives in 2026](/articles/northflank-alternatives) compares the main platforms people move to from Northflank.';

const PREVIEW_LINK =
  '[Preview environments for every pull request](/articles/preview-environments) explains what a preview includes and keeps out, and compares it with other platforms.';
const MCP_LINK =
  '[Where to host an MCP server](/articles/mcp-server-hosting) explains what an MCP server needs from a host, and compares the options.';
const MCP_COST_LINK = `[How much does it cost to host an MCP server?](/articles/${MCP_COST_SLUG}) works out a month at 100, 1,000 and 10,000 tool calls a day on Cloudflare Workers, Vercel, Cloud Run, Fly.io, Render and Gregale, with measured cold starts.`;
const MCP_MONITORING_LINK = `[Monitor an MCP server](/articles/${MCP_MONITORING_SLUG}) checks initialize and the tool catalog before each deploy and every minute, and fails on changed tool descriptions.`;
const NO_DEVOPS_LINK =
  '[Hosting a startup backend without a DevOps engineer](/articles/backend-without-devops) lists the operations work Gregale does and what your team still owns.';

const FASTAPI_JOBS_LINK = `[Where to host a FastAPI app with background jobs and Postgres](/articles/${FASTAPI_JOBS_SLUG}) explains where each kind of background work belongs, and compares the options.`;
const NODE_WORKER_LINK = `[Run a Node.js API and a worker from one Compose file](/articles/${NODE_WORKER_SLUG}) shows the setup, what happens when the worker crashes, and what it costs on each platform.`;

const PREVIEW_REVIEW_LINK = `[Coding agent previews with human approval for production](/articles/${APPROVAL_SLUG})`;
const AGENT_SAFETY_LINK = `[Best cloud platform for AI coding agents in 2026](/articles/${BEST_CLOUD_AGENTS_SLUG}), [Human approval before an AI agent changes production](/articles/${APPROVAL_SLUG}), [Undo what an AI agent changed in production](/articles/${UNDO_SLUG}), [Cap what an AI agent adds to your hosting bill](/articles/${BUDGET_SLUG}) and [Hosting platforms with an MCP server that deploys, reads logs and rolls back](/articles/${MCP_OPERATIONS_SLUG}) compare platforms and explain the limits Gregale puts on coding agents.`;
const CLAUDE_CODE_LINK = `[Let Claude Code deploy to production safely](/articles/${CLAUDE_CODE_SLUG}) shows the setup and the guardrails that hold whatever the agent runs.`;
const CODING_CLI_LINK = `[The same setup for Codex, Cursor and Gemini CLI](/articles/${CLAUDE_CODE_SLUG}#the-same-setup-for-codex-cursor-and-gemini-cli) shows where each tool keeps its rules, and the key to give it. ${AGENT_SAFETY_LINK}`;

const DATABASE_ROLLBACK_LINK = `[Undo a database migration, and get deleted data back](/articles/${DATABASE_ROLLBACK_SLUG}) has the undo command for 12 tools and a dropped column that we recovered in production in 20 seconds.`;
const COLD_START_TIMES_LINK = `[How long is a cold start?](/articles/${COLD_START_TIMES_SLUG}) compares cold boots, restores and client response headers for Go, Node.js, Bun, FastAPI and Spring Boot, with CSV and JSON downloads.`;
const COLD_START_LINK = `[The first HTTP request after an idle hour](/articles/${COLD_START_SLUG}) compares a Go app after 1, 10 and 60 minutes idle and explains how to repeat the test.`;
const REALTIME_SCALE_ZERO_LINK = `[Host a WebSocket app that scales to zero](/articles/${REALTIME_SCALE_ZERO_SLUG}) shows how connections stay open while your app sleeps, with a tested example.`;
const INBOUND_WEBHOOKS_LINK = `[Never miss a Stripe webhook while your server is down](/articles/${INBOUND_WEBHOOKS_SLUG}) shows the setup, what happened when we broke the receiver for 4 minutes, and how to space out the retries.`;
const EDGE_CACHE_LINK = `[Cache API responses at the edge](/articles/${EDGE_CACHE_SLUG}) shows one route cached in production, how to clear one product, and what is never cached.`;
const OUTBOUND_RELAY_LINK = `[Call Stripe, OpenAI and third-party APIs without API keys in your app](/articles/${OUTBOUND_RELAY_SLUG}) explains zero-secret credential injection, route allowlists and daily budgets.`;
const OPENAPI_GATE_LINK = `[Block breaking OpenAPI changes and probe routes before traffic shifts](/articles/${OPENAPI_GATE_SLUG}) explains exit code \`2\`/\`3\` schema gates and \`x-gregale-hosting-check\` candidate probes.`;
const CODE_WORKFLOWS_LINK = `[Durable multi-step workflows without running Temporal](/articles/${CODE_WORKFLOWS_SLUG}) builds a refund that waits for a person, with retries and a tested run.`;
const SECRET_ROTATION_LINK = `[Rotate your database password and secrets without restarting your app](/articles/${SECRET_ROTATION_SLUG}) changes a key under traffic in three ways, with the time each one took and the code for a live reload.`;
const INTERNAL_SERVICES_LINK = `[Private service-to-service networking with caller allowlists and no VPC](/articles/${INTERNAL_SERVICES_SLUG}) explains zero-VPC discovery, caller scopes, private HTTPS and PR preview isolation.`;
const COMPANIONS_LINK = `[Run OpenTelemetry, Datadog and proxy sidecars on a PaaS without Kubernetes](/articles/${COMPANIONS_SLUG}) explains presets, custom digest-pinned companions, probes and secret grants.`;
const PULL_QUEUE_WORKERS_LINK = `[Run SQS-style pull queue workers with zero-secret workload identity](/articles/${PULL_QUEUE_WORKERS_SLUG}) explains pull leases, SDK heartbeating, scale-in safety and production isolation.`;
const SPEND_CAPS_LINK = `[Which clouds have a hard spending cap](/articles/${SPEND_CAPS_SLUG}) compares six platforms and lists what stops and what waits at the cap.`;
const OTEL_TRACING_LINK = `[One-line OpenTelemetry tracing with deploy-to-deploy SQL regression detection](/articles/${OTEL_TRACING_SLUG}) explains zero-code instrumentation, SQL normalization, PII redaction and OTLP forwarding.`;
const AUTOSCALE_LAG_LINK = `[Autoscale containers from zero on Kafka lag, custom metrics and schedules](/articles/${AUTOSCALE_LAG_SLUG}) explains queue_lag vs queue_depth, pushed backlog metrics and cron warm windows.`;
const ENV_PROMOTION_LINK = `[Promote tested staging artifacts to production without rebuilding](/articles/${ENV_PROMOTION_SLUG}) shows how to move the build you tested to production, and how to go back.`;
const SYNTHETIC_CHECKS_LINK = `[Synthetic uptime checks on scale-to-zero apps without accidental bills](/articles/${SYNTHETIC_CHECKS_SLUG}) explains external probe alerts, failure classes and exact per-plan wake costs.`;
const STATIC_EGRESS_IP_LINK = `[Static egress IP on scale-to-zero without a NAT Gateway](/articles/${STATIC_EGRESS_IP_SLUG}) explains how to bind a dedicated outbound IP per app and region for partner allowlists.`;
const ATOMIC_RELEASES_LINK = `[Release several services together, in the right order](/articles/${ATOMIC_RELEASES_SLUG}) shows what happens when one of them is broken, and how to take the whole release back.`;
const BINDING_VERIFICATION_LINK = `[Check a new version’s database and storage before it goes live](/articles/${BINDING_VERIFICATION_SLUG}) stages a version without visitors, tests its connections, and sends people to it only when they work.`;
const RELEASE_CONTROLS_LINK = `[Stop Friday-night outages with deploy freezes, approvals and scheduled rollouts](/articles/${RELEASE_CONTROLS_SLUG}) explains MFA human approvals, recurring/post-rollback freezes and scheduled deployments.`;
const EDGE_RULES_TRACE_LINK = `[Block bad requests before they reach your app](/articles/${EDGE_RULES_TRACE_SLUG}) adds three rules, tests one exact request, and takes a mistake back.`;
const CRONS_EVENTS_LINK = `[Cron jobs and delayed tasks without an always-on server](/articles/${CRONS_EVENTS_SLUG}) gives a schedule to a page of your app, and shows what you see when a job fails or runs too long.`;
const EGRESS_DENYLIST_LINK = `[SSRF protection that is on for every app from the first deploy](/articles/${EGRESS_DENYLIST_SLUG}) tries private networks, the metadata address and spam ports from inside an app.`;
const STORED_WORKFLOW_RECOVERY_LINK = `[Diagnose and recover failed stored workflows and missed schedules safely](/articles/${STORED_WORKFLOW_RECOVERY_SLUG}) explains recovery diagnostics, generation-fenced resumes, schedule catch-up and batch jobs.`;
const CONTAINER_COMPAT_LINK = `[Docker hosting compared by price, storage and idle time](/articles/${CONTAINER_COMPAT_SLUG}) covers nine hosts, what happens to files inside a container, and a tested deploy.`;
const PRIVATE_REGISTRY_LINK = `[Deploy a private Docker image from GHCR, ECR or Docker Hub](/articles/${PRIVATE_REGISTRY_SLUG}) stores one read-only credential per app, reuses docker login, and exchanges ECR access keys at pull time.`;
const ANTIGRAVITY_LINK =
  '[Connect Antigravity IDE to an MCP server and deploy backends safely](/articles/antigravity-ide-mcp-server-deploy) covers browser OAuth MCP setup, `AGENTS.md`, scoped CI keys and hosting custom Streamable HTTP MCP servers.';
const BOT_BILL_SHOCK_LINK =
  '[How to stop bots from running up your hosting bill](/articles/stop-bot-traffic-cloud-bill-shock) sends 330 bad and saved requests to a sleeping app that stays asleep.';
const VIBE_DEPLOY_LINK =
  '[Deploy a vibe-coded app to production without nasty surprises](/articles/deploy-vibe-coded-app-to-production) deploys an app with five common mistakes and shows which ones were caught before a visitor saw them.';
const PYTHON_FASTMCP_LINK =
  '[Where to host a Python FastMCP remote MCP server with auth and scale-to-zero](/articles/host-python-fastmcp-server) explains CPython 3.13 support, $0 idle parking and fail-closed tool allowlists.';
const REMOTE_DEV_LINK =
  '[Remote cloud dev environments without Docker Desktop or local KVM](/articles/remote-dev-environment-without-docker-desktop) covers hot-reload remote microVMs, Postgres bindings and auto-expiring leases.';
const NEXTJS_POSTGRES_LINK = `[Host Next.js and Postgres together, outside Vercel](/articles/${NEXTJS_POSTGRES_SLUG}) deploys Next.js 16 with a new database in one command and shows what happens to a release that can’t start.`;
const MIRRORING_LINK = `[Test a new release on real production traffic without users seeing it](/articles/${MIRRORING_SLUG}) shows how to mirror live requests to a dark deploy and compare its answers, and how other platforms handle it.`;
const PG_BRANCH_LINK = `[Test a migration on a copy of production Postgres that deletes itself](/articles/${PG_BRANCH_SLUG}) shows a branch, migrate and expire workflow, plan limits, and how other platforms compare.`;
const BATCH_JOBS_LINK = `[Fan out a batch job, one task per input, and re-run only the failures](/articles/${BATCH_JOBS_SLUG}) explains input manifests, failure rules and replays, and compares Cloud Run jobs and AWS Batch.`;
const DEPLOY_GUARD_LINK = `[Block deploys of vulnerable or unsigned images with a per-app policy](/articles/${DEPLOY_GUARD_SLUG}) explains the off, warn and enforce policies, quarantine and recovery.`;
const BOTS_LINK = `[Telegram bots by webhook](/articles/${TELEGRAM_SLUG}), [Discord interactions endpoints](/articles/${DISCORD_SLUG}) and [Slack Bolt apps in HTTP mode](/articles/${SLACK_SLUG}) show chat bots that answer within each platform's deadline and cost nothing between messages.`;
const RAILS_LINK = `[Deploy Rails 8 with PostgreSQL and migrations that run before traffic](/articles/${RAILS_SLUG}) shows the changes a generated Rails app needs, the release script that migrates with the migration credential, and measured memory and image size.`;
const RAILWAY_CONFIG_LINK = `[railway.json (Config as Code) is deprecated](/articles/${RAILWAY_CONFIG_SLUG}) shows the migration to .railway/railway.ts, the steps that can go wrong, and the same settings in gregale.yaml.`;
const RUST_AXUM_LINK = `[Host a Rust Axum API with PostgreSQL on scale-to-zero microVMs](/articles/${RUST_AXUM_SLUG}) shows the two-stage Dockerfile, sqlx migrations with their own credential and measured wake times.`;
const TS_MCP_OAUTH_LINK = `[Host a TypeScript MCP server with OAuth 2.1](/articles/${TS_MCP_OAUTH_SLUG}) shows the protected resource metadata, audience checks and 401 and 403 answers the MCP spec asks for, tested on Gregale.`;
const COMPOSE_LINK = `[How to deploy a Docker Compose app to production](/articles/${COMPOSE_SLUG}) shows what happens to each part of the file, how migrations run, and how other platforms handle it.`;
const WAKE_PAGE_LINK = `[Show a “waking up” page instead of a timeout during a cold start](/articles/${WAKE_PAGE_SLUG}) shows who gets the page, when, and how other platforms handle the first visit.`;
const CORS_LINK = `[Fix CORS errors without changing your backend code](/articles/${CORS_SLUG}) maps common browser errors to the fix and compares other platforms.`;
const SECURITY_HEADERS_LINK = `[Add security headers (HSTS, CSP) without changing your code](/articles/${SECURITY_HEADERS_SLUG}) shows what is there from the start, and how a policy stops an injected script.`;
const RATE_LIMIT_LINK = `[Rate-limit an API per IP without writing code](/articles/${RATE_LIMIT_SLUG}) shows the command, what a caller sees, and that a sleeping app stays asleep.`;
const STATELESS_LINK = `[What breaks when your app scales to zero, and how to catch it](/articles/${STATELESS_SLUG}) lists what does not survive a park, what to use instead, and the checks that catch it.`;
const REDEPLOY_DATA_LOSS_LINK = `[SQLite data or uploads lost after a redeploy on Railway, Render or Heroku](/articles/${REDEPLOY_DATA_LOSS_SLUG}) explains why, what each platform keeps, and how to keep the data next time.`;
const DIRECT_UPLOADS_LINK = `[Upload files straight to storage and resume after a lost connection](/articles/${DIRECT_UPLOADS_SLUG}) shows short-lived links, uploads in parts, and what works from a web page.`;
const DELAYED_TASKS_LINK = `[Schedule delayed tasks up to a year ahead without Redis or BullMQ](/articles/${DELAYED_TASKS_SLUG}) shows one-off 365-day delayed callbacks, atomic cancel semantics and plan limits.`;
const DEPLOY_DIFF_LINK = `[Preview deploy diffs, SBOM changes and environment drift in CI](/articles/${DEPLOY_DIFF_SLUG}) covers \`gregale deploy --diff\`, \`blocking\` CI checks, release SBOM diffs and hashed \`env-diff\` matrices.`;
const ACCESS_CONTROL_LINK = `[Password-protect an app or limit it to your IPs, without code](/articles/${ACCESS_CONTROL_SLUG}) shows what a visitor gets back from each kind of lock, and compares six platforms.`;
const UPLOAD_TRIGGER_LINK = `[Run code when a file is uploaded, without Lambda](/articles/${UPLOAD_TRIGGER_SLUG}) shows a bucket trigger, its event body and retries, and how other platforms compare.`;
const WAKE_AHEAD_LINK = `[Stop cold starts from stacking up across services](/articles/${WAKE_AHEAD_SLUG}) shows how much time it saves, and when it makes no difference.`;
const CRASH_SNAPSHOTS_LINK = `[Find why a request failed in production, and prove the fix](/articles/${CRASH_SNAPSHOTS_SLUG}) goes from the failing route to saved evidence, a rollback or fix, and a check on real traffic. It also covers crash snapshots and profile comparison.`;
const NOT_SCALING_LINK = `[Why isn't my app scaling to zero?](/articles/${NOT_SCALING_SLUG}) maps each reason the debugger reports to its fix, with what kept a test app running.`;
const DOMAIN_PENDING_LINK = `[Custom domain stuck on pending DNS or SSL](/articles/${DOMAIN_PENDING_SLUG}) maps each domain doctor check to the record to fix and compares other platforms.`;
const SAAS_DOMAINS_LINK = `[Custom domains for SaaS customers](/articles/${SAAS_DOMAINS_SLUG}) gives each customer a wildcard subdomain or their own domain on one app, with per-hostname HTTPS and no per-domain fee.`;
const ENV_UNDO_LINK = `[How to undo a bad environment variable change](/articles/${ENV_UNDO_SLUG}) shows the config guard restoring a breaking change, env history, and what env rollback can't restore.`;
const BILL_DRIVER_LINK = `[Which app or endpoint is driving my cloud bill?](/articles/${BILL_DRIVER_SLUG}) shows how to rank apps by cost, split one by deployment and find the route behind memory peaks.`;
const REQUEST_ANALYTICS_LINK = `[See where your visitors come from, without a script on your pages](/articles/${REQUEST_ANALYTICS_SLUG}) checks 190 known visits against the counts for pages, websites, bots and errors.`;
const ONE_OFF_LINK = `[Run a one-off command in production](/articles/${ONE_OFF_SLUG}) runs scripts in a fresh VM of the live version, also ones you haven’t deployed, compared with heroku run.`;
const CI_DEPLOY_LINK = `[Deploy from GitHub Actions without storing an API key](/articles/${CI_DEPLOY_SLUG}) shows the OIDC workflow, per-app deploy tokens for other CI, and what a token can't do.`;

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
const FASTAPI_SUPABASE_LINK =
  '[Host a FastAPI backend for Supabase](/articles/host-python-fastapi-with-supabase) keeps your Supabase database, and gives each pull request its own branch of it.';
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
const FREE_FASTAPI_LINK =
  '[Free FastAPI hosting](/articles/free-fastapi-hosting) compares nine free plans for a FastAPI app and how long each takes to wake.';
const SPRING_HOSTING_LINK =
  '[Where to host a Spring Boot app](/articles/where-to-host-spring-boot) compares nine hosts and measures a Spring Boot cold boot against a snapshot restore.';
const FREE_DOCKER_LINK =
  '[Free Docker container hosting](/articles/free-docker-container-hosting) compares nine platforms by memory, sleep rules and the cost of exceeding the free tier.';

const LARAVEL_RUST_DOC_LINK = `[Deploy Laravel Rust with PostgreSQL](/docs/deploy-laravel-rust) covers the Rust framework: a Docker starter with a release migration and a separate, narrower database role for the app.`;
const FASTAPI_POOL_LINK = `[How to fix too many connections in FastAPI and PostgreSQL](/articles/fix-fastapi-postgres-too-many-connections) tells a pool timeout from the server's connection limit and budgets connections for replicas and deploys.`;
const FASTAPI_WS_RESUME_LINK = `[FastAPI WebSockets that recover after a restart](/articles/fastapi-websocket-reconnect-after-redeploy) saves progress in PostgreSQL and replays the events a client missed during a redeploy.`;
const GITHUB_REDELIVERY_LINK = `[Handle GitHub webhook redeliveries without running a job twice](/articles/github-webhook-redelivery-idempotency) verifies the signature, saves a receipt before responding and deduplicates jobs.`;
const LOG_DRAINS_LINK = `[Log drains: forward app logs over HTTPS or OpenTelemetry](/articles/${LOG_DRAINS_SLUG}) sends each line to your own log service, and keeps the lines while that service is down.`;
const EGRESS_ALLOWLIST_LINK = `[Restrict an app’s outbound traffic, so a bad package can’t leak data](/articles/${EGRESS_ALLOWLIST_SLUG}) limits an app to the addresses you list, tested with a pretend bad package.`;
const BLOCK_COUNTRIES_LINK = `[Block countries and IP ranges at the edge, without code](/articles/${BLOCK_COUNTRIES_SLUG}) refuses chosen countries or IP ranges at the gateway, before the app wakes, and keeps them in lists many rules share.`;
const OWASP_WAF_LINK = `[Add an OWASP Core Rule Set WAF to your API without code](/articles/${OWASP_WAF_SLUG}) blocks SQL injection, XSS and path traversal at the gateway, after an observe period to find false positives.`;
const BROWSER_CHALLENGE_LINK = `[Block scrapers without a CAPTCHA](/articles/${BROWSER_CHALLENGE_SLUG}) makes browsers solve a short proof of work at the gateway and refuses scripts with 403, while API keys and verified crawlers pass.`;
const EXCLUSIVE_OPS_LINK = `[Prevent concurrent jobs without Redis](/articles/${EXCLUSIVE_OPS_SLUG}) enforces queue, reject, or join_existing serialization via platform Exclusive Operation Policies.`;
const FEATURE_FLAGS_LINK = `[Feature flags without LaunchDarkly](/articles/${FEATURE_FLAGS_SLUG}) turns a new checkout on and off, with the time until customers saw each change.`;
const PLATFORM_TENANTS_LINK = `[Multi-tenant SaaS customer lifecycle](/articles/${PLATFORM_TENANTS_SLUG}) covers atomic onboarding apply, reconciliation previews, and hash-verified single-transaction offboarding.`;
const AUDIT_LOGS_LINK = `[Immutable PaaS audit logs](/articles/${AUDIT_LOGS_SLUG}) details live security events, MFA-gated post-deletion audit rows, agent undo trails, and opt-in request audits.`;
const HEROKU_PG15_LINK = `[Heroku Postgres 15 EOL: upgrade or migrate](/articles/${HEROKU_PG15_SLUG}) covers the January 28 forced upgrades and February 28, 2027 deletion dates plus a verified 241 MB (1.1M-row) zero-laptop pg_restore path.`;
const PUSHER_ABLY_ALT_LINK = `[Pusher vs Ably](/articles/${PUSHER_ABLY_ALT_SLUG}) compares Pusher and Ably on price and delivery, and with Reverb, Centrifugo, Supabase, Durable Objects and Gregale Managed Realtime.`;
const MODAL_ALT_LINK = `[Modal alternatives](/articles/${MODAL_ALT_SLUG}) contrasts serverless GPUs on Modal and RunPod against CPU FastAPI, managed Postgres, and MCP hosting.`;
const DENO_SUNSET_LINK = `[Deno Deploy sunset (April 2027)](/articles/${DENO_SUNSET_SLUG}) covers migrating to Cloudflare Workers + Durable Objects versus running Deno containers (with crypto.randomUUID caveat).`;
const PG_FIRST_QUERY_LINK = `[Slow first query after Postgres scales to zero: what to do](/articles/${PG_FIRST_QUERY_SLUG}) measures the wait for a suspended database and shows the settings that trade first-query latency against compute cost.`;
const AUTOSCALE_TARGETS_LINK = `[Autoscale on requests per second, CPU or a schedule](/articles/${AUTOSCALE_TARGETS_SLUG}) shows how fast an app went from one copy to four, and the limit that keeps a new app at one.`;
const DEPLOY_ALIAS_LINK = `[Give one version of your app a fixed address of its own](/articles/${DEPLOY_ALIAS_SLUG}) shows how to name a version, move the name, and how long the address works.`;

const WHATSAPP_BOT_LINK =
  '[Host a WhatsApp bot with the Cloud API webhook](/articles/host-whatsapp-bot-cloud-api-webhook) shows the code, the signature check and what Meta charges per message.';
const CDN_REFRESH_LINK =
  '[Verify your CDN is serving the new version after a deploy](/articles/verify-cdn-cache-refresh-after-deploy) checks version headers on a group of public pages and the cache receipt.';
const ORIGIN_503_LINK =
  '[Keep your pages up when the database is down](/articles/public-api-cache-origin-503) shows the last good copy during a 77-second outage.';
const JWT_EDGE_LINK =
  '[Validate JWTs at the edge](/articles/validate-jwt-at-the-edge) checks a bearer token’s signature, issuer, audience and expiry before the request reaches the app.';
const WHICH_SCALE_TO_ZERO_LINK =
  '[Which hosting platforms scale to zero?](/articles/which-hosting-platforms-scale-to-zero) compares when Cloud Run, Fly.io, Railway, Render, App Runner and others stop and wake.';
const REPLIT_COST_LINK =
  '[Why is Replit so expensive?](/articles/why-is-replit-so-expensive) breaks down where a Replit bill goes and how to spend less.';

const NEON_ALT_LINK = `[Neon alternatives](/articles/neon-alternatives) compares Xata, Aurora Serverless v2, Supabase, Prisma Postgres, PlanetScale and Gregale by scale to zero, wake time, branches and price.`;

const TEAM_COST_LINK =
  '[What hosting costs a team](/articles/team-hosting-cost-api-worker-postgres) shows which hosts charge for each developer, and how Gregale organizations work.';

const EXEC_FORMAT_LINK = `[exec format error](/articles/exec-format-error) explains the architecture mismatch behind it and how to build images for linux/amd64.`;

const IMAGE_PULL_LINK = `[ImagePullBackOff](/articles/imagepullbackoff) lists why image pulls fail, in Kubernetes and on Gregale, and how to fix each one.`;

const PIP_BUILD_LINK = `[subprocess-exited-with-error](/articles/subprocess-exited-with-error) and [externally-managed-environment](/articles/externally-managed-environment) explain the two most common pip failures in a build.`;

const RELATED_ARTICLES: Record<string, string> = {
  plans: `${WHICH_SCALE_TO_ZERO_LINK} ${FREE_DOCKER_LINK}`,
  postgres: `${PG_UNDO_DELETE_LINK} ${PG_BRANCH_LINK} ${DATABASE_ROLLBACK_LINK} ${RAILS_LINK} ${PG_PRICING_LINK} ${FASTAPI_POOL_LINK} ${PG_FIRST_QUERY_LINK} ${NEON_ALT_LINK} ${HEROKU_PG15_LINK}`,
  'scale-to-zero': `${NOT_SCALING_LINK} ${COLD_START_LINK} ${COLD_START_TIMES_LINK} ${STATELESS_LINK} ${WAKE_PAGE_LINK} ${WHICH_SCALE_TO_ZERO_LINK}`,
  'custom-domains': `${SAAS_DOMAINS_LINK} ${PLATFORM_TENANTS_LINK} ${DOMAIN_PENDING_LINK}`,
  realtime: `${REALTIME_SCALE_ZERO_LINK} ${WS_PLATFORMS_LINK} ${PUSHER_ABLY_ALT_LINK}`,
  networking: `${WS_PLATFORMS_LINK} ${GRPC_PLATFORMS_LINK} ${STREAMLIT_LINK} ${FASTAPI_WS_RESUME_LINK} ${EGRESS_ALLOWLIST_LINK}`,
  'runtime-python': `${STREAMLIT_LINK} ${GRADIO_LINK} ${FREE_FASTAPI_LINK}`,
  'deploy-flask': FREE_FASTAPI_LINK,
  'deploy-nestjs': NESTJS_LINK,
  'inbound-webhooks': `${INBOUND_WEBHOOKS_LINK} ${BOTS_LINK} ${GITHUB_REDELIVERY_LINK} ${WHATSAPP_BOT_LINK}`,
  cache: `${EDGE_CACHE_LINK} ${ORIGIN_503_LINK} ${CDN_REFRESH_LINK}`,
  'outbound-integrations': OUTBOUND_RELAY_LINK,
  'api-hosting-openapi': `${OPENAPI_GATE_LINK} ${PLATFORM_TENANTS_LINK}`,
  'code-workflows': `${CODE_WORKFLOWS_LINK} [Durable workflows in Python with FastAPI](/articles/durable-workflows-python-fastapi) [Durable workflows in Go](/articles/durable-workflows-go) [Add a human approval step](/articles/workflow-human-approval-step) [Retry one failed workflow step](/articles/retry-failed-workflow-step) [Sleep a workflow for days](/articles/workflow-sleep-days-without-idle-server) [Durable workflows in Node.js](/articles/durable-workflows-nodejs) [Pause a workflow until a webhook arrives](/articles/workflow-wait-for-webhook) [Poll an API until a job finishes](/articles/poll-api-until-job-done-workflow) [Change workflow code while runs are in flight](/articles/change-workflow-code-while-runs-in-flight)`,
  secrets: SECRET_ROTATION_LINK,
  'internal-services': INTERNAL_SERVICES_LINK,
  companions: COMPANIONS_LINK,
  'queue-pull-leases': PULL_QUEUE_WORKERS_LINK,
  'cost-controls': `${BILL_DRIVER_LINK} ${SPEND_CAPS_LINK} ${BOT_BILL_SHOCK_LINK} ${WHICH_SCALE_TO_ZERO_LINK}`,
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
  'edge-rules': `[Per-tenant rate limiting](/articles/per-tenant-api-rate-limiting-without-redis) [Mock an API in a PR preview](/articles/mock-api-in-pr-preview) [Set a per-route request timeout](/articles/504-gateway-timeout#give-each-route-its-own-limit) [Limit upload sizes per route](/articles/per-route-upload-size-limits) [Undo a bad redirect](/articles/301-redirects-without-redeploying#undo-a-redirect-that-went-wrong) [JSON Schema request validation](/articles/validate-api-requests-with-json-schema-at-the-edge) [Frontend and API on one hostname](/articles/host-frontend-and-api-on-same-domain) ${EDGE_RULES_TRACE_LINK} ${RATE_LIMIT_LINK} ${CORS_LINK} ${SECURITY_HEADERS_LINK} ${JWT_EDGE_LINK} ${BLOCK_COUNTRIES_LINK} ${OWASP_WAF_LINK} ${BROWSER_CHALLENGE_LINK}`,
  'edge-rule-trace': EDGE_RULES_TRACE_LINK,
  crons: `[Prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs) ${EXCLUSIVE_OPS_LINK} [Why didn’t my cron job run?](/articles/why-cron-job-did-not-run) [Run a private cron endpoint](/articles/private-cron-endpoint) ${CRON_MISSED_LINK} ${CRONS_EVENTS_LINK} ${SCHEDULED_SCRIPTS_LINK} ${DELAYED_TASKS_LINK} ${ONE_OFF_LINK}`,
  'event-driven': `[Send signed deployment webhooks](/articles/send-signed-deployment-webhooks-with-retries) ${CRONS_EVENTS_LINK} ${DELAYED_TASKS_LINK} ${STORED_WORKFLOW_RECOVERY_LINK} [Retry one failed workflow step](/articles/retry-failed-workflow-step) [Pause a workflow until a webhook arrives](/articles/workflow-wait-for-webhook) [Poll an API until a job finishes](/articles/poll-api-until-job-done-workflow)`,
  'object-storage': `${DIRECT_UPLOADS_LINK} ${UPLOAD_TRIGGER_LINK}`,
  storage: `${STATELESS_LINK} ${REDEPLOY_DATA_LOSS_LINK} ${DIRECT_UPLOADS_LINK} ${REDIS_CACHE_LINK}`,
  alerts: `[Alert on application error logs](/articles/alert-on-application-error-logs) ${CRON_MISSED_LINK}`,
  'egress-denylist': `${EGRESS_DENYLIST_LINK} ${EGRESS_ALLOWLIST_LINK}`,
  'stored-workflows': STORED_WORKFLOW_RECOVERY_LINK,
  'stored-workflows-recovery': STORED_WORKFLOW_RECOVERY_LINK,
  agents: `${AGENT_SAFETY_LINK} ${VIBE_DEPLOY_LINK} ${AUDIT_LOGS_LINK}`,
  antigravity: ANTIGRAVITY_LINK,
  dev: REMOTE_DEV_LINK,
  'claude-code': CLAUDE_CODE_LINK,
  codex: CODING_CLI_LINK,
  cursor: CODING_CLI_LINK,
  'gemini-cli': CODING_CLI_LINK,
  'deploy-fastapi': `${FASTAPI_JOBS_LINK} ${N8N_PYTHON_LINK} ${CF_PROXY_FASTAPI_LINK} ${FASTAPI_SUPABASE_LINK} ${FASTAPI_POOL_LINK} ${FASTAPI_WS_RESUME_LINK} ${FREE_FASTAPI_LINK} ${MODAL_ALT_LINK}`,
  jobs: `${BATCH_JOBS_LINK} ${FASTAPI_JOBS_LINK} ${EXCLUSIVE_OPS_LINK} ${LAMBDA_TIMEOUT_LINK} ${CLOUD_RUN_TIMEOUT_LINK}`,
  'deploy-express': `${NODE_WORKER_LINK} [Gregale vs Netlify](/vs/netlify) covers what a Netlify backend can run.`,
  'deploy-nextjs': NEXTJS_POSTGRES_LINK,
  'deploy-nuxt': VITE_CHUNK_LINK,
  'deploy-astro': VITE_CHUNK_LINK,
  'deploy-sveltekit': VITE_CHUNK_LINK,
  'deploy-bun': VAL_TOWN_MIGRATION_LINK,
  'deploy-django': DATABASE_ROLLBACK_LINK,
  'deploy-go':
    '[Durable workflows in Go](/articles/durable-workflows-go) runs steps that are retried and remembered in a normal Go service.',
  'deploy-rust': `${RUST_AXUM_LINK} ${LARAVEL_RUST_DOC_LINK}`,
  stacks: LARAVEL_RUST_DOC_LINK,
  'deploy-laravel': `${LARAVEL_HOSTING_LINK} ${LARAVEL_RUST_DOC_LINK}`,
  'deploy-spring-boot': SPRING_HOSTING_LINK,
  'multi-service': `[Deploy only changed monorepo services](/articles/deploy-only-changed-monorepo-services) ${ATOMIC_RELEASES_LINK} ${NODE_WORKER_LINK} ${WAKE_AHEAD_LINK}`,
  'getting-started': NO_DEVOPS_LINK,
  'mcp-hosting': `${MCP_LINK} ${MCP_COST_LINK} ${MCP_MONITORING_LINK} ${TS_MCP_OAUTH_LINK} ${PYTHON_FASTMCP_LINK}`,
  'preview-environments': `${PREVIEW_LINK} ${FASTAPI_SUPABASE_LINK} ${PREVIEW_REVIEW_LINK}`,
  'migrate-from-heroku': `${HEROKU_ALTERNATIVES_LINK} ${HEROKU_PG15_LINK} ${IS_HEROKU_FREE_LINK} ${ONE_OFF_LINK} ${REDIS_CACHE_LINK}`,
  'migrate-from-render': `${RENDER_ALTERNATIVES_LINK} ${RENDER_SLEEP_LINK} ${REDEPLOY_DATA_LOSS_LINK}`,
  'migrate-from-railway': `${RAILWAY_CONFIG_LINK} ${RAILWAY_ALTERNATIVES_LINK} ${REDEPLOY_DATA_LOSS_LINK} ${REDIS_CACHE_LINK}`,
  'migrate-from-coolify':
    '[Coolify alternatives](/articles/coolify-alternatives) compares Dokploy, other panels for your own server and managed platforms.',
  'migrate-from-fly': FLY_ALTERNATIVES_LINK,
  'migrate-from-vercel': `${VERCEL_ALTERNATIVES_LINK} ${VERCEL_PAYLOAD_LINK} ${VERCEL_TIMEOUT_LINK}`,
  'migrate-cloudflare-workers-static-site': `${WORKERS_FREE_TIER_LINK} ${CF_PROXY_FASTAPI_LINK}`,
  'migrate-from-cloud-run': `${CLOUD_RUN_ALTERNATIVES_LINK} ${CLOUD_RUN_TIMEOUT_LINK}`,
  'migrate-from-koyeb': KOYEB_MISTRAL_LINK,
  'migrate-from-northflank': NORTHFLANK_ALTERNATIVES_LINK,
  'migrate-from-digitalocean':
    '[Gregale vs DigitalOcean App Platform](/vs/digitalocean) compares price, databases, regions and releases.',
  'migrate-from-replit': REPLIT_COST_LINK,
  rollouts: `${MIRRORING_LINK} ${CANARY_LINK} ${FEATURE_FLAGS_LINK}`,
  releases: `${ROLLBACK_PROOF_LINK} ${CANARY_LINK} ${DEPLOY_DIFF_LINK} ${VITE_CHUNK_LINK} [Who started this deployment?](/articles/${AUDIT_LOGS_SLUG}#who-started-this-deployment) ${DEPLOY_ALIAS_LINK}`,
  env: `${ENV_UNDO_LINK} ${DEPLOY_DIFF_LINK}`,
  'release-controls': `${RELEASE_CONTROLS_LINK} ${CANARY_LINK} ${FEATURE_FLAGS_LINK}`,
  security: `${DEPLOY_GUARD_LINK} ${MICROVM_LINK} ${BOT_BILL_SHOCK_LINK} ${SECURITY_HEADERS_LINK} ${BLOCK_COUNTRIES_LINK} ${OWASP_WAF_LINK} ${BROWSER_CHALLENGE_LINK} ${AUDIT_LOGS_LINK}`,
  compliance: `${MICROVM_LINK} ${LEAVE_GREGALE_LINK} ${AUDIT_LOGS_LINK}`,
  account: `${LEAVE_GREGALE_LINK} ${TEAM_COST_LINK} ${AUDIT_LOGS_LINK}`,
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
      REALTIME_SCALE_ZERO_SLUG,
      INBOUND_WEBHOOKS_SLUG,
      TELEGRAM_SLUG,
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
    ],
  },
  {
    id: 'networking-security',
    title: 'Networking, security & multi-service ops',
    description:
      'Private calls between services, a virtual machine for each app, rules at the edge, control over outgoing traffic, and work that spans several services.',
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
      OUTBOUND_RELAY_SLUG,
      EDGE_RULES_TRACE_SLUG,
      ACCESS_CONTROL_SLUG,
      PULL_QUEUE_WORKERS_SLUG,
      AUTOSCALE_LAG_SLUG,
      STORED_WORKFLOW_RECOVERY_SLUG,
      BATCH_JOBS_SLUG,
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
      'trigger-dev-alternatives',
      'workflow-human-approval-step',
      'retry-failed-workflow-step',
      'workflow-sleep-days-without-idle-server',
      'durable-workflows-python-fastapi',
      'durable-workflows-go',
      'durable-workflows-nodejs',
      'workflow-wait-for-webhook',
      'poll-api-until-job-done-workflow',
      'vercel-workflow-cloudflare-workflows-alternatives',
      'change-workflow-code-while-runs-in-flight',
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
      RAILS_SLUG,
      NESTJS_SLUG,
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
      'per-tenant-api-rate-limiting-without-redis',
      'change-app-cpu-limit-without-redeploy',
      'deploy-only-changed-monorepo-services',
      'alert-on-application-error-logs',
      'prevent-overlapping-cron-jobs',
      'why-cron-job-did-not-run',
      'vercel-cron-timeout-background-export',
      'github-webhook-redelivery-idempotency',
      'fix-fastapi-postgres-too-many-connections',
      'fastapi-websocket-reconnect-after-redeploy',
      'deployment-health-checks',
      'send-signed-deployment-webhooks-with-retries',
      'validate-api-requests-with-json-schema-at-the-edge',
      'mock-api-in-pr-preview',
      'host-frontend-and-api-on-same-domain',
      'cancel-stuck-deployment',
      'resume-deployment-after-cli-timeout',
      'deploy-specific-git-commit',
      'verify-production-deployment',
      'find-which-deployment-caused-a-500',
      'prisma-migrate-deploy-before-traffic',
      'deploy-aspnet-core-docker',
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
      'change-ai-prompt-without-redeploying',
      'try-new-ai-model-on-10-percent-of-traffic',
      'give-reporting-tool-read-only-access-postgres',
      'why-postgres-never-scales-to-zero',
      'rotate-postgres-password-without-downtime',
      'recover-deleted-postgres-database',
      'serve-images-without-running-your-app',
      'how-much-memory-does-my-app-need',
      'app-still-sees-old-environment-variable',
      'add-deploy-button-to-github-readme',
      'call-one-serverless-function-from-another',
      'return-response-and-finish-work-in-background',
      'find-logs-for-one-failed-request',
      'see-what-changed-between-two-releases',
      'send-production-errors-to-right-team',
      'add-search-to-postgres-without-elasticsearch',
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
      'migrate-aws-app-runner-service',
      'n8n-cloud-python-libraries-fastapi',
      'fix-n8n-cloud-webhook-timeout-524',
      'host-python-fastapi-with-supabase',
      'cloudflare-worker-proxy-fastapi',
      'docker-compose-pr-preview-environments',
      COMPOSE_SLUG,
      CORS_SLUG,
      'per-route-upload-size-limits',
      'private-cron-endpoint',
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
      'which-hosting-platforms-scale-to-zero',
      PG_PRICING_SLUG,
      'neon-alternatives',
      WS_PLATFORMS_SLUG,
      GRPC_PLATFORMS_SLUG,
      LEAVE_GREGALE_SLUG,
      STREAMLIT_SLUG,
      GRADIO_SLUG,
      LARAVEL_HOSTING_SLUG,
      SCHEDULED_SCRIPTS_SLUG,
      'heroku-alternatives',
      HEROKU_PG15_SLUG,
      'is-heroku-free',
      'render-alternatives',
      'does-render-free-tier-sleep',
      'railway-alternatives',
      RAILWAY_CONFIG_SLUG,
      REDEPLOY_DATA_LOSS_SLUG,
      'flyio-alternatives',
      'cloud-run-alternatives',
      'vercel-alternatives',
      'does-vercel-have-cold-starts',
      'can-vercel-run-python-go-docker',
      'free-docker-container-hosting',
      'free-fastapi-hosting',
      'where-to-host-spring-boot',
      KOYEB_MISTRAL_SLUG,
      'northflank-alternatives',
      'coolify-alternatives',
      'cloudflare-workers-alternatives',
      'cloudflare-workers-free-tier-limits',
      'aws-app-runner-alternatives',
      'why-is-replit-so-expensive',
      PUSHER_ABLY_ALT_SLUG,
      MODAL_ALT_SLUG,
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
