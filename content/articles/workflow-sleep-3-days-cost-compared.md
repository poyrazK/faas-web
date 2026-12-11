**None of the engines below bills compute while a workflow sleeps. For a
run that does 3 short steps, sleeps 3 days and ends, the engine's own fee at
list prices is under $3 a month at 10,000 runs on every one, and $0 on several
free tiers.** The real bill is everything around the engine: the Workers or
servers that run your step code, a plan minimum, and the limits on how long a
run can wait and how many can wait at once. On Gregale the workflow has no fee
of its own. Its app is billed for the seconds it is awake, about 7 seconds per
run in our test, out of the plan's included hours.

## The workload

One run starts, does 3 steps of about 200 ms each (call an API, write a row,
send an email), sleeps 3 days, and ends. With runs spread over a 30-day month,
about a tenth of them are asleep at any moment: 100 at 1,000 runs a month,
1,000 at 10,000.

## The bill for the engine

Prices and counting rules from each vendor's pages on December 6, 2026; the
arithmetic is ours.

| Engine                        | Billed units per run                                  | 1,000 runs a month                      | 10,000 runs a month                       | You also pay for                                         |
| ----------------------------- | ----------------------------------------------------- | --------------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Temporal Cloud                | 5 Actions: start, 3 activities, 1 timer               | $0.25                                   | $2.50                                     | Storage; the Workers that run your code                  |
| Inngest                       | 4 executions: the run and 3 steps                     | $0 (Free: 50,000)                       | $0 (Free: 50,000)                         | Hosting the app Inngest calls                            |
| Trigger.dev                   | 1 run at $0.000025, plus about a second of compute    | $0 (inside Free's $5 of usage)          | $0 (inside Free's $5 of usage)            | Nothing else; the 3-day wait is free                     |
| Hatchet                       | Runs                                                  | $0 (Free: 1 million runs)               | $0 (Free: 1 million runs)                 | Your workers                                             |
| Cloudflare Workflows          | 3 steps; sleeps don't count as steps                  | $0 on Workers Free (3,000 steps a day)  | $0 on Workers Free                        | $5 a month for Workers Paid if you need it               |
| Vercel Workflow               | 14 events: 3 for the run, 3 per step, 2 for the sleep | $0 on Hobby (50,000 events)             | $2.80 at $0.02 per 1,000                  | Pro at $20 a month for commercial use                    |
| AWS Step Functions (Standard) | About 6 state transitions                             | $0.05 (4,000 free)                      | $1.40                                     | The Lambda functions that run the steps                  |
| AWS Lambda durable functions  | 5 durable operations: start, 3 steps, 1 wait          | $0.04                                   | $0.40                                     | Lambda compute; data written and retained                |
| Upstash Workflow              | 4 steps: 3 steps and the sleep                        | $0 (Free: 1,000 steps a day)            | $0.40 (about 1,330 steps a day)           | Hosting the endpoint Upstash calls                       |
| Gregale                       | No workflow units: seconds the app is awake           | About 1 GB-RAM-hour, inside Hobby's 200 | About 10 GB-RAM-hours, inside Pro's 1,000 | The plan: Hobby $10, or Pro $30 for 1,000 asleep at once |

How the units were counted:

- **Temporal** bills an Action for a workflow start, each activity started or
  retried, and each "Timer started", at $50 per million.
- **Inngest** says "a function run with five steps uses six executions". Its
  pages don't say whether `step.sleep` counts; if it does, the run is 5
  executions, still inside the free 50,000 at both volumes.
- **Vercel** lists "three for the run itself", "three for each step" and "two
  for each sleep()".
- **Step Functions** counts each state, including the start and end nodes, at
  $0.000025, after 4,000 free a month.
- **Lambda durable functions** charge $8 per million operations; AWS's own
  pricing example counts the start, each step and each wait.
- **Upstash** says "context.sleep ... generate ONE billed step", at $1 per
  100,000; its page doesn't say whether the start counts.
- **Gregale**: a 4-step run with a 90-second sleep was billed 0.0010
  GB-hours on December 6, 2026, about 7 seconds of a 520 MB instance. The
  app woke twice: once to start the run, once when the sleep ended.

## What the sleep itself costs

| Engine               | While the run sleeps                                                       | Longest sleep                                            |
| -------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------- |
| Temporal Cloud       | A timer Action when it starts, plus storage while the run is open          | Not stated on the pricing pages                          |
| Inngest              | Counts toward the run's lifetime                                           | Run lifetime 30 days on Free, 90 on Pro, 366 on Business |
| Trigger.dev          | "Does not count towards compute usage at all" past 5 seconds               | No maximum run duration                                  |
| Cloudflare Workflows | "Does not incur CPU time"; the sleeping instance's state counts as storage | 365 days                                                 |
| Vercel Workflow      | "Uses no compute while it sleeps"; 2 events                                | No limit                                                 |
| Step Functions       | One Wait state transition                                                  | An execution can run for 1 year                          |
| Lambda durable       | "Does not incur duration charges until execution resumes"                  | An execution can run for up to 1 year                    |
| Upstash Workflow     | One billed step                                                            | 7 days on Free, 1 year on pay-as-you-go                  |
| Gregale              | Nothing: the app pauses about a second after the last call, then parks     | 30 days on Hobby, 90 on Pro, 365 on Scale                |

Upstash's Free plan can't sleep for longer than 7 days, and Inngest Free
can't keep a run alive past 30 days. On Gregale Hobby a sleep may last 30 days.

## How many runs can sleep at once

Few vendors publish this on their pricing pages. On Gregale it is per app:
Hobby holds 100 runs that are sleeping or waiting for an event, beyond the 10
it runs at once; Pro holds 1,000 beyond 50; Scale holds 10,000 beyond 200. At
1,000 runs a month with a 3-day sleep, about 100 runs sleep at once, which
fits one Hobby app. At 10,000 runs a month, about 1,000 sleep at once, which
needs Pro or the runs split across apps.

## Which is cheapest

- **Lowest engine fee:** Inngest, Trigger.dev, Hatchet and Cloudflare Workers
  Free cost $0 for both volumes.
- **Fewest moving parts:** Trigger.dev runs your code too, so there is
  nothing else to host, if your code is TypeScript.
- **Already paying for the platform:** if your app is on Vercel Pro,
  Cloudflare Workers Paid or Gregale, the workflow adds little or nothing to
  the bill you already have.
- **Most expensive here:** Gregale, if you count only the workflow, because
  you pay for the plan. The plan also hosts the app, up to 5 apps on Hobby, so
  compare it with an engine plus the host you would need for the step code.

## Sources

Vendor pages read on December 6, 2026:
[Temporal pricing](https://temporal.io/pricing),
[Temporal Actions](https://docs.temporal.io/cloud/actions),
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Trigger.dev pricing](https://trigger.dev/pricing),
[Hatchet pricing](https://hatchet.run/pricing),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing),
[Vercel pricing](https://vercel.com/pricing),
[Step Functions pricing](https://aws.amazon.com/step-functions/pricing/),
[Step Functions quotas](https://docs.aws.amazon.com/step-functions/latest/dg/service-quotas.html),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Lambda durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow).
Gregale: [code-first workflows](/docs/code-workflows), [plans](/docs/plans)
and [the run behind the 7-second figure](/articles/durable-workflows-go).
