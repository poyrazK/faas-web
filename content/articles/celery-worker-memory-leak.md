**A Celery worker whose memory climbs with every task is usually holding on
to something between tasks: a module-level list or cache, a global client
that buffers, or an ORM session that is never closed.** Fix the reference if
you can find it. Until then, make the pool replace its child processes:
`--max-tasks-per-child` after a number of tasks, or
`--max-memory-per-child` after a resident memory limit in KiB.

```sh
celery -A tasks worker --concurrency 4 --max-memory-per-child 200000   # ~195 MiB per child
celery -A tasks worker --concurrency 4 --max-tasks-per-child 100
```

Both are settings too (`worker_max_memory_per_child`,
`worker_max_tasks_per_child`). They work with the default prefork pool
only. A child is replaced after the task that crossed the limit finishes,
never in the middle of one.

## What we saw

Celery 5.7.0, prefork pool with 1 child, Python 3.15 on macOS arm64, 20
December 2026. Each task parsed a 0.6 MB JSON document of 15,000 rows. The
"leaky" version appended the parsed rows to a module-level list, the kind
of cache that grows forever.

| Task, 400 runs                         | Throughput | Resident memory                                  |
| -------------------------------------- | ---------- | ------------------------------------------------ |
| Clean                                  | 67/s       | 36.8 → 55.3 MB, then flat                        |
| Leaky                                  | 61/s       | 41.5 → 418 → 902 → 1,307 → 1,628 MB (peak 1,718) |
| Leaky, `--max-tasks-per-child=50`      | 44/s       | at most 266 MB, 8 child processes                |
| Leaky, `--max-memory-per-child=200000` | 39/s       | at most 199 MB, 12 child processes               |

The leak was a straight line, about 4 MB a task. Recycling capped it, at a
cost: starting a new child and importing the app again made throughput
28% and 36% lower in this test, where tasks were short. With longer tasks
the cost is smaller.

Two patterns that look like leaks and aren't:

| One task, then 199 clean tasks              | Resident memory                         |
| ------------------------------------------- | --------------------------------------- |
| Builds 300 buffers of 1 MB, then drops them | 44.7 → 66.7 MB                          |
| Builds 2,000,000 small dicts, keeps 2,000   | 609.5 MB, then flat at 621.3 MB         |
| Same, with `--max-memory-per-child=200000`  | 608.0 MB, then 58.0 MB in the new child |

Big buffers went back to the operating system. Millions of small objects
didn't: Python keeps the memory it allocated for them even after most are
freed, so memory jumps once and stays at the high-water mark. A leak keeps
climbing; a high-water mark steps and stops. The memory limit handled both.

## Why the worker grows, and what to do

### 1. State kept between tasks

A module-level list, dict or `functools.lru_cache` without `maxsize` grows
with every task. Look for anything defined at import time that a task
writes to. Bound caches, or keep per-task data inside the task.

### 2. One task needs a lot of memory once

The step-and-stay pattern above. Process big inputs in chunks, stream
files instead of reading them whole, or send such tasks to their own queue
and worker with a memory limit.

### 3. Clients that buffer

A database session that is never closed keeps its identity map; an HTTP
client with response caching keeps bodies. Close or reset them at the end
of each task, for example in a `task_postrun` signal handler.

### 4. Concurrency set by CPU count

Prefork starts one child per CPU core by default. Each child holds its own
copy of the app and its own leak, so memory scales with the machine size.
Set `--concurrency` to what your memory allows.

## When the kernel kills a child

We killed a child mid-task with `SIGKILL`, as the out-of-memory killer
does. Checked 20 December 2026, against Celery's worker and task docs:

| Task options                                 | Result                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| Defaults                                     | `WorkerLostError: Worker exited prematurely: signal 9 (SIGKILL)`; task not run again |
| `acks_late=True, reject_on_worker_lost=True` | Same error, then the task was requeued and ran again                                 |

By default the message was acknowledged when the task started, so the
work is lost. With late acknowledgement the task runs twice, so it must be
safe to repeat.

## On Gregale

Run the worker as a Compose service without `ports:`, which Gregale runs
as a background service. Set the app's RAM to cover every child process:
the parent, each child's baseline, and the `--max-memory-per-child` limit
times `--concurrency`, plus headroom. When an instance uses more memory
than the app is given, the kernel kills it and Gregale replaces it; the
`oom_kills` metric counts it and `gregale debug status my-worker` shows the
peak and what to change. A whole-instance kill takes the parent too, so
with a Redis broker an `acks_late` task returns only after the broker's
visibility timeout.

Related: [exit code 137 (OOMKilled)](/articles/exit-code-137-oomkilled),
[Celery retry backoff and jitter](/articles/celery-retry-backoff-jitter),
[JavaScript heap out of memory](/articles/javascript-heap-out-of-memory) and
[moving from Celery or BullMQ to durable workflows](/articles/durable-workflows-python-fastapi#moving-a-celery-chain-over).

Sources: Celery's [workers guide](https://docs.celeryq.dev/en/stable/userguide/workers.html)
and [tasks guide](https://docs.celeryq.dev/en/stable/userguide/tasks.html),
checked 20 December 2026. Memory reproduced locally with Celery 5.7.0 and
Python 3.15.
