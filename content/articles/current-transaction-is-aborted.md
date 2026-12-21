**`ERROR: current transaction is aborted, commands ignored until end of
transaction block` means an earlier statement in the same transaction
failed, and PostgreSQL now refuses everything except ending the
transaction.** It is never the real error. Scroll up, or check the log,
for the first error in that transaction: a duplicate key, a type mismatch,
a timeout. Fix that, and make the code roll back (or use a savepoint) when a
statement fails.

We reproduced it in `psql` against PostgreSQL 16.15:

```text
BEGIN
ERROR:  duplicate key value violates unique constraint "accounts_pkey"
DETAIL:  Key (id)=(1) already exists.
ERROR:  current transaction is aborted, commands ignored until end of transaction block
ROLLBACK
```

The `INSERT` failed on a duplicate key. The next `SELECT` got the aborted
error. The `COMMIT` that followed didn't commit anything: PostgreSQL
answered `ROLLBACK`. The SQLSTATE of the aborted error is `25P02`
(`in_failed_sql_transaction`), and the first error had its own code
(`23505` here).

## Why PostgreSQL behaves this way

A transaction is all or nothing. Once one statement fails, PostgreSQL can't
know which of the transaction's earlier changes your code still wants, so it
marks the whole transaction failed and ignores further commands until you
send `ROLLBACK` (or `COMMIT`, which then rolls back). Some other databases
keep going after a failed statement; PostgreSQL doesn't, which is why code
ported from them runs into this.

While the client sits in that state, `pg_stat_activity` shows the session as
`idle in transaction (aborted)`. It holds a connection, and any row locks
taken before the error, until the client ends the transaction.

## Find the first error

The aborted error is a symptom, so the fix is to find what failed before it:

- **Read the server log.** PostgreSQL logs each error with its statement.
  The first `ERROR` for that backend before the `25P02` lines is the cause.
- **Log the exception your code swallowed.** A `try`/`except` or `.catch()`
  that ignores a database error and keeps using the same connection is the
  usual way this happens in applications.
- **Turn on verbose errors in `psql`** with `\set VERBOSITY verbose` to see
  the SQLSTATE of each error.

## Fix the code

### Roll back when a statement fails

Every path that can raise inside a transaction must end it. Context managers
do this for you:

```python
# psycopg 3: the block rolls back if anything inside raises
with conn.transaction():
    conn.execute("insert into accounts values (%s, %s)", (1, 10))
```

```js
// node-postgres
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('INSERT INTO accounts VALUES ($1, $2)', [1, 10]);
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```

Releasing a client to the pool without `ROLLBACK` after an error hands the
aborted transaction to whatever code borrows that connection next, which
then fails on its first query for no reason it can see.

### Use a savepoint for an expected failure

If one statement may fail and the rest of the transaction should continue,
wrap it in a savepoint:

```sql
BEGIN;
SAVEPOINT before_insert;
INSERT INTO accounts VALUES (1, 10);     -- fails: duplicate key
ROLLBACK TO SAVEPOINT before_insert;     -- the transaction is usable again
SELECT count(*) FROM accounts;           -- works
COMMIT;                                  -- commits everything outside the failed part
```

In our run the `SELECT` returned `2` and `COMMIT` committed. Django's nested
`transaction.atomic()` blocks and SQLAlchemy's `begin_nested()` create
savepoints like this.

For the common duplicate-key case, `INSERT ... ON CONFLICT DO NOTHING` (or
`DO UPDATE`) avoids the error entirely, with no savepoint.

### In psql scripts

`psql -v ON_ERROR_ROLLBACK=on` sets a savepoint before each statement inside
a transaction and rolls back to it on error. In our run, the duplicate
`INSERT` failed and the following `SELECT` and `COMMIT` still worked. It's
useful at an interactive prompt; for migrations, stop on the first error
with `-v ON_ERROR_STOP=1` instead.

## What each framework shows

Libraries wrap the same `25P02` in their own exception. Checked 19 December
2026:

| Library                | What you see after the first error                                                                                                         | What to do                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| psql                   | `current transaction is aborted, commands ignored until end of transaction block`                                                          | `ROLLBACK`, or `ON_ERROR_ROLLBACK`                                        |
| psycopg                | `psycopg.errors.InFailedSqlTransaction`                                                                                                    | `conn.rollback()`, or `with conn.transaction()`                           |
| node-postgres          | An error with `code: '25P02'`                                                                                                              | `ROLLBACK` before `client.release()`                                      |
| Django                 | `TransactionManagementError: An error occurred in the current transaction. You can't execute queries until the end of the 'atomic' block.` | Catch the error outside the `atomic()` block, or nest an inner `atomic()` |
| SQLAlchemy             | `This Session's transaction has been rolled back due to a previous exception during flush`                                                 | `session.rollback()` before reusing the session                           |
| pgJDBC, pgx and others | The server message with SQLSTATE `25P02`                                                                                                   | Roll back the transaction                                                 |

## On Gregale

Apps on Gregale connect to [managed PostgreSQL](/docs/postgres) through a
[connection pooler in transaction mode](/docs/postgres-connection-pooling):
a server connection belongs to your client for one transaction, then goes
back to the pool. A client that leaves a transaction aborted and never rolls
back keeps that server connection, so other instances wait for a free one.
Always end failed transactions, and keep each instance's pool small:
Gregale's guidance is to set the pool's maximum to the instance's
concurrency.

When the database seems stuck, the incident report can sample a running
primary that Gregale hosts natively and show how many transactions are
sitting idle and how old the oldest is:

```sh
gregale postgres incident get orders --app checkout --env production --live-pressure --json
```

`live_pressure` includes the database's lock waiters, idle transactions and
the oldest idle-in-transaction age. See
[triage a PostgreSQL incident](/docs/postgres-incident-triage).

Related: [Postgres idle in transaction](/articles/postgres-idle-in-transaction),
[prepared statement already exists](/articles/prepared-statement-already-exists),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl) and
[roll back code and database together](/articles/rollback-code-and-database).

Sources: PostgreSQL's [error codes](https://www.postgresql.org/docs/current/errcodes-appendix.html),
[`pg_stat_activity` states](https://www.postgresql.org/docs/current/monitoring-stats.html),
[`SAVEPOINT`](https://www.postgresql.org/docs/current/sql-savepoint.html) and
[psql](https://www.postgresql.org/docs/current/app-psql.html) documentation,
psycopg's [errors reference](https://www.psycopg.org/psycopg3/docs/api/errors.html),
Django's [`validate_no_broken_transaction`](https://github.com/django/django/blob/main/django/db/backends/base/base.py)
and SQLAlchemy's [error reference](https://docs.sqlalchemy.org/en/20/errors.html),
checked 19 December 2026. Output reproduced locally with PostgreSQL 16.15.
