**Pick Temporal when a workflow must continue by itself after a worker dies. In
our test, Temporal restarted the interrupted step 11 seconds after we killed the
worker. Prefect left the run marked as running, and nothing continued it until
we started it again. Pick Prefect for scheduled Python data jobs, where someone
or an automation can start a failed run again and saved results skip the
finished steps.**

| After `kill -9` on the worker | Temporal               | Prefect                             |
| ----------------------------- | ---------------------- | ----------------------------------- |
| Who restarts the work         | The server, by itself  | You, or an automation you set up    |
| Finished step                 | Not run again          | Not run again, if results are saved |
| Interrupted step              | Runs again             | Runs again                          |
| Time until it continued       | 11 s                   | When we started it again            |
| What the dashboard showed     | Running, with a retry  | Running, with no worker             |
| Setup needed for this         | A timeout on each step | Saved results and a cache rule      |

## What we tested

On 22 December 2026 we ran the same order in both, on one laptop, once each:
authorize a payment, reserve stock, capture the payment. The three calls went to
a fake provider that counts them. We killed the worker with `kill -9` while
"reserve" was running.

- **Temporal:** Python SDK 1.38.0 on the development server. Step timeout 10
  seconds, first retry after 1 second.
- **Prefect:** 3.9.8 with a local server, starting the flow from a script.

Not tested: Prefect Cloud, Prefect deployments on a work pool, and Prefect's
pause for input. What we say about those comes from the documentation.

## Why they behave differently

### Temporal keeps the work on the server

The server knows which step was given to a worker and how long it may take. When
the 10 seconds passed without an answer, it gave the step to the next worker.
"Authorize" ran once. "Reserve" ran twice, because the first try had already
reached the provider.

The step timeout decides how fast this happens. For a step that takes an hour,
add heartbeats, or a dead worker is noticed only after an hour.

### Prefect keeps the work in your process

A Prefect flow is a Python function that reports its state to the server. When
the process dies, the last report stays there. Our run was still "Running" with
no process behind it.

Prefect has two answers, and both need setup:

- **Finding dead runs.** Flow runs from deployments can send heartbeats. An
  automation then marks a silent run as crashed, after nine minutes by default,
  and can start it again. Prefect Cloud offers this as a ready policy. On your
  own server you create the automation.
- **Skipping finished steps.** Results aren't saved by default. We added two
  settings to each task:

```python
from prefect import flow, task
from prefect.cache_policies import INPUTS

@task(persist_result=True, cache_policy=INPUTS, retries=3)
def authorize(order_id: str) -> str:
    return payments.authorize(order_id, idempotency_key=order_id)
```

When we started the same order again, "authorize" was marked "Cached" and didn't
call the provider. "Reserve" and "capture" ran.

The results must be somewhere the next worker can read, such as a bucket. The
default is the local disk of the machine that just died.

### Both repeat the interrupted step

"Reserve" was called twice in both tests. No engine can know whether a call that
got no answer went through. Send an idempotency key with each write, whichever
one you pick.

## Long waits for a person

A Temporal workflow can wait for a signal for weeks. No worker needs to stay on
for it, and the wait is part of the workflow.

Prefect can pause a flow for input, or suspend it so its process exits. A
suspended flow starts from the top when it resumes, so saved results matter
there too. That fits "check this import before we publish it". For thousands of
orders that each wait for days, Temporal is the better fit.

## What each asks of you

|                    | Temporal                                    | Prefect                                          |
| ------------------ | ------------------------------------------- | ------------------------------------------------ |
| How you write it   | Workflow code that must replay the same way | Normal Python with decorators                    |
| Changing code      | Open workflows need versioning              | The next run uses the new code                   |
| Languages          | Go, Java, Python, TypeScript and others     | Python                                           |
| Hosted price       | $50 per million actions                     | Free for 2 users; Starter $100 a month           |
| Self-hosted        | Server and Postgres                         | One server; Postgres and Redis for larger setups |
| Memory in our test | About 111 MB                                | About 59 MB                                      |

Temporal's versioning is real work: when we added a step while an order was
open, that order got stuck until the old code came back. Prefect has no such
rule, because it doesn't replay the flow.

## Which to pick

| Your workflow                                      | Pick                             |
| -------------------------------------------------- | -------------------------------- |
| Payments, orders, account setup                    | Temporal                         |
| Nightly import that a person checks in the morning | Prefect                          |
| Python data tasks with schedules and a dashboard   | Prefect                          |
| Thousands of open processes that wait for days     | Temporal                         |
| Several languages in one process                   | Temporal                         |
| One job, three steps, once a night                 | Cron and a saved marker per step |

## Verify it

Take your most important flow and add a 30-second sleep to its second step.
Start it, kill the worker with `kill -9` during the sleep, and wait ten minutes.
Then count three things: did it continue by itself, how often was the first step
called, and did anyone get an alert?

## On Gregale

Gregale (we run it) has code-first workflows, in preview on Hobby and above. The
steps run in your app, the app sleeps during waits, and there is no fee per step.
It suits product flows in an app you already host there. It isn't a data
orchestrator: for Python pipelines with schedules, backfills and a run
dashboard, Prefect is the better tool, and for workflows across many services
Temporal is.

Related: [Temporal alternatives](/articles/temporal-alternatives), [Temporal vs
Airflow for backfills](/articles/temporal-vs-airflow-backfills) and [durable
workflows in Python with
FastAPI](/articles/durable-workflows-python-fastapi).

Sources: our test; Prefect on [crashed
runs](https://docs.prefect.io/v3/advanced/detect-zombie-flows), [saved
results](https://docs.prefect.io/v3/advanced/results), [pausing
flows](https://docs.prefect.io/v3/advanced/interactive),
[self-hosting](https://docs.prefect.io/v3/advanced/self-hosted) and
[prices](https://www.prefect.io/pricing); Temporal on [step
timeouts](https://docs.temporal.io/develop/python/activities/timeouts) and
[prices](https://temporal.io/pricing). Checked 22 December 2026.
