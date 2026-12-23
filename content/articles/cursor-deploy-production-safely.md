**To let Cursor deploy safely, don't rely on its rules files. Give it its own
key on your host, and make that key ask a person before a production change or
a delete.** Cursor's run modes decide which commands start without asking. They
can't protect production once a command has started.

**Cursor is now called Grok Build.** Its download page says so, and its
documentation moved to `docs.grok.com`. The classic Cursor app is still there to
download, and the settings still live in `.cursor` folders, so this guide keeps
the old name.

If Cursor only needs to write code, let it open a pull request, test the
preview, and [approve the production job yourself](/articles/ai-agent-production-approval).
Then it needs no deploy key.

## What each run mode lets through

| Run mode           | What starts without asking                                                       | Good for deploys?                     |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------------------- |
| **Auto-review**    | Allowed calls, commands that fit the sandbox, and what a classifier lets through | With a key that asks on the host      |
| **Allowlist**      | Only what you listed                                                             | Yes, if deploy commands aren't listed |
| **Run Everything** | Every tool call, with no sandbox and no classifier                               | Only with a key that asks on the host |

The documentation itself says Auto-review is not a security boundary, because
the classifier can make mistakes. `.cursorrules` and `AGENTS.md` are
instructions. A model usually follows them, but nothing makes it.

So the last check belongs on the server, where the agent can't switch it off.

## Set up a key that asks

We make Gregale, so this part shows our CLI. Run it once, yourself:

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login                              # you sign in once in your browser
gregale key create cursor-agent --agent --approvals all
gregale init --agents --name my-api        # deploy steps in AGENTS.md
```

Set the key as `GREGALE_TOKEN` in the terminal or MCP environment Cursor uses.
Don't put it in a rules file or in Git. It overrides your own login. Without
it, Cursor works as you, and nothing asks.

`--approvals all` covers production changes, deletes, credentials, billing and
undo. For fewer questions use `--approvals delete,production`. A key without
this setting follows your account, which starts with billing only.

### Or connect over MCP

```sh
gregale mcp connect --client cursor
```

This connects Cursor to Gregale's hosted MCP server (in preview) with a browser
sign-in. **Read the access screen.** If you choose "Deploy and manage apps", that
choice is your approval, and its deploys won't ask again. An organization can
still require it. [How that grant works](/docs/agent-approval-settings#agents-connected-with-deploy-access).

The [Gregale plugin for Cursor](https://github.com/gregale-dev/gregale-cursor-plugin)
has the same MCP server plus a deploy skill and a diagnose skill.

## What a blocked deploy looks like

```sh
gregale --non-interactive --json deploy --name my-api
```

With a key that asks, the command ends with `approval_required` and a link.
Nothing is deployed. You open the link, see the exact request and the agent's
reason, and approve or deny it.

After a yes, Cursor runs the command again. That worked when we approved parking
an app. **A deploy from a folder still asks a second time**, so run that one
yourself for now, or let a reviewed CI job do it.
[What happens after you approve](/articles/ai-agent-production-approval#what-happens-after-you-approve).

A request lives for 30 minutes and works once. An API key can't approve, so
Cursor can't say yes to itself.

Add this to `AGENTS.md`, which Cursor reads from the root of the repository:

```md
- If a gregale command says `approval_required`, show me the link and stop.
- If it says `approval_denied`, read the reason and don't try another way.
- Never use my personal login. Use GREGALE_TOKEN.
```

## Four things that go wrong, and what helps

| Problem                                   | What helps on Gregale                                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cursor deletes or changes production      | The key asks a person first ([which actions ask](/articles/ai-agent-production-approval#how-do-you-stop-people-clicking-through-every-approval)) |
| A bad version goes live                   | 1% → 10% → 50% → 100% of traffic, and back when errors rise (beta)                                                                               |
| A variable, cron or scale setting changed | `gregale mcp connection undo` puts it back ([how](/articles/undo-ai-agent-changes))                                                              |
| A retry loop raises the bill              | A budget for the agent, and `gregale scale --plan` to see the price first ([how](/articles/ai-agent-hosting-budget))                             |

## What we tested

On December 23, 2026 we ran the CLI with a test agent key that had approvals for
deletes and production. A deploy, a new variable, more memory and deleting an app
each stopped with a review link, and the live app didn't change. The key could
read logs, plan a deploy and create a cron job without asking.

We ran the commands ourselves with the agent's key. We didn't test the run modes
inside Cursor; that table follows its documentation.

## How other hosts compare

| Host           | What stops a risky change                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Vercel MCP** | It can deploy to production when the grant and your team role allow it. Its docs tell you to turn on confirmation in the client |
| **Netlify**    | `netlify deploy` makes a draft and needs `--prod` to go live. You can also lock the live deploy                                 |
| **Gregale**    | The API checks the approval categories on the key, from the CLI, MCP or a script                                                |

## Check it yourself

1. Create a test key with `--approvals delete,production` and set it in Cursor's terminal.
2. Ask Cursor to change a variable on a test app, in Run Everything mode.
3. You should get a link, and the app should keep its old value.
4. Delete the key: `gregale key delete KEY_ID`.

## Sources

Checked on December 23, 2026:
[Run modes](https://docs.grok.com/build/agents-window/agent/security/run-modes),
[Cursor is now Grok Build](https://cursor.com/download),
[Vercel MCP](https://vercel.com/docs/mcp/vercel-mcp),
[Netlify CLI deploy](https://cli.netlify.com/commands/deploy/),
[Netlify deploys](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/).

## Related

- [Deploy with Cursor](/docs/cursor)
- The same guide for [Claude Code](/articles/claude-code-deploy-production-safely), [Codex](/articles/codex-deploy-production-safely) and [Gemini CLI](/articles/gemini-cli-deploy-production-safely)
- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [See who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
- [Best cloud platform for AI coding agents](/articles/best-cloud-for-ai-coding-agents)
