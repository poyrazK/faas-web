**RQ is enough for a Django team whose jobs are a few per second or less,
each doing real work (emails, imports, reports), and who want failed jobs
easy to see. Move to Celery when you need high throughput of small tasks,
a non-Redis broker, workflows (chains, chords) or many worker types.** RQ
forks a new process for every job, which makes it simple and isolated but
costs about 30 ms a job in our test; Celery reuses its worker processes.

```python
# django-rq: enqueue with retries, failures land in a registry you can list
import django_rq
from rq import Retry

django_rq.enqueue(send_receipt, order_id)
django_rq.get_queue("default").enqueue(import_prices, "prices.csv",
                                       retry=Retry(max=3, interval=[1, 2, 4]))
```

```python
# Celery: the same jobs
@app.task
def send_receipt(order_id): ...

@app.task(autoretry_for=(ValueError,), retry_backoff=1, max_retries=3)
def import_prices(name): ...
```

```bash
python manage.py rqworker default --with-scheduler   # RQ
celery -A proj worker -c 4                           # Celery
celery -A proj beat                                  # Celery's scheduler, a separate process
```

## What we saw

django-rq 4.3.0 with RQ 3.1.0, and Celery 5.7.0, on Django 6.0.11 with a
Redis 8.4 broker, 20 December 2026. We ran three jobs on each: an email, an
import that fails with a bad price on row 17, and a task every 5 seconds.

| Job                       | RQ                                                          | Celery                                                        |
| ------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------- |
| Email                     | Ran in a new process                                        | Ran in the pool's child process                               |
| Failing import, 3 retries | Attempts at 0, 1.4, 3.4, 7.5 s; then in `FailedJobRegistry` | Attempts at 0, 1.0, 3.1, 7.1 s; then `FAILURE` in the backend |
| Every 5 seconds           | `rq cron` process: runs at 0.3, 5.3, 10.3 … s               | `celery beat` process: runs at 0.8, 5.8, 10.8 … s             |
| Idle processes            | 2 for `rqworker --with-scheduler`, plus `rq cron`           | 2 for the worker at `-c 1`, plus Beat                         |
| 500 tiny jobs, one worker | 15.5 s (about 31 ms a job)                                  | 1.6 s (about 3 ms a job)                                      |

RQ's failure was easy to find without any extra tool. The job sat in the
failed registry with its traceback, `rq info` printed `default | 0, 0
executing, 1 finished, 1 failed`, and the last line of the stored
exception read:

```text
ValueError: row 17 of prices.csv: price "12,50" is not a number
```

`rq requeue` puts it back after you fix the file. Celery stored the same
`FAILURE` state and traceback, but only because we configured a result
backend, and only under the task id: there is no list of failed tasks
unless you add Flower or your own table.

The throughput gap comes from RQ's design. Its default worker forks a
"work horse" for each job: every job got a new process id in our run.
That keeps a leaky or crashing job from affecting the next one, and costs
a fork per job. The numbers come from macOS, where forking is slower than
on Linux, so read them as a ratio rather than a promise.

Two schedulers are a trap in both. With two `rq cron` processes running,
as a rolling deploy briefly does, every 5-second slot ran twice: 10 runs
in 21 seconds instead of 5. Celery Beat behaves the same way.

## When RQ is enough

- Jobs take tens of milliseconds or more, so a fork per job doesn't
  matter.
- You want failed jobs, their tracebacks and a requeue command out of the
  box.
- You already run Redis and don't need another broker.
- Scheduling needs are simple: `enqueue_in`, `enqueue_at` and `rq cron`.

## When to move to Celery

- Thousands of short tasks a minute, where per-job forking adds up.
- Workflows: chains, groups and chords, or rate limits per task.
- A broker other than Redis, such as RabbitMQ or SQS.
- Many worker pools with different concurrency models (threads, gevent).

## Compared

Checked 20 December 2026, against the RQ, django-rq and Celery docs:

| Criterion           | RQ 3.1 / django-rq 4.3                      | Celery 5.7                                     |
| ------------------- | ------------------------------------------- | ---------------------------------------------- |
| Broker              | Redis                                       | RabbitMQ, Redis, SQS and more                  |
| Job isolation       | New process per job                         | Long-lived pool processes                      |
| Retries             | `Retry(max, interval)` per job              | `autoretry_for`, `self.retry`, backoff, jitter |
| Failed jobs         | `FailedJobRegistry`, kept 1 year by default | Result backend state, if configured            |
| Job timeout default | 180 s                                       | None unless you set a time limit               |
| Recurring jobs      | `rq cron`, or `--with-scheduler` for delays | Celery Beat                                    |
| Admin view          | django-rq pages in the Django admin         | Flower (separate service)                      |

## On Gregale

Run `rqworker` or the Celery worker as a Compose service without `ports:`,
which Gregale runs as a background service that stays up, and keep
exactly one scheduler process. For recurring jobs that can be an HTTP
request, a [Gregale cron](/docs/crons) can replace both `rq cron` and
Celery Beat: each scheduled time produces one run, your app receives it
at most once, and `--skip-if-running` skips a time while the previous run
is still going. Redis-compatible caches are in beta on Hobby, Pro and Scale;
for a queue, create the cache with `--eviction-policy noeviction`, since
the default `allkeys-lru` can evict queue keys when it fills.

Related: [Celery vs Dramatiq](/articles/celery-vs-dramatiq),
[one Celery Beat scheduler](/articles/celery-beat-single-scheduler),
[rolling back a Django migration](/articles/rollback-code-and-database#django-when-the-rollback-fails-or-does-nothing)
and [moving from Celery to durable workflows](/articles/durable-workflows-python-fastapi#moving-a-celery-chain-over).

Sources: [RQ docs](https://python-rq.org/docs/),
[django-rq](https://github.com/rq/django-rq) and Celery's
[tasks guide](https://docs.celeryq.dev/en/stable/userguide/tasks.html),
checked 20 December 2026. Results reproduced locally with RQ 3.1.0,
django-rq 4.3.0, Celery 5.7.0 and Redis 8.4.0.
