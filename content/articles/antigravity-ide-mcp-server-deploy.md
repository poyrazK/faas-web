**Connect Google's Antigravity IDE (or its `agy` CLI) to Gregale's hosted MCP server in one command (`gregale mcp connect --client antigravity`) to deploy, inspect logs, and roll back apps with configurable approvals.** You can also scaffold and host your own scale-to-zero Streamable HTTP MCP servers for Antigravity on Gregale in Node, Python, or Go.

## Connect Antigravity IDE to Gregale's MCP server

Gregale's hosted management MCP endpoint (`https://api.gregale.dev/mcp`, in preview) gives Antigravity direct tools to inspect apps, check health, stream logs, and trigger safe rollbacks without manually copy-pasting CLI output.

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login
gregale mcp connect --client antigravity
```

This adds a `gregale` entry to `~/.gemini/config/mcp_config.json` (pass `--project` to write `.agents/mcp_config.json` in your repository instead):

```json
{
  "mcpServers": {
    "gregale": {
      "serverUrl": "https://api.gregale.dev/mcp"
    }
  }
}
```

To complete OAuth sign-in:

- **In the Antigravity IDE app:** open **Customizations → Installed** and select **Authenticate** next to `gregale` under **MCP Servers**.
- **In the `agy` terminal agent:** run `/mcp` and follow the single browser authentication prompt.

## Teach Antigravity how your repo deploys (`AGENTS.md` + `GEMINI.md`)

Antigravity reads `AGENTS.md` and `GEMINI.md` from your open workspace up to the repository root across every conversation. Initialize Gregale instructions in your repo root:

```sh
gregale init --agents --name my-api
```

For headless or automated pipelines where a human cannot click a browser OAuth prompt, give the agent a scoped `--agent` key in `GREGALE_TOKEN`:

```sh
gregale key create antigravity-ci --agent --approvals all
export GREGALE_TOKEN="gp_agent_..."
gregale --non-interactive --json deploy --dry-run
gregale --non-interactive --json deploy --name my-api
```

The example requests review for all supported categories. The account's
initial approval setting covers billing only. Hosted MCP connections with
**Deploy and manage apps** can deploy without another review link unless
your organization requires one. [See how to separate automatic previews
from human approval for production](/articles/ai-agent-production-approval).

## Host your own remote MCP server for Antigravity IDE

If you are building custom tools for Antigravity rather than managing Gregale itself, scaffold a Streamable HTTP MCP server at `/mcp`:

```sh
gregale mcp server init --path ./my-mcp        # Node.js starter
gregale mcp server init --runtime python --path ./my-mcp
gregale mcp server init --runtime go --path ./my-mcp
```

In these starters, every tool must be listed under `auth.tool_scopes` in `gregale-mcp.json` (unlisted tools are hidden and refused with `403 tool_access_denied`), and Gregale parks your MCP server at `$0` idle compute between Antigravity sessions.

## How other platforms compare

| Where you host the MCP server | Transport, sign-in and rollout                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers**        | Streamable HTTP templates built on `createMcpHandler`. Start without sign-in, so anyone can connect, or add OAuth with Workers OAuth Provider and limit tools by user permissions |
| **Vercel**                    | `mcp-handler` in a Next.js App Router route on Vercel Functions with Fluid compute, OAuth support, and Rolling Releases for a gradual rollout                                     |
| **Cloud Run**                 | Streamable HTTP. By default every request needs the Cloud Run Invoker IAM role; a local client connects through `gcloud run services proxy` or IAP                                |
| **Gregale**                   | `gregale mcp server init` starters in Node, Python or Go at `/mcp`. Tools not listed in `auth.tool_scopes` are hidden and refused, and the server parks between sessions          |

Checked against each vendor's public documentation on December 7, 2026:
[Cloudflare: remote MCP server](https://developers.cloudflare.com/agents/guides/remote-mcp-server/),
[Vercel: deploy MCP servers](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel),
[Cloud Run: host MCP servers](https://cloud.google.com/run/docs/host-mcp-servers).

[MCP server hosting compared](/articles/mcp-server-hosting) covers 15 providers,
including hosts that only run MCP servers.

## Sources

- [Deploy with Antigravity](/docs/antigravity)
- [Host an MCP server](/docs/mcp-hosting)
- [Use Gregale from coding agents](/docs/agents)
- [Require human approval before an agent deploys](/articles/ai-agent-production-approval)
