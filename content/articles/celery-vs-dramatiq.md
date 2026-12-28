**Pick Dramatiq when you want retries, acknowledgement after the task and
crash recovery on by default, with less to configure; pick Celery when you
need its scheduler, canvas (chains, groups, chords), result backends or a
wider set of brokers and tools.** On the same Redis broker, both handled
transient failures and a rolling restart without losing or repeating work
in our test. They differ in what happens when a worker is killed outright,
and in the defaults you get before you change anything.

```python
# Celery: retries and late acks are opt-in
@app.task(bind=True, autoretry_for=(Transient,), retry_backoff=1, max_retries=3,
          acks_late=True, reject_on_worker_lost=True)
def sync_invoice(self, invoice_id): ...

# Dramatiq: retries (20, exponential backoff) and ack-after-run are the default
@dramatiq.actor(max_retries=3, min_backoff=1000, max_backoff=8000)
def sync_invoice(invoice_id): ...
```

## What we saw

Celery 5.7.0 and Dramatiq 2.2.1 on the same Redis 8.4 server (separate
databases), Python 3.15 on macOS arm64, 20 December 2026. Each ran 200 tasks
at a concurrency of 4: Celery's prefork pool with 4 children, Dramatiq with
1 process and 4 threads. Every fifth task raised a transient error on its
first attempt; both were set to 3 retries starting at 1 second.

| Test                                              | Celery                        | Dramatiq                      |
| ------------------------------------------------- | ----------------------------- | ----------------------------- |
| Transient failures (0.2 s tasks)                  | 200 done, 40 retried, 12.4 s  | 200 done, 40 retried, 13.3 s  |
| Rolling restart: new worker, then `SIGTERM` old   | Old exited in 2.6 s, 200 done | Old exited in 1.9 s, 200 done |
| `SIGKILL` all worker processes, new worker, 150 s | 180 done, 20 missing          | 189 done, 11 missing          |
| Same, Celery with `acks_late`                     | 184 done, 16 missing          | n/a                           |
| Duplicate completions, all tests                  | 0                             | 0                             |
| Idle memory, concurrency 4                        | 5 processes, 142 MiB RSS      | 3 processes, 98 MiB RSS       |

Neither framework repeated a finished task in these runs. The kill test is
where they part:

- **Celery with default settings** acknowledges a task when the worker
  receives it. The tasks that were running were gone. The prefetched tasks
  and the delayed retries stay unacknowledged in Redis until the visibility
  timeout, one hour by default, so they were still missing after 150
  seconds. With `acks_late`, the running tasks join them and come back after
  that timeout too.
- **Dramatiq** keeps each worker's unacknowledged messages in Redis and
  requeues them once the worker's heartbeat is 60 seconds old. But that
  cleanup runs as "maintenance" on roughly 1 in 1,000 broker commands, so a
  quiet queue can wait much longer. When we set maintenance to run on every
  command, all 200 finished by 69.3 seconds, and the 4 tasks that were
  mid-run when killed ran again. That is at-least-once delivery working as
  designed.

The memory numbers are rough. Celery's children are forked from the parent,
so their RSS (18 MiB each) partly counts shared pages. Dramatiq's CLI starts
worker processes with spawn on macOS and forkserver on Linux, so each
process imports your code again: with 4 processes of 1 thread it used 226
MiB. Dramatiq is designed for few processes with several threads each.

## Where each one wins

### Dramatiq wins

- **Safer defaults.** Messages are acknowledged after the actor runs, and
  failed actors retry 20 times with exponential backoff unless you change
  it. Celery needs `acks_late`, `reject_on_worker_lost` and an
  `autoretry_for` list to get there.
- **Less surface.** One actor decorator, middleware for the rest, a small
  code base.
- **Fewer processes** for the same concurrency when your tasks wait on I/O.

### Celery wins

- **Scheduling.** Celery Beat ships with it; Dramatiq has no built-in
  periodic scheduler (you add APScheduler, a cron or a third-party package).
- **Workflows and results.** Chains, groups and chords, and result backends
  you can query, are part of Celery. Dramatiq has pipelines, groups and a
  results middleware, with fewer options.
- **Ecosystem.** Flower, django-celery-beat, many brokers, and most hosted
  monitoring tools support Celery first.

### Neither wins by default

Both lose or delay work when a worker is killed with tasks in hand, unless
you configure recovery and make tasks idempotent. A task that must run
exactly once needs its own key, checked in the database, in either
framework.

## Compared

Checked 20 December 2026, against the Celery and Dramatiq documentation:

| Criterion               | Celery 5.7                               | Dramatiq 2.2                                    |
| ----------------------- | ---------------------------------------- | ----------------------------------------------- |
| Brokers                 | RabbitMQ, Redis, SQS and more            | RabbitMQ, Redis                                 |
| Retries by default      | No (opt in; 3 retries, 180 s apart)      | Yes (20, backoff from 15 s)                     |
| Ack timing by default   | On receipt                               | After the actor runs                            |
| Crash recovery on Redis | Visibility timeout (1 h default)         | Heartbeat (60 s) plus maintenance               |
| Periodic tasks          | Celery Beat                              | Not built in                                    |
| Concurrency model       | Prefork, threads, gevent, eventlet, solo | Processes × threads, gevent                     |
| Shutdown wait           | Until running tasks finish               | `--worker-shutdown-timeout`, 10 minutes default |

## On Gregale

Either worker runs as a Compose service without `ports:`, which Gregale
runs as a background service that stays up, with `deploy: replicas` fixing
how many instances run. Set the stop grace period longer than your slowest
task: Gregale sends the stop signal and waits 15, 30, 60 or 120 seconds on
Free, Hobby, Pro and Scale before it kills the process. Redis-compatible
caches are in beta on Hobby, Pro and Scale and can serve as the broker.
Create a broker cache with `--eviction-policy noeviction`: the default,
`allkeys-lru`, evicts keys when the cache is full, and a queue is just a
key. The cache has no disk persistence or replica, so a cache crash loses
queued messages. Keep work you can't lose in Postgres, or accept that risk
for jobs you can re-create.

Related: [Celery retries with backoff and jitter](/articles/celery-retry-backoff-jitter),
[Django RQ vs Celery](/articles/django-rq-vs-celery),
[pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq) and
[moving from Celery to durable workflows](/articles/durable-workflows-python-fastapi#moving-a-celery-chain-over).

Sources: Celery's [tasks guide](https://docs.celeryq.dev/en/stable/userguide/tasks.html)
and [Redis broker caveats](https://docs.celeryq.dev/en/stable/getting-started/backends-and-brokers/redis.html),
Dramatiq's [guide](https://dramatiq.io/guide.html) and
[cookbook](https://dramatiq.io/cookbook.html), checked 20 December 2026.
Results reproduced locally with Celery 5.7.0, Dramatiq 2.2.1 and Redis
8.4.0; one run per test, so treat small differences in timing as noise.
