import { createHash } from 'node:crypto';
import type { components } from '../src/lib/api/schema';

/**
 * Fixture state for the dev-only mock API (see `plugin.ts`).
 *
 * Everything here is typed against the generated OpenAPI schema, so a field
 * the real server renames fails `tsc` here the same way it does in the app.
 * The generator is seeded, so every dev server boots into the same workspace
 * and a screenshot taken today matches one taken tomorrow. Mutations change
 * the in-memory state for the life of the server and nothing more.
 *
 * Not fixtures for the UI: nothing in `src/` imports this module, and the
 * plugin that serves it only exists under `MOCK_API=1`.
 */

type S = components['schemas'];

export type App = S['AppResponse'];
export type Deployment = S['DeploymentResponse'];
export type Build = S['BuildResponse'];

// --- Seeded randomness ------------------------------------------------------

let seed = 0x9e3779b9;
/** mulberry32 — tiny, deterministic, good enough for fixtures. */
function rand(): number {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
const pick = <T>(xs: readonly T[]): T => xs[int(0, xs.length - 1)];
const hex = (n: number) => Array.from({ length: n }, () => int(0, 15).toString(16)).join('');
export const id = () => hex(32);

/** Shared startup time keeps seeded fixture ages relative to the running mock server. */
export const NOW = Date.now();
const H = 3_600_000;
const D = 24 * H;
export const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

// --- Public status -----------------------------------------------------------

const statusDays = (componentIndex: number): S['PublicStatusDaily'][] =>
  Array.from({ length: 30 }, (_, index) => {
    const at = new Date(NOW - (29 - index) * D);
    const unknown = index < 3;
    const degraded = componentIndex === 1 && index === 25;
    return {
      date: at.toISOString().slice(0, 10),
      status: unknown ? 'unknown' : degraded ? 'degraded' : 'operational',
      uptime_pct: unknown ? null : degraded ? 98.72 : 100,
      coverage_pct: unknown ? 0 : 100,
    };
  });

export const publicStatus: S['PublicStatusOverview'] = {
  overall_status: 'degraded',
  data_status: 'fresh',
  updated_at: new Date(NOW).toISOString(),
  region_scope: 'single-region',
  components: [
    ['api_console', 'API & Console'],
    ['deployments', 'Deployments'],
    ['app_execution', 'App execution'],
    ['networking', 'Networking'],
    ['observability', 'Observability'],
  ].map(([componentID, name], index) => ({
    id: componentID as S['PublicStatusComponent']['id'],
    name,
    status: index === 1 ? 'degraded' : 'operational',
    uptime_30d_pct: 99.951,
    coverage_30d_pct: 90,
    daily: statusDays(index),
  })),
  indicators: [
    {
      id: 'api_availability',
      label: 'API availability',
      value: 99.97,
      sample_status: 'available',
      unit: '%',
      target: 99.9,
      comparison: 'gte',
    },
    {
      id: 'wake_p95',
      label: 'Wake p95',
      value: 284,
      sample_status: 'available',
      unit: 'ms',
      target: 350,
      comparison: 'lte',
    },
    {
      id: 'build_success',
      label: 'Build success',
      value: 98.8,
      sample_status: 'available',
      unit: '%',
      target: 99,
      comparison: 'gte',
    },
  ],
  active_events: [
    {
      id: '7c54051b-6d8d-45a8-80a4-6bc8e6587f24',
      kind: 'incident',
      title: 'Some builds are completing slowly',
      impact: 'degraded',
      components: ['deployments'],
      state: 'monitoring',
      starts_at: iso(2 * H),
      updated_at: iso(18 * 60_000),
      updates: [
        {
          id: '3979611d-3140-431e-ae81-ce966b56c30f',
          state: 'investigating',
          message: 'We are investigating elevated build times.',
          posted_at: iso(2 * H),
        },
        {
          id: '98f402db-ad43-41fd-821f-c261d1d9d62f',
          state: 'monitoring',
          message: 'Capacity has recovered and we are monitoring the queue.',
          posted_at: iso(18 * 60_000),
        },
      ],
    },
  ],
  upcoming_maintenance: [
    {
      id: '68167230-820a-4378-af9d-18d5c5c68789',
      kind: 'maintenance',
      title: 'Network edge maintenance',
      impact: 'maintenance',
      components: ['networking'],
      state: 'scheduled',
      scheduled_start_at: new Date(NOW + 3 * D).toISOString(),
      scheduled_end_at: new Date(NOW + 3 * D + H).toISOString(),
      updated_at: iso(H),
      updates: [
        {
          id: 'ba02f0f5-0a07-4337-a4c4-1ff40c72d72c',
          state: 'scheduled',
          message: 'A short edge-network maintenance window is scheduled.',
          posted_at: iso(H),
        },
      ],
    },
  ],
  resolved_incidents: [
    {
      id: '4a5d1787-860f-44d5-a226-c3103447ab5b',
      kind: 'incident',
      title: 'Elevated API latency',
      impact: 'degraded',
      components: ['api_console'],
      state: 'resolved',
      starts_at: iso(12 * D),
      updated_at: iso(12 * D - H),
      resolved_at: iso(12 * D - H),
      updates: [
        {
          id: 'c793f1b7-b668-4698-a623-d2bfb02f5193',
          state: 'investigating',
          message: 'We investigated elevated request latency.',
          posted_at: iso(12 * D),
        },
        {
          id: '00dcc331-e121-47d6-9284-d97552975248',
          state: 'resolved',
          message: 'Latency returned to normal after capacity was restored.',
          posted_at: iso(12 * D - H),
        },
      ],
    },
  ],
};

// --- Account -----------------------------------------------------------------

export const ACCOUNT_ID = id();
export const ORG_ID = id();

export const account: S['AccountResponse'] = {
  id: ACCOUNT_ID,
  email: 'design@gregale.dev',
  email_verified: true,
  plan: 'pro',
  status: 'active',
  limits: {
    plan: 'pro',
    ram_mb: 4096,
    vcpu: 2,
    max_concurrency: 64,
    deployed_apps: 25,
    preview_apps: 5,
    deploys_per_hour: 60,
    developer_apps: 3,
    included_gb_hours: 2000,
    app_layer_max_mb: 2048,
    ephemeral_disk_max_mb: 2048,
    triggers_allowed: true,
    trigger_kinds: ['kafka', 'nats', 'redis_streams', 'sqs_compat', 'queue', 'realtime'],
    trigger_limit_per_app: 10,
    trigger_limit_per_account: 50,
    trigger_batch_size_max: 500,
    trigger_batch_window_max_ms: 300_000,
    trigger_max_attempts_max: 10,
    trigger_payload_max_bytes: 6_291_456,
    trigger_tls_skip_verify_allowed: true,
  },
  usage_gb_hours: 1432.5,
  app_count: 6,
  developer_app_count: 0,
  github_install_id: '48213377',
};

// --- Apps --------------------------------------------------------------------

/**
 * Mock-only demo state. The API's app `status` is a closed lifecycle set
 * (`active | evicted_cold | deleted | undeployed`) with no "deploying" or
 * "error", so the variety the fixtures need lives here instead and the real
 * `status` is derived from it. Never serialised: nothing in a response
 * carries a scenario.
 */
export type Scenario = 'healthy' | 'parked' | 'deploying' | 'failing';

const APP_SEEDS = [
  { slug: 'api-gateway', type: 'app', runtime: 'node24', ram: 512, scenario: 'healthy', min: 1 },
  {
    slug: 'image-resize',
    type: 'function',
    runtime: 'python313',
    ram: 1024,
    scenario: 'healthy',
    min: 0,
  },
  {
    slug: 'webhook-router',
    type: 'function',
    runtime: 'go124',
    ram: 256,
    scenario: 'healthy',
    min: 0,
  },
  {
    slug: 'nightly-etl',
    type: 'function',
    runtime: 'python312',
    ram: 2048,
    scenario: 'parked',
    min: 0,
  },
  {
    slug: 'search-indexer',
    type: 'app',
    runtime: 'node22',
    ram: 512,
    scenario: 'deploying',
    min: 0,
  },
  {
    slug: 'billing-recon',
    type: 'function',
    runtime: 'go124-alpine',
    ram: 256,
    scenario: 'failing',
    min: 0,
  },
] as const;

/** A parked app is evicted cold; every other scenario is a running app. */
const statusFor = (scenario: Scenario): App['status'] =>
  scenario === 'parked' ? 'evicted_cold' : 'active';

/** Keyed by slug like the other per-app maps, so `renameApp` moves it too. */
export const scenarios = new Map<string, Scenario>(APP_SEEDS.map((a) => [a.slug, a.scenario]));

/** An app with no seeded scenario (a preview, one created at runtime) is healthy. */
export const scenarioOf = (app: Pick<App, 'slug'>): Scenario =>
  scenarios.get(app.slug) ?? 'healthy';

/** Moves an app into a scenario and keeps its API `status` consistent with it. */
/**
 * The public URL a new app gets: the platform domain the account's apps
 * already use, or the documented `gregale.dev` in an empty workspace — the
 * same rule the console uses to predict it on review.
 */
export function appUrlFor(slug: string): string {
  const known = apps.find((app) => app.url)?.url;
  const domain = known ? new URL(known).host.split('.').slice(1).join('.') : 'gregale.dev';
  return `https://${slug}.${domain}`;
}

export function setScenario(app: App, scenario: Scenario) {
  scenarios.set(app.slug, scenario);
  app.status = statusFor(scenario);
}

export const apps: App[] = APP_SEEDS.map((a, i) => ({
  id: id(),
  slug: a.slug,
  type: a.type,
  ...(a.slug === 'search-indexer' ? { workload_class: 'worker' as const } : {}),
  visibility: 'public',
  runtime: a.runtime,
  ram_mb: a.ram,
  vcpu: 2,
  cpu_millicores: 500,
  configured_resources: { memory_mb: a.ram, cpu_millicores: 500 },
  effective_limits: {
    memory_limit_mb: a.ram,
    plan_memory_max_mb: 4096,
    ephemeral_disk_max_mb: 2048,
    guest_vcpus: 2,
    cpu_limit_millicores: 500,
    plan_cpu_max_millicores: 1000,
    cpu_weight: 100,
    max_instances: a.type === 'app' ? 8 : 4,
    concurrency_per_instance: 5,
    concurrency_queue_depth: 50,
    concurrency_queue_wait_ms: 5000,
    app_request_rate_rps: 200,
    app_request_burst: 400,
    account_request_rate_rpm: 60000,
    request_budget_ms: 30000,
    request_budget_max_ms: 300000,
    response_write_timeout_s: 60,
    request_body_max_bytes: 10_485_760,
  },
  max_concurrency: a.type === 'app' ? 8 : 4,
  concurrency_per_vm: 5,
  idle_timeout_s: 60,
  min_instances: a.min,
  status: statusFor(a.scenario),
  build_cache_hit_rate_pct: a.scenario === 'parked' ? 0 : 82.5,
  url: `https://${a.slug}.gregale.app`,
  manifest: {
    entrypoint:
      a.slug === 'search-indexer'
        ? ['node', 'worker.js']
        : a.runtime.startsWith('node')
          ? ['node', 'server.js']
          : a.runtime.startsWith('python')
            ? ['python', '-m', 'app']
            : ['/app/bin/server'],
    ...(a.slug === 'search-indexer'
      ? {
          execution_mode: 'worker' as const,
          // A worker's gregale.yaml drain_timeout and stop_signal land here.
          stop_signal: 'SIGINT',
          // time.Duration has no JSON marshaller: apid sends nanoseconds,
          // although the spec calls the field a duration string.
          stop_grace_period: 45_000_000_000 as unknown as string,
        }
      : { port: 8080 }),
    ...(a.slug === 'api-gateway'
      ? {
          startup_deadline_s: 20,
          max_retries: 4,
          // As a gregale.yaml lifecycle block would set it: reconnect after restore.
          after_restore: { path: '/internal/after-restore', timeout_ms: 1500 },
        }
      : {}),
    // The pre-auth guard docs/security.md walks through: observe, with a
    // stricter login route that also counts failed sign-ins. The other apps
    // predate ADR-829 and have none, so the "off" state shows too.
    ...(a.slug === 'api-gateway'
      ? {
          pre_auth_rate_limit: {
            mode: 'observe' as const,
            requests_per_second: 20,
            burst: 40,
            routes: [
              {
                method: 'POST' as const,
                path: '/login',
                requests_per_second: 2,
                burst: 4,
                failed_responses: { failures_per_minute: 5, burst: 3 },
              },
            ],
          },
        }
      : {}),
    head_wakes: false,
    crawler_policy: 'wake',
    healthz: '/healthz',
  },
  autoscale_target_rps: 50,
  autoscale_target_cpu_pct: 70,
  streaming_enabled: a.type === 'app',
  route_metrics_enabled: true,
  require_authn: false,
  warm_snapshot_enabled: true,
  warm_snapshot_min_ms: 2000,
  warm_snapshot_min_requests: 5,
  // One app keeps a paused pool, so the Ready now count has something to show.
  warm_pool_size: a.slug === 'api-gateway' ? 1 : 0,
  eviction_priority: a.min > 0 ? 'reserved' : 'best_effort',
  // apid reports the effective policy, so an app that never set one reads safe.
  release_policy: a.slug === 'api-gateway' ? 'fast' : 'safe',
  ...(a.slug === 'api-gateway' ? { release_probe_paths: ['/healthz', '/api/orders'] } : {}),
  ...(a.slug === 'image-resize' ? { function_concurrency: 4 } : {}),
  // Staggered so "created" sorts deterministically.
  ...({ created_at: iso((40 - i * 5) * D) } as object),
}));

export const appBySlug = (slug: string) => apps.find((a) => a.slug === slug);

/** The per-app maps are keyed by slug, so a rename has to move them too. */
export function renameApp(app: App, next: string) {
  for (const map of [secrets, env, upstreams, alerts, webhooks, scenarios] as Map<
    string,
    unknown
  >[]) {
    const held = map.get(app.slug);
    map.delete(app.slug);
    if (held !== undefined) map.set(next, held);
  }
  app.slug = next;
  app.url = `https://${next}.gregale.app`;
}
export const slugById = (appId: string) => apps.find((a) => a.id === appId)?.slug ?? appId;

// --- Deployments & builds ----------------------------------------------------

const digest = () => `sha256:${hex(64)}`;

export const deployments: Deployment[] = [];
export const builds: Build[] = [];

/**
 * deployments.stage_state as apid records it (the spec leaves the field
 * untyped on DeploymentResponse; GET /v1/deployments/{id}/stages types it).
 */
function stageStateFor(status: string, error: string | null): Deployment['stage_state'] {
  const done = (name: string, ms: number) => ({ name, status: 'completed', duration_ms: ms });
  const prep = [
    done('source_download', 1800),
    done('dependency_restore', 9200),
    done('image_build', 41_000),
    done('security_scan', 3100),
    done('snapshot_prepare', 6400),
  ];
  const state =
    status === 'building'
      ? { current: 'image_build', history: prep.slice(0, 2) }
      : status === 'pending'
        ? undefined
        : status === 'failed'
          ? {
              history: [
                ...prep,
                { name: 'readiness', status: 'failed', duration_ms: 30_000, reason: error ?? '' },
              ],
            }
          : { history: [...prep, done('readiness', 900)] };
  return state as Deployment['stage_state'];
}

for (const app of apps) {
  const n = int(3, 6);
  for (let k = 0; k < n; k++) {
    const latest = k === 0;
    const ageMs = latest ? between(0.5, 6) * H : between(1, 30) * D;
    // The vocabulary apid actually emits (pkg/state/types.go). The OpenAPI
    // example says "active", which the API has never produced — seeding it
    // here meant the console's live deployments rendered as "building" in
    // dev and the drift stayed invisible.
    const scenario = scenarioOf(app);
    const status = latest
      ? scenario === 'failing'
        ? 'failed'
        : scenario === 'deploying'
          ? 'building'
          : 'live'
      : rand() < 0.12
        ? 'failed'
        : 'superseded';
    const kind = pick(['github', 'github', 'github', 'tarball'] as const);
    const buildId = id();
    const dep: Deployment = {
      id: id(),
      app_id: app.id,
      build_id: buildId,
      image_digest: digest(),
      kind,
      // Source deployments record the upstream commit; image ones have none.
      // Derived from the build id, not drawn from the seeded stream, so every
      // other fixture keeps the value it already had.
      ...(kind === 'github'
        ? { commit_sha: createHash('sha1').update(buildId).digest('hex') }
        : {}),
      status,
      error:
        status === 'failed'
          ? pick([
              'healthcheck timed out after 30s',
              'exit status 1 during boot',
              'OOM killed (256 MB)',
            ])
          : null,
      error_code: status === 'failed' ? 'boot_failed' : null,
      created_at: iso(ageMs),
      min_instances: app.min_instances,
      traffic_percent: latest ? 100 : 0,
      scan: null,
    };
    dep.stage_state = stageStateFor(status, dep.error ?? null);
    // Probe overrides are per deployment and echoed on its response
    // (faas apidserver/handlers_ext.go:6292); one serving release carries some.
    if (latest && app.slug === 'api-gateway')
      Object.assign(dep, {
        has_overrides: true,
        override_readiness_probe: { path: '/readyz', period_s: 5, failure_threshold: 3 },
        override_liveness_probe: { path: '/livez', interval_s: 10, consecutive_failures: 3 },
      });
    deployments.push(dep);
    const dur = int(38, 260);
    builds.push({
      id: buildId,
      deployment_id: dep.id,
      kind: kind === 'github' ? 'railpack' : 'tarball',
      source_bytes: int(120_000, 9_400_000),
      status:
        status === 'building'
          ? 'running'
          : status === 'failed' && rand() < 0.5
            ? 'failed'
            : 'succeeded',
      failure_class:
        status === 'failed' ? pick(['user_error', 'timeout', 'oom'] as const) : undefined,
      enqueued_at: iso(ageMs + dur * 1000 + 4000),
      started_at: iso(ageMs + dur * 1000),
      finished_at: status === 'building' ? undefined : iso(ageMs),
      duration_seconds: status === 'building' ? undefined : dur,
    });
  }
}
deployments.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

// A pull-request preview of the first app, named the way githubd names them
// (`pr-{number}-{parent}`), so the teardown action has a row to act on.
apps.push({
  ...apps[0],
  id: id(),
  slug: `pr-42-${apps[0].slug}`,
  preview_of_slug: apps[0].slug,
  preview_pr_number: 42,
  preview_pr_state: 'open',
  preview_expires_at: new Date(NOW + 7 * D).toISOString(),
  url: `https://pr-42-${apps[0].slug}.gregale.app`,
  min_instances: 0,
  status: 'active',
});
{
  const preview = apps[apps.length - 1];
  const source = deployments.find((d) => d.app_id === apps[0].id && d.status === 'live');
  if (source) deployments.push({ ...source, id: id(), app_id: preview.id });
  deployments.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

// A canary mid-rollout and a queued deployment, so the deployment controls
// (advance, reorder) have something to act on in dev.
{
  const canary = deployments.find((d) => d.app_id === apps[0].id && d.status === 'live');
  if (canary) {
    Object.assign(canary, {
      canary_preset: 'balanced',
      canary_step: 1,
      // faas's balanced ladder is 1 → 10 → 50 → 100 (pkg/api/canary/preset.go).
      canary_total_steps: 4,
      canary_step_started_at: iso(20 * 60 * 1000),
      rollout_state: 'rolling_out',
      rollout_started_at: iso(45 * 60 * 1000),
      traffic_percent: 10,
    } satisfies Partial<Deployment>);
    // A canary takes its share from the release it replaces, which stays live
    // serving the rest until the rollout completes or is rolled back.
    const predecessor = deployments.find(
      (d) => d.app_id === apps[0].id && d.status === 'superseded' && !d.scope
    );
    if (predecessor) Object.assign(predecessor, { status: 'live', traffic_percent: 90 });
  }
  const template = deployments.find((d) => d.app_id === apps[1].id);
  if (template) {
    deployments.unshift({
      ...template,
      id: id(),
      status: 'pending',
      error: null,
      error_code: null,
      created_at: iso(2 * 60 * 1000),
    });
  }
}

// apid only stores a mirror rule between two LIVE deployments, so the first
// app carries a second live row: without it the create form is unreachable.
{
  const first = deployments.find((d) => d.app_id === apps[0].id && d.status === 'live');
  // It is its own release in its own environment, serving all of that
  // environment's traffic: copying the default environment's canary verbatim
  // gave it the same image and a second "rolling out at 10%", which read as
  // the same release twice.
  if (first) {
    const mirrorId = id();
    deployments.push({
      ...first,
      id: mirrorId,
      scope: 'canary',
      created_at: iso(30 * 60 * 1000),
      image_digest: `sha256:${createHash('sha256').update(mirrorId).digest('hex')}`,
      canary_preset: 'none',
      canary_step: 0,
      canary_total_steps: 0,
      canary_step_started_at: null,
      rollout_state: 'complete',
      rollout_started_at: null,
      traffic_percent: 100,
    });
  }
}
builds.sort((a, b) => Date.parse(b.enqueued_at) - Date.parse(a.enqueued_at));

// The deployment drawer's newer fields (GET /v1/deployments/{id}): revision
// handles, why the first app's canary waits, the evidence behind another
// app's last rollout, and a zero-traffic release whose schedule could not
// start, so promote and the rollout-state panel have rows to show.
{
  const canary = deployments.find(
    (d) => d.app_id === apps[0].id && d.rollout_state === 'rolling_out' && !d.scope
  );
  if (canary)
    canary.rollout_hold = {
      kind: 'hold',
      rule: 'hold_insufficient_samples',
      summary:
        'this release 3 requests, the current one 41 (20 each needed); probes 4 and 3 so far',
      step: 1,
      traffic_percent: 10,
      window_start: iso(3 * 60 * 1000),
      window_end: iso(30 * 1000),
      candidate: { requests: 3, server_errors: 0, probe_requests: 4, probe_server_errors: 0 },
      stable: { requests: 41, server_errors: 0, probe_requests: 3, probe_server_errors: 0 },
      decided_at: iso(30 * 1000),
    };
  const decided = deployments.find((d) => d.app_id === apps[2].id && d.status === 'live');
  if (decided)
    Object.assign(decided, {
      rollout_state: 'complete',
      rollout_decision: {
        kind: 'advance',
        rule: 'advance_healthy',
        summary: 'this release 0/212 5xx, the current one 1/1890',
        step: 2,
        traffic_percent: 50,
        candidate: { requests: 212, server_errors: 0, p95_latency_ms: 184 },
        stable: { requests: 1890, server_errors: 1, p95_latency_ms: 191 },
        decided_at: iso(50 * 60 * 1000),
      },
    } satisfies Partial<Deployment>);
  const serving = deployments.find((d) => d.app_id === apps[1].id && d.status === 'live');
  if (serving) {
    const at = iso(40 * 60 * 1000);
    const dark: Deployment = {
      ...serving,
      id: id(),
      build_id: undefined,
      created_at: at,
      traffic_percent: 0,
      scheduled_release: {
        id: crypto.randomUUID(),
        app: apps[1].slug,
        deployment_id: '',
        release_at: iso(20 * 60 * 1000),
        state: 'blocked',
        outcome_code: 'release_frozen',
        outcome_detail: 'A deploy freeze was active at the scheduled time.',
        notify_channels: [],
        scheduled_by: 'design@gregale.dev',
        created_at: at,
        updated_at: iso(20 * 60 * 1000),
      },
      configuration: {
        complete: false,
        crons: {
          status: 'pending',
          reason: 'awaiting_full_traffic',
          message: 'Cron schedule changes in this release apply once it serves all traffic.',
          hint: 'This finishes on its own after promotion.',
        },
      },
    };
    dark.scheduled_release!.deployment_id = dark.id;
    deployments.unshift(dark);
    deployments.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }
  for (const app of apps) {
    const own = deployments
      .filter((d) => d.app_id === app.id)
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    own.forEach((d, i) => (d.revision = 40 + i));
  }
}

// --- Metrics -----------------------------------------------------------------

const SCALE: Record<string, number> = {
  'api-gateway': 1,
  'image-resize': 0.35,
  'webhook-router': 0.6,
  'nightly-etl': 0.02,
  'search-indexer': 0.18,
  'billing-recon': 0.05,
};
const RANGE_HOURS: Record<string, number> = {
  '5m': 1 / 12,
  '15m': 0.25,
  '1h': 1,
  '6h': 6,
  '24h': 24,
  '7d': 168,
  '15d': 360,
};

export function metricsFor(app: App, range: string): S['AppMetricsResponse'] {
  const r = (RANGE_HOURS[range] ?? 24) * (SCALE[app.slug] ?? 0.1);
  const failing = scenarioOf(app) === 'failing';
  return {
    app_id: app.id,
    range: (range in RANGE_HOURS ? range : '24h') as S['AppMetricsResponse']['range'],
    source: 'prometheus',
    as_of: iso(0),
    request_count: Math.round(r * 18_400),
    latency_p50_ms: Math.round(between(18, 42)),
    latency_p95_ms: Math.round(between(90, 180)),
    latency_p99_ms: Math.round(between(240, 520)),
    error_rate_pct: failing
      ? Number(between(12, 31).toFixed(2))
      : Number(between(0.02, 0.9).toFixed(2)),
    cold_start_pct: Number(between(1.2, 6.5).toFixed(1)),
    wake_p95_ms: Math.round(between(210, 340)),
    egress_bytes: Math.round(r * 4.1e8),
  };
}

export const routesFor = (app: App): S['AppRoutesResponse'] => ({
  slug: app.slug,
  app_id: app.id,
  routes:
    app.type === 'app'
      ? [
          '/',
          '/healthz',
          '/v1/*',
          '/v1/users/:id',
          '/v1/orders',
          '/v1/orders/:id',
          '/webhooks/stripe',
          '/static/*',
        ]
      : ['/', '/healthz', '/invoke'],
  source: 'live',
  collectors_expected: scenarioOf(app) === 'parked' ? 0 : 1,
  collectors_healthy: scenarioOf(app) === 'parked' ? 0 : 1,
  cap_hit: false,
});

// --- Per-app config ----------------------------------------------------------

const stamp = () => ({ created_at: iso(between(5, 40) * D), updated_at: iso(between(0.1, 5) * D) });

export const secrets = new Map<string, S['AppSecretResponse'][]>(
  apps.map((a) => [
    a.slug,
    [
      'DATABASE_URL',
      'STRIPE_SECRET_KEY',
      'JWT_SIGNING_KEY',
      a.type === 'app' ? 'REDIS_URL' : 'S3_SECRET',
    ].map((key): S['AppSecretResponse'] => ({
      key,
      scope: 'default',
      secret_class: 'persistent',
      kid: hex(8),
      delivery_version: 1,
      delivered_version: 1,
      delivery_status: 'delivered',
      ...stamp(),
    })),
  ])
);

export const env = new Map<string, S['AppEnvResponse'][]>(
  apps.map((a) => [
    a.slug,
    ['NODE_ENV', 'LOG_LEVEL', 'REGION', 'FEATURE_FLAGS'].map((key) => ({
      key,
      scope: 'default',
      ...stamp(),
    })),
  ])
);

export const upstreams = new Map<string, S['DataUpstreamResponse'][]>(
  apps.map((a) => [
    a.slug,
    scenarioOf(a) === 'parked'
      ? []
      : [
          { kind: 'postgres', port: 5432, host_last4: 'neon' },
          { kind: 'redis', port: 6379, host_last4: 'stsh' },
          ...(a.type === 'app' ? [{ kind: 's3', port: 443, host_last4: 'r2cf' }] : []),
        ].map((u) => ({
          id: id(),
          source: pick(['inferred', 'explicit'] as const),
          kind: u.kind as S['DataUpstreamResponse']['kind'],
          host_redacted_hash: hex(16),
          host_last4: u.host_last4,
          port: u.port,
          declared_region: 'eu-central',
          last_rtt_ms: Number(between(0.8, 9.5).toFixed(1)),
          last_probed_at: iso(between(1, 30) * 60_000),
          created_at: iso(between(5, 40) * D),
          last_seen_at: iso(between(1, 30) * 60_000),
        })),
  ])
);

export const alerts = new Map<string, S['AlertRuleResponse'][]>(
  apps.map((a) => [
    a.slug,
    [
      {
        name: 'Error rate over 5%',
        metric: 'error_rate_pct',
        comparison: 'gt',
        threshold: 5,
        window: '15m',
      },
      {
        name: 'p95 latency over 500 ms',
        metric: 'latency_p95_ms',
        comparison: 'gt',
        threshold: 500,
        window: '5m',
      },
    ].map((r) => ({
      id: id(),
      app_id: a.id,
      name: r.name,
      enabled: true,
      metric: r.metric as S['AlertRuleResponse']['metric'],
      comparison: r.comparison as S['AlertRuleResponse']['comparison'],
      threshold: r.threshold,
      window_spec: r.window as S['AlertRuleResponse']['window_spec'],
      webhook_url: 'https://hooks.slack.com/services/T0000/B0000/XXXX',
      webhook_secret_sealed_masked: '***',
      cooldown_minutes: 30,
      action: 'webhook',
      state: scenarioOf(a) === 'failing' && r.metric === 'error_rate_pct' ? 'firing' : 'ok',
      last_fired_at: scenarioOf(a) === 'failing' ? iso(22 * 60_000) : undefined,
      last_evaluated_at: iso(60_000),
      ...stamp(),
    })),
  ])
);

// One mirror rule on the first app: its live deployment shadowed to the one
// it superseded, so the summary has a real pair to compare.
export const mirrorRules = new Map<string, S['MirrorRuleResponse'][]>(
  apps.map((a) => {
    const own = deployments.filter((d) => d.app_id === a.id);
    const live = own.filter((d) => d.status === 'live');
    const source = live[0];
    const mirror = live[1];
    if (a !== apps[0] || !source || !mirror) return [a.slug, []];
    return [
      a.slug,
      [
        {
          id: id(),
          account_id: ACCOUNT_ID,
          app_id: a.id,
          source_deployment_id: source.id,
          mirror_deployment_id: mirror.id,
          percent: 25,
          enabled: true,
          include_body: false,
          allow_unsafe_methods: false,
          redact_headers: ['X-Tenant-Id'],
          always_stripped_headers: ['Authorization', 'Cookie'],
          created_at: iso(3 * D),
          updated_at: iso(3 * D),
        },
      ],
    ];
  })
);

// Tenant surfaces (ADR-100): one issued surface on the first app, one still
// pending on the second with a hostname whose TXT record is not published yet.
function tenantHostname(
  hostname: string,
  verified: boolean,
  lastError: string | null = null
): S['TenantHostnameResponse'] {
  return {
    hostname,
    challenge_token: verified ? null : `gregale-verify-${hostname.replace(/\./g, '-')}`,
    verified,
    verified_at: verified ? iso(2 * D) : null,
    last_error: lastError,
    txt_record: `_gregale-challenge.${hostname} TXT "gregale-verify-${hostname.replace(/\./g, '-')}"`,
  };
}

export const tenantSurfaces = new Map<string, S['TenantSurfaceResponse'][]>(
  apps.map((a, i) => {
    if (i > 1) return [a.slug, []];
    const issued = i === 0;
    return [
      a.slug,
      [
        {
          id: id(),
          account_id: ACCOUNT_ID,
          app_id: a.id,
          name: issued ? 'customer-domains' : 'eu-tenants',
          cert_kind: 'per_host_san',
          status: issued ? 'active' : 'pending',
          cert_state: issued ? 'issued' : 'pending',
          cert_not_after: issued ? iso(-70 * D) : undefined,
          cert_last_error: null,
          created_at: iso(12 * D),
          updated_at: iso(2 * D),
          hostnames: issued
            ? [tenantHostname('app.acme.example', true), tenantHostname('app.globex.example', true)]
            : [
                tenantHostname('shop.initech.example', true),
                tenantHostname(
                  'shop.umbrella.example',
                  false,
                  'TXT record not found at _gregale-challenge.shop.umbrella.example'
                ),
              ],
        },
      ],
    ];
  })
);

// OpenAPI documents (ADR-126 import, ADR-122 cold-boot discovery). The first
// app has an imported doc and a captured one on its live deployment.
const SAMPLE_OPENAPI: Record<string, unknown> = {
  openapi: '3.1.0',
  info: { title: 'api-gateway', version: '2.4.0' },
  paths: {
    '/orders': {
      get: { summary: 'List orders' },
      post: {
        summary: 'Create an order',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['sku', 'quantity'],
                properties: { sku: { type: 'string' }, quantity: { type: 'integer' } },
              },
            },
          },
        },
      },
    },
    '/orders/{id}': { get: { summary: 'Get an order' }, delete: { summary: 'Cancel an order' } },
    '/health': { get: { summary: 'Liveness' } },
  },
};

