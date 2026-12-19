**A PostgreSQL session that is `idle in transaction` has opened a
transaction, run at least one statement, and is now waiting for the client
to send the next one.** Nothing runs, but the transaction stays open: it
holds every lock its statements took, keeps a connection busy, and stops
`VACUUM` from removing rows that changed after it began. A few seconds of
this is normal between statements. Minutes or hours means the application
opened a transaction and forgot it, usually while it waits on something
slow outside the database.

Find the sessions, how long they've been open and what they ran last:

```sql
SELECT pid, usename, application_name, client_addr, state,
       now() - xact_start   AS xact_age,
       now() - state_change AS idle_for,
       left(query, 60)      AS last_query
FROM pg_stat_activity
WHERE state LIKE 'idle in transaction%'
ORDER BY xact_start;
```

`query` is the last statement the session ran, not something it's still
running. `idle in transaction (aborted)` means a statement in that
transaction failed and the client hasn't rolled back yet; see
[current transaction is aborted](/articles/current-transaction-is-aborted).

## What it does to other sessions

We opened a transaction in one `psql` session on PostgreSQL 16.15, updated
a row, then left the session waiting. A second session tried to update the
same row with a 3-second `lock_timeout`:

```text
  pid  |        state        | wait   | xact_age | last_query
-------+---------------------+--------+----------+----------------------------------
 44629 | idle in transaction | Client | 00:00:02 | update accounts set balance = ...
 44674 | active              | Lock   | 00:00:01 | update accounts set balance = ...
```

`pg_blocking_pids(44674)` returned `{44629}`: the idle session was blocking
the active one. After three seconds the second session failed with
`canceling statement due to lock timeout`. Without a lock timeout it would
have waited until the first transaction ended, and every request needing
that row would have queued behind it.

Find who blocks whom:

```sql
SELECT pid, pg_blocking_pids(pid) AS blocked_by, left(query, 60)
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) > 0;
```

## Common causes

### 1. Slow work inside a transaction

The classic case: the code starts a transaction, reads or updates a row,
then calls a payment API, sends an email or waits on a queue before
committing. The database waits as long as the HTTP call does. Move the
external call outside the transaction, or split the work into two short
transactions.

### 2. An error path that never ends the transaction

An exception between `BEGIN` and `COMMIT` that is caught higher up, with the
connection returned to the pool still in its transaction, leaves the session
idle in transaction indefinitely. Use your driver's transaction block
(`with conn.transaction():` in psycopg, `BEGIN`/`COMMIT`/`ROLLBACK` in a
`try`/`finally` in node-postgres) so every path ends it.

### 3. Autocommit off by default

Some drivers open a transaction implicitly on the first statement. Python's
DB-API drivers do this unless you turn autocommit on, so a script that
runs one `SELECT` and then sleeps is idle in transaction. Turn autocommit on
for read-only work, or commit after it.

### 4. A person in a SQL console

A `BEGIN` typed into `psql` or a GUI client that someone forgot about holds
its locks until they come back. Database GUIs with manual-commit mode are a
common source on shared databases.

## Put a limit on it

PostgreSQL can end these sessions for you. Checked 19 December 2026 against
the PostgreSQL documentation:

| Setting                               | What it ends                                                         | Available since        |
| ------------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| `idle_in_transaction_session_timeout` | A session idle inside an open transaction for longer than this       | PostgreSQL 9.6         |
| `idle_session_timeout`                | A session idle outside any transaction                               | PostgreSQL 14          |
| `transaction_timeout`                 | A session whose transaction has lasted longer than this, idle or not | PostgreSQL 17          |
| `statement_timeout`                   | A single statement that runs too long                                | All supported versions |
| `lock_timeout`                        | A statement that waits on a lock too long                            | All supported versions |

With `idle_in_transaction_session_timeout` set to 2 seconds, our idle
session was closed by the server:

```text
FATAL:  terminating connection due to idle-in-transaction timeout
```

The setting doesn't have to be global. It's a per-session setting, so you
can set it for one role (`ALTER ROLE app SET idle_in_transaction_session_timeout
= '30s'`), one connection, or one transaction. `SET LOCAL` inside the
transaction worked in our test and ended the session in the same way. On
PostgreSQL 16, `SHOW transaction_timeout` failed with `unrecognized
configuration parameter`, as expected for a setting added in 17.

The timeout ends the whole connection, not just the transaction, so the
application sees a connection error on its next query. Pools and drivers
generally discard the broken connection and open a new one; check that
yours does before you turn the timeout on in production.

## On Gregale

Apps reach [managed PostgreSQL](/docs/postgres) through a
[connection pooler in transaction mode](/docs/postgres-connection-pooling).
Each server connection belongs to a client only for the length of a
transaction, so a transaction left idle keeps one of a few shared server
connections busy for everyone. Keep transactions short, and set timeouts per
transaction with `SET LOCAL`, which stays on the server connection that runs
your query:

```python
with conn.transaction():
    conn.execute("SET LOCAL idle_in_transaction_session_timeout = '10s'")
    conn.execute("SET LOCAL statement_timeout = '2s'")
    ...
```

A plain `SET` outside a transaction doesn't carry over to the next
transaction through the pooler.

When requests start waiting on the database, the incident report samples a
running primary that Gregale hosts natively and groups lock waiters by the
session blocking them:

```sh
gregale postgres incident get orders --app checkout --env production --lock-details --json
```

`live_pressure` reports the database's lock waiters, idle transactions and
the oldest idle-in-transaction age. `lock_details` lists the blocking PIDs,
the waiters behind each one and, when available, the blocker's state, the
age of its transaction and its `application_name`, so a forgotten
transaction points straight at the app that opened it. See
[triage a PostgreSQL incident](/docs/postgres-incident-triage).

Related: [current transaction is aborted](/articles/current-transaction-is-aborted),
[prepared statement already exists](/articles/prepared-statement-already-exists),
[Postgres slow first query after idle](/articles/postgres-slow-first-query-after-idle) and
[distributed lock without Redis](/articles/distributed-lock-without-redis-exclusive-operations).

Sources: PostgreSQL's [client connection defaults](https://www.postgresql.org/docs/current/runtime-config-client.html),
[`pg_stat_activity`](https://www.postgresql.org/docs/current/monitoring-stats.html)
and [system information functions](https://www.postgresql.org/docs/current/functions-info.html)
documentation, checked 19 December 2026. Output reproduced locally with
PostgreSQL 16.15.
