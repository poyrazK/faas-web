import { CLAUDE_PLUGIN_INSTALL } from './claude-plugin.ts';

export type PublicTemplateCategory =
  | 'Application Starters'
  | 'Remote MCP Servers'
  | 'IDE & Coding Agent Plugins'
  | 'CI/CD Integrations';

export interface PublicTemplateEntry {
  slug: string;
  category: PublicTemplateCategory;
  runtime: string;
  title: string;
  summary: string;
  command: string;
  repoUrl: string;
  featureSlugs: readonly string[];
  docSlug: string;
  updatedOn: string;
}

export const TEMPLATES_TITLE = 'Templates & Starters';
export const TEMPLATES_DESCRIPTION =
  'Deploy 11 open-source FastAPI, Next.js, Bun/Hono, Postgres migrations, and remote OAuth 2.1 MCP server starters in one command on Gregale.';

export const TEMPLATE_CATEGORIES: readonly PublicTemplateCategory[] = [
  'Application Starters',
  'Remote MCP Servers',
  'IDE & Coding Agent Plugins',
  'CI/CD Integrations',
];

export const PUBLIC_TEMPLATES: readonly PublicTemplateEntry[] = [
  {
    slug: 'postgres-migration-rollback-demo',
    category: 'Application Starters',
    runtime: 'Python 3.13 · FastAPI · Postgres 17',
    title: 'Postgres Migration & Rollback Demo',
    summary:
      'FastAPI with managed PostgreSQL 17. Migrations run before visitors reach the new version, and one command goes back to the old one.',
    command:
      'gh repo create my-rollback-demo --template gregale-dev/postgres-migration-rollback-demo --clone && gregale deploy --name my-rollback-demo',
    repoUrl: 'https://github.com/gregale-dev/postgres-migration-rollback-demo',
    featureSlugs: ['managed-postgres', 'database-rollbacks', 'firecracker-scale-to-zero'],
    docSlug: 'releases',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'nextjs-postgres-starter',
    category: 'Application Starters',
    runtime: 'Node 24 · Next.js 16 · Postgres 17',
    title: 'Next.js 16 + Postgres Starter',
    summary:
      'Next.js App Router with a small standalone build, SQL migrations before each release and a health check.',
    command:
      'gh repo create my-nextjs-app --template gregale-dev/nextjs-postgres-starter --clone && gregale deploy --name my-nextjs-app',
    repoUrl: 'https://github.com/gregale-dev/nextjs-postgres-starter',
    featureSlugs: ['managed-postgres', 'database-rollbacks', 'firecracker-scale-to-zero'],
    docSlug: 'deploy-nextjs',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'bun-hono-postgres-starter',
    category: 'Application Starters',
    runtime: 'Bun 1 · Hono · TypeScript · Postgres 17',
    title: 'Bun + Hono + Postgres Starter',
    summary:
      'A TypeScript API with Bun and Hono. SQL migrations run before each release, and the database sleeps when idle.',
    command:
      'gh repo create my-hono-api --template gregale-dev/bun-hono-postgres-starter --clone && gregale deploy --name my-hono-api',
    repoUrl: 'https://github.com/gregale-dev/bun-hono-postgres-starter',
    featureSlugs: ['managed-postgres', 'database-rollbacks', 'firecracker-scale-to-zero'],
    docSlug: 'releases',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'scale-to-zero-websockets',
    category: 'Application Starters',
    runtime: 'Node 22 · Managed Realtime',
    title: 'Scale-to-Zero WebSockets & SSE',
    summary:
      'Gregale holds the WebSocket and SSE connections and calls your app over HTTP, so it can sleep between messages.',
    command:
      'gh repo create my-realtime-app --template gregale-dev/scale-to-zero-websockets --clone && gregale deploy --name my-realtime-app',
    repoUrl: 'https://github.com/gregale-dev/scale-to-zero-websockets',
    featureSlugs: ['realtime-scale-to-zero', 'firecracker-scale-to-zero'],
    docSlug: 'realtime',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'durable-stripe-webhooks',
    category: 'Application Starters',
    runtime: 'Node 22 · Inbound Webhooks',
    title: 'Durable Stripe & HMAC Webhooks',
    summary:
      'Receive Stripe and other signed webhooks while the app sleeps. Duplicates are dropped, failed ones are tried again and can be replayed.',
    command:
      'gh repo create my-webhooks-app --template gregale-dev/durable-stripe-webhooks --clone && gregale deploy --name my-webhooks-app',
    repoUrl: 'https://github.com/gregale-dev/durable-stripe-webhooks',
    featureSlugs: ['durable-webhooks-and-workflows'],
    docSlug: 'inbound-webhooks',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'edge-waf-rate-limit-starter',
    category: 'Application Starters',
    runtime: 'Node 22 · Edge Rules & Trace Fixtures',
    title: 'Edge WAF, Bot Challenge & Spend Caps',
    summary:
      'Firewall rules, a limit on failed logins, a check for scrapers and a response cache, with test requests to try each rule.',
    command:
      'gh repo create my-edge-app --template gregale-dev/edge-waf-rate-limit-starter --clone && gregale deploy --name my-edge-app',
    repoUrl: 'https://github.com/gregale-dev/edge-waf-rate-limit-starter',
    featureSlugs: ['edge-security', 'strict-budgets'],
    docSlug: 'edge-rules',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'node-api-worker',
    category: 'Application Starters',
    runtime: 'Node 22 · Docker Compose · Postgres 17',
    title: 'Node.js API + Private Worker Queue',
    summary:
      'A public Express API and a private worker in one Compose project. The job queue is in PostgreSQL, so there is no Redis.',
    command:
      'gh repo create my-node-worker --template gregale-dev/node-api-worker --clone && gregale deploy --project',
    repoUrl: 'https://github.com/gregale-dev/node-api-worker',
    featureSlugs: ['durable-webhooks-and-workflows', 'firecracker-scale-to-zero'],
    docSlug: 'multi-service',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'fastapi-postgres-jobs',
    category: 'Application Starters',
    runtime: 'Python 3.13 · FastAPI · Postgres 17',
    title: 'FastAPI + Postgres Background Jobs',
    summary:
      'A FastAPI API with a job queue in PostgreSQL that tries failed jobs again. App and database both sleep when idle.',
    command:
      'gh repo create my-fastapi-jobs --template gregale-dev/fastapi-postgres-jobs --clone && gregale deploy --name my-fastapi-jobs',
    repoUrl: 'https://github.com/gregale-dev/fastapi-postgres-jobs',
    featureSlugs: [
      'managed-postgres',
      'durable-webhooks-and-workflows',
      'firecracker-scale-to-zero',
    ],
    docSlug: 'deploy-fastapi',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'mcp-server-node',
    category: 'Remote MCP Servers',
    runtime: 'Node 22 · Streamable HTTP MCP',
    title: 'Remote MCP Server in Node.js',
    summary:
      'An MCP server on the official TypeScript SDK, with OAuth sign-in, scopes per tool, progress messages and an AGENTS.md.',
    command:
      'gregale mcp server init --path ./my-mcp --runtime node && gregale mcp server deploy --path ./my-mcp --name my-mcp',
    repoUrl: 'https://github.com/gregale-dev/mcp-server-node',
    featureSlugs: ['mcp-hosting', 'zero-secret-outbound'],
    docSlug: 'mcp-hosting',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'mcp-server-python',
    category: 'Remote MCP Servers',
    runtime: 'Python 3.13 · Streamable HTTP MCP',
    title: 'Remote MCP Server in Python',
    summary:
      'An MCP server in Python, with OAuth sign-in, checks on what a tool receives and an AGENTS.md.',
    command:
      'gregale mcp server init --path ./my-mcp --runtime python && gregale mcp server deploy --path ./my-mcp --name my-mcp',
    repoUrl: 'https://github.com/gregale-dev/mcp-server-python',
    featureSlugs: ['mcp-hosting'],
    docSlug: 'mcp-hosting',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'mcp-server-go',
    category: 'Remote MCP Servers',
    runtime: 'Go 1.26 · Streamable HTTP MCP',
    title: 'Remote MCP Server in Go',
    summary:
      'An MCP server on the official Go SDK, with OAuth sign-in, a list of allowed tools and an AGENTS.md.',
    command:
      'gregale mcp server init --path ./my-mcp --runtime go && gregale mcp server deploy --path ./my-mcp --name my-mcp',
    repoUrl: 'https://github.com/gregale-dev/mcp-server-go',
    featureSlugs: ['mcp-hosting'],
    docSlug: 'mcp-hosting',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'gregale-antigravity-plugin',
    category: 'IDE & Coding Agent Plugins',
    runtime: 'Antigravity Plugin · Hosted MCP',
    title: 'Gregale Plugin for Antigravity',
    summary:
      'Connects Antigravity to https://api.gregale.dev/mcp with deploy and diagnose skills plus plain-Markdown operational rules.',
    command: 'agy plugin install https://github.com/gregale-dev/gregale-antigravity-plugin',
    repoUrl: 'https://github.com/gregale-dev/gregale-antigravity-plugin',
    featureSlugs: ['mcp-hosting'],
    docSlug: 'antigravity',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'gregale-claude-code-plugin',
    category: 'IDE & Coding Agent Plugins',
    runtime: 'Claude Code Plugin & Marketplace',
    title: 'Gregale Plugin for Claude Code',
    summary:
      'Check app health with /gregale:diagnose and review releases with /gregale:deploy. The hosted plugin connects through your browser without a Gregale CLI install.',
    command: CLAUDE_PLUGIN_INSTALL,
    repoUrl: 'https://github.com/gregale-dev/gregale-claude-code-plugin',
    featureSlugs: ['mcp-hosting'],
    docSlug: 'claude-code',
    updatedOn: '2026-12-16',
  },
  {
    slug: 'gregale-cursor-plugin',
    category: 'IDE & Coding Agent Plugins',
    runtime: 'Cursor Plugin · Hosted MCP',
    title: 'Gregale Plugin for Cursor',
    summary:
      'Deploy, inspect logs, diagnose regressions, and roll back releases directly from Cursor over OAuth-scoped hosted MCP.',
    command: 'https://github.com/gregale-dev/gregale-cursor-plugin',
    repoUrl: 'https://github.com/gregale-dev/gregale-cursor-plugin',
    featureSlugs: ['mcp-hosting'],
    docSlug: 'cursor',
    updatedOn: '2026-11-26',
  },
  {
    slug: 'deploy-gregale',
    category: 'CI/CD Integrations',
    runtime: 'GitHub Action · @v1',
    title: 'Deploy to Gregale GitHub Action',
    summary:
      'Deploy from a GitHub Actions workflow with no stored key: GitHub OIDC sign-in, a pinned CLI and a deployment link in Checks.',
    command: 'uses: gregale-dev/deploy-gregale@v1',
    repoUrl: 'https://github.com/gregale-dev/deploy-gregale',
    featureSlugs: ['database-rollbacks'],
    docSlug: 'deploy-from-github',
    updatedOn: '2026-12-17',
  },
  {
    slug: 'setup-gregale',
    category: 'CI/CD Integrations',
    runtime: 'GitHub Action · @v1',
    title: 'setup-gregale GitHub Action',
    summary: 'Installs the Gregale CLI in a GitHub Actions job and hides the key in the log.',
    command: 'uses: gregale-dev/setup-gregale@v1',
    repoUrl: 'https://github.com/gregale-dev/setup-gregale',
    featureSlugs: ['edge-security', 'database-rollbacks', 'strict-budgets'],
    docSlug: 'cli',
    updatedOn: '2026-11-26',
  },
];

export function templatesForFeature(featureSlug: string): readonly PublicTemplateEntry[] {
  return PUBLIC_TEMPLATES.filter((entry) => entry.featureSlugs.includes(featureSlug));
}
