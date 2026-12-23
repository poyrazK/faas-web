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
  prepared statements in the driver, using the setting in the
  [tables below](#driver-settings-when-the-pooler-cant-track-statements).

Whichever you choose, run [PgBouncer 1.26.2 or later](#update-pgbouncer-to-1262-first).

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

## Update PgBouncer to 1.26.2 first

PgBouncer 1.26.2, released 15 December 2026, fixed ten security bugs. Two
matter here:

- **CVE-2026-145683** affects every earlier version in transaction or
  statement pooling mode, whatever `max_prepared_statements` is. PgBouncer
  could release a server connection while a client was still sending it a
  large packet, and the rest of the packet went to another server
  connection. A client with one valid login could use this to run SQL as
  another user, in another database.
- **CVE-2026-145681** affects 1.21.0 through 1.26.1 with
  `max_prepared_statements` on. An out-of-memory error while handling a
  prepared statement could free its data twice and return a server
  connection to the pool with the wrong statement state.

Run `SHOW VERSION;` in the PgBouncer admin console to see what you have.

## Driver settings when the pooler can't track statements

Every fix below, except pgx's `simple_protocol`, is tested against a real
PgBouncer in
[gregale-dev/pgbouncer-prepared-statements](https://github.com/gregale-dev/pgbouncer-prepared-statements),
an open source test suite that also reproduces each error. It runs every
week, so a driver release that changes its behavior shows up there.

| Driver        | Error you see                                                                             | Setting that avoids named statements                                         |
| ------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| psycopg 3     | `prepared statement "_pg3_0" already exists`, after 5 runs of a query                     | `prepare_threshold=None` on the connection                                   |
| asyncpg       | `prepared statement "__asyncpg_stmt_1__" already exists`                                  | `statement_cache_size=0`                                                     |
| pgJDBC        | `prepared statement "S_1" already exists`, after 5 runs of a query                        | `prepareThreshold=0` in the JDBC URL                                         |
| pgx (Go)      | `prepared statement "stmtcache_…" does not exist`                                         | `default_query_exec_mode=exec` or `simple_protocol` in the connection string |
| postgres.js   | A name it generated, only inside `sql.begin()`                                            | `prepare: false`                                                             |
| node-postgres | Only when you pass `name:` in a query config                                              | Don't name queries                                                           |
| Npgsql (.NET) | `prepared statement "_auto0" already exists`, only with `Max Auto Prepare` or `Prepare()` | Leave `Max Auto Prepare` at 0, its default                                   |

An ORM fails the way the driver under it does, but the setting goes
somewhere else:

| ORM                                | Fails by default?                             | Setting that avoids named statements                                                                                                          |
| ---------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Prisma 7 with `@prisma/adapter-pg` | No                                            | None needed                                                                                                                                   |
| Prisma 6                           | Yes, `prepared statement "s0" already exists` | `?pgbouncer=true` in the URL, only for PgBouncer below 1.21; Prisma recommends leaving it off on 1.21+ with `max_prepared_statements` above 0 |
| Drizzle                            | Only with `.prepare("name")`                  | Leave that call out, or `prepare: false` on the postgres.js client                                                                            |
| SQLAlchemy with asyncpg            | Yes                                           | `connect_args={"statement_cache_size": 0}`                                                                                                    |
| SQLAlchemy with psycopg 3          | Yes, after 5 runs of a query                  | `connect_args={"prepare_threshold": None}`                                                                                                    |
| Rails (Active Record)              | Yes, `prepared statement "a1" does not exist` | `prepared_statements: false` in `database.yml`                                                                                                |
| Django                             | Only `.iterator()`                            | `DISABLE_SERVER_SIDE_CURSORS`, [explained below](#django-iterator-fails-even-with-the-setting-on)                                             |

Turning off prepared statements costs a parse and plan per query, which
matters for very hot queries and rarely otherwise. node-postgres's own
documentation calls named statements a power-user feature that most queries
don't benefit from.

## Django: `.iterator()` fails even with the setting on

Django turns psycopg's prepared statements off, so ordinary queries work
behind PgBouncer. `QuerySet.iterator()` doesn't. It opens a server-side
cursor, which also belongs to one server connection:

```text
cursor "_django_curs_6187233280_sync_1" does not exist
```

`max_prepared_statements` doesn't track cursors, so in our tests this failed
at `0` and at `200`. Turn server-side cursors off behind any
transaction-mode pooler:

```python
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
```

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
The pooler prepares your driver's statements on whichever server connection
runs them, so keep your driver's defaults. The settings in the tables above
also work, and you don't have to remove them when you move an app here.

What never works through the pooler is the session state listed earlier:
SQL-level `PREPARE` and `EXECUTE`, `SET` outside a transaction,
`LISTEN`/`NOTIFY`, session advisory locks, and cursors and temporary tables
kept across transactions. Use `SET LOCAL` and transaction-level advisory
locks instead, and set `DISABLE_SERVER_SIDE_CURSORS` in Django.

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
checked 19 December 2026, and the PgBouncer changelog again on
22 December 2026. The pgbench errors were reproduced locally with PgBouncer
1.26.1 and PostgreSQL 16.15. The driver and ORM results come from the
[test suite](https://github.com/gregale-dev/pgbouncer-prepared-statements#results),
run with PostgreSQL 17.
