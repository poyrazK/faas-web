# Move an existing PostgreSQL database to Gregale

**Restore the dump from a release command, not from your laptop.** Only an
app's release command receives the `migration` credential, the one that may
create tables. `gregale postgres connect` refuses that credential, and the
`DATABASE_URL` login answers `permission denied for schema public`. This page
gives you a small import app that runs `pg_restore` where the credential is,
copies everything in one transaction and prints every table's row count.

You run it twice: once as a rehearsal while the old host keeps serving, and
once more with writes stopped, just before you move traffic.

## Check the old database first

```sql
show server_version;
select pg_size_pretty(pg_database_size(current_database()));
select extname, extversion from pg_extension order by 1;
select schemaname, count(*) from pg_tables
where schemaname not in ('pg_catalog', 'information_schema') group by 1;
```

| Check | What it decides |
| --- | --- |
| Version | The new database must be at least as new as the old one. Gregale offers PostgreSQL 15 to 18 and creates **16** unless you pass `--postgres-major`. This page uses 18 throughout. |
| Size | It has to fit your plan's storage: 1 GiB on Hobby, 5 GiB on Pro, 20 GiB on Scale. A release command stops after 10 minutes; in our test 878 MB took 30 seconds. |
| Extensions | The dump recreates them. If one isn't available, the restore stops and names it, so you find out in the rehearsal. |
| Schemas | The app's `DATABASE_URL` login reads and writes the `public` schema. If your app uses other schemas, plan for that before you move. |

A dump contains no roles or passwords. Gregale creates its own logins, one per
binding, so nothing needs to be recreated by hand.

## 1. Create the app and its database

From your app's repository:

```sh
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

This creates the app without deploying it, creates a database named
`my-api-postgres`, and binds it twice: `DATABASE_URL` for the running app and
`MIGRATION_DATABASE_URL` for its release command. Managed PostgreSQL starts on
the Hobby plan ([plans](postgres.md#plans)).

## 2. Get the import app

[Download the import app](/examples/postgres-import.zip) and unpack it **outside
your repository**: with a second app inside it, `gregale deploy` treats the
repository as a project of several apps. It has four files that matter.

`gregale.yaml` runs the import as a release command and declares the database,
so the deploy waits until the credential is ready:

```yaml
release:
  command: sh restore.sh
databases:
  - database: my-api-postgres # your database's name on Gregale
    env: MIGRATION_DATABASE_URL
    access: migration
```

`Dockerfile` installs the PostgreSQL tools. Keep their version equal to the
database's major version:

```dockerfile
FROM alpine:3.23
RUN apk add --no-cache postgresql18-client curl busybox-extras
WORKDIR /import
COPY restore.sh counts.sql ./
RUN mkdir www && echo "import app" > www/index.html
CMD ["sh", "-c", "httpd -f -p ${PORT:-8080} -h www"]
```

`restore.sh` streams the dump into `pg_restore`:

```sh
#!/bin/sh
set -euo pipefail

tables=$(psql "$MIGRATION_DATABASE_URL" -XAtc \
  "select count(*) from pg_tables where schemaname = 'public'")
clean=""
if [ "$tables" != "0" ]; then
  if [ "${REPLACE:-no}" != "yes" ]; then
    echo "public already has $tables tables, nothing to do"
    exit 0
  fi
  clean="--clean --if-exists"
fi

if [ -n "${DUMP_URL:-}" ]; then
  curl -fsSL "$DUMP_URL"
else
  pg_dump "$OLD_DATABASE_URL" -Fc --no-owner --no-acl
fi | pg_restore $clean --no-owner --no-acl --exit-on-error \
       --single-transaction -d "$MIGRATION_DATABASE_URL"

vacuumdb --analyze-only --schema=public -d "$MIGRATION_DATABASE_URL"
psql "$MIGRATION_DATABASE_URL" -XAtf counts.sql
```

`counts.sql` counts the rows of every table. You run the same file against the
old database and compare:

```sql
select format('select %L, count(*) from %I.%I',
              schemaname || '.' || tablename, schemaname, tablename)
from pg_tables
where schemaname not in ('pg_catalog', 'information_schema')
order by schemaname, tablename \gexec
```

## 3. Give it the data

| Source | Use it when | Plans |
| --- | --- | --- |
| A dump file at an HTTPS URL (`DUMP_URL`) | The old host hands out a download link, or you can run `pg_dump` yourself | Hobby and up |
| The old database itself (`OLD_DATABASE_URL`) | The old database accepts connections from the internet | Pro and Scale, which can open its port |

### From a dump file

Take a custom-format dump with a `pg_dump` at least as new as the old server.
Use the old host's direct connection string, not a pooled one:

```sh
pg_dump "$OLD_DATABASE_URL" -Fc --no-owner --no-acl -f app.dump
```

Any HTTPS link that needs no extra headers works, such as a signed S3 URL. If
you have no such link, use a private Gregale bucket. From the import folder:

```sh
gregale deploy --create-only --name my-api-import
gregale add bucket dumps --app my-api-import
gregale bucket list my-api-import                                  # prints BUCKET_ID
gregale bucket upload my-api-import BUCKET_ID app.dump ./app.dump  # key first, then file
gregale bucket sign my-api-import BUCKET_ID app.dump --expires 15m
gregale env set --app my-api-import DUMP_URL="<the signed URL>"
```

A signed URL lasts 15 minutes at most, so sign it right before the deploy.

### Straight from the old database

This skips the file. Apps reach other hosts on ports 80 and 443 only, so open
the port in your connection string first (Pro and Scale):

```sh
gregale deploy --create-only --name my-api-import
gregale app egress-ports add my-api-import 5432
gregale env set --app my-api-import OLD_DATABASE_URL="postgres://..."
```

If the old host only lets listed addresses in, use a dump file instead.

## 4. Run the rehearsal

From the import folder:

```sh
gregale deploy --name my-api-import --wait
gregale app tasks my-api-import                 # newest first; copy its ID
gregale app tasks show my-api-import TASK_ID
```

The task's output ends with the row counts:

```text
Status:            succeeded
Duration:          4.8s

