**To roll back a database migration, run your migration tool's down
command: `bin/rails db:rollback` in Rails, `python manage.py migrate shop 0002`
in Django, `php artisan migrate:rollback` in Laravel, `npx sequelize-cli
db:migrate:undo` in Sequelize, `alembic downgrade -1` in Alembic.** The table
below has the undo command for 12 tools. A down migration rolls the schema
back. It doesn't bring back data the migration deleted,
and it doesn't roll back the code that expects the new schema.

To undo a bad release in production, roll back two things: the code and the
database. Most platforms roll back only the code; the database is a separate
service with its own backups, and putting it back is a manual job. On
Gregale, `gregale rollback --restore-databases` does both in one command. It
restores the managed PostgreSQL database to the moment before the release's
migration ran, as a new database, moves the app to it together with the
earlier code, and leaves the original database, with every write, untouched.
It works within the database's 7-day restore window.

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
  On a plan that is full, such as Hobby with its one database, restore with
  `gregale postgres restore` (one restore may go past the limit for 7 days),
  attach the copy, and roll back the code with `--acknowledge-releases`.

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

| Platform    | What a rollback restores                                                                                                        | Database recovery                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale** | Code and config, and with `--restore-databases` the managed PostgreSQL database, in one step (needs room for one more database) | Point-in-time restore to a new database within 7 days, on Hobby, Pro and Scale                                                       |
| Heroku      | The release's slug or image and config vars; "any state stored in add-ons or externally" is not rolled back                     | Separate: reconciling add-ons after a rollback is your responsibility                                                                |
| Render      | Code only; the docs for database recovery do not cover deploy rollbacks                                                         | Point-in-time recovery for paid databases (3 days on Hobby workspaces, 7 on Pro and higher), as a new database you point services at |

On these platforms you can still get to the same place: restore the database
to a point in time, point the app at the copy, and roll back the code, by
hand and in the right order. Gregale can
[roll back the code and database together](/features/database-rollbacks).
It checks the copy's credentials before switching and undoes the operation
if a step fails.

Platform sources, checked 2026-11-25:
[Heroku releases and rollback](https://devcenter.heroku.com/articles/releases),
[Render PostgreSQL recovery and backups](https://render.com/docs/postgresql-backups).

## Pricing

Managed PostgreSQL and its 7-day restore window are on Hobby, Pro and Scale;
the Free plan has no managed PostgreSQL. A rollback that restores the database
needs room for one more database, which Pro and Scale have; on Hobby, use the
restore-then-roll-back steps above. See
[Gregale pricing](/pricing), [Safe releases](/docs/releases),
[Undo a bad migration](/docs/rollback-with-database) and
[Managed PostgreSQL](/docs/postgres) for every rule.

Planning a column rename? [Test that the old code survives a rolling PostgreSQL schema change](/articles/rename-postgres-column-rolling-deploy), and keep serving containers out of schema ownership with [a separate Postgres migration role vs app role](/articles/postgres-separate-migration-role-vs-app-role).
