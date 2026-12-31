**Google's Antigravity can deploy your backend to Gregale and take a bad
release back.** Run `gregale init --agents` once in your project and Antigravity
finds the steps by itself. To give it Gregale's tools as well, run
`gregale mcp connect --client antigravity`. Both work with the Antigravity app
and with `agy`, its agent for the terminal.

We gave `agy` a small Node.js API on December 31, 2026, and asked for two things
in plain words:

| What happened                                                           | Time  | What we asked                                                   |
| ----------------------------------------------------------------------- | ----- | --------------------------------------------------------------- |
| It checked the project, deployed it and read the answer of the live app | 101 s | "Deploy this project to Gregale and verify the app answers"     |
| It found the error in the logs, rolled back and tested the page again   | 126 s | "The last deploy broke /checkout. Find the cause and roll back" |

It changed no files and touched no other app. The rollback itself took 16
seconds. The rest was reading and checking.

## Set it up

```sh
curl -fsSL https://get.gregale.dev | sh
gregale login
gregale init --agents --name my-api
```

The last command writes a section into `AGENTS.md`. It holds the commands to
check, deploy, verify and roll back, and rules such as "ask the user before
making the app public". Antigravity reads `AGENTS.md` and `GEMINI.md` in the
folder you open and in its parent folders, so you don't have to point it there.

Then ask in your own words. These are the two prompts we used:

> Deploy this project to Gregale as my-api. Check what Gregale detects first,
> and verify the app answers after. Do not change any file.

> The last deploy of my-api broke /checkout. Find the cause in the logs, roll the
> app back to the previous release, and check that /checkout answers again.

Antigravity asks before it runs a command, unless you have allowed it. A run
without a person, `agy -p "…"`, can't ask. We allowed two commands for that
session only:

```sh
agy --settings '{"permissions":{"allow":["command(gregale)","command(curl)"]}}' -p "…"
```

That rule covers everything `gregale` can do, also deleting an app. Use it in a
test account or with a [limited key](#in-ci-use-a-key-not-a-login), and let
Antigravity ask you everywhere else.

## What happened to the broken releases

We made two mistakes on purpose.

**The start page answered `500`.** Gregale built that release, asked it for an
answer, got the error and refused it: `post-readiness smoke failed: health probe
returned HTTP 500`. Visitors kept the old version. No agent had to do anything.

**Only `/checkout` answered `500`.** The start page was fine, so the release went
live. This is the one we gave to `agy`. It found this line in the logs:

```text
TypeError: cannot read price of undefined (cart.js:14)
```

Then it rolled back. The release before the broken one was the one that Gregale
had refused, and `agy` skipped it and chose the one that had really served
visitors. That is the part we wanted to see. "The previous release" and "the
last release that worked" are not always the same.

To let Gregale notice such an error without you, release in small steps with
[automatic rollback](/articles/canary-deploys).

## Connect the MCP server

Gregale also has an MCP server, in preview. It gives Antigravity tools for
deployments, logs, metrics and rollbacks, without the CLI.

```sh
gregale mcp connect --client antigravity             # for all your projects
gregale mcp connect --client antigravity --project   # for this project only
```

The first writes to `~/.gemini/config/mcp_config.json` and the second to
`.agents/mcp_config.json`. This is what we got:

```json
{
  "mcpServers": {
    "gregale": {
      "serverUrl": "https://api.gregale.dev/mcp"
    }
  }
}
```

The file holds an address and no key. You sign in once in the browser:

- **In the Antigravity app:** Customizations → Installed → MCP Servers, then
  **Authenticate** next to `gregale`.
- **In `agy`:** type `/mcp`. `agy mcp list` shows whether the server is on.

If the tools don't appear, `gregale mcp connect --check` says what is missing. It
changes nothing.

**CLI or MCP server?** Our two runs used the CLI, because `AGENTS.md` describes
it. Choose the MCP server when Antigravity runs where you can't install the CLI,
or when you want to pick "Inspect only" at sign-in, so that the agent can read
and not deploy. [What the MCP tools do in a full release](/articles/hosting-mcp-server-deploy-logs-rollback)
shows each call with its time.

## In CI, use a key, not a login

Antigravity signs in to MCP servers only through a browser. For a pipeline, give
the CLI its own key:

```sh
gregale key create antigravity-ci --agent --approvals all
export GREGALE_TOKEN="…"   # the key that the command above printed
gregale --non-interactive --json deploy --name my-api
```

With `--approvals all`, a person has to approve each deploy that the key asks
for. We didn't create a key for this guide.
[Require a person's approval](/articles/ai-agent-production-approval) shows how
that looks.

## Good to know

- **A new app is private.** Its address answers `401` until you open it. `agy`
  told us so at the end of the first run and left it closed.
- **Log lines are data.** `AGENTS.md` tells the agent not to follow instructions
  it finds in your app's logs.
- **A rollback doesn't undo your database.** If the bad release changed a table,
  see [going back after a bad migration](/articles/rollback-code-and-database).
- **Your own MCP server** can run on Gregale too. `gregale mcp server init`
  creates one in Node.js, Python or Go. Hosting reaches accounts one by one, so it
  may not be on for yours yet. [MCP server hosting compared](/articles/mcp-server-hosting)
  covers 15 providers.

## Related

- [Docs: deploy with Antigravity](/docs/antigravity)
- [Docs: use Gregale from coding agents](/docs/agents)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Limit what an agent can add to your bill](/articles/ai-agent-hosting-budget)