export const appOpenAPIDocs = new Map<string, Record<string, unknown>>([
  [apps[0].slug, SAMPLE_OPENAPI],
]);

export const deploymentOpenAPIDocs = new Map<string, Record<string, unknown>>(
  deployments
    .filter((d) => d.app_id === apps[0].id && d.status === 'live')
    .slice(0, 1)
    .map((d) => [
      d.id,
      { ...SAMPLE_OPENAPI, info: { title: 'api-gateway', version: '2.4.0-live' } },
    ])
);

// CORS presets (ADR-129): one account-wide, one scoped to the first app.
export const corsPresets: S['CorsPresetResponse'][] = [
  {
    id: id(),
    account_id: ACCOUNT_ID,
    app_id: null,
    name: 'web-clients',
    description: 'The marketing site and the console.',
    allow_origins: ['https://acme.example', 'https://app.acme.example'],
    allow_methods: ['GET', 'POST', 'OPTIONS'],
    allow_headers: ['Authorization', 'Content-Type'],
    expose_headers: [],
    allow_credentials: true,
    max_age_seconds: 600,
    created_at: iso(20 * D),
    updated_at: iso(20 * D),
  },
  {
    id: id(),
    account_id: ACCOUNT_ID,
    app_id: apps[0].id,
    name: 'public-read',
    allow_origins: ['*'],
    allow_methods: ['GET', 'HEAD'],
    allow_headers: [],
    expose_headers: ['X-Request-Id'],
    allow_credentials: false,
    max_age_seconds: 3600,
    created_at: iso(5 * D),
    updated_at: iso(5 * D),
  },
];

