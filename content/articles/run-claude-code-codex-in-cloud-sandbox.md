**There are two ways to run Claude Code or Codex in a cloud sandbox. Run the whole agent
inside the sandbox when you want to let it work without asking you. Or keep the agent on
your computer and give it a sandbox as a tool, when it only needs somewhere to run risky
code. On Gregale the first is `gregale sandbox session open`, and the second is `gregale
mcp connect`. If you only want fewer permission prompts, the sandbox built into both
agents may be enough.**

| What you want                                         | Use                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------ |
| Fewer prompts while you watch                         | [The agent's own local sandbox](#try-the-built-in-sandbox-first)         |
| To let Claude Code work alone on a repository         | [The whole agent in a sandbox](#put-claude-code-inside-a-sandbox)        |
| Your local agent to run code somewhere else           | [A sandbox as a tool, over MCP](#give-a-local-agent-a-sandbox-as-a-tool) |
| To edit locally while the program runs in the sandbox | [`gregale sandbox dev`](#keep-your-editor-and-run-the-program-elsewhere) |
| An agent in CI                                        | [A key that can only start sandboxes](#use-it-in-ci)                     |

_Gregale publishes this page, and its sandboxes are in open beta. We checked the Claude
Code and Codex facts in their own docs on December 25, 2026._

## Try the built-in sandbox first

Both agents can limit what a command does on your own computer, at no cost:

- **Claude Code** has a sandboxed Bash tool. Type `/sandbox` to set it up. It covers shell
  commands. Its file tools, MCP servers and hooks still run directly on your computer.
- **Codex** uses its `workspace-write` mode in a folder under version control. Commands can
  write in that folder, and network access is off until you allow it.

You need a separate machine when nobody is watching. Anthropic's advice is to run Claude
Code with `--dangerously-skip-permissions` only [inside a container, a VM or its sandbox
runtime](https://code.claude.com/docs/en/sandbox-environments). Both companies also run
their agents in their own cloud. If your code is on GitHub and the work ends in a pull
request, that is the least to set up.

## Before you start on Gregale

Install the CLI and sign in. Starting a sandbox needs a verified email address.

```sh
npm install -g gregale@rc
gregale login
```

## Put Claude Code inside a sandbox

This starts a sandbox with open web access and opens Claude Code in your terminal. It needs
the Hobby plan or above:

```sh
gregale sandbox session open --repo octocat/Hello-World --ref master
```

Claude shows a sign-in link the first time. Open it, then paste the code into the terminal.
For a private repository, connect the GitHub App and add `--github`.

- **Ctrl+]** detaches and leaves the sandbox running. The command prints how to come back.
- The sandbox ends after 25 minutes. For longer, add `--lifetime 2h`. Hobby allows one hour,
  Pro four and Scale 24.
- To end it now, run `gregale sandbox session delete <id>`.

Get the work out before it ends: push a branch from inside, or copy a folder out with `gregale
sandbox session export <id> /workspace/results --out ./results --directory`. What is only in the sandbox is deleted with it.

Codex has no terminal shortcut like this one yet. The default sandbox has it installed, so
you can start it as a command, or use Codex on your computer with the next method.

## Give a local agent a sandbox as a tool

The agent stays where it is. It gets tools to start a sandbox, run commands, edit files and
open a port. This works on every plan, Free included:

```sh
gregale mcp connect
```

It adds the server `https://api.gregale.dev/mcp` to Claude Code, Codex, Cursor and other
clients it finds. The first time the agent connects, your browser asks what it may do.
Choose **Inspect only** if it shouldn't deploy. Sandboxes are off by default, so open
**Tools and optional access** and turn them on:

1. Under **Agent tools**, choose **Run code in sandboxes**.
2. Tick **Start sandboxes to run code**.

Then ask for it by name:

> Start a Gregale sandbox. Clone this repository's main branch there, run the tests and tell
> me what fails. Don't run anything on my computer. Close the sandbox when you're done.

The last two sentences matter. The agent still has its own shell, so having a sandbox
doesn't stop it from using your computer. If that must be impossible, turn off its local
shell tool or use the first method.

A command that the agent waits for can run for 60 seconds. For longer work it starts the
command in the background and reads the output later.

## Keep your editor and run the program elsewhere

This copies your folder into a sandbox, keeps both sides in step and shows the app on a
local port:

```sh
gregale sandbox dev . --port 3000 -- sh -c 'npm install && npm run dev'
```

Your editor and agent change files locally. The dependencies and their install scripts run
in the sandbox and never on your computer. `.git` isn't copied, and neither is anything in
your `.gitignore`. More in [Develop in a sandbox](/docs/sandbox-dev).

## Use it in CI

Nobody can click a sign-in link in CI, so the agent uses a key. This one can start sandboxes
and can't deploy:

```sh
gregale mcp connect --headless --toolsets sandbox
```

The agent reads it from `GREGALE_AGENT_KEY`. Keep it in your CI's secret store.

## Keep secrets out

- **Leave the network closed.** By default a sandbox reaches package registries and Git hosts
  only. Use `--network web` when the task needs the open internet.
- **Don't copy your `.env` in.** If the code has to call an API, let the platform add the key.
  The sandbox then holds a placeholder, and Gregale puts the real value on requests to the
  host you name:

  ```sh
  OPENAI_API_KEY=sk-... gregale sandbox session create --network web \
    --credential-value OPENAI_API_KEY@api.openai.com
  ```

  This needs Hobby or above, and works for APIs that take the key in the `Authorization`
  header.

- **Use a small Git token**, for one repository and a short time.
- **A sandbox isn't a review.** It protects your computer. It doesn't check the code that you
  merge afterwards.

## What it costs

A sandbox is billed for memory while it runs, with the CPU included, at $0.05 per GB-hour
after the hours in your plan. It freezes after 30 seconds without a call, and that time is
free. An hour of running at 1 GB is about 5 cents. Your Claude or OpenAI usage is separate.

| Plan  | Sandboxes at once | Memory | Longest session |
| ----- | ----------------- | ------ | --------------- |
| Free  | 1                 | 1 GB   | 30 minutes      |
| Hobby | 2                 | 1 GB   | 1 hour          |
| Pro   | 5                 | 2 GB   | 4 hours         |
| Scale | 20                | 4 GB   | 24 hours        |

If you haven't chosen a provider, compare [seven sandboxes for AI
agents](/articles/best-sandbox-for-ai-agents) and [what they
cost](/articles/ai-agent-sandbox-pricing). When the code is ready to ship, see how to [let
Claude Code deploy safely](/articles/claude-code-deploy-production-safely).

## Sources

[Claude Code: choose a sandbox environment](https://code.claude.com/docs/en/sandbox-environments),
[Codex: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security) and
[Gregale sandboxes](/docs/sandbox-beta).
