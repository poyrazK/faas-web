**Turn on `retry_backoff` and leave `retry_jitter` on, then give the task
enough retries, or an `expires`, to outlast the outages you expect.** Without
jitter, every task that failed together retries together, and the upstream
gets the same spike at 1, 3, 7 and 15 seconds. Celery's jitter is "full
jitter": each wait is a random value between 0 and the backoff, which
spreads the load but also shortens the total wait, so a low `max_retries`
can give up before the upstream is back.

```python
from celery import Celery

app = Celery('tasks', broker='redis://localhost:6379/0')

@app.task(
    bind=True,
    autoretry_for=(UpstreamUnavailable,),
    retry_backoff=True,        # 1, 2, 4, 8 … seconds
    retry_backoff_max=600,     # cap for one wait (the default)
    retry_jitter=True,         # random 0..wait (the default when backoff is on)
    retry_kwargs={'max_retries': 10},
)
def sync_order(self, order_id):
    call_upstream(order_id)

# Stop retrying after 20 minutes in total, whatever max_retries says
sync_order.apply_async((42,), expires=1200)
```

`max_retries` defaults to 3. `retry_backoff=5` makes the first wait 5
seconds instead of 1.

## What we saw

Celery 5.7.0 with a Redis 8.4 broker, a thread pool of 50, on 20 December 2026. We queued 200 tasks at once against a stub upstream that answered 503
for the first 12 seconds and 200 after, and counted its requests in 500 ms
buckets.

| Retry policy                      | Requests | Biggest burst after recovery | Succeeded | Last success |
| --------------------------------- | -------- | ---------------------------- | --------- | ------------ |
| Fixed `countdown=5`               | 800      | 86 per 500 ms                | 200       | 16.2 s       |
| `retry_backoff`, no jitter        | 1,000    | 118 per 500 ms               | 200       | 15.8 s       |
| `retry_backoff` + jitter          | 1,216    | 26 per 500 ms                | 200       | 67.1 s       |
| Backoff + jitter, `max_retries=4` | 1,000    | none                         | 21        | n/a          |

The fixed countdown sent the same burst of about 90 requests every 5
seconds. Backoff without jitter moved the bursts to 1, 3, 7 and 15 seconds
but kept them synchronized: all 200 tasks came back together at 15
seconds, three seconds after the upstream recovered, with 118 requests in
one 500 ms bucket. Jitter cut that burst to 26, about a fifth of the size.

Jitter has two costs we hadn't expected:

- **More requests.** Some waits came out near zero, so tasks retried sooner
  and more often: 1,216 requests instead of 1,000.
- **A long tail.** The 200th task succeeded at 67.1 s, 55 seconds after
  the upstream recovered, because some tasks drew long waits.

With 4 retries, only 21 of 200 tasks succeeded. Without jitter, 4 retries
wait 1 + 2 + 4 + 8 = 15 seconds in total. With full jitter they wait about
half that on average, so most tasks ran out of retries during a 12-second
outage.

`expires` caps the time across all retries. With `expires=20` and an
upstream down for 30 seconds, the last attempt went out at 20.0 s and the
tasks were dropped as expired: 1,162 requests, none succeeded, but none
kept going.

## Why retries still overload the upstream

### 1. Jitter is off, or the task sets its own `countdown`

`self.retry(countdown=5)` uses that exact value; `retry_backoff` and
`retry_jitter` only apply to `autoretry_for`. If you call `self.retry`
yourself, add the randomness yourself:

```python
import random
raise self.retry(exc=exc, countdown=random.uniform(0, min(600, 2 ** self.request.retries)))
```

### 2. Every worker retries every task

Jitter spreads the retries but not the number of tasks. With thousands of
failing tasks, also limit how many run at once: a smaller pool, a rate
limit on the task (`rate_limit='10/s'` is per worker), or a circuit
breaker that stops calling the upstream while it is down.

### 3. The retry countdown is longer than the broker's visibility timeout

On Redis and SQS, Celery's docs warn that a task with an ETA or countdown
longer than the visibility timeout (1 hour by default on Redis) is
delivered again to another worker. Keep `retry_backoff_max` below it or
raise `broker_transport_options={'visibility_timeout': …}`.

### 4. The task was retried after a non-retryable error

`autoretry_for=(Exception,)` retries a 400 the same way as a 503. List the
exceptions that mean "try later", and let the rest fail.

## Which policy to use

Checked 20 December 2026, against Celery's task docs:

| Situation                                     | Policy                                                 |
| --------------------------------------------- | ------------------------------------------------------ |
| Many tasks fail together against one upstream | `retry_backoff` + `retry_jitter`, higher `max_retries` |
| The work goes stale after a while             | Add `expires` to cap total time                        |
| The upstream sends `Retry-After`              | `self.retry(countdown=retry_after)`                    |
| One task, a person waiting                    | Few retries, short waits, then report the error        |

## On Gregale

Run Celery workers as a Compose service without `ports:`, which Gregale
runs as a background service. If the retried work is a request to one of
your own apps, async invocations and delayed tasks (both in beta on Hobby,
Pro and Scale) retry for you: a 5xx, `408`, `429`, a timeout or an
unreachable app retries, and any other 4xx ends it. Set the curve with
`retry_policy` (`max_attempts`, `base_seconds`, `max_seconds`,
`jitter_seconds`). Gregale's `jitter_seconds` is a fraction, so `0.2`
spreads each wait by ±20% around the backoff rather than drawing from zero,
which keeps the total wait close to the curve you set.

Related: [Celery worker memory leaks](/articles/celery-worker-memory-leak),
[pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq),
[429 Too Many Requests](/articles/429-too-many-requests) and
[retrying a failed workflow step](/articles/retry-failed-workflow-step).

Sources: Celery's [tasks guide](https://docs.celeryq.dev/en/stable/userguide/tasks.html)
and [Redis broker caveats](https://docs.celeryq.dev/en/stable/getting-started/backends-and-brokers/redis.html),
checked 20 December 2026. Counts reproduced locally with Celery 5.7.0 and
Redis 8.4.0.
