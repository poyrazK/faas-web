/**
 * Lightweight metadata constants for collection hubs so route `head()` options
 * do not pull full content registries into the entry bundle.
 */

export const ARTICLES_TITLE = 'Articles';
export const ARTICLES_DESCRIPTION =
  'Plain answers about deploying and running backends on Gregale: errors, migrations, costs and scaling, with how other platforms compare.';

export const INTEGRATIONS_TITLE = 'AI coding agent integrations';
export const INTEGRATIONS_DESCRIPTION =
  'Connect Claude Code, ChatGPT, Codex, Cursor or VS Code to Gregale. Choose a setup guide and try a deployment, rollback or error investigation.';

export const FEATURES_TITLE = 'Features';
export const FEATURES_DESCRIPTION =
  'Everything you can run on Gregale and how each part works: hosting, Postgres, file storage, a cache, pull request previews, errors and alerts, feature flags, schedules, workflows and undoing a delete. Product pages show a real run, the limits and when another tool fits better.';

export const SOLUTIONS_TITLE = 'Solutions';
export const SOLUTIONS_DESCRIPTION =
  'Backend, deployment, cost-control and AI-agent problems Gregale solves out of the box, each with how it works and where to start.';

export const RESEARCH_TITLE = 'Research & Benchmarks';
export const RESEARCH_DESCRIPTION =
  'Reproducible PaaS benchmarks, Firecracker restore timings, intermittent FastAPI cost models, and 8-platform rollback matrices with raw CSV/JSON data.';

export const UPTIME_PROBES_SLUG = 'uptime-probes-2026-12-17';
export const MCP_HOSTING_MATRIX_SLUG = 'mcp-server-hosting-matrix-2026-12-09';
export const WEBSOCKET_IDLE_COST_SLUG = 'websocket-sse-idle-cost-matrix-2026-12-09';
export const ROLLBACK_RECOVERY_SLUG = 'paas-rollback-and-migration-recovery-matrix-2026-11-26';
export const AGENT_GUARDRAILS_SLUG = 'agent-ops-guardrails-matrix-2026-11-25';
export const PAAS_COST_MODEL_SLUG = 'paas-intermittent-api-cost-model-2026-11-25';
export const FASTAPI_COST_SLUG = 'intermittent-fastapi-cost-2026-11-24';
export const SNAPSHOT_RESTORE_SLUG = 'firecracker-snapshot-restore-ssd-2026-09-09';

export function comparisonPageTitle(competitor: string): string {
  const full = `Gregale vs ${competitor}: Pricing, Scaling & Comparison`;
  if (full.length <= 70) return full;
  const medium = `Gregale vs ${competitor}: Pricing & Platform Comparison`;
  if (medium.length <= 70) return medium;
  return `Gregale vs ${competitor} Comparison`;
}

export function articleDate(date: string): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date)
  );
}
