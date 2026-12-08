**To let Gemini CLI deploy to production safely, authenticate it with a scoped
`gregale key create --agent` token in `GREGALE_TOKEN` instead of your personal
session and point Gemini CLI to `AGENTS.md`.** Every deploy, diagnostic query,
and configuration change then runs non-interactively while Gregale's API
enforces human approval links for risky production changes, automatic 1%→100%
canary rollbacks, undo for non-code mutations, and per-agent spend limits.

## Set it up

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                               # you sign in once
gregale key create gemini-agent --agent     # dedicated key for Gemini CLI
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
| Unintended production deletes or edits    | Risky production mutations return a review link and wait for human approval ([how](/articles/ai-agent-production-approval))      |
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
| **Gregale**           | The API holds risky production changes for a human approval link, ramps releases with 5xx rollback, and caps each agent key's budget                                                                                      |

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
