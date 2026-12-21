**Prisma's `P1017: Server has closed the connection` means the database
connection Prisma picked from its pool was already dead when a query tried to
use it.** Something between your app and PostgreSQL ended it while it sat in
the pool: the database restarted or failed over, an admin or a timeout
terminated the session, or a load balancer, NAT or proxy dropped the idle TCP
connection. The query that hit the dead connection fails. The pool then opens
a new connection, so the next query usually works.

To find out who closes connections, check the server side first:

```sql
SHOW idle_session_timeout;
SHOW idle_in_transaction_session_timeout;
SELECT pg_postmaster_start_time();  -- a recent time means a restart
```

Then compare how long your pool keeps idle connections with the idle timeout
of every load balancer, NAT gateway or pooler on the path.

## What we saw

We used a pool of one connection so the next query had to reuse the same
connection, then ended that connection from another session with
`pg_terminate_backend()`, as a restart or an admin would. PostgreSQL 16.15,
19 December 2026:

| Client                                  | Query on the terminated connection                                                                 | Next query                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------- |
| Prisma 6.19.3                           | `P1017: Server has closed the connection.`                                                         | Succeeded on a new connection |
| Prisma 7.10.1 with `@prisma/adapter-pg` | `P2039: Database error. Code: 57P01. Message: terminating connection due to administrator command` | Succeeded on a new connection |

Prisma 7 runs queries through a driver adapter by default, so the same event
reaches you as the driver's error, here PostgreSQL's SQLSTATE `57P01`
(`admin_shutdown`) wrapped in `P2039`, not as P1017. Search your logs for both
after an upgrade.

We also sent an `INSERT` on a terminated connection. It failed with the same
error and no row was written: the statement never reached the server. That's
the common case, but not a guarantee. If a connection dies after the server
received a write and before the reply arrives, the client can't tell whether
it committed. Retry writes only when retrying is safe, which the fix section
below covers.

## Common causes

### 1. The database restarted or failed over

A restart, a version upgrade, a maintenance window or a failover to a replica
ends every connection at once. Each idle pooled connection fails on its next
use, so you see a burst of P1017 errors right after the event and then
nothing. `pg_postmaster_start_time()` shows when the server last started.

### 2. A timeout or an admin ended the session

PostgreSQL closes sessions itself when these are set:

- `idle_session_timeout` (PostgreSQL 14 and later) terminates sessions idle
  outside a transaction. The PostgreSQL docs warn against using it with
  connection poolers, which "may not react well to unexpected connection
  closure".
- `idle_in_transaction_session_timeout` terminates sessions left idle inside
  an open transaction. See [Postgres idle in transaction](/articles/postgres-idle-in-transaction).

Admins and scripts end sessions with `pg_terminate_backend()`, for example to
clear locks before a migration. The PostgreSQL server log records each one.

### 3. Something on the network dropped the idle connection

Load balancers and NAT gateways track each TCP connection and forget it after
an idle period. If your pool keeps an idle connection longer than that, the
next query on it fails. Some devices drop the flow silently, so the query can
stall until TCP gives up before the error appears. Checked 19 December 2026:

| Device                                                       | Default idle timeout    | What happens at the timeout                       |
| ------------------------------------------------------------ | ----------------------- | ------------------------------------------------- |
| Prisma 6 pool (`max_idle_connection_lifetime`)               | 300 s                   | Prisma closes the idle connection itself          |
| node-postgres pool, Prisma 7's default (`idleTimeoutMillis`) | 10 s                    | The pool closes the idle connection itself        |
| AWS Network Load Balancer, TCP listener                      | 350 s, configurable     | Connection closed; TLS listeners fixed at 350 s   |
| Azure Load Balancer                                          | 4 minutes, configurable | Flow silently dropped unless TCP reset is enabled |
| Google Cloud NAT, established TCP                            | 1,200 s, configurable   | NAT mapping removed                               |

The risky case is a device whose timeout is shorter than your pool's idle
lifetime. Prisma 6 keeps idle connections for 300 seconds, while Azure Load
Balancer forgets a flow after 4 minutes by default, so a connection idle
between 240 and 300 seconds is dead before Prisma retires it.

### 4. The database sleeps or scales down

Serverless and scale-to-zero databases stop compute when idle. Depending on
the provider, connections are closed when that happens, or an open connection
keeps the database awake. Either way, an app that keeps idle connections for
minutes interacts with the database's idle rules, so check how your provider
handles them.

## Fix it

1. **Retire idle connections before anything else does.** Set the pool's idle
   lifetime below the shortest idle timeout on the path: on Prisma 6, add
   `max_idle_connection_lifetime` (seconds) to the connection URL; on Prisma 7,
   set `idleTimeoutMillis` on the adapter. Prisma 7 also accepts
   `maxLifetimeSeconds` to recycle connections at a fixed age.
2. **Retry reads once.** A read that fails with P1017 (or P2039 with a
   connection error code) can run again; the pool hands out a fresh
   connection.
3. **Make writes idempotent before retrying them.** Give each operation a key
   the database enforces, such as a unique `external_id`, and write with
   `INSERT ... ON CONFLICT (external_id) DO NOTHING`. A retried write then
   can't create a duplicate. See [duplicate key violates unique constraint](/articles/postgres-duplicate-key-violates-unique-constraint).
4. **Fix the server-side cause** if timeouts or restarts are more frequent
   than you expect: raise or remove `idle_session_timeout`, or schedule
   maintenance outside peak hours.

## On Gregale

Gregale's [managed PostgreSQL](/docs/postgres) suspends compute when the
database is idle and starts it again on the next connection. An app that
holds pool connections keeps a database awake, so
[Why is my database awake](/docs/postgres-why-awake) recommends closing idle
pool connections or setting the pool's idle timeout below the database's
suspend timeout. With node-postgres:

```ts
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
});
```

When idle connections close on your side, the pool opens a new one on
the next request, and that connection starts a suspended database. The first
query after idle then waits for the database to start; turning on
`gregale postgres app-wake set orders on` starts the database while the app
wakes, so the two overlap. Changing the suspend timeout with
`gregale postgres suspend-timeout set orders 5m` takes effect the next time
the database suspends, without dropping connections. See
[scale-to-zero settings](/docs/postgres-scale-to-zero) and
[troubleshooting](/docs/postgres-troubleshooting).

Related: [Prisma P2024 connection pool timeout](/articles/prisma-p2024-connection-pool-timeout),
[slow first query after idle](/articles/postgres-slow-first-query-after-idle),
[Postgres idle in transaction](/articles/postgres-idle-in-transaction) and
[prepared statement already exists](/articles/prepared-statement-already-exists).

Sources: Prisma's [v6 error reference](https://www.prisma.io/docs/orm/v6/reference/error-reference)
and [connection pool](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool)
page, PostgreSQL's [client connection defaults](https://www.postgresql.org/docs/current/runtime-config-client.html),
AWS's [Network Load Balancer idle timeout](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/update-idle-timeout.html),
Microsoft's [Load Balancer TCP reset and idle timeout](https://learn.microsoft.com/en-us/azure/load-balancer/load-balancer-tcp-reset)
and Google Cloud's [NAT timeouts](https://cloud.google.com/nat/docs/tune-nat-configuration),
checked 19 December 2026. Errors reproduced locally with Prisma 6.19.3,
Prisma 7.10.1 with `@prisma/adapter-pg`, and PostgreSQL 16.15.
