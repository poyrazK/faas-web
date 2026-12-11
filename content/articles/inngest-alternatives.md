**Inngest counts every function run and every step as an execution: 50,000 a
month free, then $99 a month on Pro for 1 million. Its alternatives count
something else. Trigger.dev bills compute seconds, Hatchet bills runs,
Upstash Workflow and Cloudflare Workflows bill steps, Vercel Workflow bills
events, Temporal bills Actions, and Gregale bills the seconds your app is
awake.** Which one is cheaper depends on how many steps a run has and how long
those steps take, so the table counts one run with 3 steps and a sleep.

## At a glance

Checked on each vendor's own pages on December 6, 2026. A run here means:
start, 3 short steps, one sleep, done.

| Engine               | Billing unit                     | Units for one such run                                        | Free each month                       | Next step up                                                     |
| -------------------- | -------------------------------- | ------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------- |
| Inngest              | Execution (each run, each step)  | 4, if the sleep is not one (Inngest doesn't say)              | 50,000 executions, 5 concurrent steps | Pro $99 a month: 1 million, then $50 per million                 |
| Trigger.dev          | Compute second + $0.000025 a run | The steps' seconds; waits over 5 s are free                   | $5 of usage, 20 concurrent runs       | Hobby $10 a month: $10 of usage, 50 concurrent runs              |
| Hatchet              | Run (and event)                  | Not stated per step                                           | 1 million runs, 1 million events      | $30 per million runs, no plan fee                                |
| Upstash Workflow     | Billed step                      | 4: 3 steps and the sleep                                      | 1,000 steps a day                     | $1 per 100,000 steps                                             |
| Cloudflare Workflows | Step, plus CPU time and storage  | 3; the limits page says sleeps don't count as steps           | 3,000 steps a day on Workers Free     | Workers Paid ($5 minimum): 500,000 steps, then $0.80 per 100,000 |
| Vercel Workflow      | Event                            | 14: 3 for the run, 3 per step, 2 for the sleep                | 50,000 events on Hobby                | $0.02 per 1,000 events                                           |
| Temporal Cloud       | Action                           | 5: the start, 3 activities, 1 timer                           | $150 of credits for 90 days           | $50 per million Actions                                          |
| Gregale              | Seconds the app is awake         | About 7 seconds of a 520 MB app, for a 4-step run in our test | None: workflows start on Hobby        | Hobby $10 a month, 200 GB-RAM-hours included                     |

The unit counts for Vercel and Temporal follow each vendor's own counting
rules; Vercel's page gives "three for the run itself", "three for each step"
and "two for each sleep()".

## What to compare besides price

- **Where your code runs.** Inngest, Hatchet and Upstash Workflow call code
  you host. Trigger.dev runs your tasks on its machines. Cloudflare and
  Vercel run them on their serverless platforms. Temporal needs Workers. On
  Gregale the steps run in the app the workflow belongs to, which scales to
  zero.
- **How long a run may wait.** An Inngest run, sleeps included, can last 30
  days on Free, 90 on Pro and 366 on Business. Upstash allows a 7-day sleep on
  Free and 1 year on pay-as-you-go. Cloudflare allows 365 days. Gregale allows
  30 days on Hobby, 90 on Pro and 365 on Scale.
- **Concurrency.** Inngest's Free plan runs 5 steps at once, Pro 100 and
  Business 500. Trigger.dev allows 20 concurrent runs on Free and 50 on Hobby.
  A Gregale app runs 10 workflow runs at once on Hobby, 50 on Pro and 200 on
  Scale, and holds 100, 1,000 or 10,000 more that are sleeping or waiting for
  an event.
- **Languages.** Inngest links SDKs for TypeScript, Python, Go and Kotlin.
  Trigger.dev tasks are TypeScript. Gregale has Node, Python and Go SDKs.

## The alternatives

### Trigger.dev

The closest swap for TypeScript teams that want Trigger.dev to host the work.
There is no maximum run duration, and "a wait longer than 5 seconds does not
count towards compute usage at all". The smallest machine is $0.0000169 a
second. Apache 2.0, self-hostable.

### Hatchet

Billed by run and event rather than by execution: 1 million runs and 1
million events free a month, then $30 per million runs and $5 per million
events. The pricing page doesn't say how a multi-step workflow counts. MIT
licensed, backed by Postgres, and self-hostable.

### Upstash Workflow

Billed by step, $1 per 100,000. A sleep and a
`context.waitForEvent` each count as one billed step, and "each retry is
counted as an additional billed step". The Free plan allows 1,000 steps a day
and a sleep of up to 7 days. A run can have up to 1,000 steps.

### Cloudflare Workflows

For apps already on Workers. A sleep uses no CPU time and can last a year;
`step.waitForEvent` waits for outside input. Storage for running, sleeping and
finished instances counts toward the 1 GB-month included, then $0.20 per
GB-month.

### Vercel Workflow

For apps on Vercel. A workflow "uses no compute while it sleeps or waits on a
hook", and sleeps have no time limit. Every state change is an event at $0.02
per 1,000; a run may have 10,000 steps and 25,000 events. Hobby includes
50,000 events a month; Pro is $20 a month.

### Temporal Cloud

For complex orchestration: signals, queries, child workflows. You run the
Workers, or try the Serverless Workers preview on AWS Lambda or Cloud Run.

### Gregale

Gregale runs code-first workflows inside your Node, Python or Go app on
Gregale. Steps, sleeps, event waits and calls to other functions are recorded,
and a sleeping run holds no instance. There is no per-step or per-run fee: the
app is billed for the seconds it is awake, at plan memory plus 8 MB, from the
plan's included GB-RAM-hours. A sleep or wait can last 30 days on Hobby, 90 on
Pro and 365 on Scale. The catch: you host the app on Gregale, and Gregale has no
free tier for workflows.

## Tested on Gregale, December 6, 2026

In a FastAPI app, a workflow charged an order, slept 2 minutes, then waited
for an `approved` event:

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

The sleep ended exactly 2 minutes after it began. The run then waited 8
minutes for the event and finished 6 seconds after
`gregale workflow events RUN_ID approved --payload '{"by":"support@example.com"}'`,
returning `{"outcome":"refunded","refund_for":"ch_1001","approved_by":"support@example.com"}`.
The charge step ran once. Over 7 minutes of that stretch, which covered the
end of the sleep and most of the wait, the app was billed 0.0012 GB-hours:
about 8 seconds of a 520 MB instance, including a scheduled run of another
workflow.

## How to choose

- **Many short steps per run:** Gregale's per-second billing doesn't grow
  with the step count; check how Hatchet counts your workflow's tasks.
- **A few long steps:** per-step pricing (Inngest, Upstash, Cloudflare) beats
  paying for compute seconds.
- **TypeScript, and you want no host of your own:** Trigger.dev.
- **Already on Vercel or Cloudflare:** their own workflow products.
- **Python or Go app that should scale to zero with its workflows:** Gregale.

## Sources

Vendor pages read on December 6, 2026:
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Trigger.dev pricing](https://trigger.dev/pricing),
[Hatchet pricing](https://hatchet.run/pricing),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing),
[Vercel pricing](https://vercel.com/pricing),
[Temporal pricing](https://temporal.io/pricing),
[Temporal Actions](https://docs.temporal.io/cloud/actions).
Gregale: [code-first workflows](/docs/code-workflows) and [plans](/docs/plans).
