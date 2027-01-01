**The best Trigger.dev alternative depends on what you want to change. For tasks in
Python or Go, pick Hatchet or Inngest. To keep the code in an app you already host,
Inngest. To add no new service, DBOS on your own Postgres. For flows that people build
without code, n8n. For complex workflows in many languages, Temporal. To run the API and
its workflows in one app that sleeps between steps, Gregale. If your tasks are
TypeScript and the bill is small, staying is often the better choice.**

| If you want…                                                   | Start with                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Tasks written in Python, Go or Ruby, on your own workers       | [Hatchet](#hatchet)                                                        |
| Functions that stay in your app, on any host                   | [Inngest](#inngest)                                                        |
| No new service, only a library and Postgres                    | [DBOS](#dbos)                                                              |
| A plain job queue, without durable steps                       | [BullMQ](#bullmq-a-plain-queue)                                            |
| Signals, queries and child workflows, in seven languages       | [Temporal](#temporal)                                                      |
| To stay inside Cloudflare or AWS                               | [Cloudflare or Lambda](#cloudflare-workflows-and-lambda-durable-functions) |
| Flows that people edit on a screen                             | [n8n or Activepieces](#n8n-and-activepieces)                               |
| The API and its workflows in one app that sleeps between steps | [Gregale](#gregale)                                                        |
| The same tasks on your own servers                             | [Self-hosted Trigger.dev](#should-you-self-host-triggerdev-instead)        |

_Gregale publishes this page. Prices come from each vendor's own pages, checked on
December 24, 2026._

## Why teams leave Trigger.dev

- **Tasks are TypeScript.** Python runs as a script that
  [a TypeScript task starts](https://trigger.dev/docs/guides/python). That is fine for one script. It is awkward when
  the whole backend is Python or Go.
- **The code runs on Trigger.dev's machines.** Your tasks reach your database over the
  network, and the secrets they need are stored in a second place.
- **A retry starts the task again from the top.** To avoid repeating finished work, you
  [split it into smaller tasks](https://trigger.dev/docs/errors-retrying). Engines with recorded steps skip
  the finished ones for you.
- **Concurrency and logs grow with the plan.** Free has 20 concurrent runs. The $10 plan
  has 50 and the $50 plan has 200, then it is $10 for each 50 more. Logs stay for 1, 7 and
  30 days.
- **The security incident of November 1, 2026.** See the next section.

## If the November 1 incident is your reason

**Rotate the keys that your tasks used, at each provider, before you choose a new
tool.** Leaving Trigger.dev doesn't cancel a key that was already read.

Trigger.dev [reported](https://trigger.dev/blog/security-incident-report-nov-2026) that an
attacker got the root API keys of some customer environments and read the environment
variables there. It affected 0.66% of customers. They were told by email, and their
Trigger.dev keys were revoked. The company found no evidence of access to its production
databases or to dashboard accounts. People who host Trigger.dev themselves were not
affected.

1. Look for the emails of November 1 and 2, also in the inbox of the account's owner.
2. If you were affected, make new keys at every provider and delete the old ones there.
3. Read each provider's usage log from November 1 on.
4. Give each task its own key with few rights, on whichever tool you use next.

## When to stay on Trigger.dev

- Your tasks are TypeScript, and you don't want to host anything.
- Tasks run for hours. Trigger.dev has no maximum run time.
- Runs wait a lot. A wait longer than 5 seconds uses no compute, and the task continues
  with its memory as it was.
- You need a browser, ffmpeg or a bigger machine inside the task. Its build extensions
  cover these.

## At a glance

| Option                      | Task code in                                       | Where the code runs         | Free each month                                 | Lowest paid option                                                               |
| --------------------------- | -------------------------------------------------- | --------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------- |
| **Trigger.dev**, to compare | TypeScript; Python as a script                     | Trigger.dev's machines      | $5 of usage, 20 concurrent runs                 | Hobby $10, with $10 of usage                                                     |
| **Hatchet**                 | Python, TypeScript, Go, Ruby                       | Your workers                | 1 million runs and 1 million events             | $30 per million runs                                                             |
| **Inngest**                 | TypeScript, Python, Go, Kotlin                     | Your app, called over HTTP  | 50,000 executions                               | Pro $99, with 1 million executions                                               |
| **DBOS**                    | Python, TypeScript, Go, Rust, Java                 | Your app                    | The library, MIT license                        | Pro $99, with 1 million checkpoints                                              |
| **BullMQ**                  | Node.js, Python, Go, PHP, .NET, Elixir, Rust       | Your workers                | The library                                     | Your Redis or Postgres                                                           |
| **Temporal Cloud**          | Go, Java, Python, TypeScript, .NET, Ruby, PHP      | Your workers                | $5 of credits                                   | From $50 per million Actions                                                     |
| **Cloudflare Workflows**    | TypeScript, Python                                 | Cloudflare Workers          | 3,000 steps a day                               | Workers Paid $5, with 500,000 steps                                              |
| **AWS Lambda durable**      | JavaScript, TypeScript, Python, Java, Go, Rust, C# | AWS Lambda                  | Lambda's free tier, for compute                 | $8 per million operations, plus compute                                          |
| **n8n Cloud**               | Mostly no code                                     | n8n's cloud, or your server | None; the self-hosted Community edition is free | Starter: 2,500 executions for 20 euros a month                                   |
| **Gregale**                 | Node, Python, Go                                   | Your app, on Gregale        | None for workflows                              | Hobby $10, with 5 apps and 200 GB-RAM-hours; Pro $30, with 25 apps and 50 people |

## What the same job costs

One background job that runs for 10 seconds, for example a PDF export or a call to a
slow API. It is one run with one step:

| Option                   | 10,000 runs a month                   | 100,000 runs a month                    | You also pay for             |
| ------------------------ | ------------------------------------- | --------------------------------------- | ---------------------------- |
| **Trigger.dev** small-1x | $3.63, inside the $5 of Free          | $36.30: Hobby $10, plus $26.30 of usage | Nothing                      |
| **Hatchet Cloud**        | $0                                    | $0                                      | Workers that run the job     |
| **Inngest**              | $0: 20,000 executions                 | $99: 200,000 executions need Pro        | The app that runs the job    |
| **DBOS**                 | $0 without DBOS Pro                   | $0 without DBOS Pro                     | Your app and Postgres        |
| **Temporal Cloud**       | $1 for 20,000 Actions, before credits | $10 for 200,000 Actions, before credits | Workers, and support         |
| **Lambda durable**       | About $1                              | About $10                               | Data written and kept        |
| **Gregale**              | $10 (Hobby): 14 of its 200 hours      | $10 (Hobby): up to 139 of its 200 hours | Nothing inside the allowance |

Trigger.dev's small-1x machine has 0.5 vCPU and 0.5 GB, and we used 512 MB for Lambda
and Gregale too. For Gregale we counted one job at a time. Jobs that overlap in one app
share its hours, so the real number is often lower.

Two things decide most cases. **A tool that bills nothing for the engine still needs a
machine for the job:** an always-on worker for Hatchet or Temporal costs a few dollars a
month or more. **Short jobs with many steps favor a price per second;** long jobs with
one step favor a price per run. For an order with several steps and a wait, see
[the same table for ten engines](/articles/temporal-alternatives#what-the-same-workload-costs).

### When a sixth person joins

Five people fit in the free plan of Trigger.dev and of Inngest. The next one can cost more than all your
jobs, so count your team before you count runs. Seats on January 1, 2027:

| Tool               | People in the plan                        | What the next person costs                                      |
| ------------------ | ----------------------------------------- | --------------------------------------------------------------- |
| **Trigger.dev**    | 5 on Free and Hobby                       | Pro: $50 a month with 25 people and $50 of usage, then $20 each |
| **Inngest**        | 5 on Free, 15 on Pro                      | Pro: $99 a month, and $10 each after the 15th                   |
| **DBOS**           | 2 on Pro, 10 on Teams                     | Teams: $499 a month. The library alone has no seats             |
| **Hatchet Cloud**  | 3 without a card, 50 with one             | $10 each after the 50th                                         |
| **Temporal Cloud** | Its price page lists no charge per person | Nothing                                                         |
| **Gregale**        | 10 on Hobby, 50 on Pro, 200 on Scale      | Nothing until the plan is full                                  |

Roles and single sign-on are another step. Trigger.dev and Inngest list them for Enterprise only. Hatchet
includes them once you add a card, and Temporal in its base plan.

On Gregale the $30 of Pro also pays for the API and its database, if that database is awake for up to about 10
hours a day. Workflows that write to it around the clock need Scale, at $99.

## The alternatives

### Hatchet

An open-source queue and workflow engine on Postgres, with SDKs for Python, TypeScript,
Go and Ruby. Your workers connect to Hatchet Cloud, or to a Hatchet server that you run.
It is the closest match if you like Trigger.dev's dashboard and want tasks in another
language.

- **Better than Trigger.dev when:** you have a Python or Go backend, or many small runs.
  The first million runs a month are free on Hatchet Cloud.
- **Watch out for:** you host and update the workers.

### Inngest

Your functions stay in your app, on any host. Inngest calls them over HTTP, one step at a
time, and remembers finished steps. It counts one execution per run plus one per step.

- **Better than Trigger.dev when:** events start most of your work, or you deploy on
  Vercel or a similar host and want no worker.
- **Watch out for:** each step must finish inside your host's request limit. The price goes
  from $0 to $99 when you pass 50,000 executions. See
  [if you're leaving Inngest](#if-youre-leaving-inngest).

### DBOS

A library that writes each finished step to your Postgres. After a crash, your app
continues from the last step. There is no queue server and no account to create.

- **Better than Trigger.dev when:** you already run Postgres and a long-lived server, and
  want workflow state next to your data.
- **Watch out for:** your app has to be running to do the work, and the hosted dashboard
  is part of Pro at $99 a month.

### BullMQ: a plain queue

A job queue library on Redis, and now also on PostgreSQL. It has retries, delays,
schedules and job trees. It doesn't record steps inside a job.

- **Better than Trigger.dev when:** jobs are short, one retry policy is enough, and you
  already run Redis and a worker.
- **Watch out for:** a job that fails halfway starts again from its beginning.
  [Moving a BullMQ flow to a durable
  workflow](/articles/durable-workflows-nodejs#moving-a-bullmq-flow-over) shows when that becomes a problem.

### Temporal

The most complete engine: signals, queries, child workflows and versioning, in seven
languages. It also asks the most of you: workers to run and rules for workflow code to
learn.

- **Better than Trigger.dev when:** workflows are central to your product, run for months,
  or are shared by teams with different languages.
- **Watch out for:** it is a lot of machinery for a few background jobs. See [Temporal
  alternatives](/articles/temporal-alternatives).

### Cloudflare Workflows and Lambda durable functions

Both run your code, as Trigger.dev does. A Cloudflare workflow can sleep for up to 365
days and is billed by steps, CPU time and storage. A Lambda durable function can run for up
to a year and isn't billed for compute while it waits.

- **Better than Trigger.dev when:** your app and data are already there.
- **Watch out for:** you accept the platform's limits: memory and CPU time on Workers, and
  30 minutes for most Lambda calls.

### n8n and Activepieces

Visual tools with hundreds of ready connectors. n8n Cloud starts at 20 euros a month,
billed yearly, for 2,500 executions. Activepieces has a free plan with 1,000 credits and a
$20 plan.

- **Better than Trigger.dev when:** people outside the engineering team build and change
  the flows.
- **Watch out for:** review, tests and Git are harder than with code. We compared retries,
  crashes and prices in [Trigger.dev vs n8n](/articles/trigger-dev-vs-n8n).

### Gregale

This is our platform. A workflow is an async function inside your own Node, Python or Go
app. The app runs in a Firecracker microVM, next to the rest of your API, with the same
secrets and database connection. When a run waits, the app can go to sleep and stops
billing.

- **Steps are recorded.** A step that succeeded isn't run again when a later one fails.
  Each step has its own retry policy, with three attempts by default.
- **Waits last for days:** up to 30 on Hobby, 90 on Pro and 365 on Scale.
- **Old runs keep old code.** A run stays on the deployment that started it.
- **One bill:** the API, workflows, crons and PostgreSQL are on one plan, with a spend cap. A
  team takes Pro: $30 a month for 25 apps with 1 GB each, 1,000 GB-RAM-hours and 50 people.
- **Better than Trigger.dev when:** you have a Python, Go or Node API, and want its
  background work in the same repository, deploy and log.
- **Watch out for:** workflows are a preview feature on Hobby ($10 a month) and higher.
  There is one region and no GPU. One app can hold 100 waiting runs on Hobby, 1,000 on Pro
  and 10,000 on Scale. Realtime run updates for a browser, which Trigger.dev has, don't
  exist: you save progress in your database.

## If you're leaving Inngest

The same list applies, and the price works differently. Inngest is free for 50,000 executions a
month with 5 steps running at once, and Pro is $99 with 1 million. It counts one execution for the
run and one for each `step.run()`, so work out your own number first:

- **A signup flow with 3 steps** is 4 executions. The free plan covers 12,500 runs a month.
- **An AI agent with 20 turns,** each with a model call and a tool call as steps, is 41
  executions. The free plan covers about 1,200 runs, and Pro about 24,000.

Stay if your functions have few steps, if you use its flow control such as throttling per
customer, or if your app is spread over several hosts. You can also run it yourself:
`inngest start` is one binary, with SQLite by default, though Inngest doesn't guarantee support
for it.

When you move, check two limits on the new engine: the longest wait, and how long one step may
take. Send new events to the new engine and let the runs that have started finish on Inngest. A run
that sleeps for 30 days needs the old account for 30 days.

### Do you need an engine at all?

For "send a reminder three days after signup", a table and a cron are enough. Store the time, and
let the cron take what is due:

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

Two workers can run this at once and never take the same row. It marks a reminder as sent before
you send it, so a crash in between loses that one. Use an engine when a job has several steps that
must not repeat, or waits for a person.

## Should you self-host Trigger.dev instead?

It is Apache 2.0, and you can run it with Docker Compose or Kubernetes. That solves two
problems: your data stays with you, and most limits can be raised. Read
[their feature table](https://trigger.dev/docs/self-hosting/overview) before you decide.
Three things exist only on their cloud:

- **Checkpoints.** On your own server, a task that waits keeps its machine. A wait of
  three days is no longer free.
- **Warm starts,** which make the second run start faster.
- **Auto-scaling** of the worker servers.

You also run the web app, Postgres, Redis, ClickHouse and the workers, and their updates
and backups. If long waits are the reason you chose Trigger.dev, self-hosting removes the
part you liked. If you need an engine in your own network, compare it with Hatchet, which is
MIT licensed.

## What moving to Gregale looks like

| Trigger.dev                    | Gregale                                                |
| ------------------------------ | ------------------------------------------------------ |
| `task({ id, run })`            | `defineWorkflow('name', async (input, wf) => …)`       |
| `retry: { maxAttempts }`       | `wf.step(name, fn, { retry })`, for each step          |
| `wait.for({ days: 3 })`        | `wf.sleep('name', '3d')`                               |
| `wait.forToken(token)`         | `wf.waitForEvent('approved', { timeout: '7d' })`       |
| `schedules.task({ cron })`     | `trigger: { type: schedule, schedule: "0 7 * * *" }`   |
| `childTask.triggerAndWait()`   | `wf.call('function', input)`                           |
| Python script from a task      | `@workflow("name")` on a Python function               |
| Run metadata and React hooks   | No equivalent. Save progress in your database          |
| A machine preset for each task | One memory size per app. Put heavy work in its own app |

The same workflow in Python, with FastAPI:

```python
from fastapi import FastAPI
from gregale.workflows import RetryPolicy, serve_workflows, workflow

@workflow("export_report")
async def export_report(order, wf):
    rows = await wf.step("load", lambda ctx: load_rows(order["id"]))
    url = await wf.step(
        "upload",
        lambda ctx: upload_pdf(rows, key=ctx.idempotency_key),
        retry=RetryPolicy(max_attempts=5, backoff="exponential"),
    )
    approved = await wf.wait_for_event("approved", timeout="7d")
    return {"url": url, "approved": approved is not None}

app = FastAPI()
app.mount("/export_report", serve_workflows([export_report]))
```

```yaml
# gregale.yaml
workflows:
  - name: export_report
    trigger:
      type: manual
    code:
      run: export_report
      timeout: 60s
```

```bash
gregale deploy --name reports
gregale workflow run export_report --app reports --input '{"id":"o-1"}'
gregale workflow events RUN_ID approved --payload '{"by":"sam"}'
```

Let the runs that are already waiting finish on Trigger.dev. Send new events to the new
engine, and turn off the old schedules on the same day, so that nothing runs twice.

## What we tested

**A crash in the middle, December 24, 2026.** We ran an order workflow in production on
Gregale and killed the process three times inside the payment step. The run finished by
itself. The payment code ran five times, always with the same idempotency key, and the
steps that were already recorded did not run again. We then sent 100 orders in 8 seconds,
and all of them finished within 25 seconds. The details are in
[our Temporal guide](/articles/temporal-alternatives#what-we-tested-on-december-24-2026).

**A slow service, December 6, 2026.** A Python workflow loaded rows from a server that
answered 503 twice. The step waited, tried again and succeeded on its third attempt:

```text
ATTEMPT   STATUS      STARTED AT                 NEXT ATTEMPT
1         retrying    2026-12-06T13:34:26Z       2026-12-06T13:34:27Z
  error: upstream returned 503 on attempt 1
2         retrying    2026-12-06T13:34:27Z       2026-12-06T13:34:29Z
  error: upstream returned 503 on attempt 2
3         succeeded   2026-12-06T13:34:35Z       -
```

The app's log showed that the third attempt had run twice, because the first answer got
lost on the way. So a step runs at least once, not exactly once, and an idempotency key
matters. Trigger.dev's docs ask for one too.

We didn't run Trigger.dev or the other tools for this page. What we say about them comes from
their own pages.

## Try it on one task first

1. Choose a task that is safe to repeat.
2. Count its steps, its length, and how long it waits. Put your numbers in the cost table.
3. Stop the worker or app in the middle of a run. See which steps run again.
4. Deploy a new version while a run waits. See which version finishes it.
5. Move the schedule last.

## Sources

Vendor pages read on December 24, 2026:
[Trigger.dev pricing](https://trigger.dev/pricing),
[Trigger.dev limits](https://trigger.dev/docs/limits),
[Trigger.dev retries](https://trigger.dev/docs/errors-retrying),
[Trigger.dev self-hosting](https://trigger.dev/docs/self-hosting/overview),
[Trigger.dev incident report](https://trigger.dev/blog/security-incident-report-nov-2026),
[Hatchet pricing](https://hatchet.run/pricing),
[Hatchet documentation](https://docs.hatchet.run/home),
[Inngest pricing](https://www.inngest.com/pricing),
[DBOS pricing](https://www.dbos.dev/pricing),
[BullMQ documentation](https://docs.bullmq.io/),
[Temporal pricing](https://temporal.io/pricing),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Lambda durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html),
[n8n pricing](https://n8n.io/pricing/),
[Activepieces pricing](https://www.activepieces.com/pricing).
Gregale: [code-first workflows](/docs/code-workflows) and [plans](/docs/plans).
