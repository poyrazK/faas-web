**For a Next.js app with a worker that runs all the time, Render's $7
Starter background worker costs less than a Vercel Daemon: the smallest
Daemon, 1 GiB, uses $15.48 a month of memory on Pro, and Daemons are in
beta. If the background work is a nightly job, you may not need a worker
at all. Our 500,000-row CSV export took about 4 seconds and 71 MB, well
inside a Vercel function's 300-second default.**

| Next.js app, worker and Postgres, a month | Render                                | Vercel Pro                                              |
| ----------------------------------------- | ------------------------------------- | ------------------------------------------------------- |
| Platform                                  | Hobby workspace $0, or Pro $25        | $20, including $20 of usage credit                      |
| Next.js app                               | Starter web service, $7, 512 MB       | Functions, billed on active CPU, memory and invocations |
| Always-on worker                          | Starter background worker, $7, 512 MB | Daemon, 1 GiB minimum: $15.48 of memory plus active CPU |
| Postgres                                  | Basic-256mb, $6                       | A Marketplace provider, billed separately               |

## What we saw

On 20 December 2026 we ran the two kinds of background work in Node 26 on
an M3 Pro laptop, against Postgres 17.

| Workload                                            | Wall time    | CPU          | Peak memory | Output  |
| --------------------------------------------------- | ------------ | ------------ | ----------- | ------- |
| Export 500,000 rows (80 MB table) to gzipped CSV    | 3.6 to 4.1 s | 3.2 to 3.5 s | 70 to 71 MB | 33.9 MB |
| Idle worker polling Postgres every second, per hour | 1 hour       | 1.95 s       | 44.3 MB     | —       |
| Idle worker using `LISTEN/NOTIFY`, per hour         | 1 hour       | 0.10 s       | 40.6 MB     | —       |

The export fits a function's time limit, but not its response: Vercel
limits function responses to 4.5 MB unless they're streamed, so a 33.9 MB
file has to stream or go to object storage first. We cover that path in
[Vercel cron timeout on a background export](/articles/vercel-cron-timeout-background-export).

The idle worker barely uses CPU. On Vercel that matters, because Daemons
bill active CPU only while code runs: a full month of 1-second polling is
about 0.4 CPU-hours, roughly $0.05. What you pay for is memory, which
counts every hour the instance is up.

## Why the bills differ

### Render prices an instance; Vercel prices memory-hours

A Render worker is a fixed $7 for 512 MB and less than one CPU, prorated
by the second. A Vercel Daemon bills Provisioned Memory at $0.0212 per GB-hour
and Active CPU at $0.128 per hour. The default 2 GiB Daemon is $30.95 a
month of memory. Pro's $20 credit covers all usage, so a 1 GiB Daemon
plus a light Next.js app can stay inside it.

### Daemons stop on Hobby

On Vercel's Hobby plan, Daemons get 5 Active CPU-hours and 420 GB-hours
of memory a month, then stop until the next month. Vercel notes that one
2 GiB instance reaches 420 GB-hours in about 9 days.

### Previews don't start Daemons

Vercel doesn't start Daemons in Preview or Development environments, so a
pull request preview has no worker unless you use Queues, which do run
in previews. Render's Hobby workspace has single-service previews; Pro
adds full-stack previews.

### Time limits

Vercel functions run 300 seconds by default on Pro, up to 800. Render web
services allow HTTP responses up to 100 minutes and cron jobs up to 12
hours; a background worker has no limit.

## Compared

Checked 20 December 2026, against Render's
[pricing](https://render.com/pricing) and [background
workers](https://render.com/docs/background-workers) pages and Vercel's
[pricing](https://vercel.com/pricing), [Daemons
limits](https://vercel.com/docs/daemons/limits) and [function
limits](https://vercel.com/docs/functions/limitations).

| Question              | Render                                        | Vercel                                             |
| --------------------- | --------------------------------------------- | -------------------------------------------------- |
| Worker type           | Background worker, runs continuously          | Daemon (beta) from a Dockerfile, `amd64` only      |
| Smallest worker       | 512 MB, $7                                    | 1 GiB, about $15.48 of memory a month              |
| Shutdown on deploy    | `SIGTERM`, then a configurable delay          | `SIGTERM`, 30 s default, up to 3,600 s             |
| Queue                 | Bring your own, such as Key Value             | Vercel Queues (beta), $0.60 per million operations |
| Worker in PR previews | With full-stack previews on Pro               | No for Daemons; yes for Queues                     |
| Scheduled jobs        | Cron jobs, billed per second, $1 minimum each | Cron Jobs call a function; once a minute on Pro    |

## Which to pick

- **Render:** a worker that must always run, a queue you already have,
  and jobs that run longer than a function allows.
- **Vercel:** the Next.js app's own features matter most and background
  work fits functions, Queues or a nightly cron. [Move long-running jobs
  out of a Next.js request handler](/articles/nextjs-background-jobs-long-running)
  shows the handoff.
- **Split:** some teams keep Next.js on Vercel and run the worker
  elsewhere; then the worker needs its own database credentials and
  deploy pipeline.

## On Gregale

On Gregale (we run it), a Next.js app and its worker deploy as two services
from one Compose file. The app scales to zero when idle; the service
without `ports:` runs as a background worker that stays up and gets
`SIGTERM` with 30 seconds to finish on Hobby. An always-on 512 MB worker
uses 365 GB-RAM-hours a month, so it fits Pro's 1,000 rather than Hobby's 200. A nightly job can be a cron that wakes the app instead, which bills
only while it runs.

Related: [Render alternatives](/articles/render-alternatives),
[Vercel alternatives](/articles/vercel-alternatives) and
[move a Netlify site with an API and background jobs](/articles/move-netlify-site-api-background-jobs).

Sources: Render's pricing, background workers and Render vs Vercel pages;
Vercel's pricing, Pro plan, Daemons, Daemons limits, Queues and function
limits documentation, checked 20 December 2026; the tests described above.
