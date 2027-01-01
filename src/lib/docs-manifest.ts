import { RESTORE_TARGET } from './platform-claims.ts';

/**
 * The documentation table of contents.
 *
 * **This is a curated subset, not a mirror.** `poyrazK/faas` carries roughly
 * 200 markdown files, and most of them are not documentation in the sense a
 * customer means it:
 *
 * - `docs/runbooks/*` (~40) are incident-response procedures. They name alert
 *   thresholds, failover steps, and internal hostnames. Publishing them hands
 *   an attacker a map.
 * - `docs/adr/*` (~100) are architecture decision records — the reasoning
 *   behind internal design, written for the people maintaining it.
 * - `docs/ops/*`, `docs/drills/*`, `deploy/*` are operator procedures for
 *   running the platform, not for using it.
 * - `docs/faas_implementation_spec.md`, `repo_decomposition_implementation.md`
 *   and friends are engineering planning documents.
 *
 * What is left is the genuinely customer-facing material, listed below. Each
 * entry pins a source path so `npm run docs:pull` can refresh it, and a slug
 * that becomes the URL — slugs are stable and independent of upstream paths, so
 * a file moving upstream does not break a published link.
 *
 * Order within a section is the reading order, and it drives prev/next.
 */

export interface DocEntry {
  /** URL segment under /docs. Stable; do not rename once published. */
  slug: string;
  /** Path in the upstream repository. */
  source: string;
  /** Locally authored customer guides must not be overwritten by docs:pull. */
  local?: boolean;
  title: string;
  /** One line, used on the index and as the meta description. */
  summary: string;
  /**
   * Slug of the overview page this task guide belongs to. Guides stay on
   * /docs and /docs.md but are left out of /llms.txt, where the overview
   * page's own Guides list links them, to keep the index compact.
   */
  guideOf?: string;
}

export interface DocSection {
  title: string;
  /** Shown under the section heading on the index page. */
  blurb: string;
  entries: DocEntry[];
}

/** The docs index page's meta description, which its Markdown copy also opens with. */
export const DOCS_DESCRIPTION =
  'Deploy your first Gregale app, connect a repository, and learn how to run, observe and scale your backend, with a guide for every stack.';

