**Move n8n to queue mode when runs wait for each other, or when one heavy flow
makes the editor slow. In our test, 60 orders that each called a two-second API
waited a median of 15 seconds with one worker and 7 seconds with three. First
turn on Redis's append-only file and give every worker the same encryption key.
With default Redis settings, a crash lost all 20 waiting runs.**

| 60 orders at once, each calls a 2 s API | 1 worker       | 3 workers     |
| --------------------------------------- | -------------- | ------------- |
| Wait before a run started, median       | 15.0 s         | 7.0 s         |
| Wait before a run started, slowest 5%   | 25.9 s or more | 9.4 s or more |
| All 60 finished after                   | 28.0 s         | 11.5 s        |
| Memory                                  | About 210 MB   | About 500 MB  |
| Webhook answer, slowest 5%              | 1.3 to 2.1 s   | 1.3 to 2.1 s  |

## What we tested

On 22 December 2026 we ran n8n 2.50.18 on one laptop, with Postgres 16 and
Redis. Each worker could run 5 executions at once. A webhook answered
immediately, then the flow called a fake API that takes 2 seconds. We sent 60
orders in one burst, once for each setup.

n8n 3 is the current version and needs Docker, which we couldn't use. So this
shows how the queue behaves, not exact times for n8n 3. We didn't test binary
files or regular mode.

## Why three workers weren't three times as fast

Sixty orders of 2 seconds at 5 at once need 24 seconds. One worker took 28. With
three workers, 15 run at once, which needs 8 seconds, and it took 11.5. The rest
is n8n's own work: reading each run from Postgres and writing the results, all
on the same laptop.

If your flows mostly wait for APIs, raise the concurrency of the worker you have
before you add another one. If they transform large lists, add workers, since
each worker uses about one CPU core for JavaScript.

n8n's docs warn about many workers with low concurrency: each opens its own
database connections, and Postgres can run out.

## Do you need it yet?

In regular mode, one process does everything, and there is no limit on parallel
runs by default. A burst then slows down the editor and the webhooks together.
Try this first:

```bash
N8N_CONCURRENCY_PRODUCTION_LIMIT=20
```

Runs over the limit wait in line. If that is enough, you're done. Switch to
queue mode when the line stays long, when a run needs so much memory that it
could stop the whole process, or when you want to restart workers without
stopping the editor.

## n8n queue mode with Docker Compose

This is the shape. We checked the settings against n8n's docs and used the same
ones without Docker. We have not started this file.

```yaml
x-n8n: &n8n
  image: docker.n8n.io/n8nio/n8n:${N8N_VERSION}
  restart: always
  environment:
    EXECUTIONS_MODE: queue
    QUEUE_BULL_REDIS_HOST: redis
    DB_TYPE: postgresdb
    DB_POSTGRESDB_HOST: postgres
    DB_POSTGRESDB_PASSWORD: ${POSTGRES_PASSWORD}
    N8N_ENCRYPTION_KEY: ${N8N_ENCRYPTION_KEY}
    N8N_GRACEFUL_SHUTDOWN_TIMEOUT: 60
  depends_on: [postgres, redis]

services:
  main:
    <<: *n8n
    ports: ['127.0.0.1:5678:5678']
    volumes: [n8n:/home/node/.n8n]
  worker:
    <<: *n8n
    command: worker --concurrency=10
    stop_grace_period: 70s
    deploy: { replicas: 2 }
  redis:
    image: redis:8
    command: redis-server --appendonly yes --maxmemory-policy noeviction
    volumes: [redis:/data]
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: n8n
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes: [pg:/var/lib/postgresql/data]

volumes: { n8n: {}, redis: {}, pg: {} }
```

Put a proxy with HTTPS in front of port 5678. Set one fixed n8n version for all
containers, and restart them together.

## What breaks, and what to set

### Redis lost the waiting runs

We queued 20 runs and killed Redis. With its default snapshots, the queue was
empty after the restart. None of the 20 ran. Postgres still listed them as
"new", and after a restart n8n marked them **crashed**. The append-only file
keeps the queue on disk, with up to a second of loss.

### A killed worker doesn't retry

We killed a worker during the API call. The run was marked crashed and didn't
start again. Give a deploy time to finish: n8n waits 30 seconds for running
executions by default. Let Docker's stop period be longer than that. For flows
that move money, add an idempotency key and check the list of crashed runs.

### Files need a shared place

In queue mode, n8n stores binary data in the database by default. That works for
small files, and large ones will grow Postgres quickly. Storage on disk needs
the same shared folder on the main server and every worker. S3 and Azure storage
need a paid license.

### One key for all

Every container needs the same `N8N_ENCRYPTION_KEY`. A worker with another key
can't read your saved logins, so its flows fail while others pass.

## Which to pick

| What you see                             | Do                                           |
| ---------------------------------------- | -------------------------------------------- |
| Fewer than a few runs a minute           | Regular mode                                 |
| Bursts slow down the editor              | Set the concurrency limit                    |
| The line stays long, flows wait for APIs | Queue mode, one worker, concurrency 10 to 20 |
| The line stays long, flows are CPU-heavy | Queue mode, add workers                      |
| Webhooks answer too slowly               | Add webhook processes                        |
| Nobody wants to run Redis and Postgres   | n8n Cloud, up to 50 runs at once on Pro      |

## Verify it

Send a burst of your normal peak and note when each run starts. Restart Redis in
the middle, then a worker. Count the runs that finished, and compare with the
number you sent.

## On Gregale

An n8n worker listens to Redis all day, so don't host n8n on Gregale (we run
it), where apps sleep between requests. What helps is moving the slow step out:
put a heavy conversion or a Python script in its own app and call it from n8n.
The worker then only waits for an answer. Keep that call under the app's request
limit, which is 1 minute on Hobby, 5 on Pro and 15 on Scale.

Related: [n8n Cloud or your own
server](/articles/n8n-hosting-managed-vs-self-hosted), [use any Python library
with n8n Cloud](/articles/n8n-cloud-python-libraries-fastapi) and [what an idle
queue worker costs](/articles/queue-worker-cost-when-idle).

Sources: our test; n8n on [queue
mode](https://docs.n8n.io/deploy/host-n8n/configure-n8n/scaling/enable-queue-mode), [concurrency
limits](https://docs.n8n.io/deploy/host-n8n/configure-n8n/scaling/control-concurrency), [binary
data](https://docs.n8n.io/deploy/host-n8n/configure-n8n/scaling/handle-binary-data), [queue
settings](https://docs.n8n.io/deploy/host-n8n/configure-n8n/basic-configuration/use-environment-variables/queue-mode)
and [version 3
changes](https://docs.n8n.io/changelog/v30-breaking-changes). Checked 22
December 2026.
