**You can write a durable workflow in a FastAPI app as one `async` function:
each `await wf.step(...)` is retried and its result recorded, `await
wf.sleep(...)` waits for minutes or days, and `await wf.wait_for_event(...)`
waits for a person or another system. On Gregale the SDK serves the workflow
from your own app, which scales to zero between calls, so there is no Celery
worker, Redis broker or Temporal Worker to run.** We deployed the app below on
December 6, 2026, ran it, approved it, and tested it locally with the same SDK.

## Install the SDK

The Python SDK installs from GitHub, pinned to a commit, and imports as
`faas_sdk`:

```text
# requirements.txt
fastapi
uvicorn
gregale-sdk @ git+https://github.com/gregale-dev/gregale-python@<commit>
```

Don't run `pip install faas-sdk` or `pip install faas_sdk`: that name on PyPI
belongs to an unrelated package. See [Install the SDKs](/docs/sdks).

## The app

```python
# main.py
import json

from fastapi import FastAPI
from faas_sdk.workflows import RetryPolicy, serve_workflows, workflow

api = FastAPI()


@api.get("/")
def root():
    return {"ok": True}


@workflow("order_followup")
async def order_followup(order, wf):
    def charge(ctx):
        # ctx.idempotency_key is workflow/<run-id>/charge on every attempt
        print(json.dumps({"event": "charge", "attempt": ctx.attempt}), flush=True)
        return {"charge_id": f"ch_{order['id']}"}

    charged = await wf.step("charge", charge)
    await wf.sleep("delivery_delay", order.get("delay", "3d"))
    approval = await wf.wait_for_event("refund_approval", event="approved", timeout="7d")
    if approval is None:
        return {"outcome": "expired", "charge": charged["charge_id"]}

    refunded = await wf.step(
        "refund",
        lambda ctx: {"refund_for": charged["charge_id"], "approved_by": approval.get("by")},
        retry=RetryPolicy(max_attempts=5, backoff="exponential"),
    )
    return {"outcome": "refunded", **refunded}


WORKFLOWS = serve_workflows([order_followup])


async def app(scope, receive, send):
    # Gregale calls POST /order_followup; everything else is the FastAPI app.
    if scope["type"] == "http" and scope.get("path") == "/order_followup":
        return await WORKFLOWS(scope, receive, send)
    return await api(scope, receive, send)
```

Step functions may be sync or async. `serve_workflows` refuses calls that
don't carry Gregale's internal workflow headers, and Gregale strips those
headers from public requests, so nobody else can drive the workflow through
your URL.

Declare the workflow and the start command:

```yaml
# gregale.yaml
workflows:
  - name: order_followup
    trigger:
      type: manual
    code:
      run: order_followup
      timeout: 60s
```

```text
# Procfile
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

## Deploy, run and approve

```bash
gregale deploy --name shop
gregale workflow run order_followup --app shop --input '{"id":"1001","delay":"2m"}'
gregale workflow steps RUN_ID
gregale workflow events RUN_ID approved --payload '{"by":"support@example.com"}'
gregale workflow wait RUN_ID
```

Other triggers work the same way: `type: schedule` with a cron expression, or
an event. Workflows need Hobby or above.

## Tested on Gregale, December 6, 2026

We deployed exactly the code above; the image built in 44.5 seconds. A run
with a 1-minute delay:

| Time (UTC) | What happened                                                                 |
| ---------- | ----------------------------------------------------------------------------- |
| 14:16:30   | Run started                                                                   |
| 14:16:35   | `charge` succeeded on attempt 1; the 1-minute sleep began                     |
| 14:17:23   | We sent `approved` with `{"by":"support@example.com"}`, before the wait began |
| 14:17:35   | The sleep ended; the wait took the event at once; `refund` succeeded          |

The run returned
`{"outcome":"refunded","refund_for":"ch_2001","approved_by":"support@example.com"}`.
An event sent early is kept for the wait that asks for it.

The charge log line appeared twice, at 14:16:30 and 14:16:35. The first call's
answer didn't reach Gregale, so it called the handler again 5 seconds later,
and the step ran a second time before its result was recorded. That is the
at-least-once delivery every durable engine has, and why a real charge must
pass `ctx.idempotency_key` to the payment API, which then returns the first
result instead of charging again.

An earlier version of the app slept 2 minutes and then waited 8 minutes for
the event. The sleep ended exactly 2 minutes after it began.

## Test it locally

`run_workflow_locally` drives the same protocol in-process. Sleeps finish at
once, and waits take the events you give them or time out:

```python
import asyncio
from faas_sdk.workflows import run_workflow_locally
from main import order_followup

