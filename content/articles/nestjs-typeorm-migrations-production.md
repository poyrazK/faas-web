**To run TypeORM migrations safely for a NestJS app in production, compile
them with the app, point the data source's `migrations` glob at the
compiled `.js` files, and run `typeorm migration:run` once per deploy as a
separate step, before the new version serves.** Turn off `synchronize`, and
don't use `migrationsRun: true` when more than one instance can start at
once: every instance then runs migrations on boot, and TypeORM doesn't stop
two of them from running the same migration together.

```ts
// src/data-source.ts, compiled to dist/data-source.js
import 'reflect-metadata';
import { DataSource } from 'typeorm';

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  migrations: [__dirname + '/migrations/*.js'],
  synchronize: false,
});
```

```sh
npm run build
npx typeorm migration:show -d dist/data-source.js
npx typeorm migration:run -d dist/data-source.js
```

## What we saw

TypeORM 1.1.4, TypeScript 7.1.2, `pg` 8.23.1, Node.js 26.5.0 and
PostgreSQL 16.15, 19 December 2026. One migration, `CreateOrders`, which
creates an `orders` table.

**The glob pointed at `src/migrations/*.ts`, and the image held only
`dist`.** `migration:run` matched no files and printed:

```text
No migrations are pending
```

and exited 0, with the table never created. `migration:show` with the
right glob listed the migration as not run:

```text
[ ] CreateOrders1766170000000
```

A deploy that checks only the exit code goes ahead, and the new code fails
on its first query against a missing table.

**The glob pointed at `.ts` files and `src` was there.** Node.js 26 tried to
load the TypeScript file itself, in a CommonJS project:

```text
Warning: Failed to load the ES module: …/src/migrations/1766170000000-CreateOrders.ts. Make sure to set "type": "module" in the nearest package.json file or use the .mjs extension.
Error during migration run:
SyntaxError: Cannot use import statement outside a module
```

**The compiled migration was missing from the image** (built from a stale
`dist`): `No migrations are pending` again, exit 0.

**Two replicas ran `migration:run` at the same moment**, the way
`migrationsRun: true` behaves when two instances boot together. To make
the window easy to hit, the migration slept 2 seconds after creating the
table. One replica succeeded; the other failed:

```text
Migration CreateOrders1766170000000 has been executed successfully.

QueryFailedError: duplicate key value violates unique constraint "pg_class_relname_nsp_index"
```

That error is PostgreSQL refusing a second `CREATE TABLE "orders"` racing
the first. It happened on a fresh database and again when the
`migrations` table already existed. The `migrations` table recorded the
migration once, so the data was consistent, but one replica exited 1. With
`migrationsRun`, that's an instance that fails to start, and a migration
less tidy than `CREATE TABLE` could run twice.

## Common causes

### 1. The glob matches nothing in production

TypeORM treats "no files matched" as "nothing to do". Typical reasons: a
`.ts` glob in an image that ships `dist`, a path relative to the working
directory instead of `__dirname`, or migrations excluded from the
TypeScript build. Run `migration:show` in the deploy step and fail if it
lists nothing you expected.

### 2. TypeScript files loaded without a TypeScript loader

The TypeORM CLI loads migration files with Node.js. Point production at
compiled JavaScript. Keep `.ts` globs for local development with
`typeorm-ts-node-commonjs` or a similar runner.

### 3. Migrations run on every instance's boot

`migrationsRun: true` in `TypeOrmModule.forRoot()` runs pending
migrations when each instance starts. Two instances starting together,
during a deploy or a scale-up, race exactly as above. Run migrations once,
before the instances start.

### 4. synchronize in production

`synchronize: true` makes TypeORM alter the schema to match your entities
on every start, without migrations. TypeORM's docs warn against it in
production because it can lose data, for example by dropping a column you
renamed.

## Where to run migrations

Checked 19 December 2026:

| Approach                                | Runs                  | Two deploys at once                  | Failure leaves                         |
| --------------------------------------- | --------------------- | ------------------------------------ | -------------------------------------- |
| `synchronize: true`                     | Every boot            | Races                                | A schema nobody reviewed               |
| `migrationsRun: true`                   | Every instance's boot | Races (shown above)                  | Instances that crash on start          |
| `migration:run` in the Dockerfile build | At build time         | Depends on the build                 | Often no database access during builds |
| A release or pre-deploy step            | Once per deploy       | Safe if the platform serializes them | The previous version still serving     |

By default TypeORM runs all pending migrations in one transaction (the
`migrationsTransactionMode` data source option, `all`), so a failing
migration usually leaves nothing half-applied. Statements that can't run in
a transaction, such as `CREATE INDEX CONCURRENTLY`, need a different mode;
see TypeORM's migration docs.

## On Gregale

Run `migration:run` as a release command:

```yaml
release:
  command: npx typeorm migration:run -d dist/migration-data-source.js
```

The release task runs once per deploy, after the build and before the new
version serves, and release commands of one app run one at a time per
environment, so two deploys can't race. A failed release command fails the
deploy and leaves the previous version serving. Give it the `migration`
login, which [connects directly](/docs/postgres-migrations), not through
the pooler:

```sh
gregale postgres attach orders my-api --access migration --env MIGRATION_DATABASE_URL
```

Serving instances never receive `MIGRATION_DATABASE_URL`. Give the CLI a
data source file of its own, `migration-data-source.ts`, with
`url: process.env.MIGRATION_DATABASE_URL` and no fallback, and keep the
app's `TypeOrmModule` on `DATABASE_URL`. See
[deploy NestJS](/docs/deploy-nestjs) and
[fix a failed release command](/docs/release-command-failures).

Related: [deploy NestJS with Postgres](/articles/deploy-nestjs-postgres),
[Drizzle migrations in production](/articles/drizzle-migrations-production),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl)
and [separate migration and app roles](/articles/postgres-separate-migration-role-vs-app-role).

Sources: TypeORM's [migrations](https://typeorm.io/docs/migrations/why/) and
[data source options](https://typeorm.io/docs/data-source/data-source-options/)
docs and NestJS's [database](https://docs.nestjs.com/techniques/database)
docs, checked 19 December 2026. Errors reproduced locally with TypeORM
1.1.4, Node.js 26.5.0 and PostgreSQL 16.15.