// The starter catalog, mirroring cmd/gregale/templates in the API.
export const templates: S['TemplateView'][] = [
  {
    name: 'hello-node',
    category: 'hello',
    description: 'minimal Node.js HTTP server — first-touch smoke test',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'app' },
  },
  {
    name: 'hello-python',
    category: 'hello',
    description: 'minimal Python HTTP server — first-touch smoke test',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'app' },
  },
  {
    name: 'hello-go',
    category: 'hello',
    description: 'minimal Go HTTP server — first-touch smoke test',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'app' },
  },
  {
    name: 'function-node',
    category: 'function',
    description: 'the Node.js function contract: one handler, one envelope',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'function', runtime: 'node22', handler: 'handler.handler' },
  },
  {
    name: 'function-python',
    category: 'function',
    description: 'the Python function contract: one handler, one envelope',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'function', runtime: 'python312', handler: 'handler.handler' },
  },
  {
    name: 'function-go',
    category: 'function',
    description: 'the Go function contract: one handler, one envelope',
    // ADR-20261206162856: needs no setup, so the wizard deploys it on create.
    deploy: { type: 'function', runtime: 'go124', handler: 'handler.go' },
  },
  {
    name: 'cron-example',
    category: 'stateless-contract',
    description: 'a handler wired to a cron trigger, with idempotent runs',
  },
  {
    name: 'cron-worker',
    category: 'stateless-contract',
    description: 'scheduled job worker with retries — bring your own schedule',
  },
  {
    name: 'webhook-receiver',
    category: 'stateless-contract',
    description: 'verify a signature, acknowledge fast, hand off to a queue',
  },
  {
    name: 's3-uploader',
    category: 'stateless-contract',
    description: 'signed-URL uploads into a bucket, no credentials in the browser',
  },
  {
    name: 'slack-bot',
    category: 'stateless-contract',
    description: 'slash commands and interactive messages over the events API',
  },
  {
    name: 'rest-api-postgres',
    category: 'stateless-contract',
    description: 'a CRUD API on managed PostgreSQL with migrations',
  },
  {
    name: 'ai-chat',
    category: 'ai',
    description: 'streaming chat over a model provider with per-request budgets',
  },
];

