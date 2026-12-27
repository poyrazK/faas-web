import { describe, expect, it } from 'vitest';
import { ARTICLE_TOPICS, ARTICLES } from './articles';
import { PLAN_CATALOG, formatPlanPrice } from './plan-catalog';
import { DOC_ENTRIES } from './docs-manifest';

const bodies = import.meta.glob<string>('../../content/articles/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const sources = import.meta.glob<string>(
  [
    '../../content/docs/multi-service.md',
    '../../content/docs/container-compatibility.md',
    '../../content/docs/compose-*.md',
    '../../content/docs/container-*.md',
    '../../content/docs/edge-rules.md',
    '../../content/docs/security.md',
    '../../content/docs/alerts.md',
    '../../content/docs/crons.md',
    '../../content/docs/scale-to-zero.md',
    '../../public/research/firecracker-snapshot-restore-ssd-2026-09-09/summary.json',
  ],
  { query: '?raw', import: 'default', eager: true }
);

// Prose wraps, so compare with runs of whitespace collapsed.
const flat = (text: string) => text.replace(/\s+/g, ' ');
const body = (slug: string) => flat(bodies[`../../content/articles/${slug}.md`]);
// A page that was split into task guides states its facts across the
// overview and those guides.
const doc = (name: string) =>
  flat(
    [
      sources[`../../content/docs/${name}.md`],
      ...DOC_ENTRIES.filter((entry) => entry.guideOf === name).map(
        (entry) => sources[`../../content/docs/${entry.slug}.md`] ?? ''
      ),
    ].join('\n\n')
  );
const faq = (slug: string) =>
  ARTICLES.find((article) => article.slug === slug)!
    .faq.map((entry) => entry.answer)
    .join(' ');

/** Cells of the docs table row whose first cell is `label`, as written. */
function row(text: string, label: string): string[] {
  const cells = text
    .split('\n')
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .find((candidate) => candidate[0] === '' && candidate[1] === label);
  if (!cells) throw new Error(`no table row ${label}`);
  return cells.slice(2, -1);
}

const COMPOSE = 'deploy-docker-compose-app-to-production';
const WAKE_PAGE = 'show-waking-up-page-during-cold-start';
const CORS = 'fix-cors-errors-without-changing-backend-code';
const HEADERS = 'add-security-headers-hsts-csp-without-code';
const RATE_LIMIT = 'rate-limit-api-per-ip-without-code';
const NOT_SCALING = 'why-app-not-scaling-to-zero';
const DOMAIN_PENDING = 'custom-domain-stuck-pending-dns-ssl';
const ENV_UNDO = 'undo-bad-environment-variable-change';
const BILL_DRIVER = 'find-which-app-endpoint-drives-cloud-bill';
const ONE_OFF = 'run-one-off-command-in-production';
const CI_DEPLOY = 'deploy-from-github-actions-without-api-key';
const CRON_MISSED = 'alert-when-cron-job-stops-running';
const BOOT_CHECK = 'test-docker-image-boots-before-deploy';
const CRON_HISTORY = 'why-cron-job-did-not-run';
const TENANT_THROTTLE = 'per-tenant-api-rate-limiting-without-redis';
const HOW_TO = [
  COMPOSE,
  WAKE_PAGE,
  CORS,
  HEADERS,
  RATE_LIMIT,
  NOT_SCALING,
  DOMAIN_PENDING,
  ENV_UNDO,
  BILL_DRIVER,
  ONE_OFF,
  CI_DEPLOY,
  CRON_MISSED,
  BOOT_CHECK,
];

