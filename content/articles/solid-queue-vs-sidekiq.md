**Start with Solid Queue if your Rails app already pays for Postgres and runs a
few thousand jobs an hour. Choose Sidekiq when bursts must clear fast or when
polling is hurting your database. In our test Sidekiq cleared 5,000 jobs more
than twice as fast, but it lost five running jobs when we killed the worker.
Solid Queue kept a record of all five.**

| 5,000 short jobs, 5 threads each     | Solid Queue 1.7.2           | Sidekiq 8.1.8 (free version) |
| ------------------------------------ | --------------------------- | ---------------------------- |
| Time to add the jobs                 | 2.1 s                       | 0.1 s                        |
| Time to finish them                  | 29 s                        | 12 s                         |
| Queue transactions in Postgres       | About 16,000                | None                         |
| Postgres transactions while idle     | About 29 a second           | None                         |
| Worker memory                        | 356 MB in 4 processes       | 132 MB in 1 process          |
| Five jobs running when worker killed | Kept, marked failed or held | Gone                         |
| Extra service to run                 | None                        | Redis                        |

## What we tested

On 22 December 2026 we built one Rails 8.1.4 app on Ruby 4.0 and ran the same
Active Job class through both backends, on a laptop. Postgres was 17.12 and
Redis 8.4.0. Each job waited 5 ms and inserted one row. Solid Queue used its
generated settings, except that we raised the threads from 3 to 5 to match
Sidekiq.

For the crash test we queued ten six-second jobs and used `kill -9` once five had
started. It was one run each on a busy machine, so read the times as a ratio, not
as a promise.

## Why the choice is not only about speed

### What a crash leaves behind

Sidekiq's free version takes a job out of Redis when it starts it. We killed the
process, and the five running jobs were in no list: not queued, not waiting for a
retry, not dead. Sidekiq's own wiki says such a job is lost. Its paid version,
Sidekiq Pro, keeps running jobs in Redis with `super_fetch` and costs $995 a
year.

Solid Queue keeps the row until the job ends. What happens next depends on what
died:

- **Only the worker process.** The supervisor noticed at once and marked the
  five jobs as failed, with a `ProcessExitError`.
- **Everything, supervisor included.** After a restart the five jobs stayed
  claimed. Solid Queue waits for five minutes without a heartbeat before it marks
  them as failed.

Neither case runs the jobs again by itself, and that is on purpose: a job that
used up the memory would only kill the next worker too. Someone has to retry
them, for example in the Mission Control dashboard.

A normal deploy is different. Both stop taking new jobs and give the running ones
time to finish.

### What a failing job does

Sidekiq retries a failed job 25 times over about 20 days, without any setup.
Solid Queue has no retries of its own. You ask for them in the job:

```ruby
class SyncInvoiceJob < ApplicationJob
  retry_on Net::ReadTimeout, wait: :polynomially_longer, attempts: 10
end
```

If you move from Sidekiq and forget this, a short network error becomes a
permanently failed job.

### What it costs your database

Solid Queue asks Postgres for work all the time. Our idle worker made about 29
transactions a second, with nothing to do. That is small for a normal server. It
matters in two cases: a database that bills by activity never gets to sleep, and
a database that is already busy gets one more steady client.

You can raise `polling_interval` in `config/queue.yml` to poll less. Jobs then
start a little later. You can also give the queue its own database, which is what
Rails recommends.

### What Redis costs

Sidekiq needs a Redis that never throws data away, so set `maxmemory-policy
noeviction` and don't share it with your cache. A small managed one is $3 a month
at Heroku (Key-Value Store Mini) or $10 a month at Upstash (Fixed 250 MB). The
work is the larger part of the price: one more service to monitor, back up and
upgrade.

## Which to pick

| Your case                                         | Pick        |
| ------------------------------------------------- | ----------- |
| Emails, webhooks and syncs on a small app         | Solid Queue |
| You want one database and one backup              | Solid Queue |
| Large bursts that must clear in minutes           | Sidekiq     |
| Postgres is already your bottleneck               | Sidekiq     |
| Losing a running job is not acceptable, no budget | Solid Queue |
| Same, and you need Sidekiq's speed                | Sidekiq Pro |
| It works today on Sidekiq                         | Leave it    |

Whichever you use, write jobs that can run twice. A retry after a crash can
repeat work that had already gone through.

## Verify it

In a test environment, queue ten jobs that each sleep for a few seconds. Kill the
worker with `kill -9` while some are running and start it again. Then count: how
many finished, how many are listed as failed, and how many you can't find
anywhere.

## On Gregale

Both workers need a process that is always on, so neither fits Gregale well (we
run it): apps there pause about a second after the last request, and a paused
worker takes no jobs. Our Rails guide leaves Solid Queue out for that reason.
Gregale suits the web part of a Rails app with uneven traffic, from $10 a month
with one Postgres database included. If you have steady background work, use a
host with always-on workers.

Related: [deploy Rails with Postgres](/articles/deploy-rails-postgres), [what an
idle queue worker costs](/articles/queue-worker-cost-when-idle) and [Kamal for
Rails](/articles/kamal-rails-deploy).

Sources: our test; [Solid Queue](https://github.com/rails/solid_queue); Sidekiq on
[reliability](https://github.com/sidekiq/sidekiq/wiki/Reliability), [error
handling](https://github.com/sidekiq/sidekiq/wiki/Error-Handling), [using
Redis](https://github.com/sidekiq/sidekiq/wiki/Using-Redis) and
[Pro](https://sidekiq.org/products/pro/); prices from
[Heroku](https://elements.heroku.com/addons/heroku-redis) and
[Upstash](https://upstash.com/pricing/redis). Checked 22 December 2026.
