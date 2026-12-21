export interface DatasetDownload {
  name: string;
  path: string;
  encodingFormat: string;
}

interface ResearchPublication {
  slug: string;
  title: string;
  summary: string;
  publishedOn: string;
  measuredOn: string;
  datasetDownloads: readonly DatasetDownload[];
}

import {
  AGENT_GUARDRAILS_SLUG,
  FASTAPI_COST_SLUG,
  MCP_HOSTING_MATRIX_SLUG,
  PAAS_COST_MODEL_SLUG,
  RESEARCH_DESCRIPTION,
  RESEARCH_TITLE,
  ROLLBACK_RECOVERY_SLUG,
  SNAPSHOT_RESTORE_SLUG,
  UPTIME_PROBES_SLUG,
  WEBSOCKET_IDLE_COST_SLUG,
} from './collection-meta.ts';

export {
  AGENT_GUARDRAILS_SLUG,
  FASTAPI_COST_SLUG,
  MCP_HOSTING_MATRIX_SLUG,
  PAAS_COST_MODEL_SLUG,
  RESEARCH_DESCRIPTION,
  RESEARCH_TITLE,
  ROLLBACK_RECOVERY_SLUG,
  SNAPSHOT_RESTORE_SLUG,
  UPTIME_PROBES_SLUG,
  WEBSOCKET_IDLE_COST_SLUG,
};