const DEPLOYMENT_GUIDES = [
  'change-app-cpu-limit-without-redeploy',
  'deploy-only-changed-monorepo-services',
  'alert-on-application-error-logs',
  'prevent-overlapping-cron-jobs',
  'spring-boot-docker-memory',
  'fastapi-websocket-reconnect-after-redeploy',
  'vercel-cron-timeout-background-export',
  'github-webhook-redelivery-idempotency',
  'fix-fastapi-postgres-too-many-connections',
  'deployment-health-checks',
  'per-route-request-timeout',
  'cancel-stuck-deployment',
  'resume-deployment-after-cli-timeout',
  'deploy-specific-git-commit',
  'verify-production-deployment',
  '301-redirects-without-redeploying',
  'undo-bad-redirect-without-redeploying',
  'prisma-migrate-deploy-before-traffic',
  'deploy-aspnet-core-docker',
  'rename-postgres-column-rolling-deploy',
  'verify-container-image-before-rollback',
  'deploy-fastapi-backend-nextjs-vercel',
  'connect-vercel-preview-to-backend-pr',
  'vite-failed-to-fetch-dynamically-imported-module-after-deploy',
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
  'host-python-fastapi-with-supabase',
  'deploy-express-mongodb-atlas-static-ip',
  'verify-cdn-cache-refresh-after-deploy',
  'per-route-upload-size-limits',
  'cron-404-after-rollback',
  'retry-failed-cron-jobs',
  'private-cron-endpoint',
  'deploy-fastapi-sse-streaming',
  'deploy-react-fastapi-same-domain',
  'fastapi-pr-preview-supabase-branch',
  'lovable-python-backend-fastapi',
  'cloudflare-worker-proxy-fastapi',
  'checkout-maintenance-without-taking-website-offline',
  'docker-compose-pr-preview-environments',
];

describe('old-tab Vite guide', () => {
  it('distinguishes the old asset, the fresh shell, and the scope of rollout affinity', () => {
    const guide = body('vite-failed-to-fetch-dynamically-imported-module-after-deploy');
    expect(guide).toContain('vite:preloadError');
    expect(guide).toContain('Cache-Control: no-cache');
    expect(guide).toContain('B-keep');
    expect(guide).toContain('full promotion');
    expect(guide).not.toContain('VITE_HOSTED_PROOF');
  });
});

describe('deployment health checks guide', () => {
  it('distinguishes a rejected candidate from the revision serving traffic', () => {
    const guide = body('deployment-health-checks');
    expect(guide).toContain('/examples/deployment-health-checks.zip');
    expect(guide).toContain('health: /readyz');
    expect(guide).toContain('HTTP 503');
    expect(guide).toContain('last status 503');
    expect(guide).toContain('openssl rand -hex 8');
    expect(guide).toContain('https://api.gregale.dev/v1/apps');
    expect(guide).toContain('"$CREATE_STATUS" != 201');
    expect(guide).not.toContain('--create-only');
    expect(guide).toContain('--arg app "$APP_ID" --arg original "$A"');
    expect(guide).toContain('.status == "failed" and .traffic_percent == 0');
    expect(guide).toContain('.error_code == "app_startup_timeout"');
    expect(guide).toContain('"$RECEIPTS/broken.json"');
    expect(guide).not.toContain('--failed-only');
    expect(guide).toContain('serving_only "$A"');
    expect(guide).toContain('serving_only "$B"');
    expect(guide).toContain('release verify "$B"');
    expect(guide).toContain('--if-serving "$A"');
  });
});

describe('production deployment verification guide', () => {
  it('separates exact application proof from traffic and guards the promotion', () => {
    const guide = body('verify-production-deployment');
    expect(guide).toContain('--no-traffic');
    expect(guide).toContain('--if-serving "$A"');
    expect(guide).toContain('release traffic status');
    expect(guide).toContain('.deployment_id == $id');
    expect(guide).toContain('same stable URL');
    expect(guide).not.toContain('HOSTED_EVIDENCE');
  });
});

describe('React and FastAPI on one domain', () => {
  it('preserves the API prefix and checks backend and frontend 404s separately', () => {
    const guide = body('deploy-react-fastapi-same-domain');
    expect(guide).toContain('server.proxy');
    expect(guide).toContain('--match-host "$HOST"');
    expect(guide).toContain("--match-path '/api/**'");
    expect(guide).toContain('--route-target-slug "$API"');
    expect(guide).toContain('/api/absent');
    expect(guide).toContain('/assets/absent.js');
    expect(guide).toContain('without redirecting the browser');
    expect(guide).toContain('/examples/react-fastapi-same-domain.zip');
  });
});

