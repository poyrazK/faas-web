# Migrate a Django app from SQLite to PostgreSQL without changing existing IDs

Build the PostgreSQL schema with Django migrations, load the SQLite rows with their primary keys intact, and verify the routes that use those keys. If deleted IDs must stay retired, also carry over the old SQLite sequence's high-water mark. Keeping only the largest surviving ID is not always enough.

For example, suppose projects **7** and **120** still exist, and a task points to project **120**. You once issued project **500**, then deleted it. The migration should leave both existing project URLs intact, preserve the task's foreign key, and keep `/projects/500` missing. The first new project should get an ID above **500**.

## The short version

The usual way to move a Django app's data from SQLite to PostgreSQL:

1. Export the data from SQLite: `python manage.py dumpdata --natural-foreign --exclude contenttypes --exclude auth.permission --indent 2 -o data.json`. Leave out `--natural-primary` for models whose URLs use their IDs, so the IDs are exported too.
2. Install a PostgreSQL driver (`pip install "psycopg[binary]"`) and point `DATABASES["default"]` at PostgreSQL with `"ENGINE": "django.db.backends.postgresql"`.
3. Create the schema on PostgreSQL: `python manage.py migrate`.
4. Load the data: `python manage.py loaddata data.json`. Django resets each loaded table's sequence to its largest ID afterwards.
5. Check the pages and relationships that depend on those IDs before switching traffic.