export const webhooks = new Map<string, S['AppWebhookResponse'][]>(
  apps.map((a) => [
    a.slug,
    [
      {
        url: 'https://ops.example.com/hooks/gregale',
        filter: ['deployment.live', 'deployment.failed'],
      },
      { url: 'https://api.pagerduty.com/v2/enqueue', filter: ['issue.created'] },
    ].map((w): S['AppWebhookResponse'] => ({
      id: id(),
      app_id: a.id,
      account_id: ACCOUNT_ID,
      target_url: w.url,
      webhook_secret_sealed_masked: '***' as const,
      event_filter: w.filter as S['AppWebhookResponse']['event_filter'],
      retry_policy: 'default' as const,
      delivery_format: 'json' as const,
      enabled: true,
      ...stamp(),
    })),
  ])
);

// --- Account-wide resources --------------------------------------------------

export const domains: S['CustomDomainResponse'][] = [
  {
    domain: 'api.acme.dev',
    app_id: apps[0].id,
    verified: true,
    verified_at: iso(31 * D),
    default: true,
  },
  { domain: 'img.acme.dev', app_id: apps[1].id, verified: true, verified_at: iso(19 * D) },
  // A Pro wildcard with no host allowlist yet, and a domain bound to one
  // environment of apps[0]'s project (mock/projects.ts acme-shop).
  { domain: '*.tenants.acme.dev', app_id: apps[0].id, verified: true, verified_at: iso(12 * D) },
  {
    domain: 'staging.acme.dev',
    app_id: apps[0].id,
    environment: 'staging',
    verified: true,
    verified_at: iso(6 * D),
  },
  {
    domain: 'hooks.acme.dev',
    app_id: apps[2].id,
    verified: false,
    challenge_token: hex(24),
    txt_record: `_gregale-challenge.hooks.acme.dev TXT "${hex(32)}"`,
  },
];

