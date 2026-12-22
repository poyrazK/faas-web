**When a Postgres database scales to zero, the first query after a quiet
period waits for its compute to start again.** That is the price of not
paying for an idle database, on Neon, on Koyeb's database services and on
Gregale. On Gregale the wait was 1.1 to 1.75 seconds to connect to a
suspended database in a production run, against 0.26 seconds to an awake
one. Gregale's `app-wake` setting starts the database as soon as your app
starts waking, so the two starts overlap: with it on, the same connect took
0.92 seconds. This page shows the measurements, the settings that trade
latency against cost, and how other hosts handle it.

## Why the first query is slow

A suspended database has no running compute. The first connection starts
it, and the query waits for that. If your app scaled to zero too, the
request waits twice, one after the other: first for the app to wake, then,
when the app connects, for the database.

On Gregale a database's compute suspends after 2 minutes without activity
by default. Every start bills at least one suspend timeout of compute, so a
short timeout costs less and a longer one avoids more slow first queries.

## Four ways to make it faster

1. **Start the database with the app.** With `app-wake` on, the database
   starts as soon as an app bound to it starts waking, instead of on the
   app's first query:

   ```sh
   gregale postgres app-wake set orders-db on
   ```

   Every app wake then starts the database, including wakes that never
   query it, such as a health check, a static page or a cron job, and each
   start bills at least one suspend timeout. A database is started at most
   once a minute this way. It is off by default.

2. **Keep it up longer.** Raise the suspend timeout, from 1 minute to 1
   hour, so a database that is used every few minutes stops suspending
   between uses:

   ```sh
   gregale postgres suspend-timeout set orders-db 10m
   ```

3. **Find what wakes it.** `gregale postgres activity orders-db --since 7d`
   lists the database's starts with a likely cause for each (a request, a
   cron, an app wake, an outside client) and prints the setting that would
   fix the largest. A cron every 15 minutes keeps a database with a
   2-minute timeout up about 13% of the time, even when the job does
   nothing.

4. **Connect lazily and retry.** Open the connection on the first query
   rather than at startup, give it a connect timeout of several seconds,
   and reconnect when a query fails on a closed connection, so an app
   restored from a snapshot never keeps using a dead socket.

## Verified on Gregale, December 8, 2026

The test app was a Node.js function bound to a development-class
PostgreSQL 17 database with the default 2-minute suspend timeout. Its `/db`
route opens a `pg` connection if it has none and runs `select now()`, and
returns how long each step took. The database ran in AWS `us-east-2` and the
app in a different region, so every number includes cross-region network
time.

| State before the request                                  |  Connect | Query |
| --------------------------------------------------------- | -------: | ----: |
| Database suspended, `app-wake` off (first run)            | 1,090 ms | 60 ms |
| Database suspended, `app-wake` off (after 3 idle minutes) | 1,752 ms | 31 ms |
| Database awake, app restored from a snapshot              |   256 ms | 33 ms |
| Database suspended, `app-wake` on (after 6 idle minutes)  |   916 ms | 37 ms |
| Connection already open                                   |     0 ms | 25 ms |

Each row is one request, so treat the numbers as an indication, not a
benchmark. With `app-wake` on, the whole request, app wake included, took
1.64 seconds from a laptop in Istanbul.

Two notes from the run:

- `gregale postgres query` runs SQL from a short task inside a bound app;
  a function app could not start one ("App task deployment unavailable"),
  so the test queried from the app's own route.
- `postgres activity` showed no starts yet: starts are recorded from the
  usage sweep and can lag by up to an hour. `compute_state` in
  `gregale postgres get` lagged too, so time a query when you need to know
  whether the database is awake.

## How other hosts handle it

Checked on each host's own pages on December 8, 2026:

| Host                                       | Does the database sleep?                                   | Waking                                                        |
| ------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------- |
| Gregale                                    | Yes, after 2 idle minutes by default (1 minute to 1 hour)  | On the first query, or with the app when `app-wake` is on     |
| Neon                                       | Yes, after 5 minutes of inactivity, fixed on the Free plan | Within a few hundred milliseconds of the next query, per Neon |
| Koyeb database services                    | Yes, after 5 minutes of inactivity                         | On the first new query, "with only a minor delay", per Koyeb  |
| Render, Fly.io Managed Postgres, Cloud SQL | No: paid databases run, and bill, all the time             | No first-query wait                                           |

A database that never sleeps has no slow first query, and bills every hour.
See [managed Postgres pricing compared](/articles/managed-postgres-pricing-compared)
for what each costs.

For creating a database from a deploy, restoring it to an earlier second and
the costs, see [managed Postgres that sleeps when
idle](/articles/managed-postgres-scale-to-zero-point-in-time-restore).

## Limits

| Plan  | Databases | Compute a month |
| ----- | --------: | --------------: |
| Free  |         — |               — |
| Hobby |         1 |     25 CU-hours |
| Pro   |         3 |     75 CU-hours |
| Scale |        10 |    200 CU-hours |

- Always-on compute is not part of these plans: every database suspends
  when idle.
- A suspended database takes a new suspend timeout at once; a running one
  takes it the next time it suspends, without dropping connections.
- Compute past the plan's allowance is suspended until the month ends,
  unless compute overage is on, which lets databases run up to twice the
  allowance and bills the excess at $0.2331 per CU-hour.

## Sources

Gregale facts come from the production run above and the
[PostgreSQL docs](/docs/postgres). Other hosts, checked December 8, 2026:
[Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero),
[Koyeb databases](https://www.koyeb.com/docs/databases),
[Render pricing](https://render.com/pricing),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/),
[Cloud SQL pricing](https://cloud.google.com/sql/pricing).
