**A queue worker waiting for jobs uses almost no CPU: in our test, polling
Postgres every second cost 1.95 seconds of CPU an hour, and `LISTEN/NOTIFY`
0.10 seconds. What you pay for while it waits is the memory it holds, which
most platforms bill whether jobs arrive or not. Polling's real costs are
elsewhere: a 575 ms median wait before a job is picked up, and 2.6 million
queries a month against your database.** If your queue is empty most of the day,
[an app that sleeps until a job arrives](#three-ways-to-wait-measured-on-gregale)
used an eighth of the memory-hours, or none at all.

| Idle Node worker, 600 seconds each | CPU per hour | Resident memory | Database queries a month |
| ---------------------------------- | ------------ | --------------- | ------------------------ |
| Poll every second                  | 1,949 ms     | 44.3 MB         | 2.63 million             |
| Poll every 5 seconds               | 864 ms       | 42.7 MB         | 526,000                  |
| `LISTEN/NOTIFY`                    | 98 ms        | 40.6 MB         | 0 while idle             |
| Plain HTTP server, for comparison  | 149 ms       | 40.8 MB         | 0                        |

## What we saw

On 20 December 2026 we ran each worker in Node 26 against Postgres 17 on
an M3 Pro laptop, idle for 600 seconds, and read CPU and memory from the
process. Then we enqueued 15 jobs at random moments and timed enqueue to
claim:

| Worker               | Median wait | Longest wait |
| -------------------- | ----------- | ------------ |
| Poll every second    | 575 ms      | 926 ms       |
| Poll every 5 seconds | 2,676 ms    | 4,983 ms     |
| `LISTEN/NOTIFY`      | 1 ms        | 1 ms         |

Polling less often saves CPU nobody bills you for and costs seconds of
latency. `LISTEN/NOTIFY` is both faster and quieter.

## Why an idle worker still costs money

### Memory is reserved, not used

Render, Heroku and Fly.io price an instance by size: a worker that holds
44 MB still pays for a 256 MB or 512 MB instance all month. Railway bills
the memory a process actually uses, so the same worker costs cents. Vercel
Daemons bill Provisioned Memory for every hour the instance runs, waiting
included.

### Polling moves the cost to your database

A query every second keeps the database busy around the clock. On a
database that scales its compute down when idle, it never gets the chance.

### Workers have no request to wake them

Platforms that stop idle containers wake them on an HTTP request. A worker
pulling from a queue receives none, so it has to stay up, or something has
to send it a request when work arrives.

## One idle worker, a month

Checked 20 December 2026, against [Render
pricing](https://render.com/pricing), Heroku's [dyno
pricing](https://www.heroku.com/pricing), [Fly.io
pricing](https://fly.io/docs/about/pricing/), Railway's
[pricing](https://docs.railway.com/reference/pricing/plans) and Vercel's
[pricing](https://vercel.com/pricing).

| Platform                     | Smallest fit          | Polling every second | `LISTEN/NOTIFY` |
| ---------------------------- | --------------------- | -------------------- | --------------- |
| Render background worker     | Starter, 512 MB       | $7.00                | $7.00           |
| Heroku worker dyno           | Basic, 512 MB         | $7.00                | $7.00           |
| Fly.io Machine, kept running | shared-cpu-1x, 256 MB | $2.19                | $2.19           |
| Railway service              | Billed on use         | $0.45                | $0.41           |
| Vercel Daemon (beta), Pro    | 1 GiB                 | $15.53               | $15.48          |

Railway's figure counts against the $5 of usage in its Hobby plan.

## Three ways to wait, measured on Gregale

The figures above come from a laptop. On December 29, 2026 we ran the choices
on a live platform, ours, and read what each was billed:

| How the queue waits                               | Memory-hours while idle, per month | A new job waits            |
| ------------------------------------------------- | ---------------------------------: | -------------------------- |
| A worker that is always on, 128 MB                |                        97 GB-hours | Until it looks: see below  |
| An app woken by a cron every minute, 512 MB       |                  about 13 GB-hours | Up to a minute             |
| An app that the code adding the job calls, 512 MB |                         0 GB-hours | About as long as a wake-up |

- **The worker** was billed for 136 MB every second, its 128 MB plus 8 MB for
  the machine around it, whether it had a job or not.
- **The cron** woke an app each minute for a request that took 40 to 75 ms, and
  the app went back to sleep. Each run was billed for about 2 seconds.
- **The called app** costs nothing until the first job. A sleeping Python app
  answered a request from Turkey in 0.65 seconds, against 0.5 to 0.6 seconds
  when it was awake.

If you choose the third way, do the job before you answer the request, or
return `202` from an app that is set to stay awake. An app that has answered and
then sits quiet is put to sleep, with the job half done.
[We measured that too](/articles/fastapi-background-jobs-postgres#after-the-response-waiting-is-fine-sleeping-isnt).

### `LISTEN/NOTIFY` only works on a direct connection

On the laptop, a notified worker started within 1 ms. On the live platform the
same idea did nothing. Our worker kept its jobs in a managed Postgres database, and
three single jobs waited 7, 16 and 29 seconds, until the
worker's fallback check every 30 seconds found them. The connection string we had
used goes through a pooler in transaction mode, and notifications don't pass
through one. There is no error and no warning, and jobs are only slow.

Many managed databases give you a pooled address first. Test yours before you
rely on it: add one job to an empty queue and look at the clock.

## Make the idle hours cheaper

- **Use `LISTEN/NOTIFY` with a slow fallback poll.** Notifications aren't
  stored: a worker that's reconnecting misses them, so also poll every 30
  to 60 seconds. Our [Postgres LISTEN/NOTIFY queue](/articles/postgres-listen-notify-queue)
  guide has the code. A pooler in transaction mode won't carry `LISTEN`,
  so connect the worker directly.
- **Size the worker to what it holds.** A Node worker at 41 to 44 MB idle
  doesn't need 512 MB. Leave room for your largest job.
- **Wake on work instead of waiting.** Have the code that enqueues a job
  also send an HTTP request to a consumer that scales to zero, or drain the
  queue from a cron every minute if a minute's delay is fine.

## On Gregale

On Gregale (we run it), a Compose service without `ports:` runs as a
background worker that stays up and bills every hour by its RAM. Size it
down with `gregale app scale my-worker --ram 128`: 128 MB for a month is
97 GB-RAM-hours, inside Hobby's 200 next to a web app. Its `DATABASE_URL` is
pooled, so let the worker check the table every second or two. For a queue that's
empty most of the day, an HTTP app that scales to zero and is woken by
the enqueueing code, or by a cron each minute, bills only while it runs.
Hobby is $10 a month for 5 apps and a managed Postgres database.

Related: [Postgres LISTEN/NOTIFY as a job queue](/articles/postgres-listen-notify-queue),
[Railway vs Heroku for workers and scheduled jobs](/articles/railway-vs-heroku-workers-scheduled-jobs),
[Solid Queue vs Sidekiq for Rails](/articles/solid-queue-vs-sidekiq),
[when n8n needs separate workers](/articles/n8n-queue-mode-when-to-switch) and
[Docker container hosting cost by duty cycle](/articles/docker-container-hosting-cost-duty-cycle).

Sources: Render, Heroku, Fly.io, Railway and Vercel pricing pages and
documentation, checked 20 December 2026; the tests described above, from
20 and 29 December 2026.
