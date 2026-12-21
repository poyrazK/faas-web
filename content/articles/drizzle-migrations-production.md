**To run Drizzle migrations in production, generate SQL files with
`drizzle-kit generate`, commit the whole migrations folder including
`meta/_journal.json`, and apply them once per deploy with Drizzle's
`migrate()` function or `drizzle-kit migrate`, before the new version
serves.** The journal is what Drizzle reads to decide which files exist and
in what order, so a file missing from it is silently skipped. And don't
call `migrate()` from every instance on boot: two instances starting
together can both try to apply the same migration.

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
hadn't committed yet. Replica 1 applied both migrations in a transaction it
held through the 2-second step. Replica 2 tried to create `orders` too, and
PostgreSQL rejected the duplicate once replica 1 committed. The history
table ended with the right two rows, but replica 2 exited with an error. In
a quick run without the slow step, both replicas finished without
colliding: a race that rarely shows up in testing and then breaks a busy
deploy.

## Common causes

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

### 4. migrate() on every instance's start-up

Calling `migrate()` in the server's start-up code is convenient in
development. In production every instance runs it, and a deploy or a
scale-up starts several at once. Run it once, in a release step.

### 5. Two migration paths

`drizzle-kit push` changes the database straight from your schema, without
files. It's meant for prototyping; mixing it with `migrate` on one
database leaves the history and the schema disagreeing.

## Compare the commands

Checked 19 December 2026, against Drizzle's migration docs:

| Command                | Writes files | Records history        | Use it for                               |
| ---------------------- | ------------ | ---------------------- | ---------------------------------------- |
| `drizzle-kit generate` | Yes          | Adds to the journal    | Creating migrations from schema changes  |
| `drizzle-kit migrate`  | No           | `__drizzle_migrations` | Applying migrations from the CLI         |
| `migrate()` in code    | No           | `__drizzle_migrations` | Applying migrations from a deploy script |
| `drizzle-kit push`     | No           | None                   | Prototyping and throwaway databases      |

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

Related: [TypeORM migrations in production](/articles/nestjs-typeorm-migrations-production),
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl)
and [rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy).

Sources: Drizzle's [migrations](https://orm.drizzle.team/docs/migrations),
[drizzle-kit generate](https://orm.drizzle.team/docs/drizzle-kit-generate),
[drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate)
and [custom migrations](https://orm.drizzle.team/docs/kit-custom-migrations)
docs, checked 19 December 2026. Files, errors and timings reproduced
locally with drizzle-orm 0.45.4, drizzle-kit 0.31.11 and PostgreSQL 16.15.
