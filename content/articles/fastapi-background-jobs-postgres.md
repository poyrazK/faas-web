**A small FastAPI app usually needs one of three things: `BackgroundTasks` for short work after a
response, a cron for work on a schedule, or a separate worker with Postgres as the queue. Host it
where the API, the worker and the database run side by side.** On
[Gregale's managed backend](/solutions/backend-without-devops) one Compose file describes the API and
the worker, and `gregale deploy` releases both after running your migrations. Render, Railway, Fly.io
and Heroku run the same three parts; the differences are in pricing, releases and whether you need
Redis. We ran the setup on this page and [measured where jobs get lost, wait or run
twice](#where-background-work-goes-wrong).

## Pick the right place for each kind of background work

Not every background task needs a worker:

- **Short work after a response,** such as sending an email: FastAPI's
  `BackgroundTasks` run it in the same process once the response is sent. On
  Gregale the instance stays awake while the task computes or waits for an
  answer over the network, and is paused about a second after the app goes
  quiet. A crash or redeploy loses a task that has not finished, so keep this
  for work you can afford to lose.
- **Work on a schedule,** such as a nightly cleanup: a
  [cron](/docs/crons) sends a `POST` to a path on your app. Gregale wakes the
  app for it and lets it pause again afterwards.
- **Batch work,** such as reprocessing every upload: a
  [job](/docs/jobs) runs your container as many tasks in parallel, each in its
  own microVM, with retries, logs and results (in beta).
- **A steady stream of jobs from the API:** a worker service that takes jobs
  from a queue. This is the case the rest of this page covers.

Requests have a time limit (60 seconds on Hobby, 5 minutes on Pro), so
anything slower than that belongs in a worker or a job, not in the request.

## The API, the worker and Postgres on Gregale

```yaml
# compose.yaml
x-gregale-slug-prefix: my- # the apps become my-api and my-worker
services:
  migrate:
    build: .
    command: alembic upgrade head
  api:
    build: .
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000
    ports: ['8000:8000']
  worker:
    build: .
    command: ['python', '-m', 'app.worker']
    mem_limit: 128m
    stop_grace_period: 20s
    depends_on:
      migrate:
        condition: service_completed_successfully
```

`gregale deploy` reads this as one project:

- **`api`** becomes an app with a public URL. It pauses about a second after
  its last request and is not billed while paused.
- **`worker`** has no `ports:`, so it becomes a background service that runs
  all the time.
- **`migrate`** is not deployed. It runs `alembic upgrade head` once before
  each release of the service that waits for it, in that service's image and
  with its variables and secrets.

Create the database once and give each service its login. The first deploy
creates the two apps, and the worker can't start until it has a database, so
attach and deploy again:

```bash
gregale postgres create my-db
gregale deploy --project --yes --wait          # creates the apps; the worker fails, that's expected
gregale postgres attach my-db my-api --env DATABASE_URL --access read_write
gregale postgres attach my-db my-worker --env DATABASE_URL --access read_write
gregale postgres attach my-db my-worker --env MIGRATION_DATABASE_URL --access migration
gregale deploy --project --yes --wait
```

**Migrations need their own login.** The ordinary login reads and writes rows but may not create
tables. Our first migration used `DATABASE_URL` and stopped with "permission denied for schema
public". Let Alembic read `MIGRATION_DATABASE_URL`. A `postgres:17` service in the Compose file
creates a managed database too, but it hands out only the ordinary login, so use the commands above when
your migrations create tables.

A project with two or more services needs Hobby or higher. See
[Deploy a multi-service app](/docs/multi-service) and
[Deploy a FastAPI app](/docs/deploy-fastapi).

## Where background work goes wrong

We ran this setup on December 29, 2026 with a small job table in Postgres and watched what happened
to the work.

### After the response: waiting is fine, sleeping isn't

Each task ran after the API had answered, and we sent no further requests for 30 seconds:

| What the background task does                 | Default setting   | App kept awake |
| --------------------------------------------- | ----------------- | -------------- |
| Computes a little every second, 20 times      | All 20 steps      | All 20 steps   |
| Calls a slow service, 6 seconds each, 3 times | All 3 calls       | All 3 calls    |
| Sleeps for a second, 20 times                 | **2 of 20 steps** | All 20 steps   |

The sleeping task looks like an app with nothing to do, so the app was paused with 18 steps left. They
went on when the next request came. A retry that waits with `sleep(30)` falls into this trap. Either
give such work to the worker, or keep the app awake until its idle timeout, which is billed:

```yaml
# gregale.yaml
lifecycle:
  pause: when_idle
```

### During a release: one job ran twice

We queued 60 to 70 one-second jobs and released a new version in the middle, twice. Every job was
done in the end, none was lost. But in both releases the job that was running when the old worker
stopped was started a second time by the new one, even though our worker handled `SIGTERM`.

That is what a queue should do: a job that nobody finished has to run again. Ours came back because
each job is leased for 15 seconds, and any worker may take it once the lease has run out. So make every
job safe to run twice. Before you send an email or charge a card, write down that you are about to, and
check for it at the start.

### The API and the worker don't switch at the same moment

The new worker was live after 33 to 44 seconds. The API took more than 4 minutes, because Gregale
moves its visitors to the new version in steps. In between, the old API adds jobs that the new worker
has to understand. Release in this order when you change what a job contains: first a worker that
accepts the old and the new form, then the API that writes the new one.

### An idle worker may not hear `NOTIFY`

Our worker used `LISTEN` to be told about new jobs, with a check of the table every 30 seconds in case
it missed one. Three single jobs waited 7, 16 and 29 seconds. The messages never arrived, because
`DATABASE_URL` goes through a pooler that shares connections between transactions, and `LISTEN`
needs a connection of its own. Look at the table every second or two instead. The worker is running
anyway, so it costs nothing extra.

## Where the worker gets its jobs

The worker needs a queue that survives restarts:

- **Postgres-backed,** such as Procrastinate: jobs live in the database you
  already have, with its backups and point-in-time restore. No extra service
  to run, which suits most small apps.
- **Redis-backed,** such as Celery, Dramatiq, RQ or ARQ: higher throughput,
  one more system to run. Gregale's managed Redis is not generally available
  yet, so point `REDIS_URL` at a Redis you run elsewhere.

If jobs arrive with requests and each one is short, you may not need a worker
at all.
[gregale-dev/fastapi-postgres-jobs](https://github.com/gregale-dev/fastapi-postgres-jobs)
is a complete FastAPI app that stores each job in Postgres, runs it in a
background task right after the request, retries failures with backoff, and
claims jobs with `FOR UPDATE SKIP LOCKED`. A cron sweep every few hours
recovers jobs that a crash interrupted. Nothing polls the database, so the
app and the database both stop when no requests arrive.

## Managed PostgreSQL on Gregale

Managed PostgreSQL starts on Hobby: 1 database with 1 GiB of storage and a
7-day point-in-time restore window, more on Pro and Scale. Its compute stops
while the database is idle, which it never is while a worker asks for jobs
every second. A database runs in a single zone, with no
high-availability promise; point-in-time restore is the recovery path. On
paid plans, a rollback can also restore the database to the moment before a
migration. See [Managed PostgreSQL](/docs/postgres).

## How other platforms run the same app

- **Render:** a web service and a background worker, from $7 a month each on
  Render Starter (workers have no free instance), Render Postgres from $6 a
  month, and Render Key Value from $10 a month if your queue needs Redis. New
  deploys take all traffic once healthy.
- **Railway:** the API, the worker, Postgres and Redis as services in one
  project, each billed by the second for the memory and CPU it uses.
- **Fly.io:** the API and the worker as process groups in one `fly.toml`, each
  on its own Machines from $2.19 a month, and Fly.io Managed Postgres from $4 a
  month. You configure more of it yourself.
- **Heroku:** `web` and `worker` dynos from your Procfile at $7 a month each
  on Basic, with Heroku Postgres and Heroku Key-Value Store (Redis) as
  add-ons.

Gregale's difference is in releases and idle time: every production release of
the API reaches 1% of traffic first and rolls back on its own on errors (in
beta), and the API stops billing between requests. The worker runs all the time
on every platform here, Gregale included.

## What it costs

On Gregale, Hobby is $10 a month for up to 5 apps with 512 MB each and 200
GB-RAM-hours, and includes the managed PostgreSQL database. A worker that runs
all month uses about 97 of them at 128 MB and 188 at 256 MB, while an API that serves
requests some of the time uses little: in
[our measurement of an intermittent FastAPI app](/research/intermittent-fastapi-cost-2026-11-24),
40 requests a day for 30 days came to an estimated 0.15 GB-RAM-hours. Usage
past the allowance costs $0.05 per GB-RAM-hour, up to a spend cap you set.

## Sources

Gregale figures come from our own runs on December 29, 2026, the
[plans](/docs/plans) and the [managed PostgreSQL](/docs/postgres) docs. Other platforms' figures were
checked against each vendor's own pages on November 25, 2026:
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Railway pricing](https://railway.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/),
[Heroku pricing](https://www.heroku.com/pricing/).

[Keep Next.js on Vercel and deploy only FastAPI](/articles/connect-vercel-preview-to-backend-pr#production-one-fixed-address).

[Use Supabase Auth and Postgres with a hosted FastAPI API](/articles/host-python-fastapi-with-supabase).
