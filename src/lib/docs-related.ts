import { FEATURES } from './features.ts';
import { INTEGRATIONS } from './integrations.ts';
import { SOLUTIONS } from './solutions.ts';

/**
 * The API reference groups that hold the endpoints behind a guide, by docs
 * slug. A group is listed only when the guide covers what the group manages.
 *
 * The 2026-12-06 Ahrefs audit found 49 API reference pages, 8 feature pages and
 * a solution page reachable from one internal link each (their index). These
 * links, and the feature and solution links below, come from the guides that
 * already describe the same thing.
 */
export const GUIDE_API_GROUPS: Readonly<Record<string, readonly { id: string; title: string }[]>> =
  {
    apps: [{ id: 'apps', title: 'Apps API' }],
    releases: [
      { id: 'deployments', title: 'Deployments API' },
      { id: 'deploydiff', title: 'Deploy diff API' },
    ],
    'release-controls': [{ id: 'deployments', title: 'Deployments API' }],
    rollouts: [
      { id: 'deployments', title: 'Deployments API' },
      { id: 'mirror', title: 'Traffic mirroring API' },
    ],
    'project-releases': [{ id: 'projects', title: 'Projects API' }],
    'environment-promotion': [{ id: 'projects', title: 'Projects API' }],
    'multi-service': [{ id: 'projects', title: 'Projects API' }],
    functions: [{ id: 'invocations', title: 'Invocations API' }],
    'event-driven': [
      { id: 'events', title: 'Events API' },
      { id: 'delayed-tasks', title: 'Delayed tasks API' },
      { id: 'triggers', title: 'Triggers API' },
      { id: 'webhooks', title: 'Webhooks API' },
    ],
    jobs: [{ id: 'jobs', title: 'Jobs API' }],
    crons: [{ id: 'crons', title: 'Crons API' }],
    secrets: [{ id: 'secrets', title: 'Secrets API' }],
    env: [{ id: 'env', title: 'Environment variables API' }],
    networking: [{ id: 'networking', title: 'Networking API' }],
    'internal-services': [{ id: 'networking', title: 'Networking API' }],
    'edge-rules': [
      { id: 'edge-rules', title: 'Edge rules API' },
      { id: 'cors-presets', title: 'CORS presets API' },
    ],
    cache: [{ id: 'edge-rules', title: 'Edge rules API' }],
    'object-storage': [{ id: 'storage', title: 'Storage API' }],
    postgres: [{ id: 'managed-postgres', title: 'Managed Postgres API' }],
    'custom-domains': [
      { id: 'domains', title: 'Domains API' },
      { id: 'tenant-surfaces', title: 'Tenant surfaces API' },
    ],
    logs: [{ id: 'observability', title: 'Observability API' }],
    alerts: [{ id: 'alert-rules', title: 'Alert rules API' }],
    'inbound-webhooks': [{ id: 'inbound-webhooks', title: 'Inbound webhooks API' }],
    realtime: [{ id: 'realtime', title: 'Realtime API' }],
    'preview-environments': [{ id: 'previews', title: 'Previews API' }],
    dev: [{ id: 'dev', title: 'Development sessions API' }],
    'mcp-hosting': [{ id: 'mcp', title: 'MCP API' }],
    'stored-workflows': [{ id: 'workflows', title: 'Workflows API' }],
    'code-workflows': [{ id: 'workflows', title: 'Workflows API' }],
    'outbound-integrations': [{ id: 'outbound', title: 'Outbound API' }],
    'registry-credentials': [{ id: 'registry', title: 'Private registries API' }],
    'static-egress-ip': [{ id: 'security', title: 'Security API' }],
    security: [{ id: 'security', title: 'Security API' }],
    billing: [
      { id: 'billing', title: 'Billing API' },
      { id: 'usage', title: 'Usage API' },
    ],
    'cost-controls': [{ id: 'billing', title: 'Billing API' }],
    account: [
      { id: 'account', title: 'Account API' },
      { id: 'orgs', title: 'Organizations API' },
    ],
    auth: [
      { id: 'auth', title: 'Auth API' },
      { id: 'mfa', title: 'MFA API' },
    ],
    agents: [{ id: 'keys', title: 'API keys API' }],
    'deploy-from-github': [{ id: 'github', title: 'GitHub API' }],
    'deploy-from-source': [{ id: 'uploads', title: 'Uploads API' }],
    'api-hosting-openapi': [
      { id: 'openapi-import', title: 'OpenAPI import API' },
      { id: 'openapi-discovery', title: 'OpenAPI discovery API' },
    ],
    'queue-pull-leases': [{ id: 'queues', title: 'Queues API' }],
    tracing: [{ id: 'telemetry', title: 'Telemetry API' }],
    faas_openapi_spec: [{ id: 'meta', title: 'Meta API' }],
    'cli-operations': [{ id: 'operations', title: 'Operations API' }],
    'scale-to-zero': [{ id: 'instances', title: 'Instances API' }],
    troubleshooting: [{ id: 'support', title: 'Support API' }],
  };

/**
 * Appends links from a guide to the feature and solution pages that cite it
 * and to the API reference groups behind it, for the page and its Markdown copy.
 */
export function withPlatformLinks(slug: string, source: string): string {
  // These vendored guides still describe the older CLI-based plugin.
  if ((slug === 'agents' || slug === 'claude-code') && source.includes('gregale@gregale\n')) {
    source = source.replace(
      /^(## (?:Install the Claude Code plugin|The Gregale plugin \(preview\)))$/m,
      '$1\n\n> For the current hosted plugin, follow [Deploy with Claude Code](/integrations/claude-code). The commands below install the earlier CLI-based plugin.'
    );
  }
  const lines = [
    ...(slug === 'agents' ? ['- [All AI coding agent integrations](/integrations)'] : []),
    ...INTEGRATIONS.filter(
      (guide) => slug === 'agents' || guide.path === `/integrations/${slug}`
    ).map((guide) => `- [${guide.client} setup and walkthrough](${guide.path})`),
    ...FEATURES.filter((feature) => feature.docSlugs.some((doc) => doc.slug === slug)).map(
      (feature) => `- Feature: [${feature.title}](/features/${feature.slug})`
    ),
    ...SOLUTIONS.filter((solution) => solution.docSlugs.some((doc) => doc.slug === slug)).map(
      (solution) => `- Solution: [${solution.title}](/solutions/${solution.slug})`
    ),
    ...(GUIDE_API_GROUPS[slug] ?? []).map(
      (group) => `- API reference: [${group.title}](/docs/api/${group.id})`
    ),
  ];
  return lines.length ? `${source.trimEnd()}\n\n## Related pages\n\n${lines.join('\n')}\n` : source;
}
