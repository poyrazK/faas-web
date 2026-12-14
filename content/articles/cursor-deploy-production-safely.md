**Let Cursor open a pull request, then review the preview before approving
the production job.** For direct CLI access, give Cursor a dedicated agent
key in `GREGALE_TOKEN`. You can also connect Cursor to Gregale's hosted MCP server.

[Automatic previews with human production approval](/articles/ai-agent-production-approval)
work without giving the agent production credentials. For direct Gregale
deploys, the example below sets `--approvals all`. Agent keys inherit the
account policy, initially billing only, unless you select categories.
Hosted MCP has a separate [deploy access grant](/docs/agent-approval-settings#agents-connected-with-deploy-access).

## Set it up

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once in your browser
gregale key create cursor-agent --agent --approvals all
gregale init --agents --name my-api        # deploy, check and rollback steps in AGENTS.md
```

Set `GREGALE_TOKEN` in Cursor's terminal or MCP environment (do not commit the
token into Git or paste it into rules files). `GREGALE_TOKEN` overrides any
saved human login so Gregale applies agent limits automatically. Cursor reads
`AGENTS.md` in the repository root, and you can also register Gregale's hosted
MCP server (in preview) cleanly with one command:

```sh
gregale mcp connect --client cursor
```

The [Gregale plugin for Cursor](https://github.com/gregale-dev/gregale-cursor-plugin) bundles the same
MCP server with a deploy skill and a diagnose skill.

## Guardrails enforced in Gregale's API

| Risk                                   | What Gregale enforces                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Cursor deletes or modifies production  | This key requires human approval of the exact request for covered changes ([how](/articles/ai-agent-production-approval))                  |
| A broken release takes production down | Every deploy climbs 1% → 10% → 50% → 100% and rolls back automatically on 5xx spikes (beta)                                                |
| Cursor alters env vars, crons or scale | `gregale mcp connection undo` reverses non-code settings, and `activity` audits writes for 7 days ([how](/articles/undo-ai-agent-changes)) |
| A retry loop inflates hosting costs    | Per-agent budget + `gregale scale --plan` cost preview check spend before changes apply ([how](/articles/ai-agent-hosting-budget))         |

Because every rule runs server-side in Gregale's API rather than relying on a
`.cursorrules` prompt, the guardrails hold even if Cursor invokes shell commands
autonomously.

## What Cursor runs in day-to-day deploys

```sh
gregale deploy --dry-run
gregale --non-interactive --json deploy --path . --worktree --name my-api
gregale --non-interactive --json app health my-api --errors
```

`--non-interactive --json` never opens a browser or blocks on interactive
prompts, and emits structured JSON error codes on stderr so Cursor can diagnose
failures without scraping HTML.

## How other platforms compare

| Layer                | What stops a risky production change                                                                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cursor Run Modes** | Auto-review runs allowlisted calls, sandboxes shell commands when it can and sends other shell, MCP and Fetch calls to a classifier. Allowlist runs only listed actions without asking; Run Everything asks for nothing |
| **Vercel MCP**       | A remote server at `mcp.vercel.com` with OAuth; Cursor is a supported client. It manages projects and deployments, and what it can do follows the OAuth grant and your team permissions                                 |
| **Netlify**          | A remote MCP server at `mcp.netlify.com/mcp`. The CLI's `netlify deploy` creates a draft deploy by default and needs `--prod` to publish to the live site                                                               |
| **Gregale**          | The API enforces the configured approval categories, checks agent budgets and can roll back unhealthy canary releases                                                                                                   |

Cursor's documentation says Auto-review is not a security boundary: the classifier can make mistakes. Keep a check on the server side for anything that touches production.

Checked against each vendor's public documentation on December 7, 2026:
[Cursor Run Modes](https://cursor.com/docs/agent/security/run-modes),
[Vercel MCP](https://vercel.com/docs/agent-resources/vercel-mcp),
[Netlify MCP server](https://docs.netlify.com/build/build-with-ai/netlify-mcp-server/),
[Netlify CLI deploy](https://cli.netlify.com/commands/deploy/).

## Sources

[Deploy with Cursor](/docs/cursor),
[Use Gregale from coding agents](/docs/agents),
[Best cloud platform for AI coding agents in 2026](/articles/best-cloud-for-ai-coding-agents).
