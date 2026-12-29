**To undo a reversible database migration, run your tool's down command.**
Use `bin/rails db:rollback` in Rails, `python manage.py migrate shop 0002`
in Django, `php artisan migrate:rollback` in Laravel, `npx sequelize-cli
db:migrate:undo` in Sequelize, `alembic downgrade -1` in Alembic. The table
below has the command for 12 tools. A down migration puts the schema back.
It doesn't bring back data that the migration deleted.

**If data is gone, go back in time instead.** On Gregale, a managed Postgres
database can be copied as it was at any second of the last 7 days. We dropped a
column in production to see how that goes, and [had the old data back in a new
database 20 seconds after asking](#what-happens-to-orders-after-a-postgresql-restore).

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

## Django: when the rollback fails or does nothing

Look at the plan before you run it. It marks a step that can't be undone:

```bash
python manage.py migrate shop 0002 --plan
python manage.py sqlmigrate shop 0003 --backwards   # the SQL that undoes 0003
```

We ran each of these with Django 5.2 against PostgreSQL:

| What you see                                    | Why, and what to do                                                                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `No migrations to apply.` and nothing changed   | You ran it from the old code, which doesn't have the newer files. Run it from the release that does                                               |
| `IrreversibleError` for `RunPython` or `RunSQL` | The step has no reverse. Pass a second function, or `migrations.RunPython.noop` when there is nothing to undo                                     |
| `column "price" … contains null values`         | Bringing back a removed field adds a `NOT NULL` column to a table with rows. Make the field nullable in an earlier migration before you remove it |
| It stops halfway                                | Each migration has its own transaction. Run `showmigrations`, fix the cause and run it again                                                      |

Often you don't have to undo anything. Old code ignores a new table or a new nullable column, so
rolling back the code is enough. A new `NOT NULL` column is different: Django drops the
default from the database after it fills the rows, and the old code can't insert any more. Use
`db_default=` (Django 5.0 and later), which stays in the database. With it, the same insert
worked in our test.

When the old code doesn't fit the new schema, it takes two releases. First release the new code
once more with the undo as its release command, then release the old code:

```text
# Procfile, for this one release
web: gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 2
release: python manage.py migrate shop 0002 --noinput
```

```bash
gregale deploy --name my-django-app --rollout immediate --wait
```

Between the two, the running version meets a schema it doesn't expect. Pick a quiet hour or show a
maintenance page.

## What happens to orders after a PostgreSQL restore?

**You get back everything up to the moment you choose. Orders that came in later are only in
the old database.** We tried it on Gregale on December 26, 2026, with a small shop. The first
order had a delivery note, "leave at the side door". Then we shipped a version whose migration
dropped the column with the notes.

| Step                                                  | What happened                                                                    |
| ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| The migration ran, with the old version still online  | From that second, all requests to the old version failed: 33 of 33               |
| The new version got 1% of visitors, then 10%          | It worked, so nothing stopped it. The old version was the broken one             |
| A customer placed another order                       | Saved                                                                            |
| We stopped the new version                            | The old version had all visitors again, and still failed every time              |
| We tried to go back one more version                  | Refused, with the reason and the exact restore command                           |
| We restored the database to just before the migration | A new database, ready after 20 seconds                                           |
| We connected the app to it and restarted the app      | Orders worked again, and the note was back. The order placed after was not there |

Two things are worth knowing before your own bad day:

- **Sending an update to 1% of visitors doesn't protect you from this.** Code can be tried on a
  few visitors. A dropped column is gone for all of them at once.
- **Going back to the old code doesn't help.** The old code is what needs the column.

We had seen the same with plain Postgres before. In three local runs on PostgreSQL 16.15, the
copy had the `side door` note, and only the original had the second order, over 750 cents. You
can repeat that one on your laptop with [our script](https://github.com/gregale-dev/postgres-migration-rollback-demo/blob/main/recovery_demo.py)
and compare it with [our result](https://github.com/gregale-dev/postgres-migration-rollback-demo/blob/main/recovery-result.json).

## The commands we used

When you ask to go back past a migration, Gregale stops and tells you what to do first:

```text
This rollback crosses release commands that ran after its target last served:
  v3  succeeded  started 2026-12-26T11:28:44Z
A rollback does not undo them; the target would run against their changes.
To undo database changes first, restore each database to a new one and attach it:
  gregale postgres restore ce97… --name orders-before-v3 --point-in-time 2026-12-26T11:28:44Z
```

So copy that line. It has the right second in it already:

```sh
gregale postgres restore orders --name orders-before-v3 --point-in-time 2026-12-26T11:28:44Z
gregale postgres get orders-before-v3          # wait for "ready"
```

The app still uses the old database. Move it over by hand:

```sh
gregale postgres bindings list orders          # shows the ID of the app's connection
gregale postgres bindings delete BINDING_ID
gregale postgres attach orders-before-v3 my-api --env DATABASE_URL --access read_write
gregale app restart my-api
```

Do the same for the connection of your migration step, if it has its own. The app can't reach
a database between the second and the last line. That took a few seconds for us, so have all
the lines ready before you start.

**Then change the name in `gregale.yaml` too.** Ours still named the old database, and the next
deploy was refused. That is better than a deploy that quietly goes back to the old data.

## Bring the later orders over

The old database is untouched. Read what came in after the restore point, and add those rows to
the new one:

```sh
gregale postgres query orders "select * from orders where created_at > '2026-12-26 11:28:44+00'"
```

Match them by something from outside, such as the payment ID, and look for double entries
before you write. If only a few rows were lost and the rest of the app works, turn it around:
stay on the live database and [copy the lost rows into
it](/articles/undo-bad-delete-postgres-point-in-time-restore).

## Drop a column without any of this

The better way needs two deploys and no courage. First ship code that doesn't use the column.
When everybody is on it, ship the migration that drops the column.

We did that next, on the restored database. During the second deploy we read the orders twice a
second, while 99% of visitors still had the version before. **All 79 requests worked.** The old
version no longer asked for the column, so it didn't matter that it was gone.

The same order works for a new name or a new type: add the new column, fill both, move the code
over, and remove the old one last.
[Our guide to renaming a column](/articles/rename-postgres-column-rolling-deploy) shows each
step.

## What the plans allow

- **Restore window:** Hobby, Pro and Scale have a 7-day restore window. On Gregale, the Free
  plan has no managed PostgreSQL.
- **Number of databases:** the copy counts as one. You can have 1 on Hobby, 3 on Pro, 10 on
  Scale. If you are at the limit, one restore may go [one
  over](/docs/postgres-point-in-time-restore#the-copy-and-your-plans-database-limit) for 7
  days, so this works on Hobby too. After that, keep one of the two.
- **Size:** our database had three rows. A big one can take longer. Try a restore of your own
  before you need it.

## How other platforms handle it

On all of these, going back to an older version of the app and going back in the database are
two separate steps:

| Platform | What going back with the app does                                                                                                | How you get old data back                                                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gregale  | The old version is online in seconds. If a migration ran in between, it stops and says so                                        | A copy as of any second of the last 7 days. The refusal has the command, with the right time in it                                                                                                                      |
| Heroku   | A [release rollback](https://devcenter.heroku.com/articles/releases) brings back the earlier build and settings                  | [Postgres rollback](https://devcenter.heroku.com/articles/heroku-postgres-rollback) makes a second database. The time is exact to the minute, and it takes from several minutes to several hours, depending on the size |
| Railway  | A [deployment rollback](https://docs.railway.com/deployments/deployment-actions) brings back the earlier image and its variables | With [point-in-time recovery](https://docs.railway.com/volumes/point-in-time-recovery) on, a second Postgres service. The window is about 4 weeks                                                                       |
| Render   | A [service rollback](https://render.com/docs/rollbacks) brings back an earlier deploy and some settings. Disks stay as they are  | [Paid Postgres](https://render.com/docs/postgresql-backups) can be restored to a second database. The window is 3 days on Hobby and 7 days on Pro and higher                                                            |

Checked against each vendor's public documentation on December 26, 2026.

## Next steps

- [Copy lost rows back into a live database](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Give the migration its own database login](/docs/postgres-migration-role-vs-app-role),
  so the website can never change a table
- [Safe releases on Gregale](/features/database-rollbacks), and
  [how updates and migrations run](/docs/releases)
- [Managed PostgreSQL](/docs/postgres), and [what each plan includes](/pricing)