export const crons: S['CronResponse'][] = [
  {
    id: id(),
    app_id: apps[3].id,
    kind: 'http',
    schedule: '0 2 * * *',
    path: '/run',
    enabled: true,
    timezone: 'UTC',
    skip_if_running: false,
    created_at: iso(35 * D),
    last_fired_at: iso(16 * H),
  },
  {
    id: id(),
    app_id: apps[5].id,
    kind: 'http',
    schedule: '*/15 * * * *',
    path: '/reconcile',
    enabled: true,
    timezone: 'UTC',
    skip_if_running: false,
    created_at: iso(28 * D),
    last_fired_at: iso(9 * 60_000),
  },
  {
    id: id(),
    app_id: apps[4].id,
    kind: 'http',
    schedule: '0 */6 * * *',
    path: '/reindex',
    enabled: false,
    timezone: 'UTC',
    skip_if_running: false,
    created_at: iso(12 * D),
    last_fired_at: iso(3 * D),
  },
  {
    id: id(),
    app_id: apps[1].id,
    kind: 'http',
    schedule: '30 4 * * 1',
    path: '/purge-cache',
    enabled: true,
    timezone: 'UTC',
    skip_if_running: false,
    created_at: iso(20 * D),
    last_fired_at: iso(2 * D),
  },
];

export const keys: S['APIKeyResponse'][] = [
  {
    id: id(),
    org_id: ORG_ID,
    prefix: 'grg_live_7f3a',
    label: 'CI deploy',
    scopes: ['deploy:write', 'apps:read'],
    last_used_at: iso(2 * H),
    created_at: iso(60 * D),
    status: 'active',
  },
  {
    id: id(),
    org_id: ORG_ID,
    prefix: 'grg_live_c19e',
    label: 'Local CLI (emre)',
    scopes: ['admin'],
    last_used_at: iso(25 * 60_000),
    created_at: iso(14 * D),
    status: 'active',
  },
  {
    id: id(),
    org_id: ORG_ID,
    prefix: 'grg_live_02bd',
    label: 'Usage exporter',
    scopes: ['usage:read'],
    last_used_at: null,
    created_at: iso(90 * D),
    expires_at: iso(-30 * D),
    status: 'active',
  },
];

/**
 * One rule per kind that the console can meaningfully show, with the action
 * shape its kind actually takes — the earlier fixture gave every rule a
 * `route` action, so a cors rule claimed to target an app.
 */
export const edgeRules: S['EdgeRuleResponse'][] = (
  [
    {
      kind: 'route',
      host: 'api.acme.dev',
      path: '/v1/*',
      app: 0,
      action: { target_app_slug: 'api-gateway' },
    },
    {
      kind: 'rewrite',
      host: 'api.acme.dev',
      path: '/legacy/*',
      app: 0,
      action: { from: '/legacy', to: '/v1' },
    },
    {
      kind: 'throttle',
      host: 'hooks.acme.dev',
      path: '/*',
      app: 2,
      action: { requests_per_second: 50, burst: 100 },
    },
    {
      kind: 'cors',
      host: 'img.acme.dev',
      path: '/*',
      app: 1,
      action: {
        allow_origins: ['https://app.acme.dev', 'https://acme.dev'],
        allow_methods: ['GET', 'OPTIONS'],
        allow_headers: ['Authorization'],
        allow_credentials: true,
        max_age_seconds: 86400,
      },
    },
    {
      kind: 'maintenance',
      host: 'api.acme.dev',
      path: '/admin/*',
      app: 0,
      action: { retry_after_seconds: 600, message: 'Admin is down for migration.' },
    },
    {
      kind: 'headers',
      host: 'api.acme.dev',
      path: '/*',
      app: 0,
      action: {
        request_headers: [{ name: 'X-Forwarded-Tenant', value: 'acme', action: 'set' }],
        response_headers: [
          { name: 'X-Powered-By', action: 'remove' },
          { name: 'Strict-Transport-Security', value: 'max-age=63072000', action: 'set' },
        ],
      },
    },
    {
      kind: 'limit',
      host: 'img.acme.dev',
      path: '/upload',
      app: 1,
      action: { max_body_bytes: 10485760 },
    },
    {
      kind: 'geo',
      host: 'api.acme.dev',
      path: '/*',
      app: 0,
      action: { deny: ['KP'], allow: [] },
    },
  ] as {
    kind: S['EdgeRuleResponse']['kind'];
    host: string;
    path: string;
    app: number;
    action: S['EdgeRuleResponse']['action'];
  }[]
).map((r, i) => ({
  id: id(),
  account_id: ACCOUNT_ID,
  app_id: apps[r.app].id,
  match_host: r.host,
  match_path: r.path,
  match_methods: r.kind === 'cors' ? ['GET', 'OPTIONS'] : [],
  match_headers: {},
  priority: (i + 1) * 10,
  enabled: r.kind !== 'maintenance',
  kind: r.kind,
  validate_mode: 'block',
  action: r.action,
  ...stamp(),
}));

