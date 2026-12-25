**`CREATE INDEX CONCURRENTLY` builds a PostgreSQL index without blocking
writes to the table, while a plain `CREATE INDEX` blocks every `INSERT`,
`UPDATE` and `DELETE` on that table until the build finishes.** Use it for any
index on a table that takes writes in production. It can't run inside a
transaction block, it waits for older transactions to finish, and if it fails it
leaves an `INVALID` index that you must drop before you try again.

```sql
SET statement_timeout = 0;
CREATE INDEX CONCURRENTLY checkout_customer_id_idx ON checkout (customer_id);
```

Then check that `indisvalid` is `t`:

```sql
SELECT indexrelid::regclass, indisvalid, indisready
FROM pg_index
WHERE indrelid = 'checkout'::regclass;
```

## Find your problem

| What you see                                               | Go to                                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `cannot run inside a transaction block`                    | [Turn off the migration tool's transaction](#it-cant-run-in-a-transaction)     |
| `relation "…_idx" already exists`, or `\d` shows `INVALID` | [Drop the failed index and rebuild](#a-failed-build-leaves-an-invalid-index)   |
| The build seems stuck                                      | [Find the transaction it waits for](#is-the-build-stuck)                       |
| `canceling statement due to lock timeout`                  | [Don't set `lock_timeout` for this statement](#lock_timeout-cancels-the-build) |
| `could not create unique index`                            | [Remove the duplicates first](#unique-indexes)                                 |
| `cannot create index on partitioned table … concurrently`  | [Build it partition by partition](#partitioned-tables)                         |
| It works, but it takes hours                               | [Make the build faster](#how-to-make-the-build-faster)                         |

## CREATE INDEX or CREATE INDEX CONCURRENTLY?

|                         | `CREATE INDEX`               | `CREATE INDEX CONCURRENTLY`                       |
| ----------------------- | ---------------------------- | ------------------------------------------------- |
| Reads during the build  | Work                         | Work                                              |
| Writes during the build | Wait until it finishes       | Work                                              |
| Lock on the table       | `SHARE`                      | `SHARE UPDATE EXCLUSIVE`                          |
| Inside a transaction    | Yes                          | No                                                |
| If it fails             | Nothing is left behind       | An `INVALID` index stays                          |
| Speed                   | Faster, scans the table once | Slower, scans it twice and waits for transactions |
| Partitioned table       | Yes                          | No, only on each partition                        |

Use the plain form for a new or empty table, in a test database, and during a
maintenance window with writes stopped. Use `CONCURRENTLY` for everything else.
Its lock still conflicts with `ALTER TABLE`, `VACUUM` and another concurrent
build on the same table, so build one index per table at a time.

## What we measured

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

## It can't run in a transaction

```text
ERROR:  CREATE INDEX CONCURRENTLY cannot run inside a transaction block
```

Most migration tools wrap each migration in a transaction, so a concurrent
index needs that turned off:

| Tool    | How to build a concurrent index                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Rails   | `add_index :checkout, :customer_id, algorithm: :concurrently` with `disable_ddl_transaction!` in the migration                  |
| Django  | `AddIndexConcurrently` from `django.contrib.postgres.operations`, in a migration with `atomic = False`                          |
| Alembic | `op.create_index(..., postgresql_concurrently=True)` inside `with op.get_context().autocommit_block():`                         |
| Prisma  | Create the migration with `prisma migrate dev --create-only`, then add `CONCURRENTLY` to its SQL. Don't add `BEGIN` or `COMMIT` |
| Drizzle | Not through its migrator. See below                                                                                             |
| Goose   | `-- +goose NO TRANSACTION` at the top of the file                                                                               |

**Prisma** 7.10.1 applied our concurrent index with `migrate deploy`, both alone
in its file and after an `ALTER TABLE` in the same file. Give the index its own
migration anyway: if it fails, only one thing needs repair.

**Drizzle** has `.concurrently()` on its index builder, and `drizzle-kit
generate` writes the right SQL. But its migrator runs everything in one
transaction, so with drizzle-orm 0.45.4 `migrate()` failed with the error above.
`drizzle-kit migrate` 0.31.11 exited with code 1 and showed no reason. What
worked for us:

1. Build the index yourself, with `psql`, before the deploy.
2. Define the index in the schema without `.concurrently()`, and generate the
   migration.
3. Add `IF NOT EXISTS` to the generated `CREATE INDEX`. Production skips it, and
   a fresh database builds it.

Check `indisvalid` between steps 1 and 3, because `IF NOT EXISTS` also skips a
[broken index](#if-not-exists-hides-the-problem).

## A failed build leaves an INVALID index

If the build is cancelled, times out or hits an error, PostgreSQL keeps the
half-built index. We cancelled one with `statement_timeout = 1s`:

```text
ERROR:  canceling statement due to statement timeout
```

`\d checkout` then listed `checkout_amount_idx` as `INVALID`. PostgreSQL ignores
an invalid index for queries, but its docs note it can still slow down writes.
Running the same statement again failed:

```text
ERROR:  relation "checkout_amount_idx" already exists
```

Find every broken index in the database:

```sql
SELECT indexrelid::regclass AS index, indrelid::regclass AS table
FROM pg_index
WHERE NOT indisvalid;
```

An index that's still being built shows up here too, so check
`pg_stat_progress_create_index` first. Then drop the broken one and build again:

```sql
DROP INDEX CONCURRENTLY checkout_amount_idx;
CREATE INDEX CONCURRENTLY checkout_amount_idx ON checkout (amount_cents);
```

`REINDEX INDEX CONCURRENTLY checkout_amount_idx` is the other documented way. It
also rebuilds a healthy index that has grown too large, without blocking writes.

### IF NOT EXISTS hides the problem

The trap: adding `IF NOT EXISTS` to make the migration "safe to rerun" skipped
the build with a notice and left the invalid index in place.

```text
NOTICE:  relation "checkout_amount_idx" already exists, skipping
```

The migration reports success, and queries never use the index. Put a
`DROP INDEX CONCURRENTLY IF EXISTS` before the build, or check `indisvalid` after
it.

## Is the build stuck?

Watch it from a second session:

```sql
SELECT pid, phase, lockers_done, lockers_total,
       round(100.0 * blocks_done / nullif(blocks_total, 0), 1) AS percent
FROM pg_stat_progress_create_index;
```

If `percent` grows, the build is working. The percentage covers the current
phase only, so it starts again at zero. If the phase starts with `waiting for`,
the build waits for someone else's transaction:

| Phase                                   | It waits for                                                |
| --------------------------------------- | ----------------------------------------------------------- |
| `waiting for writers before build`      | Open transactions that wrote to this table                  |
| `waiting for writers before validation` | The same, before the second scan                            |
| `waiting for old snapshots`             | Transactions that may still need the old view, on any table |

In our test, a repeatable-read transaction that had only read a **different**
table held the build in `waiting for old snapshots`. The build finished 11
seconds later, right after that transaction ended. Find the oldest ones:

```sql
SELECT pid, state, now() - xact_start AS age, left(query, 60) AS query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start
LIMIT 5;
```

Long reports, dumps, logical replication setup and sessions left
[idle in transaction](/articles/postgres-idle-in-transaction) are the common
culprits. End one with `SELECT pg_terminate_backend(pid)` if you know what it is.

### lock_timeout cancels the build

Setting a short `lock_timeout` is good advice for `ALTER TABLE`, and bad advice
here. The waits above count as lock waits. With `lock_timeout = '2s'` and one open
transaction that had written to the table, our build failed after 2.03 seconds
and left an invalid index:

```text
ERROR:  canceling statement due to lock timeout
```

Without it, the same build waited for the transaction and finished. A concurrent
build that waits doesn't block writes, so let it wait:

```sql
SET lock_timeout = 0;
SET statement_timeout = 0;
```

## Unique indexes

`CREATE UNIQUE INDEX CONCURRENTLY` works the same way, with one more way to fail:

```text
ERROR:  could not create unique index "users_email_idx"
DETAIL:  Key (email)=(dup@x.co) is duplicated.
```

Look for duplicates before you start, because the failure comes after the long
scan:

```sql
SELECT email, count(*) FROM users GROUP BY email HAVING count(*) > 1;
```

After that failure the invalid index stayed, and the table accepted another
duplicate, so don't count on it to protect you. PostgreSQL's docs warn about the
opposite too: once the second scan starts, other transactions can already get
uniqueness errors, even if the build fails later.

To add a unique or primary key constraint without a long lock, build the index
first and attach it:

```sql
CREATE UNIQUE INDEX CONCURRENTLY users_email_key ON users (email);
ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE USING INDEX users_email_key;
```

## Partitioned tables

The parent table refuses a concurrent build:

```text
ERROR:  cannot create index on partitioned table "events" concurrently
```

Create an empty index on the parent only, build each partition's index
concurrently, and attach them:

```sql
CREATE INDEX events_kind_idx ON ONLY events (kind);

CREATE INDEX CONCURRENTLY events_2026_01_kind_idx ON events_2026_01 (kind);
ALTER INDEX events_kind_idx ATTACH PARTITION events_2026_01_kind_idx;

CREATE INDEX CONCURRENTLY events_2026_02_kind_idx ON events_2026_02 (kind);
ALTER INDEX events_kind_idx ATTACH PARTITION events_2026_02_kind_idx;
```

The parent index stayed invalid in our test until the last partition was
attached, and then turned valid by itself. New partitions get the index
automatically. You can't drop a partitioned index concurrently, and a unique
index has to include the partition key.

## How to make the build faster

- **Raise `maintenance_work_mem` for the session.** On a 1.5-million-row table
  with PostgreSQL 17.12, the same concurrent build took 2.06 s with 1 MB, 1.45 s
  with 64 MB and 1.05 s with 256 MB. Don't set more than the server has free.
- **Let it use more CPUs.** B-tree, GIN and BRIN builds can run in parallel; raise
  `max_parallel_maintenance_workers` if the machine has cores to spare.
- **Index fewer rows.** A partial index, such as `WHERE status = 'open'`, is
  smaller and faster to build.
- **Check the disk first.** The build needs room for the new index and for sort
  files. If the disk fills up, the build fails with `53100` and leaves an invalid
  index, and the whole database is at risk.
- **Pick a quiet hour.** The second scan has to catch up with everything written
  during the first.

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

Sources: PostgreSQL's [CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html),
[progress reporting](https://www.postgresql.org/docs/current/progress-reporting.html)
and [partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html) docs,
Rails's [add_index](https://api.rubyonrails.org/classes/ActiveRecord/ConnectionAdapters/SchemaStatements.html)
and [Migration](https://api.rubyonrails.org/classes/ActiveRecord/Migration.html) API docs,
Django's [PostgreSQL operations](https://docs.djangoproject.com/en/5.2/ref/contrib/postgres/operations/),
Alembic's [autocommit_block](https://alembic.sqlalchemy.org/en/latest/api/runtime.html),
SQLAlchemy's [PostgreSQL dialect](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html)
and Goose's [annotations](https://pressly.github.io/goose/documentation/annotations/).
The timing table and the first errors were reproduced locally with PostgreSQL
16.15 on December 19, 2026; the lock timeout, unique, partition, memory, Prisma
and Drizzle results with PostgreSQL 17.12 on December 25, 2026.

A search index is a common reason to do this. See [how to add search with Postgres](/articles/add-search-to-postgres-without-elasticsearch).
