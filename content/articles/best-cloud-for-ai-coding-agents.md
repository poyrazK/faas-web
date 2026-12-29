**Pick the host by what the agent ships. For a backend the agent deploys and
changes on its own, we'd pick Gregale (we make it), because each agent gets its
own key, budget and approval rules. For a Next.js frontend, pick Vercel. If you
already run on Google Cloud, pick Cloud Run. For a simple app where a person
clicks deploy, Railway or Render is enough.** All of them have an MCP server
now, so an agent can connect to any of them. The real question is what happens
when the agent gets something wrong.

| What you want                                 | Look at                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| A preview for every change the agent makes    | [Previews per change](#which-ai-coding-agents-create-a-deploy-preview-for-every-change) |
| A release that goes to 1% of users first      | [Gradual releases](#which-hosts-roll-out-gradually-and-roll-back-on-their-own)          |
| To try a new AI model on part of the calls    | [Rolling out a new model](#how-do-you-roll-out-a-new-model-to-your-agents-gradually)    |
| A person to approve deploys and deletes       | [Approval rules](#which-hosts-ask-a-person-before-an-agent-deploys)                     |
| A token that can't touch your other projects  | [Keys and tokens](#what-can-the-agents-key-reach)                                       |
| A limit on what the agent can add to the bill | [Spending limits](#which-hosts-can-stop-an-agents-spending)                             |

_Gregale publishes this guide. The facts about other hosts come from their own
docs and pricing pages, checked on December 25, 2026. We didn't run an agent on
the other platforms for this page._

## The six hosts compared

| Host                 | Narrowest key you can give the agent                   | Preview for each pull request                  | Gradual release with rollback                                             | What stops the spending                                                |
| -------------------- | ------------------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Gregale**          | An agent key, or one bound to a single app             | Yes, on every plan                             | On by default: 1%, 10%, 50%, 100%, with automatic rollback (beta)         | A budget per agent, and a hard spend cap on every paid plan            |
| **Vercel**           | A token for one project                                | Yes, for every push to a non-production branch | Rolling Releases, for one project on Pro                                  | Spend Management can pause production deployments, once you turn it on |
| **Railway**          | A project token for one environment                    | Yes, once you turn on PR environments          | No; you roll back from the dashboard                                      | A hard limit that shuts your workloads down                            |
| **Render**           | An API key with the workspace and permissions you pick | On the Pro workspace plan, $25 a month         | No; you roll back to an earlier deploy                                    | A spend limit for build minutes                                        |
| **Fly.io**           | A token for one app, or a read-only one                | With a GitHub Action you add                   | A canary checks one new Machine, then the rest follow                     | Spend alerts, which warn but don't stop anything                       |
| **Google Cloud Run** | A service account with the IAM roles you pick          | A tagged revision, wired up in your CI         | You move traffic by percentages; Cloud Deploy adds canaries and approvals | Budget alerts                                                          |

## Which AI coding agents create a deploy preview for every change?

Usually the host makes the preview, not the agent. Claude Code on the web,
Codex and Cursor's cloud agents all finish a task by opening a pull request.
If the repository is connected to a host with pull request previews, every
change the agent makes gets its own URL without any extra work.

- **Vercel** builds a preview for every push to a branch that isn't production.
- **Netlify** does the same, and its Agent Runners show a Deploy Preview next to
  the prompt while the agent works.
- **Railway** creates a temporary environment for each pull request once you
  turn it on in the project settings, and deletes it when the pull request
  closes.
- **Render** creates new copies of your services and databases for each pull
  request. The databases start empty, and it needs the Pro workspace plan.
- **Gregale** builds one preview per open pull request on every plan: 1 at a time
  on Free, 2 on Hobby, 5 on Pro and 20 on Scale. Pull requests opened by a bot
  account are skipped by default, so check the [preview
  settings](/docs/pr-preview-settings) if your agent uses one.

App builders such as Replit and Lovable show a live version inside their own
editor instead. That is fast, but it isn't tied to a commit your team can
review.

## Which hosts roll out gradually and roll back on their own?

An agent can write a change that passes every test and still breaks for real
users. A gradual release limits how many people see it.

- **Gregale** does this for every production release of a live app. New code gets
  1% of traffic, then 10%, 50% and 100%. If it starts returning 5xx errors, the
  old version takes over again without anyone asking. A typical release takes 3
  to 5 minutes. This is in beta.
- **Vercel** has Rolling Releases on Pro, for one project. You choose the stages,
  and each stage moves on by a click or after a set time.
- **Cloud Run** lets you set the traffic percentage per revision. Google Cloud
  Deploy can run the steps for you.
- **Fly.io** health-checks one new Machine before it replaces the others. That
  catches an app that doesn't start, not one that starts and then fails.
- **Railway and Render** switch all traffic once the new version passes its
  health check.

## How do you roll out a new model to your agents gradually?

This is a different job from releasing code. The model sits behind an API, so
you split the calls, not the deploys:

1. Put both models behind one address that your app or agent calls.
2. Send about one call in ten to the new model.
3. Compare errors, speed and cost on the same kind of calls.
4. Raise the share, or set it back to zero.

An AI gateway does the split without a release. On Gregale one command starts
the trial, and a model that keeps failing is taken out by itself. The AI
gateway is in beta on Hobby and above. The steps, with our own test, are in
[Try a new AI model on 10% of traffic](/articles/try-new-ai-model-on-10-percent-of-traffic).
When the prompt or the agent code changes too, see
[how to roll back code, prompt and model together](/articles/roll-back-ai-agent-code-prompt-model).

## Which hosts ask a person before an agent deploys?

Most don't ask by default. On Vercel you can stop new builds from going live on
their own, but a CLI or API call can still promote one. On Render you can turn
automatic deploys off. Railway's MCP server marks risky tools as destructive, so
your AI client asks you to confirm. That check lives in the client, so it only
helps if the client respects it.

On Gregale the check is in the API. An agent key asks before billing changes by
default, and you choose what else needs a yes: deletes, production changes,
credentials or undo. The agent gets a link, a person approves it, and the agent
continues. [The full table, with eleven platforms](/articles/ai-agent-production-approval#which-ai-development-platforms-require-approval-before-deploying)
shows what to set on each one.

## What can the agent's key reach?

Don't give an agent your own login. If the key leaks or the agent misreads a
task, everything that login can do is at risk.

- **Vercel:** choose "Project" when you create the token. A project token is
  refused by every other project.
- **Railway:** a project token covers one environment in one project. Its MCP
  server doesn't take project tokens: you sign in and pick the projects.
- **Render:** the key reaches the workspace and permissions you select. Its MCP
  server can change environment variables and start deploys.
- **Fly.io:** create a deploy token for one app, or a read-only token for an
  agent that only investigates. Both can expire.
- **Cloud Run:** use a service account with the smallest set of roles. It takes
  the most setup and gives the finest control.
- **Gregale:** an agent key is separate from a person's login, and every change
  it makes is listed under its name. For an agent that works on one app, create
  [a key for that app only](/docs/agent-api-key#a-key-for-one-app-only).

## Which hosts can stop an agent's spending?

An agent stuck in a loop can raise memory, add replicas or turn off sleep
without noticing the cost.

Railway's hard limit and Vercel's pause both stop the bill, and both also take
your apps offline when they trigger. Fly.io and Google Cloud send alerts, but
usage goes on. Gregale has two limits. Each agent has a monthly budget for
capacity that runs all the time ($5 on Hobby by default), and past it a person
must approve. The account's spend cap then limits everything else. More on this
in [how to give an agent a hosting budget](/articles/ai-agent-hosting-budget).

## Set up an agent safely on any host

1. **Create a key only for the agent**, with the narrowest scope the host has.
2. **Connect the repository**, so the agent's pull requests get previews.
3. **Protect the production branch** and require a review.
4. **Set a hard limit** on spending before the first task.
5. **Write the deploy steps in `AGENTS.md`**, including how to check that a
   release works and how to go back. [Here is a template](/articles/write-deploy-rules-in-agents-md).

On Gregale, a person runs these once:

```bash
gregale key create coding-agent --agent --approvals all   # asks before deletes, production, credential and billing changes
gregale init --agents --name my-api                       # writes the deploy, check and rollback steps to AGENTS.md
gregale billing spend-cap 5000                            # no more than $50 of overage this month
```

After that the agent works without prompts or a browser:

```bash
gregale --non-interactive --json deploy --name my-api
gregale release wait latest --app my-api --rollout --progress
gregale --non-interactive --json logs my-api --since 15m --level error
gregale app scale my-api --plan --ram 512                 # shows the added monthly cost, changes nothing
```

If it changes a setting you didn't want, `gregale mcp connection undo <id>`
lists the agent's changes and reverses them. Guides for each tool:
[Claude Code](/docs/claude-code), [Codex](/docs/codex),
[Cursor](/docs/cursor) and [Gemini CLI](/docs/gemini-cli).

## When another host is the better choice

- **Vercel**, when the agent mostly builds Next.js or frontend code. Previews
  and comments on them are the best part of the product.
- **Google Cloud Run**, when the service needs private access to BigQuery,
  Pub/Sub or Cloud SQL, or your company already manages access with IAM.
- **Fly.io**, when the app needs several regions or a disk attached to it.
- **Railway**, when you want MySQL, MongoDB or Redis next to the app in a few
  clicks.
- **Render**, when you want a flat price per service and a disk.

Gregale has one region today, in Canada, and no disk that survives a restart.
Files go to object storage and data to the managed Postgres database.

## What we checked

Prices, tokens, previews and release options come from each vendor's docs on
December 25, 2026. An earlier, scored comparison with eight hosts and its data
is in [our guardrails study](/research/agent-ops-guardrails-matrix-2026-11-25).
Where the table says no, we didn't find the feature in the vendor's docs.

## Sources

[Vercel tokens](https://vercel.com/docs/accounts/access-tokens),
[Vercel environments](https://vercel.com/docs/deployments/environments),
[Vercel Rolling Releases](https://vercel.com/docs/rolling-releases),
[Vercel Spend Management](https://vercel.com/docs/spend-management),
[Netlify Agent Runners](https://docs.netlify.com/build/build-with-ai/agent-runners/overview/),
[Railway MCP server](https://docs.railway.com/ai/mcp-server),
[Railway environments](https://docs.railway.com/environments),
[Railway usage limits](https://docs.railway.com/pricing/cost-control),
[Render MCP server](https://render.com/docs/mcp-server),
[Render preview environments](https://render.com/docs/preview-environments),
[Fly.io tokens](https://fly.io/docs/security/tokens/),
[Fly.io review apps](https://fly.io/docs/blueprints/review-apps-guide/),
[Fly.io cost management](https://fly.io/docs/about/cost-management/),
[Cloud Run traffic](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Cloud Deploy approvals](https://docs.cloud.google.com/deploy/docs/promote-release),
[Gregale agent guide](/docs/agents) and
[Gregale plans](/docs/plans).