export const invocations: S['Invocation'][] = Array.from({ length: 40 }, (_, i) => {
  const app = pick(apps.filter((a) => scenarioOf(a) !== 'parked'));
  const state = pick([
    'completed',
    'completed',
    'completed',
    'completed',
    'failed',
    'pending',
    'dead_letter',
  ] as const);
  const created = i * 11 * 60_000 + int(0, 600_000);
  return {
    id: id(),
    app_id: app.id,
    account_id: ACCOUNT_ID,
    source: pick(['async_invoke', 'queue', 'cron', 'delayed_task', 'replay'] as const),
    state,
    method: 'POST',
    path: pick(['/invoke', '/run', '/reconcile', '/resize']),
    payload: { event: pick(['order.created', 'image.uploaded', 'user.signup']), id: hex(8) },
    result: state === 'completed' ? { ok: true, took_ms: int(40, 2200) } : null,
    created_at: iso(created),
    completed_at:
      state === 'completed' || state === 'failed' ? iso(created - int(120, 4000)) : null,
    instance_id: state === 'pending' ? null : id(),
    last_error:
      state === 'failed' || state === 'dead_letter'
        ? pick(['upstream timeout after 10s', 'handler returned 500', 'payload schema mismatch'])
        : null,
    attempts: state === 'dead_letter' ? 5 : int(1, 2),
  };
});

export const instances: S['InstanceResponse'][] = apps.flatMap((a) => {
  const scenario = scenarioOf(a);
  const n = scenario === 'healthy' ? int(1, 3) : 1;
  const dep = deployments.find((d) => d.app_id === a.id)!;
  return Array.from({ length: n }, () => ({
    id: id(),
    app_id: a.id,
    deployment_id: dep.id,
    state: scenario === 'parked' ? 'parked' : scenario === 'deploying' ? 'pending' : 'running',
    host_ip: `10.40.${int(0, 3)}.${int(10, 250)}`,
    ram_mb: a.ram_mb,
    // A parked row is history: it no longer holds host memory.
    resident: scenario !== 'parked',
    wake_id: `wk_${hex(6)}`,
    started_at: iso(between(0.2, 30) * H),
    last_request_at: scenario === 'parked' ? iso(14 * H) : iso(between(1, 400) * 1000),
    parked_at: scenario === 'parked' ? iso(13 * H) : null,
    min_instances_target: a.min_instances,
  }));
});

const auditKinds = [
  'api_key.created',
  'secret.set',
  'account.email_change_requested',
  'auth.login.failed',
  'app.created',
  'env.set',
  'domain.added',
  'key.deleted',
  'account.mfa_confirmed',
  'auth.session.created',
];

export const audit: S['AuditLogEntry'][] = Array.from({ length: 30 }, (_, i) => {
  const kind = auditKinds[i % auditKinds.length];
  const app = pick(apps);
  const payloads: Record<string, Record<string, unknown>> = {
    'api_key.created': { key_id: id(), scopes: ['apps:read'] },
    'key.deleted': { key_id: id() },
    'secret.set': { name: 'DATABASE_URL', app_id: app.id, scope: 'staging' },
    'app.created': { slug: app.slug, app_id: app.id },
    'env.set': { name: 'LOG_LEVEL', app_id: app.id, scope: 'default' },
    'domain.added': { domain: 'api.example.test', app_id: app.id, environment: 'production' },
    'auth.session.created': { method: 'github' },
  };
  return {
    id: id(),
    kind,
    account_id: ACCOUNT_ID,
    account_email: account.email,
    actor: kind === 'api_key.created' ? 'ci@acme.dev' : 'apid',
    received_at: iso(i * 3.7 * H + int(0, H)),
    data: payloads[kind],
  };
});

export const usage: S['UsageSummaryResponse'] = {
  month: new Date(NOW).toISOString().slice(0, 7),
  used_gb_hours: 1432.5,
  included_gb_hours: 2000,
  overage_gb_hours: 0,
  overage_cents: 0,
  used_cpu_hours: 318.2,
  used_egress_gb: 41.7,
  used_ingress_gb: 12.3,
  cold_boots: 8412,
};

export const storage: S['StorageUsageResponse'][] = apps.map((a) => ({
  app_id: a.id,
  day: new Date(NOW).toISOString().slice(0, 10),
  snapshot_bytes: Math.round(a.ram_mb * 1024 * 1024 * between(0.3, 0.8)),
  layer_bytes: int(60e6, 480e6),
}));

export const invoices: S['Invoice'][] = Array.from({ length: 6 }, (_, i) => {
  const end = new Date(NOW);
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() - i);
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const subtotal = 4900 + (i === 1 ? 1240 : 0);
  return {
    id: id(),
    provider: 'stripe',
    provider_invoice_id: `in_${hex(14)}`,
    number: `GRG-${end.getUTCFullYear()}${String(end.getUTCMonth() + 1).padStart(2, '0')}-${String(1042 - i).padStart(4, '0')}`,
    status: i === 0 ? 'open' : 'paid',
    period_start: start.toISOString(),
    period_end: end.toISOString(),
    subtotal_cents: subtotal,
    tax_cents: Math.round(subtotal * 0.19),
    total_cents: Math.round(subtotal * 1.19),
    amount_paid_cents: i === 0 ? 0 : Math.round(subtotal * 1.19),
    currency: 'eur',
    pdf_available: i !== 0,
    created_at: end.toISOString(),
  };
});

export const billingPortal: S['BillingPortalResponse'] = {
  url: null,
  payment_method: { brand: 'visa', last4: '4242', exp_month: 9, exp_year: 2028 },
};

export const orgs: S['OrgResponse'][] = [
  {
    id: ORG_ID,
    slug: 'acme-corp',
    name: 'Acme Corp',
    personal: false,
    plan: 'pro',
    status: 'active',
    created_at: iso(120 * D),
    updated_at: iso(3 * D),
  },
  {
    id: id(),
    slug: 'design',
    name: 'design',
    personal: true,
    plan: 'free',
    status: 'active',
    created_at: iso(140 * D),
    updated_at: iso(140 * D),
  },
];

export const members: S['OrgMemberResponse'][] = [
  { account_id: ACCOUNT_ID, email: account.email, role: 'owner', joined_at: iso(120 * D) },
  { account_id: id(), email: 'poyraz@acme.dev', role: 'admin', joined_at: iso(118 * D) },
  { account_id: id(), email: 'mira@acme.dev', role: 'developer', joined_at: iso(64 * D) },
  { account_id: id(), email: 'finance@acme.dev', role: 'billing', joined_at: iso(30 * D) },
];

export const invitations: S['OrgInvitationResponse'][] = [
  {
    id: id(),
    org_id: ORG_ID,
    org_slug: 'acme-corp',
    email: 'jonas@acme.dev',
    role: 'developer',
    status: 'pending',
    expires_at: iso(-6 * D),
    created_at: iso(1 * D),
  },
  {
    id: id(),
    org_id: ORG_ID,
    org_slug: 'acme-corp',
    email: 'contractor@ext.io',
    role: 'viewer',
    status: 'expired',
    expires_at: iso(2 * D),
    created_at: iso(9 * D),
  },
];

export const sessions: S['SessionInfo'][] = [
  {
    id: id(),
    account_id: ACCOUNT_ID,
    issued_ip: '185.93.2.14',
    issued_ua: 'Chrome 128 · macOS',
    issued_at: iso(2 * H),
    last_seen_at: iso(30_000),
    current_session: true,
  },
  {
    id: id(),
    account_id: ACCOUNT_ID,
    issued_ip: '185.93.2.14',
    issued_ua: 'Safari 18 · iPhone',
    issued_at: iso(3 * D),
    last_seen_at: iso(5 * H),
    current_session: false,
  },
  {
    id: id(),
    account_id: ACCOUNT_ID,
    issued_ip: '78.180.11.9',
    issued_ua: 'gregale-cli/0.9.2',
    issued_at: iso(14 * D),
    last_seen_at: iso(25 * 60_000),
    current_session: false,
  },
];

// --- Queues ------------------------------------------------------------------

export function queueState(app: App): S['QueueStateResponse'] {
  const busy = scenarioOf(app) === 'healthy';
  return {
    app_slug: app.slug,
    plan: 'pro',
    plan_cap: 10_000,
    depth: busy ? int(0, 340) : 0,
    in_flight: busy ? int(0, 12) : 0,
    oldest_pending_at: busy ? iso(int(5, 900) * 1000) : null,
    oldest_pending_age_seconds: busy ? int(5, 900) : null,
    generated_at: iso(0),
  };
}

export const queuePeek = (app: App): S['QueuePeekResponse'] => ({
  app_slug: app.slug,
  messages: Array.from({ length: scenarioOf(app) === 'healthy' ? int(3, 8) : 0 }, () => ({
    id: id(),
    created_at: iso(int(5, 900) * 1000),
    attempts: int(0, 2),
    payload: JSON.stringify({
      event: pick(['order.created', 'image.uploaded', 'user.signup']),
      id: hex(8),
    }),
  })),
});

export const queueDeadLetter = (app: App): S['QueueDeadLetterResponse'] => ({
  app_slug: app.slug,
  messages: Array.from(
    {
      length: scenarioOf(app) === 'failing' ? 4 : scenarioOf(app) === 'healthy' ? int(0, 2) : 0,
    },
    () => ({
      id: id(),
      created_at: iso(int(2, 40) * H),
      failed_at: iso(int(1, 30) * H),
      attempts: 5,
      last_error: pick([
        'handler returned 500',
        'upstream timeout after 10s',
        'payload schema mismatch',
      ]),
      payload: JSON.stringify({ event: 'order.created', id: hex(8) }),
    })
  ),
});

