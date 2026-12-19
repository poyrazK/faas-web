**`ERROR: prepared statement "s0" already exists` (or `"S_1"`, `"_pg3_0"`,
`"__asyncpg_stmt_1__"`) almost always means your app talks to PostgreSQL
through a connection pooler in transaction mode, and two clients prepared a
statement under the same name on one server connection.** Named prepared
statements live on a server connection. A transaction-mode pooler such as
PgBouncer hands each transaction whichever server connection is free, so a
statement one client prepared can show up for another client (`already
exists`) or be missing for the client that prepared it (`does not exist`).

The fix depends on your PgBouncer version:

- **PgBouncer 1.21 or later:** set `max_prepared_statements` above zero
  (1.24 made `200` the default). PgBouncer then tracks protocol-level
  prepared statements and re-prepares them on whichever server connection a
  client gets.
- **Older PgBouncer, or a pooler you don't control:** turn off named
  prepared statements in the driver, using the setting in the table below.

## What we saw

We ran `pgbench` in prepared mode through PgBouncer 1.26.1 in transaction
pooling mode, with 8 clients sharing 2 server connections, against
PostgreSQL 16.15:

| `max_prepared_statements` | Result                                                                      |
| ------------------------- | --------------------------------------------------------------------------- |
| `0` (support off)         | 6 lines of `pgbench: error: ERROR: prepared statement "P_0" already exists` |
| `200`                     | No errors                                                                   |

Two clients prepared `P_0` first, one on each server connection; the other
six got `already exists` when they tried the same name. pgbench still
finished all 400 transactions, because every client prepares the same SQL
under the same name and the statement it found happened to be the right
one. An application whose clients reuse a name for different SQL has no
such luck.

The opposite failure needs only one client. We ran a SQL-level `PREPARE`,
let another session take that server connection, then ran `EXECUTE`:

```text
ERROR:  prepared statement "q" does not exist
```

That happened with `max_prepared_statements` at `0` and at `200`.

## Why `max_prepared_statements` doesn't fix everything

PgBouncer's documentation describes exactly what the setting covers. It
tracks the prepared statements a client sends through the extended query
protocol, gives each unique query an internal name (`PGBOUNCER_123`), and
prepares it on the current server connection before executing if it isn't
there yet. It does not track SQL-level `PREPARE`, `EXECUTE` and
`DEALLOCATE`, which go straight to PostgreSQL. So:

- Driver prepared statements (Prisma, psycopg, asyncpg, pgJDBC, pgx,
  node-postgres named queries) work once the setting is on.
- `PREPARE ... ; EXECUTE ...` written in SQL keeps failing under transaction
  pooling. Send it inside one transaction, or use the driver's prepared
  statements instead.

The value is the number of prepared statements PgBouncer keeps per server
connection, in an LRU cache. Set it above the number of distinct queries
your app prepares often; each cached statement uses memory on the
PostgreSQL server and in PgBouncer.

Check your version first. PgBouncer 1.26.2 fixed CVE-2026-145681, in which
an out-of-memory error while handling a prepared statement could, in
1.21.0 through 1.26.1 with this setting on, free prepared statement data
twice and return a server connection to the pool with the wrong statement
state. Run 1.26.2 or later if you turn it on.

## Driver settings when the pooler can't track statements

Statement names come from each driver's source. Checked 19 December 2026:

| Driver or ORM | Error you see                                            | Setting that avoids named statements                                                                                                          |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Prisma        | `prepared statement "s0" already exists`                 | `?pgbouncer=true` in the URL, only for PgBouncer below 1.21; Prisma recommends leaving it off on 1.21+ with `max_prepared_statements` above 0 |
| psycopg 3     | `prepared statement "_pg3_0" already exists`             | `prepare_threshold=None` on the connection                                                                                                    |
| asyncpg       | `prepared statement "__asyncpg_stmt_1__" already exists` | `statement_cache_size=0`                                                                                                                      |
| pgJDBC        | `prepared statement "S_1" already exists`                | `prepareThreshold=0`                                                                                                                          |
| pgx (Go)      | `prepared statement "stmtcache_…" already exists`        | `default_query_exec_mode=simple_protocol` or `exec` in the connection string                                                                  |
| postgres.js   | A name it generated                                      | `prepare: false`                                                                                                                              |
| node-postgres | Only when you pass `name:` in a query config             | Don't name queries                                                                                                                            |

Turning off prepared statements costs a parse and plan per query, which
matters for very hot queries and rarely otherwise. node-postgres's own
documentation calls named statements a power-user feature that most queries
don't benefit from.

## Other poolers and platforms

Many managed PostgreSQL services put a transaction-mode pooler in front of
the database, and the same rules apply to any of them: driver prepared
statements need the pooler to track them, SQL `PREPARE` needs a direct or
session-mode connection, and session state (`SET`, `LISTEN`, advisory locks)
doesn't carry from one transaction to the next. Check your provider's docs
for its pooler, its version and whether prepared statement support is on.

## On Gregale

Apps get [managed PostgreSQL](/docs/postgres) as `DATABASE_URL`, through a
[connection pooler in transaction mode](/docs/postgres-connection-pooling).
Gregale's pooling guide says your driver's prepared statements work through
it, and the framework guides confirm it for
[sqlx](/docs/deploy-rust) and the [PostgreSQL JDBC driver](/docs/deploy-spring-boot).
node-postgres sends unnamed statements, which work as they are. For
postgres.js, the [Nuxt guide](/docs/deploy-nuxt) sets `prepare: false`, and
for any other client that names its statements, the
[NestJS guide](/docs/deploy-nestjs) says to turn named prepared statements
off. If you see `already exists` on Gregale, use the driver setting from the
table above.

What never works through the pooler is the session state listed earlier:
SQL-level `PREPARE` and `EXECUTE`, `SET` outside a transaction,
`LISTEN`/`NOTIFY`, session advisory locks and temporary tables kept across
transactions. Use `SET LOCAL` and transaction-level advisory locks instead.

When serving code really needs session state, bind a `session` credential
where `gregale postgres capabilities` lists it:

```sh
gregale postgres capabilities
gregale postgres attach orders my-api --access session --env SESSION_DATABASE_URL
```

Each instance then holds its own server connections, up to 42 across every
instance of the app. Migrations get a direct `migration` binding in the
release task, so ORM migration tools that rely on session features work
there.

Related: [current transaction is aborted](/articles/current-transaction-is-aborted),
[Postgres idle in transaction](/articles/postgres-idle-in-transaction),
[Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic) and
[separate migration and app roles](/articles/postgres-separate-migration-role-vs-app-role).

Sources: PgBouncer's [`max_prepared_statements`](https://www.pgbouncer.org/config.html)
reference, [FAQ](https://www.pgbouncer.org/faq.html) and [changelog](https://www.pgbouncer.org/changelog.html),
Prisma's [PgBouncer guide](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/pgbouncer),
psycopg's [prepared statements](https://www.psycopg.org/psycopg3/docs/advanced/prepare.html),
asyncpg's [FAQ](https://magicstack.github.io/asyncpg/current/faq.html),
pgJDBC's [connection parameters](https://jdbc.postgresql.org/documentation/use/),
pgx's [package docs](https://pkg.go.dev/github.com/jackc/pgx/v5) and
node-postgres's [queries](https://node-postgres.com/features/queries) page,
checked 19 December 2026. Errors reproduced locally with PgBouncer 1.26.1,
pgbench and PostgreSQL 16.15.
