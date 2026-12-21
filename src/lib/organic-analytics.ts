import type { App, Deployment } from './api/queries';
import type { operations } from './api/schema';

type OrganicEvent =
  operations['recordOrganicConversion']['requestBody']['content']['application/json'];
type Engine = OrganicEvent['engine'];
type Landing = OrganicEvent['landing'];

// Fixed labels keep untrusted URLs, search terms and repository names out of analytics.
// Focus pages get their own rows. Other public pages roll up by section.
const pages = new Map<string, Landing>([
  ['/', 'home'],
  ['/articles/free-docker-container-hosting', 'docker_hosting'],
  ['/articles/free-backend-hosting-tiers-compared', 'free_backend'],
  ['/articles/free-discord-bot-hosting-24-7', 'discord_hosting'],
  ['/articles/railway-alternatives', 'railway_alternatives'],
  ['/articles/railway-json-config-as-code-deprecated', 'railway_migration'],
  ['/vs/railway', 'railway_comparison'],
  ['/articles/managed-postgres-pricing-compared', 'postgres_pricing'],
  ['/docs/postgres', 'postgres_docs'],
  ['/articles/mcp-server-hosting', 'mcp_comparison'],
  ['/features/mcp-hosting', 'mcp_hosting'],
  ['/articles/websockets-scale-to-zero-platforms-compared', 'websocket_comparison'],
  ['/features/realtime-scale-to-zero', 'realtime_hosting'],
  ['/solutions/scale-to-zero-apis', 'scale_to_zero'],
  ['/articles/cloud-run-timeout-limit', 'cloud_run_timeout'],
  ['/articles/context-deadline-exceeded', 'go_deadline'],
  ['/will-it-run', 'compatibility'],
  ['/pricing', 'pricing'],
  ['/templates', 'templates'],
  ['/integrations/claude-code', 'integration_claude_code'],
  ['/integrations/chatgpt', 'integration_chatgpt'],
  ['/integrations', 'docs'],
  ['/integrations/codex', 'docs'],
  ['/integrations/cursor', 'docs'],
  ['/integrations/vscode', 'docs'],
]);
const sections: Landing[] = [
  'articles',
  'docs',
  'features',
  'solutions',
  'research',
  'vs',
  'tools',
];
const labels = new Set([...pages.values(), ...sections]);

// Match exact HTTPS hosts. A visit to an integration guide can come from any source.
const assistants = new Map<string, Engine>([
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['claude.ai', 'claude'],
  ['perplexity.ai', 'perplexity'],
  ['www.perplexity.ai', 'perplexity'],
  ['gemini.google.com', 'gemini'],
  ['copilot.microsoft.com', 'copilot'],
]);
const engines = new Map<string, Engine>([
  ...assistants,
  ['www.google.com', 'google'],
  ['google.com', 'google'],
  ['www.google.com.tr', 'google'],
  ['www.google.co.uk', 'google'],
  ['www.google.co.in', 'google'],
  ['www.google.com.br', 'google'],
  ['www.google.de', 'google'],
  ['www.google.fr', 'google'],
  ['www.google.ca', 'google'],
  ['www.google.co.jp', 'google'],
  ['www.google.com.au', 'google'],
  ['www.bing.com', 'other'],
  ['bing.com', 'other'],
  ['duckduckgo.com', 'other'],
  ['html.duckduckgo.com', 'other'],
  ['search.yahoo.com', 'other'],
  ['search.brave.com', 'other'],
  ['www.ecosia.org', 'other'],
  ['yandex.com', 'other'],
  ['yandex.ru', 'other'],
]);
const sources = new Set(engines.values());
const key = 'gregale.organic.v1';
const lifetime = 24 * 60 * 60 * 1000;
type Visit = {
  engine: Engine;
  landing: Landing;
  started: number;
  clicked?: boolean;
  attempted?: boolean;
  // Used only to match the signed-in account in this tab. Never sent.
  owner?: string;
};

function landingLabel(path: string) {
  const section = path.split('/')[1];
  return pages.get(path.replace(/\/$/, '') || '/') ?? sections.find((label) => label === section);
}

function campaign(url: URL) {
  for (const [name, value] of url.searchParams) {
    if (/^(gclid|dclid|gbraid|wbraid|msclkid|fbclid|ttclid|yclid)$/i.test(name)) return true;
    if (/^utm_medium$/i.test(name) && value.toLowerCase() !== 'organic') return true;
  }
  return false;
}

export function clearOrganicVisit() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Storage is optional.
  }
}

// No fallback identifiers or cookies when session storage is unavailable.
function withVisit(run: (visit: Visit | undefined) => void) {
  if (!import.meta.env.PROD || typeof window === 'undefined') return;
  try {
    if (location.origin !== 'https://gregale.dev') return;
    if (
      navigator.doNotTrack === '1' ||
      ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
    ) {
      clearOrganicVisit();
      return;
    }
    const stored = sessionStorage.getItem(key);
    const visit: Visit | null = stored && JSON.parse(stored);
    if (
      visit &&
      sources.has(visit.engine) &&
      labels.has(visit.landing) &&
      Number.isFinite(visit.started) &&
      visit.started <= Date.now() &&
      Date.now() - visit.started < lifetime
    ) {
      run(visit);
    } else {
      if (stored) clearOrganicVisit();
      run(undefined);
    }
  } catch {
    // A blocked request, disabled storage or invalid record cannot affect the app.
    clearOrganicVisit();
  }
}

