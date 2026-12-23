**`CREATE INDEX CONCURRENTLY` builds a PostgreSQL index without blocking
writes to the table, while a plain `CREATE INDEX` blocks every `INSERT`,
`UPDATE` and `DELETE` on that table until the build finishes.** Use it for
any index on a table that takes writes in production. It comes with three
rules: it can't run inside a transaction block, it waits for older
transactions to finish, and if it fails it leaves an `INVALID` index behind
that you must drop before you try again.

```sql
CREATE INDEX CONCURRENTLY checkout_customer_id_idx ON checkout (customer_id);
```

Check that the result is valid:

```sql
SELECT indexrelid::regclass, indisvalid, indisready
FROM pg_index
WHERE indrelid = 'checkout'::regclass;
```

## What we saw

We built indexes on a 3-million-row `checkout` table while a client inserted
one row every 50 ms, on PostgreSQL 16.15 on 19 December 2026:

| Build                                           | Build time | Slowest insert during the build |
| ----------------------------------------------- | ---------- | ------------------------------- |
| `CREATE INDEX` on a text column, run 1          | 6.7 s      | 6,575 ms                        |
| `CREATE INDEX` on a text column, run 2          | 10.5 s     | 10,415 ms                       |
| `CREATE INDEX CONCURRENTLY`, same column, run 1 | 7.3 s      | 264 ms                          |
| `CREATE INDEX CONCURRENTLY`, same column, run 2 | 7.5 s      | 472 ms                          |
| `CREATE INDEX` on `customer_id`                 | 1.2 s      | 2,605 ms                        |
| `CREATE INDEX CONCURRENTLY` on `customer_id`    | 2.1 s      | 165 ms                          |

The typical insert took 24–31 ms in every run. With a plain `CREATE INDEX`,
the slowest insert waited about as long as the whole build: writes queued
behind the index's lock. The concurrent build took longer and never held
writes for more than a fraction of a second.

## Errors and traps

### It can't run in a transaction

```text
ERROR:  CREATE INDEX CONCURRENTLY cannot run inside a transaction block
```

Most migration tools wrap each migration in a transaction, so a concurrent
index needs that turned off for its migration. Checked 19 December 2026:

| Tool          | How to build a concurrent index                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| Rails         | `add_index :checkout, :customer_id, algorithm: :concurrently` with `disable_ddl_transaction!` in the migration |
| Django        | `AddIndexConcurrently` from `django.contrib.postgres.operations`, in a migration with `atomic = False`         |
| Alembic       | `op.create_index(..., postgresql_concurrently=True)` inside `with op.get_context().autocommit_block():`        |
| Raw SQL tools | Put the statement in its own migration that the tool runs outside a transaction                                |

### A failed build leaves an INVALID index

If the build is cancelled, times out or hits an error, PostgreSQL keeps the
half-built index. We cancelled one with `statement_timeout = 1s`:

```text
ERROR:  canceling statement due to statement timeout
```

`\d checkout` then listed `checkout_amount_idx` as `INVALID`, with
`indisvalid = f`. PostgreSQL ignores an invalid index for queries, but its
docs note it can still add overhead to writes. A concurrent unique index also
starts rejecting duplicates from other transactions before the build ends,
even in builds that eventually fail. Running the same statement again failed:

```text
ERROR:  relation "checkout_amount_idx" already exists
```

### IF NOT EXISTS hides the problem

The trap: adding `IF NOT EXISTS` to make the migration "safe to rerun"
skipped the build with a notice and left the invalid index in place.

```text
NOTICE:  relation "checkout_amount_idx" already exists, skipping
```

The migration reports success, and queries never use the index. Drop it
concurrently and build again:

```sql
DROP INDEX CONCURRENTLY checkout_amount_idx;
CREATE INDEX CONCURRENTLY checkout_amount_idx ON checkout (amount_cents);
```

That gave `indisvalid = t` in our run. `REINDEX INDEX CONCURRENTLY` is the
other documented way to rebuild an invalid index.

## Common causes of a slow or stuck build

### 1. An old transaction holds a snapshot

A concurrent build waits for every transaction that might still see the
table's old state, including transactions on other tables. In our test, a
repeatable-read transaction that had only read a different table made the
build wait in phase `waiting for old snapshots` with wait event
`Lock/virtualxid`. The build finished 11 seconds later, right after that
transaction ended. Watch the phase while it runs:

```sql
SELECT pid, phase, blocks_done, blocks_total
FROM pg_stat_progress_create_index;
```

Look for old transactions in `pg_stat_activity` and end the one holding it
up. Sessions left [idle in transaction](/articles/postgres-idle-in-transaction)
are common culprits.

### 2. The table is busy

A concurrent build scans the table twice and waits between phases, so it
does more work than a plain build: 2.1 s instead of 1.2 s on `customer_id`
in our run. Heavy write traffic adds more. That's the price of not blocking
writes.

### 3. A timeout cut it short

`statement_timeout`, a migration tool's timeout or a deploy step with a time
limit can stop a long build and leave an invalid index. Set
`SET statement_timeout = 0` for the migration session if your tool allows,
and check `indisvalid` after any interrupted run.

## On Gregale

Run index builds as a release command with Gregale's `migration` database
credential. The release task runs once per deploy, before the new version
serves. The [migration login connects directly](/docs/postgres-migrations),
not through the pooler, so session settings like `statement_timeout` work.

```sh
gregale postgres attach orders my-api --access migration --env MIGRATION_DATABASE_URL
```

A release command that fails or times out fails the deploy and leaves the
previous version serving. If it ended without an exit code, Gregale can't
tell what it changed, and the next release fails with
`release_outcome_uncertain` before its own command runs. For an index build,
checking the database means the `indisvalid` query above. Once the index is
valid, or dropped, record what you found:

```sh
gregale postgres doctor orders --app my-api
gregale release resolve v41 --app my-api --note "dropped invalid checkout_amount_idx"
```

See [fix a failed release command](/docs/release-command-failures). To time a
build on production-sized data first, run it on a [branch](/docs/postgres-branches).

Related: [test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl),
[rename a Postgres column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy),
[Alembic multiple heads](/articles/alembic-multiple-heads) and
[separate migration and app roles](/articles/postgres-separate-migration-role-vs-app-role).

Sources: PostgreSQL's [CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
and [progress reporting](https://www.postgresql.org/docs/current/progress-reporting.html),
Rails's [add_index](https://api.rubyonrails.org/classes/ActiveRecord/ConnectionAdapters/SchemaStatements.html)
and [Migration](https://api.rubyonrails.org/classes/ActiveRecord/Migration.html) API docs,
Django's [PostgreSQL operations](https://docs.djangoproject.com/en/5.2/ref/contrib/postgres/operations/),
Alembic's [autocommit_block](https://alembic.sqlalchemy.org/en/latest/api/runtime.html)
and SQLAlchemy's [PostgreSQL dialect](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html),
checked 19 December 2026. Timings and errors reproduced locally with
PostgreSQL 16.15.

A search index is a common reason to do this. See [how to add search with Postgres](/articles/add-search-to-postgres-without-elasticsearch).
