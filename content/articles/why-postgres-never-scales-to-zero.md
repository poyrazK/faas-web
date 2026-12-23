**Something connects to it more often than its idle time. Usually it is a cron
job, a connection pool that never closes, a monitor, or an open database tool.**
Find out who connects, and then either close that connection or let it run less
often. On Gregale (we make it) one command lists what started your database and
for how long it stayed up. In our test, a cron job that needed one second kept
the database up for 2 minutes and 14 seconds.

```sh
gregale postgres activity shop-db --since 7d
```

## The arithmetic behind it

A database that sleeps after two minutes needs two quiet minutes. One small
query starts the count again.

| Something asks every | Awake, with 2 minutes of idle time | Hours per month |
| -------------------- | ---------------------------------- | --------------- |
| Minute               | All the time                       | 730             |
| 5 minutes            | About 40%                          | 290             |
| 15 minutes           | About 13%                          | 97              |
| Hour                 | About 3%                           | 24              |

The query can be tiny. A job that looks for work, finds nothing and stops costs
as much database time as a job that does something.

## The six usual reasons

**A cron job.** Often one that looks for work every minute. Let it run less
often, or start it when there is work. A new row can start a job, so nobody has
to look.

**A connection pool.** Many pools keep some connections open forever. On some
hosts an open connection is enough to keep the database up, even without a
query. Amazon says so for Aurora. Let the pool close connections that aren't
used:

```js
const pool = new pg.Pool({ max: 5, min: 0, idleTimeoutMillis: 10_000 });
```

**A health check.** A check that runs `SELECT 1` every 30 seconds keeps the
database awake day and night. Let the health check test the app only. Test the
database in a second check, and call that one by hand or once an hour.

**A tool on a laptop.** TablePlus, DBeaver or `psql` in a forgotten window. Some
of them send a query every few minutes to keep the connection.

**A dashboard.** Metabase or Grafana with a page that refreshes every minute, on
a screen that nobody looks at in the evening.

**A proxy in between.** Some proxies hold a connection open all the time. On
Aurora, a database behind RDS Proxy never pauses.

## Find out who it is

On any Postgres, look while it should be asleep:

```sql
SELECT usename, application_name, client_addr, state,
       now() - state_change AS quiet_for
FROM pg_stat_activity
WHERE backend_type = 'client backend'
ORDER BY quiet_for;
```

Looking wakes the database up as well, so do it once and not every minute. Set
`application_name` in each app's connection string. Then the list shows names
and not only addresses.

On Gregale `activity` doesn't wake the database. It names a likely cause for
each start, such as `cron`, `request`, `running_app` or `external`, and prints a
command if a setting would help. The causes are guesses from the time, and the
newest starts can be missing for up to an hour.

## Change the idle time last

A shorter idle time saves something with rare traffic. It doesn't help against a
query every minute.

```sh
gregale postgres suspend-timeout set shop-db 1m
```

It has a price. After each sleep, the first query waits until the database is up
again, some hundred milliseconds. If your users come every three minutes, a
longer idle time feels better and costs little more.

## When it should stay awake

A busy shop has queries all day. Then the database never sleeps, and that is
right. Compare the price of a database that is always on, because above some
hours per day it costs less. The same is true if the first query must always be
fast.

## What we tested

We ran this on production on December 23, 2026, with a small database, an idle
time of two minutes, and a cron job that called an app every five minutes. The
app ran one `SELECT count(*)`:

- **The cron job:** its run at 12:55 took one second. The database started for it
  and slept again 2 minutes and 14 seconds later. Every five minutes, that adds
  up to about 45% of the day.
- **The whole list:** six starts and 30 minutes and 46 seconds awake in the first
  48 minutes, because we worked with the app during most of that time.
- **The longest stretch:** 10 minutes and 13 seconds, while we sent requests. Two
  cron runs fell into it. They have no line of their own, because the database
  was already up.
- **The causes:** two starts by requests, two by the running app, one by the cron
  job with its path, and one `external`. That last one was the creation of the
  database, so read the causes as good guesses.
- **The delay:** the list stayed empty for the first 48 minutes, then all six
  starts appeared together.

We didn't measure a whole day, and we didn't test a pool that stays open or a
database tool on a laptop.

## How the options compare

| Platform             | Sleeps after                      | Good to know                                           |
| -------------------- | --------------------------------- | ------------------------------------------------------ |
| Gregale Postgres     | 2 minutes, or 1 minute to 1 hour  | `activity` shows the likely cause of each start        |
| Aurora Serverless v2 | 5 minutes by default, up to 1 day | An open connection prevents it; a log gives the reason |
| A normal server      | Never                             | A fixed price, and no waiting for the first query      |

Checked on December 23, 2026.

## Check it yourself

1. Look at how many hours your database was up yesterday.
2. List your cron jobs with their schedule. Add the health checks.
3. Close all database tools and look again after an hour.
4. Set the pool so that it closes unused connections.
5. Compare the hours after one week.

## Sources

Gregale facts come from the run above and
[the guide on databases that stay awake](/docs/postgres-why-awake). Others, checked
December 23, 2026:
[Aurora Serverless v2 auto-pause](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2-auto-pause.html).

## Related

- [Run cron jobs on apps that sleep](/articles/scale-to-zero-cron-jobs-event-triggers)
- [Plan database connections for Next.js and Prisma](/articles/nextjs-prisma-postgres-connection-budget)
- [Give a reporting tool read-only access](/articles/give-reporting-tool-read-only-access-postgres)
