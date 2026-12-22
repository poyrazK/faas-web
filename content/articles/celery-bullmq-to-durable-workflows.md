**To move a multi-step job from Celery or BullMQ to a durable workflow,
rewrite the chain as one function. Each task becomes a `step`, a group or a
set of flow children becomes `asyncio.gather` or `Promise.all`, a
`countdown` or `delay` becomes `sleep`, and the retry options move onto the
step. The broker, the worker processes, Celery beat and the result backend go
away. On Gregale the workflow runs inside your own app, which Gregale calls
when there's work, and the app scales to zero in between.** We ported the
same order-receipt job from Celery to Python and from BullMQ to Node, and ran
both on Gregale on December 6, 2026.

## What maps to what

| Celery                                          | BullMQ                                     | Gregale workflow                                       |
| ----------------------------------------------- | ------------------------------------------ | ------------------------------------------------------ |
| A task in a `chain`                             | A job; a child in a flow                   | `await wf.step(name, fn)`                              |
| `group`                                         | Children of one parent in a `FlowProducer` | `asyncio.gather` / `Promise.all` over steps            |
| `chord` body                                    | The parent job, with `getChildrenValues()` | The code after the gather                              |
| `autoretry_for`, `retry_backoff`, `max_retries` | `attempts`, `backoff`                      | `retry=RetryPolicy(...)` / `{ retry: {...} }` per step |
| `countdown`, `eta`                              | `delay`                                    | `await wf.sleep(name, '3d')`                           |
| Celery beat                                     | Job schedulers                             | A `schedule` trigger in `gregale.yaml`                 |
| Result backend                                  | Job return values in Redis                 | Recorded step results                                  |
| Broker (Redis, RabbitMQ) and workers            | Redis and workers                          | None: Gregale calls your app                           |

## Celery to Python

The Celery version: fetch the order with retries, render the receipt and
update the CRM in parallel, email the receipt, and ask for a review three
days later.

```python
from celery import Celery, chain, chord

app = Celery("shop", broker="redis://localhost:6379/0", backend="redis://localhost:6379/1")

@app.task(autoretry_for=(ShopError,), retry_backoff=True, max_retries=4)
def fetch_order(order_id): ...

@app.task
def render_receipt(order): ...

@app.task
def update_crm(order): ...

@app.task
def email_receipt(results, order_id): ...

@app.task
def review_request(order_id): ...

def on_order_paid(order_id):
    chain(
        fetch_order.s(order_id),
        chord([render_receipt.s(), update_crm.s()], email_receipt.s(order_id)),
    ).apply_async()
    review_request.apply_async((order_id,), countdown=3 * 24 * 3600)
```

The same job as a workflow:

```python
import asyncio

from faas_sdk.workflows import RetryPolicy, workflow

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
    await wf.sleep("review_delay", order.get("review_after", "3d"))
    await wf.step("review_request", lambda ctx: send_email(order["email"], "review", ctx.idempotency_key))
    return {"receipt": receipt["url"], "crm": crm["id"]}
```

`fetch_order`, `render_receipt`, `update_crm` and `send_email` are your
existing functions, without the `@app.task` decorator. Serve the workflow
from your FastAPI, Flask or Django app as in
[Durable workflows in Python with FastAPI](/articles/durable-workflows-python-fastapi),
and start it where you called `apply_async`.

Two things change for the better:

- **The 3-day wait.** Celery's docs say ETA and countdown tasks "reside in
  the worker's memory" and aren't recommended "for a distant future". With
  Redis, a countdown longer than the visibility timeout (1 hour by default) is
  delivered again, and the docs warn it can run "again, and again in a loop".
  A workflow sleep holds no worker and no message.
- **Ordering.** The review request now goes out only after the receipt email
  succeeded, because it is the next line of the same function.

## BullMQ to Node

The BullMQ version runs a flow (the parent runs after its children) and a
delayed job, with workers you keep running against Redis:

```js
import { FlowProducer, Queue } from 'bullmq';

const connection = { host: 'localhost', port: 6379 };
const flows = new FlowProducer({ connection });
const reviews = new Queue('reviews', { connection });

export async function onOrderPaid(order) {
  await flows.add({
    name: 'email_receipt',
    queueName: 'orders',
    data: order,
    children: [
      { name: 'render_receipt', queueName: 'orders', data: order },
      {
        name: 'update_crm',
        queueName: 'orders',
        data: order,
        opts: { attempts: 5, backoff: { type: 'exponential', delay: 1000 } },
      },
    ],
  });
  await reviews.add('review_request', order, { delay: 3 * 24 * 60 * 60 * 1000 });
}
```

As a workflow:

```js
import { defineWorkflow } from '@gregale/sdk-node/workflows';

export const orderReceipt = defineWorkflow('order_receipt', async (order, wf) => {
  const data = await wf.step('fetch_order', () => shop.fetchOrder(order), {
    retry: { maxAttempts: 5, backoff: 'exponential' },
  });
  const [receipt, crmRecord] = await Promise.all([
    wf.step('render_receipt', () => shop.renderReceipt(data)),
    wf.step('update_crm', ({ idempotencyKey }) => crm.update(data, idempotencyKey)),
  ]);
  await wf.step('email_receipt', ({ idempotencyKey }) =>
    mail.send(order.email, 'receipt', idempotencyKey)
  );
  await wf.sleep('review_delay', order.reviewAfter ?? '3d');
  await wf.step('review_request', ({ idempotencyKey }) =>
    mail.send(order.email, 'review', idempotencyKey)
  );
  return { receipt: receipt.url, crm: crmRecord.id };
});
```

The parent's `getChildrenValues()` becomes the array that `Promise.all`
returns. Serve it from Hono or Express as in
[Durable workflows in Node.js](/articles/durable-workflows-nodejs).

## Declare it and deploy

```yaml
# gregale.yaml
workflows:
  - name: order_receipt
    trigger:
      type: manual # or schedule / event
    code:
      run: order_receipt # Gregale calls POST /order_receipt
      timeout: 60s
```

Start runs from your code through the API, or from a terminal with
`gregale workflow run order_receipt --app APP --input '{...}'`. A periodic
Celery beat entry or BullMQ job scheduler becomes a `schedule` trigger; see
[scheduled workflows](/articles/scheduled-workflow-retries-overlap).

## Tested on Gregale, December 6, 2026

Both ports ran with a stub shop API that answered "503" for the first 8.5
seconds, and a 1-minute review delay.

| Port             | `fetch_order` attempts                               | Parallel steps | Review email                 | Result    |
| ---------------- | ---------------------------------------------------- | -------------- | ---------------------------- | --------- |
| Python (FastAPI) | 503 at 15:54:06 and 15:54:07, succeeded on attempt 3 | 15:54:15       | 15:55:16, 1 minute later     | succeeded |
| Node (Hono)      | 503 at 15:52:34 and 15:52:35, succeeded on attempt 3 | 15:52:37       | 15:53:43, 1 minute 6 s later | succeeded |

Gregale scheduled the retries 1 second, then 2 seconds apart. Each run ended with the receipt URL and
the CRM record ID. In the Python run, the review email ran twice, 5 seconds
apart: the platform returned a 503 for a call after the app had already run
it, and Gregale called again. Both calls carried the same idempotency key,
`workflow/<run-id>/review_request`. Celery with `acks_late` and BullMQ's
stalled-job handling redeliver too; BullMQ says every job is delivered "at
least once". Keep passing idempotency keys after the move.

## What doesn't carry over

- **High-volume queues.** A workflow run is for a multi-step job. For
  thousands of independent single-step messages a second, keep a queue.
- **Steps longer than the call timeout.** A step runs inside one call of your
  workflow handler, capped by the plan's step timeout: 10 minutes on Hobby,
  30 on Pro and 2 hours on Scale. Split longer work.
- **Limits per run and per app.** 1,000 operations and 1.5 MiB of recorded
  results per run. Per app, 10, 50 or 200 runs at once, plus 100, 1,000 or
  10,000 sleeping or waiting runs, on Hobby, Pro and Scale.
- **Self-hosting.** Celery and BullMQ run anywhere you run Redis. Gregale is a
  hosted platform and isn't open source.

## Move one flow at a time

1. Port one chain or flow and deploy it next to the existing workers.
2. Start new jobs as workflow runs, and let the queue drain the old ones.
3. Move the beat entries or job schedulers to `schedule` triggers.
4. When the queues stay empty, remove the workers, beat and the broker.

Workflows are on Hobby ($10 a month) and above.

Not sure you need a workflow engine? [BullMQ vs
Temporal](/articles/bullmq-vs-temporal) shows what a two-day wait asks of each.

## Sources

Celery docs (stable): [canvas](https://docs.celeryq.dev/en/stable/userguide/canvas.html),
[tasks](https://docs.celeryq.dev/en/stable/userguide/tasks.html),
[calling tasks](https://docs.celeryq.dev/en/stable/userguide/calling.html),
[Redis broker](https://docs.celeryq.dev/en/stable/getting-started/backends-and-brokers/redis.html),
[periodic tasks](https://docs.celeryq.dev/en/stable/userguide/periodic-tasks.html).
BullMQ docs: [introduction](https://docs.bullmq.io/guide/introduction),
[flows](https://docs.bullmq.io/guide/flows),
[delayed jobs](https://docs.bullmq.io/guide/jobs/delayed),
[retrying failing jobs](https://docs.bullmq.io/guide/retrying-failing-jobs),
[stalled jobs](https://docs.bullmq.io/guide/workers/stalled-jobs). Read on
December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows),
[plans](/docs/plans).