export const DOC_SECTIONS: DocSection[] = [
  {
    title: 'Start here',
    blurb: 'Deploy a first app, then bring your own repository.',
    entries: [
      {
        slug: 'install',
        source: 'content/docs/install.md',
        local: true,
        title: 'Install the CLI',
        summary:
          'npm, the curl installer, or a verified manual download; the beta channel and how to pin a version.',
      },
      {
        slug: 'getting-started',
        source: 'content/docs/getting-started.md',
        local: true,
        title: 'Deploy your first app',
        summary: 'Install the CLI, deploy a starter API, and verify its live URL.',
      },
      {
        slug: 'quickstart',
        source: 'docs/quickstart.md',
        title: 'Guided first deploy',
        summary:
          'Let `gregale start` detect, review, and launch an existing project, then iterate on it.',
      },
      {
        slug: 'deploy-from-github',
        source: 'docs/deploys.md',
        title: 'Deploy from your repository',
        summary: 'Deploy a source checkout, connect GitHub, or use GitHub Actions.',
      },
      {
        slug: 'github-connect-repository',
        guideOf: 'deploy-from-github',
        source: 'docs/github-connect-repository.md',
        title: 'Connect a GitHub repository and deploy on push',
        summary:
          'Install the GitHub App, bind an app to a repository, deploy on push and on release tags, and disconnect.',
      },
      {
        slug: 'github-deploy-after-ci',
        guideOf: 'deploy-from-github',
        source: 'docs/github-deploy-after-ci.md',
        title: 'Deploy from GitHub Actions or after CI passes',
        summary: 'Hand production deploys to GitHub Actions, or deploy only after your CI passes.',
      },
      {
        slug: 'github-deploy-tokens',
        guideOf: 'deploy-from-github',
        source: 'docs/github-deploy-tokens.md',
        title: 'Deploy from any CI with a deploy token',
        summary: 'Create a deploy token, deploy with it from any CI, and rotate or revoke it.',
      },
      {
        slug: 'github-follow-push',
        guideOf: 'deploy-from-github',
        source: 'docs/github-follow-push.md',
        title: 'Follow a GitHub push to its release',
        summary:
          'Follow a push through build and rollout to its release, including Actions and CI-gated deploys.',
      },
      {
        slug: 'github-troubleshooting',
        guideOf: 'deploy-from-github',
        source: 'docs/github-troubleshooting.md',
        title: 'Troubleshoot GitHub deploys',
        summary:
          'Fix pushes that did not deploy, connection errors, Actions sign-in failures, and double deploys.',
      },
      {
        slug: 'deploy-from-source',
        source: 'docs/source-ref.md',
        title: 'Deploy a GitHub source ref',
        summary: 'Pin a branch, tag, or commit for a reproducible CI deployment.',
      },
      {
        slug: 'deploy-button',
        source: 'content/docs/deploy-button.md',
        local: true,
        title: 'Deploy on Gregale button',
        summary:
          'Add a one-click Deploy on Gregale badge to any GitHub README using /deploy?repo= and optional ?ref=.',
      },
      {
        slug: 'troubleshooting',
        source: 'docs/troubleshooting.md',
        title: 'Troubleshooting',
        summary:
          'Failed deploys, failing requests, slow first requests, domains and missing logs, by symptom.',
      },
      {
        slug: 'platform-status',
        source: 'docs/platform-status.md',
        title: "Check Gregale's platform status",
        summary:
          'Status page components, incidents and maintenance, from the CLI or the public API.',
      },
      {
        slug: 'agents',
        source: 'docs/agents.md',
        title: 'Use Gregale from coding agents',
        summary:
          'Give Claude Code, Codex, Cursor or Antigravity a scoped key, the non-interactive CLI contract, the management MCP server, and the Gregale plugin.',
      },
      {
        slug: 'agent-project-instructions',
        guideOf: 'agents',
        source: 'docs/agent-project-instructions.md',
        title: 'Add Gregale deploy instructions to AGENTS.md',
        summary:
          'Write a section into AGENTS.md that tells coding agents how to deploy, verify and roll back the project, and point Claude Code and Gemini CLI at it.',
      },
      {
        slug: 'agent-cli',
        guideOf: 'agents',
        source: 'docs/agent-cli.md',
        title: 'Run the Gregale CLI from a coding agent',
        summary:
          'Run the CLI with --non-interactive and --json, read its exit codes and errors, and see why deletes still need an explicit flag.',
      },
      {
        slug: 'agent-verify-deploy',
        guideOf: 'agents',
        source: 'docs/agent-verify-deploy.md',
        title: "Check that an agent's deploy works",
        summary:
          'Verify an application response from the exact deployment, check the JSON body, wait for the full rollout and recover from a timed-out deploy.',
      },
      {
        slug: 'agent-api-key',
        guideOf: 'agents',
        source: 'docs/agent-api-key.md',
        title: 'Give a coding agent its own API key',
        summary:
          'Create an agent key, choose its scopes, keep it out of prompts and bind it to one app.',
      },
      {
        slug: 'agent-approval-settings',
        guideOf: 'agents',
        source: 'docs/agent-approval-settings.md',
        title: 'Choose which agent requests need your approval',
        summary:
          'Pick which deletes, production changes, credentials, billing and undo requests ask a person, for the account, one agent, one key or an organization.',
      },
      {
        slug: 'agent-approval-requests',
        guideOf: 'agents',
        source: 'docs/agent-approval-requests.md',
        title: "Approve or deny an agent's request",
        summary:
          "Answer a 428 approval request from the dashboard, let the CLI wait for it, read the agent's reason and get notified by webhook.",
      },
      {
        slug: 'agent-budget',
        guideOf: 'agents',
        source: 'docs/agent-budget.md',
        title: 'Limit how much an AI coding agent can spend',
        summary:
          'Give each agent a monthly budget for warm instances and replicas, see the defaults per plan and cap every agent in an organization.',
      },
      {
        slug: 'agent-budget-pricing',
        guideOf: 'agents',
        source: 'docs/agent-budget-pricing.md',
        title: 'Which agent changes count against its budget',
        summary:
          "The app, scaling, cron and PostgreSQL changes Gregale prices against an agent budget, and how to preview a change's cost.",
      },
      {
        slug: 'agent-activity',
        guideOf: 'agents',
        source: 'docs/agent-activity.md',
        title: 'See what your coding agents did',
        summary:
          "See every connected agent on one line, read one agent's 7-day activity log and who can read it.",
      },
      {
        slug: 'agent-undo',
        guideOf: 'agents',
        source: 'docs/agent-undo.md',
        title: 'Undo changes made by an AI coding agent',
        summary:
          "Reverse an agent's settings, deploys, traffic changes and created or deleted resources, and see what undo can't reverse.",
      },
      {
        slug: 'agent-guardrails',
        guideOf: 'agents',
        source: 'docs/agent-guardrails.md',
        title: 'Keep a runaway agent in check',
        summary:
          'The limits and failure breaker that stop a looping agent connection, and how to see and change them.',
      },
      {
        slug: 'claude-code',
        source: 'docs/claude-code.md',
        title: 'Deploy with Claude Code',
        summary:
          'Install the CLI, point Claude Code at AGENTS.md, deploy, read failures and roll back.',
      },
      {
        slug: 'codex',
        source: 'docs/codex.md',
        title: 'Deploy with Codex',
        summary:
          'Install the CLI, let the sandbox reach Gregale, deploy, read failures and roll back.',
      },
      {
        slug: 'cursor',
        source: 'docs/cursor.md',
        title: 'Deploy with Cursor',
        summary: 'Install the CLI, have Cursor deploy from AGENTS.md, read failures and roll back.',
      },
      {
        slug: 'antigravity',
        source: 'docs/antigravity.md',
        title: 'Deploy with Antigravity',
        summary:
          'Install the CLI, have Antigravity deploy from AGENTS.md, connect the MCP server, read failures and roll back.',
      },
      {
        slug: 'gemini-cli',
        source: 'docs/gemini-cli.md',
        title: 'Deploy with Gemini CLI',
        summary:
          'Install the CLI, have Gemini CLI read AGENTS.md, deploy, read failures and roll back.',
      },
    ],
  },
  {
    title: 'Frameworks and migration',
    blurb:
      'Find the guide for your language or framework, from Next.js to Spring Boot, or move an app from Heroku or Render.',
    entries: [
      {
        slug: 'stacks',
        source: 'docs/stacks.md',
        title: 'Guides by stack',
        summary:
          'Every language, framework and kind of app with its guide and an example repository to start from.',
      },
      {
        slug: 'frameworks',
        source: 'docs/frameworks.md',
        title: 'Deploy a web framework',
        summary:
          'What Gregale detects, the start command, health checks, public access, proxy headers, your own domain and what an app costs.',
      },
      {
        slug: 'deploy-express',
        source: 'docs/deploy-express.md',
        title: 'Deploy an Express app',
        summary:
          'Express, Fastify and Hono on $PORT: public access, trust proxy for cookies and visitor IPs, PostgreSQL migrations, crons and cost.',
      },
      {
        slug: 'deploy-nestjs',
        source: 'docs/deploy-nestjs.md',
        title: 'Deploy a NestJS app',
        summary:
          'nest build and the compiled app on $PORT: public access, trust proxy, a smaller deploy, PostgreSQL migrations, crons and cost.',
      },
      {
        slug: 'deploy-nextjs',
        source: 'docs/deploy-nextjs.md',
        title: 'Deploy a Next.js app',
        summary:
          'next build and next start, standalone output to fit small plans, env vars, PostgreSQL and caching.',
      },
      {
        slug: 'deploy-nuxt',
        source: 'docs/deploy-nuxt.md',
        title: 'Deploy a Nuxt app',
        summary:
          'nuxt build and the self-contained .output server: runtime config, public access, visitor IPs, PostgreSQL migrations and plan limits.',
      },
      {
        slug: 'deploy-astro',
        source: 'docs/deploy-astro.md',
        title: 'Deploy an Astro site',
        summary:
          '@astrojs/node in standalone mode, the start script, fitting the Free plan, and runtime secrets.',
      },
      {
        slug: 'deploy-sveltekit',
        source: 'docs/deploy-sveltekit.md',
        title: 'Deploy a SvelteKit app',
        summary:
          'adapter-node with no Dockerfile: forms without ORIGIN, visitor IPs, runtime secrets, PostgreSQL migrations, crons and cost.',
      },
      {
        slug: 'deploy-bun',
        source: 'docs/deploy-bun.md',
        title: 'Deploy a Bun app',
        summary:
          'bun.lock, bun install and bun run start, random numbers after a wake, secrets and PostgreSQL.',
      },
      {
        slug: 'deploy-fastapi',
        source: 'docs/deploy-fastapi.md',
        title: 'Deploy a FastAPI app',
        summary:
          'Uvicorn on $PORT with no Dockerfile: public access, https redirects, Alembic migrations on PostgreSQL, crons, a domain and cost.',
      },
      {
        slug: 'deploy-django',
        source: 'docs/deploy-django.md',
        title: 'Deploy a Django app',
        summary:
          'Gunicorn, ALLOWED_HOSTS, HTTPS settings, migrations, static files, an admin user, crons and your own domain, with no Dockerfile.',
      },
      {
        slug: 'deploy-flask',
        source: 'docs/deploy-flask.md',
        title: 'Deploy a Flask app',
        summary:
          'Gunicorn with no Dockerfile: public access, ProxyFix for https links, SQLAlchemy and Flask-Migrate on PostgreSQL, crons and cost.',
      },
      {
        slug: 'deploy-aspnet-core-postgres',
        source: 'content/docs/deploy-aspnet-core-postgres.md',
        local: true,
        title: 'Deploy an ASP.NET Core API with PostgreSQL',
        summary: 'A .NET 10 image with managed Postgres and EF Core migrations.',
      },
      {
        slug: 'deploy-ai-agent',
        source: 'docs/deploy-ai-agent.md',
        title: 'Deploy an AI agent API',
        summary:
          'An agent loop behind HTTP: model API keys as secrets, long requests, streaming, cost and background jobs.',
      },
      {
        slug: 'deploy-go',
        source: 'docs/deploy-go.md',
        title: 'Deploy a Go app',
        summary:
          'net/http and Gin on $PORT with no Dockerfile: public access, visitor IPs, pgx, migrations in the binary, crons and cost.',
      },
      {
        slug: 'deploy-rust',
        source: 'docs/deploy-rust.md',
        title: 'Deploy a Rust app',
        summary:
          'Axum and Actix Web from a Dockerfile on $PORT, PostgreSQL with sqlx and migrations.',
      },
      {
        slug: 'deploy-laravel-rust',
        source: 'content/docs/deploy-laravel-rust.md',
        local: true,
        title: 'Deploy Laravel Rust with PostgreSQL on Gregale',
        summary: 'A Docker starter with managed Postgres, release migrations and a smoke test.',
      },
      {
        slug: 'deploy-laravel',
        source: 'docs/deploy-laravel.md',
        title: 'Deploy a Laravel app',
        summary:
          'FrankenPHP from a Dockerfile: Vite assets, APP_KEY, trusted proxies, migrations on PostgreSQL, queues, the scheduler and cost.',
      },
      {
        slug: 'deploy-phoenix',
        source: 'docs/deploy-phoenix.md',
        title: 'Deploy a Phoenix app',
        summary:
          'The Dockerfile from mix phx.gen.release, PHX_HOST and SECRET_KEY_BASE, Ecto migrations, LiveView and PostgreSQL.',
      },
      {
        slug: 'deploy-spring-boot',
        source: 'docs/deploy-spring-boot.md',
        title: 'Deploy a Spring Boot app',
        summary:
          'A small jlink image on $PORT: HTTPS behind the proxy, Flyway as a release command, JVM memory, PostgreSQL, crons and cost.',
      },
      {
        slug: 'migrate-from-heroku',
        source: 'docs/migrate-from-heroku.md',
        title: 'Migrate from Heroku',
        summary:
          'Move dynos, config vars, Postgres, workers and Scheduler: rehearse, copy the database, switch DNS, and keep a way back.',
      },
      {
        slug: 'migrate-from-render',
        source: 'docs/migrate-from-render.md',
        title: 'Migrate from Render',
        summary:
          'Translate render.yaml, copy environment variables and Render Postgres, then switch DNS with little downtime.',
      },
      {
        slug: 'migrate-from-railway',
        source: 'docs/migrate-from-railway.md',
        title: 'Migrate from Railway',
        summary:
          'Move a Railway service: railway.json, sealed variables, crons, copying Postgres, and switching DNS with a way back.',
      },
      {
        slug: 'migrate-django-sqlite-to-postgres',
        source: 'content/docs/migrate-django-sqlite-to-postgres.md',
        local: true,
        title: 'Migrate Django from SQLite to PostgreSQL',
        summary:
          'Move Django data with dumpdata and loaddata, keep IDs and foreign keys, and fix the errors loaddata raises.',
      },
      {
        slug: 'migrate-from-fly',
        source: 'docs/migrate-from-fly.md',
        title: 'Migrate from Fly.io',
        summary:
          'Translate fly.toml, copy secrets, volumes and Fly Postgres, then switch traffic and keep a way back.',
      },
      {
        slug: 'migrate-from-vercel',
        source: 'content/docs/migrate-from-vercel.md',
        local: true,
        title: 'Migrate from Vercel',
        summary:
          'Move a Next.js app or API: environment variables, crons, Blob files, copying Postgres, and switching DNS.',
      },
      {
        slug: 'migrate-from-cloud-run',
        source: 'content/docs/migrate-from-cloud-run.md',
        local: true,
        title: 'Migrate from Google Cloud Run',
        summary:
          'Move a Cloud Run service: the same image, env vars, Secret Manager, jobs, copying Cloud SQL, and switching DNS.',
      },
      {
        slug: 'migrate-cloudflare-workers-static-site',
        source: 'content/docs/migrate-cloudflare-workers-static-site.md',
        local: true,
        title: 'Move a static site from Cloudflare Workers to Gregale',
        summary: 'Deploy the same static build and check pages, assets and routes before DNS.',
      },
      {
        slug: 'migrate-from-coolify',
        source: 'content/docs/migrate-from-coolify.md',
        local: true,
        title: 'Migrate a Docker Compose app from Coolify to Gregale',
        summary:
          'Move a Compose service, import a Coolify PostgreSQL backup, copy volumes, then change DNS.',
      },
      {
        slug: 'migrate-docker-volume-uploads-to-s3',
        source: 'content/docs/migrate-docker-volume-uploads-to-s3.md',
        local: true,
        title: 'Migrate Docker volume uploads to S3 without breaking existing links',
        summary: 'Copy uploads to private S3 and keep download links working.',
      },
      {
        slug: 'migrate-from-koyeb',
        source: 'content/docs/migrate-from-koyeb.md',
        local: true,
        title: 'Migrate from Koyeb',
        summary:
          'Move a Koyeb app: export settings and variables, copy Postgres, pause the old services and switch DNS.',
      },
      {
        slug: 'migrate-from-northflank',
        source: 'content/docs/migrate-from-northflank.md',
        local: true,
        title: 'Migrate from Northflank',
        summary:
          'Move a Northflank service: images, secret groups, copying a private PostgreSQL addon, jobs and DNS.',
      },
      {
        slug: 'migrate-from-digitalocean',
        source: 'content/docs/migrate-from-digitalocean.md',
        local: true,
        title: 'Migrate from DigitalOcean App Platform',
        summary:
          'Translate the App Spec, copy variables and Managed PostgreSQL, then switch DNS with maintenance mode.',
      },
      {
        slug: 'migrate-from-replit',
        source: 'content/docs/migrate-from-replit.md',
        local: true,
        title: 'Migrate from Replit',
        summary:
          'Move a Replit app to your own repository: Secrets, the production database, files, sign-in and DNS.',
      },
    ],
  },
  {
    title: 'Ship releases',
    blurb: 'Change production safely: database releases, gates, approvals, rollouts and promotion.',
    entries: [
      {
        slug: 'releases',
        source: 'docs/releases.md',
        title: 'Release safely',
        summary:
          'Safe changes, database releases and rollbacks, release gates, and the release page.',
      },
      {
        slug: 'rollback-to-revision',
        guideOf: 'releases',
        source: 'docs/rollback-to-revision.md',
        title: 'Roll back to an earlier revision',
        summary:
          'Put an earlier revision back on traffic, follow the rollback, and see why one is refused.',
      },
      {
        slug: 'rollback-with-database',
        guideOf: 'releases',
        source: 'docs/rollback-with-database.md',
        title: 'Undo a bad migration',
        summary: 'Roll back the app and restore its managed PostgreSQL database in one step.',
      },
      {
        slug: 'release-command-failures',
        guideOf: 'releases',
        source: 'docs/release-command-failures.md',
        title: 'Fix a failed release command',
        summary:
          'What release_command_failed, release_outcome_uncertain and related errors mean, and how to deploy again.',
      },
      {
        slug: 'releases-diff',
        guideOf: 'releases',
        source: 'docs/releases-diff.md',
        title: 'See what a release changes',
        summary:
          'Preview a deploy, compare two releases, and follow one release from build to full traffic.',
      },
      {
        slug: 'release-controls',
        source: 'docs/release-controls.md',
        title: 'Approvals, freezes and schedules',
        summary: 'Require approvals, freeze deploys, and schedule releases for a chosen time.',
      },
      {
        slug: 'rollouts',
        source: 'docs/rollouts.md',
        title: 'Roll out gradually',
        summary: 'Dark deployments, canary stages, safe-by-default rollouts and sticky revisions.',
      },
      {
        slug: 'rollouts-dark-deploy',
        guideOf: 'rollouts',
        source: 'docs/rollouts-dark-deploy.md',
        title: 'Deploy a new version without traffic',
        summary: 'Stage a revision on its own URL, then promote it or send it a share of traffic.',
      },
      {
        slug: 'rollouts-canary-ladders',
        guideOf: 'rollouts',
        source: 'docs/rollouts-canary-ladders.md',
        title: 'Choose how a release reaches traffic',
        summary:
          'Pick safe, fast or immediate rollouts and canary ladders, then follow, advance or stop them.',
      },
      {
        slug: 'rollouts-automatic-canary',
        guideOf: 'rollouts',
        source: 'docs/rollouts-automatic-canary.md',
        title: 'How the default canary decides',
        summary:
          'When the default canary advances, waits or rolls back, its probes, and how to turn it off.',
      },
      {
        slug: 'rollouts-sticky-revisions',
        guideOf: 'rollouts',
        source: 'docs/rollouts-sticky-revisions.md',
        title: 'Keep one user on one revision',
        summary: 'Pin a user or tenant to one revision during a rollout with a header or a cookie.',
      },
      {
        slug: 'project-releases',
        source: 'docs/project-releases.md',
        title: 'Atomic project releases',
        summary:
          'Release every service of a project together, with readiness checks and schema contracts.',
      },
      {
        slug: 'project-environments',
        source: 'docs/project-environments.md',
        title: 'Project environments',
        summary:
          'Run a staging copy of a project next to production, test a release there, then promote it (beta).',
      },
      {
        slug: 'environment-promotion',
        source: 'docs/environment-promotion.md',
        title: 'Promote between environments',
        summary:
          'Promote a tested artifact and its configuration from one environment to the next.',
      },
      {
        slug: 'environment-promotion-postgres-checks',
        guideOf: 'environment-promotion',
        source: 'docs/environment-promotion-postgres-checks.md',
        title: 'Check PostgreSQL before an environment promotion',
        summary:
          'Review restore drills, staged writer evidence and schema drift before a promotion reaches PostgreSQL.',
      },
      {
        slug: 'environment-promotion-backups',
        guideOf: 'environment-promotion',
        source: 'docs/environment-promotion-backups.md',
        title: 'Require verified backups for environment promotions',
        summary:
          'Require a recent verified PostgreSQL backup before promotions, check it, and refresh stale ones.',
      },
      {
        slug: 'environment-promotion-backup-schedules',
        guideOf: 'environment-promotion',
        source: 'docs/environment-promotion-backup-schedules.md',
        title: 'Plan PostgreSQL backup schedules for protected environments',
        summary:
          'Pick a daily backup time that finishes before backups expire, apply it and follow the first run.',
      },
      {
        slug: 'environment-promotion-health',
        guideOf: 'environment-promotion',
        source: 'docs/environment-promotion-health.md',
        title: 'Verify health during an environment promotion',
        summary:
          'Probe routes before and after cutover, promote services with their workers, and abort or recover.',
      },
      {
        slug: 'environment-promotion-migrations',
        guideOf: 'environment-promotion',
        source: 'docs/environment-promotion-migrations.md',
        title: 'Promote a release with a database migration',
        summary:
          'Run a backward-compatible migration during promotion and recover one that was interrupted.',
      },
      {
        slug: 'environment-branches',
        guideOf: 'environment-promotion',
        source: 'docs/environment-branches.md',
        title: 'Environment branches',
        summary:
          'Make a short-lived copy of a project environment from existing builds, then extend, reset or delete it.',
      },
      {
        slug: 'scenario-tests',
        source: 'docs/scenario-tests.md',
        title: 'Application scenario tests',
        summary:
          'Test an app in expiring environments with HTTP checks, load, dependency faults and recovery assertions.',
      },
      {
        slug: 'scenario-tests-http-steps',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-http-steps.md',
        title: 'Write HTTP and gRPC scenario steps',
        summary:
          'Declare HTTP requests and checks, call gRPC methods, and run one scenario per row of a JSON or CSV file.',
      },
      {
        slug: 'scenario-tests-local',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-local.md',
        title: 'Test a local app with gregale test',
        summary:
          'Run scenario checks against an app on localhost, start and stop it with the test, and import a Postman collection.',
      },
      {
        slug: 'scenario-tests-load',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-load.md',
        title: 'Load test an app with gregale test',
        summary:
          'Run a load test with gregale test, compare it with a saved baseline, and shape traffic with a fixed rate or a ramp.',
      },
      {
        slug: 'scenario-tests-dependency-faults',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-dependency-faults.md',
        title: 'Inject dependency faults into a scenario',
        summary:
          'Make a dependency return errors, break its responses, stop resolving or slow its TCP traffic inside a test run.',
      },
      {
        slug: 'scenario-tests-staged-faults',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-staged-faults.md',
        title: 'Stage faults and check recovery',
        summary:
          'Arm and clear faults between steps, restart a workload, and change faults in timed phases under load.',
      },
      {
        slug: 'scenario-tests-suites',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-suites.md',
        title: 'Run named suites in CI',
        summary:
          'Group scenarios into suites, generate a GitHub Actions workflow, and compare two saved reports offline.',
      },
      {
        slug: 'scenario-tests-rehearse',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-rehearse.md',
        title: 'Rehearse two revisions before you deploy',
        summary:
          'Compare the behavior and efficiency of two Git revisions with the same inputs, and capture managed webhooks.',
      },
      {
        slug: 'scenario-tests-lifecycle',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-lifecycle.md',
        title: 'Run real-VM lifecycle tests',
        summary:
          'Run a scenario in the warm, cold and restored profiles, repeat resilience runs, and try several fault sets.',
      },
      {
        slug: 'scenario-tests-recovery',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-recovery.md',
        title: 'Assert recovery during dependency faults',
        summary:
          'Set recovery budgets relative to normal, per endpoint, after recovery and for complete responses.',
      },
      {
        slug: 'scenario-tests-retry-limits',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-retry-limits.md',
        title: 'Limit retries and connection attempts',
        summary:
          'Limit retries and connection attempts per request, assert circuit breakers, and find leaked or exhausted connections.',
      },
      {
        slug: 'scenario-tests-minimize',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-minimize.md',
        title: 'Diagnose and minimize a recovery failure',
        summary:
          'Read the diagnostic bundle, replay a failed run, and shrink a fault to the smallest case that still fails.',
      },
      {
        slug: 'scenario-tests-degradation',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-degradation.md',
        title: 'Compare recovery across runs, sweeps and repeated outages',
        summary:
          'Compare recovery with a saved CI baseline, sweep a fault across settings, and repeat outages in one run.',
      },
      {
        slug: 'scenario-tests-campaigns',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-campaigns.md',
        title: 'Run seeded fault campaigns',
        summary:
          'Sample reproducible TCP outages from seeds, require fault-choice coverage, and pick seeds that close gaps.',
      },
      {
        slug: 'scenario-tests-campaign-gates',
        guideOf: 'scenario-tests',
        source: 'docs/scenario-tests-campaign-gates.md',
        title: 'Gate CI on campaign coverage and recovery',
        summary:
          'Fail CI when campaign coverage or recovery gets worse, and chart both across versions offline.',
      },
      {
        slug: 'flags',
        source: 'docs/flags.md',
        title: 'Feature flags and experiments',
        summary:
          'Turn a feature on for some customers without a deploy, roll it out in stages, stop it at once, and measure it.',
      },
      {
        slug: 'flags-reference',
        guideOf: 'flags',
        source: 'docs/flags-reference.md',
        title: 'Flags reference',
        summary:
          'Every command, configuration field, API route, error code and limit of flags, experiments and product analytics.',
      },
    ],
  },
  {
    title: 'Run your app',
    blurb: 'Scaling, runtimes, domains, previews and dev environments.',
    entries: [
      {
        slug: 'scale-to-zero',
        source: 'docs/cold-wake.md',
        title: 'How scaling to zero works',
        summary: `Parked apps hold zero resident RAM. ${RESTORE_TARGET}. Measurement boundaries and cold-boot fallback.`,
      },
      {
        slug: 'scale-to-zero-idle-timeout',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-idle-timeout.md',
        title: 'Set how long an app stays up before it scales to zero',
        summary:
          'Default idle timeouts by plan, the range you can set, and what runs between requests.',
      },
      {
        slug: 'scale-to-zero-keep-warm',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-keep-warm.md',
        title: 'Keep instances warm',
        summary:
          'Keep a minimum number of instances running, what each plan allows, and what it costs.',
      },
      {
        slug: 'scale-to-zero-faster-wakes',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-faster-wakes.md',
        title: 'Make the first request after a wake faster',
        summary:
          'Measure wakes, warm the code a real request runs, and snapshot a warmed-up instance.',
      },
      {
        slug: 'scale-to-zero-reconnect-after-wake',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-reconnect-after-wake.md',
        title: 'Reconnect after a wake',
        summary:
          'Reopen database connections and refresh unique values after your app restores from a snapshot.',
      },
      {
        slug: 'scale-to-zero-before-snapshot',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-before-snapshot.md',
        title: 'Run code before a snapshot of your app',
        summary: 'Release locks, leases and buffered writes with a before_checkpoint hook.',
      },
      {
        slug: 'service-wake-ahead',
        guideOf: 'scale-to-zero',
        source: 'docs/service-wake-ahead.md',
        title: 'Wake the services an app calls',
        summary: 'Restore the services an app usually calls while the app itself is still waking.',
      },
      {
        slug: 'scale-to-zero-wake-page',
        guideOf: 'scale-to-zero',
        source: 'docs/scale-to-zero-wake-page.md',
        title: 'What browsers see while an app wakes',
        summary:
          'The page browsers get when a wake takes longer than 1.5 seconds, and how it loads your app once it is ready.',
      },
      {
        slug: 'wake-timeline',
        guideOf: 'scale-to-zero',
        source: 'docs/wake-timeline.md',
        title: 'Read the wake timeline',
        summary:
          'Time each phase of a wake, see why it cold-booted, and read every event it recorded.',
      },
      {
        slug: 'scaling-policy',
        source: 'docs/scaling-policy.md',
        title: 'Tune scaling',
        summary:
          'Instance bounds, scaling signals, custom metrics, and scheduled warm windows per app.',
      },
      {
        slug: 'storage',
        source: 'docs/storage.md',
        title: 'Storage',
        summary:
          'What the platform stores per app: VM snapshots, image layers, and what you pay for.',
      },
      {
        slug: 'apps',
        source: 'docs/apps.md',
        title: 'Manage apps',
        summary:
          'Create, configure, scale, rename and restore apps, and open a shell in a fresh VM.',
      },
      {
        slug: 'app-restart',
        guideOf: 'apps',
        source: 'docs/app-restart.md',
        title: 'Restart an app',
        summary:
          'Restart an app with a fresh snapshot, or cold-boot it to pick up new environment variables and secrets.',
      },
      {
        slug: 'app-instances',
        source: 'docs/app-instances.md',
        title: "List an app's instances",
        summary: 'See each instance’s state, RAM and wake ID, and park, wake or restart an app.',
      },
      {
        slug: 'app-sizing',
        source: 'docs/app-sizing.md',
        title: 'Size an app: RAM, CPU and instances',
        summary: 'Pick a size or set RAM, CPU, instance limits and floors, and preview the change.',
      },
      {
        slug: 'route-splits',
        source: 'docs/route-splits.md',
        title: 'Route resource peaks and route splits',
        summary: 'Find the route that makes an app big and move it to its own app.',
      },
      {
        slug: 'health-checks',
        source: 'docs/health-checks.md',
        title: 'Health checks and restarts',
        summary:
          'Startup checks, readiness and liveness probes, restart policies, and how an instance shuts down.',
      },
      {
        slug: 'functions',
        source: 'docs/functions.md',
        title: 'Functions and runtimes',
        summary: 'Function handlers, streaming, budgets, runtimes and database requests.',
      },
      {
        slug: 'functions-several-in-one-project',
        guideOf: 'functions',
        source: 'docs/functions-several-in-one-project.md',
        title: 'Deploy several functions from one project',
        summary:
          'List functions in gregale.yaml, share code between them, and deploy them all at once.',
      },
      {
        slug: 'functions-config-in-code',
        guideOf: 'functions',
        source: 'docs/functions-config-in-code.md',
        title: "Declare a function's settings in its handler file",
        summary: 'Export a config from a Node or Python handler so a new function is one file.',
      },
      {
        slug: 'functions-triggers',
        guideOf: 'functions',
        source: 'docs/functions-triggers.md',
        title: 'Run functions on a schedule, a queue, a bucket or a webhook',
        summary:
          'Attach crons, bucket events, webhooks, queues and events to functions in gregale.yaml.',
      },
      {
        slug: 'functions-per-function-settings',
        guideOf: 'functions',
        source: 'docs/functions-per-function-settings.md',
        title: 'Set RAM, timeouts, env and secrets for each function',
        summary:
          'Give each function in a project its own resources, environment variables and secrets.',
      },
      {
        slug: 'functions-one-address',
        guideOf: 'functions',
        source: 'docs/functions-one-address.md',
        title: 'Serve several functions from one address',
        summary: 'Route request paths to different functions behind one entry function and domain.',
      },
      {
        slug: 'functions-call-another',
        guideOf: 'functions',
        source: 'docs/functions-call-another.md',
        title: 'Call one function from another',
        summary:
          'Call, send to and wait on sibling functions over the private network, with typed clients.',
      },
      {
        slug: 'functions-durable-workflow',
        guideOf: 'functions',
        source: 'docs/functions-durable-workflow.md',
        title: 'Run a function as a durable workflow',
        summary:
          'Turn a function into a code-first workflow, then start, signal and wait for its runs.',
      },
      {
        slug: 'functions-concurrency',
        guideOf: 'functions',
        source: 'docs/functions-concurrency.md',
        title: 'Let one function worker serve several requests at once',
        summary:
          'Let one Node or Python worker serve several requests at once, and handle cancellation.',
      },
      {
        slug: 'multi-service',
        source: 'docs/multi-service-apps.md',
        title: 'Multi-service apps',
        summary: 'Deploy a Compose project or several services as one project.',
      },
      {
        slug: 'compose-deploy',
        guideOf: 'multi-service',
        source: 'docs/compose-deploy.md',
        title: 'Deploy a Docker Compose project or monorepo',
        summary:
          'Deploy every service of a repository as one project, deploy part of it, and stay within the hourly deploy limit.',
      },
      {
        slug: 'compose-services',
        guideOf: 'multi-service',
        source: 'docs/compose-services.md',
        title: 'How Gregale turns a repository into services',
        summary:
          'Which Compose services, workspace members, folders and Go commands become apps, how they are named, and which changes redeploy them.',
      },
      {
        slug: 'compose-public-internal',
        guideOf: 'multi-service',
        source: 'docs/compose-public-internal.md',
        title: 'Public and internal services in a project',
        summary:
          'Which services get a public URL, which port each listens on, internal web services versus workers, and API-key access.',
      },
      {
        slug: 'compose-service-calls',
        guideOf: 'multi-service',
        source: 'docs/compose-service-calls.md',
        title: 'Call one Compose service from another',
        summary:
          'Service addresses, injected URLs, Docker addresses rewritten for Gregale, the service policy, gRPC and wake-ahead.',
      },
      {
        slug: 'compose-environment-variables',
        guideOf: 'multi-service',
        source: 'docs/compose-environment-variables.md',
        title: 'Environment variables and secrets in a Compose project',
        summary:
          'Find variables without a value, set them per service or for the whole project, and import plain values from Compose.',
      },
      {
        slug: 'compose-databases',
        guideOf: 'multi-service',
        source: 'docs/compose-databases.md',
        title: 'Databases, caches and buckets in a Compose project',
        summary:
          'A postgres service becomes a managed database; point Redis and other datastores at a provider; declare databases and buckets by name.',
      },
      {
        slug: 'compose-migrations',
        guideOf: 'multi-service',
        source: 'docs/compose-migrations.md',
        title: 'Run migrations and order service releases in Compose',
        summary:
          'Hold a release until a dependency is live, and run a migration step before each release of the service that waits for it.',
      },
      {
        slug: 'compose-rename-remove',
        guideOf: 'multi-service',
        source: 'docs/compose-rename-remove.md',
        title: 'Rename, remove or detach a project service',
        summary:
          'Remove a service, restore it within 7 days, keep its app through a rename, and delete a project while its services keep running.',
      },
      {
        slug: 'compose-rollback',
        guideOf: 'multi-service',
        source: 'docs/compose-rollback.md',
        title: 'Roll back a multi-service project',
        summary:
          'Roll back one service or every service the latest deploy changed, callers first, and finish a rollback that stopped.',
      },
      {
        slug: 'container-compatibility',
        source: 'docs/container-compatibility.md',
        title: 'Container compatibility',
        summary: 'Which image, Compose and listener features a container deployment supports.',
      },
      {
        slug: 'container-deploy-image',
        guideOf: 'container-compatibility',
        source: 'docs/container-deploy-image.md',
        title: 'Deploy a Docker image',
        summary:
          'Deploy an image from a public or private registry, or straight from your machine without pushing it anywhere.',
      },
      {
        slug: 'container-boot-check',
        guideOf: 'container-compatibility',
        source: 'docs/container-boot-check.md',
        title: 'Check that an image boots before deploying',
        summary:
          'Run an image or a whole Compose project with local Docker the way Gregale starts it, and catch crashes, wrong ports and OOM kills.',
      },
      {
        slug: 'container-runtime',
        guideOf: 'container-compatibility',
        source: 'docs/container-runtime.md',
        title: 'How a container runs on Gregale',
        summary:
          'The process user, /tmp in memory, the ephemeral filesystem, the listening port and readiness, compared with Docker.',
      },
      {
        slug: 'container-randomness',
        guideOf: 'container-compatibility',
        source: 'docs/container-randomness.md',
        title: 'Random numbers and unique IDs after a snapshot restore',
        summary:
          'What Gregale reseeds after a wake for Node, Python and Java, and what Go programs and your own code must handle.',
      },
      {
        slug: 'container-healthchecks',
        guideOf: 'container-compatibility',
        source: 'docs/container-healthchecks.md',
        title: 'Docker health checks on Gregale',
        summary:
          'How HEALTHCHECK and Compose healthcheck gate deployments and replace failing instances, and the startup deadline per plan.',
      },
      {
        slug: 'compose-build-options',
        guideOf: 'container-compatibility',
        source: 'docs/compose-build-options.md',
        title: 'Build options in a Compose file',
        summary:
          'Build args and targets, build-time secrets, SSH keys for private repositories, inline Dockerfiles, and cache and network keys.',
      },
      {
        slug: 'compose-runtime-settings',
        guideOf: 'container-compatibility',
        source: 'docs/compose-runtime-settings.md',
        title: 'Process, files and limits for a Compose service',
        summary:
          'Override entrypoint and user, mount secret and config files, set hosts and ulimits, and size memory, CPU and replicas.',
      },
      {
        slug: 'compose-keys',
        guideOf: 'container-compatibility',
        source: 'docs/compose-keys.md',
        title: 'Which Docker Compose keys Gregale supports',
        summary:
          'Which Compose keys are applied, ignored or reported, every x-gregale key, and how extends, include and profiles resolve.',
      },
      {
        slug: 'container-troubleshooting',
        guideOf: 'container-compatibility',
        source: 'docs/container-troubleshooting.md',
        title: 'Fix a container that runs in Docker but not on Gregale',
        summary:
          'Fix listeners on the wrong address, permission errors, memory kills, refused images, failing health checks and lost files.',
      },
      {
        slug: 'custom-domains',
        source: 'docs/domains.md',
        title: 'Add a custom domain',
        summary: 'Attach, verify, and diagnose your own domain on a deployed app.',
      },
      {
        slug: 'preview-environments',
        source: 'docs/preview-environments.md',
        title: 'Preview environments',
        summary: 'Per-PR deployments with their own URL, shared app quotas, and cleanup lifecycle.',
      },
      {
        slug: 'pr-preview-create',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-create.md',
        title: 'Create and follow a pull-request preview',
        summary:
          'See which app a pull request previews, create a preview from the CLI, and follow a push until it is ready.',
      },
      {
        slug: 'pr-preview-lifecycle',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-lifecycle.md',
        title: 'PR preview lifecycle, limits and teardown',
        summary:
          'Preview stages, how many previews each plan runs, early teardown, and closed previews that linger.',
      },
      {
        slug: 'pr-preview-settings',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-settings.md',
        title: 'Choose which pull requests get previews',
        summary:
          'Turn previews on or off, choose draft and bot pull requests, set which changes rebuild, and handle forks.',
      },
      {
        slug: 'pr-preview-environment-variables',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-environment-variables.md',
        title: 'Environment variables and secrets in PR previews',
        summary:
          'Which variables a preview gets and which it does not, Compose values, and test secrets for every preview.',
      },
      {
        slug: 'pr-preview-service-calls',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-service-calls.md',
        title: 'Reach other services from a PR preview',
        summary:
          'Which services a preview includes, which preview a request reaches, and calls to production and datastores.',
      },
      {
        slug: 'pr-preview-access',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-access.md',
        title: 'Protect and share a PR preview',
        summary:
          'Previews keep production gates; open a private one in a browser, share one verified route, or review it in chat.',
      },
      {
        slug: 'pr-preview-github-status',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-github-status.md',
        title: 'PR preview status on GitHub',
        summary:
          'The gregale-preview check, the status comment, and the Deployments timeline on a pull request.',
      },
      {
        slug: 'pr-preview-ci',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-ci.md',
        title: 'Wait for a PR preview in CI',
        summary:
          'Read a preview status and wait for it in GitHub Actions without a stored key, or with the CLI.',
      },
      {
        slug: 'pr-preview-verify',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-verify.md',
        title: "Verify a PR preview's response",
        summary:
          'Verify each new pull request head from GitHub Actions, the CLI or your own CI, and act on failures.',
      },
      {
        slug: 'pr-preview-regressions',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-regressions.md',
        title: 'Find where a preview check began failing',
        summary:
          'Find the first revision where a preview check failed, see what changed, and confirm the fix.',
      },
      {
        slug: 'pr-preview-browser-checks',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-browser-checks.md',
        title: 'Run Playwright browser checks on PR previews',
        summary:
          'Add a Playwright browser check, require it for previews, read results, and rerun failed jobs.',
      },
      {
        slug: 'pr-preview-browser-fix',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-browser-fix.md',
        title: 'Fix a failed preview browser check',
        summary:
          'Reproduce a failed browser check locally, test the fix, submit it, and confirm it on the preview.',
      },
      {
        slug: 'pr-preview-debug',
        guideOf: 'preview-environments',
        source: 'docs/pr-preview-debug.md',
        title: 'Debug a PR preview request',
        summary:
          'Send requests to a protected preview, trace them, read logs, and run the preview code locally.',
      },
      {
        slug: 'github-staged-production',
        guideOf: 'preview-environments',
        source: 'docs/github-staged-production.md',
        title: 'Stage production releases from GitHub',
        summary:
          'Stage each merge at zero traffic and hold it until browser, CI and deployment checks pass.',
      },
      {
        slug: 'github-production-promotion',
        guideOf: 'preview-environments',
        source: 'docs/github-production-promotion.md',
        title: 'Promote and roll back staged production releases',
        summary:
          'Promote a staged release from a reviewed pull request or automatically, and roll it back.',
      },
      {
        slug: 'github-production-checks',
        guideOf: 'preview-environments',
        source: 'docs/github-production-checks.md',
        title: 'Diagnose a failed production check',
        summary:
          'Find the first failing release, compare it with the last passing one, and reproduce the failure.',
      },
      {
        slug: 'github-production-repair',
        guideOf: 'preview-environments',
        source: 'docs/github-production-repair.md',
        title: 'Repair a failed production release',
        summary:
          'Test a fix against the original failing request, submit it as a pull request, and verify it.',
      },
      {
        slug: 'dev',
        source: 'docs/gregale-dev.md',
        title: 'Remote dev environments',
        summary:
          'Sync local code to a cloud dev environment with a stable URL, live patches, and debugging.',
      },
      {
        slug: 'mcp-hosting',
        source: 'docs/mcp-hosting.md',
        title: 'Host an MCP server',
        summary:
          'Build, test and deploy an MCP server that Claude, Cursor and other clients can call.',
      },
    ],
  },
  {
    title: 'Store data',
    blurb: 'Managed PostgreSQL and object storage.',
    entries: [
      {
        slug: 'postgres',
        source: 'docs/postgres.md',
        title: 'Managed PostgreSQL',
        summary:
          'Hobby, Pro and Scale include managed PostgreSQL: limits, connecting, migrations and point-in-time restore.',
      },
      {
        slug: 'postgres-create',
        guideOf: 'postgres',
        source: 'docs/postgres-create.md',
        title: 'Create a managed PostgreSQL database',
        summary:
          'Create a database with your app, on its own or from gregale.yaml, pin the PostgreSQL version, and what each plan includes.',
      },
      {
        slug: 'postgres-connect-app',
        guideOf: 'postgres',
        source: 'docs/postgres-connect-app.md',
        title: 'Connect an app to a managed PostgreSQL database',
        summary:
          'Attach a database to an app, read DATABASE_URL from Python or Node.js, choose an access level, and detach.',
      },
      {
        slug: 'postgres-connection-pooling',
        guideOf: 'postgres',
        source: 'docs/postgres-connection-pooling.md',
        title: 'Connection pooling with managed PostgreSQL',
        summary:
          'What breaks through the transaction pooler (SET, LISTEN, advisory locks, PREPARE, temp tables) and what to use instead.',
      },
      {
        slug: 'pgbouncer-prepared-statements',
        guideOf: 'postgres',
        source: 'docs/pgbouncer-prepared-statements.md',
        title: 'Fix "prepared statement does not exist" behind PgBouncer',
        summary:
          'The PgBouncer setting and the one-line driver or ORM setting that stop prepared statement errors in transaction mode.',
      },
      {
        slug: 'postgres-migrations',
        guideOf: 'postgres',
        source: 'docs/postgres-migrations.md',
        title: 'Run database migrations on deploy',
        summary:
          'Run schema migrations as a release task with a migration-only credential, and write migrations that survive a rollback.',
      },
      {
        slug: 'postgres-import',
        guideOf: 'postgres',
        source: 'content/docs/postgres-import.md',
        local: true,
        title: 'Move an existing PostgreSQL database to Gregale',
        summary:
          'Import a pg_dump file or copy straight from the old host, compare row counts, then repeat it for the final switch.',
      },
      {
        slug: 'postgres-rotate-credentials',
        guideOf: 'postgres',
        source: 'docs/postgres-rotate-credentials.md',
        title: 'Rotate managed PostgreSQL credentials',
        summary:
          "Rotate an app's database login with no downtime, what the app sees, and how to revoke access instead.",
      },
      {
        slug: 'postgres-doctor',
        guideOf: 'postgres',
        source: 'docs/postgres-doctor.md',
        title: 'Diagnose a PostgreSQL connection with doctor',
        summary:
          "Check the database, the app's credential and the latest release in one command, without waking the database.",
      },
      {
        slug: 'postgres-scale-to-zero',
        guideOf: 'postgres',
        source: 'docs/postgres-scale-to-zero.md',
        title: 'Scale-to-zero settings for managed PostgreSQL',
        summary: 'Tune the suspend timeout and app-wake to trade compute cost against cold starts.',
      },
      {
        slug: 'postgres-why-awake',
        guideOf: 'postgres',
        source: 'docs/postgres-why-awake.md',
        title: 'Why is my PostgreSQL database awake?',
        summary:
          'Find what keeps a scale-to-zero database awake, from crons to idle pools, and the setting that fixes it.',
      },
      {
        slug: 'postgres-usage-limits',
        guideOf: 'postgres',
        source: 'docs/postgres-usage-limits.md',
        title: 'Managed PostgreSQL usage, limits and overage',
        summary:
          'Compute, storage, restore history and egress allowances, what happens at each limit, and what overage costs.',
      },
      {
        slug: 'postgres-point-in-time-restore',
        guideOf: 'postgres',
        source: 'docs/postgres-point-in-time-restore.md',
        title: 'Restore a PostgreSQL database to a point in time',
        summary:
          'Restore a database to any moment in the last 7 days as a new database, and read restore readiness.',
      },
      {
        slug: 'postgres-restore-and-switch',
        guideOf: 'postgres',
        source: 'docs/postgres-restore-and-switch.md',
        title: 'Undo bad data: restore and switch an app',
        summary:
          'Undo a mistaken DELETE or a bad import: restore to a point in time and move the app to the copy in one step.',
      },
      {
        slug: 'postgres-restore-drills',
        guideOf: 'postgres',
        source: 'docs/postgres-restore-drills.md',
        title: 'Run PostgreSQL restore drills',
        summary:
          'Prove a restore works: restore a temporary copy, run a SQL check, clean up, and gate CI on a fresh drill.',
      },
      {
        slug: 'postgres-recovery-monitoring',
        guideOf: 'postgres',
        source: 'docs/postgres-recovery-monitoring.md',
        title: 'Monitor PostgreSQL recovery',
        summary:
          'Schedule restore drills, get an email when recovery evidence goes stale, and review every database.',
      },
      {
        slug: 'postgres-restore-drill-schedules',
        guideOf: 'postgres',
        source: 'docs/postgres-restore-drill-schedules.md',
        title: 'Schedule PostgreSQL restore drills with row checks and policies',
        summary:
          'Run restore drills on a schedule with row checks, change them safely, and gate releases on fresh drill evidence.',
      },
      {
        slug: 'postgres-recovery-rehearsals',
        guideOf: 'postgres',
        source: 'docs/postgres-recovery-rehearsals.md',
        title: 'Rehearse app recovery from a PostgreSQL restore',
        summary:
          'Restore a copy, run your release against it, check a GET response and use the evidence in CI.',
      },
      {
        slug: 'postgres-branches',
        guideOf: 'postgres',
        source: 'docs/postgres-branches.md',
        title: 'Branch a managed PostgreSQL database',
        summary:
          'Copy a database in seconds to test a migration or a destructive job on real data, with an automatic expiry.',
      },
      {
        slug: 'postgres-resize',
        guideOf: 'postgres',
        source: 'docs/postgres-resize.md',
        title: "Change a PostgreSQL database's compute class",
        summary:
          'Move a database to the burstable or production compute class, safely retry, and what changes. In beta.',
      },
      {
        slug: 'postgres-delete-recover',
        guideOf: 'postgres',
        source: 'docs/postgres-delete-recover.md',
        title: 'Delete, recover and purge a PostgreSQL database',
        summary:
          'Delete with a 7-day undo, recover, purge at once, and what happens to a source with restored copies.',
      },
      {
        slug: 'postgres-troubleshooting',
        guideOf: 'postgres',
        source: 'docs/postgres-troubleshooting.md',
        title: 'Troubleshoot managed PostgreSQL',
        summary:
          'Fixes for permission denied, pooler surprises, branch and restore limits, held databases and slow first requests.',
      },
      {
        slug: 'postgres-incident-triage',
        guideOf: 'postgres',
        source: 'docs/postgres-incident-triage.md',
        title: 'Triage a PostgreSQL incident',
        summary:
          'Read one incident report for a database, sample live pressure, find the blocking session and watch lock waits.',
      },
      {
        slug: 'postgres-query-regressions',
        guideOf: 'postgres',
        source: 'docs/postgres-query-regressions.md',
        title: 'Catch PostgreSQL query regressions around a release',
        summary:
          'Compare queries before and after a promotion, alert on regressions, check a query budget and preview rollout capacity.',
      },
      {
        slug: 'postgres-migration-role-vs-app-role',
        source: 'content/docs/postgres-migration-role-vs-app-role.md',
        local: true,
        title: 'Run Postgres migrations without giving your app schema permissions',
        summary: 'Separate release and runtime roles, tested with a real migration.',
      },
      {
        slug: 'postgres-branch-per-pr',
        source: 'content/docs/postgres-branch-per-pr.md',
        local: true,
        title: 'Test each pull request against its own Gregale PostgreSQL branch',
        summary: 'A disposable app and Postgres branch per PR, writes kept isolated.',
      },
      {
        slug: 'postgres-custom-roles',
        source: 'docs/postgres-custom-roles.md',
        title: 'Custom Postgres roles',
        summary:
          'Declare the group roles a self-hosted tool expects, grant them to your logins, and switch with SET ROLE.',
      },
      {
        slug: 'data-api',
        source: 'docs/data-api.md',
        title: 'Data API',
        summary: 'Serve a managed PostgreSQL database over HTTP with typed clients (beta).',
      },
      {
        slug: 'data-api-onboarding',
        guideOf: 'data-api',
        source: 'docs/data-api-onboarding.md',
        title: 'Your first Gregale data application',
        summary:
          'Start from a working typed app locally, then swap in your own tables and policies.',
      },
      {
        slug: 'data-api-reference',
        guideOf: 'data-api',
        source: 'docs/data-api-reference.md',
        title: 'Data API reference',
        summary: 'Queries, authorization, schema deployment and operations for a Data API.',
      },
      {
        slug: 'data-api-compatibility',
        guideOf: 'data-api',
        source: 'docs/data-api-compatibility.md',
        title: 'Supabase client compatibility',
        summary:
          'Run supabase-js and postgrest-js code against a Gregale Data API with a new URL and key.',
      },
      {
        slug: 'data-api-querying',
        guideOf: 'data-api',
        source: 'docs/data-api/querying.md',
        title: 'Querying a Data API',
        summary:
          'Generate typed clients, filter and page rows, call functions, and keep tokens current.',
      },
      {
        slug: 'data-api-authorization',
        guideOf: 'data-api',
        source: 'docs/data-api/authorization.md',
        title: 'Authorizing a Data API',
        summary:
          'Verify JWTs from your identity provider and let row-level security decide each row.',
      },
      {
        slug: 'data-api-schema-changes',
        guideOf: 'data-api',
        source: 'docs/data-api/migrations.md',
        title: 'Deploying Data API schema changes',
        summary:
          'Ship migrations, policies and functions through a reviewed, coordinated workflow.',
      },
      {
        slug: 'data-api-operations',
        guideOf: 'data-api',
        source: 'docs/data-api/operations.md',
        title: 'Operating a Data API',
        summary: 'Watch health and recent requests, set request budgets, and rotate keys.',
      },
      {
        slug: 'data-api-workflows',
        guideOf: 'data-api',
        source: 'docs/data-api/workflows.md',
        title: 'Recovery and background workflows',
        summary:
          'Resumable uploads, background imports and exports, and CI checks for policies and functions.',
      },
      {
        slug: 'data-api-live-reads',
        guideOf: 'data-api',
        source: 'docs/data-api-live-reads.md',
        title: 'Keep Data API results live',
        summary:
          'Stream rows and every committed change to the client, filtered by row-level security.',
      },
      {
        slug: 'data-api-file-storage',
        guideOf: 'data-api',
        source: 'docs/data-api-file-storage.md',
        title: 'Store files with a Data API',
        summary:
          'Upload, download and remove files as rows that your row-level security policies govern.',
      },
      {
        slug: 'data-api-change-hooks',
        guideOf: 'data-api',
        source: 'docs/data-api-change-hooks.md',
        title: 'React to row changes with change hooks',
        summary:
          'Turn committed inserts, updates and deletes into events that apps and workflows subscribe to.',
      },
      {
        slug: 'data-api-vector-search',
        guideOf: 'data-api',
        source: 'docs/data-api-vector-search.md',
        title: 'Vector, full-text and hybrid search with a Data API',
        summary:
          'Store embeddings with pgvector and find the nearest rows under row-level security.',
      },
      {
        slug: 'data-api-row-history',
        guideOf: 'data-api',
        source: 'docs/data-api-row-history.md',
        title: 'Row history and restore with a Data API',
        summary: 'Record who changed which columns of a row and when, and restore earlier values.',
      },
      {
        slug: 'data-api-scheduled-jobs',
        guideOf: 'data-api',
        source: 'docs/data-api-scheduled-jobs.md',
        title: 'Schedule database functions on a Data API',
        summary:
          'Call a database function on a schedule, such as a nightly cleanup, without another app.',
      },
      {
        slug: 'redis',
        source: 'docs/redis.md',
        title: 'Redis-compatible caches (Valkey)',
        summary: 'Create, connect and resize Valkey caches.',
      },
      {
        slug: 'object-storage',
        source: 'docs/object-storage.md',
        title: 'Object storage',
        summary:
          'Private S3-compatible buckets for your app: signed URLs, any S3 SDK, and the plan limits.',
      },
      {
        slug: 'object-storage-s3-api',
        guideOf: 'object-storage',
        source: 'docs/object-storage-s3-api.md',
        title: 'Use the S3 API with Gregale object storage',
        summary:
          'Endpoint, region and path-style settings, standalone S3 credentials, and what differs from AWS S3.',
      },
      {
        slug: 'object-storage-boto3',
        guideOf: 'object-storage',
        source: 'docs/object-storage-boto3.md',
        title: 'Use boto3 with Gregale object storage',
        summary:
          'A boto3 client on Gregale and elsewhere, large uploads, and presigned URLs that work.',
      },
      {
        slug: 'object-storage-aws-sdk-js',
        guideOf: 'object-storage',
        source: 'docs/object-storage-aws-sdk-js.md',
        title: 'Use the AWS SDK for JavaScript with Gregale object storage',
        summary:
          'AWS SDK v3 client settings, lib-storage uploads, and the checksum setting presigned URLs need.',
      },
      {
        slug: 'object-storage-aws-cli',
        guideOf: 'object-storage',
        source: 'docs/object-storage-aws-cli.md',
        title: 'Use the AWS CLI with Gregale object storage',
        summary:
          'A profile for s3.gregale.dev, cp, ls and sync, and the commands that do not work.',
      },
      {
        slug: 'object-storage-app-access',
        guideOf: 'object-storage',
        source: 'docs/object-storage-app-access.md',
        title: 'Give an app access to a bucket',
        summary:
          'Bind a bucket with gregale add bucket or gregale.yaml, read the six variables, rotate the key.',
      },
      {
        slug: 'object-storage-key-prefix',
        guideOf: 'object-storage',
        source: 'docs/object-storage-key-prefix.md',
        title: 'Limit an app to one key prefix of a bucket',
        summary: 'Key-prefix bindings: how the prefix matches and what the limited key can do.',
      },
      {
        slug: 'object-storage-signed-urls',
        guideOf: 'object-storage',
        source: 'docs/object-storage-signed-urls.md',
        title: 'Share and upload single objects with signed URLs',
        summary:
          'Signed download and upload URLs from the CLI or API: write-once, key reservation and limits.',
      },
      {
        slug: 'object-storage-upload-routes',
        guideOf: 'object-storage',
        source: 'docs/object-storage-upload-routes.md',
        title: "Accept uploads on your app's hostname with upload routes",
        summary:
          'POST files to /uploads/<name> with an API key, without waking your app; retries and receipts.',
      },
      {
        slug: 'object-storage-multipart-uploads',
        guideOf: 'object-storage',
        source: 'docs/object-storage-multipart-uploads.md',
        title: 'Upload large objects with the multipart API',
        summary:
          'Start a session, sign and send parts, complete, resume or abort, with optional SHA-256 checks.',
      },
      {
        slug: 'object-storage-cli-transfers',
        guideOf: 'object-storage',
        source: 'docs/object-storage-cli-transfers.md',
        title: 'Upload and download large files with the Gregale CLI',
        summary:
          'Parallel and resumable uploads and downloads, checksums, conditional writes and purge.',
      },
      {
        slug: 'object-storage-sync',
        guideOf: 'object-storage',
        source: 'docs/object-storage-sync.md',
        title: 'Sync a local directory to a bucket',
        summary:
          'Plan, review and apply a directory upload with gregale bucket sync, then resume if interrupted.',
      },
      {
        slug: 'object-storage-upload-triggers',
        guideOf: 'object-storage',
        source: 'docs/object-storage-upload-triggers.md',
        title: 'Run code when a file is uploaded to a bucket',
        summary:
          'Bucket triggers in gregale.yaml: the event your app receives and how to handle repeats.',
      },
      {
        slug: 'object-storage-public-buckets',
        guideOf: 'object-storage',
        source: 'docs/object-storage-public-buckets.md',
        title: 'Serve static files from a public bucket',
        summary:
          "Mount a bucket on your app's hostname: caching, cache busting, rate limits and security.",
      },
      {
        slug: 'object-storage-copy-objects',
        guideOf: 'object-storage',
        source: 'docs/object-storage-copy-objects.md',
        title: 'Copy objects between buckets',
        summary:
          'CopyObject within a bucket, and copy-source grants to copy from another of your buckets.',
      },
      {
        slug: 'object-storage-troubleshooting',
        guideOf: 'object-storage',
        source: 'docs/object-storage-troubleshooting.md',
        title: 'Fix common object storage errors',
        summary:
          'SignatureDoesNotMatch, SlowDown, NotImplemented, CORS, 409 and 402 errors, and their fixes.',
      },
      // `object-storage` came back once upstream cut its operator half and
      // shipped it to every customer (poyrazK/faas#7815, general availability
      // 2026-11-22).
    ],
  },
  {
    title: 'Background work and workflows',
    blurb: 'Jobs, crons, events, webhooks, realtime and durable workflows.',
    entries: [
      {
        slug: 'jobs',
        source: 'docs/jobs.md',
        title: 'Run jobs',
        summary: 'Run-to-completion tasks from an OCI image, on demand or on a schedule.',
      },
      {
        slug: 'image-runs',
        guideOf: 'jobs',
        source: 'docs/image-runs.md',
        title: 'Image runs',
        summary:
          'Run an OCI image once in a fresh microVM, interactively or to completion (preview).',
      },
      {
        slug: 'executions',
        guideOf: 'jobs',
        source: 'docs/executions.md',
        title: 'Disposable isolated runs',
        summary:
          'Run Node.js or Python source once in a fresh microVM with no network and fixed limits (beta).',
      },
      {
        slug: 'crons',
        source: 'docs/crons.md',
        title: 'Schedule crons',
        summary: 'Call a path on your app on a schedule, waking it when needed.',
      },
      {
        slug: 'event-driven',
        source: 'docs/event-driven.md',
        title: 'Event-driven workloads',
        summary: 'Async invokes, workflows, delayed tasks and deployment webhooks.',
      },
      {
        slug: 'async-invocations',
        guideOf: 'event-driven',
        source: 'docs/async-invocations.md',
        title: 'Run a request in the background (async invocations)',
        summary:
          'Start an async invocation, read its result, and set retries, deadlines and success or failure webhooks.',
      },
      {
        slug: 'delayed-tasks',
        guideOf: 'event-driven',
        source: 'docs/delayed-tasks.md',
        title: 'Run a request later (delayed tasks)',
        summary:
          'Schedule one request to your app up to 365 days ahead, with retries, cancellation and per-plan limits.',
      },
      {
        slug: 'webhooks',
        guideOf: 'event-driven',
        source: 'docs/webhooks.md',
        title: 'Send app events to your own URL (outbound webhooks)',
        summary:
          'Subscribe a URL to deploy, rollout and app events, verify signatures, and read or retry deliveries.',
      },
      {
        slug: 'account-release-webhooks',
        guideOf: 'event-driven',
        source: 'docs/account-release-webhooks.md',
        title: 'Account release webhooks',
        summary:
          'One signed receiver for deployment and rollout events from every app in your account.',
      },
      {
        slug: 'webhook-receiver-verification',
        guideOf: 'event-driven',
        source: 'docs/webhook-receiver-verification.md',
        title: 'Verify outbound Gregale webhooks',
        summary:
          'Check webhook signatures with the Go, Node.js and Python SDKs, rotate secrets and deduplicate deliveries.',
      },
      {
        slug: 'events',
        source: 'docs/events.md',
        title: 'Events and subscriptions',
        summary:
          'Publish events, check them against a schema, subscribe apps and workflows, and replay past events (beta).',
      },
      {
        slug: 'broker-triggers',
        source: 'docs/broker-triggers.md',
        title: 'Consume Kafka, NATS or Redis Streams (broker triggers)',
        summary:
          'Run your app on records from a broker you run: delivery guarantees, retries, ordering and scaling (beta).',
      },
      {
        slug: 'dead-letters',
        source: 'docs/dead-letters.md',
        title: 'Inspect and replay dead letters',
        summary:
          'Find work that failed on every attempt, fix the cause, then replay or purge it (beta).',
      },
      {
        slug: 'inbound-webhooks',
        source: 'docs/inbound-webhooks.md',
        title: 'Receive webhooks',
        summary: 'Accept provider webhooks while the app is parked; verified, queued and retried.',
      },
      {
        slug: 'realtime',
        source: 'docs/realtime.md',
        title: 'Managed realtime',
        summary: 'Push messages to web and mobile clients over WebSocket or Server-Sent Events.',
      },
      {
        slug: 'code-workflows',
        source: 'docs/code-workflows.md',
        title: 'Code-first workflows',
        summary: 'Durable workflows written as ordinary async functions.',
      },
      {
        slug: 'code-workflows-agents',
        guideOf: 'code-workflows',
        source: 'docs/code-workflows-agents.md',
        title: 'Run an AI agent in a durable workflow',
        summary:
          'Run runAgent in a durable workflow with approval tools, turn and cost budgets, sandbox commands and workspaces.',
      },
      {
        slug: 'code-workflows-agent-sessions',
        guideOf: 'code-workflows',
        source: 'docs/code-workflows-agent-sessions.md',
        title: 'Keep an AI agent session across workflow runs',
        summary:
          'Keep an agent session across workflow runs, stream draft text, approve tool calls and review saved Git patches.',
      },
      {
        slug: 'stored-workflows',
        source: 'docs/stored-workflow-authoring.md',
        title: 'Build stored workflows',
        summary:
          'Steps against an app with a manual, scheduled or event start, retries and run history.',
      },
      {
        slug: 'stored-workflows-dashboard',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-dashboard.md',
        title: 'Build a stored workflow in the dashboard',
        summary:
          'Pick a starter, simulate with sample data, publish and run a stored workflow from the app page.',
      },
      {
        slug: 'stored-workflows-templates',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-templates.md',
        title: 'Start a stored workflow from a template',
        summary:
          'Write a starter workflow locally with sample data and mocks, and simulate it against your app.',
      },
      {
        slug: 'stored-workflows-cli',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-cli.md',
        title: 'Write and publish stored workflows with the CLI',
        summary:
          'Validate, save and publish drafts, export definitions, pause starts and delete workflows.',
      },
      {
        slug: 'stored-workflows-schedules',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-schedules.md',
        title: 'Schedule a stored workflow and preview its runs',
        summary:
          'Set a cron schedule and timezone, preview start times and catch-up, then turn it on.',
      },
      {
        slug: 'stored-workflows-webhooks',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-webhooks.md',
        title: 'Start a stored workflow from a webhook or an event',
        summary:
          'Bind a Stripe or signed webhook endpoint to a workflow, or start one on a platform event.',
      },
      {
        slug: 'stored-workflows-conditions',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-conditions.md',
        title: 'Run stored workflow steps only when a condition matches',
        summary: 'Add when conditions to steps and join the branches back into one continuation.',
      },
      {
        slug: 'stored-workflows-for-each',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-for-each.md',
        title: 'Run a stored workflow action for each item in a list',
        summary:
          'Apply one action to every item of an array, in parallel, and handle item failures.',
      },
      {
        slug: 'stored-workflows-revisions',
        guideOf: 'stored-workflows',
        source: 'docs/stored-workflows-revisions.md',
        title: 'Review and restore stored workflow revisions',
        summary: 'List published revisions, read one, and restore it as a new draft.',
      },
      {
        slug: 'stored-workflows-testing',
        source: 'docs/stored-workflow-testing.md',
        title: 'Test stored workflows',
        summary: 'Test cases, verification suites, baselines, simulation and publishing checks.',
      },
      {
        slug: 'stored-workflows-test-cases',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-test-cases.md',
        title: 'Save and run stored workflow test cases',
        summary:
          'Save cases with input, mocks and step assertions, and rerun them against the draft.',
      },
      {
        slug: 'stored-workflows-live-verification',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-live-verification.md',
        title: 'Verify a stored workflow against real handlers',
        summary: 'Run a saved case as a real run of the published workflow and check its result.',
      },
      {
        slug: 'stored-workflows-verify-from-ci',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-verify-from-ci.md',
        title: 'Verify a deployed stored workflow from CI',
        summary: 'Start, wait for and resume live verification runs and suites from a CI job.',
      },
      {
        slug: 'stored-workflows-live-suites',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-live-suites.md',
        title: 'Run and compare live verification suites',
        summary: 'Run saved cases as a suite from the dashboard and compare two deployments.',
      },
      {
        slug: 'stored-workflows-ci-gate',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-ci-gate.md',
        title: 'Gate CI on stored workflow suite evidence',
        summary: 'Fail CI on failed or regressed cases, with required cases and an age limit.',
      },
      {
        slug: 'stored-workflows-baselines',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-baselines.md',
        title: 'Promote, use and retire named baselines',
        summary:
          'Name the suite a release track gates against, and retire names you no longer use.',
      },
      {
        slug: 'stored-workflows-simulate',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-simulate.md',
        title: 'Simulate a stored workflow with sample data and mocks',
        summary: 'Trace a definition with sample input, mocked outcomes, retries and loop items.',
      },
      {
        slug: 'stored-workflows-scenarios',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-scenarios.md',
        title: 'Check stored workflow scenarios from the CLI',
        summary:
          'Check a scenario suite in CI and attach it to publish, with loop item assertions.',
      },
      {
        slug: 'stored-workflows-coverage',
        guideOf: 'stored-workflows-testing',
        source: 'docs/stored-workflows-coverage.md',
        title: 'Find and require scenario coverage',
        summary: 'Read coverage hints, generate starters, and require checks before publishing.',
      },
      {
        slug: 'stored-workflows-operations',
        source: 'docs/stored-workflow-operations.md',
        title: 'Run and monitor stored workflows',
        summary: 'Find and cancel runs, health, alerts and automatic pausing.',
      },
      {
        slug: 'stored-workflows-recovery',
        source: 'docs/stored-workflow-recovery.md',
        title: 'Recover stored workflow runs',
        summary: 'Resume failed runs, replay missed starts, and recovery plans and policies.',
      },
      {
        slug: 'stored-workflows-diagnose-run',
        guideOf: 'stored-workflows-recovery',
        source: 'docs/stored-workflows-diagnose-run.md',
        title: 'Diagnose a failed stored workflow run',
        summary: 'Find failed runs, read why a run stopped and check whether it can be resumed.',
      },
      {
        slug: 'stored-workflows-resume-run',
        guideOf: 'stored-workflows-recovery',
        source: 'docs/stored-workflows-resume-run.md',
        title: 'Resume or cancel a failed stored workflow run',
        summary: 'Resume a failed run from the dashboard, CLI or API, and what a resume keeps.',
      },
      {
        slug: 'stored-workflows-missed-schedules',
        guideOf: 'stored-workflows-recovery',
        source: 'docs/stored-workflows-missed-schedules.md',
        title: 'Recover missed and skipped scheduled starts',
        summary: 'Catch up the latest missed start after downtime, or replay a skipped one.',
      },
      {
        slug: 'stored-workflows-outage-recovery',
        guideOf: 'stored-workflows-recovery',
        source: 'docs/stored-workflows-outage-recovery.md',
        title: 'Recover many failed stored workflow runs after an outage',
        summary: 'Review failed runs in one report, then resume a chosen batch or a saved plan.',
      },
      {
        slug: 'stored-workflows-failure-alerts',
        guideOf: 'stored-workflows-recovery',
        source: 'docs/stored-workflows-failure-alerts.md',
        title: 'Get alerted when stored workflows fail or back up',
        summary: 'Turn on the failure and backlog alert presets, or alert on workflow metrics.',
      },
    ],
  },
  {
    title: 'Connect services',
    blurb: 'Outbound traffic, calls between your apps, and the bindings that connect them.',
    entries: [
      {
        slug: 'networking',
        source: 'docs/networking.md',
        title: 'Networking',
        summary: 'Outbound rules, WebSockets, gRPC, internal services and service bindings.',
      },
      {
        slug: 'session-affinity',
        guideOf: 'networking',
        source: 'docs/session-affinity.md',
        title: 'Keep a client on one instance (session affinity)',
        summary:
          'Send each client back to the instance that served it first, and see when it moves to another one.',
      },
      {
        slug: 'outbound-integrations',
        source: 'docs/outbound-integrations.md',
        title: 'Outbound integrations',
        summary:
          "Call a third-party API through Gregale's relay without putting its key in your app.",
      },
      {
        slug: 'ai-gateway',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway.md',
        title: 'AI gateway',
        summary:
          'Call LLM providers through Gregale with your provider SDK: held keys, token and cost caps, routes and usage.',
      },
      {
        slug: 'ai-gateway-guardrails',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-guardrails.md',
        title: 'AI guardrails, content policy and moderation',
        summary:
          'Limit each app’s models and output, redact or block personal data and secrets, and moderate requests and answers.',
      },
      {
        slug: 'ai-gateway-customer-spend',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-customer-spend.md',
        title: 'Track and cap AI spend per customer',
        summary:
          'Count AI calls against the customer they serve, cap each customer’s daily tokens and cost, and bill the spend on.',
      },
      {
        slug: 'ai-gateway-managed-prompts',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-managed-prompts.md',
        title: 'Managed prompts',
        summary:
          'Version prompts on Gregale, call them by name, and canary, evaluate or roll back a prompt without a deploy.',
      },
      {
        slug: 'ai-gateway-model-canaries',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-model-canaries.md',
        title: 'Model canaries, evaluations and replay',
        summary:
          'Replay real calls on a new model, judge the answers, canary it on a share of calls, and roll back a worse release.',
      },
      {
        slug: 'ai-gateway-usage-quality',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-usage-quality.md',
        title: 'Tags, traces and quality',
        summary:
          'Break AI cost down by your own tags, follow an agent’s calls as one trace, and see when answer quality drops.',
      },
      {
        slug: 'ai-gateway-caching',
        guideOf: 'outbound-integrations',
        source: 'docs/ai-gateway-caching.md',
        title: 'Cache AI responses',
        summary:
          'Answer repeated AI calls from the gateway’s response cache instead of paying the provider again.',
      },
      {
        slug: 'internal-services',
        source: 'docs/internal-services.md',
        title: 'Internal services',
        summary: 'Call other apps by name, set deadlines and call scopes, and verify the caller.',
      },
      {
        slug: 'internal-services-without-compose',
        guideOf: 'internal-services',
        source: 'docs/internal-services-without-compose.md',
        title: 'Call another app without Compose',
        summary:
          'Declare the apps an app calls, get their URLs injected, and choose a caller policy.',
      },
      {
        slug: 'internal-services-deadlines-retries',
        guideOf: 'internal-services',
        source: 'docs/internal-services-deadlines-retries.md',
        title: 'Set a timeout and retries on calls between services',
        summary: 'Give each dependency a timeout and retry policy that the service proxy enforces.',
      },
      {
        slug: 'internal-services-allowed-callers',
        guideOf: 'internal-services',
        source: 'docs/internal-services-allowed-callers.md',
        title: 'Let only some apps call a service',
        summary: 'Allow only some callers, and limit each one to methods and path prefixes.',
      },
      {
        slug: 'internal-services-parked-targets',
        guideOf: 'internal-services',
        source: 'docs/internal-services-parked-targets.md',
        title: 'Call a service that has scaled to zero',
        summary: 'How a call wakes a parked service, and how to set timeouts for it.',
      },
      {
        slug: 'service-bindings',
        source: 'docs/service-bindings.md',
        title: 'Service bindings',
        summary: 'The binding inventory, readiness checks in CI, canaries and release enforcement.',
      },
      {
        slug: 'service-bindings-inventory',
        guideOf: 'service-bindings',
        source: 'docs/service-bindings-inventory.md',
        title: 'See every binding an app has',
        summary:
          'List the services, databases and buckets an app is bound to, and read their states.',
      },
      {
        slug: 'service-bindings-verify-connection',
        guideOf: 'service-bindings',
        source: 'docs/service-bindings-verify-connection.md',
        title: 'Test that an app can reach its bindings',
        summary: 'Probe a service, database or bucket binding from inside the live deployment.',
      },
      {
        slug: 'service-bindings-ci-check',
        guideOf: 'service-bindings',
        source: 'docs/service-bindings-ci-check.md',
        title: "Check an app's bindings in CI",
        summary: 'Turn binding results into a pass or fail, with exit codes and blocker codes.',
      },
      {
        slug: 'service-bindings-before-promote',
        guideOf: 'service-bindings',
        source: 'docs/service-bindings-before-promote.md',
        title: 'Verify bindings before a release takes traffic',
        summary: 'Check a staged release, then promote it only if its bindings still pass.',
      },
    ],
  },
  {
    title: 'Configure',
    blurb: 'What an app is given, and where it may reach.',
    entries: [
      {
        slug: 'env',
        source: 'docs/env.md',
        title: 'Set environment variables',
        summary:
          'Non-secret configuration, its precedence, history, rollback, and the config guard.',
      },
      {
        slug: 'secrets',
        source: 'docs/secrets.md',
        title: 'Manage secrets',
        summary: 'Set, rotate and hot-reload secrets without restarting the app.',
      },
      {
        slug: 'secrets-set',
        guideOf: 'secrets',
        source: 'docs/secrets-set.md',
        title: 'Add, change and remove secrets for an app',
        summary:
          'Set sealed or plain keys, keep values out of shell history, apply a change now and remove keys.',
      },
      {
        slug: 'secrets-rotate',
        guideOf: 'secrets',
        source: 'docs/secrets-rotate.md',
        title: 'Rotate a secret and undo a bad rotation',
        summary:
          'Rotate a key with a rolling restart, undo it within 30 days and destroy old values after a leak.',
      },
      {
        slug: 'secrets-rotation-reminders',
        guideOf: 'secrets',
        source: 'docs/secrets-rotation-reminders.md',
        title: 'Get reminded when a secret is due for rotation',
        summary:
          'Set rotation intervals per key or as a default, see overdue keys and fail a CI job on them.',
      },
      {
        slug: 'secrets-import',
        guideOf: 'secrets',
        source: 'docs/secrets-import.md',
        title: 'Import secrets from Doppler, 1Password, AWS Secrets Manager or Vault',
        summary:
          "Preview and import another secret manager's keys with the provider's own CLI, without a plaintext file.",
      },
      {
        slug: 'secret-groups',
        guideOf: 'secrets',
        source: 'docs/secret-groups.md',
        title: 'Share one secret across several apps',
        summary:
          'Keep a credential once in a secret group, link it into apps and rotate it everywhere at once.',
      },
      {
        slug: 'secrets-build-only',
        guideOf: 'secrets',
        source: 'docs/secrets-build-only.md',
        title: 'Keep build-only tokens out of the running app',
        summary:
          'Mark NPM_TOKEN and similar keys build-only and mount them in a Dockerfile build with build.secrets.',
      },
      {
        slug: 'secrets-delivery',
        guideOf: 'secrets',
        source: 'docs/secrets-delivery.md',
        title: 'Check that a new secret value reached your app',
        summary:
          'See when a change reaches running instances, read pending, delivered and failed, and wait for it.',
      },
      {
        slug: 'secrets-ci-check',
        guideOf: 'secrets',
        source: 'docs/secrets-ci-check.md',
        title: 'Fail CI when a required secret is missing',
        summary:
          'Declare required key names, check them after a deploy and fail on keys overdue for rotation.',
      },
      {
        slug: 'secrets-run-locally',
        guideOf: 'secrets',
        source: 'docs/secrets-run-locally.md',
        title: "Run a command locally with an app's secrets",
        summary:
          "Run a dev server or shell with a non-production environment's values, without a .env file.",
      },
      {
        slug: 'auth',
        source: 'docs/auth.md',
        title: 'Authentication',
        summary: 'CLI login, scoped tokens for CI, MFA and OIDC token exchange.',
      },
      {
        slug: 'api-keys',
        guideOf: 'auth',
        source: 'docs/api-keys.md',
        title: 'Create, scope and rotate API keys',
        summary:
          'Create a key with the narrowest scope, see when it expires, revoke it and rotate it with a grace window.',
      },
      {
        slug: 'app-access-control',
        guideOf: 'auth',
        source: 'docs/app-access-control.md',
        title: 'Make an app private: API key, password or IP allowlist',
        summary:
          'Require a Gregale API key, a basic-auth password or an IP allowlist before requests reach the app.',
      },
      {
        slug: 'build',
        source: 'docs/build.md',
        title: 'Builds and framework detection',
        summary:
          'How a framework is detected and built, how to override it, and how to read a failure.',
      },
      {
        slug: 'deploy-overrides',
        source: 'docs/deploy-overrides.md',
        title: 'Deployment overrides',
        summary: 'Pin the start command, port, health path, and readiness probe in gregale.yaml.',
      },
      {
        slug: 'registry-credentials',
        source: 'docs/registry-credentials.md',
        title: 'Pull from a private registry',
        summary: 'Store write-only credentials so private OCI images can be pulled at deploy time.',
      },
      {
        slug: 'static-egress-ip',
        source: 'docs/static-egress-ip.md',
        title: 'Get a static egress IP',
        summary: 'Reserve a fixed outbound address an upstream service can allowlist.',
      },
      {
        slug: 'edge-rules',
        source: 'docs/edge-rules.md',
        title: 'Edge rules',
        summary: 'Redirects, headers, rate limits, IP and geo rules at the edge.',
      },
      {
        slug: 'edge-redirects',
        guideOf: 'edge-rules',
        source: 'docs/edge-redirects.md',
        title: 'Redirect URLs or a whole domain at the edge',
        summary:
          'Redirect one path or move a whole domain with a 301 or 308 that keeps the path, answered at the edge without waking your app.',
      },
      {
        slug: 'edge-rewrites',
        guideOf: 'edge-rules',
        source: 'docs/edge-rewrites.md',
        title: 'Rewrite paths or serve them from another app',
        summary:
          'Strip or replace a path prefix, or serve a path from another of your apps, while the client keeps its original URL.',
      },
      {
        slug: 'edge-cors',
        guideOf: 'edge-rules',
        source: 'docs/edge-cors.md',
        title: 'Add CORS headers to an API without changing code',
        summary:
          'Allow frontend origins, answer preflights at the edge and send credentials safely, with the origin patterns that are refused.',
      },
      {
        slug: 'edge-jwt',
        guideOf: 'edge-rules',
        source: 'docs/edge-jwt.md',
        title: 'Require a valid JWT before requests reach your API',
        summary:
          "Check bearer tokens against your identity provider's JWKS at the edge, read the verified subject in your app, and leave public paths open.",
      },
      {
        slug: 'edge-ip-rules',
        guideOf: 'edge-rules',
        source: 'docs/edge-ip-rules.md',
        title: 'Allow or block IP addresses',
        summary:
          'Keep an admin area to your office, block an abusive range for a limited time, and keep addresses in a reusable list.',
      },
      {
        slug: 'edge-geo-blocking',
        guideOf: 'edge-rules',
        source: 'docs/edge-geo-blocking.md',
        title: 'Block or allow countries',
        summary:
          'Refuse or allow clients by country at the edge, and see how addresses with no known country are handled.',
      },
      {
        slug: 'edge-rate-limits',
        guideOf: 'edge-rules',
        source: 'docs/edge-rate-limits.md',
        title: 'Rate limit an API without changing code',
        summary:
          'Limit requests per client IP, API key or token subject at the edge, start from suggestions, and see the limits for each plan.',
      },
      {
        slug: 'edge-request-validation',
        guideOf: 'edge-rules',
        source: 'docs/edge-request-validation.md',
        title: 'Validate request bodies with JSON Schema at the edge',
        summary:
          'Check bodies, path, query and header values against JSON Schema, choose block, observe or warn, and cap request body size.',
      },
      {
        slug: 'edge-maintenance',
        guideOf: 'edge-rules',
        source: 'docs/edge-maintenance.md',
        title: 'Show a maintenance response for part of an app',
        summary:
          'Answer one area with 503 and a message, end it on a schedule, keep access for your team, or take the whole app offline.',
      },
      {
        slug: 'edge-rule-testing',
        guideOf: 'edge-rules',
        source: 'docs/edge-rule-testing.md',
        title: 'Test edge rules safely and roll them back',
        summary:
          'Trace a request before changing anything, start rules in log mode, watch what they refuse, and restore an earlier version.',
      },
      {
        slug: 'cache',
        source: 'docs/cache.md',
        title: 'Cache responses',
        summary: 'Cache public GET and HEAD responses at the edge, and purge them.',
      },
      {
        slug: 'cache-create-rule',
        guideOf: 'cache',
        source: 'docs/cache-create-rule.md',
        title: 'Cache a public API route at the edge',
        summary: 'Create a cache rule, choose freshness and stale windows, and test it.',
      },
      {
        slug: 'cache-keep-app-parked',
        guideOf: 'cache',
        source: 'docs/cache-keep-app-parked.md',
        title: 'Serve cached responses without waking a parked app',
        summary: 'Refresh only while the app runs, and see which cache misses still wake it.',
      },
      {
        slug: 'cache-inspect-without-waking',
        guideOf: 'cache',
        source: 'docs/cache-inspect-without-waking.md',
        title: 'Inspect the cache without waking your app',
        summary: 'Check freshness and content versions on every gateway from cache metadata.',
      },
      {
        slug: 'cache-refresh-on-publish',
        guideOf: 'cache',
        source: 'docs/cache-refresh-on-publish.md',
        title: 'Refresh cached routes after you publish content',
        summary: 'Replace up to five cached routes together, verify the version, and undo.',
      },
      {
        slug: 'cache-ci',
        guideOf: 'cache',
        source: 'docs/cache-ci.md',
        title: 'Refresh and verify the cache from CI',
        summary:
          'Refresh cached routes from a pipeline, wait for gateways, and verify the release.',
      },
      {
        slug: 'cache-after-deploy',
        guideOf: 'cache',
        source: 'docs/cache-after-deploy.md',
        title: 'Refresh the cache after a production deploy or rollback',
        summary: 'Save a production cache plan that refreshes routes at every cutover.',
      },
      {
        slug: 'cache-before-promote',
        guideOf: 'cache',
        source: 'docs/cache-before-promote.md',
        title: 'Prepare the cache before you promote a release',
        summary:
          'Check and stage cached responses before a promotion, canary or scheduled cutover.',
      },
      {
        slug: 'cache-purge',
        guideOf: 'cache',
        source: 'docs/cache-purge.md',
        title: 'Purge cached responses',
        summary: 'Purge an app, a path or a tag, and check that every gateway applied it.',
      },
      {
        slug: 'companions',
        source: 'docs/companions.md',
        title: 'Application companions',
        summary:
          'Run a collector, proxy, or other helper alongside an app, with probes and dependencies.',
      },
    ],
  },
  {
    title: 'Observe',
    blurb: 'What the platform can tell you about a request.',
    entries: [
      {
        slug: 'logs',
        source: 'docs/logs.md',
        title: 'Read logs',
        summary:
          'Live tail, archived logs of parked instances, retention by plan, filters and log drains.',
      },
      {
        slug: 'logs-drains',
        guideOf: 'logs',
        source: 'docs/logs-drains.md',
        title: 'Send logs to another service',
        summary:
          'Forward runtime logs as JSON or OTLP, check a drain’s health, and see how it retries and what each plan allows.',
      },
      {
        slug: 'tracing',
        source: 'docs/tracing.md',
        title: 'Trace requests',
        summary:
          'One-setting OpenTelemetry tracing to see slow or failing dependencies per request.',
      },
      {
        slug: 'debug-status',
        source: 'docs/debug-status.md',
        title: 'Check an app and explain a rollback',
        summary: 'One health verdict and the reason for a rollback.',
      },
      {
        slug: 'debug-capture',
        guideOf: 'debug-status',
        source: 'docs/debug-capture.md',
        title: 'Capture an incident with a debug bundle',
        summary:
          'Save the evidence for a failing route, a slowdown or a cold start before you change anything.',
      },
      {
        slug: 'debug-evidence',
        guideOf: 'debug-status',
        source: 'docs/debug-evidence.md',
        title: 'Open the evidence behind an incident',
        summary:
          'Where to look first in a saved incident, its retained requests and the release changes.',
      },
      {
        slug: 'debug-verify',
        guideOf: 'debug-status',
        source: 'docs/debug-verify.md',
        title: 'Verify that a fix recovered an incident',
        summary:
          'Check a fix against the saved baseline, with verdicts, exit codes and waits for new traffic.',
      },
      {
        slug: 'debug-follow-ups',
        guideOf: 'debug-status',
        source: 'docs/debug-follow-ups.md',
        title: 'Write an incident handoff with notes and follow-ups',
        summary:
          'Hand an incident to the next person with notes, follow-ups and the verification timeline.',
      },
      {
        slug: 'debug-incidents',
        guideOf: 'debug-status',
        source: 'docs/debug-incidents.md',
        title: 'Find saved incidents and hand off a shift',
        summary:
          'Search saved incidents offline, pick up the ones that are due and list open follow-ups.',
      },
      {
        slug: 'debug-archives',
        guideOf: 'debug-status',
        source: 'docs/debug-archives.md',
        title: 'Export, import and merge incident archives',
        summary:
          'Move an incident between people and machines as one archive file, then merge it back.',
      },
      {
        slug: 'debug-regressions',
        guideOf: 'debug-status',
        source: 'docs/debug-regressions.md',
        title: 'Find routes that got slower or started failing after a deploy',
        summary: 'Route regressions after a deploy, how to triage them, and why an app stays up.',
      },
      {
        slug: 'route-regression-webhooks',
        guideOf: 'debug-status',
        source: 'docs/route-regression-webhooks.md',
        title: 'Route regression webhooks',
        summary: 'Get a signed webhook when a route regresses after a deploy.',
      },
      {
        slug: 'issues',
        source: 'docs/issues.md',
        title: 'Gregale Issues',
        summary: 'Failures grouped by release, with customer impact and alerts.',
      },
      {
        slug: 'issues-reference',
        guideOf: 'issues',
        source: 'docs/issues-reference.md',
        title: 'Gregale Issues reference',
        summary:
          'Every Issues setting: exception reporting, OpenTelemetry, triage, notifications, limits and privacy.',
      },
      {
        slug: 'issues-report-exceptions',
        guideOf: 'issues',
        source: 'docs/issues-report-exceptions.md',
        title: 'Report exceptions to Gregale Issues',
        summary: 'Send exceptions from Node, Python or Go, the REST API or OpenTelemetry.',
      },
      {
        slug: 'issues-source-maps',
        guideOf: 'issues',
        source: 'docs/issues-source-maps.md',
        title: 'Show original source in Node stack traces',
        summary: 'Map minified Node frames back to source with source maps.',
      },
      {
        slug: 'issues-grouping',
        guideOf: 'issues',
        source: 'docs/issues-grouping.md',
        title: 'Control how errors group into issues',
        summary: 'Grouping strategies, error codes, and merging or splitting issues.',
      },
      {
        slug: 'issues-alerts',
        guideOf: 'issues',
        source: 'docs/issues-alerts.md',
        title: 'Get alerted on new issues, regressions and error spikes',
        summary: 'Webhooks, frequency rules, customer-impact and compound alerts.',
      },
      {
        slug: 'issues-ownership',
        guideOf: 'issues',
        source: 'docs/issues-ownership.md',
        title: 'Route issues to owners and share triage views',
        summary: 'Ownership rules, teams, CODEOWNERS import, saved views and bulk triage.',
      },
      {
        slug: 'alerts',
        source: 'docs/alerts.md',
        title: 'Set up alerts',
        summary: 'Alert presets, notification channels and anomaly rules.',
      },
      {
        slug: 'alerts-presets',
        guideOf: 'alerts',
        source: 'docs/alerts-presets.md',
        title: 'Turn on an alert with a preset',
        summary:
          'Enable a ready-made alert rule, send it to a channel or webhook, and tune its threshold and cool-down.',
      },
      {
        slug: 'alerts-channels',
        guideOf: 'alerts',
        source: 'docs/alerts-channels.md',
        title: 'Send alerts to Slack, PagerDuty or email',
        summary:
          'Add a notification channel, test it, point rules at it and replace a leaked URL or key in place.',
      },
      {
        slug: 'alerts-webhooks',
        guideOf: 'alerts',
        source: 'docs/alerts-webhooks.md',
        title: 'Verify and handle alert webhooks',
        summary:
          'Check the HMAC signature, deduplicate by delivery ID, answer fast and opt in to recovery events.',
      },
      {
        slug: 'alerts-out-of-memory',
        guideOf: 'alerts',
        source: 'docs/alerts-out-of-memory.md',
        title: 'Get alerted when your app runs out of memory',
        summary:
          'Alert on out-of-memory kills, then see peak memory and what to change with gregale debug status.',
      },
      {
        slug: 'alerts-boot-failures',
        guideOf: 'alerts',
        source: 'docs/alerts-boot-failures.md',
        title: 'Get alerted when your app fails to start',
        summary:
          'Catch an app that crashes on start with the boot_failing preset or your own threshold.',
      },
      {
        slug: 'alerts-job-cron-failures',
        guideOf: 'alerts',
        source: 'docs/alerts-job-cron-failures.md',
        title: 'Get alerted when a job or cron fails',
        summary:
          'Alert on failed job runs and failed cron runs, for every job or cron or just one.',
      },
      {
        slug: 'alerts-ai-budget',
        guideOf: 'alerts',
        source: 'docs/alerts-ai-budget.md',
        title: 'Get alerted when an AI budget is nearly spent',
        summary: 'Send AI gateway budget crossings at 80% and 100% to email, Slack or PagerDuty.',
      },
      {
        slug: 'synthetic-checks',
        source: 'docs/synthetic-checks.md',
        title: 'Run synthetic checks',
        summary:
          'Probe a path on a schedule from outside, track uptime and latency, alert on failure.',
      },
    ],
  },
  {
    title: 'CLI',
    blurb: 'Everyday use of the gregale CLI, by task.',
    entries: [
      {
        slug: 'cli',
        source: 'docs/cli-setup.md',
        title: 'CLI guide',
        summary:
          'Interactive flows, saved log views, Job and workflow recovery, and shell completion.',
      },
      {
        slug: 'cli-command-tree',
        source: 'docs/cli-command-tree.md',
        title: 'CLI command tree',
        summary:
          'How every gregale command is named (noun, subnoun, verb) and the older names that still work.',
      },
      {
        slug: 'cli-inspect',
        source: 'docs/cli-inspect.md',
        title: 'Deployments, settings and health',
        summary: 'Inspect deployments, read settings receipts, and check health in scripts.',
      },
      {
        slug: 'cli-context',
        source: 'docs/cli-context.md',
        title: 'Linked targets and saved runs',
        summary: 'Which app and environment a command uses, presets, and saved run records.',
      },
      {
        slug: 'secrets-reload',
        source: 'docs/secrets-reload.md',
        title: 'Reload secrets without a restart',
        summary:
          'Opt in with an image label so a running process adopts a rotated value and acknowledges it.',
      },
      {
        slug: 'cli-secrets',
        source: 'docs/cli-secrets.md',
        title: 'Secrets and required configuration',
        summary: 'Set, remove and watch secrets; declare and check required names.',
      },
      {
        slug: 'cli-logs',
        source: 'docs/cli-logs.md',
        title: 'Logs and saved log views',
        summary: 'Filter logs, save and reuse log views, and query archives.',
      },
      {
        slug: 'cli-jobs',
        source: 'docs/cli-jobs.md',
        title: 'Jobs from the CLI',
        summary: 'Submit a Job run, wait for it, and save project-local Job defaults.',
      },
      {
        slug: 'cli-jobs-run',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-run.md',
        title: 'Run a Job and wait for it from the CLI',
        summary:
          'Follow a run, submit and wait in one command, collect results, and fix argument errors.',
      },
      {
        slug: 'cli-jobs-defaults',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-defaults.md',
        title: 'Save project-local Job defaults',
        summary:
          'Save a Job name, tasks, output filters and image waiting, and preview a run first.',
      },
      {
        slug: 'cli-jobs-readiness',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-readiness.md',
        title: 'Check that a Job is ready to run',
        summary:
          'Wait for a Job image, check readiness from a script, and recover from a failed check.',
      },
      {
        slug: 'cli-jobs-inspect',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-inspect.md',
        title: 'Inspect Job runs, tasks and outputs from the CLI',
        summary: 'Read status, tasks, history, attempts and outputs without copying run IDs.',
      },
      {
        slug: 'cli-jobs-failed-logs',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-failed-logs.md',
        title: 'Read failed Job task logs',
        summary: 'Read one task’s logs, or every failed task’s logs at once, and scan the summary.',
      },
      {
        slug: 'cli-jobs-retry',
        guideOf: 'cli-jobs',
        source: 'docs/cli-jobs-retry.md',
        title: 'Retry or replay failed Job tasks from the CLI',
        summary: 'Retry a task or replay a run’s unsuccessful tasks, then collect the outputs.',
      },
      {
        slug: 'cli-jobs-interactive',
        source: 'docs/cli-jobs-interactive.md',
        title: 'Interactive Job commands',
        summary: 'Guided prompts for creating, running, retrying and editing Jobs.',
      },
      {
        slug: 'cli-job-results',
        source: 'docs/cli-job-results.md',
        title: 'Job run results and artifacts',
        summary: 'Read the newest run, find tasks with artifacts, and collect outputs.',
      },
      {
        slug: 'cli-job-results-find',
        guideOf: 'cli-job-results',
        source: 'docs/cli-job-results-find.md',
        title: "Find a Job run's artifacts",
        summary: 'List tasks that produced artifacts, their names and one attempt’s manifest.',
      },
      {
        slug: 'cli-job-results-collect',
        guideOf: 'cli-job-results',
        source: 'docs/cli-job-results-collect.md',
        title: 'Collect Job results as part of a run',
        summary: 'Run or wait, then download selected artifacts with include and exclude filters.',
      },
      {
        slug: 'cli-job-results-download',
        guideOf: 'cli-job-results',
        source: 'docs/cli-job-results-download.md',
        title: 'Download Job artifacts',
        summary:
          'Download a whole run, one task or a single result, preview first and resume failures.',
      },
      {
        slug: 'cli-job-results-check',
        guideOf: 'cli-job-results',
        source: 'docs/cli-job-results-check.md',
        title: 'Check Job runs, tasks and attempts',
        summary:
          'Summarize a run, gate scripts on success and inspect tasks, attempts and failures.',
      },
      {
        slug: 'cli-job-recovery',
        source: 'docs/cli-job-recovery.md',
        title: 'Recover Job runs',
        summary: 'Preview and run retries, replays and cancellations from saved run records.',
      },
      {
        slug: 'cli-job-recovery-preview',
        guideOf: 'cli-job-recovery',
        source: 'docs/cli-job-recovery-preview.md',
        title: 'Preview a Job retry, replay or cancellation',
        summary: 'See what a cancel, single-task retry or replay would do before anything starts.',
      },
      {
        slug: 'cli-job-recovery-unsuccessful',
        guideOf: 'cli-job-recovery',
        source: 'docs/cli-job-recovery-unsuccessful.md',
        title: 'Find unsuccessful Job tasks and their logs',
        summary: 'List unsuccessful tasks, read their logs and complete recovery targets.',
      },
      {
        slug: 'cli-job-recovery-resume',
        guideOf: 'cli-job-recovery',
        source: 'docs/cli-job-recovery-resume.md',
        title: 'Resume a saved Job run',
        summary: 'Rerun a saved Job, resume its latest recorded run and check recovery readiness.',
      },
      {
        slug: 'cli-job-recovery-settings',
        guideOf: 'cli-job-recovery',
        source: 'docs/cli-job-recovery-settings.md',
        title: 'Preview changes to saved CLI settings',
        summary: 'Preview saved Job defaults offline and manage context presets and log views.',
      },
      {
        slug: 'cli-workflows',
        source: 'docs/cli-workflows.md',
        title: 'Workflows from the CLI',
        summary: 'Start, wait for, inspect and recover workflow runs.',
      },
      {
        slug: 'cli-operations',
        source: 'docs/cli-operations.md',
        title: 'Scheduled tasks, alerts and issues',
        summary: 'Scheduled HTTP tasks, alert presets and deliveries, and issue triage.',
      },
    ],
  },
  {
    title: 'Runtimes',
    blurb: 'The managed runtimes, and what each one gives you.',
    entries: [
      {
        slug: 'handler-api',
        source: 'docs/handler-api.md',
        title: 'Handler API',
        summary: 'Everything a Node or Python function handler receives and can return.',
      },
      {
        slug: 'runtime-node',
        source: 'docs/runtimes/node24.md',
        title: 'Node 24',
        summary: 'The Node runtime: entrypoint, build behaviour, and what ships in the image.',
      },
      {
        slug: 'runtime-python',
        source: 'docs/runtimes/python313.md',
        title: 'Python 3.13',
        summary: 'The Python runtime: entrypoint, dependency install, and image contents.',
      },
      {
        slug: 'runtime-go',
        source: 'docs/runtimes/go124.md',
        title: 'Go 1.24',
        summary: 'Go functions, persistent handlers and apps.',
      },
      {
        slug: 'runtime-binary',
        source: 'docs/runtimes/binary.md',
        title: 'Compiled binary',
        summary: 'Rust or other compiled binaries as functions.',
      },
    ],
  },
  {
    title: 'Reference',
    blurb: 'Limits and rules the platform enforces.',
    entries: [
      {
        slug: 'plans',
        source: 'docs/plans.md',
        title: 'Plans and pricing',
        summary: 'Generated platform prices, included compute, and hard plan limits.',
      },
      {
        slug: 'egress-denylist',
        source: 'docs/egress-denylist.md',
        title: 'Blocked outbound destinations',
        summary: 'Destinations outbound traffic cannot reach, and why.',
      },
      {
        slug: 'api-hosting-openapi',
        source: 'docs/api-hosting-openapi.md',
        title: 'OpenAPI hosting',
        summary: 'Preview, compare, and publish an OpenAPI contract for an app.',
      },
      {
        slug: 'faas_openapi_spec',
        source: 'docs/faas_openapi_spec.md',
        title: 'Gregale API specification',
        summary: 'The OpenAPI contract, supported routes, response shapes, and CI guarantees.',
      },
      {
        slug: 'account',
        source: 'docs/account.md',
        title: 'Account and organizations',
        summary:
          'Identity, organizations, members, feature availability, data export, and deletion.',
      },
      {
        slug: 'account-invite-members',
        guideOf: 'account',
        source: 'docs/account-invite-members.md',
        title: 'Invite people to an organization',
        summary: 'Create a team organization, give it seats, and invite people with a role.',
      },
      {
        slug: 'account-member-roles',
        guideOf: 'account',
        source: 'docs/account-member-roles.md',
        title: 'Change roles, remove members and add owners',
        summary: 'Change a role, remove a member, add an owner, transfer ownership or leave.',
      },
      {
        slug: 'account-org-api-keys',
        guideOf: 'account',
        source: 'docs/account-org-api-keys.md',
        title: 'Create API keys for an organization',
        summary:
          'Keys the organization owns, with a narrower role, that keep CI working when people leave.',
      },
      {
        slug: 'account-move-projects',
        guideOf: 'account',
        source: 'docs/account-move-projects.md',
        title: 'Move a project or app to another organization',
        summary: 'Move work between personal and team organizations, or convert an organization.',
      },
      {
        slug: 'account-sign-in-security',
        guideOf: 'account',
        source: 'docs/account-sign-in-security.md',
        title: 'Secure your Gregale sign-in',
        summary: 'Two-factor authentication, sessions, linked sign-ins and security activity.',
      },
      {
        slug: 'account-change-email-password',
        guideOf: 'account',
        source: 'docs/account-change-email-password.md',
        title: 'Change your email or password',
        summary: 'Change your sign-in email, set or reset a password, and what each one signs out.',
      },
      {
        slug: 'account-export-delete',
        guideOf: 'account',
        source: 'docs/account-export-delete.md',
        title: 'Export your data or delete your account',
        summary: 'Download your data, delete the account, and cancel within 30 days.',
      },
      {
        slug: 'billing',
        source: 'docs/billing.md',
        title: 'Billing',
        summary: 'Spend caps, usage costs, budgets and invoice exports.',
      },
      {
        slug: 'billing-change-plan',
        guideOf: 'billing',
        source: 'docs/billing-change-plan.md',
        title: 'Upgrade or downgrade your plan',
        summary:
          'Change plan from the CLI, API or dashboard, handle a declined card or bank confirmation, and see when a downgrade applies.',
      },
      {
        slug: 'billing-cancel',
        guideOf: 'billing',
        source: 'docs/billing-cancel.md',
        title: 'Cancel or keep your subscription',
        summary:
          'Cancel at the end of the billing period, see what is scheduled, and keep the subscription before it ends.',
      },
      {
        slug: 'billing-failed-payment',
        guideOf: 'billing',
        source: 'docs/billing-failed-payment.md',
        title: 'What happens when a payment fails',
        summary:
          'Apps keep running while deploys wait, how to pay the balance, and what changes if it stays unpaid for seven days.',
      },
      {
        slug: 'billing-email',
        guideOf: 'billing',
        source: 'docs/billing-email.md',
        title: 'Change the email that gets your invoices',
        summary:
          "Set an organization's billing email, fix billing_email_in_use and billing_contact_member, and see what moves when your sign-in email changes.",
      },
      {
        slug: 'billing-invoices',
        guideOf: 'billing',
        source: 'docs/billing-invoices.md',
        title: 'Download invoices and update your payment card',
        summary:
          "Open the billing portal, check or replace the card on file, list invoices and see this month's usage before the invoice.",
      },
      {
        slug: 'billing-credits',
        guideOf: 'billing',
        source: 'docs/billing-credits.md',
        title: 'How credit is applied to your bill',
        summary:
          'What Gregale credit covers, when it is taken off a renewal, and when it waits for a later one.',
      },
      {
        slug: 'spend-cap-reached',
        guideOf: 'billing',
        source: 'docs/spend-cap-reached.md',
        title: 'Fix apps stopped at the spend cap (402 admission_refused)',
        summary:
          'Confirm the spend cap stopped your apps, raise it to start again, and see what happens to work that waited.',
      },
      {
        slug: 'egress-allowance-reached',
        guideOf: 'billing',
        source: 'docs/egress-allowance-reached.md',
        title: 'Fix apps parked at the egress allowance',
        summary:
          'Why apps park at the monthly egress allowance, how to get them running again, and what egress overage bills.',
      },
      {
        slug: 'billing-costs-by-team',
        guideOf: 'billing',
        source: 'docs/billing-costs-by-team.md',
        title: 'See which app, project or team member drives your bill',
        summary:
          "Report costs per app, and group an organization's usage by project, the member who created each app, or the member who deployed it.",
      },
      {
        slug: 'billing-focus-export',
        guideOf: 'billing',
        source: 'docs/billing-focus-export.md',
        title: 'Export invoices in FOCUS format for FinOps tools',
        summary:
          "Export a month's invoices as a FOCUS 1.4 dataset, read its metadata, and fill in missing invoice details.",
      },
      {
        slug: 'cost-controls',
        source: 'docs/cost-controls.md',
        title: 'Cost controls',
        summary:
          'Set a spend cap, get budget alerts, stop previews at a limit, and see what each app costs.',
      },
      {
        slug: 'errors',
        source: 'docs/errors.md',
        title: 'Errors',
        summary: 'How errors are shaped, and what to do about the most common ones.',
      },
      {
        slug: 'error-codes',
        source: 'docs/error-codes.md',
        title: 'Error code reference',
        summary:
          'Every error code with its HTTP status, title, hint and the page that explains it.',
      },
      {
        slug: 'sdks',
        source: 'docs/sdks.md',
        title: 'Install the SDKs',
        summary:
          'Install the Node, Python and Go SDKs, authenticate with an API key and make a first request.',
      },
    ],
  },
  {
    title: 'Advanced',
    blurb: 'Specialized features most apps never need.',
    entries: [
      {
        slug: 'binding-verification-runs',
        source: 'docs/binding-verification-runs.md',
        title: 'Binding verification runs',
        summary: 'Durable, resumable verification runs for one app or a whole project.',
      },
      {
        slug: 'service-release-graphs',
        source: 'docs/service-release-graphs.md',
        title: 'Service release graphs',
        summary:
          'Keep callers and services on consistent revisions; qualify, activate and recover graphs.',
      },
      {
        slug: 'queue-pull-leases',
        source: 'docs/queue-pull-leases.md',
        title: 'Pull queue leases',
        summary:
          'Consume queue messages from a worker without an HTTP listener: lease, ack, nack, extend.',
      },
      {
        slug: 'edge-rule-trace',
        source: 'docs/edge-rule-trace.md',
        title: 'Trace edge rules',
        summary:
          'Replay a request against an app’s edge rules from a JSON scenario to see what applies.',
      },
      {
        slug: 'trace-propagation',
        source: 'docs/runtimes/trace-propagation.md',
        title: 'Trace propagation',
        summary: 'How trace context travels through the gateway into your handler.',
      },
      {
        slug: 'sandbox-beta',
        source: 'docs/sandbox-beta.md',
        title: 'Sandboxes: beta guide',
        summary:
          'Run agent code in a microVM session: how to start, what the open beta includes, and the limits on every plan, Free included.',
      },
      {
        slug: 'sandbox-job-pull-requests',
        source: 'docs/sandbox-job-pull-requests.md',
        title: 'Run sandbox jobs on pull requests',
        summary:
          'Test pull requests, pushes and schedules in a fresh sandbox, and deploy from a branch with secrets.',
      },
      {
        slug: 'sandbox-docker',
        source: 'docs/sandbox-docker.md',
        title: 'Run Docker in a sandbox',
        summary: 'docker build, run and compose inside a sandbox session or job.',
      },
      {
        slug: 'sandbox-checkpoints-volumes',
        source: 'docs/sandbox-checkpoints-volumes.md',
        title: 'Reuse a prepared sandbox and share data between sessions',
        summary:
          'Start sessions from a saved checkpoint, and share a named volume between them. Off until switched on for your account.',
      },
      {
        slug: 'desktop-runs',
        source: 'docs/desktop-runs.md',
        title: 'Give a desktop a goal',
        summary:
          'Hand a sandbox desktop a goal in words and let a computer-use model work it to an answer (beta).',
      },
    ],
  },
  {
    title: 'Trust',
    blurb: 'Legal and security commitments.',
    entries: [
      {
        slug: 'compliance',
        source: 'docs/compliance/overview.md',
        title: 'Compliance overview',
        summary: 'The DPA, sub-processors, your data rights and how to report a vulnerability.',
      },
      {
        slug: 'dpa',
        source: 'docs/DPA.md',
        title: 'Data Processing Agreement',
        summary: 'The DPA governing personal data processed on your behalf.',
      },
      {
        slug: 'subprocessors',
        source: 'docs/compliance/subprocessors.md',
        title: 'Sub-processors',
        summary: 'Third parties with access to customer data, and what each one does.',
      },
      {
        slug: 'responsible-disclosure',
        source: 'docs/compliance/responsible-disclosure.md',
        title: 'Responsible disclosure',
        summary: 'How to report a vulnerability, and what to expect once you do.',
      },
      {
        slug: 'security',
        source: 'docs/security.md',
        title: 'Security',
        summary: 'Gregale isolation boundaries and the security responsibilities you retain.',
      },
      {
        slug: 'audit-log',
        source: 'docs/audit-log.md',
        title: "Read your account's audit log",
        summary:
          'List and filter your account’s events from the CLI, dashboard or API, and see who can read them.',
      },
      {
        slug: 'waf',
        guideOf: 'security',
        source: 'docs/waf.md',
        title: 'Add a web application firewall (WAF) to your app',
        summary:
          'Check requests against the OWASP Core Rule Set, review detections in observe mode, then block attacks before your app wakes.',
      },
      {
        slug: 'waf-false-positives',
        guideOf: 'security',
        source: 'docs/waf-false-positives.md',
        title: 'Fix WAF false positives',
        summary:
          'Find false positives in the WAF review, exclude the CRS rule that fires, handle GraphQL and long URLs, and turn off an emergency rule.',
      },
      {
        slug: 'browser-challenge',
        guideOf: 'security',
        source: 'docs/browser-challenge.md',
        title: 'Block bots and scrapers with a browser challenge',
        summary:
          'Make browsers solve a short proof of work before your pages load, keep search crawlers and API clients working, and tune the difficulty.',
      },
      {
        slug: 'security-headers',
        guideOf: 'security',
        source: 'docs/security-headers.md',
        title: 'Add security headers like HSTS and X-Frame-Options',
        summary:
          'See the default security headers, set or remove headers on every response, and send a secret header to your app.',
      },
      {
        slug: 'login-rate-limits',
        guideOf: 'security',
        source: 'docs/login-rate-limits.md',
        title: 'Limit failed login attempts',
        summary:
          'Count only failed sign-ins against a rate limit, give the login route a failure budget before authentication, and check before enforcing.',
      },
      {
        slug: 'deploy-security-guard',
        guideOf: 'security',
        source: 'docs/deploy-security-guard.md',
        title: 'Block deploys that fail security checks',
        summary:
          'Read the security posture report, refuse deploys with high-severity findings or unscanned images, and recover a quarantined app.',
      },
      {
        slug: 'deploy-scans',
        guideOf: 'security',
        source: 'docs/deploy-scans.md',
        title: "Read a deployment's vulnerability and secret scans",
        summary:
          'Read the Grype vulnerability scan and the image secret scan for a deployment, from the CLI or the API.',
      },
    ],
  },
];

/** Flat reading order, for prev/next and for the prerender route list. */
export const DOC_ENTRIES: DocEntry[] = DOC_SECTIONS.flatMap((section) => section.entries);

export function findDoc(slug: string): DocEntry | undefined {
  return DOC_ENTRIES.find((entry) => entry.slug === slug);
}

/** The entry before and after `slug` in reading order, for the page footer. */
export function docNeighbours(slug: string): { prev?: DocEntry; next?: DocEntry } {
  const index = DOC_ENTRIES.findIndex((entry) => entry.slug === slug);
  if (index === -1) return {};
  return { prev: DOC_ENTRIES[index - 1], next: DOC_ENTRIES[index + 1] };
}
