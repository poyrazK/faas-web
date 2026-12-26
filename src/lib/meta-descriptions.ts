/**
 * Search snippets for public pages whose summary runs past
 * `META_DESCRIPTION_MAX` (160) characters, keyed by path.
 *
 * Bing Webmaster Tools reports a longer `<meta name="description">` as an
 * error, and Google cuts it off mid-sentence. The summary still opens the
 * page and feeds its structured data; only the description and
 * `og:description` tags read these.
 *
 * `meta-descriptions.test.ts` fails when a public page's summary is too long
 * and has no entry here, and when an entry outlives its page.
 */
export const META_DESCRIPTIONS: Readonly<Record<string, string>> = {
  '/features':
    'Hosting, Postgres, file storage, pull request previews, alerts, feature flags, schedules and undoing a delete, each with a real run and its limits.',
  '/features/database-rollbacks':
    'New versions start with 1% of requests and go back by themselves when errors rise. See a real bad release stopped, and Postgres restored to a copy.',
  '/features/durable-webhooks-and-workflows':
    'Payment events, reminders and long processes that survive a crash or a deploy. See what happened when we broke each of them on purpose.',
  '/features/edge-security':
    'Limit logins, close admin paths and block known attacks in front of your app. See 60 attacks on a sleeping app, all refused, and the app stayed asleep.',
  '/features/firecracker-scale-to-zero':
    'Each app runs in its own Firecracker microVM, is saved to disk when idle and continues from memory. See five measured wakes and how other hosts compare.',
  '/features/mcp-hosting':
    'Deploy a Node.js, Python or Go MCP server from its folder and give Claude or Cursor one HTTPS address. See a real test and nine other hosts compared.',
  '/features/realtime-scale-to-zero':
    'Gregale holds WebSocket and SSE connections while your app sleeps. See a message reach a browser with no app running, and how other hosts handle it.',
  '/features/strict-budgets':
    'A hard cap on extra charges is on by default for every paid plan. At the limit your workloads stop and nothing is deleted. See how other hosts do it.',
  '/features/zero-secret-outbound':
    'Your app calls Stripe, Resend or OpenAI, and the key stays with Gregale. See how we tried to steal it, and which calls were refused.',
  '/research/agent-ops-guardrails-matrix-2026-11-25':
    '8 backend platforms tested on 8 safety controls for AI coding agents: JSON CLI, MCP server, scoped keys, cost previews, approvals, undo and auto-rollback.',
  '/research/paas-intermittent-api-cost-model-2026-11-25':
    'A 30-day cost model of an intermittent API: Gregale’s 1–2 s idle pause against minute-scale sleep timers on Fly.io, Railway, Render, Heroku and Cloud Run.',
  '/research/paas-rollback-and-migration-recovery-matrix-2026-11-26':
    '8 backend platforms tested on 8 recovery controls: rollbacks, pre-traffic migrations, 5xx canaries, Postgres PITR and coordinated code + database rollback.',
  '/solutions/ai-coding-agent-guardrails':
    'Give Claude Code, Cursor or Codex its own key. It deploys on its own, asks you before risky changes, and you can undo what it did for seven days.',
  '/solutions/backend-without-devops':
    'Go from a repository to a live API with Postgres, file storage and HTTPS in one command. See the gregale.yaml, a real deploy and what you still own.',
  '/solutions/safe-production-deploys':
    'Every release starts with 1% of requests and goes back by itself when errors rise. See a real bad version stopped, and one-command rollback.',
  '/solutions/scale-to-zero-apis':
    '20 calls in ten minutes counted as 32 seconds of compute. See how a sleeping API answers, what wakes it, and when an always-on server is the better choice.',
  '/articles/add-security-headers-hsts-csp-without-code':
    'Three security headers from the start, and one command for a Content-Security-Policy. In our production test it stopped an injected script in a second.',
  '/articles/ai-agent-production-approval':
    'Which AI platforms ask a person before deploying, how to add an approval step, on AWS too, and what one agent key could and could not do in our test.',
  '/articles/antigravity-ide-mcp-server-deploy':
    'Connect Google Antigravity IDE to Gregale’s hosted MCP server in one command, teach repos with AGENTS.md, or host your own MCP server at $0 idle.',
  '/articles/atomic-multi-service-releases':
    'Release several services with one command, in the right order. A broken service holds back those that need it. Tested in production, with a rollback.',
  '/articles/autoscale-from-zero-kafka-lag-custom-metrics':
    'Scale workers on queue backlog without KEDA: Gregale scales apps up from zero on Kafka, NATS or SQS lag, custom metrics or schedules, with no Kubernetes.',
  '/articles/aws-app-runner-alternatives':
    'AWS App Runner closed to new customers. What to use instead: ECS Express Mode, Cloud Run, Render, Gregale and more, with monthly costs and steps to move.',
  '/articles/best-cloud-for-ai-coding-agents':
    'Which host to give Claude Code, Codex or Cursor: six clouds compared on previews, gradual releases, approvals, keys and spending limits.',
  '/articles/chained-cold-starts-wake-services-together':
    'When sleeping services call each other, Gregale wakes them together. Three slow services answered in about 5 seconds instead of 11 in our production test.',
  '/articles/claude-code-deploy-production-safely':
    'Permission rules for Claude Code, a reviewed production job and a key that asks a person before a deploy or delete. With config and what we tested.',
  '/articles/codex-deploy-production-safely':
    'A Codex rule that asks before the deploy command, and a key on your host that asks before the change. Config to copy, limits and what we tested.',
  '/articles/cursor-deploy-production-safely':
    'Cursor, now Grok Build, can run deploys without asking. How to give it a key that asks a person first, which run modes to use and what we tested.',
  '/articles/deploy-freezes-release-approvals-schedules':
    'Freeze deploys for a weekend or after a rollback, require a person’s approval, or schedule a release for a quiet hour. Commands and test results.',
  '/articles/deployment-health-checks':
    'Name one address that says “ready”, and a broken version gets no visitors. In our test it was refused, and 100 of 100 visits got the old version.',
  '/articles/digitalocean-app-platform-alternatives':
    'Eight DigitalOcean App Platform alternatives compared for what it lacks: disks, scale to zero, larger databases and regions. With prices and a move checklist.',
  '/articles/fastapi-background-jobs-postgres':
    'Where FastAPI background work belongs (BackgroundTasks, crons, jobs or a worker) and a Compose setup running the API, worker and Postgres on Gregale.',
  '/articles/gemini-cli-deploy-production-safely':
    'A policy rule that makes Gemini CLI ask before a deploy, and a key on your host that asks before the change. Works in CI too. With config to copy.',
  '/articles/heroku-alternatives':
    'The best Heroku alternative by need, and what a web process, a worker and Postgres cost on Render, Railway, Fly.io, DigitalOcean, Gregale and Heroku itself.',
  '/articles/host-go-api-scale-to-zero':
    'Host a Go API on Gregale: built from go.mod into a small binary, billing paused about a second after idle, with canary rollbacks and bundled Postgres.',
  '/articles/hosting-mcp-server-deploy-logs-rollback':
    'Gregale, Vercel and Dokploy ship MCP servers that can deploy, read logs and roll back; Render, Railway, Fly.io and 4 more each lack one of those tools.',
  '/articles/immutable-paas-audit-log-ai-coding-agents':
    'See what an AI agent changed in production and why, tell its changes from yours, and compare audit logs on GitHub, Railway, Render and Vercel.',
  '/articles/koyeb-alternatives':
    'New Koyeb accounts start at $29 a month. What one API and Postgres cost on Render, Fly.io, DigitalOcean, Railway and Gregale, and who has GPUs instead.',
  '/articles/nodejs-api-and-worker':
    'Run a Node.js API, a worker and a Postgres job queue from one Compose file. A worker crash left the API untouched in our test. With six platforms’ prices.',
  '/articles/openapi-breaking-change-deploy-gate':
    'Catch breaking API changes before they deploy: Gregale diffs your OpenAPI spec, blocks promotion on a break and probes routes on the new version first.',
  '/articles/promote-staging-to-production-without-rebuilding':
    'Ship exactly what you tested in staging to production without rebuilding: Gregale promotes the same build and non-secret config and keeps prod secrets.',
  '/articles/pull-queue-workers-workload-identity':
    'Run queue workers in production without managing RabbitMQ or SQS: Gregale workers lease and ack messages from a managed queue and autoscale on its depth.',
  '/articles/rate-limit-api-per-ip-without-code':
    'One command stops callers who send too many requests. In our test 71 of 100 rapid requests got a 429, and a sleeping app stayed asleep. No code needed.',
  '/articles/remote-dev-environment-without-docker-desktop':
    'Run gregale dev for an isolated, auto-expiring cloud dev environment with hot reload, managed Postgres and production routing. No local Docker needed.',
  '/articles/render-vs-railway-vs-flyio':
    'One API, Postgres and 100 GB of traffic: about $27 on Render, $13 on Railway, $10 on Fly.io. Regions, free plans and rollbacks compared, and which to pick.',
  '/articles/restrict-outbound-traffic-egress-allowlist':
    'Tell Gregale which addresses your app may talk to. A pretend bad package tried to send a card key to another server, and nothing arrived. How to set it up.',
  '/articles/show-waking-up-page-during-cold-start':
    'Visitors of a sleeping app that starts slowly see a waking page that turns into your app. You build nothing. Measured, and compared with three platforms.',
  '/articles/sidecar-companions-without-kubernetes':
    'Run OpenTelemetry, Sentry or Datadog sidecars, or your own pinned images, next to your app on Gregale, declared in gregale.yaml with no Kubernetes.',
  '/articles/ssrf-protection-egress-denylist-paas':
    'Every Gregale app blocks cloud metadata endpoints, private networks, NAT64 bypasses, SMTP spam ports, SSH/RDP and mining pools by default.',
  '/articles/stable-url-for-one-deployment-alias':
    'Call a version “candidate” or “previous” and open it at its own address, while customers keep the normal one. We tested how long such an address works.',
  '/articles/static-egress-ip-scale-to-zero':
    'Give an app a dedicated static outbound IP per region so banks, payment processors and database allowlists see one IP, even while it scales to zero.',
  '/articles/stop-bot-traffic-cloud-bill-shock':
    'Spend caps alone turn bot floods into outages. Block hostile requests at the edge with an OWASP WAF and proof-of-work challenges before they wake compute.',
  '/articles/stored-workflow-recovery-missed-schedules':
    'Diagnose failed workflow steps, resume a run while keeping completed steps, catch up on missed schedules and run rate-limited recovery batches on Gregale.',
  '/articles/synthetic-uptime-checks-scale-to-zero':
    'Will uptime monitoring keep a scale-to-zero API awake? Gregale checks run every 5, 15 or 60 minutes and show the wake cost, so you can let the app park.',
  '/articles/test-migration-postgres-branch-ttl':
    'Branch a managed Postgres database from any point in the 7-day restore window, test migrations on real rows, and let a TTL delete the branch.',
  '/articles/undo-ai-agent-changes':
    'Undo what an AI agent changed in production with one command: settings, scaling, schedules, domains and databases. Tested on Gregale, with what it can’t undo.',
  '/articles/vercel-alternatives':
    'Vercel alternatives for the frontend (Netlify, Cloudflare) and the backend (Render, Railway, Gregale), what each costs a team of five, and how to move.',
  '/articles/what-breaks-when-app-scales-to-zero':
    'Local files, /tmp, in-memory sessions, timers and startup connections don’t survive a park. Gregale refuses stateful images and flags writes that will be lost.',
  '/articles/zero-code-otel-sql-regression-tracing':
    'Find which deploy made your database queries slower: one line in gregale.yaml traces SQL for Node and Python and flags deploy-to-deploy regressions.',
};

/** A page's search snippet: its entry above, else its own summary. */
export function metaDescriptionFor(path: string, summary: string | undefined): string | undefined {
  return META_DESCRIPTIONS[path] ?? summary;
}
