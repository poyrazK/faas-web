**Pick the sandbox by what your agent has to do. For GPUs, use Modal. For Windows
or macOS, use Daytona. For a stack you can also host yourself, use E2B. If your
app is on Vercel or Cloudflare, use the sandbox they already sell you. For a
machine that keeps its disk for weeks, use Fly.io Sprites. If the same agent also
deploys a backend, or you want one plan for apps and sandboxes, look at Gregale (we
make it, and its sandboxes are in open beta).** All seven run code away from your
computer. They differ in what they bill while the agent thinks, how long a session
can last and what survives when it ends.

| What your agent needs                         | Start with                                        |
| --------------------------------------------- | ------------------------------------------------- |
| A GPU                                         | Modal, or Daytona's GPU type                      |
| Windows or macOS                              | Daytona                                           |
| To run in your own cloud account              | E2B, which is open source                         |
| A disk that is still there next month         | Sprites, or Vercel Sandbox                        |
| Thousands of sandboxes at the same time       | Vercel Sandbox or Modal                           |
| To build an app and then host it in one place | Gregale, Vercel or Cloudflare                     |
| Tools over MCP, with no SDK to install        | [Gregale](#gregale)                               |
| Only to run one short piece of code           | [Maybe no sandbox](#do-you-need-a-sandbox-at-all) |

_Gregale publishes this page. Facts about the other products come from their own
docs and pricing pages, checked on December 25, 2026. We didn't run speed tests on
them, so this page has no speed ranking._

## Seven sandboxes compared

| Sandbox                | Isolation                                | Longest session                                 | When it goes idle                                              | Free to start                                   |
| ---------------------- | ---------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------- |
| **E2B**                | Firecracker microVM                      | 1 hour, or 24 hours on Pro; a pause resets it   | Ends after 5 minutes by default, or pauses if you ask          | $100 credit, once                               |
| **Daytona**            | Linux container by default, VMs optional | No fixed limit; you set the idle timer          | Stops after 15 minutes; the disk is still billed               | $200 credit                                     |
| **Modal**              | gVisor container, or a microVM           | 5 minutes by default; you set it                | Runs until its timeout, unless you set an idle timeout         | $30 credit every month                          |
| **Vercel Sandbox**     | Firecracker microVM                      | 45 minutes on Hobby, 24 hours on Pro            | Runs until its timeout, 5 minutes by default; files are saved  | 5 CPU-hours and 420 GB-hours a month            |
| **Cloudflare Sandbox** | A container in its own VM                | No fixed limit                                  | Sleeps after 10 minutes                                        | No, it needs the $5 Workers plan                |
| **Fly.io Sprites**     | microVM                                  | No limit                                        | Pauses within seconds; the disk stays                          | 3 Sprites                                       |
| **Gregale** (beta)     | Firecracker microVM                      | 30 minutes on Free, 1 to 24 hours on paid plans | Freezes after 30 seconds without a call, and that time is free | 1 session at a time, inside 20 GB-hours a month |

For what each one costs at the same size, see
[AI agent sandbox pricing](/articles/ai-agent-sandbox-pricing).

## What to check before you choose

**1. What you pay while the model thinks.** An agent spends most of its time
waiting for a model. E2B, Daytona and Modal bill the CPU and memory you reserved
for as long as the sandbox runs. Vercel and Cloudflare stop the CPU meter but keep
billing memory. Sprites bills what is used. Gregale bills memory, with the CPU
included, until the session freezes.

**2. Isolation.** Code that a model wrote is code nobody reviewed. A microVM has its
own kernel, so a kernel bug inside it isn't a bug on the host. gVisor puts a second
kernel in front of the real one. A plain container shares the host's kernel. If
users can type prompts, start with a microVM or gVisor. [Why the kernel
matters](/articles/microvm-isolation).

**3. The network.** Someone can hide instructions in a web page or a README that the
agent reads. A sandbox with open internet access can then send your files away.
Look for a way to allow only the hosts the task needs.

**4. Credentials.** Don't put a real token in the sandbox if the platform can add it
outside. Vercel and Gregale can both attach a credential to requests for the hosts
you name, so the code inside never sees it.

**5. What is left at the end.** Some products save the disk by default, some delete
everything, and some keep memory and running processes too. If a task can take
days, test a pause and a resume before anything else.

## E2B

You start a sandbox from a template and run commands or notebook cells in it. The
whole stack is open source, and E2B documents how to run it on your own machines.

- **Best for:** code interpreters, agents written against its SDK, and teams that want
  to host the sandboxes themselves.
- **Watch out for:** sessions longer than one hour or more than 10 at a time need Pro,
  at $150 a month plus usage. When the 5-minute timer ends, the sandbox is deleted
  unless you set it to pause.

If you're leaving it, read [E2B alternatives](/articles/e2b-alternatives).

## Daytona

Full development machines for agents, on Linux, Windows or macOS.

- **Best for:** agents that need a desktop, another operating system or a GPU.
- **Watch out for:** the default type is a container. The idle timer counts calls from
  outside, so it can stop a sandbox while a long script is still running inside.

## Modal

Sandboxes on a platform built for Python and GPUs.

- **Best for:** agents that train or run models, and very large batches: Starter allows
  250 containers at once and Team 10,000.
- **Watch out for:** CPU in a sandbox costs almost three times what Modal charges for its
  other work, and memory about a third more. A sandbox ends after 5 minutes unless you
  set a longer timeout.

## Vercel Sandbox

- **Best for:** apps already on Vercel. It logs in with your project's identity, saves
  files by default and runs in 19 regions.
- **Watch out for:** each vCPU comes with 2 GB of memory, and memory is billed until the
  sandbox stops. A sandbox left idle all month is about $31.

## Cloudflare Sandbox

- **Best for:** apps on Workers. CPU is billed only when it is used.
- **Watch out for:** sizes are fixed. A full vCPU comes with 6 GiB of memory. You call it
  from a Worker, so you also run one.

## Fly.io Sprites

- **Best for:** one long-lived computer per agent. It sleeps by itself and wakes with
  its disk.
- **Watch out for:** output written to a file doesn't count as activity, so a quiet
  background job can be put to sleep unless you hold it awake.

## Gregale

The same platform that hosts your API gives the agent a computer. A session has root,
a `/workspace` and presets with Codex, Claude Code or OpenCode installed. There is no
separate sandbox subscription: running time uses the plan's GB-hours, together with
your apps.

- **Best for:** an agent that writes a backend, tests it and then deploys it; and small,
  irregular use where a monthly minimum of $150 makes no sense.
- **Agents can use it with nothing installed.** The hosted MCP server has tools to start
  a sandbox, run commands, edit files and open a port. [How to connect Claude Code or
  Codex](/articles/run-claude-code-codex-in-cloud-sandbox).
- **The network is closed by default** to everything but package registries and Git
  hosts. Open internet is a choice, on Hobby and above.
- **Start time.** On December 25, 2026 we started 20 default sandboxes one after
  another. The platform had them ready in 0.37 seconds (median). From a laptop, over
  the internet, the first command was done after 1.3 seconds.

What it doesn't do yet:

- It's in open beta, in one region (Canada).
- No GPU, no Windows, and the notebook-style code interpreter isn't switched on.
- At most 20 sessions at once, on the Scale plan. Hobby has 2.
- The client packages aren't on npm or PyPI yet. You download them with the CLI.
- The first start from a public image is slow, because the image is prepared first. In
  our test `ubuntu:24.04` took 18 seconds and `node:22` took 110. The next starts took
  0.37.

The full limits are in the [sandbox beta guide](/docs/sandbox-beta).

## Do you need a sandbox at all?

Not always:

- **The agent calls your own functions.** Then you already control what runs. Check the
  arguments instead.
- **It works on your repository, and you watch it.** Claude Code and Codex can restrict
  commands on your own computer.
- **It runs one short calculation.** A one-shot run is simpler, because there is nothing
  to close. On Gregale that is a [code run](/docs/executions).

You do need one when the code comes from a model or a stranger and no person reads it
first.

## Try your own task on two of them

Published start times rarely match what you'll see. Take one real task and measure:

1. The time from "create" to the end of the first command, 20 times.
2. The same with 10 sandboxes at once.
3. A pause of ten minutes, then a resume. Is the file still there? Is the process?
4. The bill for that hour.

Our [open benchmark script](https://github.com/poyrazK/faas/tree/main/scripts/sandbox-benchmark)
does the first three for E2B, Daytona and Gregale.

## Sources

[E2B billing](https://docs.e2b.dev/billing),
[E2B sandbox lifetime](https://docs.e2b.dev/faq/sandbox-lifetime),
[E2B open source](https://e2b.dev/open-source),
[Daytona sandboxes](https://www.daytona.io/docs/en/sandboxes/),
[Daytona billing](https://www.daytona.io/docs/en/billing/),
[Modal pricing](https://modal.com/pricing),
[Modal Sandbox reference](https://modal.com/docs/reference/modal.Sandbox),
[Vercel Sandbox](https://vercel.com/docs/sandbox),
[Vercel Sandbox pricing](https://vercel.com/docs/sandbox/pricing),
[Cloudflare Sandbox options](https://developers.cloudflare.com/sandbox/configuration/sandbox-options/),
[Cloudflare Sandbox security](https://developers.cloudflare.com/sandbox/sdk/concepts/security/),
[Cloudflare Containers pricing](https://developers.cloudflare.com/containers/pricing/),
[Fly.io Sprites](https://fly.io/sprites/) and
[Gregale sandboxes](/docs/sandbox-beta).
