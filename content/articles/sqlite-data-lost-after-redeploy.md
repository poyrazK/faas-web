**A SQLite database disappears after a redeploy because the app wrote it to the container's own disk, and the new version starts in a fresh container.** That happens on Railway, Render, Heroku, Cloud Run, DigitalOcean App Platform and most other app hosts. If the old container is already gone, so is the data, unless the file was on a volume or you have a copy. If you haven't redeployed yet, the file is still in the running container: copy it out before you do anything else. To stop it for good, mount a volume at the exact path the app writes to, or move the records to a managed database.

| Your situation                              | Do this                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The app is running and still shows the data | [Copy the file out now](#copy-the-data-out-before-the-next-deploy), before any deploy, restart or settings change |
| The data vanished after a deploy            | [Check these four places](#is-the-data-really-gone), then restore your last backup                                |
| The data went back to an old version        | [A database file is in your Git repository or image](#the-data-went-back-in-time)                                 |
| You added a volume and still lose data      | [The app writes somewhere else](#you-have-a-volume-and-still-lose-data)                                           |
| You want it to never happen again           | [Keep it on a volume](#keep-it-on-the-same-platform) or [move it to a database](#move-the-data-off-the-instance)  |

## Copy the data out before the next deploy

Don't restart the service and don't change a setting: on most hosts both
replace the container. Open a shell in the running one and make a clean copy
first:

```bash
sqlite3 /app/data/app.db "VACUUM INTO '/tmp/copy.db'"
```

If the container has no `sqlite3` command, Python can do the same:

```bash
python3 -c "import sqlite3; sqlite3.connect('/app/data/app.db').backup(sqlite3.connect('/tmp/copy.db'))"
```

Then download `/tmp/copy.db` to your computer:

- **Railway:** `scp <your-domain>@ssh.railway.com:/tmp/copy.db ./copy.db`, after
  you [register an SSH key](https://docs.railway.com/cli/ssh).
- **Render:** `scp -s` with the address from the service's **Connect** menu, on
  [paid services](https://render.com/docs/ssh). Free web services have no shell.
- **Heroku:** `heroku ps:copy /tmp/copy.db --app my-api`
- **Fly.io:** `fly ssh sftp get /tmp/copy.db ./copy.db --app my-api`
- **Docker on your own server:** `docker cp my-container:/tmp/copy.db ./copy.db`

**Don't copy only the `.db` file.** Many frameworks open SQLite in WAL mode,
where new rows first go to a second file that ends in `-wal`. We wrote 500 rows
in WAL mode and copied the live database in four ways:

| How we copied it                                                         |           Rows in the copy |
| ------------------------------------------------------------------------ | -------------------------: |
| `app.db` alone                                                           | 0: "no such table: orders" |
| `app.db`, `app.db-wal` and `app.db-shm` together, with no writes running |                        500 |
| `sqlite3 app.db ".backup 'copy.db'"`                                     |                        500 |
| `VACUUM INTO 'copy.db'`                                                  |                        500 |

The first copy didn't even contain the table: everything was still in the
`-wal` file. Test run on December 24, 2026 with SQLite 3.51.0.

## We lost 500 rows three times: when it happens

To see exactly when the rows disappear, we deployed one small Node.js app to
Gregale, our hosting platform, on December 28, 2026. It wrote 500 orders to a
SQLite file in `/tmp/data`. Then we did four things that happen to every app
and counted the rows after each one. After that we moved the same app to PostgreSQL and did it
again:

| What happened to the app          | Rows in SQLite | Rows in PostgreSQL |
| --------------------------------- | -------------: | -----------------: |
| No visitors for a minute or more  |            500 |                500 |
| The app went to sleep and woke up |          **0** |                500 |
| A restart, with no code change    |          **0** |                500 |
| A new version was deployed        |          **0** |                500 |

- **There was no error.** The app came back, created an empty table and answered 200. Nothing in the logs says that rows are missing, so people often notice days later.
- **A quiet test proves nothing.** The rows were still there after 75 seconds
  without a visitor. Test with a real redeploy.
- **A folder next to the code failed earlier.** With the file in `/app/data`, the
  first deploy stopped with `EACCES: permission denied, mkdir`, because the app
  doesn't run as root there. That error is good luck. Moving the file to `/tmp`
  makes the error go away, and the data with it.

The move had one trap. After its first sleep, the PostgreSQL version answered one
request with a 502: its database connection had been closed while the app slept, and
the `pg` library stops the whole process if nobody handles that. One line fixed
it, and the next three wake-ups answered 200 with all 500 rows:

```js
pool.on('error', (err) => console.log('idle connection closed:', err.message));
```

Add it on any host. A database that restarts closes your connections too.

## Is the data really gone?

Check these before you give up:

1. **An older container that still runs.** During a slow or failed deploy the
   previous version may still be up. Open a shell in it, not in the new one.
2. **A volume you forgot.** Look in the service's settings for a volume or disk,
   and compare its mount path with the path in your database settings.
3. **A snapshot of that volume.** Render keeps
   [daily disk snapshots](https://render.com/docs/disks) for seven days, but only
   for files under the disk's mount path. Railway has
   [volume backups](https://docs.railway.com/volumes/reference) if you set them
   up, and a deleted Railway volume can be restored for 48 hours.
4. **A copy on your side:** a development machine, an admin export, or a CSV
   someone downloaded.

If the file was on the container's own disk and none of these has it, there is
nothing left to recover. A Railway employee
[confirmed](https://station.railway.com/questions/lost-n8n-workflows-after-railway-redeplo-07e49b11)
that there is no snapshot or recovery window once a container is removed.

## What each platform does to local files

| Platform                         | When local files are lost                                                                                              | What survives                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Railway                          | Every deploy, including one Railway starts itself, such as its move to Railway Metal                                   | Files under a volume's mount path                                         |
| Render                           | Every redeploy or restart                                                                                              | Files under a persistent disk's mount path, on a paid service             |
| Heroku                           | Every deploy, config change and restart, and at least once a day unless a Fir app opts out. Each dyno has its own copy | Nothing: there is no disk to attach                                       |
| Fly.io                           | Every deploy                                                                                                           | Files on a Fly Volume, which lives on one server                          |
| Google Cloud Run                 | Whenever an instance stops. Files are kept in memory and count toward its limit                                        | Files on a mounted bucket or network share, neither of which suits SQLite |
| DigitalOcean App Platform        | Every deploy or container replacement                                                                                  | Nothing: there is no volume to attach                                     |
| Vercel                           | The code's folder is read-only, and `/tmp` belongs to one instance                                                     | Nothing                                                                   |
| Replit, published app            | Each publish starts from a fresh snapshot of the project                                                               | Replit's own database and storage                                         |
| Hugging Face Spaces              | Every restart or stop                                                                                                  | Files in an attached storage bucket                                       |
| Streamlit Community Cloud        | At any time: Streamlit doesn't guarantee local files                                                                   | Nothing                                                                   |
| Gregale                          | Every deploy and restart, and when an idle app parks                                                                   | Nothing: there is no disk to attach                                       |
| Coolify, Dokploy or plain Docker | Every time the container is recreated                                                                                  | Files in a named volume or a mounted folder                               |

## Where your framework puts the file

You may never have chosen a path. These are the defaults:

| Framework        | Default file                                                                 |
| ---------------- | ---------------------------------------------------------------------------- |
| Django           | `db.sqlite3` next to `manage.py`                                             |
| Rails 8          | `storage/production.sqlite3`, plus separate files for cache, queue and cable |
| Laravel          | `database/database.sqlite`                                                   |
| Flask-SQLAlchemy | `sqlite:///app.db` means `instance/app.db`, not the project folder           |
| Prisma           | The path in `DATABASE_URL`, for example `file:./dev.db`                      |
| n8n              | `/home/node/.n8n/database.sqlite`                                            |

Rails is the one people trip over, because it is ready for SQLite in
production: Kamal mounts `storage/` as a Docker volume. On another host that
volume isn't there, and Rails' own `database.yml` warns that many managed
services don't keep the disk.

Uploads have the same problem. Look for `media/`, `public/uploads` or `./data`,
and search the code before the next deploy:

```bash
grep -rniE "sqlite|upload|\./data" --exclude-dir=node_modules --exclude-dir=.git .
```

## The data went back in time

If the app comes back with old rows and not an empty database, a copy of the
file is in your repository or your Docker image. Every deploy puts that copy
back. Remove it from both:

```bash
git rm --cached db.sqlite3
printf '*.sqlite3\n*.db\n*.db-wal\n*.db-shm\n' >> .gitignore
printf '*.sqlite3\n*.db\n*.db-wal\n*.db-shm\n' >> .dockerignore
```

`git rm --cached` keeps the file on your computer. The rows are still in the Git
history, so if they contain customer data, treat that as a leak.

## You have a volume and still lose data

Nearly always the app writes next to the volume, not into it. The usual reasons:

- **A missing slash.** In SQLAlchemy, `sqlite:///data/app.db` with three slashes
  is a path relative to the working directory. `sqlite:////data/app.db` with four
  is `/data/app.db`. In our test, started from `/app`, the first one created
  `/app/data/app.db`. A volume mounted at `/data` never sees that file.
- **The mount path doesn't match the app's folder.** Railway puts the app in
  `/app`, so `./data` is `/app/data`. On Render's native runtimes the code is in
  `/opt/render/project/src`.
- **The file is created too early.** Neither Railway nor Render mounts the
  volume during the build or the pre-deploy command. A migration that runs there
  creates a database that is thrown away. Run it in the start command.
- **The folder doesn't exist or isn't writable.** Then SQLite stops with
  `unable to open database file`. Create the folder at startup, and check which
  user the container runs as.

Two commands in the running container settle it. The first lists every database
file with its last change, and the second shows which disk one of them is on:

```bash
find / \( -name '*.sqlite3' -o -name '*.sqlite' -o -name '*.db' \) -size +0 -not -path '/proc/*' -exec ls -la {} + 2>/dev/null
df -h /app/data/app.db
```

If `df` shows the container's root (`/`) under "Mounted on" and not your volume's
path, the file will be lost at the next deploy. After the fix, prove it: add a
row, redeploy, and look for the row.

## Keep it on the same platform

**Railway.** Attach a volume and mount it where the app writes, such as
`/app/data`. A service can have only one volume, can't run replicas with it, and
has a short downtime on every redeploy, because Railway won't mount one volume
into two deployments at once.

**Render.** Upgrade to a paid instance type and add a persistent disk at the
app's data path, for example `/opt/render/project/src/storage`. With Docker, use
a path under the Dockerfile's `WORKDIR`. A service with a disk runs one instance
and loses zero-downtime deploys.

**Fly.io.** Create a volume and mount it in `fly.toml`. It lives on one server
and Fly.io doesn't copy it to another, so keep backups elsewhere.

**Heroku, DigitalOcean App Platform, Cloud Run and Vercel.** There is no disk
that suits SQLite. Use a database service.

**Coolify, Dokploy or Docker.** Add a named volume:
`docker run -v app-data:/app/data …`

A volume keeps the data but ties the app to one instance. It also isn't a
backup: schedule a `VACUUM INTO` copy to storage somewhere else.

## Move the data off the instance

A managed database and object storage keep the data and let the app run more
than one instance, on any of these platforms.

- **Records:** move them to PostgreSQL. A Django app can follow
  [Migrate Django from SQLite to PostgreSQL](/docs/migrate-django-sqlite-to-postgres),
  which keeps existing IDs.
- **Files:** put uploads in an S3-compatible bucket.
  [Migrate Docker volume uploads to S3](/docs/migrate-docker-volume-uploads-to-s3)
  copies existing files and keeps their URLs.

SQLite is still a good choice for a single instance with a volume and a backup.
Move when you need a second instance, deploys without downtime, or a restore to
a point in time.

## On Gregale

Gregale publishes this page. It has no persistent disk either: files an app
writes locally are lost on every redeploy, and also whenever an idle app parks,
so they go missing sooner than on an always-on service. The fix is the one
above: move the data off the instance.

```bash
gregale add postgres --app my-api
gregale add bucket uploads --app my-api
```

Managed PostgreSQL starts on the Hobby plan, and `add postgres` binds the
database to the app as `DATABASE_URL`. Object storage is on every plan.

The running app can read and write rows with that login but can't create tables.
Put the `CREATE TABLE` in a [release command](/docs/postgres-migrations), which
runs once before a new version gets traffic. In our test it was a four-line
script:

```yaml
# gregale.yaml
release:
  command: node migrate.js
```

Gregale also looks for the mistake before the data matters:

- **At deploy.** A deploy built on a datastore image such as `postgres`,
  `redis` or `mysql` is refused with HTTP 422 and
  `stateless_only_violation`, before anything is created.
- **At runtime.** The first write to a database-shaped directory such as
  `/data` records a `stateless.advisory` audit row with severity `high`. It
  doesn't block the write, and the file is still lost at the next park or
  redeploy. List the rows with:

```bash
gregale audit list --kind-prefix stateless --app my-api
```

Don't rely on the second check. A Dockerfile that only creates an empty
`/data` directory deploys without a warning; the audit row appears only
once the app writes there. And the SQLite file in `/tmp/data` from the test above
was never reported. [The test results](/articles/what-breaks-when-app-scales-to-zero#hosted-test-results)
from December 4, 2026 are on
[What breaks when your app scales to zero](/articles/what-breaks-when-app-scales-to-zero),
with [the full list of what the checks look for](/articles/what-breaks-when-app-scales-to-zero#how-gregale-catches-it).

To move an app here, see
[Migrate from Railway](/docs/migrate-from-railway),
[Migrate from Render](/docs/migrate-from-render) or
[Migrate from Heroku](/docs/migrate-from-heroku). See
[Gregale pricing](/pricing), [Managed PostgreSQL](/docs/postgres) and
[Object storage](/docs/object-storage) for the limits.

## Sources

Sources, checked on December 24, 2026:
[Railway volumes](https://docs.railway.com/volumes),
[Railway volumes reference](https://docs.railway.com/volumes/reference),
[Railway Metal](https://docs.railway.com/platform/railway-metal),
[Railway employee answer on recovery](https://station.railway.com/questions/lost-n8n-workflows-after-railway-redeplo-07e49b11),
[Render persistent disks](https://render.com/docs/disks),
[Heroku dynos](https://devcenter.heroku.com/articles/dynos),
[Heroku dyno restarts](https://devcenter.heroku.com/articles/dyno-restarts),
[Heroku Exec](https://devcenter.heroku.com/articles/exec),
[SQLite on Heroku](https://devcenter.heroku.com/articles/sqlite3),
[Heroku: using S3 for file uploads](https://devcenter.heroku.com/articles/s3),
[Fly Volumes](https://fly.io/docs/volumes/overview/),
[Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract),
[DigitalOcean: store data in App Platform](https://docs.digitalocean.com/products/app-platform/how-to/store-data/),
[Vercel runtimes](https://vercel.com/docs/functions/runtimes),
[Replit publishing](https://docs.replit.com/cloud-services/deployments/about-deployments),
[Hugging Face Spaces storage](https://huggingface.co/docs/hub/spaces-storage),
[Streamlit and local SQLite](https://docs.streamlit.io/develop/concepts/connections/connecting-to-data),
[Rails database template](https://github.com/rails/rails/blob/main/railties/lib/rails/generators/rails/app/templates/config/databases/sqlite3.yml.tt),
[SQLAlchemy SQLite paths](https://docs.sqlalchemy.org/en/20/dialects/sqlite.html),
[SQLite write-ahead logging](https://www.sqlite.org/wal.html) and
[SQLite backup](https://www.sqlite.org/backup.html). The 500-row tests ran on
Gregale's production servers on December 28, 2026, with Node.js 24 and
PostgreSQL 17.
