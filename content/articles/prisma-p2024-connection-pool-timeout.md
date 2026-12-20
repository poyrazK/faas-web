**Prisma's `P2024` error, `Timed out fetching a new connection from the
connection pool`, means every connection in one Prisma Client's pool was busy
for longer than the pool timeout, so a query gave up waiting.** The database
isn't necessarily overloaded. Either the pool is too small for the work one
instance does at once, or queries and transactions hold connections too long.
During a rolling deployment there's a third cause: old and new instances run
side by side, each with its own pool, and together they ask the database for
more connections than it has.

The message names the two settings that matter:

```text
P2024: Timed out fetching a new connection from the connection pool. More info: http://pris.ly/d/connection-pool (Current connection pool timeout: 2, connection limit: 2)
```

`connection limit` is the pool size per Prisma Client and `connection pool
timeout` is how many seconds a query waits for a free connection.

## Which Prisma version raises it

P2024 comes from the connection pool built into Prisma's query engine,
which Prisma ORM 6 uses. Prisma ORM 7 creates Prisma Client with a driver
adapter by default, and the pool then belongs to the driver, such as
node-postgres for `@prisma/adapter-pg`. Prisma's connection pool page lists
the defaults side by side. Checked 19 December 2026:

| Setting                    | Prisma 6 (URL parameter, default)         | Prisma 7 with `@prisma/adapter-pg` (field, default) |
| -------------------------- | ----------------------------------------- | --------------------------------------------------- |
| Pool size                  | `connection_limit`, physical CPUs × 2 + 1 | `max`, 10                                           |
| Wait for a free connection | `pool_timeout`, 10 s                      | `connectionTimeoutMillis`, 0 (no timeout)           |
| Connect timeout            | `connect_timeout`, 5 s                    | `connectionTimeoutMillis`, 0 (no timeout)           |
| Close idle connections     | `max_idle_connection_lifetime`, 300 s     | `idleTimeoutMillis`, 10 s                           |

On our 12-core test machine, Prisma 6's default pool would be 25 connections
per client.

## What we saw

We ran six `SELECT pg_sleep(3)` queries at once against PostgreSQL 16.15:

| Setup                                                  | Result                                                                      |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Prisma 6.19.3, `connection_limit=2&pool_timeout=2`     | 2 queries succeeded; 4 failed with `P2024`                                  |
| Prisma 7.10.1, `@prisma/adapter-pg` with `max: 2`      | All 6 succeeded, finishing at 3.1, 6.1 and 9.1 s                            |
| Prisma 7.10.1, `max: 2, connectionTimeoutMillis: 2000` | 2 succeeded; 4 failed with `Error: timeout exceeded when trying to connect` |

So on Prisma 7 the same overload doesn't raise P2024. By default requests
queue without limit and latency climbs; with an acquire timeout set, the
error is node-postgres's `timeout exceeded when trying to connect`. Search
for that message, not P2024, after upgrading.

## Common causes

### 1. The pool is smaller than the concurrency of one instance

If one instance serves 20 requests at once and each runs a query, a pool
of 5 makes 15 of them wait. Size the pool to the concurrency you actually
allow per instance, and no larger: an idle pool still holds connections the
database has to keep.

### 2. Something holds connections too long

Long-running queries, an interactive `$transaction` that calls an external
API, or a transaction left open after an error keep a connection checked
out. Look at what the database is running:

```sql
SELECT state, count(*), max(now() - xact_start) AS oldest_tx
FROM pg_stat_activity
WHERE datname = current_database()
GROUP BY state;
```

Many `idle in transaction` sessions mean the app is leaving transactions
open; see [Postgres idle in transaction](/articles/postgres-idle-in-transaction).

### 3. Several Prisma Clients per process

Every `new PrismaClient()` creates its own pool. Creating one per request,
or once per hot-reloaded module in development, multiplies connections.
Create one client per process and import it everywhere.

### 4. Rolling deployments double the demand

While a release rolls out, old instances keep their pools open until they
drain, and new ones open theirs. If 4 instances with pools of 10 sit next to
4 new ones, the database sees up to 80 connections instead of 40. The new
instances may then fail to connect, or the database refuses connections
with `too many connections`. Count peak instances during a rollout, not just
steady state, when you divide the database's connection limit.

### 5. Serverless functions each bring a pool

Every function instance is a separate process with its own pool. A burst of
100 concurrent functions with `connection_limit=5` asks for 500 connections.
Put a connection pooler between the functions and the database and keep each
function's pool at one or two connections.

## Fix it

Pick the change that matches the cause, then verify by repeating the load
that failed:

- **Raise the pool size** only if the database has room. On Prisma 6, add
  `connection_limit` to the URL; on Prisma 7, pass `max` to the adapter.
- **Raise the wait** if short bursts are expected: `pool_timeout` on
  Prisma 6, `connectionTimeoutMillis` on Prisma 7. Set it on Prisma 7 rather
  than leaving it at 0, so overload fails visibly instead of queueing forever.
- **Shorten what holds connections:** move external calls out of
  transactions and add `statement_timeout` for runaway queries.
- **Budget for rollouts:** `(instances at peak including the rollout) × pool
size` must stay below the connections the database (or its pooler) gives
  your app.

## Connection pools on Gregale

Apps get [managed PostgreSQL](/docs/postgres) as `DATABASE_URL` through a
[connection pooler in transaction mode](/docs/postgres-connection-pooling),
so many app instances share a few server connections. Keep each instance's
client pool small; Gregale's guidance is to set the pool's maximum to your
instance's concurrency.

Before a rollout, check whether the database can take the extra instance.
The deploy dry run compares one extra candidate replica with the database's
current connection headroom:

```sh
gregale deploy --name checkout --dry-run --postgres-pool-max 8 --json
```

`preview.postgres_capacity` reports the projected headroom or shortfall for
each bound database. To test a bigger scale-out, preview it directly:

```sh
gregale postgres capacity plan orders --app checkout --extra-instances 4 --pool-max 5 --json
```

Four extra instances with pools of five add 20 connections; if the snapshot
has 12 available, the preview reports a shortfall of 8. Both checks are
advisory and leave a sleeping database asleep. See
[connection capacity during a rollout](/docs/deploy-from-github#check-postgresql-capacity-during-a-rollout)
and [query regressions](/docs/postgres-query-regressions).

Related: [fix FastAPI Postgres too many connections](/articles/fix-fastapi-postgres-too-many-connections),
[Prisma P1017: server has closed the connection](/articles/prisma-p1017-server-has-closed-the-connection),
[Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[prepared statement already exists](/articles/prepared-statement-already-exists) and
[Prisma Accelerate after its retirement](/articles/prisma-accelerate-pricing-retirement).

Sources: Prisma's [connection pool](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool)
page and [v6 error reference](https://www.prisma.io/docs/orm/v6/reference/error-reference),
and node-postgres's [pool API](https://node-postgres.com/apis/pool),
checked 19 December 2026. Errors reproduced locally with Prisma 6.19.3,
Prisma 7.10.1 with `@prisma/adapter-pg`, and PostgreSQL 16.15.