describe('edge redirect guide', () => {
  it('checks the first hop, unrelated page, and serving identity separately', () => {
    const guide = body('301-redirects-without-redeploying');
    expect(guide).toContain('--redirect-status 301');
    expect(guide).toContain('Location: https://YOUR_HOST/pricing');
    expect(guide).toContain('release traffic status');
    expect(guide).toContain('/privacy');
    expect(guide).not.toContain('HOSTED_PROOF');
  });
});

describe('Express Atlas deployment guide', () => {
  it('keeps the pin, port, secret and app-level result separate', () => {
    const guide = body('deploy-express-mongodb-atlas-static-ip');
    expect(guide).toContain('static-egress-ip show');
    expect(guide).toContain('egress-ports add "$APP" 27017');
    expect(guide).toContain('as a single `/32`');
    expect(guide).toContain('--from-stdin --restart');
    expect(guide).toContain('/db-check');
    expect(guide).toContain('not staging or PR previews');
    expect(guide).toContain('/examples/express-mongodb-atlas-static-ip.zip');
  });
});

describe('cache version guide', () => {
  it('distinguishes version verification from rollout and checks both paths', () => {
    const guide = body('verify-cdn-cache-refresh-after-deploy');
    expect(guide).toContain('--expect-release release-b');
    expect(guide).toContain('X-Content-Version');
    expect(guide).toContain('receipt to reach `active`');
    expect(guide).toContain('cache refresh, **not** the app deployment');
    expect(guide).not.toContain('CACHE_HOSTED_PROOF');
  });
});

