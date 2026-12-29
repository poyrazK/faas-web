**Give the agent a monthly budget. On Gregale, every AI agent has one: a change that fits goes
through, and a change that doesn't waits until you approve it.** You see the price before the
money is spent, and the agent can't raise its own limit.

We tried that on December 26, 2026. We made a key for an agent, limited it to one test project
and gave it 5 dollars a month:

| What the agent did                          | What happened                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------- |
| Asked what one always-awake copy would cost | "adds $4.85 this month; $5.00 of $5.00 left". Nothing changed                      |
| Made that change                            | Done. $4.85 of the budget was used                                                 |
| Asked for four times the memory             | Stopped. "This change adds about $13.69 a month, past this agent's monthly budget" |
| Went back to a copy that sleeps             | Done without asking. The budget was at $0.00 again                                 |
| Tried to give itself $500                   | Refused                                                                            |
| Tried to create another key                 | Refused                                                                            |
| Tried to change an app outside its project  | "no such app"                                                                      |

The site stayed online with its old settings the whole time.

## Why agents get expensive

An agent that fixes a slow page may keep three copies of the app awake. That does make the
page faster. It also costs money every hour, with or without visitors, and nobody notices
until the invoice comes. Traffic is rarely the problem. Settings that stay on are.

So the budget counts exactly those:

- copies of an app that never sleep, also on a schedule
- services and workers that always run
- more memory for something that is always on
- copies that are started early for expected traffic

Making something cheaper never needs a question, and it gives the money back to the budget.

## Set it up

Make a key for the agent and limit it to the project it works on:

```bash
gregale key create my-agent --agent --projects my-shop
gregale mcp connection list              # shows the ID of each agent
gregale mcp connection budget AGENT_ID --set 5
```

Agents that you connect by signing in, such as Claude or Cursor, show up in the same list and
get a budget the same way. If you set nothing, the budget is half of your plan's normal
spending cap: $5 on Hobby, $25 on Pro and $75 on Scale.

In a company, an owner can put a ceiling above all agents:

```bash
gregale org agent policy set --org acme --agents allow --max-budget 100
```

## What the agent sees

An agent can ask for the price first. Nothing changes until it repeats the command without
`--plan`:

```bash
gregale app scale shop-web --plan --min 1
```

```text
changes:
  Minimum warm instances: 0 → 1
always-resident usage: ~0.0 → ~95.6 GB-h/30d
agent budget: adds $4.85 this month; $5.00 of $5.00 left
```

When a change is too big, the answer has a link for you. You open it, see the added cost per
month and say yes or no. After a yes, the agent repeats the same request. In our test we left
the question open, and the change was never made.

Two lines in `AGENTS.md` save time: "Use `--plan` before you change memory or the number of
copies. If Gregale asks for approval, show me the link and wait."

## What the budget doesn't cover

- **Visitors.** If a page gets popular, the extra usage is not the agent's. Your account has a
  [hard spending cap](/articles/hard-cloud-spend-caps) for that, on from the first day on
  every paid plan.
- **A new month.** The budget is for what the agent keeps running. If it uses $4.85 today, it
  still does on the first of January, until somebody turns it off.
- **Other clouds and the AI itself.** The bill for the model comes from its provider.
- **Mistakes that cost nothing.** Deleting data is free and still hurts. Add
  `--approvals all` to the key, so the agent asks before that too.
  [How approvals work](/articles/ai-agent-production-approval).

## If your app runs somewhere else

You can get part of this on any cloud. Give the agent a role that may deploy but may not
create servers or databases. Then add a budget that does something:

| Tool                        | When it acts                                             | What it can stop                                        | Knows which agent it was |
| --------------------------- | -------------------------------------------------------- | ------------------------------------------------------- | ------------------------ |
| **Gregale agent budget**    | Before the change                                        | That one change, until you say yes                      | Yes                      |
| **AWS budget actions**      | When the cost passes a line, by itself or after your yes | What a policy forbids, or EC2 and RDS machines you name | No                       |
| **Google Cloud spend cap**  | When a project reaches the cap, for supported services   | Those services in the project                           | No                       |
| **Google Cloud alert only** | It sends a message                                       | Nothing                                                 | No                       |

Those tools are useful, but they work after the money is spent, and they stop your own work
together with the agent's.

Checked against the public documentation on December 26, 2026:
[AWS](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html),
[Google Cloud](https://docs.cloud.google.com/billing/docs/how-to/budgets).

## Next steps

- [Limit what an agent adds to your bill](/docs/agents#limit-what-an-agent-adds-to-your-bill),
  with every option
- [Undo what an agent changed](/articles/undo-ai-agent-changes)
- [Put an app that AI wrote into production](/articles/deploy-vibe-coded-app-to-production)
- [What each plan includes](/pricing)
