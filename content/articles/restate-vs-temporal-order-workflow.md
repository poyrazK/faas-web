**Both finish an order that fails after the payment is authorized, and both keep
the finished step from running twice. Pick Restate for short order flows in
services you already run over HTTP: it's one server program, and it recovered in
about two seconds in our test. Pick Temporal when orders stay open for weeks or
months, or when you want its longer record in production and its tools for
changing open workflows.**

| Killed after "authorize"             | Restate                                  | Temporal                              |
| ------------------------------------ | ---------------------------------------- | ------------------------------------- |
| "Authorize" calls                    | 1                                        | 1                                     |
| "Reserve" calls (it was interrupted) | 2                                        | 2                                     |
| Order continued                      | About 2 s after the first attempt        | 11 s after the kill                   |
| Why that long                        | The server noticed the closed connection | The step's 10 s timeout ran out       |
| What you run                         | One server program                       | Server and a database                 |
| Server memory in our test            | About 97 to 116 MB                       | About 111 MB (dev), 130 MB (Postgres) |
| Your code is                         | An HTTP service that gets called         | A worker that asks for work           |

## What we tested

On 22 December 2026 we built the same order in Python for both: authorize,
reserve, wait for a "shipped" signal, capture. The payment provider was a fake
that counts calls. We killed the service with `kill -9` while "reserve" was
running and started it again.

- **Restate:** server 1.8.2, Python SDK 1.6.0.
- **Temporal:** Python SDK 1.38.0, development server, 10-second step timeout
  and a 1-second first retry. The memory figure with Postgres is from Temporal
  Server 1.33.0.

One laptop, one run each. The recovery times depend on our settings and are not
a speed comparison.

## Why the counts match

Both write the result of each finished step to a log. After the crash, they run
the code from the top and return saved results for finished steps. "Authorize"
had a saved result. "Reserve" had started without one, so it ran again.

That is the limit of every durable engine: a step runs **at least once**. Give
the provider the same idempotency key on each try:

```python
await ctx.run_typed(
    "reserve", reserve_stock, restate.RunOptions(max_attempts=5),
    order_id=order_id, idempotency_key=f"{order_id}-reserve",
)
```

## How each one finds out

**Restate calls your service** over HTTP and keeps the connection open. When the
process died, the connection closed, and Restate tried again. This also means
your service can stop between orders if your host starts it on a request.

**Temporal gives work to your worker**, which asks for it over a long poll. The
server learns of a dead worker when a timeout runs out. Set the step timeout to
what the step really needs, and add heartbeats to slow steps. A normal worker
stays on. Temporal can also start workers on AWS Lambda and Google Cloud Run, in
[public preview](https://docs.temporal.io/serverless-workers).

## Changing code while orders are open

This is where they differ most. We added a step before "reserve" while an order
was waiting.

- **Temporal:** the order stopped with a non-determinism error (`TMPRL1100`) and
  stayed "Running" without moving. Putting the old code back finished it. The
  proper way is a patch in the code, or worker versions that keep old orders on
  old workers.
- **Restate, changed in place:** the same kind of problem. The order kept
  retrying, and the old code finished it.
- **Restate, registered as a new version:** new orders went to the new address
  and the open order stayed on the old one. That worked without a change to the
  workflow code.

Restate's way is simple, with one condition: the **old deployment must stay up**
until its last order is done. For orders that take minutes, that's nothing. For
orders open for two months, you could have many old versions running. Restate's
own docs advise against handlers that run for days or months, and suggest
splitting them with delayed calls.

Temporal has the same duty for pinned versions, but you can also patch a long
workflow so that it continues on new code.

## What it costs when idle

|                     | Restate                                                            | Temporal                                           |
| ------------------- | ------------------------------------------------------------------ | -------------------------------------------------- |
| Self-hosted license | Free to run yourself                                               | MIT                                                |
| Smallest setup      | One server with a disk                                             | One server and Postgres, about $107 a month on AWS |
| Hosted              | Free to 100,000 actions a month; we saw no public price above that | $50 per million actions                            |
| Workers when idle   | Can be off, since they are called                                  | On, or Serverless Workers in preview               |

Restate counts calls, saved steps, sleeps and signals as actions. Temporal
counts starts, step attempts, timers and signals. Our order uses about five on
Temporal. Count your own order before you compare.

## Which to pick

| Your case                                           | Pick     |
| --------------------------------------------------- | -------- |
| Orders that finish in minutes or hours              | Restate  |
| Your services are HTTP handlers or functions        | Restate  |
| One small server and no separate database           | Restate  |
| Orders or subscriptions open for months             | Temporal |
| You need search across workflows and a long history | Temporal |
| You want a hosted price you can calculate today     | Temporal |

## Verify it

Run your real order on both with a fake payment provider. Kill the service
during the second step and count the calls. Then deploy a changed workflow with
ten orders open, and check that all ten finish.

## On Gregale

Gregale (we run it) doesn't host a Restate or Temporal server: both must stay on
and keep a disk. It has its own code-first workflows, in preview on Hobby and
above, for teams that don't want to run an engine at all. The app sleeps during
waits, up to 30 days on Hobby and 365 on Scale. A preview feature is not the
right place for your only payment flow yet, so test it on something smaller.

Related: [Temporal alternatives](/articles/temporal-alternatives), [what
self-hosted Temporal costs](/articles/temporal-self-hosted-cost) and [Prefect vs
Temporal](/articles/prefect-vs-temporal-worker-crash).

Sources: our test; Restate on
[versions](https://docs.restate.dev/services/versioning), [error
handling](https://docs.restate.dev/guides/error-handling) and
[prices](https://restate.dev/pricing); Temporal on [worker
versions](https://docs.temporal.io/production-deployment/worker-deployments/worker-versioning),
[small self-hosted
services](https://docs.temporal.io/self-hosted-guide/small-deployment) and
[prices](https://temporal.io/pricing). Checked 22 December 2026.
