**Use `prisma migrate deploy` for production, `prisma migrate dev` on your
machine, and `prisma db push` only for prototypes and throwaway databases.**
`migrate deploy` applies the committed migration files that haven't run yet, and
never resets anything. `db push` makes the database match your schema without
migration files or a history, so there's nothing to review or repeat on another
environment. `migrate dev` writes migration files, and can offer to reset the
database.

```sh
# on your machine: change schema.prisma, then
npx prisma migrate dev --name add_orders
git add prisma/migrations

# in production, before the new code serves
npx prisma migrate deploy
```

**These are Prisma 6 and 7 commands. Prisma 8, stable since December 22, 2026,
removed all three.** `npx prisma migrate deploy` now fails if it picks up Prisma 8. See [what replaces them](#prisma-8-replaces-these-commands), and
[pin your version](#pin-prisma-in-docker-and-ci) in Docker and CI today.

## Compare the commands

| Command                 | Writes migration files | Uses the history | Can lose data                  | Finds drift             | Use it for                      |
| ----------------------- | ---------------------- | ---------------- | ------------------------------ | ----------------------- | ------------------------------- |
| `prisma db push`        | No                     | No               | Yes, with `--accept-data-loss` | No                      | Prototypes, throwaway databases |
| `prisma migrate dev`    | Yes                    | Yes              | Yes, offers a reset on drift   | Yes                     | Local development               |
| `prisma migrate deploy` | No                     | Yes              | Only what your SQL drops       | No                      | Staging and production          |
| `prisma migrate reset`  | No                     | Replays it       | Yes, drops everything          | —                       | Development only                |
| `prisma migrate diff`   | Optional (`--script`)  | Reads it         | No                             | Yes, with `--exit-code` | CI checks, baselining           |

`migrate deploy` runs the SQL you committed, so a migration that says `DROP
COLUMN` drops the column. Review the file, not only the schema.

`prisma generate` isn't in the table because it doesn't touch the database. It
writes the client code. Prisma 7's `migrate dev` and `db push` no longer run it
for you.

## Prisma 8 replaces these commands

npm's `latest` tag for `prisma` moved to 8.0.1 on December 22, 2026. We ran the
old commands with it on December 25:

```text
✘ [CLI.V7_COMMAND] … is a Prisma 7 command and is not available in Prisma 8
```

Each one exited with code 2: `migrate deploy`, `migrate dev`, `db push`,
`generate` and `migrate resolve`. The replacements:

| Prisma 6 and 7                     | Prisma 8                                                             |
| ---------------------------------- | -------------------------------------------------------------------- |
| `prisma generate`                  | `prisma contract emit`                                               |
| `prisma db push`                   | `prisma db init` the first time, then `prisma db update`             |
| `prisma migrate dev`               | `prisma contract emit`, `prisma migration plan`, `prisma db migrate` |
| `prisma migrate deploy`            | `prisma db migrate`                                                  |
| `prisma migrate status`            | `prisma migration status`                                            |
| `prisma migrate resolve --applied` | `prisma db sign`                                                     |
| `prisma db pull`                   | `prisma contract infer`                                              |
| `prisma db seed`                   | None. Run your own script                                            |

The choice stays the same: **plan and commit migrations for production, and keep
the direct command for development.** `db migrate` applies committed migrations,
like `migrate deploy`. `db update` changes the database straight from your schema,
like `db push`.

What we saw with Prisma 8.0.1 and PostgreSQL 17:

- **`migration plan` writes a folder per migration**, with `migration.ts`,
  `migration.json` and `ops.json`. Commit all of `migrations/`.
- **It stops on data loss.** After we renamed a field, `migration plan` refused
  with `CLI.CONSENT_REQUIRED`, because it would lose the values of `User.name`.
  With `--rename User.name:User.fullName` it wrote `ALTER TABLE … RENAME COLUMN`.
  Prisma 6 and 7 write a drop and an add for the same edit.
- **`db migrate` doesn't ask again.** It applies what the plan contains, so
  review the plan in the pull request. `prisma db migrate --dry-run` prints it.
- **It can't take over a Prisma 7 database by itself.** `db migrate` failed with
  `relation "User_email_key" already exists`. Prisma's guide has you run `orm init
--from-prisma7-schema`, then `prisma db sign` once per existing database.

Prisma 8 supports PostgreSQL as generally available. MongoDB, SQLite, MySQL and
MariaDB are in Early Access. Prisma says it maintains Prisma 7 until June 22,
2028, so you don't have to move now. Prisma 6 has been unsupported since November
19, 2026.

## Pin Prisma in Docker and CI

`npx prisma` runs the version in your `node_modules`. If there is none, it
downloads `latest`, and that's now Prisma 8. Two setups hit this:

- A production image installed with `npm ci --omit=dev`, while `prisma` is in
  `devDependencies`.
- A CI step that runs `npx prisma migrate deploy` without installing first.

Name the version, or move `prisma` to `dependencies`:

```sh
npx --yes prisma@7.10.1 migrate deploy
```

```dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci --omit=dev
COPY . .
CMD ["node", "server.js"]
```

Copy `prisma/migrations` and `prisma.config.ts` into the image, because `migrate
deploy` reads both. Don't put `migrate deploy` in `CMD`: every instance would run
it at start, and a failed migration would take the app down with it. Prisma takes
a lock so two runs don't collide, but the second one waits only 10 seconds.

## What happens with db push in production

We tested the commands on December 19, 2026 with Prisma 6.19.3 and PostgreSQL
16.15, and repeated the main ones on December 25 with Prisma 7.10.1 and
PostgreSQL 17.12. The results were the same.

`db push` created the table and nothing else, with no `_prisma_migrations` table.
`migrate deploy` then refused to touch that database:

```text
Error: P3005

The database schema is not empty. Read more about how to baseline an existing production database: https://pris.ly/d/migrate-baseline
```

`db push` after removing a column that still held data stopped with a warning:

```text
⚠️  There might be data loss when applying the changes:

  • You are about to drop the column `notes` on the `Item` table, which still contains 1 non-null values.

Error: Use the --accept-data-loss flag to ignore the data loss warnings like prisma db push --accept-data-loss
```

With `--accept-data-loss`, which scripts tend to add once and keep, the column and
its data would be gone, with no migration file to show it happened.

Mixing the two goes wrong more quietly. We added a column with `db push`, then
wrote a migration that adds the same column. `migrate deploy` failed with `P3018`,
`column "city" of relation "User" already exists`, and every later deploy with
`P3009`, until we ran `migrate resolve --applied`.

## Common situations

### Production was built with db push

`migrate deploy` stops with `P3005`. Baseline it: write a migration that matches
the current schema, and mark it as applied, so only later migrations run. This
worked for us with Prisma 7:

```sh
mkdir -p prisma/migrations/0_init
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script \
  > prisma/migrations/0_init/migration.sql
npx prisma migrate resolve --applied 0_init
```

On Prisma 6, write `--to-schema-datamodel` in place of `--to-schema`. Check the
SQL against the real database before you mark it applied, and run `resolve` once
for each database that already has the tables.

### Someone changed production by hand

`migrate dev` finds the drift and wants to reset the database:

```text
Drift detected: Your database schema is not in sync with your migration history.

[*] Changed the `Item` table
  [+] Added column `hotfix`

We need to reset the "public" schema at "127.0.0.1:55994"
You may use prisma migrate reset to drop the development database.
All data will be lost.
```

`migrate deploy` against the same database says nothing about it:

```text
No pending migrations to apply.
```

To catch drift, compare the history with the live database in CI. On Prisma 7,
both URLs come from `prisma.config.ts`:

```ts
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DATABASE_URL,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
```

```sh
npx prisma migrate diff \
  --from-migrations prisma/migrations \
  --to-config-datasource \
  --exit-code
```

It printed the `hotfix` column and exited with code 2, which fails a CI step. Code
0 means no difference. Prisma 7 removed `--to-url` and `--shadow-database-url`,
which older guides still show. Then turn the change into a migration and mark it
applied where it already exists.

### migrate dev pointed at a shared database

`migrate dev` is built to reset when it finds drift. Never point it at staging or
production. Give it a local database and a shadow database it can create and drop.

### A migration failed halfway

That's `P3018`, and later deploys stop with `P3009` until you resolve it. See
[Prisma P3018](/articles/prisma-p3018-migration-failed).

### You use MongoDB

`migrate deploy` doesn't apply to MongoDB, because there are no migration files.
`db push` is the command there, on Prisma 6. Prisma 7 has no MongoDB connector, and
Prisma 8 has one in Early Access.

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

If the command fails, the deploy fails and the previous version keeps serving.
To check a migration against production-sized data, run it on a
[branch](/docs/postgres-branches) with a lifetime instead of the
production database:

```sh
gregale postgres branch orders pr-42 --ttl 1d
```

Related: [Drizzle vs Prisma for production migrations](/articles/drizzle-vs-prisma-production-migrations),
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[Prisma P3018](/articles/prisma-p3018-migration-failed),
[Prisma P1001](/articles/prisma-p1001-cant-reach-database-server) and
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl).

Sources: Prisma's [CLI reference](https://www.prisma.io/docs/orm/v7/reference/prisma-cli-reference),
[upgrade guides to Prisma 8](https://www.prisma.io/docs/guides/upgrade-prisma-orm),
[upgrade guide to Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7),
and its docs on [db push](https://www.prisma.io/docs/orm/prisma-migrate/workflows/prototyping-your-schema),
[baselining](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining)
and [development and production](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production),
checked December 25, 2026. Commands and output reproduced locally with Prisma
6.19.3, 7.10.1 and 8.0.1.