export const RESEARCH_PUBLICATIONS: readonly ResearchPublication[] = [
  {
    slug: 'runtime-starts-and-parked-requests-2026-12-18',
    title: 'Cold starts and parked requests in Node.js, Python, Go and Rust',
    summary:
      'We timed 100 fresh local processes and 32 paired requests to a US Gregale app. See every sample and how startup markers changed after parking.',
    publishedOn: '2026-12-18',
    measuredOn: '2026-12-17',
    datasetDownloads: [
      {
        name: '100 fresh process starts',
        path: 'local.csv',
        encodingFormat: 'text/csv',
      },
      {
        name: '32 parked and running pairs',
        path: 'hosted.csv',
        encodingFormat: 'text/csv',
      },
      {
        name: 'Local versions and sample order seed',
        path: 'local.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Validated medians, counts and ranges',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: UPTIME_PROBES_SLUG,
    title: 'How uptime checks affect scale-to-zero compute costs',
    summary:
      'We tested a FastAPI app on Gregale with no checks, five-minute checks and 30-second checks. Compare metered compute and response times across nine runs.',
    publishedOn: '2026-12-17',
    measuredOn: '2026-12-17',
    datasetDownloads: [
      {
        name: 'Reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      { name: 'Request log (CSV)', path: 'capture/traffic.csv', encodingFormat: 'text/csv' },
      {
        name: 'Meter readings, round 1',
        path: 'capture/ledger-1.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Meter readings, round 2',
        path: 'capture/ledger-2.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Meter readings, round 3',
        path: 'capture/ledger-3.json',
        encodingFormat: 'application/json',
      },
      { name: 'Verified results', path: 'summary.json', encodingFormat: 'application/json' },
    ],
  },
  {
    slug: WEBSOCKET_IDLE_COST_SLUG,
    title: 'WebSocket & SSE idle cost compared across 8 platforms',
    summary:
      'Reproducible 30-day WebSocket & SSE idle cost model across 8 platforms: Gregale, Cloudflare DO, API Gateway, Ably, Pusher, Fly.io, Railway, and Cloud Run.',
    publishedOn: '2026-12-09',
    measuredOn: '2026-12-09',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Vendor pricing and protocol inputs (JSON)',
        path: 'vendors.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'WebSocket and SSE scenarios (JSON)',
        path: 'scenarios.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated monthly cost summary (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: MCP_HOSTING_MATRIX_SLUG,
    title: 'Remote MCP server hosting compared across 8 platforms',
    summary:
      'Reproducible 8-platform remote MCP hosting matrix: Streamable HTTP, OAuth 2.1, per-tool scopes, Origin checks, 300s timeouts, and drift locks.',
    publishedOn: '2026-12-09',
    measuredOn: '2026-12-09',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'MCP hosting scoring criteria (JSON)',
        path: 'criteria.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Platform evaluations and sources (JSON)',
        path: 'vendors.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated matrix summary (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: ROLLBACK_RECOVERY_SLUG,
    title: 'PaaS release rollbacks and PostgreSQL migration recovery compared across 8 platforms',
    summary:
      'Reproducible evaluation of 8 backend platforms across 8 code-rollback, progressive-canary, and PostgreSQL PITR recovery controls: immutable rollbacks, pre-traffic migrations, default 5xx canaries, managed PITR, coordinated code + Postgres rollback, config versioning, freezes/approvals and staging digest promotion.',
    publishedOn: '2026-11-26',
    measuredOn: '2026-11-26',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Rollback scoring criteria (JSON)',
        path: 'criteria.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Platform evaluations and sources (JSON)',
        path: 'vendors.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated matrix summary (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: AGENT_GUARDRAILS_SLUG,
    title: 'Cloud agent-ops guardrails compared across 8 PaaS platforms',
    summary:
      'Reproducible evaluation of 8 backend platforms across 8 operational safety controls for AI coding agents: non-interactive JSON CLI, official MCP server, scoped agent identity, cost previews, human approval gates, mutation undo, automatic 5xx canary rollbacks and coordinated code + Postgres rollback.',
    publishedOn: '2026-11-25',
    measuredOn: '2026-11-25',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Guardrail scoring criteria (JSON)',
        path: 'criteria.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Platform evaluations and sources (JSON)',
        path: 'vendors.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated matrix summary (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: PAAS_COST_MODEL_SLUG,
    title: 'What an intermittent or evenly spaced backend costs across 6 PaaS platforms',
    summary:
      'Deterministic 30-day cost model showing how Gregale’s ~1–2 s between-request pause ladder compares with minute-scale sleep timers on Fly.io, Railway, Render, Heroku and Cloud Run.',
    publishedOn: '2026-11-25',
    measuredOn: '2026-11-25',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Vendor pricing inputs (JSON)',
        path: 'vendors.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Workload scenarios (JSON)',
        path: 'scenarios.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated comparison output (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: FASTAPI_COST_SLUG,
    title: 'What it costs to run an intermittent FastAPI app on Gregale',
    summary:
      'Metered compute for the same number of FastAPI requests sent at intervals or in bursts, with 30-day cost estimates.',
    publishedOn: '2026-11-24',
    measuredOn: '2026-11-24',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Request observations (CSV)',
        path: 'traffic.csv',
        encodingFormat: 'text/csv',
      },
      {
        name: 'Instance state observations (CSV)',
        path: 'states.csv',
        encodingFormat: 'text/csv',
      },
      {
        name: 'Usage ledger captures (JSON)',
        path: 'ledger.json',
        encodingFormat: 'application/json',
      },
      {
        name: 'Calculated results and estimates (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
  {
    slug: SNAPSHOT_RESTORE_SLUG,
    title: 'Firecracker snapshot restore on SSD',
    summary: 'Scheduler wake timing from 100 sequential snapshot restores on one SSD-backed node.',
    publishedOn: '2026-11-24',
    measuredOn: '2026-09-09',
    datasetDownloads: [
      {
        name: 'Complete reproduction kit (tar.gz)',
        path: 'reproduction.tar.gz',
        encodingFormat: 'application/gzip',
      },
      {
        name: 'Per-request samples (CSV)',
        path: 'samples.csv',
        encodingFormat: 'text/csv',
      },
      {
        name: 'Computed distributions (JSON)',
        path: 'summary.json',
        encodingFormat: 'application/json',
      },
    ],
  },
];

const RELATED_RESEARCH: Record<string, string> = {
  releases: `[PaaS release rollbacks and PostgreSQL migration recovery compared across 8 platforms](/research/${ROLLBACK_RECOVERY_SLUG}) evaluates Gregale, Heroku, Google Cloud Run, Render, Railway, DigitalOcean App Platform, Fly.io and AWS App Runner across 8 rollback and PITR criteria.`,
  rollouts: `[PaaS release rollbacks and PostgreSQL migration recovery compared across 8 platforms](/research/${ROLLBACK_RECOVERY_SLUG}) compares Gregale's default 1%->10%->50%->100% 5xx canary auto-rollback against 7 other backend platforms.`,
  postgres: `[PaaS release rollbacks and PostgreSQL migration recovery compared across 8 platforms](/research/${ROLLBACK_RECOVERY_SLUG}) compares coordinated code + PostgreSQL point-in-time rollback across 8 backend platforms.`,
  agents: `[Cloud agent-ops guardrails compared across 8 PaaS platforms](/research/${AGENT_GUARDRAILS_SLUG}) evaluates Gregale, Google Cloud Run, Vercel, Northflank, Render, Railway, Fly.io and Koyeb across 8 safety criteria for coding agents.`,
  'mcp-hosting': `[Remote MCP server hosting compared across 8 platforms](/research/${MCP_HOSTING_MATRIX_SLUG}) scores Gregale, AWS Bedrock AgentCore Runtime, Google Cloud Run, Vercel, Cloudflare Workers, Azure Functions, Fly.io and Render across 8 Streamable HTTP, auth, timeout, and drift-safety criteria.`,
  realtime: `[WebSocket & SSE idle cost compared across 8 platforms](/research/${WEBSOCKET_IDLE_COST_SLUG}) models 30-day standby WebSocket and SSE offload costs across Gregale, Cloudflare Durable Objects, AWS API Gateway, Ably, Pusher, Fly.io, Railway and Google Cloud Run.`,
  plans: `[What an intermittent backend costs across 6 PaaS platforms](/research/${PAAS_COST_MODEL_SLUG}) models 30-day spend across Gregale, Render, Railway, Fly.io, Cloud Run and Heroku for 4 API and Postgres workloads.`,
  billing: `[What an intermittent backend costs across 6 PaaS platforms](/research/${PAAS_COST_MODEL_SLUG}) compares Gregale's GB-RAM-hour billing against 5 other platforms across intermittent and always-on workloads.`,
  'deploy-fastapi': `[What it costs to run an intermittent FastAPI app on Gregale](/research/${FASTAPI_COST_SLUG}) compares billed compute for spaced requests and bursts and shows how to estimate a monthly cost.`,
  'scale-to-zero': `[Firecracker snapshot restore on SSD](/research/${SNAPSHOT_RESTORE_SLUG}) reports 100 historical measurements of the scheduler interval from \`wake.boot_started\` to \`wake.boot_completed\`.`,
};

export function withRelatedResearch(slug: string, source: string): string {
  const related = RELATED_RESEARCH[slug];
  return related ? `${source.trimEnd()}\n\n## Related research\n\n${related}\n` : source;
}

export function researchDate(date: string): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date)
  );
}
