/**
 * Customer-facing title and description for each API reference group.
 *
 * The vendored spec's tag descriptions are written for the platform's own
 * engineers: some are one short phrase, some run to 600 characters of
 * implementation notes. Each group page uses its description as the visible
 * intro and as the meta description, so this table gives every group one
 * plain sentence of 110–160 characters (what a search snippet shows), and
 * fixes titles that a mechanical tag-to-title conversion gets wrong.
 *
 * Keyed by group id (the URL slug). `build.test.ts` fails when the spec gains
 * a group that has no entry here.
 */
export const GROUP_COPY: Record<string, { title?: string; description: string }> = {
  apps: {
    description:
      'Create, configure, scale and delete apps, run commands in them, and read their request analytics, issues and custom metrics.',
  },
  deployments: {
    description:
      'Fetch deployments, compare releases, promote or roll back, manage release gates, deploy freezes and aliases, and read the audit trail.',
  },
  projects: {
    description:
      'Scan a repository into a multi-service project, deploy and promote its workloads between environments, and track project migrations.',
  },
  invocations: {
    description:
      'Invoke an app synchronously or asynchronously and wait for the result, and inspect the quotas and readiness of durable entities.',
  },
  jobs: {
    description:
      'Create run-to-completion jobs, start runs from an OCI image, stream task output, cancel runs, and read their retries and exit codes.',
  },
  crons: {
    description:
      "Schedule HTTP requests or deployment commands, update or delete crons, and read each run's output and status or cancel a run.",
  },
  queues: {
    description:
      'Send, receive and acknowledge messages on per-app FIFO queues, send up to 100 at once, and feed them from a PostgreSQL outbox.',
  },
  secrets: {
    description:
      'Set, list, re-seal and delete sealed app secrets. Values are encrypted at rest and injected into the app when it wakes.',
  },
  networking: {
    description:
      'Create private networks and peerings, attach apps to them, and read the public keys that verify service-caller assertions.',
  },
  'edge-rules': {
    description:
      'Manage per-app edge rules for routing, redirects, headers, CORS, JWT checks, IP and geo filters, WAF rules and response caching.',
  },
  storage: {
    description:
      'Create private object storage buckets, grant API keys access to them, and set up authenticated upload routes for your app.',
  },
  'managed-postgres': {
    description:
      'Create, inspect and delete managed PostgreSQL databases, check plan and region support, and bind databases to app workloads.',
  },
  observability: {
    description:
      "Search an app's logs, save searches, build custom dashboards, export logs to HTTP or OTLP endpoints and acknowledge incidents.",
  },
  webhooks: {
    description:
      'Send signed outbound webhooks from an app to your endpoints with retries and backoff, and inspect or retry each delivery attempt.',
  },
  keys: {
    description:
      'Mint, list, rotate and revoke API keys, and manage connected coding agents: their approval requests, budgets, undo and revocation.',
  },
  account: {
    description:
      'Read and update your account: display name, sign-in methods and email, security history, plan feature availability and deletion.',
  },
  orgs: {
    description:
      'Manage organizations, members, invitations and ownership, plus org API keys, deploy freezes, agent activity, invoices and costs.',
  },
  billing: {
    description:
      "Read invoices, usage costs per app and per account, cost forecasts and budget policies, and open the billing provider's portal.",
  },
  'alert-rules': {
    description:
      'Create alert rules on latency, error rate and other app metrics, and manage the notification channels that receive the alerts.',
  },
  audit: {
    description:
      "Read your account's sign-in and audit-log events, from security changes to the evidence kept after an account is deleted.",
  },
  auth: {
    description:
      'Sign up, log in and verify email with a password, magic link, Google or GitHub, plus the device-code flow the CLI and SDKs use.',
  },
  consumers: {
    description:
      'Give the end customers of a paid API their own keys, plans, usage, statements and card checkout, with a self-service sign-up form.',
  },
  'cors-presets': {
    title: 'CORS presets',
    description:
      'Create reusable, named CORS configurations for an account or one app, and reference them from CORS edge rules. Paid plans only.',
  },
  'data-pipelines': {
    description:
      'Register PostgreSQL sources with sealed credentials, check their connections, and mirror their tables into managed Postgres.',
  },
  'delayed-tasks': {
    description:
      'Schedule an app to be invoked once at a future time, list and read pending delayed tasks, and cancel one before it fires.',
  },
  deploydiff: {
    title: 'Deploy diff',
    description:
      'Preview what a deploy would change before you run it: a read-only comparison of the running release and the one you would ship.',
  },
  dev: {
    title: 'Development sessions',
    description:
      'Create and revoke the leased sessions behind `gregale dev`, inspect their traffic, and copy verified webhooks to a local service.',
  },
  domains: {
    description:
      "Bind custom domains to apps, review and apply sets of domains, re-verify DNS and certificates, and pick an app's default domain.",
  },
  env: {
    title: 'Environment variables',
    description:
      'List, set and delete plain environment variables per app and scope, compare them across scopes, and read config revisions.',
  },
  events: {
    description:
      'Publish tenant-scoped events one at a time or 100 at once, preview where they route, and read the workflow starts each one caused.',
  },
  'exclusive-operations': {
    description:
      'Define policies that let only one run of a piece of work hold ownership at a time, and route triggers and commands through them.',
  },
  flags: {
    description:
      'Publish feature flag configurations, roll them out in stages behind health gates, restore old versions and explain each decision.',
  },
  github: {
    description:
      'Connect the Gregale GitHub App, list the repositories it can see, verify access, and bind an app to a repository and branch.',
  },
  'inbound-webhooks': {
    description:
      'Create provider-verified webhook endpoints that store each delivery before answering 202, then invoke your app with retries.',
  },
  instances: {
    description:
      'A read-only view of the live instances serving one app, or every app on your account, as Gregale starts, pauses and stops them.',
  },
  email: {
    description:
      "Add and verify sending domains, send transactional email from your apps, and read each message's delivery events and suppressions.",
  },
  'mcp-management': {
    title: 'MCP tools',
    description:
      'Publish reviewed MCP tools, grant agents access to one tool at a time, and read the receipt of every approved tool invocation.',
  },
  mcp: {
    title: 'MCP',
    description:
      'Check hosted MCP servers: catalog monitoring, task handler compatibility, readiness notifications and the roles behind each one.',
  },
  meta: {
    description:
      "Download this API's OpenAPI specification as YAML or JSON. No API key is needed, so you can generate a client straight from it.",
  },
  mfa: {
    title: 'MFA',
    description:
      'Enroll in TOTP multi-factor authentication for dashboard sign-in, verify codes, use or replace recovery codes, and turn MFA off.',
  },
  mirror: {
    title: 'Traffic mirroring',
    description:
      'Copy a share of live traffic from one deployment to another without changing the response, and count where they differ.',
  },
  'openapi-discovery': {
    title: 'OpenAPI discovery',
    description:
      'Read, upload or delete the OpenAPI document Gregale captured from a deployment, so tools can see the routes that release serves.',
  },
  'openapi-import': {
    title: 'OpenAPI import',
    description:
      'Import an OpenAPI document for an app, preview the edge rules and request validation it suggests, and apply them to production.',
  },
  operations: {
    description:
      'Submit HTTP work as durable operations, follow their status and history, retry failed completion deliveries and download results.',
  },
  outbound: {
    description:
      'Bind apps to managed outbound integrations so they can call third-party APIs without holding the credentials, within set limits.',
  },
  'platform-tenants': {
    description:
      'Register the end customers of a platform you build on Gregale, set up their resources in one bundle and offboard them safely.',
  },
  previews: {
    description:
      'Open, inspect and tear down pull-request previews: a copy of an app per pull request that runs the change before you merge it.',
  },
  realtime: {
    description:
      'Configure managed realtime endpoints for WebSocket clients, and issue scoped publisher and worker credentials for their channels.',
  },
  registry: {
    title: 'Private registries',
    description:
      "Set, list and delete the credentials Gregale uses to pull an app's image from a private container registry. Passwords stay sealed.",
  },
  runs: {
    description:
      'Run Node.js or Python code once in a fresh Firecracker microVM with no network, chain runs into workflows and read their results.',
  },
  security: {
    description:
      "Read an app's security posture, recover it from image-scan quarantine and pin a static egress IP address on the Scale plan.",
  },
  status: {
    description:
      "Read Gregale's public platform status and incident timelines, and check whether a public GitHub repository would run here.",
  },
  support: {
    description:
      'Open, read and reply to support cases for yourself or your organization, and read or clear your support notifications.',
  },
  telemetry: {
    description:
      'Accepts OpenTelemetry spans over OTLP/HTTP from the SDKs in your app, so its traces line up with the request traces Gregale keeps.',
  },
  templates: {
    description:
      "List the starter templates that the dashboard's new-app wizard and the CLI's --template flag offer when you create an app.",
  },
  'tenant-surfaces': {
    description:
      "Group your customers' hostnames into tenant surfaces that share one TLS certificate, and add or remove hostnames on a surface.",
  },
  triggers: {
    description:
      'Pull records from Kafka, NATS, Redis Streams, SQS-compatible or Gregale queues and invoke your app in batches, retrying failures.',
  },
  uploads: {
    description:
      'Upload source in resumable chunks: open a session, append byte ranges, then commit it to validate the tarball and start the build.',
  },
  upstreams: {
    description:
      'Register the databases and APIs an app calls, so Gregale measures latency to each and wakes the app where that latency is lowest.',
  },
  usage: {
    description:
      'Read usage for your account and each app: monthly and daily roll-ups, overage, storage, realtime connections and invoices.',
  },
  workflows: {
    description:
      'Save, validate and publish durable multi-step workflows, simulate them with sample input, and run them on schedules or events.',
  },
};