// --- Cron runs & webhook deliveries ------------------------------------------

export const cronRuns = new Map<string, S['CronRun'][]>(
  crons.map((c) => [
    c.id,
    Array.from({ length: c.enabled ? int(6, 12) : 2 }, (_, i) => {
      const outcome = pick([
        'success',
        'success',
        'success',
        'success',
        'failed',
        'timeout',
      ] as const);
      const started = (i + 1) * 6 * H + int(0, H);
      const dur = outcome === 'timeout' ? 30_000 : int(400, 9_000);
      return {
        id: id(),
        started_at: iso(started),
        completed_at: iso(started - dur),
        duration_ms: dur,
        outcome,
        attempts: outcome === 'failed' ? int(2, 3) : 1,
        instance_id: id(),
        error:
          outcome === 'failed'
            ? pick(['handler returned 500', 'upstream postgres: connection refused'])
            : outcome === 'timeout'
              ? 'no response within 30s'
              : null,
      };
    }),
  ])
);

export const deliveries = new Map<string, S['AppWebhookDeliveryResponse'][]>(
  [...webhooks.entries()].flatMap(([slug, hooks]) =>
    hooks.map((w) => [
      w.id,
      Array.from({ length: int(4, 9) }, (_, i) => {
        const status = pick([
          'succeeded',
          'succeeded',
          'succeeded',
          'failed',
          'dead',
          'pending',
        ] as const);
        const created = (i + 1) * 3 * H + int(0, H);
        return {
          id: id(),
          webhook_id: w.id,
          app_id: appBySlug(slug)?.id ?? '',
          account_id: ACCOUNT_ID,
          event: pick(w.event_filter.length ? w.event_filter : ['build.succeeded']),
          payload: { app: slug, deployment_id: id() },
          attempt: status === 'dead' ? 7 : status === 'failed' ? int(1, 4) : 1,
          status,
          last_error:
            status === 'failed' || status === 'dead'
              ? pick(['HTTP 503', 'timeout after 10s', 'HTTP 401'])
              : undefined,
          last_response_code: status === 'succeeded' ? 200 : status === 'failed' ? 503 : undefined,
          next_attempt_at: iso(-int(1, 30) * 60_000),
          delivered_at: status === 'succeeded' ? iso(created - 800) : undefined,
          created_at: iso(created),
          updated_at: iso(created - 800),
        };
      }),
    ])
  )
);

// --- Logs --------------------------------------------------------------------

const LOG_PATHS = [
  '/v1/orders',
  '/v1/users/42',
  '/healthz',
  '/v1/orders/9f2a',
  '/webhooks/stripe',
  '/invoke',
];

/** Per-plan archive retention, in days. Free has no archive at all. */
export const ARCHIVE_RETENTION_DAYS: Record<string, number> = {
  free: 0,
  hobby: 7,
  pro: 30,
  scale: 90,
};

export interface LogFrame {
  ts: string;
  level: 'info' | 'warn' | 'error';
  instance_id: string;
  msg: string;
}

/**
 * One structured frame, the way the spec describes the stream: a level, the
 * instance that emitted it, and a message. The earlier fixture sent a plain
 * text line, which meant the console had nothing to colour or filter on.
 */
export function logFrame(app: App): LogFrame {
  const instance = instances.find((i) => i.app_id === app.id)?.id ?? id();
  // An app the fleet considers failing says so in its output, which is also
  // what makes the error view worth looking at in the mock.
  const failing = scenarioOf(app) === 'failing';
  const roll = rand() * (failing ? 0.35 : 1);
  const base = { ts: new Date().toISOString(), instance_id: instance };

  if (roll < 0.06)
    return { ...base, level: 'warn', msg: `upstream postgres slow query 412ms stmt=select_orders` };
  if (roll < 0.09)
    return { ...base, level: 'error', msg: 'handler panic: nil pointer dereference (recovered)' };
  if (roll < 0.12) return { ...base, level: 'info', msg: 'wake cold snapshot=restore 214ms' };

  const status = rand() < 0.94 ? 200 : pick([201, 204, 400, 404, 500]);
  return {
    ...base,
    level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
    msg: `${pick(['GET', 'GET', 'POST', 'PUT'])} ${pick(LOG_PATHS)} ${status} ${int(3, 240)}ms`,
  };
}

/* --- Empty workspace --------------------------------------------------------
   `MOCK_EMPTY=1` boots the same account with nothing in it, which is the
   state a real first sign-in lands on and the one the console has always been
   hardest to see. Built first and cleared afterwards rather than branched at
   every seed: the fixtures reference each other, and half of them would have
   to grow a "unless empty" case.
   ---------------------------------------------------------------------------- */

// --- Cron occurrences and command runs ----------------------------------------
//
// Built without the seeded generator, so adding them moves no other fixture.
// Occurrences are the scheduler's decision per nominal fire time (newest
// first); a command cron's runs are app tasks, which can be cancelled.

const MIN = 60_000;
const fixedUuid = (n: number) =>
  `${(0x5c0e0000 + n).toString(16)}-7a1d-4c3b-9e2f-${(0x1d40c7a3b000 + n).toString(16)}`;

/** A command cron every five minutes, skipping a time while a run is still going. */
const commandCron: S['CronResponse'] = {
  id: '7f3c2a9e5b1d4c8fa6e09b2d3c4f5a61',
  app_id: apps[3].id,
  kind: 'command',
  schedule: '*/5 * * * *',
  command: ['bin/sync-search-index', '--incremental'],
  command_shell: false,
  timeout_seconds: 600,
  max_output_bytes: 1_048_576,
  retry_max: 0,
  retry_backoff_seconds: 60,
  enabled: true,
  timezone: 'UTC',
  skip_if_running: true,
  created_at: iso(9 * D),
  last_fired_at: null,
};
crons.push(commandCron);

const POLICY: S['SchedulePolicy'] = { version: 1, overlap: 'allow', missed_runs: 'skip' };
const SKIP_POLICY: S['SchedulePolicy'] = { version: 1, overlap: 'skip', missed_runs: 'skip' };
const at = (ms: number) => new Date(ms).toISOString();

export const cronOccurrences = new Map<string, S['ScheduleOccurrenceResponse'][]>();
export const cronTasks = new Map<string, S['AppTaskResponse']>();

