**Keep FastAPI and Celery in one codebase and one image, but route slow and
fast tasks to separate queues and start one worker process per queue. The
API only enqueues and reads status.** One shared worker makes a quick email
wait behind every slow PDF. Then decide what happens to a task whose worker
dies: with Celery's defaults and a Redis broker, it is gone, and its status
still reads `PENDING`.

```python
# app/worker.py
from celery import Celery

celery = Celery("app", broker="redis://cache:6379/0", backend="redis://cache:6379/1")
celery.conf.update(
    task_routes={
        "app.worker.render_pdf": {"queue": "pdf"},
        "app.worker.send_email": {"queue": "email"},
    },
    task_acks_late=True,                 # ack after the task finishes
    task_reject_on_worker_lost=True,     # requeue if the worker process dies
    worker_prefetch_multiplier=1,        # don't hold tasks another worker could run
    broker_transport_options={"visibility_timeout": 900},  # longer than the slowest task
)
```

```python
# app/api.py
from celery.result import AsyncResult
from fastapi import FastAPI
from app.worker import celery, render_pdf

api = FastAPI()

@api.post("/invoices/{invoice_id}/pdf")
def queue_pdf(invoice_id: int):
    return {"task_id": render_pdf.delay(invoice_id).id}

@api.get("/tasks/{task_id}")
def task_status(task_id: str):
    r = AsyncResult(task_id, app=celery)
    return {"state": r.state, "result": r.result if r.successful() else None}
```

```bash
uvicorn app.api:api --host 0.0.0.0 --port 8000
celery -A app.worker worker -Q pdf -c 2
celery -A app.worker worker -Q email -c 1
```

## What we saw

FastAPI 0.168.3, uvicorn 0.58.0, Celery 5.7.0 and kombu 5.7.0 with a Redis
8.4 broker and result backend, on 20 December 2026. Workers used the thread
pool. We queued ten 3-second PDF tasks, then one email, and measured how
long the email waited.

| Workers                                  | Email waited | PDFs finished |
| ---------------------------------------- | ------------ | ------------- |
| One worker on both queues, concurrency 2 | 15.01 s      | 10 of 10      |
| PDF worker (2) and email worker (1)      | 0.00 s       | 10 of 10      |

Then we killed the worker 3 seconds into a 10-second task and started a new
one, as a crash or a lost host would:

| Settings                                                       | What happened to the task               |
| -------------------------------------------------------------- | --------------------------------------- |
| Defaults (ack when received), `SIGKILL`                        | Never ran again; status `PENDING`       |
| Defaults, `SIGTERM`, still running after 5 s, then `SIGKILL`   | Never ran again; status `PENDING`       |
| `acks_late` + `reject_on_worker_lost`, visibility timeout 20 s | Ran again 93.4 s after it first started |
| Same, plus `unacked_restore_throttle=1`, interval 2 s          | Ran again at 21.8 s                     |

The status endpoint can't tell a lost task from a queued one. Celery
answers `PENDING` for any task id it knows nothing about, so the lost PDF
looked like it was still waiting.

`acks_late` brought the task back, but not quickly. kombu's Redis transport
returns unacknowledged messages only after the visibility timeout, and only
when its sweep runs: by default every 10th check, 10 seconds apart. With a
20-second timeout that came to 93 seconds. With the default timeout of
3,600 seconds, a task from a dead worker comes back after about an hour.

## Why tasks wait or disappear

### 1. Fast and slow tasks share a worker

A worker takes tasks in order. Ten slow tasks ahead of an email keep it
waiting even when the email takes milliseconds. Separate queues with their
own workers fix it; a priority setting on one shared queue doesn't, because
the slots are already busy.

### 2. The worker acknowledges on receipt

By default Celery acknowledges a message when a worker receives it. If
the process dies mid-task, the broker has nothing left to deliver.
`task_acks_late=True` acknowledges after the task, and
`task_reject_on_worker_lost=True` requeues it when the child process dies.
The task must then be safe to run twice.

### 3. The visibility timeout is shorter than the task

On Redis, a task still running after the visibility timeout is delivered to
another worker as well. Set the timeout longer than your slowest task, and
longer than any `countdown` or `eta` you use.

### 4. The grace period is shorter than the task

`SIGTERM` starts a warm shutdown: the worker stops taking tasks and
finishes the ones it has. If the platform kills it first, the running task
is lost unless `acks_late` is on.

## Settings to choose

Checked 20 December 2026, against Celery's routing guide and its Redis
broker caveats:

| Setting                      | Default | Set it when                               |
| ---------------------------- | ------- | ----------------------------------------- |
| `task_routes`                | none    | Tasks have different run times            |
| `task_acks_late`             | `False` | Losing a task is worse than running twice |
| `task_reject_on_worker_lost` | `False` | With `acks_late`, to requeue on a crash   |
| `worker_prefetch_multiplier` | 4       | Tasks are long; use 1                     |
| `visibility_timeout` (Redis) | 3,600 s | Longer than your slowest task             |
| `task_track_started`         | `False` | You want `STARTED` instead of `PENDING`   |

## On Gregale

Deploy with Compose: the API as a service with `ports:`, and each worker as
a service without `ports:`, which Gregale runs as a background worker that
runs all the time. The API can scale to zero between requests; workers
can't, because nothing would take tasks off the queue. `deploy: replicas`
fixes each worker's count within your plan's limits.

A worker is billed for its RAM while it runs. A 512 MB worker running all
month uses about 370 GB-RAM-hours; Hobby includes 200 and Pro 1,000, and
usage beyond that costs $0.05 per GB-RAM-hour. When an instance stops,
Gregale sends the stop signal and waits 15, 30, 60 or 120 seconds on Free,
Hobby, Pro and Scale before it kills the process, so a task longer than
that needs `acks_late`.

Related: [Celery retries with backoff and jitter](/articles/celery-retry-backoff-jitter),
[Flask and Celery app context](/articles/flask-celery-app-context),
[Postgres jobs for FastAPI](/articles/fastapi-background-jobs-postgres)
and [Celery vs Dramatiq](/articles/celery-vs-dramatiq).

Sources: Celery's [routing guide](https://docs.celeryq.dev/en/stable/userguide/routing.html),
[configuration reference](https://docs.celeryq.dev/en/stable/userguide/configuration.html)
and [Redis broker caveats](https://docs.celeryq.dev/en/stable/getting-started/backends-and-brokers/redis.html),
checked 20 December 2026. Timings reproduced locally with FastAPI 0.168.3,
Celery 5.7.0, kombu 5.7.0 and Redis 8.4.0.
