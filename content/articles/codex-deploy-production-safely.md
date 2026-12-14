**Give OpenAI Codex a feature branch and require a human reviewer on the
production job.** Keep the deployment instructions in `AGENTS.md`. For direct
CLI access, use a dedicated agent key in `GREGALE_TOKEN` and allow the
necessary network access in the Codex sandbox.

[Automatic previews with human production approval](/articles/ai-agent-production-approval)
work without giving the agent production credentials. For direct Gregale
deploys, the example below sets `--approvals all`. Agent keys inherit the
account policy, initially billing only, unless you select categories.

## Set it up

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once
gregale key create codex-agent --agent --approvals all
gregale init --agents --name my-api        # writes deploy/check/rollback instructions to AGENTS.md
gregale mcp connect --client codex         # optional: connects hosted MCP server (in preview)
```

Export `GREGALE_TOKEN` in the environment Codex inherits instead of leaving it
only on your personal login; without a `--agent` key, Gregale treats CLI writes
as a human admin action and skips agent approvals and budget limits. If you run
Codex inside `workspace-write` sandbox mode without outbound network enabled, add
this to `~/.codex/config.toml` so the CLI can reach `api.gregale.dev`:

```toml
[sandbox_workspace_write]
network_access = true
```

## Guardrails enforced server-side

| Risk                                  | What Gregale enforces                                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Codex destroys or alters production   | This key requires human approval of the exact request for covered changes ([how](/articles/ai-agent-production-approval))  |
| A bad build breaks live users         | Releases step through 1% → 10% → 50% → 100% and roll back on 5xx errors (beta)                                             |
| Codex changes scaling, env or domains | `gregale mcp connection undo` reverts platform mutations logged in 7-day activity ([how](/articles/undo-ai-agent-changes)) |
| Unbounded scaling increases your bill | Per-agent budgets and `gregale scale --plan` dry-run previews cap spend ([how](/articles/ai-agent-hosting-budget))         |

## Recommended Codex command contract

```sh
gregale deploy --dry-run
gregale --non-interactive --json deploy --path . --worktree --name my-api
gregale --non-interactive --json app health my-api --errors
```

`--non-interactive --json` guarantees Codex never stalls on prompts or OAuth
tabs and always receives structured error codes on stderr.

## How other platforms compare

| Layer                  | What stops a risky production change                                                                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Codex itself**       | The default `workspace-write` sandbox keeps network access off. In the Auto preset, Codex asks before commands that need the network, and MCP tool calls that advertise a destructive annotation always need approval                           |
| **Render MCP server**  | Codex can trigger deploys and change a service's environment variables. Other changes and deletions, and scaling settings, stay in the Render Dashboard or REST API                                                                             |
| **Railway MCP server** | `railway mcp install --agent codex` sets it up. Tools marked destructive, such as `accept-deploy`, make clients prompt for confirmation, and Railway asks you to review calls like `redeploy` before approving; project tokens are not accepted |
| **Gregale**            | The API enforces the configured approval categories, checks agent budgets and can roll back unhealthy canary releases                                                                                                                           |

Codex's approvals run on your machine and depend on its configuration. Server-side checks still apply when Codex runs with approvals turned off or in a cloud task.

Checked against each vendor's public documentation on December 7, 2026:
[Codex agent approvals and security](https://developers.openai.com/codex/agent-approvals-security),
[Render MCP server](https://render.com/docs/mcp-server),
[Railway MCP server](https://docs.railway.com/reference/mcp-server).

## Sources

[Deploy with Codex](/docs/codex),
[Use Gregale from coding agents](/docs/agents),
[Best cloud platform for AI coding agents in 2026](/articles/best-cloud-for-ai-coding-agents).