describe('how-to guides', () => {
  it('groups the how-to guides under their own topic', () => {
    const topic = ARTICLE_TOPICS.find((entry) => entry.id === 'how-to');
    expect([...topic!.slugs].sort()).toEqual(
      [
        ...HOW_TO,
        ...DEPLOYMENT_GUIDES,
        CRON_HISTORY,
        TENANT_THROTTLE,
        'mock-api-in-pr-preview',
        'host-frontend-and-api-on-same-domain',
        'find-which-deployment-caused-a-500',
        'who-triggered-my-deployment',
        'validate-api-requests-with-json-schema-at-the-edge',
        'send-signed-deployment-webhooks-with-retries',
        'public-api-cache-origin-503',
        'shared-cors-allowlist-multiple-apis',
        'validate-jwt-at-the-edge',
      ].sort()
    );
  });

  it('publishes only the three hosted API edge scenarios', () => {
    for (const slug of [
      'public-api-cache-origin-503',
      'shared-cors-allowlist-multiple-apis',
      'validate-jwt-at-the-edge',
    ]) {
      expect(body(slug)).toContain('/examples/api-edge-scenarios.zip');
    }
    expect(body('shared-cors-allowlist-multiple-apis')).toContain('What we verified on Gregale');
    for (const slug of [
      'async-api-202-accepted-status-polling',
      'rotate-customer-api-keys-without-downtime',
    ]) {
      expect(ARTICLES.some((article) => article.slug === slug)).toBe(false);
      expect(bodies[`../../content/articles/${slug}.md`]).toBeUndefined();
    }
    const outage = body('public-api-cache-origin-503').replace(/\s+/g, ' ');
    expect(outage).toContain("`--stale-if-error` alone doesn't replace an answer of a running app");
    expect(body('shared-cors-allowlist-multiple-apis')).toContain('hosted HTTP preflight');
    expect(body('validate-jwt-at-the-edge').replace(/\s+/g, ' ')).toContain(
      'throwaway signing keys'
    );
  });

  it('looks up the exact requester separately from traffic actions', () => {
    const guide = body('who-triggered-my-deployment');
    expect(guide).toContain('deploy.requested');
    expect(guide).toContain('Match both the app ID and the deployment ID');
    expect(guide).toContain('/v1/deployments/{id}/audit');
    expect(guide).toContain('/examples/deployment-requester.zip');
    expect(guide).not.toContain('**Requested by**');
  });

  it('says which parts of a Compose preview were tested and which come from the docs', () => {
    const slug = 'docker-compose-pr-preview-environments';
    const text = body(slug);
    expect(text).toContain('GREGALE_SERVICE_PRICING_URL');
    expect(text).toContain('x-gregale-preview-calls: deny');
    expect(text).toContain('24-hour grace period');
    expect(text.replace(/\s+/g, ' ')).toContain("We didn't wait for the deletion itself");
    expect(text.replace(/\s+/g, ' ')).toContain(
      'come from [the documentation](/docs/environment-branches)'
    );
    expect(body('preview-environments')).toContain('/articles/' + slug);
  });

  it('separates Vercel default and beta limits and labels the direct upload proof', () => {
    const slug = 'fix-vercel-function-payload-too-large';
    const text = body(slug);
    expect(text).toContain('4.5 MB default request-body limit');
    expect(text).toContain('20 MiB public beta');
    expect(text).toContain('VERCEL_SUPPORT_LARGE_REQUEST_BODY=1');
    expect(text).toContain('https://vercel.com/docs/vercel-blob/client-upload');
    expect(text).toContain('/examples/vercel-private-direct-upload.zip');
    expect(text).toContain('8,388,608-byte file');
    expect(text).toContain('We did **not** run a hosted Vercel 413 repro');
    expect(faq(slug)).toContain('Vercel Blob client uploads');
  });

  it('quotes Gregale prices as the plan catalog states them', () => {
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    for (const slug of HOW_TO) {
      const text = body(slug);
      for (const plan of [hobby, pro, scale])
        expect(text, slug).toContain(formatPlanPrice(plan.monthly));
    }
  });

  it('quotes the Compose mapping as the multi-service and container docs state it', () => {
    const text = body(COMPOSE);
    const multi = doc('multi-service');
    const containers = doc('container-compatibility');
    for (const phrase of [
      'gregale deploy --repo octo/shop --ref main --project',
      'Add `--only api,web` or `--exclude worker` to deploy part of the project',
      'plus `compose.override.yaml` as `docker compose up` applies it',
      '(for example `shop-db`)',
      '`npm run migrate` runs once before each `api` release goes live, in the `api` image with its variables and secrets, and `migrate` is not deployed as a service',
      '.internal:10081',
      'Free supports a project with one service',
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(multi, phrase).toContain(phrase);
    }
    for (const phrase of [
      'no persistent volumes or bind mounts; each start gets a fresh filesystem',
      '`x-gregale-env-import: true`',
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(containers, phrase).toContain(phrase);
    }
  });

  it('quotes wake headers, warm instances and the restore benchmark as published', () => {
    const text = body(WAKE_PAGE);
    const scaleToZero = doc('scale-to-zero');
    expect(text).toContain('`x-faas-wake: hot`');
    expect(scaleToZero).toContain('`x-faas-wake: hot`');
    expect(text).toContain('--min 1 # always keep 1 instance warm');
    expect(scaleToZero).toContain('--min 1 # always keep 1 instance warm');
    expect(text).toContain('keep an instance running on any paid plan');
    expect(scaleToZero).toContain('Free rejects `--min > 0`');

    const summary = JSON.parse(
      sources['../../public/research/firecracker-snapshot-restore-ssd-2026-09-09/summary.json']
    ) as { snapshot_restores: number; platform_ms: { p50: number; p95: number } };
    const ms = (value: number) => `${Math.round(value)} ms`;
    expect(text).toContain(
      `${summary.snapshot_restores} snapshot restores of a 256 MiB app took ` +
        `${ms(summary.platform_ms.p50)} at the median and ${ms(summary.platform_ms.p95)} at p95`
    );
  });

  it('quotes CORS rules and edge-rule limits as the edge-rules docs state them', () => {
    const text = body(CORS);
    const raw = sources['../../content/docs/edge-rules.md'];
    const edge = flat(raw);
    for (const phrase of [
      'An origin is `*`, `https://host[:port]`, `https://*.host` for subdomains, or `https://host:*` for any port.',
      'at most 86400',
      '`/v1/cors-presets`',
      '"https://*.example.com"',
      'gregale edge cors allow',
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(edge, phrase).toContain(phrase);
    }
    const preflight =
      'A matched OPTIONS preflight is answered with 204 at the edge, without waking the app';
    expect(faq(CORS)).toContain(preflight);
    expect(edge.replaceAll('`', '')).toContain(preflight);

    const [free, hobby, pro, scale] = row(raw, 'Rules per app');
    const perApp = `${free} on Free, ${hobby} on Hobby`;
    expect(text).toContain(perApp);
    expect(body(HEADERS)).toContain(perApp);
    expect(text).toContain(`${pro} on Pro`);
    expect(text).toContain(`${scale} on Scale`);
    expect(faq(CORS)).toContain(
      `${free} on Free, ${hobby} on Hobby, ${pro} on Pro and ${scale} on Scale`
    );
  });

  it('quotes default security headers and header rules as the security docs state them', () => {
    const text = body(HEADERS);
    const security = doc('security');
    const edge = doc('edge-rules');
    for (const phrase of [
      '`max-age=31536000; includeSubDomains`',
      '`strict-origin-when-cross-origin`',
      '`nosniff`',
      'because Gregale does not serve your other subdomains',
      "--headers-response-set 'X-Frame-Options:DENY'",
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(security, phrase).toContain(phrase);
    }
    expect(text).toContain('matches only the root path');
    expect(edge).toContain('which matches only the root path');
    expect(text).toContain('appends a value');
    expect(edge).toContain('appends a value');
    expect(edge).toContain('{"name": "Server", "action": "remove"}');
  });

  it('quotes throttle keys, responses and plan limits as the edge-rules docs state them', () => {
    const text = body(RATE_LIMIT);
    const raw = sources['../../content/docs/edge-rules.md'];
    const edge = flat(raw);
    for (const phrase of [
      'client IP (IPv6 by /64)',
      'API consumer, across its rotated keys',
      '`X-RouteRateLimit-Limit`',
      '`rate_limited`',
      'counted across every gateway that serves',
      '--outcome logged',
      'gregale edge rule review',
      '"requests_per_second": 0.1, "burst": 5, "key_by": "composite",',
      '"key_fields": ["ip", "header:x-username"], "count_statuses": [401]',
      'a throttle rule can only tighten',
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(edge, phrase).toContain(phrase);
    }

    const limits = [
      row(raw, '`throttle` rules per app'),
      row(raw, 'Throttle rate, requests per second'),
      row(raw, 'Throttle burst'),
      row(raw, 'Throttle buckets per rule'),
    ];
    const plans = ['Free', 'Hobby', 'Pro', 'Scale'];
    const articleRaw = bodies[`../../content/articles/${RATE_LIMIT}.md`];
    plans.forEach((plan, index) => {
      const cells = row(articleRaw, plan).map((cell) => cell.replaceAll(',', ''));
      // Plan, Monthly, then the four limits in the docs' order.
      expect(cells.slice(1), plan).toEqual(limits.map((limit) => limit[index]));
    });
  });

  it('quotes missed-run and failed-run cron alerts as the alerts and crons docs state them', () => {
    const text = body(CRON_MISSED);
    const alerts = doc('alerts');
    for (const phrase of [
      'gregale alert preset enable cron_missed --app',
      '--metric cron_missed_runs --cron',
      'Crons you disabled yourself are not watched.',
      'Stage crons are not watched yet',
      'The notification names the late crons, up to 5: what each runs, how many scheduled times it missed, its last success, and why Gregale paused it, if it did.',
    ]) {
      expect(text, phrase).toContain(phrase);
      expect(alerts, phrase).toContain(phrase);
    }
    expect(alerts).toContain('A scheduled time counts as missed 15 minutes after it passed');
    expect(text).toContain('A scheduled time counts 15 minutes after it passed');
    const crons = doc('crons');
    for (const phrase of [
      '--failure-source cron --comparison gte --threshold 1 --window-spec 1h',
      'failed at least 10 times in a row',
      'first of those failures is more than a day old',
      'crons always send `POST`',
    ]) {
      expect(crons, phrase).toContain(phrase);
    }
    expect(text).toContain(
      'after at least 10 failures in a row, the first of them more than a day old'
    );
    expect(text).toContain('because crons always send `POST`');
    expect(text).toContain('--failure-source cron --comparison gte --threshold 1 --window-spec 1h');
  });

  it('quotes the local boot check as the container docs state it', () => {
    const text = body(BOOT_CHECK);
    const containers = doc('container-compatibility');
    for (const phrase of [
      'gregale doctor --image ghcr.io/acme/api:1.2 --boot',
      '(the single exposed TCP port, otherwise 8080)',
      'and was still running 10 seconds after',
      'that diagnosis needs `cat` in the image',
      'A crash, a listener on the wrong address or port, an out-of-memory kill or a failing health check stops the deploy with the findings, and nothing is uploaded',
      'never production credentials',
      'On an Apple silicon Mac, Docker runs the amd64 image under emulation, so startup is slower than on Gregale',
    ]) {
      expect(containers, phrase).toContain(phrase);
    }
    for (const phrase of [
      'gregale doctor --image ghcr.io/acme/api:1.2 --boot',
      '(the single exposed TCP port, otherwise 8080)',
      'whether it was still running 10 seconds after it started',
      'that diagnosis needs `cat` in the image',
      'A crash, a listener on the wrong address or port, an out-of-memory kill or a failing health check stops the deploy with the findings, and nothing is uploaded',
      'never production credentials',
      'On an Apple silicon Mac, Docker runs the amd64 image under emulation, so startup is slower than on Gregale',
    ]) {
      expect(text, phrase).toContain(phrase);
    }
  });
});

describe('checkout maintenance guide', () => {
  it('scopes an expiring maintenance rule, leaves other paths reachable and verifies reopening', () => {
    const guide = body('checkout-maintenance-without-taking-website-offline');
    expect(guide).toContain("--match-path '/checkout/**'");
    expect(guide).toContain('--expires-in 10m');
    expect(guide).toContain('retry-after: 120');
    expect(guide).toContain('/robots.txt');
    expect(guide).toContain('edge rule delete RULE_ID');
    expect(guide).toContain('What is already running goes on');
    expect(guide).not.toContain('HOSTED_CHECKOUT_PROOF');
  });
});

describe('same-origin API routing', () => {
  it('links a runnable starter and distinguishes routing from rewriting and authentication', () => {
    const page = body('host-frontend-and-api-on-same-domain');
    expect(page).toContain('/examples/same-origin-frontend-api.zip');
    expect(page).toContain('target_app_slug');
    expect(page).toContain('The API gets `/api/status`, not `/status`');
    expect(page).toContain('The API keeps its own address');
    expect(body(CORS)).toContain('/articles/host-frontend-and-api-on-same-domain');
  });
});

describe('edge JSON Schema request validation', () => {
  it('explains the three modes and preserves app-owned business validation', () => {
    const page = body('validate-api-requests-with-json-schema-at-the-edge');
    expect(page).toContain('/examples/edge-json-validation.zip');
    expect(page).toContain('X-Validation-Warning');
    expect(page).toContain('request_validation_failed');
    expect(page).toContain('HTTP 415');
    expect(page).toContain('Keep business validation in the app');
  });
});

describe('request-ID deployment troubleshooting', () => {
  it('separates request lookup from deployment-scoped runtime logs', () => {
    const page = body('find-which-deployment-caused-a-500');
    expect(page).toContain('--source http --request');
    expect(page).toContain('--archive --instance "$INSTANCE_ID"');
    expect(page).toContain('/examples/request-id-deployment-logs.zip');
    expect(page).toContain('may not have run a handler');
  });
});

describe('outbound webhook retry guide', () => {
  it('distinguishes queue acceptance, delivery retries, and business idempotency', () => {
    const page = body('send-signed-deployment-webhooks-with-retries');
    expect(page).toContain('/examples/signed-outbound-webhooks.zip');
    expect(page).toContain('X-Faas-Delivery-Id');
    expect(page).toContain('deployment.live');
    expect(page).toContain('at least once');
    expect(page.replace(/\s+/g, ' ')).toContain('does not demonstrate durable deduplication');
  });
});

describe('FastAPI SSE timing guide', () => {
  it('tests complete events before response completion over the hosted route', () => {
    const guide = body('deploy-fastapi-sse-streaming');
    expect(guide).toContain('/examples/fastapi-sse-demo.zip');
    expect(guide).toContain('--streaming-enabled');
    expect(guide).toContain("client's monotonic clock");
    expect(guide).toContain('first event is less than 1.25 seconds ahead of completion');
    expect(guide).toContain('does not change what the server, a CDN or a proxy sends');
  });
});

describe('edge redirect rollback guide', () => {
  it('checks the redirect, whole rule set and deployed app independently', () => {
    const guide = body('undo-bad-redirect-without-redeploying');
    expect(guide).toContain('/examples/edge-rule-rollback.zip');
    expect(guide).toContain('whole rule set');
    expect(guide).toContain('still serves 100% of traffic');
    expect(guide).toContain('does not erase a previously cached 301 or 308');
  });
});

describe('per-route request timeout guide', () => {
  it('distinguishes the edge budget from a generic proxy timeout and background work', () => {
    const guide = body('per-route-request-timeout');
    expect(guide).toContain('request_budget_exceeded');
    expect(guide).toContain('HTTP 503');
    expect(guide).toContain('--budget-ms 1000');
    expect(guide).toContain('--budget-ms 4000');
    expect(guide).toContain('/examples/route-request-budgets.zip');
  });
});

describe('cron 404 after rollback', () => {
  it('checks a fresh scheduler run and fixes the same cron without redeploying', () => {
    const guide = body('cron-404-after-rollback');
    expect(guide).toContain('/examples/cron-rollback-404.zip');
    expect(guide).toContain('scheduled after the rollback took effect');
    expect(guide).toContain('cron update CRON_ID --path /jobs/v1');
    expect(guide).toContain('no manual run and no');
  });
});

describe('per-route upload size limits', () => {
  it('checks body limits separately from file sizes and app receipts', () => {
    const guide = body('per-route-upload-size-limits');
    expect(guide).toContain('--limit-max-body-bytes 65536');
    expect(guide).toContain('--limit-max-body-bytes 262144');
    expect(guide).toContain('whole request body');
    expect(guide).toContain('SHA-256');
    expect(guide).toContain('/examples/route-upload-limits.zip');
  });
});

describe('cron outcome retry guide', () => {
  it('distinguishes a retry from a new occurrence and keeps the hold case explicit', () => {
    const guide = body('retry-failed-cron-jobs');
    expect(guide).toContain('/examples/cron-outcome-retry.zip');
    expect(guide).toContain('X-Gregale-Outcome-Code: upstream_unavailable');
    expect(guide).toContain('"uncertain_outcome": "hold"');
    expect(guide).toContain('same invocation ID');
    expect(guide).toContain('does not simulate a missing receipt');
  });
});

describe('private cron endpoint guide', () => {
  it('proves denial and scheduled execution separately', () => {
    const guide = body('private-cron-endpoint');
    expect(guide).toContain('--public-auth internal_only');
    expect(guide).toContain('whole app');
    expect(guide).toContain('synthetic JSON returned by the handler');
    expect(guide).toContain('never calls');
    expect(guide).toContain('/examples/private-cron-endpoint.zip');
  });
});

describe('cron run history walkthrough', () => {
  const slug = CRON_HISTORY;

  it('separates scheduler decisions from executions and links the starter', () => {
    const page = body(slug);
    expect(page).toContain('gregale cron occurrences');
    expect(page).toContain('gregale cron runs');
    expect(page).toContain('/examples/cron-run-history.zip');
    expect(page).toContain('manual run');
    expect(body(CRON_MISSED)).toContain(`/articles/${slug}`);
    expect(ARTICLE_TOPICS.find((topic) => topic.id === 'how-to')?.slugs).toContain(slug);
  });
});

describe('preview API mock', () => {
  it('scopes the mock to a preview and shows how to remove it', () => {
    const text = body('mock-api-in-pr-preview');
    expect(text).toContain('/examples/preview-api-mock.zip');
    expect(text).toContain('--match-method GET');
    expect(text).toContain('--respond-status 503');
    expect(text).toContain('--disable');
    expect(text).toContain('only accepts `respond` rules on preview apps');
  });
});

describe('per-tenant rate-limit walkthrough', () => {
  it('keys on verified tenant identity rather than a client header', () => {
    const page = body(TENANT_THROTTLE);
    expect(page).toContain('verified JWT');
    expect(page).toContain('"key_by": "jwt_claim"');
    expect(page).toContain('"missing_key_policy": "reject"');
    expect(page).toContain('/examples/per-tenant-rate-limit.zip');
    expect(body(RATE_LIMIT)).toContain(`/articles/${TENANT_THROTTLE}`);
  });
});

describe('completed Job outputs guide', () => {
  it('distinguishes verified bucket downloads from native artifact downloads and disk recovery', () => {
    const slug = 'download-files-after-a-background-job-finishes';
    const guide = body(slug);
    expect(ARTICLES.some((article) => article.slug === slug)).toBe(true);
    expect(guide).toContain('GREGALE_OUTPUT_MANIFEST_PATH');
    expect(guide).toContain('gregale bucket download');
    expect(guide).toContain('object_storage_unsupported');
    expect(guide).toContain('not disk recovery');
    expect(guide).toContain('exactly one run after collection');
    expect(guide).toContain('/examples/completed-job-outputs.zip');
    expect(body('batch-jobs-fan-out-retry-failed-inputs')).toContain('/articles/' + slug);
  });
});

describe('exact commit deploy and stacked PR previews', () => {
  it('distinguishes a new build from rollback and verifies before promotion', () => {
    const guide = body('deploy-specific-git-commit');
    expect(guide).toContain('40-character commit SHA');
    expect(guide).toContain('**Review first**');
    expect(guide).toContain('**Stage at 0%**');
    expect(guide).toContain('bash create-app.sh');
    expect(guide).toContain('**new internal app**');
    expect(guide).toContain('triggers, workflows, operations, or release command');
    expect(guide).toContain('--source=head --no-traffic');
    expect(guide).toContain('--if-serving "$CURRENT"');
    expect(guide).toContain('/examples/deploy-specific-git-commit.zip');
    expect(faq('deploy-specific-git-commit')).toContain('Future eligible pushes');
  });

  it('describes opening stacked PRs without promising retarget reconciliation', () => {
    const guide = body('preview-environments');
    expect(guide).toContain('feature-b → feature-a');
    expect(guide).toContain('You do not need to bind');
    expect(guide).toContain('check the preview');
  });
});

describe('deployment timeout recovery', () => {
  it('tells the reader how to recover without a second submission', () => {
    const slug = 'resume-deployment-after-cli-timeout';
    const guide = body(slug);
    expect(guide).toContain('release resume SESSION_ID');
    expect(guide).toContain('without uploading code or starting a second build');
    expect(guide).toContain('release list "$APP" --all');
    expect(guide).toContain('Neither an ID nor a saved session');
    expect(guide).toContain('keep `--rollout`');
    expect(guide).toContain('bash create-app.sh');
    expect(guide).toContain('recovery.submission_outcome');
    expect(guide).toContain('printed `retry_flag`');
    expect(faq(slug)).toContain('same workspace');
  });
});
