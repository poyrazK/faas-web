**Let Gemini CLI propose changes on a branch while a person approves the
production job.** Put project instructions in `AGENTS.md`. For direct CLI access,
use a dedicated Gregale agent key in `GREGALE_TOKEN`.

[Automatic previews with human production approval](/articles/ai-agent-production-approval)
work without giving the agent production credentials. For direct Gregale
deploys, the example below sets `--approvals all`. Agent keys inherit the
account policy, initially billing only, unless you select categories.

## Set it up

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                               # you sign in once
gregale key create gemini-agent --agent --approvals all
gregale init --agents --name my-api         # updates AGENTS.md and .gemini/settings.json
```

Pass the key to Gemini CLI as `GREGALE_TOKEN` so Gregale tracks and limits agent
actions independently from your personal account. `gregale init --agents` also
writes `.gemini/settings.json` when `.gemini/` exists so Gemini CLI reads
`AGENTS.md` automatically alongside or in place of `GEMINI.md`. (Free and
Google AI Pro/Ultra individual users on Antigravity should see
[Deploy with Antigravity](/docs/antigravity); Standard/Enterprise and API-key
Gemini CLI users use `gregale mcp connect` or the CLI workflow here.)

## API-enforced safety controls

| Risk                                      | What Gregale enforces                                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Unintended production deletes or edits    | This key requires human approval of the exact request for covered changes ([how](/articles/ai-agent-production-approval))        |
| Broken release or failed migration        | 1% → 10% → 50% → 100% canary auto-rollback (beta) + `rollback --restore-databases` ([how](/articles/rollback-code-and-database)) |
| Non-code setting changes outside Git      | `gregale mcp connection undo` reverses scaling, env, cron, and domain changes ([how](/articles/undo-ai-agent-changes))           |
| Unexpected scaling or plan cost increases | `gregale scale --plan` cost preview + per-agent budget ceiling ([how](/articles/ai-agent-hosting-budget))                        |

## Non-interactive CLI workflow

```sh
gregale deploy --dry-run
gregale --non-interactive --json deploy --path . --worktree --name my-api
gregale --non-interactive --json app health my-api --errors
```

All commands exit deterministically and return machine-readable JSON on stderr
on failure, avoiding browser loops or interactive confirmation hangs.

## How other platforms compare

| Layer                 | What stops a risky production change                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gemini CLI itself** | The default approval mode asks before tool calls, and `plan` mode is read-only. YOLO mode approves everything and can only be turned on with a command-line flag. Tools listed in `tools.confirmationRequired` always ask |
| **Cloud Run**         | The Cloud Run MCP server installs as a Gemini CLI extension and deploys a folder or file contents. `gcloud run deploy --no-traffic` creates a revision without traffic, which you then shift gradually or roll back       |
| **Gregale**           | The API enforces the configured approval categories, checks agent budgets and can roll back unhealthy canary releases                                                                                                     |

Gemini CLI's sandbox is turned on with `-s`, `GEMINI_SANDBOX` or `tools.sandbox` in settings. On macOS, the default Seatbelt profile restricts writes to the project directory but allows network access, so it does not stop a deploy command from reaching an API.

Checked against each vendor's public documentation on December 7, 2026:
[Gemini CLI configuration](https://geminicli.com/docs/reference/configuration/),
[Gemini CLI sandboxing](https://geminicli.com/docs/cli/sandbox/),
[Cloud Run MCP server](https://github.com/GoogleCloudPlatform/cloud-run-mcp),
[Cloud Run rollouts and rollbacks](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration).

## Sources

[Deploy with Gemini CLI](/docs/gemini-cli),
[Use Gregale from coding agents](/docs/agents),
[Best cloud platform for AI coding agents in 2026](/articles/best-cloud-for-ai-coding-agents).
