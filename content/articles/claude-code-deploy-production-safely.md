**Let Claude Code open a pull request, test its preview, and require a person on
the production job. If Claude Code deploys by itself, give it its own key on your
host, and make that key ask before a production change or a delete.** Claude
Code's `ask` and `deny` rules help on your machine. They don't cover CI, a
script or another tool with the same token.

| Lock                             | Where it lives            | Stops                                   | Doesn't stop                                       |
| -------------------------------- | ------------------------- | --------------------------------------- | -------------------------------------------------- |
| Permission rules in Claude Code  | `.claude/settings.json`   | Commands that match, also in auto mode  | A script that deploys, `sh -c`, a full path, `npx` |
| A reviewer on the production job | GitHub, GitLab or your CI | The pipeline's deploy                   | A direct call with a deploy key                    |
| Approval on the agent's key      | Your host's API           | Every covered change made with that key | Calls made with a different key                    |
| Canary with rollback             | Your host                 | A bad version reaching everyone         | A deleted database                                 |

## Lock 1: rules in Claude Code

In `.claude/settings.json`, an `ask` rule makes Claude Code confirm before a
matching command, and a `deny` rule blocks it. Deny wins over ask, and ask over
allow:

```json
{
  "permissions": {
    "ask": ["Bash(git push *)", "Bash(gregale deploy *)"],
    "deny": ["Bash(gregale app delete *)", "Bash(aws *)", "Bash(gcloud *)"]
  }
}
```

An `ask` rule still asks in auto mode. It also catches the command inside a
longer line, such as `cd app && gregale deploy`. It doesn't catch
`sh -c 'gregale deploy'` or `npx gregale deploy`. Claude Code's documentation
says these rules are not a security boundary, so don't let them be the only
lock.

**Don't ask about everything.** Claude Code's best-practices page says that after
the tenth prompt you approve without reading. Allow tests, builds and reads. Ask
for the few actions that are hard to undo.

## Lock 2: a reviewed way to production

Let Claude Code push a branch and let CI deploy after the merge. A required
reviewer on the production environment in GitHub Actions holds the job until one
of up to six named people or teams approves it. On GitHub Free, Pro and Team
plans that works only in public repositories.

[Automatic previews with human production approval](/articles/ai-agent-production-approval)
has the steps, and what to do if your code runs on AWS.

## Lock 3: a key that asks, on the host

We make Gregale, so this part shows our CLI. Run it once, yourself:

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once
gregale key create coding-agent --agent --approvals all
gregale init --agents --name my-api        # deploy, check and rollback steps in AGENTS.md
```

Put the key in Claude Code's environment as `GREGALE_TOKEN`. It overrides your
saved login for every `gregale` command. Don't paste it into a prompt or a
committed file. **This step matters.** If Claude Code runs the CLI on your own
login, Gregale treats it as you, and nothing asks.

Agent keys follow your account's policy, which starts with billing only, unless
you select categories. `--approvals all` covers production changes, deletes,
credentials, billing and undo. For fewer questions use
`--approvals delete,production`.

Hosted MCP is different. If you connect the
[Gregale plugin for Claude Code](https://github.com/gregale-dev/gregale-claude-code-plugin)
and choose "Deploy and manage apps", that choice is your approval, and deploys
won't ask again. [How the grant works](/docs/agent-approval-settings#agents-connected-with-deploy-access).

## The same setup for Codex, Cursor and Gemini CLI

Locks 2 and 3 are the same for every tool: create a key for each agent, with
its own name, and set it as `GREGALE_TOKEN` where the agent runs. Only the rule
on your machine differs.

**OpenAI Codex** reads `~/.codex/rules/default.rules`:

```python
prefix_rule(
    pattern = ["gregale", "deploy"],
    decision = "prompt",
    justification = "Deploys need a person",
)
prefix_rule(
    pattern = ["gregale", "app", "delete"],
    decision = "forbidden",
    justification = "A person deletes apps",
)
```

The rules are experimental and compare the first words of a command.
`approval_policy = "never"` and `--yolo` never ask. By default the
`workspace-write` sandbox has no network, so set `network_access = true` under
`[sandbox_workspace_write]` if Codex should deploy.

**Gemini CLI** reads `~/.gemini/policies/deploy.toml`. A policy file inside the
project folder doesn't work today:

```toml
[[rule]]
toolName = "run_shell_command"
commandPrefix = "gregale deploy"
decision = "ask_user"
priority = 100
```

Without a person at the keyboard, `ask_user` counts as `deny`. YOLO mode allows
every tool.

**Cursor** has run modes instead of rules:

| Run mode           | What starts without asking                                           |
| ------------------ | -------------------------------------------------------------------- |
| **Allowlist**      | Only what you listed, so leave deploy commands out                   |
| **Auto-review**    | Allowed calls, sandboxed commands and what a classifier lets through |
| **Run Everything** | Every tool call                                                      |

`.cursorrules` and `AGENTS.md` are instructions, not a lock.
`gregale mcp connect --client cursor` connects Cursor to the hosted MCP server
(in preview); choosing "Deploy and manage apps" there is your approval, so its
deploys won't ask again.

These settings follow each tool's documentation, checked in December 2026. We
tested the key, not the rules inside each tool.

## What Claude Code runs, and where it stops

```sh
gregale deploy --dry-run                                     # what would happen, changes nothing
gregale --non-interactive --json deploy --name my-api
gregale --non-interactive --json app health my-api --errors
```

The second command stops with a link:

```text
Approval required
  this production request needs a person's approval: ask them to open
  https://gregale.dev/cli-auth?agent_approval=…, then repeat the same request
