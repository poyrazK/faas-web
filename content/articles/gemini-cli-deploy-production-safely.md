**To let Gemini CLI deploy safely, add a policy rule that asks before the
deploy command, and give it a key on your host that asks before the change
itself.** The rule works on your machine. The key works everywhere, also in CI,
where nobody can answer a prompt.

**First check which tool you run.** Google moved most people from Gemini CLI to
Antigravity CLI on June 18, 2026. Gemini CLI still works with a paid API key and
with a Gemini Code Assist Standard or Enterprise license. If you moved, use
[Deploy with Antigravity](/docs/antigravity); the key and the approvals below
are the same.

If Gemini CLI only writes code, let it open a pull request and
[approve the production job yourself](/articles/ai-agent-production-approval).

## Rule on your machine: ask before a deploy

Put this in `~/.gemini/policies/deploy.toml`:

```toml
[[rule]]
toolName = "run_shell_command"
commandPrefix = "gregale deploy"
decision = "ask_user"
priority = 100

[[rule]]
toolName = "run_shell_command"
commandPrefix = "gregale app delete"
decision = "deny"
priority = 200
```

Change `commandPrefix` for any other tool. Three limits from the documentation:

- A policy file inside the project folder doesn't work today. Use the one in
  your home folder.
- Without a person at the keyboard, `ask_user` counts as `deny`.
- YOLO mode has a high-priority rule that allows every tool, so don't count on
  your own rule there.

The sandbox is a separate setting. On macOS its default profile limits where
files are written, but it allows the network, so a deploy command still reaches
your host.

## Key on your host: ask before the change

We make Gregale, so this part shows our CLI. Run it once, yourself:

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                               # you sign in once
gregale key create gemini-agent --agent --approvals all
gregale init --agents --name my-api         # updates AGENTS.md and .gemini/settings.json
```

Give Gemini CLI the key as `GREGALE_TOKEN`. It overrides your own login, so the
tool's changes are logged and limited as its own.

`gregale init --agents` also writes `.gemini/settings.json` when there is a
`.gemini` folder. Then Gemini CLI reads `AGENTS.md` next to `GEMINI.md`, and you
keep one set of rules for every agent.

`--approvals all` covers production changes, deletes, credentials, billing and
undo. A key without this setting follows your account, which starts with billing
only.

## Use it in CI, without prompts

```sh
gregale deploy --dry-run
gregale --non-interactive --json deploy --name my-api
gregale --non-interactive --json app health my-api --errors
```

`--non-interactive` never opens a browser. When a person must approve, the
command ends with `approval_required` and a link, and nothing is deployed.

Use that as a stop sign, not as the way to release from CI. A request lives for
30 minutes, so nobody sees one from a night job in time. And in our test a deploy
from a folder [asked a second time](/articles/ai-agent-production-approval#what-happens-after-you-approve)
after we approved it. For a deploy that waits for a person, use a
[reviewed job in GitHub Actions](/articles/ai-agent-production-approval#how-to-add-an-approval-step-before-ai-generated-code-is-deployed),
which can wait longer.

To hear about a request at once, add an account webhook for
`agent.approval.requested`.

## If a change was wrong

| What happened                             | What to do                                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| A bad version is live                     | New versions start with 1% of traffic and go back when errors rise (beta). `gregale rollback my-api` does it by hand                       |
| A variable, cron or scale setting changed | `gregale mcp connection undo CONNECTION_ID --plan`, then without `--plan` ([what it covers](/articles/undo-ai-agent-changes))              |
| Rows were deleted or changed              | Open a copy of the database from before the mistake and copy them back ([steps](/articles/undo-bad-delete-postgres-point-in-time-restore)) |
| A migration failed                        | [Test it on a branch first](/articles/test-migration-postgres-branch-ttl) next time; now, check the schema before you roll back the code   |
| You don't know what it did                | [Read the agent's log](/articles/immutable-paas-audit-log-ai-coding-agents)                                                                |

## What we tested

On December 23, 2026 we ran the CLI with a test agent key that had approvals for
deletes and production. A deploy, a new variable, a command inside the app and
deleting an app each stopped with a review link, and the live app didn't change.
Deleting the database was refused, because the key was limited to one project.
[All attempts are in this table](/articles/ai-agent-production-approval#how-do-you-stop-people-clicking-through-every-approval).

We ran the commands ourselves with the agent's key. We didn't run the policy file
above in Gemini CLI; it follows the documentation.

## How it compares with Cloud Run

| Layer                 | What stops a risky change                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gemini CLI itself** | It asks before tools by default, and `plan` mode only reads. Your policy rules add to that                                                                        |
| **Cloud Run**         | Its MCP server installs as a Gemini CLI extension. `gcloud run deploy --no-traffic` makes a version without traffic, and you move the traffic yourself afterwards |
| **Gregale**           | The API checks the approval categories on the key, so it asks no matter which tool makes the call                                                                 |

On Cloud Run, "deploy without traffic, then a person moves it" is a good pattern.
Give the agent no permission to change traffic.

## Check it yourself

1. Create a test key with `--approvals delete,production`, and start Gemini CLI with it.
2. Ask it to add a variable to a test app.
3. You should get a link, and the app should keep its old value.
4. Delete the key: `gregale key delete KEY_ID`.

## Sources

Checked on December 23, 2026:
[Gemini CLI policy engine](https://geminicli.com/docs/reference/policy-engine/),
[Gemini CLI sandboxing](https://geminicli.com/docs/cli/sandbox/),
[Google's note on moving to Antigravity CLI](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/),
[Cloud Run MCP server](https://github.com/GoogleCloudPlatform/cloud-run-mcp),
[Cloud Run rollouts](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration).

## Related

- [Deploy with Gemini CLI](/docs/gemini-cli) and [with Antigravity](/articles/antigravity-ide-mcp-server-deploy)
- The same guide for [Claude Code](/articles/claude-code-deploy-production-safely), [Codex](/articles/codex-deploy-production-safely) and [Cursor (now Grok Build)](/articles/cursor-deploy-production-safely)
- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [Best cloud platform for AI coding agents](/articles/best-cloud-for-ai-coding-agents)