function send(event: OrganicEvent) {
  // Avoid the authenticated API client. Telemetry has no account context
  // and must not add credentials, the current path, or a redirect target.
  return fetch('/v1/analytics/organic', {
    method: 'POST',
    mode: 'same-origin',
    credentials: 'omit',
    referrerPolicy: 'origin',
    redirect: 'error',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  });
}

// Older API builds reject unrecognized labels with 400 before incrementing a
// counter. A successful fallback keeps this visit in the same aggregate
// through signup and first deployment, even if the API upgrades mid-visit.
// Never replay an ambiguous network error, rate limit or server failure.
const legacyLandings = new Map<Landing, Landing>([
  ['integration_chatgpt', 'docs'],
  ['integration_claude_code', 'docs'],
  ['free_backend', 'articles'],
  ['discord_hosting', 'articles'],
]);

function record(stage: OrganicEvent['stage'], visit: Visit) {
  if (stage === 'organic_first_deploy') clearOrganicVisit();
  else sessionStorage.setItem(key, JSON.stringify(visit));
  const { engine, landing } = visit;
  void send({ stage, engine, landing })
    .then(async (response) => {
      if (response.status !== 400) return;
      const group = engine === 'google' ? 'google' : 'other';
      const section = legacyLandings.get(landing) ?? landing;
      if (group === engine && section === landing) return;
      const fallback = await send({ stage, engine: group, landing: section });
      if (fallback.status !== 204 || stage !== 'organic_landing') return;
      // A slow reply must not restore a cleared visit or discard newer signup state.
      withVisit((current) => {
        if (
          current?.started === visit.started &&
          current.engine === engine &&
          current.landing === landing
        ) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ ...current, engine: group, landing: section })
          );
        }
      });
    })
    .catch(() => {});
}

// Run once on document entry.
// Retain the original landing across internal navigations and OAuth returns.
export function organicEntry(signedIn: boolean) {
  withVisit((visit) => {
    const url = new URL(location.href);
    const landing = landingLabel(url.pathname);
    if (campaign(url)) return clearOrganicVisit();
    if (!landing || signedIn || visit) return;
    const from = document.referrer ? new URL(document.referrer) : null;
    // Apps can omit the referrer. In that case accept one known assistant
    // host or name, never an arbitrary source tag or a conversation URL.
    const tags = url.searchParams.getAll('utm_source');
    const tag = tags.length === 1 ? tags[0].toLowerCase() : '';
    const engine = from
      ? from.protocol === 'https:' && engines.get(from.host)
      : (assistants.get(tag) ?? Array.from(assistants.values()).find((label) => label === tag));
    if (engine) record('organic_landing', { engine, landing, started: Date.now() });
  });
}

export function organicProductClick(event: Event) {
  if (!(event.target instanceof Element) || !landingLabel(location.pathname)) return;
  const link = event.target.closest(event.type === 'submit' ? 'form[action]' : 'a[href]');
  if (!(link instanceof HTMLAnchorElement || link instanceof HTMLFormElement)) return;
  withVisit((visit) => {
    if (!visit || visit.clicked || visit.owner) return;
    const target = new URL(link instanceof HTMLAnchorElement ? link.href : link.action);
    if (target.origin !== location.origin || target.pathname === location.pathname) return;
    if (
      /^\/(pricing|signup|will-it-run|templates|deploy|features|solutions|vs)(\/|$)/.test(
        target.pathname
      )
    ) {
      record('organic_product_click', { ...visit, clicked: true });
    }
  });
}

export function organicSignupAttempt() {
  withVisit((visit) => {
    if (visit && !visit.owner)
      sessionStorage.setItem(key, JSON.stringify({ ...visit, attempted: true }));
  });
}

// A successful POST /signup may just log an existing user in. Older API
// builds omit created_at, so skip those visits instead of guessing.
export function organicAccount(account: { id: string; created_at?: string }) {
  withVisit((visit) => {
    if (!visit || !account.id) return;
    if (visit.owner) {
      if (visit.owner !== account.id) clearOrganicVisit();
      return;
    }
    if (!visit.attempted || !account.created_at) return clearOrganicVisit();
    const created = Date.parse(account.created_at);
    if (!Number.isFinite(created) || created < visit.started || created > Date.now() + 60_000) {
      clearOrganicVisit();
      return;
    }
    record('organic_signup', { ...visit, owner: account.id });
  });
}

export function organicLive(account: string, status: string) {
  if (!account || status !== 'live') return;
  withVisit((visit) => {
    if (visit?.owner === account) record('organic_first_deploy', visit);
  });
}

export function organicDeploymentHistory(
  account: { id: string; created_at?: string },
  apps: Pick<App, 'id' | 'preview_of_slug' | 'preview_pr_number'>[],
  deployments: Pick<Deployment, 'app_id' | 'status' | 'created_at'>[]
) {
  withVisit((visit) => {
    if (!visit?.owner || visit.owner !== account.id || !account.created_at) return;
    const created = Date.parse(account.created_at);
    const eligible = new Set(
      apps
        .filter((app) => !app.preview_of_slug && app.preview_pr_number == null)
        .map((app) => app.id)
    );
    if (
      deployments.some(
        (d) => d.status === 'live' && eligible.has(d.app_id) && Date.parse(d.created_at) >= created
      )
    ) {
      record('organic_first_deploy', visit);
    }
  });
}
