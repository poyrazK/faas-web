**To roll back a Django migration, run `python manage.py migrate` with the app
and the last migration you want to keep: `python manage.py migrate shop 0002`
unapplies every `shop` migration after 0002, and `python manage.py migrate shop
zero` unapplies all of them.** Run it from the code that still contains the
newer migration files. It changes the schema back, but it can't bring back data
the migration deleted.

In production, the first question is whether to unapply anything. Often the
old code runs fine on the new schema, and rolling back the code is enough.

## Which rollback do you need?

| What happened                                       | Do this                                                                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| The migration exists only on your machine           | `migrate shop 0002`, delete the file, change the model, run `makemigrations` again                                         |
| `migrate` failed with an error on PostgreSQL        | Usually nothing: Django runs a migration in one transaction, so a failed one leaves no trace. Check with `showmigrations`. |
| Deployed, and it only **added** tables or columns   | [Roll back the code](#old-code-on-the-new-schema) and leave the schema alone                                               |
| Deployed, and the old code breaks on the new schema | [Unapply it from the new code](#unapply-a-migration-in-production), then roll back the code                                |
| Deployed, and it **deleted** data you need          | [Restore the data](#get-deleted-data-back) from a backup or a point in time                                                |
| The schema is right, but Django's history is wrong  | `migrate shop 0002 --fake` changes only the history. Compare the tables first.                                             |

## Roll back a migration, step by step

```bash
python manage.py showmigrations shop         # applied migrations are marked [X]
python manage.py migrate shop 0002 --plan    # what would run, without running it
python manage.py sqlmigrate shop 0003 --backwards   # the SQL that undoes 0003
python manage.py migrate shop 0002           # unapply, newest first
```

Run `--plan` every time. It marks a step that can't be undone before you have
changed anything:

```text
Planned operations:
shop.0004_fill
    Raw Python operation -> IRREVERSIBLE
shop.0003_drop
    Undo Remove field price from project
```

If migrations in other apps depend on the one you unapply, Django unapplies
those too, and the plan lists them.

## Why a rollback fails or does nothing

We ran each of these with Django 5.2 against PostgreSQL:

| What you see                                                                     | Cause                                                                                                                    | Fix                                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `No migrations to apply.` and the schema is unchanged                            | You ran it from the old code. The newer migration files aren't there, so Django doesn't know there is something to undo. | Run it from the release that contains them                                                                         |
| `IrreversibleError: Operation <RunPython …> in shop.0004_fill is not reversible` | A `RunPython` or `RunSQL` step has no reverse                                                                            | Pass a second function, or `migrations.RunPython.noop` when there is nothing to undo; `RunSQL` takes `reverse_sql` |
| `column "price" of relation "shop_project" contains null values`                 | Undoing a removed field adds a `NOT NULL` column without a default to a table that has rows                              | Before you remove a field, make it nullable or give it a default in an earlier migration                           |
| The rollback stops halfway                                                       | Each migration has its own transaction: 0004 was undone, 0003 failed                                                     | Run `showmigrations`, fix the cause and run the same command again                                                 |

A removed field comes back empty. In our test a price of 42 was `NULL` after
the column returned. The values are gone from the table, and only a backup or a
restore has them.

## Old code on the new schema

For a short time every deploy runs old code against the new schema, because the
migration finishes before the last old process stops. A migration that survives
that also survives a code rollback:

- **New nullable column or new table:** the old code ignores it.
- **New `NOT NULL` column with `default=`:** the old code can't insert rows.
  Django fills the existing rows and then drops the default from the database,
  so an insert that doesn't name the column fails with `null value in column
"code" … violates not-null constraint`. Use
  [`db_default=`](https://docs.djangoproject.com/en/5.2/ref/models/fields/#db-default)
  (Django 5.0 and later), which stays in the database. With it, the same insert
  worked in our test.
- **Removed or renamed column:** the old code fails on the first query. Split
  it over two releases: first stop using the column, and drop it once you no
  longer need to go back.

This is why the two-release habit beats a good rollback plan. You rarely need
to unapply a migration that only adds things.

## Unapply a migration in production

The new code has the migration files, and the old code is what you want back. So
it takes two releases:

1. **Release the undo from the new code.** Restore the old models, but keep the
   migration files. Change the command that runs before the deploy from
   `migrate --noinput` to `migrate shop 0002 --noinput`.
2. **Release the old code.** Delete the migration files you undid and put the
   normal command back. If someone else may have applied them, keep the files
   and write a new migration that reverses the change instead.

Between the undo and the switch, the running version meets a schema it doesn't
expect, so expect errors for that time and pick a quiet hour, or show a
maintenance page.

On Gregale the command is the `release:` line in the `Procfile`. It is the only
place that receives `MIGRATION_DATABASE_URL`, the login that can change the
schema, so you can't unapply a migration from a laptop by accident:

```text
# Procfile, for this one release
web: gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 2
release: python manage.py migrate shop 0002 --noinput
```

```bash
gregale deploy --name my-django-app --rollout immediate --wait
```

`--rollout immediate` sends all traffic to the new version at once. The default
canary would keep the old version, which no longer fits the schema, serving for
longer.

When the old code does fit, go back without touching the database:

```bash
gregale rollback my-django-app --to v41 --acknowledge-releases
```

A plain rollback changes the code and never the schema. Gregale refuses one that
crosses a later migration until you pass `--acknowledge-releases`, which is your
confirmation that v41 works with the current tables
([Safe releases](/docs/releases#releases-that-change-the-database)).

## Get deleted data back

Restore a copy from just before the migration next to the live database, then
copy over the rows or the column you lost. The live database keeps everything
written since:

```bash
gregale postgres restore my-django-app-postgres \
  --name before-migration --point-in-time 2026-12-25T14:05:00Z
```

Paid plans keep seven days of history. `gregale release summary <id>` shows when
the migration started; aim just before that time. See
[Restore to a point in time](/docs/postgres-point-in-time-restore), and
[Undo a bad DELETE](/articles/undo-bad-delete-postgres-point-in-time-restore)
for copying the rows back.

Elsewhere the approach is the same with your host's restore or your last
`pg_dump`: into a second database, never over the live one.

## Set up Django so migrations are safe to deploy

Run `migrate` once per release, before traffic moves, with its own database
login. Add `gunicorn`, `dj-database-url`, and `psycopg[binary]` to
`requirements.txt`, then:

```text
# Procfile
web: gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 2
release: python manage.py migrate --noinput
```

```python
# settings.py
import os
import dj_database_url

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = os.environ.get("DJANGO_DEBUG") == "1"
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",")

DATABASES = {
    "default": dj_database_url.parse(
        os.environ.get("MIGRATION_DATABASE_URL") or os.environ["DATABASE_URL"],
        conn_max_age=0,
    )
}
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
```

```bash
gregale deploy --create-only --name my-django-app
gregale add postgres --app my-django-app --with-migrations
gregale env set --app my-django-app DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(50))')" DJANGO_ALLOWED_HOSTS="my-django-app.gregale.app"
gregale deploy --name my-django-app --wait
```

If `migrate` fails, the deploy stops and the previous version keeps serving.
Add `access: public` to `gregale.yaml` when visitors should reach the site;
on Hobby and above a new app otherwise asks for a Gregale API key. Or start from
a working project:

- [Deploy the Django and Postgres starter on Gregale](/deploy?repo=https://github.com/gregale-dev/django-postgres)

## How hosts run Django migrations

_Gregale publishes this page. The other hosts' behavior was checked in their
docs on December 25, 2026._

| Host        | Command before traffic moves                                                      | What a rollback changes                                                                           |
| ----------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Gregale** | `release:` in a `Procfile`, with a separate migration login                       | The code. It asks first when a migration lies in between.                                         |
| **Heroku**  | [`release:` in a `Procfile`](https://devcenter.heroku.com/articles/release-phase) | [The code and config vars](https://devcenter.heroku.com/articles/releases) of the earlier release |
| **Render**  | [Pre-deploy command](https://render.com/docs/deploys) on paid services            | [The service's deploy](https://render.com/docs/rollbacks), and it turns off automatic deploys     |
| **Railway** | [Pre-deploy command](https://docs.railway.com/deployments/pre-deploy-command)     | The deployment                                                                                    |
| **Fly.io**  | [`release_command` in `fly.toml`](https://fly.io/docs/reference/configuration/)   | You deploy an earlier image                                                                       |

None of them unapplies your migrations for you, so the steps above hold on every
host.

Next: [Deploy a Django app](/docs/deploy-django),
[Run database migrations on deploy](/docs/postgres-migrations) and
[Undo a migration in 12 other tools](/articles/rollback-code-and-database).

Sources: [Django: reversing migrations](https://docs.djangoproject.com/en/5.2/topics/migrations/#reversing-migrations),
[migrate and sqlmigrate](https://docs.djangoproject.com/en/5.2/ref/django-admin/#django-admin-migrate),
checked December 25, 2026. The errors come from our own runs with Django 5.2.20
and PostgreSQL 19 (PGlite), not from a production database.
