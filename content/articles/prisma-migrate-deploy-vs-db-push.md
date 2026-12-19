**Use `prisma migrate deploy` for production, `prisma migrate dev` on your
machine, and `prisma db push` only for prototypes and throwaway
databases.** `db push` makes the database match your schema without
writing migration files or keeping a history, so there's nothing to review,
replay on another environment or roll forward from. `migrate dev` creates
migration files and applies them to a development database, and can
reset it. `migrate deploy` applies the committed migration files that
haven't run yet, never resets anything and never generates SQL, which is
what you want against data you can't lose.

```sh
# on your machine: change schema.prisma, then
npx prisma migrate dev --name add_orders
git add prisma/migrations

# in production, before the new code serves
npx prisma migrate deploy
```

## What we saw

Prisma 6.19.3 and PostgreSQL 16.15, 19 December 2026, with one model,
`Item`.

`db push` created the table and nothing else, no `_prisma_migrations`
table:

```text
🚀  Your database is now in sync with your Prisma schema. Done in 27ms
```

`migrate dev --name init` wrote `prisma/migrations/20261219205119_init`
and applied it. Then we ran `migrate deploy` against the database we'd set
up with `db push`:

```text
Error: P3005

The database schema is not empty. Read more about how to baseline an existing production database: https://pris.ly/d/migrate-baseline
```

The tables were there but the migration history wasn't, so Prisma refused.
Against an empty database the same command applied the migration.

Then someone added a column by hand, the kind of hotfix that happens in
production:

```sql
ALTER TABLE "Item" ADD COLUMN hotfix text;
```

`migrate dev` against that database found the drift and wanted to wipe it:

```text
Drift detected: Your database schema is not in sync with your migration history.

[*] Changed the `Item` table
  [+] Added column `hotfix`

We need to reset the "public" schema at "127.0.0.1:55440"
You may use prisma migrate reset to drop the development database.
All data will be lost.
```

`migrate deploy` against the same drifted database said nothing about it:

```text
No pending migrations to apply.
```

`migrate deploy` doesn't check for drift. To catch it, compare the
migration history with the live database in CI:

```sh
npx prisma migrate diff \
  --from-migrations prisma/migrations \
  --to-url "$PRODUCTION_DATABASE_URL" \
  --shadow-database-url "$SHADOW_DATABASE_URL" \
  --exit-code
```

It printed the added `hotfix` column and exited with code 2, which fails a
CI step. Exit code 0 means no difference.

Last, `db push` after removing a column that still held data:

```text
⚠️  There might be data loss when applying the changes:

  • You are about to drop the column `notes` on the `Item` table, which still contains 1 non-null values.

Error: Use the --accept-data-loss flag to ignore the data loss warnings like prisma db push --accept-data-loss
```

It stopped this time. With `--accept-data-loss`, which scripts tend to add
once and keep, the column and its data would be gone with no migration file
to show it happened.

## Compare the commands

Checked 19 December 2026, against Prisma's CLI reference:

| Command                 | Writes migration files | Uses migration history | Can reset or drop data         | Detects drift           | Use it for                      |
| ----------------------- | ---------------------- | ---------------------- | ------------------------------ | ----------------------- | ------------------------------- |
| `prisma db push`        | No                     | No                     | Yes, with `--accept-data-loss` | No                      | Prototypes, throwaway databases |
| `prisma migrate dev`    | Yes                    | Yes                    | Yes, offers a reset on drift   | Yes                     | Local development               |
| `prisma migrate deploy` | No                     | Yes                    | No                             | No                      | Staging and production          |
| `prisma migrate reset`  | No                     | Replays it             | Yes, drops everything          | —                       | Development only                |
| `prisma migrate diff`   | Optional (`--script`)  | Reads it               | No                             | Yes, with `--exit-code` | CI checks, baselining           |

## Common situations

### 1. Production was built with db push

`migrate deploy` stops with `P3005`. Baseline it: create a migration that
matches the current schema, then mark it as already applied, so only
later migrations run. Prisma's baselining guide does it like this:

```sh
mkdir -p prisma/migrations/0_init
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script \
  > prisma/migrations/0_init/migration.sql
npx prisma migrate resolve --applied 0_init
```

That's the Prisma 6 syntax we ran; Prisma 7's docs use `--to-schema`
instead of `--to-schema-datamodel`. Check the generated SQL against the
real database before marking it applied.

### 2. migrate dev pointed at a shared database

`migrate dev` is built to reset when it finds drift. Never point it at
staging or production. Give it a local database and a shadow database it
can create and drop.

### 3. Someone hotfixed production by hand

`migrate deploy` won't notice. Turn the hotfix into a migration
(`migrate diff` with `--script` produces the SQL), commit it, and mark it
applied on the environments that already have it with
`migrate resolve --applied`. A scheduled `migrate diff --exit-code` in CI
catches the next one.

### 4. A migration failed halfway

That's `P3018`, and later deploys stop with `P3009` until you resolve it;
see [Prisma P3018](/articles/prisma-p3018-migration-failed).

## On Gregale

Run `prisma migrate deploy` as a release command. The release task runs
once per deploy, after the build and before the new version serves, and
release commands of one app run one at a time per environment. Point
Prisma at the `migration` login, which
[connects directly](/docs/postgres-migrations); serving instances never
receive that URL. The walkthrough
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic)
has a working project.

```yaml
release:
  command: npm run migrate # prisma migrate deploy, using MIGRATION_DATABASE_URL
```

To check a migration against production-sized data, run it on a
[branch](/docs/postgres-branches) with a lifetime instead of the
production database:

```sh
gregale postgres branch orders pr-42 --ttl 1d
```

Related: [run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[Prisma P3018](/articles/prisma-p3018-migration-failed),
[Prisma P1001](/articles/prisma-p1001-cant-reach-database-server) and
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl).

Sources: Prisma's [CLI reference](https://www.prisma.io/docs/orm/reference/prisma-cli-reference),
[db push](https://www.prisma.io/docs/orm/prisma-migrate/workflows/prototyping-your-schema),
[baselining](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining)
and [development and production](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production)
docs, checked 19 December 2026. Commands and output reproduced locally with
Prisma 6.19.3 and PostgreSQL 16.15.
