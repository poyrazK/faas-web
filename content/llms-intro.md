# Gregale

> Gregale is a backend platform for product teams without an ops team: APIs, background jobs, workflows, crons, webhooks and managed PostgreSQL in one place, with safe releases and rollbacks, every app in its own Firecracker microVM, and one command from a repository to production.

Gregale is CLI-first (`gregale deploy`), with a full web console for
everything the API can do. {{PLATFORM_AVAILABILITY}}

From a repository to a live URL, the way a coding agent does it:

```sh
{{INSTALL_COMMAND}}
gregale login        # a person signs in once; CI and agents set GREGALE_TOKEN instead
gregale guide        # task index written for agents
gregale deploy --dry-run   # what Gregale detects in this repository
gregale --non-interactive --json deploy --path . --worktree --name my-api
gregale --non-interactive --json app health my-api --errors   # after a failed deploy
gregale app update my-api --no-require-authn   # only if the owner wants it public
```

`--non-interactive` never prompts or opens a browser; errors arrive on stderr
as one JSON object with a stable `code` and exit code. The full contract,
scoped keys for agents and the Claude Code plugin are in
[Use Gregale from coding agents](https://gregale.dev/docs/agents.md).

To run code without deploying it, start a sandbox, a Firecracker microVM with root
and a `/workspace` (open beta on every plan):

```sh
gregale sandbox session create --kind ephemeral --json
gregale sandbox session exec SANDBOX_ID -- uname -a
gregale sandbox session delete SANDBOX_ID
```

Limits, clients and prices are in the
[sandbox beta guide](https://gregale.dev/docs/sandbox-beta.md).

Machine-readable entry points:

- Hosted MCP server (in preview): `https://api.gregale.dev/mcp`, with OAuth
  ([MCP server card](https://gregale.dev/.well-known/mcp/server-card.json)).
  `gregale mcp connect` adds it to Claude Code, Codex, Cursor, VS Code and
  other MCP clients.
- Agent setup: [agents.md](https://gregale.dev/agents.md), sign-in:
  [auth.md](https://gregale.dev/auth.md), skills:
  [index.json](https://gregale.dev/.well-known/agent-skills/index.json).
- Plans and prices as JSON: [pricing.json](https://gregale.dev/pricing.json).
- HTTP API reference: [API reference](https://gregale.dev/docs/api)
  ([openapi.yaml](https://gregale.dev/openapi.yaml),
  [openapi.json](https://gregale.dev/openapi.json)).
- Every page in one file: [llms-full.txt](https://gregale.dev/llms-full.txt);
  the deploy-and-debug subset: [llms-small.txt](https://gregale.dev/llms-small.txt);
  pricing, benchmarks, and comparisons: [llms-benchmarks.txt](https://gregale.dev/llms-benchmarks.txt).
- New articles and research: [Atom feed](https://gregale.dev/feed.xml).
- Starter repositories & one-click GitHub deploys: browse all 11 starters on
  [Templates](https://gregale.dev/templates.md) (`https://gregale.dev/templates`),
  launch any public repo via `https://gregale.dev/deploy?repo=https://github.com/<owner>/<repo>`
  ([Deploy on Gregale button](https://gregale.dev/docs/deploy-button.md)), or ask
  questions in [Community Q&A](https://github.com/gregale-dev/community/discussions).
  Key starters include
  [fastapi-postgres-jobs](https://github.com/gregale-dev/fastapi-postgres-jobs)
  (FastAPI with a Postgres job queue),
  [node-api-worker](https://github.com/gregale-dev/node-api-worker) (Express
  API and private worker, as a Compose project),
  [mcp-server-node](https://github.com/gregale-dev/mcp-server-node) (remote
  MCP server, live at `https://mcp-server-node.gregale.app/mcp`),
  [mcp-server-typescript-oauth](https://github.com/gregale-dev/mcp-server-typescript-oauth)
  (TypeScript MCP server that checks OAuth 2.1 tokens),
  [rust-axum-postgres](https://github.com/gregale-dev/rust-axum-postgres)
  (Rust API with Axum and sqlx on PostgreSQL), plus four bots that scale to
  zero: [discord-bot-interactions](https://github.com/gregale-dev/discord-bot-interactions)
  (Discord slash commands on an Interactions Endpoint URL),
  [telegram-bot-webhook](https://github.com/gregale-dev/telegram-bot-webhook)
  (Telegram bot on webhooks, FastAPI),
  [whatsapp-cloud-api-webhook](https://github.com/gregale-dev/whatsapp-cloud-api-webhook)
  (WhatsApp bot on Meta's Cloud API, FastAPI) and
  [slack-bolt-http](https://github.com/gregale-dev/slack-bolt-http) (Slack
  Bolt app in HTTP mode).

Key facts:

- Full backend in one place: APIs, background jobs, workflows, crons,
  delayed tasks, inbound webhooks, managed PostgreSQL (7-day PITR) and
  private S3-compatible object storage. Compose files or monorepos deploy as
  one project whose services call each other by name.
- Coordinated code + Postgres rollbacks: immutable revisions, pre-traffic
  migration commands, default canary rollouts (beta), and
  `gregale rollback --restore-databases` to roll back code and restore
  managed databases together in one step. See
  [Safe releases](https://gregale.dev/docs/releases.md).
- Coding-agent safety controls: scoped `--agent` keys, dry-run cost previews
  (`--plan`), configurable human approval for production, and 7-day non-code
  `gregale mcp connection undo`.
- Scale to zero & idle WebSockets: each app runs in a Firecracker microVM,
  pauses billing ~1s after its last request and parks to snapshot
  ({{RESTORE_TARGET}}). {{RESTORE_CONTEXT}} Managed Realtime offloads idle
  WebSocket and SSE connections so app compute stays at $0.
- Pre-wake edge security & spend caps: OWASP WAF, proof-of-work bot
  challenges (blocking spikes before compute wakes), zero-secret outbound API
  relays, default SSRF egress denylist, and hard monthly spend caps.
- Agent sandboxes (open beta): isolated microVMs for commands, tests and untrusted
  code, over the CLI, MCP, HTTP or E2B-compatible clients. 1 session at once on
  Free and up to 20 on Scale; running memory is $0.05 per GB-hour after the
  plan's allowance, CPU included, and frozen time is free. No GPU or Windows.
- Remote MCP server hosting (beta): Streamable HTTP servers on Hobby+, checked
  via `initialize` and `tools/list` before cutover, with `mcp server lock`
  and `watch` drift detection.
- Runtimes, privacy & pricing: Node 22/24, Python 3.12/3.13, Go 1.24 (beta),
  or any OCI image via Railpack/Dockerfile; GDPR export/deletion built in;
  monthly plans in [Plans and pricing](https://gregale.dev/docs/plans.md).
