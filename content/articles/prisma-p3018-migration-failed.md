**Prisma's `P3018: A migration failed to apply` means one of your
migration's SQL statements failed in the database, and Prisma recorded the
migration as failed. Until you resolve it, every later `prisma migrate
deploy` stops with `P3009`.** The fix has three steps: find out what the
failed migration actually changed, make the database match either "not
applied" or "fully applied", then tell Prisma which one with
`prisma migrate resolve --rolled-back` or `--applied`. On PostgreSQL, a
migration without its own `BEGIN`/`COMMIT` usually rolled back completely,
which makes the first case the common one.

```sh
npx prisma migrate status
# fix the data or schema, then one of:
npx prisma migrate resolve --rolled-back 20261219010000_add_unique_email
npx prisma migrate resolve --applied 20261219010000_add_unique_email
npx prisma migrate deploy
```

## What we saw

Prisma 6.19.3 and PostgreSQL 16.15, 19 December 2026. The table already
held a duplicate email, and the new migration added a column, then a
unique index:

```sql
ALTER TABLE "User" ADD COLUMN "name" TEXT;
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
```

`prisma migrate deploy`:

```text
Applying migration `20261219010000_add_unique_email`
Error: P3018

A migration failed to apply. New migrations cannot be applied before the error is recovered from.

Migration name: 20261219010000_add_unique_email

Database error code: 23505

Database error:
ERROR: could not create unique index "User_email_key"
DETAIL: Key (email)=(a@example.com) is duplicated.
```

The `name` column wasn't there afterwards. PostgreSQL runs a script of
several statements sent in one go as a single implicit transaction, so the
failed index took the `ALTER TABLE` down with it. `_prisma_migrations`
recorded the attempt as unfinished with zero applied steps:

```text
         migration_name          | finished | rolled_back | applied_steps_count
---------------------------------+----------+-------------+---------------------
 20261219000000_init             | t        | f           |                   1
 20261219010000_add_unique_email | f        | f           |                   0
```

Deploying again didn't retry it:

```text
Error: P3009

migrate found failed migrations in the target database, new migrations will not be applied.
The `20261219010000_add_unique_email` migration started at 2026-12-19 20:50:13.582662 UTC failed
```

`prisma migrate status` named the two ways out: `resolve --rolled-back` if
you undid the changes, `resolve --applied` if you finished them by hand.
Here nothing had been applied, so after removing the duplicate row:

```text
Migration 20261219010000_add_unique_email marked as rolled back.
Applying migration `20261219010000_add_unique_email`
All migrations have been successfully applied.
```

The history kept both attempts: one row `rolled_back = t`, then a new row
`finished = t`.

## When the migration half-applied

Two variants behaved differently.

**`CREATE INDEX CONCURRENTLY` in a migration.** It failed with
`Database error code: 25001`,
`ERROR: CREATE INDEX CONCURRENTLY cannot run inside a transaction block`,
because Prisma sent the script as one transaction. After
`resolve --rolled-back` it failed the same way on every deploy. A
concurrent index needs its own migration file containing only that
statement, or a manual build followed by `resolve --applied`.

**A migration with its own `BEGIN`/`COMMIT`.** We wrapped the
`ALTER TABLE` in `BEGIN; … COMMIT;` and left the index after it. The
`COMMIT` made the column permanent, then the index failed: a partial
apply, with the `name` column present. After fixing the data and running
`resolve --rolled-back`, the next deploy failed with only this:

```text
Error: ERROR: current transaction is aborted, commands ignored until end of transaction block
```

The real error, `column "name" of relation "User" already exists`, was only
in the PostgreSQL server log: the re-run tried to add the column again. The
fix was to finish the migration by hand (create the unique index) and mark
it applied. `migrate deploy` then printed "No pending migrations to apply."
and `migrate status` "Database schema is up to date!".

## Common causes

### 1. Existing data breaks a new constraint

A unique index over duplicates, `NOT NULL` on a column with nulls, a
foreign key to missing rows, a type change that some values can't be cast
to. The migration is fine on an empty development database and fails on
production data. Check the data first with a query in the same migration
review, or clean it in an earlier migration.

### 2. A statement that can't run in a transaction

`CREATE INDEX CONCURRENTLY`, `DROP INDEX CONCURRENTLY`,
`ALTER TYPE … ADD VALUE` in older PostgreSQL versions, and `VACUUM` refuse
to run inside a transaction block. Give each one a migration of its own.

### 3. Locks and timeouts

A migration that waits on a lock held by live traffic can hit a
`lock_timeout` or `statement_timeout`, or a deploy step's time limit, and
fail partway. Set a short `lock_timeout` in the migration so it fails fast
instead of queueing writes behind it, then retry at a quieter time.

### 4. The schema drifted

Someone changed production by hand, so the migration's `ALTER TABLE`
targets a column that's already there, or gone. `prisma migrate diff`
shows the difference; see
[migrate deploy vs db push](/articles/prisma-migrate-deploy-vs-db-push).

## Choose the resolve command

Checked 19 December 2026, against Prisma's production troubleshooting docs:

| What the failed migration left behind             | Make the database match           | Then run                           |
| ------------------------------------------------- | --------------------------------- | ---------------------------------- |
| Nothing (single implicit transaction rolled back) | Fix the data or the migration SQL | `migrate resolve --rolled-back`    |
| Some statements committed (own `BEGIN`/`COMMIT`)  | Undo them by hand                 | `migrate resolve --rolled-back`    |
| Some statements committed                         | Finish the rest by hand           | `migrate resolve --applied`        |
| A statement that can never run in a transaction   | Run it by hand, or split the file | `--applied`, or edit and roll back |

Never edit a migration that already applied cleanly in another
environment: that environment won't run it again, so the two would end up
with different schemas.

## On Gregale

Run `prisma migrate deploy` as a release command. The release task runs
once per deploy, before the new version serves, so a `P3018` fails the
deploy and the previous version keeps serving. Release commands run one at
a time per environment, so two deploys of the app can't run migrations at
once. The `migration` login [connects directly](/docs/postgres-migrations),
not through the pooler.

See what the last release command did, then resolve the migration with
the migration URL:

```sh
gregale postgres doctor orders --app my-api
gregale release summary v42 --app my-api
```

If a release command ended without an exit code, Gregale can't tell what
it changed, and the next release fails with `release_outcome_uncertain`
before its own command runs. Check the database as above, then record what
you found with `gregale release resolve`. See
[fix a failed release command](/docs/release-command-failures).

To try the migration against production-sized data before deploying it,
run it on a [branch](/docs/postgres-branches):

```sh
gregale postgres branch orders pr-42 --ttl 1d
```

Related: [run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[migrate deploy vs db push](/articles/prisma-migrate-deploy-vs-db-push),
[Prisma P1001](/articles/prisma-p1001-cant-reach-database-server) and
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl).

Sources: Prisma's [error reference](https://www.prisma.io/docs/orm/reference/error-reference),
[patching and hotfixing production](https://www.prisma.io/docs/orm/prisma-migrate/workflows/patching-and-hotfixing)
and [migrate resolve](https://www.prisma.io/docs/orm/reference/prisma-cli-reference#migrate-resolve)
docs, and PostgreSQL's [multi-statement queries](https://www.postgresql.org/docs/current/protocol-flow.html#PROTOCOL-FLOW-MULTI-STATEMENT)
notes, checked 19 December 2026. Errors and history rows reproduced
locally with Prisma 6.19.3 and PostgreSQL 16.15.
