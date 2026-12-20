**For a web process, two workers, Postgres and a job every 10 minutes,
Heroku costs a fixed $27.38 a month on Basic dynos, and Railway's Hobby plan
costs its $5 minimum until the services' memory passes about half a GB. The difference
that bites is the shutdown window during a deploy. Heroku gives a worker 30
seconds after `SIGTERM`; Railway's default is 0. In our test, 0 seconds
interrupted a job on every one of 10 deploys and sent duplicate emails.**

```bash
# Railway: give the old deployment time to finish its job
railway variables --set RAILWAY_DEPLOYMENT_DRAINING_SECONDS=30
```

## What we saw

A Node worker claimed jobs from Postgres with `FOR UPDATE SKIP LOCKED` and
a 20-second lease. Each job took 4 seconds and sent an email at the
2-second mark. We deployed 10 times at random moments on 20 December 2026:
the new worker started, then the old one got `SIGTERM`, then `SIGKILL`
after the grace period.

| Worker                                  | Grace after SIGTERM   | Jobs interrupted | Duplicate emails | Stuck forever |
| --------------------------------------- | --------------------- | ---------------- | ---------------- | ------------- |
| Lease and SIGTERM handler               | 0 s (Railway default) | 10 of 10 deploys | 2                | 0             |
| Lease and SIGTERM handler               | 30 s (Heroku)         | 0                | 0                | 0             |
| No lease, no handler                    | 0 s                   | Every deploy     | 0                | 11            |
| No lease, handler that finishes the job | 30 s                  | 0                | 0                | 0             |

The lease brought each interrupted job back after 20 seconds; the 2
duplicates were jobs killed after their email had gone out. An earlier run
of the same setup sent 5. Without a lease, each killed job stayed `running`
with no worker on it: 10 from the deploys and 1 from the final stop.

## Why deploys break workers

### The shutdown window differs

Heroku [sends `SIGTERM` and waits 30
seconds](https://devcenter.heroku.com/articles/dyno-shutdown-behavior)
before `SIGKILL`. Railway [waits 0 seconds by
default](https://docs.railway.com/reference/deployments);
`RAILWAY_DEPLOYMENT_DRAINING_SECONDS` sets the window. A worker needs to
stop taking jobs on `SIGTERM` and finish the one it holds.

### Retries repeat side effects

A lease makes an interrupted job come back, and anything it did before the
kill happens again. Give each email or payment call an idempotency key
built from the job ID.

### Rollback restores code, not the schema

Both platforms' rollback brings back an earlier build and its config. Heroku
states that it doesn't roll back add-on state; Railway restores the image
and variables only within its image retention (72 hours on Hobby, 120 on
Pro). When we renamed a column and rolled the code back, the old query
failed with `column "email" does not exist`. Adding the new column and
backfilling it kept the old code working.

## Mapping the formation

Checked 20 December 2026, against Heroku's [pricing](https://www.heroku.com/pricing)
and [Scheduler](https://devcenter.heroku.com/articles/scheduler) pages and
Railway's [plans](https://docs.railway.com/reference/pricing/plans) and
[cron jobs](https://docs.railway.com/reference/cron-jobs).

| Piece                | Heroku                                                                      | Railway                                                                            |
| -------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Web process          | Basic dyno, $7 a month, 0.5 GB                                              | Service, billed on memory and CPU used                                             |
| Two worker processes | Two Basic dynos, $14                                                        | Two services                                                                       |
| Job every 10 minutes | Scheduler runs a one-off dyno; billed by the second; runs aren't guaranteed | Cron service, at least 5 minutes apart; skipped while the last run is still active |
| Postgres             | Essential-0, $5 a month for 1 GB                                            | Template service billed like any other, plus its volume at $0.15 per GB            |
| Minimum              | $27.38 with a 2-minute job every 10 minutes                                 | $5 a month including $5 of usage                                                   |

Railway bills $10 per GB of memory and $20 per vCPU a month, by the
minute. Our idle Node workers held 41 to 44 MB each, so the floor is low,
but four services averaging 150 MB already use $6 of memory before CPU.

## Which to pick

- **Heroku:** a fixed bill, a 30-second drain by default, and add-ons
  you already rely on.
- **Railway:** usage billing that stays near $5 for small apps, private
  networking between services, and you set the drain window yourself.

## On Gregale

On Gregale (we run it), a cron sends an HTTP request to your app on a
schedule, every minute at most on paid plans, and the app scales back to
zero afterwards, so a job every 10 minutes bills only its running time.
Hobby is $10 a month for 5 apps, with 200 GB-RAM-hours and a managed
Postgres database included.

Related: [Heroku alternatives](/articles/heroku-alternatives),
[what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle) and
[block a breaking schema change before merge](/articles/block-breaking-schema-change-before-merge).

Sources: Heroku's pricing, dyno shutdown, releases, Scheduler and usage
billing documentation; Railway's plans, deployments, cron jobs and volumes
documentation, checked 20 December 2026; the tests described above.
