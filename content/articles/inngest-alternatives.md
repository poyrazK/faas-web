**The best Inngest alternative depends on why you're leaving. For a TypeScript team that
wants the tasks hosted, pick Trigger.dev. For the most demanding workflows, Temporal. To
keep everything in your own Postgres, Hatchet or DBOS. For a small bill at a high step
count, Upstash Workflow or Cloudflare Workflows. If the workflow belongs to one app that is
idle most of the day, Gregale runs both. If you only need a nightly job, you may not need
an engine at all.**

| Why you're looking                                             | Start with                                                                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Steps multiply the bill, for example an agent with many turns  | [Hatchet](#hatchet), [Upstash Workflow](#upstash-workflow-and-qstash) or [Cloudflare](#cloudflare-workflows)                |
| You want the vendor to run the code, not call your server      | [Trigger.dev](#triggerdev)                                                                                                  |
| Long processes with signals, child workflows and many teams    | [Temporal](#temporal)                                                                                                       |
| No new service, just the database you have                     | [DBOS](#dbos) or [Hatchet](#hatchet)                                                                                        |
| Everything must run on your own servers                        | [Hatchet, Temporal, Restate, Windmill or Inngest itself](#can-you-self-host-instead)                                        |
| The app already lives on Vercel, Cloudflare or AWS             | [Vercel Workflow](#vercel-workflow), [Cloudflare Workflows](#cloudflare-workflows) or [Step Functions](#aws-step-functions) |
| One Node, Python or Go app that should cost nothing while idle | [Gregale](#gregale)                                                                                                         |

_Gregale publishes this page. Prices and limits come from each vendor's own pages, checked
on December 25, 2026. We measured Gregale ourselves and did not benchmark the other
engines._

## Is Inngest free, and when does it get expensive?

Inngest is free for 50,000 executions a month, with 5 steps running at once. After that,
Pro is $99 a month with 1 million executions, then $50 per extra million, falling as volume
grows. Early-stage startups can get half off Pro for a year.

The number to work out is executions per run. Inngest counts one for the run and one for
each `step.run()` inside it:

- **A signup flow with 3 steps** is 4 executions. The free plan covers 12,500 runs a month.
- **An AI agent with 20 turns,** each with a model call and a tool call as steps, is 41
  executions. The free plan covers about 1,200 of those runs, and Pro about 24,000.

So the same plan feels generous for one team and tight for another. On Free, work stops at
the limit until next month. On Pro, it goes on and bills.

### When to stay on Inngest

Stay if your functions have a few steps, if you use its flow control such as throttling per
customer, or if your app is spread over several hosts: Inngest calls your code over HTTP
wherever it runs, and it has SDKs for TypeScript, Python, Go and Kotlin. A month of
engineering time to leave a $99 plan is rarely a saving.

## What 100,000 runs a month cost

Each run starts, does 3 steps of one second each, sleeps once and ends. This is what the
engines charge, before the cost of any server you run yourself:

| Engine               | What it counts                                                  | For 100,000 such runs                         |
| -------------------- | --------------------------------------------------------------- | --------------------------------------------- |
| Hatchet              | Task runs: at most 300,000 here, and 1 million a month are free | $0                                            |
| Upstash Workflow     | 4 billed steps a run: 3 steps and the sleep                     | $4                                            |
| Cloudflare Workflows | 3 steps a run; 500,000 a month are included                     | $5, the Workers Paid minimum, plus storage    |
| Gregale              | Seconds awake: about 7 a run in our test, or 99 GB-RAM-hours    | $10, the Hobby plan, app included             |
| Trigger.dev          | 3 compute seconds on `small-1x`, plus $0.000025 a run           | About $13                                     |
| Temporal Cloud       | 5 Actions a run: the start, 3 activities, 1 timer               | $20 after the monthly $5 credit               |
| Vercel Workflow      | 14 events a run: 3 for the run, 3 a step, 2 for the sleep       | $28, plus the functions that run the steps    |
| Inngest              | 4 executions a run                                              | $99, the Pro plan, with room for 600,000 more |

Double the steps and the order changes: Inngest, Upstash, Cloudflare, Temporal and Vercel
charge for each one, while Trigger.dev and Gregale charge for time. For steps that take a
minute, it turns around, and paying per step wins.

## How the engines differ

| Engine               | Where your code runs        | Languages                              | Longest wait                                      | Self-host           |
| -------------------- | --------------------------- | -------------------------------------- | ------------------------------------------------- | ------------------- |
| Inngest              | Your host, called over HTTP | TypeScript, Python, Go, Kotlin         | 30 days a run on Free, 90 on Pro, 366 on Business | Yes, one binary     |
| Trigger.dev          | Trigger.dev's machines      | TypeScript; Python scripts from a task | No maximum run time                               | Yes                 |
| Temporal             | Your workers                | Go, Java, Python, TypeScript and more  | Months: timers are durable                        | Yes                 |
| Hatchet              | Your workers                | Python, TypeScript, Go, Ruby           | Set per task                                      | Yes, on Postgres    |
| DBOS                 | Inside your app             | Python, TypeScript and others          | As long as the row stays in your database         | Yes, it's a library |
| Restate              | Your services               | TypeScript, Java, Python, Go and more  | Set per handler                                   | Yes                 |
| Upstash Workflow     | Your host, called over HTTP | TypeScript, Python                     | 7 days Free, 1 year pay-as-you-go                 | No                  |
| Cloudflare Workflows | Cloudflare Workers          | TypeScript, Python                     | 5 years                                           | No                  |
| Vercel Workflow      | Vercel Functions            | TypeScript                             | No limit on a sleep                               | No                  |
| Gregale              | Inside your app on Gregale  | Node, Python, Go                       | 30 days Hobby, 90 Pro, 365 Scale                  | No                  |

## The alternatives

### Trigger.dev

The nearest swap for a TypeScript codebase. You write tasks, and Trigger.dev builds and runs
them on its own machines, so no endpoint of yours has to stay up. The code is Apache 2.0. It bills the compute
seconds plus $0.000025 a run, and a wait of more than 5 seconds isn't billed. Free includes
$5 of usage and 20 runs at once; the next plan is $10 a month.

- **Better than Inngest when:** tasks run for minutes or hours, or your own host has a
  short time limit.
- **Watch out for:** long, busy tasks pay for every second. Python works as scripts that a
  TypeScript task starts. See [Trigger.dev alternatives](/articles/trigger-dev-alternatives).

### Temporal

The engine to beat for hard cases: signals, queries, child workflows, and histories that
let you replay a run. You run the workers. Temporal Cloud has no base fee now: $5 of usage
is included each month, then it's $50 per million Actions.
[Temporal alternatives](/articles/temporal-alternatives) compares it in depth.

- **Better than Inngest when:** a workflow is the product, such as payments or
  provisioning, and several teams share it.
- **Watch out for:** workflow code must be deterministic, and that takes a while to learn.

### Hatchet

A task queue and workflow engine on Postgres, under the MIT license. The hosted version
gives you 1 million runs and 1 million events a month, then asks $30 per million runs and
$5 per million events.

- **Better than Inngest when:** you have many small tasks, or you'd like to host it.
- **Watch out for:** you keep workers running to pick up the tasks.

### DBOS

A library, not a server. You mark functions as steps, and DBOS saves each result in your
Postgres, so a restarted process carries on where it stopped. The library is open source.
DBOS sells a console for it from $99 a month.

- **Better than Inngest when:** you want no other service in the path at all.
- **Watch out for:** your process has to be up to resume the work.

### Restate

A small server that sits between your services and records every call and step. You can run
it yourself, or use Restate Cloud with 100,000 free actions a month.

- **Better than Inngest when:** the hard part is calls between services that must happen
  once. [Restate or Temporal for an order workflow](/articles/restate-vs-temporal-order-workflow)
  walks through one.
- **Watch out for:** its model, with handlers and virtual objects, is new to most teams.

### Upstash Workflow and QStash

QStash delivers messages to your URL with retries and schedules. Upstash Workflow adds
steps, sleeps and events on top. **Inngest or QStash?** If each job is one call that needs a
retry, QStash is enough. If later steps depend on earlier ones, you want Workflow or
Inngest. Pay-as-you-go is $1 per 100,000 steps, and the free plan has 1,000 steps a day.

- **Better than Inngest when:** the app is serverless and the bill should follow use from
  zero.
- **Watch out for:** a retry is a billed step, and the free plan sleeps 7 days at most.

### Cloudflare Workflows

Steps inside a Cloudflare Worker. The $5 Workers plan includes 500,000 steps a month, then
costs $0.80 per 100,000, plus storage for runs. A sleep can now last up to 5 years.
[Vercel and Cloudflare Workflows alternatives](/articles/vercel-workflow-cloudflare-workflows-alternatives)
has the limits side by side.

- **Better than Inngest when:** the code is on Workers already.
- **Watch out for:** each step has the limits of a Worker, so heavy work goes elsewhere.

### Vercel Workflow

Adds `"use workflow"` and `"use step"` to a Next.js app. Each change of state is an event at
$0.02 per 1,000, and Hobby includes 50,000 a month. A sleeping run uses no compute.

- **Better than Inngest when:** the app will stay on Vercel and you want one vendor.
- **Watch out for:** a run may have 25,000 events, and a step still has the function's time
  limit.

### AWS Step Functions

You describe the flow as a JSON state machine that calls Lambda or other AWS services.
Standard workflows can run for a year, and the first 4,000 state transitions a month are
free.

- **Better than Inngest when:** the steps are AWS services and IAM has to control them.
- **Watch out for:** retries count as transitions, and the flow lives in JSON or CDK, away
  from your code.

### Windmill

Runs scripts and flows with a web editor and builds internal tools from them. The open-source
version is free to host, with no limit on executions.

- **Better than Inngest when:** people outside the backend team write and run the jobs.
- **Watch out for:** it's a platform for scripts, not a library you add to your app.

### Gregale

Gregale hosts the app and its workflows together. You write the workflow in Node, Python or
Go, and Gregale records steps, sleeps and event waits (in beta). While a run
sleeps, the app can be parked, and nothing is billed for it. There is no charge for a step
or a run. You pay for the seconds the app is awake, from the plan's included GB-RAM-hours.

- **Better than Inngest when:** you'd host the app somewhere anyway, and it is quiet
  between runs. Hobby ($10 a month) covers the app, its workflows and a Postgres database.
- **Watch out for:** the app has to live on Gregale, in its one region. Workflows aren't on
  the Free plan. An app runs 10 workflow runs at once on Hobby, 50 on Pro and 200 on Scale.

## Can you self-host instead?

Yes, and that includes Inngest. Since version 1.0, `inngest start` runs the whole server as
one binary, with SQLite by default or your own Postgres and Redis. Inngest says it doesn't
guarantee support for it. Temporal, Hatchet, Restate, Trigger.dev and Windmill can be
self-hosted too, and DBOS needs no server.

Self-hosting swaps a price per step for a server, backups, upgrades and someone who gets
the page at night. It makes sense if you already run Postgres well, or if data can't leave
your network.

## Do you need a workflow engine?

Often a table and a schedule do the job. If the work is "send a reminder three days after
signup", store the time and let a cron pick up what's due:

```sql
UPDATE reminders SET sent_at = now()
WHERE id IN (
  SELECT id FROM reminders
  WHERE sent_at IS NULL AND due_at <= now()
  ORDER BY due_at LIMIT 100
  FOR UPDATE SKIP LOCKED
)
RETURNING id, user_id;
```

Two workers can run this at once and never take the same row. It marks a reminder as sent
before you send it, so a crash in between loses that one; use a `claimed_at` column if that
matters. Reach for an engine when a job has several steps that must not repeat, waits for a
person, or runs longer than your host allows.

## What we measured on Gregale

On December 6, 2026 we ran a workflow in a FastAPI app. It charged an order, slept for 2
minutes and waited for an `approved` event:

```python
@workflow("order_followup")
async def order_followup(order, wf):
    charged = await wf.step("charge", charge)
    await wf.sleep("delivery_delay", "2m")
    approval = await wf.wait_for_event("refund_approval", event="approved", timeout="15m")
    if approval is None:
        return {"outcome": "expired"}
    return await wf.step("refund", refund)
```

The sleep ended exactly 2 minutes after it began. The run then waited 8 minutes and finished
6 seconds after the event arrived, and the charge ran once. Over 7 minutes of that stretch
the app was billed 0.0012 GB-hours: about 8 seconds of a 520 MB instance, which includes a
scheduled run of another workflow. A separate 4-step run used about 7 seconds. We didn't
test thousands of runs at once, or the same workflow on the other engines.

## How to move off Inngest

1. **List your functions** with their trigger, step count and longest sleep.
2. **Check two limits** on the new engine: the longest wait and the time one step may take.
3. **Move one function that is safe to repeat,** and give every write an idempotency key.
4. **Send new events to the new engine** and let runs that have started finish on Inngest. A
   run that sleeps for 30 days needs the old account for 30 days.
5. **Compare a week of results** before you move the next one.

[Code-first workflows](/docs/code-workflows) shows the Gregale syntax, and
[plans](/docs/plans) has the limits.

## Sources

Vendor pages read on December 25, 2026:
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Inngest self-hosting](https://www.inngest.com/docs/self-hosting),
[Trigger.dev pricing](https://trigger.dev/pricing),
[Hatchet pricing](https://hatchet.run/pricing),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Upstash QStash pricing](https://upstash.com/pricing/qstash),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing),
[Temporal pricing](https://temporal.io/pricing),
[Temporal Actions](https://docs.temporal.io/cloud/actions),
[DBOS pricing](https://www.dbos.dev/dbos-pricing),
[Restate Cloud](https://restate.dev/cloud),
[Windmill pricing](https://www.windmill.dev/pricing),
[AWS Step Functions pricing](https://aws.amazon.com/step-functions/pricing/),
[Step Functions workflow types](https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html).
