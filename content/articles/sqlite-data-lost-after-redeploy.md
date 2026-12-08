**A SQLite database or uploaded files disappear after a redeploy when the
app wrote them to its container's own filesystem: Railway, Render and Heroku
start every new deploy from a fresh copy of it.** Only data on a Railway
volume or a Render persistent disk survives, and Heroku has no disk to
attach. Once the old container is gone, the data is gone too; a Railway
employee confirmed there is no snapshot or recovery window. To stop it
happening again, mount a volume or disk at the exact path the app writes
to, or move the data off the instance: records into a managed database,
files into object storage.

## What each platform does to local files

| Platform | On a redeploy                                                                                                                                                                    | What survives                                                        | Getting it back                                                                                                                   |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Railway  | All storage is ephemeral unless it is on a Railway volume, and a new deploy wipes it. A deploy Railway starts itself, such as its move to Railway Metal, wipes it the same way   | Files under a volume's mount path                                    | None: a Railway employee confirmed there is no snapshot or recovery window once a container is removed                            |
| Render   | Without a persistent disk, every change to the service's local files is lost on each redeploy or restart                                                                         | Files under a persistent disk's mount path, on a paid service        | The docs describe none for the ephemeral filesystem. A persistent disk has automatic daily snapshots, kept for seven days         |
| Heroku   | Each dyno's files are deleted when it restarts: on every deploy, config var or add-on change, and at least once a day unless a Fir app opts out. Each dyno also has its own copy | Nothing written on the dyno. Heroku points to Heroku Postgres and S3 | Heroku deletes the changes at restart. Its SQLite page says an app using SQLite would lose its whole database at least once a day |

The data usually sits somewhere you didn't think of as storage: a SQLite
file such as Django's default `db.sqlite3`, n8n's
`/home/node/.n8n/database.sqlite`, an uploads folder such as
`public/uploads` or `media/`, or a `./data` directory. Search the code for
the usual names before the next deploy:

```bash
grep -rniE "sqlite|upload|\./data" --exclude-dir=node_modules --exclude-dir=.git .
```

## Keep it on the same platform

**Railway.** Attach a volume and mount it where the app writes. Railway
puts the app in `/app`, so an app that writes to `./data` needs the volume
at `/app/data`. A service can have only one volume, can't run replicas with
it, and has a short downtime on every redeploy, because Railway won't mount
one volume into two deployments at once. Volumes are not mounted during the
build or the pre-deploy command.

**Render.** Upgrade to a paid instance type and add a persistent disk at the
app's data path: on a native runtime, under `/opt/render/project/src`, for
example `/opt/render/project/src/storage`; with Docker, under the
Dockerfile's `WORKDIR`. Only files under the mount path persist. A service
with a disk runs one instance, loses zero-downtime deploys (Render stops the
old instance before starting the new one) and can't reach the disk from its
build command, pre-deploy command or one-off jobs.

**Heroku.** There is no disk to mount. Move records to Heroku Postgres and
files to S3, as Heroku's own SQLite and S3 pages advise.

A volume or disk keeps the data, but ties the app to a single instance on
both Railway and Render. A managed database and object storage keep the
data and let the app run more than one instance, on any of these platforms.

## Move the data off the instance

- **Records:** put them in PostgreSQL rather than a SQLite file. A Django
  app can follow
  [Migrate Django from SQLite to PostgreSQL](/docs/migrate-django-sqlite-to-postgres),
  which keeps existing IDs.
- **Files:** put uploads in an S3-compatible bucket.
  [Migrate Docker volume uploads to S3](/docs/migrate-docker-volume-uploads-to-s3)
  copies existing files and keeps their URLs.

If the SQLite file or the uploads were already lost in a redeploy, there is
nothing left on the old container to move. Start from your last backup or
export.

## On Gregale

Gregale has no persistent disk either. Files an app writes locally are lost
on every redeploy, and also whenever an idle app parks, so local files go
missing sooner on Gregale than on an always-on service. The fix is the one
above: move the data off the instance.

```bash
gregale add postgres --app my-api
gregale add bucket uploads --app my-api
```

Managed PostgreSQL starts on the Hobby plan, and `add postgres` binds the
database to the app as `DATABASE_URL`. Object storage is on every plan.

What Gregale adds is catching the mistake before the data matters:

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

Neither check sees everything. A Dockerfile that only creates an empty
`/data` directory deploys without a warning; the audit row appears only
once the app writes there. Both checks were run on Gregale's production
platform on 2026-12-04, and
[the test results](/articles/what-breaks-when-app-scales-to-zero#hosted-test-results)
are on
[What breaks when your app scales to zero](/articles/what-breaks-when-app-scales-to-zero),
with [the full list of what the checks look for](/articles/what-breaks-when-app-scales-to-zero#how-gregale-catches-it).

Railway and Render don't check for this mistake: their docs describe
mounting a volume or disk, and no warning when an app writes outside one.

To move an app here, see
[Migrate from Railway](/docs/migrate-from-railway),
[Migrate from Render](/docs/migrate-from-render) or
[Migrate from Heroku](/docs/migrate-from-heroku).

Sources, checked on December 5, 2026:
[Railway volumes](https://docs.railway.com/volumes),
[Railway volumes reference](https://docs.railway.com/volumes/reference),
[Railway Metal](https://docs.railway.com/platform/railway-metal),
[Railway employee answer on recovery](https://station.railway.com/questions/lost-n8n-workflows-after-railway-redeplo-07e49b11),
[Render persistent disks](https://render.com/docs/disks),
[Heroku dynos](https://devcenter.heroku.com/articles/dynos),
[Heroku dyno restarts](https://devcenter.heroku.com/articles/dyno-restarts),
[SQLite on Heroku](https://devcenter.heroku.com/articles/sqlite3),
[Heroku: using S3 for file uploads](https://devcenter.heroku.com/articles/s3).

## Pricing

Managed PostgreSQL is generally available on Hobby and above; object
storage is on every plan. See [Gregale pricing](/pricing),
[Managed PostgreSQL](/docs/postgres) and
[Object storage](/docs/object-storage).
