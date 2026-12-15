**To undo a reversible database migration, run your tool's down command.**
Use `bin/rails db:rollback` in Rails, `python manage.py migrate shop 0002`
in Django, `php artisan migrate:rollback` in Laravel, `npx sequelize-cli
db:migrate:undo` in Sequelize, `alembic downgrade -1` in Alembic. The table
below has the undo command for 12 tools. A down migration rolls the schema
back. It doesn't bring back data the migration deleted,
and it doesn't roll back the code that expects the new schema.

**Can a PaaS roll back code and a PostgreSQL migration together?** On Gregale,
a plain rollback leaves the database alone. Use it when the earlier code
still works with the current schema. If you need the old data too,
`gregale rollback my-api --to v41 --restore-databases` switches the app
to v41 and a new copy of its managed PostgreSQL database. Gregale restores
the copy to the start of the earliest release command being undone.
The switch covers one database attached for migrations and requires a free
permanent database slot and a restore point inside the 7-day restore window.
Hobby has one slot, so the original database already fills it.
[Compare app rollbacks and Postgres recovery on Gregale, Heroku, Railway and Render](#how-other-platforms-handle-it).

**Later writes stay on the original.** See [which orders survived a dropped
column and a point-in-time restore](#what-happens-to-orders-after-a-postgresql-restore) before choosing a recovery method.

## Undo a migration: the command for each tool

| Tool                                                                                          | Undo the last migration                                                         | Undo more                                                                       |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Rails](https://guides.rubyonrails.org/active_record_migrations.html#rolling-back)            | `bin/rails db:rollback`                                                         | `bin/rails db:rollback STEP=3`                                                  |
| [Django](https://docs.djangoproject.com/en/stable/topics/migrations/#reversing-migrations)    | `python manage.py migrate shop 0002` unapplies `shop` migrations after 0002     | `python manage.py migrate shop zero` unapplies all of them                      |
| [Laravel](https://laravel.com/docs/migrations#rolling-back-migrations)                        | `php artisan migrate:rollback` (the last batch)                                 | `php artisan migrate:rollback --step=5`, or `php artisan migrate:reset` for all |
| [Sequelize](https://sequelize.org/docs/v6/other-topics/migrations/#undoing-migrations)        | `npx sequelize-cli db:migrate:undo`                                             | `npx sequelize-cli db:migrate:undo:all --to XXXXXXXXXXXXXX-create-posts.js`     |
| [Knex](https://knexjs.org/guide/migrations.html#migration-cli)                                | `knex migrate:down` (one migration) or `knex migrate:rollback` (the last batch) | `knex migrate:rollback --all`                                                   |
| [Alembic](https://alembic.sqlalchemy.org/en/latest/tutorial.html#downgrading)                 | `alembic downgrade -1`                                                          | `alembic downgrade base` for all                                                |
| [TypeORM](https://typeorm.io/docs/migrations/reverting/)                                      | `typeorm migration:revert -- -d path-to-datasource-config`                      | Run it again for each earlier migration                                         |
| [EF Core](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/managing)     | `dotnet ef database update PreviousMigration`                                   | Name an earlier migration                                                       |
| [Liquibase](https://docs.liquibase.com/commands/rollback/rollback-count.html)                 | `liquibase rollback-count --count=1 --changelog-file=example-changelog.xml`     | `liquibase rollback --tag=myTag --changelog-file=example-changelog.xml`         |
| [golang-migrate](https://github.com/golang-migrate/migrate/blob/master/cmd/migrate/README.md) | `migrate -path ./migrations -database "$DATABASE_URL" down 1`                   | `migrate -path ./migrations -database "$DATABASE_URL" goto V`                   |
| [goose](https://github.com/pressly/goose#down)                                                | `goose DRIVER DBSTRING down`                                                    | `goose DRIVER DBSTRING down-to VERSION`                                         |
| [Prisma](https://www.prisma.io/docs/orm/prisma-migrate/workflows/generating-down-migrations)  | No rollback command: generate a down script and run it (below)                  | One down script per migration                                                   |

Prisma Migrate has no down command. Its documentation shows generating a down
script with `migrate diff` ahead of time and running it with `db execute` if
you need to undo:

```sh
npx prisma migrate diff --from-schema prisma/schema.prisma --to-migrations prisma/migrations --script > down.sql
npx prisma db execute --file ./down.sql
```

`npx prisma migrate resolve --rolled-back add_profile` then marks the
migration as rolled back; Prisma's documentation says `migrate resolve` works
only on failed migrations.

Commands checked against each tool's documentation on December 6, 2026.

### What a down migration doesn't undo

- **Data.** If the migration dropped a column or a table, or rewrote values,
  the down step can re-create the column or table, but not what was in it.
  Lost rows come back only from a backup or a point-in-time restore.
- **Irreversible steps.** Django raises `IrreversibleError` for an operation
  it can't reverse, such as a `RunPython` step without a reverse function. In
  Rails, you raise `ActiveRecord::IrreversibleMigration` in `down` yourself to
  stop a revert.
- **The code.** The release that expects the new schema keeps running until
  you roll it back too, and the order matters, as the next section shows.

## What happens to orders after a PostgreSQL restore?

**The restored copy recovered the last edit to order 1. Only the original
database had order 2.** We ran the same experiment three times on December 14,
2026, using two temporary local PostgreSQL 16.15 clusters per run. All three
runs returned the same rows.

| Database state                                   | Order 1 delivery note | Order 2            |
| ------------------------------------------------ | --------------------- | ------------------ |
| Base backup                                      | `front desk`          | Absent             |
| Restore point after an edit                      | `side door`           | Absent             |
| Original after dropping and re-adding the column | `NULL`                | Present, 750 cents |
| Copy restored to the point before the drop       | `side door`           | Absent             |

After the migration dropped `fulfillment_note`, we inserted order 2 without
a note. The old app's query failed with SQLSTATE `42703` (undefined column).
Adding the column back made the query work again, but both notes were
`NULL`. On the copy, [replaying PostgreSQL's write-ahead log](https://www.postgresql.org/docs/16/continuous-archiving.html)
recovered the edit made **after** the base backup and **before** the drop.

To reconcile the two databases, match orders by an identifier such as
the payment provider's transaction ID. Check for duplicate payments and
conflicting edits before copying any records. If only a few rows were lost and the schema still works, you can
[recover those rows into the live database](/articles/undo-bad-delete-postgres-point-in-time-restore)
and keep later writes in place.

[Run the experiment](https://github.com/gregale-dev/postgres-migration-rollback-demo#where-do-later-orders-go-after-a-restore)
with `python recovery_demo.py` and compare the [recorded rows](https://github.com/gregale-dev/postgres-migration-rollback-demo/blob/main/recovery-result.json).
The [script](https://github.com/gregale-dev/postgres-migration-rollback-demo/blob/main/recovery_demo.py)
tests PostgreSQL recovery and the starter's order query locally. It does
not measure a Gregale traffic switch or downtime.

## Why rolling back the code is not enough

A migration changes the schema before the new code serves. If you then roll
back only the code, the old code runs against the new schema. That is fine
when the migration only added columns or tables. It breaks when the migration
dropped or renamed a column, changed a type or rewrote data.

Gregale checks this for you. A rollback to a release older than a migration
is refused unless you acknowledge it:

```text
This rollback crosses release commands that ran after its target last served:
  v42  succeeded  started 2026-10-15T10:02:13Z
A rollback does not undo them; the target would run against their changes.
To undo database changes first, restore each database to a new one and attach it:
  gregale postgres restore 4b1e… --name orders-before-v42 --point-in-time 2026-10-15T10:02:13Z
Pass --acknowledge-releases to roll back anyway.
```

Rolling back to the release that was serving when the migration ran is not
refused: that code kept serving against the migrated schema while the new
release rolled out. If that migration itself is the problem,
`--restore-databases` undoes it too. Automatic rollbacks never go further
back than that. If undoing a failing release would put code older than a
migration back in front of users, Gregale keeps the current release serving
and tells you, so you choose between a fix and a rollback that restores the
database.

## Roll back the code and the database together

```sh
gregale rollback my-api --to v41 --restore-databases
```

Gregale names the migrations it undoes and the restore point, asks you to type
the app's name, then works in phases:

1. **Restore.** The database the app's release commands migrate is restored
   to the start of the earliest migration being undone, as a new database
   named like `orders-before-v42`.
2. **Stage and verify.** Gregale issues credentials on the copy for each of
   the app's bindings and checks them over SQL.
3. **Fence and drain.** The app stops serving; running instances stop.
4. **Switch.** The earlier release goes live and, in one transaction, the
   app's database variables point at the copy, under the same names.
5. **Resume.** The first request boots the earlier code on the restored
   database.

The app keeps serving its current release on the original database until the
copy is ready and its credentials work. Any failure before the switch, or
`gregale release rollback status my-api <id> --cancel`, puts everything back
as it was.

When the code is fine and the data is not, for example a mistaken `DELETE`
or an import that ran twice, restore the database and switch the app without
changing its code:

```sh
gregale postgres restore orders --name orders-0900 --point-in-time 2026-10-30T09:00:00Z --switch my-api
```

## What to expect

- **Writes after the restore point stay in the original database.** They are
  not copied. The original is unchanged and no longer bound to the app, so
  you can compare it with the copy and move rows by hand.
- **A short outage.** The app is unavailable from the fence until the first
  request after the switch is served: usually under a minute, plus a cold
  start.
- **One database per switch.** If release commands migrate more than one
  managed database, restore each with `gregale postgres restore` and roll back
  with `--acknowledge-releases`.
- **The restore point must be inside the 7-day restore window.** Otherwise
  the request is refused before anything changes.
- **The copy needs room in your plan.** It becomes the app's database, so it
  counts toward the plan's database limit: 1 on Hobby, 3 on Pro, 10 on Scale.
  A coordinated rollback needs a free permanent slot, even on Pro or Scale.
  At the limit, one standalone `gregale postgres restore` can use a
  [temporary slot](/docs/postgres-point-in-time-restore#the-copy-and-your-plans-database-limit)
  for 7 days. Make room before `restore_slot_until` or Gregale removes
  the copy's bindings and schedules it for deletion.

## Prevent it: expand and contract migrations

The release it replaces keeps serving while a migration runs and during the
rollout, so the old code always meets the new schema for a while. The expand
and contract pattern (also called parallel change) is built for that: expand
first, by adding columns and tables, and contract later, by removing what the
old code uses only in a later release.
A rollback to the release that was serving when the migration ran then needs
nothing extra, and `--restore-databases` is for the cases that went wrong
anyway.

## How other platforms handle it

**Which PaaS can roll back an app and its managed Postgres database together?**
Gregale can switch an eligible app to an older release and a restored copy
of its database in one operation. Heroku, Railway and Render document
separate steps for the app and the database. On each platform, check which
database the old release will use before you send it traffic.

| Platform | What an app rollback changes                                                                                                                                 | How to recover Postgres                                                                                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gregale  | A [plain rollback](/docs/rollback-with-database) restores the app release and leaves the database in place.                                                  | Add `--restore-databases` to restore one migration database to a new copy and switch the app’s bindings. The copy needs a free permanent slot.                                                                                                           |
| Heroku   | A [release rollback](https://devcenter.heroku.com/articles/releases) copies the earlier build and config vars, including add-on settings.                    | [Heroku Postgres rollback](https://devcenter.heroku.com/articles/heroku-postgres-rollback) creates a separate database. Check the available recovery window, verify the copy and confirm which connection the application uses.                          |
| Railway  | [Deployment rollback](https://docs.railway.com/deployments/deployment-actions) restores the previous image and custom variables within the retention period. | With [point-in-time recovery](https://docs.railway.com/volumes/point-in-time-recovery) enabled, Railway restores to a new Postgres service. Check the archive covers the migration time and update the app’s connection after verifying the new service. |
| Render   | A [service rollback](https://render.com/docs/rollbacks) uses a prior deploy and some of its settings. Persistent disks keep their state.                     | [Paid Render Postgres](https://render.com/docs/postgresql-backups) can restore to a new instance. Validate it, then update the services that should use the restored database.                                                                           |

We checked these vendor guides on December 15, 2026. The table compares
documented procedures. The [order recovery experiment](#what-happens-to-orders-after-a-postgresql-restore)
ran on local PostgreSQL.

**What would you do with order 2?** If you need the old delivery note but
also need every order placed since the migration, first recover the note
from a copy and review whether you can repair the live rows in place.
Switching all traffic to the copy would hide the later order from the app.
If you need the older schema too, plan how to reconcile later writes,
including writes from workers, before the [coordinated switch](/features/database-rollbacks).

## Pricing

Hobby, Pro and Scale include managed PostgreSQL with a 7-day restore window.
On Gregale, the Free plan has no managed PostgreSQL. With one database
already on Hobby, the plan has no permanent slot left for a coordinated
rollback. See
[Gregale pricing](/pricing), [Safe releases](/docs/releases),
[Undo a bad migration](/docs/rollback-with-database) and
[Managed PostgreSQL](/docs/postgres) for every rule.

Planning a column rename? [Test that the old code survives a rolling PostgreSQL schema change](/articles/rename-postgres-column-rolling-deploy), and keep serving containers out of schema ownership with [a separate Postgres migration role vs app role](/articles/postgres-separate-migration-role-vs-app-role).