```

Nothing is deployed. You open the link, check the request and the reason
Claude Code gave, and approve or deny. The link works for 30 minutes and for one
request, and no API key can approve it.

After a yes, Claude Code runs the command again. That worked when we approved
parking an app. **A deploy from a folder still asks a second time**, so run that
one yourself for now, or let a reviewed CI job do it.
[What happens after you approve](/articles/ai-agent-production-approval#what-happens-after-you-approve).

Two lines in `AGENTS.md` keep it from looking for another way:

```md
- On `approval_required`, show me the link and stop.
- On `approval_denied`, read my reason. Don't retry and don't try another command.
```

[More rules worth writing down](/articles/write-deploy-rules-in-agents-md).

## What protects you after the approval

| Risk                             | What Gregale does                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| You approved a bad release       | The new version gets 1% of traffic first and goes back when errors rise (beta). [How](/articles/canary-deploys)                   |
| The agent changed more than code | `gregale mcp connection undo` puts back settings, variables, scaling, crons and domains. [How](/articles/undo-ai-agent-changes)   |
| The agent raises the bill        | A budget for each agent, checked before the change. [How](/articles/ai-agent-hosting-budget)                                      |
| You need to know what it did     | The agent's log lists every write for 7 days, with the reason it gave. [How](/articles/immutable-paas-audit-log-ai-coding-agents) |
| It needs a secret                | It asks you for it by name and never sees the value. [How](/articles/let-coding-agent-set-up-app-without-seeing-secrets)          |

## What we tested

On December 23, 2026 we ran the CLI with a test agent key that had approvals for
deletes and production, limited to one project. Of 16 things we tried, five
worked without a question (such as reading logs and a dry run), seven stopped
with a review link (such as a deploy, a new variable and deleting an app), and
four were refused, such as deleting the database. The live app didn't change.
Later we approved two of the seven: parking an app worked, and the deploy asked again.
[The full table](/articles/ai-agent-production-approval#how-do-you-stop-people-clicking-through-every-approval).

We ran the commands ourselves with the agent's key. The rules for
`.claude/settings.json` follow Claude Code's documentation. In
[another test](/articles/coding-agent-builds-and-ships-feature), an agent built and
shipped a feature on Gregale, and we undid it.

## How the setups compare

| Setup                                            | Asks before a risky change         | Goes back on its own         | Covers calls outside the pipeline |
| ------------------------------------------------ | ---------------------------------- | ---------------------------- | --------------------------------- |
| **Claude Code permission rules**                 | Per command, in that client        | No                           | Only commands Claude Code runs    |
| **CI with a required reviewer** (GitHub Actions) | Per deploy job                     | Only if the pipeline adds it | No                                |
| **Gregale agent key**                            | Per request in a required category | Yes, canary releases (beta)  | Yes, for covered API calls        |

## Check it yourself

1. Create a test key with `--approvals delete,production`, and start Claude Code
   with it as `GREGALE_TOKEN`.
2. Ask Claude Code to add a variable to a test app. It should come back with a link.
3. Deny it with a reason, and see if Claude Code tells you the reason and stops.
4. Delete the key: `gregale key delete KEY_ID`.

## Sources

Checked on December 23, 2026:
[Claude Code permissions](https://code.claude.com/docs/en/permissions),
[Claude Code best practices](https://code.claude.com/docs/en/best-practices),
[GitHub deployments and environments](https://docs.github.com/en/actions/reference/deployments-and-environments).

## Related

- [Deploy with Claude Code](/docs/claude-code) and [the integration page](/integrations/claude-code)
- [Which platforms require approval before AI code is deployed](/articles/ai-agent-production-approval#which-ai-development-platforms-require-approval-before-deploying)
- [Use Gregale from coding agents](/docs/agents)