{
  // HTTP crons: one settled decision per seeded run, plus the two decisions a
  // run never comes from, on the busiest cron.
  for (const [index, cron] of crons.entries()) {
    if (cron.kind !== 'http') continue;
    const rows = (cronRuns.get(cron.id) ?? []).map((run, i): S['ScheduleOccurrenceResponse'] => {
      const scheduled = Math.floor(Date.parse(run.started_at) / MIN) * MIN;
      return {
        id: fixedUuid(index * 64 + i),
        schedule_revision: 1,
        scheduled_for: at(scheduled),
        schedule_policy: POLICY,
        status:
          run.outcome === 'success'
            ? 'succeeded'
            : run.outcome === 'running'
              ? 'running'
              : 'failed',
        invocation_id: run.id,
        started_at: run.started_at,
        ...(run.completed_at ? { finished_at: run.completed_at } : {}),
        created_at: at(scheduled),
      };
    });
    cronOccurrences.set(cron.id, rows);
  }
  const busiest = crons.find((c) => c.schedule === '*/15 * * * *');
  const busiestRows = busiest ? cronOccurrences.get(busiest.id) : undefined;
  if (busiestRows?.length) {
    const first = Date.parse(busiestRows[0].scheduled_for);
    busiestRows.splice(
      1,
      0,
      {
        id: fixedUuid(900),
        schedule_revision: 1,
        scheduled_for: at(first - 15 * MIN),
        start_deadline_at: at(first - 14 * MIN),
        schedule_policy: { ...POLICY, start_deadline_seconds: 60 },
        status: 'missed_deadline',
        reason: 'start deadline expired before the scheduler could dispatch the occurrence',
        finished_at: at(first - 14 * MIN),
        created_at: at(first - 15 * MIN),
      },
      {
        id: fixedUuid(901),
        schedule_revision: 1,
        scheduled_for: at(first - 30 * MIN),
        schedule_policy: { ...POLICY, missed_runs: 'coalesce_latest' },
        status: 'coalesced',
        reason: 'an older missed occurrence was coalesced into the latest due occurrence',
        finished_at: at(first - 15 * MIN),
        created_at: at(first - 30 * MIN),
      }
    );
  }

  // The command cron: the newest time is still running, the one before it
  // finished, and a time that came while a long run was going was skipped.
  const latest = Math.floor(NOW / (5 * MIN)) * 5 * MIN;
  const plan: {
    status: S['ScheduleOccurrenceResponse']['status'];
    took?: number;
    code?: string;
  }[] = [
    { status: 'running' },
    { status: 'succeeded', took: 46_000 },
    { status: 'succeeded', took: 51_000 },
    { status: 'skipped_overlap' },
    { status: 'succeeded', took: 388_000 },
    { status: 'failed', took: 12_000, code: 'index_conflict' },
    { status: 'succeeded', took: 44_000 },
  ];
  const runs: S['CronRun'][] = [];
  const rows = plan.map((step, i): S['ScheduleOccurrenceResponse'] => {
    const scheduled = latest - i * 5 * MIN;
    const started = scheduled + 2_000;
    const finished = step.took ? started + step.took : undefined;
    const row: S['ScheduleOccurrenceResponse'] = {
      id: fixedUuid(1000 + i),
      schedule_revision: 3,
      scheduled_for: at(scheduled),
      schedule_policy: SKIP_POLICY,
      status: step.status,
      created_at: at(scheduled),
    };
    if (step.status === 'skipped_overlap') {
      row.reason = 'an earlier task for this cron is still active';
      row.blocking_occurrence_id = fixedUuid(1000 + i + 1);
      row.finished_at = at(scheduled);
      return row;
    }
    const taskId = fixedUuid(2000 + i);
    row.app_task_id = taskId;
    row.started_at = at(started);
    if (finished) row.finished_at = at(finished);
    if (step.code) row.outcome_code = step.code;
    const failed = step.status === 'failed';
    cronTasks.set(taskId, {
      id: taskId,
      app_id: commandCron.app_id,
      deployment_id: fixedUuid(3000),
      deployment_scope: 'production',
      kind: 'cron',
      command: commandCron.command ?? [],
      command_shell: false,
      status: step.status === 'running' ? 'running' : failed ? 'failed' : 'succeeded',
      timeout_seconds: 600,
      max_output_bytes: 1_048_576,
      attempt_count: 1,
      output_truncated: false,
      exit_code: finished ? (failed ? 1 : 0) : null,
      ...(step.code ? { outcome_code: step.code } : {}),
      started_at: at(started),
      finished_at: finished ? at(finished) : null,
      created_at: at(started),
      updated_at: at(finished ?? started),
    });
    runs.push({
      id: taskId,
      task_id: taskId,
      started_at: at(started),
      completed_at: finished ? at(finished) : null,
      duration_ms: step.took ?? null,
      outcome: step.status === 'running' ? 'running' : failed ? 'failed' : 'success',
      attempts: 1,
      error: failed ? 'exit status 1: duplicate document id in batch 4' : null,
    });
    return row;
  });
  cronOccurrences.set(commandCron.id, rows);
  cronRuns.set(commandCron.id, runs);
  commandCron.last_fired_at = at(latest);
}

export const EMPTY = process.env.MOCK_EMPTY === '1';

if (EMPTY) {
  for (const list of [
    apps,
    deployments,
    builds,
    domains,
    crons,
    keys,
    edgeRules,
    invocations,
    instances,
    audit,
    storage,
    invoices,
    invitations,
  ] as { length: number }[]) {
    list.length = 0;
  }
  for (const map of [secrets, env, upstreams, alerts, webhooks]) map.clear();
  account.app_count = 0;
  account.usage_gb_hours = 0;
  // A first sign-in has not connected GitHub yet; the mock's
  // POST /dashboard/install/connect grants the installation on demand.
  account.github_install_id = null;
  Object.assign(usage, {
    used_gb_hours: 0,
    overage_gb_hours: 0,
    overage_cents: 0,
    used_cpu_hours: 0,
    used_egress_gb: 0,
    used_ingress_gb: 0,
    cold_boots: 0,
  });
}

/**
 * A day of archived lines for one instance, replayed from "S3".
 *
 * Seeded off the instance and the date so the same day always reads the same
 * way — an archive that changed between two reads would be a strange thing to
 * design against.
 */
export function archivedDay(instance: string, date: string): LogFrame[] {
  let h = 0;
  for (const ch of `${instance}:${date}`) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const next = () => {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    return h / 0x7fffffff;
  };
  const count = 25 + Math.floor(next() * 60);
  return Array.from({ length: count }, (_, i) => {
    const roll = next();
    const minute = Math.floor((i / count) * 1440);
    const ts = `${date}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00.000Z`;
    if (roll < 0.05)
      return {
        ts,
        level: 'error' as const,
        instance_id: instance,
        msg: 'handler returned 500 after 10s',
      };
    if (roll < 0.12)
      return {
        ts,
        level: 'warn' as const,
        instance_id: instance,
        msg: 'upstream postgres slow query 512ms',
      };
    return {
      ts,
      level: 'info' as const,
      instance_id: instance,
      msg: `${roll < 0.5 ? 'GET' : 'POST'} ${LOG_PATHS[Math.floor(next() * LOG_PATHS.length)]} 200 ${Math.floor(next() * 200) + 5}ms`,
    };
  });
}

/**
 * A build's output, in the shape the log decoder already understands.
 *
 * A failed build ends on the reason it failed, because that is the question a
 * failed build actually raises and the console could not answer it.
 */
export function buildLog(
  slug: string,
  status: string,
  digest: string,
  failureClass?: string
): LogFrame[] {
  const at = (i: number) => new Date(NOW - (40 - i) * 1000).toISOString();
  const frames: LogFrame[] = [
    { ts: at(0), level: 'info', instance_id: '', msg: `#1 resolving source for ${slug}` },
    { ts: at(1), level: 'info', instance_id: '', msg: '#2 detected runtime from manifest' },
    { ts: at(2), level: 'info', instance_id: '', msg: '#3 restoring dependency cache' },
    { ts: at(3), level: 'info', instance_id: '', msg: '#4 installing dependencies' },
    { ts: at(4), level: 'info', instance_id: '', msg: '#5 running build' },
  ];
  if (status === 'failed') {
    // The reason has to agree with the failure class on the row beside it.
    const reason: Record<string, [string, string]> = {
      oom: ['fatal: out of memory while bundling', '#5 killed (OOM, 2048 MB)'],
      timeout: ['still running after 600s', '#5 cancelled: build timeout'],
      infra: ['builder lost connection to the registry', '#5 aborted: infrastructure error'],
      user_error: ['error: cannot find module "./config"', '#5 exited with code 1'],
    };
    const [detail, exit] = reason[failureClass ?? 'user_error'] ?? reason.user_error;
    frames.push(
      { ts: at(5), level: 'error', instance_id: '', msg: detail },
      { ts: at(6), level: 'error', instance_id: '', msg: exit },
      { ts: at(7), level: 'error', instance_id: '', msg: 'build failed' }
    );
    return frames;
  }
  frames.push(
    { ts: at(5), level: 'info', instance_id: '', msg: '#6 exporting layers' },
    { ts: at(6), level: 'info', instance_id: '', msg: `#7 wrote ${digest.slice(0, 19)}…` },
    { ts: at(7), level: 'info', instance_id: '', msg: 'build succeeded' }
  );
  return frames;
}

// Curated display metadata only; these fixtures never contain environment values.
export const orgActivity: S['OrgActivityResponse'][] = apps.flatMap((app, appIndex) => {
  const release = deployments.find((deployment) => deployment.app_id === app.id)?.id;
  const kinds = [
    'deploy.requested',
    'app.deployed',
    'deploy.failed',
    'app.config_updated',
    'env.set',
    'domain.added',
    'domain.tls_issued',
  ];
  return Array.from({ length: 63 }, (_, index) => {
    const kind = kinds[index % kinds.length];
    const deploy = kind.startsWith('deploy.') || kind === 'app.deployed';
    const domain = kind.startsWith('domain.');
    return {
      id: String((apps.length - appIndex) * 1000 - index),
      app_id: app.id,
      ...(deploy && release ? { deployment_id: release } : {}),
      occurred_at: iso(index * H + appIndex * 60_000),
      kind,
      summary: `${app.slug}: ${kind === 'domain.tls_issued' ? 'TLS certificate issued' : kind === 'app.config_updated' ? 'Application settings updated' : kind === 'env.set' ? 'Environment key LOG_LEVEL updated' : kind.replace('.', ' ')}`,
      actor: {
        type: domain ? ('system' as const) : deploy ? ('github' as const) : ('user' as const),
        label: domain ? 'Certificate manager' : deploy ? 'GitHub Actions' : account.email,
      },
      resource: {
        type: domain ? 'domain' : deploy ? 'deployment' : 'app',
        label: domain ? `${app.slug}.example.com` : app.slug,
        ...(deploy && release ? { id: release } : {}),
      },
      data:
        kind === 'env.set'
          ? { key: 'LOG_LEVEL', scope: 'default' }
          : kind === 'app.config_updated'
            ? { changes: [{ field: 'idle_timeout_s' }] }
            : {},
    };
  });
});