async def main():
    ok = await run_workflow_locally(order_followup, {"id": "42"}, events={"approved": [{"by": "qa"}]})
    assert ok.status == "succeeded" and ok.output["outcome"] == "refunded"
    expired = await run_workflow_locally(order_followup, {"id": "43"})
    assert expired.output["outcome"] == "expired"

asyncio.run(main())
```

Both cases passed against the app above.

## Rules that keep replay correct

- **Read the clock, random numbers, environment and network only inside a
  step.** The function runs again from the top on every resume.
- **Await only `step`, `sleep`, `wait_for_event` and `call` outside a step.**
  `asyncio.gather` over steps runs them in parallel in one call.
- **Don't rename or reorder steps while runs are in flight.** A run stays on
  the deployment that started it. A run whose code no longer matches its
  history stops as `dead` with a `nondeterministic workflow` error, rather
  than replaying wrong results.
- **Keep results small.** One call reports at most 960 KiB, a run records at
  most 1.5 MiB and 1,000 operations. Put files in object storage and return
  the key.

## Moving a Celery chain over

The whole chain becomes one function, and the broker, the workers and Celery
beat go away.

| Celery                                          | Workflow                               |
| ----------------------------------------------- | -------------------------------------- |
| A task in a `chain`                             | `await wf.step(name, fn)`              |
| `group`                                         | `asyncio.gather` over steps            |
| `chord` body                                    | The code after the gather              |
| `autoretry_for`, `retry_backoff`, `max_retries` | `retry=RetryPolicy(...)` on the step   |
| `countdown`, `eta`                              | `await wf.sleep(name, "3d")`           |
| Celery beat                                     | A `schedule` trigger in `gregale.yaml` |
| Result backend                                  | Recorded step results                  |

A receipt job with a chord and a `countdown` of three days, ported:

```python
@workflow("order_receipt")
async def order_receipt(order, wf):
    data = await wf.step(
        "fetch_order",
        lambda ctx: fetch_order(order),
        retry=RetryPolicy(max_attempts=5, backoff="exponential"),
    )
    receipt, crm = await asyncio.gather(
        wf.step("render_receipt", lambda ctx: render_receipt(data)),
        wf.step("update_crm", lambda ctx: update_crm(data, ctx.idempotency_key)),
    )
    await wf.step("email_receipt", lambda ctx: send_email(order["email"], "receipt", ctx.idempotency_key))
    await wf.sleep("review_delay", "3d")
    await wf.step("review_request", lambda ctx: send_email(order["email"], "review", ctx.idempotency_key))
    return {"receipt": receipt["url"], "crm": crm["id"]}
```

`fetch_order`, `send_email` and the others are your own functions without the
`@app.task` decorator. The long wait is the biggest gain: with Redis, Celery
delivers a countdown longer than the visibility timeout (one hour by default)
again, and its docs warn about tasks that run in a loop.

We ran this port on Gregale on December 6, 2026 with a one-minute delay. The
shop API answered 503 twice, `fetch_order` succeeded on its third attempt, and
the review email went out a minute after the receipt. It ran twice, with the
same idempotency key both times, so keep passing the key on.

Move one chain at a time: start new jobs as workflow runs, let the queue drain,
and remove the workers when it stays empty. Keep a queue for thousands of small
independent messages a second. The same job from BullMQ is in
[Durable workflows in Node.js](/articles/durable-workflows-nodejs#moving-a-bullmq-flow-over).

## Compared with Celery and Temporal

Celery runs tasks on worker processes you keep up, with a broker such as
Redis or RabbitMQ, and a multi-day flow becomes a chain of tasks that pass
state along. Temporal's Python
SDK runs in Workers you operate, or in Serverless Workers on Lambda or Cloud
Run, in public preview. On Gregale the steps run in the FastAPI app itself and
the waits are kept by the platform, so between calls nothing of yours is
running.

## Sources

Gregale: [code-first workflows](/docs/code-workflows),
[Install the SDKs](/docs/sdks), [plans](/docs/plans).
[Temporal Serverless Workers](https://docs.temporal.io/serverless-workers),
read December 6, 2026.
