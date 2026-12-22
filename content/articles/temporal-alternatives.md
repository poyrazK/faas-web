**Temporal gives you durable execution, but you run the Workers: the processes
that execute your workflow and activity code. Alternatives differ in where that
code runs. Inngest, Hatchet and Upstash Workflow call code you host. Trigger.dev
runs your TypeScript tasks on its own machines. DBOS is a library that keeps
workflow state in your Postgres. Cloudflare Workflows and AWS Lambda durable
functions run the code on their serverless platforms. On Gregale the workflow
engine is part of the platform that hosts your app.** Every option below can
sleep for days without billing compute for the wait.

## At a glance

Checked on each vendor's own pages on December 6, 2026:

| Engine                       | Where your workflow code runs                 | How it bills                                                        | Longest sleep or wait                           | Languages                                          |
| ---------------------------- | --------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| Temporal Cloud               | Your Workers, or Serverless Workers (preview) | Actions, from $50 per million, plus storage                         | Not stated on the pricing pages                 | Go, Java, Python, TypeScript, .NET, Ruby, PHP      |
| Inngest                      | Your app, called over HTTP                    | Executions: each run and each step; 50,000 a month free             | Run lifetime 30 days Free, 90 Pro, 366 Business | TypeScript, Python, Go, Kotlin                     |
| Trigger.dev                  | Trigger.dev's machines                        | Compute seconds plus $0.000025 per run; waits over 5 s are free     | No maximum run duration                         | TypeScript                                         |
| Hatchet                      | Your workers                                  | Runs: 1 million a month free, then $30 per million                  | Not stated                                      | Not stated on the pricing page                     |
| Restate                      | Your services                                 | Durable actions; 100,000 a month free                               | Not stated                                      | Not stated on the pricing page                     |
| DBOS                         | Your app, as a library on your Postgres       | Free MIT library; DBOS Pro $99 a month for 1 million checkpoints    | Not stated                                      | Python, TypeScript, Go, Rust, Java                 |
| Cloudflare Workflows         | Cloudflare Workers                            | Steps, CPU time and storage; 500,000 steps included on Workers Paid | 365 days                                        | Not stated on the pricing pages                    |
| AWS Lambda durable functions | AWS Lambda                                    | $8 per million durable operations, plus Lambda compute              | Executions run up to one year                   | JavaScript, TypeScript, Python, Java, Go, Rust, C# |
| Gregale                      | Your Gregale app, which scales to zero        | The seconds the app is awake; no per-step fee                       | 30 days Hobby, 90 Pro, 365 Scale                | Node, Python, Go                                   |

## Why teams look past Temporal

Temporal Cloud runs the Temporal Service; its overview says "You run Workers
that execute your Workflow and Activity code." A Worker is a process that
polls a task queue, so it has to be up when work arrives. Temporal's
Serverless Workers, which start Workers on AWS Lambda or Google Cloud Run when
a task queue has work, are in public preview.

The billing unit is the Action. Starting a workflow, starting or retrying an
activity, and starting a timer each count, so a run with three activities and
one sleep is 5 Actions: $0.00025 at $50 per million. The Developer plan has no
base fee; Business starts at $500 a month. New accounts get $150 of credits
that expire after 90 days.

If you already run Temporal well, there is little reason to move. The usual
reasons to look elsewhere are the Worker fleet, running a self-hosted
Temporal Service, or a team that only needs retries and sleeps for a handful
of background flows.

## The alternatives

### Inngest

Inngest calls functions in your own app over HTTP, so your code stays on your
host: Vercel, a container, or a server. An execution is "one function run or
one step execution", so a run with five steps uses six. The Free plan
includes 50,000 executions and 5 concurrent steps; Pro is $99 a month for 1
million executions, then $50 per million. A run, including its sleeps, can
last 30 days on Free and 366 on Business. Inngest is open source and can be
self-hosted.

### Trigger.dev

Trigger.dev runs your TypeScript tasks on its own machines, with no maximum
run duration. Waits longer than 5 seconds don't count toward compute, so a
long sleep costs nothing. The Free plan includes $5 of usage a month and 20
concurrent runs; Hobby is $10 a month with $10 of usage and 50 concurrent
runs. Trigger.dev is Apache 2.0 open source.

### Hatchet

Hatchet is an MIT-licensed orchestration engine, backed by Postgres, that you
can self-host or use as Hatchet Cloud. The cloud bills runs and events: 1 million runs and 1 million events free each
month, then $30 per million runs and $5 per million events, with no plan fee.

### Restate

Restate is a durable-execution server for your own services. Restate Cloud
bills durable actions, with 100,000 free a month; a sleep is
one action. Its awakeables wait for an outside signal. The server is open
source under a permissive license.

