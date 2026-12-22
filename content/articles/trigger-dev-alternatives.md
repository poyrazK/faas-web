**Trigger.dev runs your TypeScript tasks on its own machines, bills them by the
compute second, and doesn't bill waits longer than 5 seconds. Teams look
elsewhere when their code is Python or Go, when they want the work to run
inside their own app, or when they are already on AWS or Cloudflare.** For
those cases the common picks are Inngest or Hatchet (they call code you host),
Temporal (Workers you run), DBOS (a library on your Postgres), Cloudflare
Workflows, AWS Lambda durable functions, and Gregale, which runs Node, Python
and Go workflows in your app on its own platform.

## At a glance

Checked on each vendor's own pages on December 6, 2026:

| Option                       | Languages                                          | Where the task code runs         | Free each month                   | Paid entry                                  |
| ---------------------------- | -------------------------------------------------- | -------------------------------- | --------------------------------- | ------------------------------------------- |
| Trigger.dev                  | TypeScript; Python scripts from a task             | Trigger.dev machines             | $5 of usage, 20 concurrent runs   | Hobby $10: $10 of usage, 50 concurrent runs |
| Inngest                      | TypeScript, Python, Go, Kotlin                     | Your app, called over HTTP       | 50,000 executions                 | Pro $99: 1 million executions               |
| Hatchet                      | Not stated on the pricing page                     | Your workers                     | 1 million runs, 1 million events  | $30 per million runs                        |
| Temporal Cloud               | Go, Java, Python, TypeScript, .NET, Ruby, PHP      | Your Workers                     | $150 of credits for 90 days       | $50 per million Actions                     |
| DBOS                         | Python, TypeScript, Go, Rust, Java                 | Your app, state in your Postgres | The library is free (MIT)         | Pro $99: 1 million checkpoints              |
| Cloudflare Workflows         | Not stated on the pricing pages                    | Cloudflare Workers               | 3,000 steps a day                 | Workers Paid, $5 minimum: 500,000 steps     |
| AWS Lambda durable functions | JavaScript, TypeScript, Python, Java, Go, Rust, C# | AWS Lambda                       | Not stated for durable operations | $8 per million durable operations           |
| Gregale                      | Node, Python, Go                                   | Your Gregale app, scaled to zero | None for workflows                | Hobby $10: 5 apps, 200 GB-RAM-hours         |

## What Trigger.dev does well

- **No time limit.** "Runs have no maximum duration."
- **Free waits.** "A wait longer than 5 seconds does not count towards
  compute usage at all."
- **Small machines.** The Micro machine (0.25 vCPU, 0.25 GB) is $0.0000169 a
  second, plus $0.000025 per run.
- **Open source.** Apache 2.0, and self-hostable.

The limits that send people elsewhere: tasks are TypeScript (Python runs as a
script called from a TypeScript task), the code runs on Trigger.dev's machines
rather than beside your database, and all plans are capped at 1,500 API
requests a minute.

## The alternatives

### Inngest

Your functions stay in your app, wherever it runs, and Inngest calls them
over HTTP for each step. It bills executions: a run with five steps uses six.
Free covers 50,000 a month; Pro is $99 for 1 million.

### Hatchet

An MIT-licensed, Postgres-backed orchestrator you can self-host or use as
Hatchet Cloud: 1 million runs and 1 million events free a month, then $30 per
million runs, with no plan fee.

### Temporal Cloud

The most complete model (signals, queries, child workflows, versioning), and
the most to operate: you run Workers that poll for tasks. Serverless Workers
on AWS Lambda and Cloud Run are in public preview. Actions start at $50 per
million.

### DBOS

A library for Python, TypeScript, Go, Rust and Java that keeps workflow state
in your Postgres, with no orchestration service to deploy. DBOS Pro is $99 a
month for 1 million checkpoints.

### Cloudflare Workflows and AWS Lambda durable functions

Serverless options where the platform runs your code. A Cloudflare workflow
uses no CPU time while it sleeps, for up to 365 days. A Lambda durable
function is not billed for duration while it waits, and an execution can run
for a year.

### Gregale

Gregale runs workflows inside your Node, Python or Go app. A step is a function
call in your own code, next to your database client and secrets, and the app
scales to zero between calls. Each step retries 3 times with exponential
back-off unless you set a policy. `NonRetryableError` (`faas.NonRetryable` in
Go) fails a step at once. A step that runs out of attempts raises
`WorkflowStepError` into your function, where you can catch it. Workflows need
Hobby ($10 a month) or above.

## Tested on Gregale, December 6, 2026

A Python workflow loaded rows into a warehouse that answered 503 twice, then
published them to a search index that stayed down for 2 minutes. The load step
used the default policy; the publish step allowed 2 attempts:

```python
loaded = await wf.step("load", load)
published = await wf.step("publish", publish, retry=RetryPolicy(max_attempts=2, backoff="exponential"))
```

`gregale workflow attempts RUN_ID load` showed the back-off:

```text
ATTEMPT   STATUS      STARTED AT                 NEXT ATTEMPT
1         retrying    2026-12-06T13:34:26Z       2026-12-06T13:34:27Z
  error: upstream returned 503 on attempt 1
2         retrying    2026-12-06T13:34:27Z       2026-12-06T13:34:29Z
  error: upstream returned 503 on attempt 2
3         succeeded   2026-12-06T13:34:35Z       -
```

The publish step failed both of its attempts, and the run ended `failed` with
`Last Error: search index unavailable`. The step before it was not run again.

One thing the app's logs showed: the third load attempt ran twice, at
13:34:30 and 13:34:35. Gregale had not received the first answer, so it called
again 5 seconds later. Delivery is at least once, so pass the step's
`idempotency_key` (`workflow/<run-id>/<step>`) to any API that charges, sends
or writes.

## How to choose

- **TypeScript, and you want someone else's machines:** stay on Trigger.dev.
- **Python or Go:** Inngest, DBOS, Temporal or Gregale.
- **The code should run inside your existing app:** Inngest, DBOS or Gregale.
- **Already on AWS or Cloudflare:** Lambda durable functions or Cloudflare
  Workflows.
- **People who don't write code must change the flow:** n8n. See [Trigger.dev
  vs n8n](/articles/trigger-dev-vs-n8n).

## Sources

Vendor pages read on December 6, 2026:
[Trigger.dev pricing](https://trigger.dev/pricing),
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Hatchet pricing](https://hatchet.run/pricing),
[Temporal pricing](https://temporal.io/pricing),
[Temporal Cloud overview](https://docs.temporal.io/cloud/overview),
[Temporal Serverless Workers](https://docs.temporal.io/serverless-workers),
[DBOS pricing](https://www.dbos.dev/pricing),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Lambda durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html).
Gregale: [code-first workflows](/docs/code-workflows) and [plans](/docs/plans).