Step 4 sets each sequence to the largest ID that still exists. If you deleted rows with higher IDs and those IDs must never be reused, carry over the old high-water mark as well; [why keeping the old sequence value matters](#why-keeping-the-old-sequence-value-matters) explains it. Below: [what to do when `loaddata` fails](#when-loaddata-fails), [getting the rows into a hosted database](#move-a-real-app-to-gregale), and a sample app that rehearses the whole move.

## When loaddata fails

`loaddata` runs in one transaction, so after an error the tables are as empty as before. Fix the cause and run it again. We produced each of these with Django 5.2 and PostgreSQL 17:

| Error | Cause | Fix |
| --- | --- | --- |
| `duplicate key value violates unique constraint "django_content_type_app_label_model_…_uniq"` | `migrate` already created the content types, with other IDs than your export has | Export again with `--natural-foreign --exclude contenttypes --exclude auth.permission` |
| `Could not load shop.Profile(pk=5): duplicate key value violates unique constraint "shop_profile_user_id_key"` | A `post_save` signal created the row while its parent was loading | Skip the signal for fixtures: Django passes `raw=True` to it, so test `if created and not raw` |
| `value too long for type character varying(20)` | SQLite doesn't enforce `max_length`; PostgreSQL does | Shorten the values in SQLite, or raise `max_length` and migrate |
| `insert or update on table "shop_task" violates foreign key constraint` | A row points to a parent that no longer exists | List such rows with `sqlite3 db.sqlite3 "pragma foreign_key_check"`, then delete or repair them |
| `UnicodeDecodeError: 'utf-8' codec can't decode byte` at position 0 | `dumpdata > data.json` in Windows PowerShell wrote UTF-16 | Write the file with `-o data.json` |

A large export can also run out of memory, because `loaddata` reads a JSON file as a whole. Use one object per line instead: `dumpdata … --format jsonl -o data.jsonl`. For tables with millions of rows, [pgloader](/articles/sqlite-to-postgres-pgloader-migration) copies the data without Django.

## Move a real app to Gregale

On Gregale, only an app's release command receives a login that may create tables, so you can't run `migrate` against the hosted database from your laptop. Build the finished PostgreSQL database locally, check it there, then import it in one step:

1. Run `migrate` and `loaddata` against a local PostgreSQL, as in the short version.
2. If deleted IDs must stay retired, raise the sequence while the database is still yours alone. Use the value from `select name, seq from sqlite_sequence`:

   ```sql
   select setval(pg_get_serial_sequence('shop_project', 'id'), 500);
   ```

3. Start your app on this database and check the pages that use old IDs.
4. Dump it. The dump carries the tables, the rows, Django's migration history and the sequence values:

   ```sh
   pg_dump "$LOCAL_DATABASE_URL" -Fc --no-owner --no-acl -f app.dump
   ```

5. Import the file with the small app from [Move an existing PostgreSQL database](postgres-import.md). It restores in one transaction and prints each table's row count.

Your app's next release runs `migrate` as usual and finds nothing to apply. In our test the restored copy kept projects 7 and 120, reported `No migrations to apply`, and gave the next project ID 501.

A new app on Hobby and above asks for a Gregale API key. When you are ready for visitors, put `access: public` in `gregale.yaml` and deploy.

## Rehearse with the sample Django app

[Download the Django SQLite cutover starter](/examples/django-sqlite-postgres.zip) and unpack it. It contains a synthetic fixture and sequence manifest exported from one consistent SQLite snapshot. The checked-in example contains neither a live database nor customer data.

You need the [Gregale CLI](install.md), Python 3 for the smoke script, and room for a disposable app and managed PostgreSQL database. Use a unique name. Run these from the starter directory:

```sh
APP=your-unique-django-cutover-demo
DB="$APP-db"
gregale deploy --name "$APP" --create-only --require-authn
gregale postgres create "$DB" --postgres-major 17 --class development --scale-to-zero
gregale postgres get "$DB"
```

When the database is ready, bind it with two separate credentials and deploy:

```sh
gregale postgres attach "$DB" "$APP" --env DATABASE_URL --access read_write
gregale postgres attach "$DB" "$APP" --env MIGRATION_DATABASE_URL --access migration
gregale postgres bindings list "$DB"   # wait until both are ready
gregale deploy --name "$APP" --require-authn --rollout immediate --wait
```

`attach` returns before the credential exists, and a deploy that starts too early runs without the variable.

Immediate routing is for this disposable app only. Keep request authentication enabled: the sample does not implement end-user accounts. The release command runs `migrate`, imports only the bundled demo fixture into an empty target, checks the imported IDs and relationship, and records a receipt. On a redeploy, the receipt prevents the same fixture from being loaded or the sequence from being reset again. The API uses only `DATABASE_URL`; see [separate the migration and runtime roles](postgres-migration-role-vs-app-role.md).

## Check the old links, retired link, and first new ID

Use the HTTPS platform URL from the deploy and export a request credential for the disposable app's owning workspace as `FAAS_TOKEN`. Do not put the credential in the starter or send it to a custom endpoint.

```sh
python3 smoke.py "https://YOUR-APP.gregale.app" v1
```

This checks that the app serves project IDs **7** and **120**, task **21** still points to **120**, and `/projects/500` returns the app's own 404. It posts a project, expects an ID greater than **500**, and reads the row back. It also checks that the serving process did not receive the migration binding and that an anonymous request is denied.

To check a redeploy, change the `revision` literal in `cutover/urls.py` from `v1` to `v2`, deploy to the same disposable app and database, then run:

```sh
gregale deploy --name "$APP" --require-authn --rollout immediate --wait
python3 smoke.py "https://YOUR-APP.gregale.app" v2
```

The v2 check reads the exact project written by v1, using its local `marker.json` receipt. Do not delete the receipt to retry an uncertain POST: use a fresh disposable setup if the write's outcome is unknown.

**Verified on Gregale:** The old IDs and foreign key were unchanged, project 500 still returned 404, and the first new project got ID 501. It was readable after a second deployment. Both releases kept the migration credential out of the serving process. The test used synthetic data, not a live Replit or Fly.io app.

## Why keeping the old sequence value matters

Django's SQLite `AUTOINCREMENT` IDs track a high-water mark in [`sqlite_sequence`](https://sqlite.org/autoinc.html). Deleting ID 500 leaves that value in place. On PostgreSQL, Django's fixture loader resets generated sequences based on the **largest imported row**. For this fixture, the usual reset would leave the next project ID at 121, so automatic inserts could eventually assign 500 again.

The example records the SQLite floor from the same frozen snapshot that produced `rows.json`. After running `loaddata`, and before allowing any target writes, it sets each allowlisted PostgreSQL sequence to at least the source floor, the largest imported ID, and the target sequence's pre-load position if it has already issued an ID. For the sample, that makes the first new project ID **501**. PostgreSQL [sequence changes](https://www.postgresql.org/docs/17/functions-sequence.html) are visible immediately and do not roll back, so fence target writers during the import and do not re-run `loaddata` during ordinary deploys.

To regenerate and inspect the synthetic fixture locally, create a virtual environment, install `requirements.txt`, then run `python export_demo.py /path/to/empty-directory`. Compare `floors.json` with the primary keys in `rows.json`.

## Cut over a real app

1. **Inventory the data and URLs.** Keep explicit primary keys for models whose routes use them. Do not use `dumpdata --natural-primary` for those models; it can omit their primary keys. Use natural foreign keys selectively for generated objects such as content types where appropriate, and rehearse auth, permissions, custom managers, and relationships on a private target. Django's [fixture commands](https://docs.djangoproject.com/en/5.2/ref/django-admin/#dumpdata) explain the export options, including `--all` to bypass a filtering default manager.
2. **Fence source writes and take a final consistent backup.** Include committed WAL-backed changes using [SQLite's backup API](https://www.sqlite.org/backup.html), rather than copying just the database file from a running service. Capture the rows and the ID floor from the same snapshot. Keep the export, credentials, and real customer data out of Git, container images, and build artifacts.
3. **Import once into a private, writer-fenced target.** Run schema migrations first. Validate row counts, representative rows, and exact IDs and relationships; then restore historical floors where needed. The starter's loader and receipt are specific to the synthetic fixture; adapt and test a separate import for your models. This handles ordinary auto-assigned integer IDs, not manual rewrites of IDs or slug changes.
4. **Switch traffic last.** Verify representative URLs, a retired URL, and the first new write with staging data. Keep the old source read-only through the cutover. If you switch back after accepting new writes, reconcile them before the old system is allowed to write again.

For more on the hosting transition, see [deploy Django](deploy-django.md), [migrate from Replit](migrate-from-replit.md), or [migrate from Fly.io](migrate-from-fly.md). When you are done with the disposable exercise, remove only the app and database you created:

```sh
gregale app delete "$APP" --delete-bindings
gregale postgres delete "$DB"
```
