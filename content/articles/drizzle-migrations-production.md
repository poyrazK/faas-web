**To run Drizzle migrations in production, generate SQL files with
`drizzle-kit generate`, commit the whole migrations folder including
`meta/_journal.json`, and apply them once per deploy with Drizzle's
`migrate()` function or `drizzle-kit migrate`, before the new version
serves.** Keep `drizzle-kit push` for development. It changes the database
straight from your schema and leaves no files to review.

```sh
npx drizzle-kit generate --name create_orders
git add drizzle/
```

```js
// migrate.mjs, run once per deploy
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const db = drizzle(process.env.DATABASE_URL);
await migrate(db, { migrationsFolder: './drizzle' });
await db.$client.end();
```

Don't call `migrate()` from every instance on boot: two instances starting
together can both try to apply the same migration.

## Find your situation

| You want to                                            | Go to                                                             |
| ------------------------------------------------------ | ----------------------------------------------------------------- |
| Choose between `push`, `generate` and `migrate`        | [Compare the commands](#push-generate-or-migrate)                 |
| Start with a database that already has tables          | [Baseline an existing database](#baseline-an-existing-database)   |
| Run migrations from a Docker image                     | [Docker without drizzle-kit](#run-migrations-from-a-docker-image) |
| Undo a migration                                       | [Roll forward](#undo-a-migration)                                 |
| Move to Drizzle 1.0                                    | [What changes in 1.0](#drizzle-10-changes-the-folder)             |
| Add an index to a busy table                           | [Concurrent indexes](#indexes-on-busy-tables)                     |
| Fix a migration that was ignored or an error at deploy | [Common causes](#why-drizzle-skips-or-fails-a-migration)          |

## push, generate or migrate?

| Command                | Writes files      | Records history        | Use it for                               |
| ---------------------- | ----------------- | ---------------------- | ---------------------------------------- |
| `drizzle-kit generate` | Yes               | Adds to the journal    | Creating migrations from schema changes  |
| `drizzle-kit migrate`  | No                | `__drizzle_migrations` | Applying migrations from the CLI         |
| `migrate()` in code    | No                | `__drizzle_migrations` | Applying migrations from a deploy script |
| `drizzle-kit push`     | No                | None                   | Prototyping and throwaway databases      |
| `drizzle-kit pull`     | Schema, first SQL | None                   | Starting from an existing database       |
| `drizzle-kit check`    | No                | None                   | Finding conflicting migrations in CI     |

Pick one path per database. If you `push` a change and later `migrate` the same
one, the migration fails because the table or column already exists.

## What we saw

drizzle-orm 0.45.4, drizzle-kit 0.31.11, node-postgres and PostgreSQL
16.15, 19 December 2026.

`drizzle-kit generate --name create_orders` wrote three files:

```text
drizzle/0000_create_orders.sql
drizzle/meta/0000_snapshot.json
drizzle/meta/_journal.json
```

The journal lists each migration with its order, a timestamp and a tag
that names the SQL file:

```json
{
  "idx": 0,
  "version": "7",
  "when": 1797713586741,
  "tag": "0000_create_orders",
  "breakpoints": true
}
```

The first `migrate()` run applied the file in 37 ms; the second did
nothing. Drizzle recorded the run in `drizzle.__drizzle_migrations`: an
id, a hash of the SQL file, and `created_at` set to the journal's `when`
value.

Then we broke it on purpose:

| What we did                                                           | Result                                                         |
| --------------------------------------------------------------------- | -------------------------------------------------------------- |
| Shipped the folder without `meta/`                                    | `Can't find meta/_journal.json file`                           |
| Added a hand-written `0001_manual.sql`, not in the journal            | Ignored: `migrate ok`, the column wasn't added                 |
| Edited an already-applied file (`integer` to `bigint`)                | Ignored: `migrate ok`, the column stayed `integer`, no warning |
| Two replicas, fresh database, a 2-second step in the second migration | One ok in 2,025 ms; the other failed                           |

The two-replica failure:

```text
Failed query: CREATE TABLE "orders" (
cause: duplicate key value violates unique constraint "pg_type_typname_nsp_index"
```

Both replicas read an empty `__drizzle_migrations` table, because the first
hadn't committed yet. Replica 1 held one transaction through the 2-second step.
Replica 2 tried to create `orders` too, and PostgreSQL rejected the duplicate once
replica 1 committed. In a quick run without the slow step, both finished without
colliding: a race that rarely shows up in testing and then breaks a busy deploy.

## Baseline an existing database

If the tables already exist, the first `migrate` must not try to create them
again. `drizzle-kit pull` reads the database and writes a schema file plus a first
migration:

```sh
npx drizzle-kit pull
npx drizzle-kit migrate
```

With drizzle-kit 0.31.11 the SQL in that first file is commented out. `migrate` then
does nothing to your tables and records the file as applied, and the next
migration you generate runs normally. We checked this on PostgreSQL 17.12.

The catch is a **new, empty** database, such as a teammate's or one in CI. The
commented file creates nothing there, so the second migration fails, because it
changes a table that doesn't exist. Remove the comment marks after you baseline
production. Drizzle doesn't compare the file again, and new databases get the full
schema.

In Drizzle 1.0, `drizzle-kit pull --init` does both: it writes the real SQL and
marks it as applied in the database you pulled from.

## Run migrations from a Docker image

`drizzle-kit` belongs in `devDependencies`, so a production image doesn't have it.
You don't need it there: `migrate()` ships with `drizzle-orm`.

```dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY drizzle ./drizzle
COPY migrate.mjs ./
COPY dist ./dist
CMD ["node", "dist/server.js"]
```

Run `node migrate.mjs` from the same image as a separate step before the new
version starts. Copy the whole `drizzle` folder, and check that `.dockerignore`
doesn't exclude `meta/`. If you bundle the server with esbuild, the SQL files
aren't part of the bundle, so they still have to be copied.

## Undo a migration

Drizzle has no down migrations. They're on its roadmap, without a date. If a
migration was wrong, change the schema back and generate a new one:

```sh
npx drizzle-kit generate --name revert_create_orders
```

Don't delete the applied file or its row in `__drizzle_migrations`. The change is
still in the database, and the history no longer says so. A dropped column doesn't
bring its data back either, so take a backup or a
[branch](/articles/test-migration-postgres-branch-ttl) before a migration that
removes something. If the migration hasn't run anywhere yet, `drizzle-kit drop`
removes the file and its journal entry on 0.31.

Better still, make the undo unnecessary. Add the new column first, move the code,
and drop the old one in a later release, as in
[rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy).
Then you can go back to the previous version of the app without touching the
database.

## Why Drizzle skips or fails a migration

### 1. The journal didn't ship

`meta/_journal.json` must be in the image next to the SQL files. A
`.dockerignore` rule, a build step that copies only `*.sql`, or a bundler
that drops non-code files causes `Can't find meta/_journal.json file`.

### 2. A migration file Drizzle doesn't know about

Drizzle applies the files the journal lists, not every `.sql` file in the
folder. For hand-written SQL, run `drizzle-kit generate --custom --name
backfill_status`: it creates an empty migration file and adds it to the
journal, and you fill in the SQL.

### 3. Editing a migration that already ran

Drizzle compares the journal with `__drizzle_migrations` and skips
migrations it has applied, so a changed file never runs again on that
database, while a fresh database gets the new version. The two
environments drift apart without an error. Write a new migration instead.

### 4. Two branches created a migration each

Both branches add an entry to the same journal, so git reports a conflict. Don't
merge the two entries by hand. Keep the other branch's files, delete your new
migration, and run `generate` again. On 0.31, Drizzle compares only the timestamp
of the newest applied migration, so an older one that arrives late is skipped.

### 5. migrate() on every instance's start-up

Calling `migrate()` in the server's start-up code is convenient in
development. In production every instance runs it, and a deploy or a
scale-up starts several at once. Run it once, in a release step.

### 6. generate had no terminal

When you rename a column, `drizzle-kit generate` asks whether it's a new column or
a renamed one. In CI it can't ask: it printed `Interactive prompts require a TTY`,
exited with code 0 and wrote nothing. Generate on your machine and commit the
result.

## Indexes on busy tables

A plain `CREATE INDEX` blocks writes until it finishes. Drizzle has
`.concurrently()`, and `generate` writes the right SQL, but the migrator runs in a
transaction, where PostgreSQL refuses it:

```text
CREATE INDEX CONCURRENTLY cannot run inside a transaction block
```

`migrate()` showed that message in our test. `drizzle-kit migrate` only exited with
code 1. Build the index with `psql` first, and put `CREATE INDEX IF NOT EXISTS` in
the migration for new databases.
[CREATE INDEX CONCURRENTLY](/articles/postgres-create-index-concurrently) has the
steps and the failures to look for.

## Drizzle 1.0 changes the folder

Drizzle 1.0 is a release candidate. npm's `rc` tag was at 1.0.0-rc.6 on December
25, 2026, and `latest` was still 0.45.4. We upgraded a small project to rc.6. The
first `migrate` stopped with a clear message:

```text
Your migrations folder format is outdated, please run drizzle-kit up
```

| Step or change                 | What we saw on 1.0.0-rc.6                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `drizzle-kit up`               | Turned `0000_create_users.sql` into `20261225114824_create_users/` with the SQL and a snapshot |
| `meta/_journal.json`           | Removed, so branches no longer conflict in it                                                  |
| First `migrate` afterwards     | Added two columns to `__drizzle_migrations`, and didn't run old migrations again               |
| A late migration from a branch | Applied, even if its timestamp is older than the newest one                                    |
| `drizzle-kit drop`             | Removed. Delete the folder of a migration that hasn't run                                      |
| Module format                  | ES modules only, on Node 20.19 or newer, or 22.12 or newer                                     |

Run `drizzle-kit up` on a branch, commit the converted folder, run `drizzle-kit
check`, and keep the folder names as they are, because the name is what 1.0
matches. For production we'd stay on 0.45 until 1.0 is `latest`.

The Drizzle team joined PlanetScale in March 2026. They say Drizzle stays an
independent open source project and keeps supporting other databases.

## On Gregale

Run your migrate script as a release command:

```yaml
release:
  command: node migrate.mjs
```

The release task runs once per deploy, after the build and before the new
version serves, and release commands of one app run one at a time per
environment, so replicas never race. A failed release command fails the
deploy and leaves the previous version serving. Give the script the
`migration` login, which [connects directly](/docs/postgres-migrations),
not through the pooler; serving instances never receive it:

```sh
gregale postgres attach orders my-api --access migration --env MIGRATION_DATABASE_URL
```

Then have `migrate.mjs` read `MIGRATION_DATABASE_URL`. If a release ended
without an exit code, the next release fails with
`release_outcome_uncertain` until you check the database and record what
you found with `gregale release resolve`. See
[fix a failed release command](/docs/release-command-failures).

Related: [Drizzle vs Prisma for production migrations](/articles/drizzle-vs-prisma-production-migrations),
[TypeORM migrations in production](/articles/nestjs-typeorm-migrations-production),
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl)
and [rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy).

Sources: Drizzle's [migrations](https://orm.drizzle.team/docs/migrations),
[drizzle-kit generate](https://orm.drizzle.team/docs/drizzle-kit-generate),
[drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate),
[drizzle-kit pull](https://orm.drizzle.team/docs/drizzle-kit-pull)
and [custom migrations](https://orm.drizzle.team/docs/kit-custom-migrations)
docs, checked December 25, 2026. Files, errors and timings reproduced
locally with drizzle-orm 0.45.4, drizzle-kit 0.31.11 and PostgreSQL 16.15; the
baseline, index and 1.0.0-rc.6 results with PostgreSQL 17.12.
