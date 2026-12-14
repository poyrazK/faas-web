**Let Claude Code open a PR, test its preview and require a reviewer on the
production job.** Claude Code's `ask` and `deny` rules control local commands.
A gradual rollout with automatic rollback limits the impact of a bad release.

[Automatic previews with human production approval](/articles/ai-agent-production-approval)
work without giving the agent production credentials. For direct Gregale
deploys, the example below sets `--approvals all`. Agent keys inherit the
account policy, initially billing only, unless you select categories.
Hosted MCP has a separate [deploy access grant](/docs/agent-approval-settings#agents-connected-with-deploy-access).

## The usual setup, on any stack

1. **Permission rules in Claude Code.** In `.claude/settings.json`, an `ask` rule makes Claude Code confirm before a matching command runs and a `deny` rule blocks it. Deny wins over ask, and ask over allow:

   ```json
   {
     "permissions": {
       "ask": ["Bash(git push *)", "Bash(npm run deploy *)"],
       "deny": ["Bash(aws *)", "Bash(gcloud *)"]
     }
   }
   ```

2. **A reviewed deploy path.** Let Claude Code open a pull request and let CI deploy it. A required reviewer on the production environment in GitHub Actions holds the deploy job until one of up to six named people or teams approves it (on GitHub Free, Pro and Team plans, only in public repositories).
3. **A gradual rollout with automatic rollback.** Send a small share of traffic to the new version first and roll back on errors, so a bad deploy doesn't reach everyone at once.
4. **Credentials narrower than yours.** Don't let the agent run on your own login or a cloud admin key; give it a token that can only do what it needs.

On most platforms you assemble these yourself, and each one guards a single path: the permission rules cover only commands Claude Code runs, and the CI reviewer covers only the pipeline, not a direct API call with the same token.

## Set it up on Gregale

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once
gregale key create coding-agent --agent --approvals all
gregale init --agents --name my-api        # deploy, check and rollback steps in AGENTS.md
```

Put the key in Claude Code's environment as `GREGALE_TOKEN`; it overrides
your saved login for every `gregale` command. Don't paste it into a prompt or
a committed file. This step matters: if Claude Code runs the CLI on your own
login, Gregale treats it as you, and none of the guardrails below apply.
Then ask Claude Code to deploy. Or connect Claude Code to Gregale's hosted MCP server (in preview)
with `gregale mcp connect --client claude-code`, or install the Gregale
plugin, which adds `/gregale:deploy` and `/gregale:diagnose`:

```sh
claude plugin marketplace add poyrazK/faas-web
claude plugin install gregale@gregale
```

### The guardrails, and where they live

| Risk                                    | What Gregale does                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| The agent deletes or changes production | This key requires human approval of the exact request for covered changes ([how](/articles/ai-agent-production-approval))       |
| A bad release reaches users             | The new version gets 1% of traffic first and rolls back on its own on errors (beta)                                             |
| The agent changed more than code        | `gregale mcp connection undo` reverses settings, variables, scaling, crons and domains ([how](/articles/undo-ai-agent-changes)) |
| The agent runs up the bill              | A per-agent budget prices always-on changes before they happen ([how](/articles/ai-agent-hosting-budget))                       |
| You need to know what it did            | `gregale mcp connection activity` lists every write for 7 days, with the reason the agent gave                                  |
| Secrets leak into the session           | The agent key is scoped; it never needs your login or a cloud provider's keys                                                   |

Because these checks are in Gregale's API, they hold for every request the
agent key makes, including commands you let Claude Code run without reading
closely.

### What Claude Code does on Gregale

The CLI is built for agents: `--non-interactive` never prompts or opens a
browser, and `--json` errors carry a stable `code`. A typical loop:

```sh
gregale deploy --dry-run                                     # what Gregale detects in this repo
gregale --non-interactive --json deploy --name my-api
gregale --non-interactive --json app health my-api --errors  # after a failed deploy
gregale --non-interactive --json rollback my-api
```

## How the setups compare

| Setup                                            | Approval before risky changes      | Automatic rollback           | Covers calls outside the pipeline |
| ------------------------------------------------ | ---------------------------------- | ---------------------------- | --------------------------------- |
| **Claude Code permission rules**                 | Per command, in that client        | No                           | Only commands Claude Code runs    |
| **CI with a required reviewer** (GitHub Actions) | Per deploy job                     | Only if the pipeline adds it | No                                |
| **Gregale agent key**                            | Per request in a required category | Yes, canary releases (beta)  | Yes, for covered API calls        |

## Sources

Vendor behavior checked against their documentation on December 1, 2026:
[Claude Code permissions](https://code.claude.com/docs/en/permissions),
[GitHub Actions deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).

## Related

- [Deploy with Claude Code](/docs/claude-code) (also: Codex, Cursor, Gemini CLI)
- [Use Gregale from coding agents](/docs/agents)
- [Gregale plugin for Claude Code](https://github.com/gregale-dev/gregale-claude-code-plugin): the MCP server plus deploy and diagnose skills
- [Canary deploys that roll back a bad release automatically](/articles/canary-deploys)