--- stdout ---
public.customers|20000
public.orders|200000
```

Compare them with the old database. No output from `diff` means they match:

```sh
psql "$OLD_DATABASE_URL" -XAtf counts.sql > old.txt
# save the task's count lines as new.txt
diff old.txt new.txt
```

If something goes wrong, the restore is rolled back and the database is left as
it was:

| Message | Cause and fix |
| --- | --- |
| `unrecognized configuration parameter "transaction_timeout"` | The tools are newer than the database, for example version 18 tools with a version 16 database. Use the same major version for both. |
| `unsupported version (1.16) in file header` | The dump was made by a newer `pg_dump` than the `pg_restore` in the image. Raise the version in the `Dockerfile` and the database. |
| `MIGRATION_DATABASE_URL: parameter not set` | The app has no ready migration binding. Declare the database in `gregale.yaml` as above instead of attaching it by hand. |
| `curl: (22) The requested URL returned error: 403` | The signed URL expired. Sign it again and set `DUMP_URL`. |
| `public already has 12 tables, nothing to do` | An earlier import or your app's migrations filled the database. See [the final copy](#6-make-the-final-copy). |

## 5. Test your app on the copy

Deploy your app and check it on its `gregale.app` address. Its migration
history came with the dump, so its own release command finds nothing to redo:

```sh
gregale deploy --name my-api --wait
gregale postgres query my-api-postgres --app my-api "select count(*) from orders"
```

Create a record through the app as well. That proves the running app can write
and that its ID sequences continue after the highest old ID. The final copy
replaces whatever you add now.

## 6. Make the final copy

1. Run the same version of your code on both sides, so no migration exists on
   only one of them.
2. Stop writes on the old host: web traffic, workers and scheduled jobs.
3. Take a fresh dump, upload it to the same key and sign it again. With
   `OLD_DATABASE_URL` there is nothing to prepare.
4. Import it over the rehearsal copy:

   ```sh
   gregale env set --app my-api-import DUMP_URL="<the new signed URL>" REPLACE=yes
   gregale deploy --name my-api-import --wait
   ```

5. Compare the row counts with the old database, then move traffic.

`REPLACE=yes` drops and recreates everything the dump contains, still in one
transaction: if the import fails, the rehearsal copy is untouched. A table that
exists only on Gregale is kept.

## 7. Remove the import app

The bucket holds a complete copy of your data, so delete it with the app:

```sh
gregale bucket purge my-api-import BUCKET_ID --yes
gregale bucket delete my-api-import BUCKET_ID --yes
gregale app delete my-api-import --yes --delete-bindings
```

The database and its tables stay. Your app's own `MIGRATION_DATABASE_URL` can
change the imported tables, because migration logins share one owner role.

## Large databases

A release command has 10 minutes. Time the rehearsal, and leave a margin for the
final copy. If it doesn't fit, `pg_dump --exclude-table-data=public.events`
leaves out the rows of a large table your app can live without at first. You can
also move only the app and keep the database where it is, by opening its port
with `gregale app egress-ports add my-api 5432` on Pro and Scale.

## Verified on Gregale

We ran this procedure on December 25, 2026 with synthetic data:

| Test | Result |
| --- | --- |
| 55 MB from PostgreSQL 17 into 18: 220,000 rows, an enum, a view, a GIN index, `citext` and `pg_trgm` | Imported in 4.8 seconds with equal row counts. The next insert got ID 20,001, after 20,000 old rows. |
| The same import again with `REPLACE=yes`, after deleting 3,000 rows at the source | 4.7 seconds, 197,000 orders instead of 200,000 |
| A direct copy of 878 MB: 4,000,000 rows and three indexes, both databases on Gregale in one region | 30 seconds |
| Version 18 tools with a version 16 database | Refused at the first statement, nothing imported |
| A schema change by the main app after the import app was deleted | Succeeded |

A dump file that was cut in half also failed cleanly and left an empty database;
we tried that one on a local PostgreSQL 17. We have not tested databases above
1 GB, or a live database at each of the hosts below.

## Host-specific steps

How to get the dump, stop writes and switch traffic, host by host:
[Heroku](migrate-from-heroku.md),
[Railway](migrate-from-railway.md),
[Render](migrate-from-render.md),
[Fly.io](migrate-from-fly.md),
[Vercel](migrate-from-vercel.md),
[Google Cloud Run](migrate-from-cloud-run.md),
[DigitalOcean](migrate-from-digitalocean.md),
[Koyeb](migrate-from-koyeb.md),
[Northflank](migrate-from-northflank.md) and
[Replit](migrate-from-replit.md).
For a Django app on SQLite, see
[Migrate Django from SQLite to PostgreSQL](migrate-django-sqlite-to-postgres.md).