### DBOS

DBOS Transact is a library for "Postgres-native durable execution": your app
keeps its workflow state in Postgres, with no separate orchestration
service. The library is free and MIT licensed. DBOS Conductor adds workflow
management; DBOS Pro is $99 a month for 1 million checkpoints, then $50 per
million.

### Cloudflare Workflows

Cloudflare Workflows runs on Workers. A paused workflow uses no CPU time, a
sleep can last 365 days, and `step.waitForEvent` waits for outside input.
Workers Paid, which has a $5 monthly minimum, includes 500,000 steps a month,
then $0.80 per 100,000. A workflow can run up to 10,000 steps by default, or
25,000 if you raise the limit. Workers Free allows 3,000 steps a day and 1,024
steps per workflow.

### AWS Lambda durable functions and Step Functions

Lambda durable functions checkpoint steps and waits inside a Lambda function.
An execution can run for up to one year and is not billed for duration while
it waits. Durable operations cost $8 per million, plus data written and
retained. Step Functions Standard bills $0.000025 per state transition, with
4,000 free a month, and an execution can last a year.

### Gregale

Gregale runs code-first workflows in your own Node, Python or Go app. You
declare each workflow in `gregale.yaml` and serve it with the SDK's handler.
`step`, `sleep`, `waitForEvent` and `call` record their results, and the
function replays from those results when the run resumes. There are no Workers to run:
the app scales to zero between calls and is billed only while it is awake,
at plan memory plus 8 MB per second. Workflows are on Hobby ($10 a month),
Pro ($30) and Scale ($99), with no per-step fee. A sleep or wait lasts up to 30
days on Hobby, 90 on Pro and 365 on Scale. One app can hold 100 sleeping or
waiting runs on Hobby, 1,000 on Pro and 10,000 on Scale, beyond the 10, 50 or
200 it runs at once. Gregale is not open source.

## Tested on Gregale, December 6, 2026

We deployed a Go app with one workflow: two parallel fetch steps, a render
step, a 90-second sleep, then an upload step that fails while storage is down.
The upload ran its 2 attempts and failed. The workflow caught the
`*faas.WorkflowStepError` and waited for a `retry_upload` event. When we sent
it 2 minutes 22 seconds later, only the upload ran again. The fetch and render
steps did not. The run finished 6 seconds after the event.

```text
STEP NAME             STATUS           ATTEMPT
fetch_billing         succeeded        1
fetch_usage           succeeded        1
render                succeeded        1
cool_down             succeeded        0
upload                failed           2
retry_upload          succeeded        0
upload_again          succeeded        1
```

A second run of the same workflow, with its 90-second sleep, was billed
0.0010 GB-hours, about 7 seconds of the 520 MB instance. The code is in
[Durable workflows in Go without a Temporal cluster](/articles/durable-workflows-go).

## How to choose

- **You already run Temporal, or you need its full SDK surface (signals,
  queries, updates, child workflows):** stay on Temporal Cloud, and look at
  Serverless Workers if keeping Workers up is the pain.
- **Your app runs on Vercel or another host you keep:** Inngest or Hatchet
  call your code where it already lives.
- **Long TypeScript tasks and no servers of your own:** Trigger.dev.
- **No extra service, workflow state in your own database:** DBOS.
- **You are already on Cloudflare or AWS:** Cloudflare Workflows, Lambda
  durable functions or Step Functions.
- **You want the app and its workflows on one platform that scales to
  zero:** Gregale, on Hobby or above.

Four closer comparisons: [Restate vs
Temporal](/articles/restate-vs-temporal-order-workflow) for orders, [Prefect vs
Temporal](/articles/prefect-vs-temporal-worker-crash) after a worker crash,
[Temporal vs Airflow](/articles/temporal-vs-airflow-backfills) for backfills, and
[what self-hosting Temporal costs](/articles/temporal-self-hosted-cost).

## Sources

Vendor pages read on December 6, 2026:
[Temporal pricing](https://temporal.io/pricing),
[Temporal Cloud pricing](https://docs.temporal.io/cloud/pricing),
[Temporal Actions](https://docs.temporal.io/cloud/actions),
[Temporal Cloud overview](https://docs.temporal.io/cloud/overview),
[Temporal Serverless Workers](https://docs.temporal.io/serverless-workers),
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Trigger.dev pricing](https://trigger.dev/pricing),
[Hatchet pricing](https://hatchet.run/pricing),
[Restate pricing](https://restate.dev/pricing/),
[DBOS pricing](https://www.dbos.dev/pricing),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Lambda durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html),
[Step Functions pricing](https://aws.amazon.com/step-functions/pricing/).
Gregale: [code-first workflows](/docs/code-workflows) and [plans](/docs/plans).
