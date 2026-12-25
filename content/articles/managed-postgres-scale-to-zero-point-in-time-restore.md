**Managed Postgres on Gregale (we run it) is a standard PostgreSQL database
that is created by your deploy, stops when nobody uses it, and can be copied
as it was at any second of the last seven days.** It starts on the Hobby plan
at $10 a month. In our production test one deploy created the database, ran
the migration and put the app online in three minutes. A copy from before a
bad migration was ready in 18 seconds. It runs in one zone, so it isn't the
right choice if your database must survive the loss of a data center.

| Plan       | Databases | Storage, shared | Compute a month | Restore window |
| ---------- | --------: | --------------: | --------------: | -------------- |
| Free       |         — |               — |               — | —              |
| Hobby, $10 |         1 |           1 GiB |     25 CU-hours | 7 days         |
| Pro, $30   |         3 |           5 GiB |     75 CU-hours | 7 days         |
| Scale, $99 |        10 |          20 GiB |    200 CU-hours | 7 days         |

The plan price also covers your apps. A CU-hour is one compute unit running
for an hour. The smallest database size uses 0.25 of a unit.

## Add a database to an app

For an app that already runs:

```sh
gregale add postgres --app my-api --with-migrations
```

Or write it down next to your code, and the next deploy creates it if it's
missing:

```yaml
# gregale.yaml
release:
  command: npm run migrate
databases:
  - database: shop-db
    env: DATABASE_URL
    create:
      postgres_major: 17
      class: development
  - database: shop-db
    env: MIGRATION_DATABASE_URL
    access: migration
```

The app reads `DATABASE_URL`, a normal connection string. Nothing in your code
is specific to Gregale. Versions 15 to 18 are available.

There are two logins on purpose. The app's own can read and write rows but
can't change tables. The migration login can, and only the release command
receives it. If someone finds an injection bug in your app, they still can't
drop a table. [Why two roles, and how to set them
up](/articles/postgres-separate-migration-role-vs-app-role) explains it for
any host.

## Verified on Gregale, December 22, 2026

The test was a Node.js 24 API with `pg` 8.16.3 and one `orders` table, on
PostgreSQL 17, called from a laptop across the Atlantic.

- **First deploy.** 180 seconds from one command to a working URL: create
  the database, attach both logins, build, migrate, start.
- **Queries.** With a warm connection a read took 15 to 17 ms, measured in the
  app, and the whole request 0.49 seconds.
- **After a quiet period.** The database stops after two minutes without
  activity. The next connection and query took 1.19 seconds in the app,
  against 0.15 while the database was awake. The visitor waited 1.8 seconds
  in total, and 0.63 on the request after it.
- **Undoing a bad migration.** The second release dropped a column the code
  still used, so every read returned a 500. We restored a copy from 14 seconds
  before the migration. It was `ready` 18 seconds after the command, with all
  five orders and the missing column.

```sh
gregale postgres restore shop-db --name shop-db-before \
  --point-in-time 2026-12-22T13:52:00Z
gregale postgres attach shop-db-before my-api --access read_only \
  --env COPY_DATABASE_URL
```

The restore never changes the original. You read the copy, take back what you
need, and delete it. [Recover deleted rows in four
commands](/articles/undo-bad-delete-postgres-point-in-time-restore) shows that
job from start to finish.

## What sleeping saves, and what it costs you

A database that stops when idle suits apps with quiet hours: internal tools,
side projects, previews, business software used from nine to six. You pay for
the minutes it runs, plus the two minutes it waits before stopping.

It suits a busy public app less. If queries arrive every minute, the database
never stops, and the monthly compute runs out:

| Awake each day | Hours a month | 0.25 CU uses  | Fits in |
| -------------- | ------------: | ------------- | ------- |
| 3 hours        |            90 | 22.5 CU-hours | Hobby   |
| 9 hours        |           270 | 67.5 CU-hours | Pro     |
| All day        |           720 | 180 CU-hours  | Scale   |

Two settings change the balance:

```sh
gregale postgres suspend-timeout set shop-db 5m   # 1 minute to 1 hour
gregale postgres app-wake set shop-db on          # start with the app
```

Turn `app-wake` on when most requests need the database. It starts while the
app is still waking, so the visitor waits for one of them and not both. If a
database never seems to sleep, `gregale postgres activity shop-db` names what
keeps waking it. A health check that runs a query is a common cause.

## What happens at the limit

Overage is off on Hobby and Pro until you turn it on, so a runaway query
can't add to the bill. At the compute allowance the databases stop until the
first of the month. At the storage limit, writes that need more space fail
while reads and deletes keep working. That protects your budget and can take
your app down, so watch `gregale postgres usage` or turn overage on before a
launch. On Scale overage starts on.

With overage, compute costs $0.2331 a CU-hour, storage $0.50 a GiB-month and
restore history $0.21 a GB-month.

## How other hosts compare

| Host    | Restore to a moment                                       | Stops when idle | Standby in another zone            |
| ------- | --------------------------------------------------------- | --------------- | ---------------------------------- |
| Gregale | 7 days, any second                                        | Yes             | No                                 |
| Render  | 3 days on Hobby, 7 on Pro and higher                      | No              | Yes, from 1 CPU                    |
| Heroku  | 4 days on Standard, 1 week on Advanced; none on Essential | No              | Yes, on Premium and Advanced       |
| Fly.io  | Backups and recovery on every plan                        | No              | Yes, from the $4 Developer plan up |
| Railway | Scheduled backups, or point-in-time recovery you turn on  | Optional        | Yes, if you convert it             |

Checked on each host's own pages on December 22, 2026. For monthly totals on
real workloads, see [managed Postgres pricing
compared](/articles/managed-postgres-pricing-compared), which also shows where
others cost less.

**Choose another host when:**

- **The database must survive a zone failure.** Gregale runs it in one zone
  and makes no high-availability promise. Fly.io and Heroku Premium do.
- **It is busy all day.** An always-on instance at a fixed price is simpler to
  plan for and often costs less.
- **You need a superuser or an unusual extension.** Run Postgres yourself.

## Check it before you rely on it

1. Restore a copy of your real database and count the rows in your most
   important table. `gregale postgres drill run shop-db --wait` does this on a
   temporary copy and cleans up.
2. Leave the app alone for ten minutes, then time the first request.
3. Run `gregale postgres usage` after a normal week and multiply by four.

## Sources

Gregale facts come from the run above, the
[managed PostgreSQL guide](/docs/postgres) and
[pricing](/pricing). Other hosts, checked December 22, 2026:
[Render Postgres recovery](https://render.com/docs/postgresql-backups),
[Heroku Postgres plans](https://devcenter.heroku.com/articles/heroku-postgres-plans),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/overview/),
[Railway PostgreSQL](https://docs.railway.com/databases/postgresql).

## Related

- [Managed Postgres on Gregale: plans, limits and what a restore looks like](/features/managed-postgres)
- [A REST API on Postgres with row-level security](/articles/postgres-rest-api-row-level-security)
- [Why the first Postgres query after a quiet period is slow](/articles/postgres-slow-first-query-after-idle)
- [Managed Postgres pricing compared](/articles/managed-postgres-pricing-compared)
- [Why a Postgres never scales to zero](/articles/why-postgres-never-scales-to-zero)
