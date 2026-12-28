**`ERROR: canceling statement due to statement timeout` (SQLSTATE `57014`)
means a query ran longer than the `statement_timeout` in effect for that
session, so PostgreSQL stopped it.** Set the timeout per role, so web
requests get a short one and batch jobs a long one, and raise it for a
single slow step with `SET LOCAL` inside that step's transaction. Avoid a
plain `SET statement_timeout` in app code: on a pooled connection it stays
behind for whichever request uses the connection next.

```sql
-- per role: short for the web app, none for batch jobs
ALTER ROLE web SET statement_timeout = '2s';
ALTER ROLE batch SET statement_timeout = 0;

-- one slow step: the setting ends with the transaction
BEGIN;
SET LOCAL statement_timeout = '10s';
SELECT refresh_monthly_report();
COMMIT;
```

Check what a session is using:

```sql
SHOW statement_timeout;
```

## What we saw

On PostgreSQL 16.15, 19 December 2026, a `web` role with a 2-second timeout
ran `SELECT pg_sleep(3)`:

```text
ERROR:  canceling statement due to statement timeout
```

The `batch` role, with the timeout at 0 (off), ran the same query to the
end. Inside a transaction, the timeout aborts the whole transaction, and
every later statement fails until a `ROLLBACK`:

```text
ERROR:  current transaction is aborted, commands ignored until end of transaction block
```

`SET LOCAL statement_timeout = '10s'` let one 3-second step finish; after
`COMMIT`, `SHOW statement_timeout` was back to `2s`.

Then the trap. In a node-postgres pool with one connection, request A ran a
session-level `SET statement_timeout = '1s'` and released the connection.
Request B got the same connection and ran a 2-second query:

```text
B: 57014 canceling statement due to statement timeout
B sees statement_timeout = 1s
```

Through PgBouncer 1.26.1 in transaction mode with a pool size of 1, the
same thing happened across two separate clients: client A's `SET` outside a
transaction stayed on the server connection, and client B's query was
cancelled after 1 second. B never set anything.

## Common causes

### 1. The timeout fits web requests, not this job

A 2- to 30-second timeout protects a web app from runaway queries, but a
report, a backfill or an index build run as the same role hits it too. Give
batch work its own role with its own timeout, or raise it with `SET LOCAL`
for that transaction only.

### 2. The query got slower

A query that used to take 200 ms and now times out usually lost an index,
gained rows, or waits on a lock. Run `EXPLAIN (ANALYZE, BUFFERS)` on it
with the timeout raised. If it spends its time waiting on a lock, set
`lock_timeout` too: a lock wait counts toward `statement_timeout`, and
`lock_timeout` lets you fail on waits separately (`55P03`).

### 3. Another request's SET leaked onto the connection

Any session-level `SET` stays on the server connection until it's reset or
closed. Client-side pools hand that connection to the next request, and a
transaction-mode pooler hands it to the next client. Use `SET LOCAL` inside
a transaction, or set the value per role or per database with
`ALTER ROLE … SET` and `ALTER DATABASE … SET`, which apply when a session
starts.

### 4. A migration tool or driver sets its own timeout

Some tools apply their own statement or query timeout on top of the
database's. If the error appears only in deploys, look at the migration
tool's settings and the deploy step's time limit as well.

## Where to set it

Checked 19 December 2026:

| Where                         | Scope                         | Survives a pooler?       |
| ----------------------------- | ----------------------------- | ------------------------ |
| `postgresql.conf`             | Whole server                  | Yes                      |
| `ALTER DATABASE … SET`        | New sessions on that database | Yes                      |
| `ALTER ROLE … SET`            | New sessions of that role     | Yes                      |
| `SET statement_timeout`       | Rest of the session           | Leaks to the next client |
| `SET LOCAL statement_timeout` | Current transaction           | Yes                      |

PostgreSQL's docs advise against setting `statement_timeout` in
`postgresql.conf`, because it would affect every session.

## On Gregale

A managed database's `read_write` URL goes through a
[transaction-mode pooler](/docs/postgres-connection-pooling), so Gregale's
docs list `SET` outside a transaction among the things that break, and
`SET LOCAL` inside a transaction as the replacement:

```python
with conn.transaction():
    conn.execute("SET LOCAL statement_timeout = '2s'")
    conn.execute("SELECT ...")
```

Long-running work like index builds belongs in the release command, which
gets the `migration` login. That login
[connects directly](/docs/postgres-migrations), not through the pooler, so
session settings work there.

After a deploy, a promotion comparison counts retained cancelled-query
errors (`57014`) before and after the change; the count includes statement
and lock timeouts. Collection is opt-in and bounded. See
[query regressions](/docs/postgres-query-regressions).

Related: [deadlock detected](/articles/postgres-deadlock-detected),
[idle in transaction](/articles/postgres-idle-in-transaction),
[per-route request timeouts](/articles/504-gateway-timeout#give-each-route-its-own-limit) and
[504 gateway timeout](/articles/504-gateway-timeout).

Sources: PostgreSQL's [client connection defaults](https://www.postgresql.org/docs/current/runtime-config-client.html)
(`statement_timeout`, `lock_timeout`), [SET](https://www.postgresql.org/docs/current/sql-set.html)
and [ALTER ROLE](https://www.postgresql.org/docs/current/sql-alterrole.html)
docs, and PgBouncer's [features](https://www.pgbouncer.org/features.html)
and [configuration](https://www.pgbouncer.org/config.html) pages, checked
19 December 2026. Errors reproduced locally with PostgreSQL 16.15,
node-postgres 8 and PgBouncer 1.26.1.
