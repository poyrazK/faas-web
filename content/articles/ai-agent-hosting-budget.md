**To stop an AI coding agent from running up your cloud bill, limit what its credentials can create, put a budget that acts (not only alerts) on the account, and review any change that adds always-on cost before it runs.** On AWS, a budget action can apply a deny IAM policy or a service control policy, or target specific EC2 or RDS instances, automatically or after your approval. On Google Cloud, an alerts-only budget does not cap spending; a spend cap budget can, for services that support it. Those limits work on a whole account or project and can't tell which agent added the cost. Gregale adds a per-agent budget: it prices each change an agent makes before it happens and holds it for your approval once the agent is past its monthly budget.

## The usual setup, on any cloud

1. **Narrow credentials.** Give the agent a role that can deploy but not create new machines, databases or extra capacity. On AWS that is a deny IAM policy; many hosting platforms only offer tokens that can do whatever the account can.
2. **A budget that acts, not only alerts.** AWS budget actions run when actual or forecast cost crosses a threshold, for example 90% of the month's forecast, and can apply an IAM policy or SCP or target chosen EC2 and RDS instances. Google Cloud budgets are alerts-only unless you set a spend cap budget on the project (where the service supports it) or send budget notifications through Pub/Sub to a script, for example one that disables billing. Some platforms have a hard spend cap that stops at the ceiling; [this comparison](/articles/hard-cloud-spend-caps) lists which.
3. **Review always-on changes.** The expensive agent mistakes are rarely traffic. Warm instances, extra workers and bigger machines cost money every hour with no requests at all, so ask for a human review before an agent adds them.

## What those limits leave open

Account budgets act once the money is already being spent, and they stop everything or nothing: the policy that blocks the agent also blocks your own deploys. None of them knows which agent, session or change added the cost.

## Per-agent budgets on Gregale

On Gregale, every AI agent has a monthly budget for the always-on capacity
it adds to your bill. An agent can raise what you pay without any traffic,
for example by keeping instances warm, adding workers or giving warm
instances more RAM. Gregale prices each such change before it is made. Within
the budget it goes through; past it, the change waits for your approval, and
the review page shows what it adds per month.

### What the budget counts

The always-on cost the agent's changes keep running:

- warm instances (`min_instances`, a scaling policy's floor or schedule),
- services and workers, whose replicas run whatever the traffic,
- more RAM on warm instances,
- prewarming.

Each change is priced by how much it adds at the overage rate, before it is
made. Traffic-driven usage stays outside the agent’s budget. Your
[account spend cap](/features/strict-budgets) still limits that cost. Lowering cost never asks, and gives the budget back.

The default is half your plan's default spend cap. Set one per agent:

```sh
gregale mcp connection budget <id>             # budget and the always-on cost in use
gregale mcp connection budget <id> --set 40    # $40 a month
gregale mcp connection budget <id> --unlimited
gregale mcp connection budget <id> --default
```

An organization can cap every agent acting in it; the lower of the agent's
budget and the ceiling applies:

```sh
gregale org agent policy set --org acme --agents allow --max-budget 100
```

### The agent can check the cost first

An agent reads its own budget with `gregale mcp connection budget --self`
(MCP: `gregale_agent_budget`) and can price a change before it makes it:
`gregale app <slug> scale --plan` or the MCP tool `gregale_plan_scale` shows
the added cost, the budget left and whether a person would be asked. The
header `Gregale-Agent-Preview: budget` does the same for any client; Gregale
prices it as the real request and changes nothing.

## How the options compare

| Control                             | When it acts                                                                      | What it stops                                                              | Knows which agent |
| ----------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------- |
| **AWS budget actions**              | When actual or forecast cost crosses a threshold; automatically or after approval | What the IAM policy or SCP denies, or the EC2 and RDS instances you target | No                |
| **Google Cloud alerts-only budget** | Sends alerts                                                                      | Nothing by itself                                                          | No                |
| **Google Cloud spend cap budget**   | At the cap, for services that support it                                          | Spend on that project                                                      | No                |
| **Gregale spend cap**               | At the account's monthly cap                                                      | Compute stops and new requests get `HTTP 402`                              | No                |
| **Gregale agent budget**            | Before the change, priced at the overage rate                                     | Only that agent's change, until you approve it                             | Yes               |

## Sources

Vendor behavior checked against their documentation on December 1, 2026:
[AWS budget actions](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html),
[Google Cloud budgets and budget alerts](https://docs.cloud.google.com/billing/docs/how-to/budgets).

## Related

- [Hard cloud spend caps that actually stop runaway bills](/articles/hard-cloud-spend-caps)
- [Require approval before an AI coding agent changes production](/articles/ai-agent-production-approval)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Cap what each customer spends on AI calls](/articles/vercel-ai-gateway-alternatives-customer-spend-limits)
- [When Anthropic prompt caching pays off](/articles/anthropic-prompt-caching-pricing-break-even)
- Reference: [Limit what an agent adds to your bill](/docs/agents#limit-what-an-agent-adds-to-your-bill)
- [Build an AI assistant with memory and a limit per user](/articles/build-ai-assistant-with-history-and-limits)
