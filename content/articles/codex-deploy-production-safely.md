**To let OpenAI Codex deploy safely, use two locks: a rule in Codex that asks
before the deploy command, and a key on your host that asks before the change
itself.** The rule stops most mistakes early. The key still works when Codex
runs with approvals turned off, in CI or in a cloud task.

If Codex only needs to write code, don't give it a deploy key at all. Let it
open a pull request, test the preview, and
[approve the production job yourself](/articles/ai-agent-production-approval).

| Lock                       | Where it lives                 | Stops                                       | Doesn't stop                                 |
| -------------------------- | ------------------------------ | ------------------------------------------- | -------------------------------------------- |
| Codex rule                 | `~/.codex/rules/default.rules` | Commands that start with the words you list | The same call from a script, or another tool |
| Codex sandbox              | `~/.codex/config.toml`         | Network access, until you allow it          | Anything after you allow it                  |
| Approval on the host's key | Your host's API                | Every covered change made with that key     | Calls made with a different key              |

## Lock 1: make Codex ask before it deploys

Put this in `~/.codex/rules/default.rules`:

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

The same shape works for any tool: change the words in `pattern`.

Know the limits, from Codex's own documentation:

- Rules are experimental and may change.
- They compare the first words of a command. A shell line with variables or
  redirects isn't taken apart, so a rule can miss a deploy inside it.
- `approval_policy = "never"` and `--yolo` never ask.

By default the `workspace-write` sandbox has no network, so the CLI can't reach
your host. Allow it when you want Codex to deploy:

```toml
[sandbox_workspace_write]
network_access = true
```

## Lock 2: give Codex its own key

We make Gregale, so this part shows our CLI. Run it once, yourself:

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once
gregale key create codex-agent --agent --approvals all
gregale init --agents --name my-api        # writes deploy steps to AGENTS.md
```

Put the key in the environment Codex starts in, as `GREGALE_TOKEN`. It
overrides your own login. **Don't skip this.** On your login, Codex counts as
you, and nothing asks.

`--approvals all` asks for everything on the list: production changes, deletes,
credentials, billing and undo. If that is too many questions, use
`--approvals delete,production`. An agent key without this setting follows your
account, which starts with billing only.

Add `--projects my-project` to keep the key inside one project. In our test, such
a key couldn't create an app elsewhere or touch the database.

## What Codex sees when it must wait

A deploy stops with a link, and nothing changes:

```text
Approval required
  this production request needs a person's approval: ask them to open
  https://gregale.dev/cli-auth?agent_approval=…, then repeat the same request
```

You open the link, read the request, and approve or deny it with a reason. After
a yes, Codex runs the command again. That worked when we approved parking an app.
**A deploy from a folder still asks a second time**, so run that one yourself for
now, or let a reviewed CI job do it.
[What happens after you approve](/articles/ai-agent-production-approval#what-happens-after-you-approve).

Write the rule in `AGENTS.md`, because an agent that doesn't know it may try
another way:

```md
## Deploying

- Check first: `gregale deploy --dry-run`
- Deploy: `gregale --non-interactive --json deploy --name my-api`
- If you see `approval_required`, show me the link and stop. Don't try another command.
- If you see `approval_denied`, read my reason and don't retry.
- After a deploy: `gregale --non-interactive --json app health my-api --errors`
```

[More on what to write there](/articles/write-deploy-rules-in-agents-md).
`--non-interactive` never opens a browser or waits for a prompt, and `--json`
gives Codex an error code it can read.

## If something still goes wrong

- **A bad release.** A new version gets 1% of the traffic first, then 10%, 50%
  and 100%, and goes back when errors rise (in beta).
  [How canary releases work](/articles/canary-deploys).
- **A changed setting.** `gregale mcp connection undo CONNECTION_ID --plan`
  shows what can go back. [Undo what an agent changed](/articles/undo-ai-agent-changes).
- **A surprise bill.** Set a [budget for the agent](/articles/ai-agent-hosting-budget).
- **Who did it?** Codex has its own key, so
  [the log can tell you](/articles/immutable-paas-audit-log-ai-coding-agents).

## What we tested

On December 23, 2026 we ran the CLI with a test agent key that had approvals for
deletes and production. A deploy, a new variable, a restart and deleting an app
each stopped with a review link. The live app didn't change. Reading logs,
`--dry-run` and creating a cron job worked without a question.
[All 16 attempts are in this table](/articles/ai-agent-production-approval#how-do-you-stop-people-clicking-through-every-approval).

We ran the commands ourselves with the agent's key. We didn't run the Codex
rules above; they follow Codex's documentation.

## How other hosts compare

| Host                   | What happens when Codex calls it                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Render MCP server**  | Can trigger deploys and change variables. Deleting stays in the dashboard or the REST API                                             |
| **Railway MCP server** | `railway mcp install --agent codex` sets it up. `accept-deploy` is marked destructive, so Codex should ask. Project tokens don't work |
| **Gregale**            | The API checks the approval categories on the key, so the answer is the same from the CLI, MCP or a script                            |

Codex asks before MCP tools that say they are destructive. That depends on the
tool being honest about it, and on Codex's settings.

## Check it yourself

1. Create a test key with `--approvals delete,production`, and start Codex with it.
2. Ask Codex to add a variable to a test app. It should come back with a link.
3. Run `gregale app health` on the app. The old version should still be live.
4. Delete the key: `gregale key delete KEY_ID`.

## Sources

Checked on December 23, 2026. Codex's documentation moved to a new address this year:
[Codex rules](https://learn.chatgpt.com/docs/agent-configuration/rules),
[Codex approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security),
[Render MCP server](https://render.com/docs/mcp-server),
[Railway MCP server](https://docs.railway.com/reference/mcp-server).

## Related

- [Deploy with Codex](/docs/codex)
- The same guide for [Claude Code](/articles/claude-code-deploy-production-safely), [Cursor (now Grok Build)](/articles/cursor-deploy-production-safely) and [Gemini CLI](/articles/gemini-cli-deploy-production-safely)
- [Which platforms require approval before AI code is deployed](/articles/ai-agent-production-approval#which-ai-development-platforms-require-approval-before-deploying)
- [Best cloud platform for AI coding agents](/articles/best-cloud-for-ai-coding-agents)
