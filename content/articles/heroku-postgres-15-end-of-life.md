**Heroku Postgres 15 reaches end of life on February 28, 2027.** From that
date Heroku starts restricting access to Postgres 15 databases and deleting
them. Forced upgrades start a month earlier, on January 28, 2027, and since
November 11, 2026 no one can create a new Postgres 15 database, though forks
and followers of existing ones still work. Heroku's own fix is `pg:upgrade`,
which moves most databases to a newer version with about 10 minutes of
downtime. This page covers that upgrade first, then how to move the database
to managed PostgreSQL on Gregale instead, with the move we ran on production.

**Staying on Heroku?** [Upgrade in place](#upgrade-on-heroku) and pick 18:
Postgres 16 reaches its own end of life on Heroku in Q3 2027.

**Moving to Gregale?** [Restore a Heroku backup in a release command](#move-the-database-to-gregale),
without connecting to either database from your laptop.

## Heroku Postgres 15 end-of-life dates

| Date              | What happens                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------- |
| August 4, 2026    | Heroku sends the deprecation notice to Postgres 15 users                                 |
| November 11, 2026 | No new Postgres 15 databases. Forks and followers of existing ones are still allowed     |
| January 28, 2027  | Forced upgrades of Postgres 15 databases start                                           |
| February 28, 2027 | End of life: Heroku starts restricting access to Postgres 15 databases and deleting them |

Heroku supports each major version for three years, so choose the target
with its own end of life in mind:

| Version         | Heroku end of life |
| --------------- | ------------------ |
| 16              | Q3 2027            |
| 17              | Q3 2028            |
| 18, the default | Q3 2029            |

Upgrading to 16 buys months, not years: you would be upgrading again later
in 2027.

## Upgrade on Heroku

Heroku offers three ways to upgrade, all from the Heroku CLI, and all need
some downtime. Without `--version`, an upgrade goes to the latest version,
18; add `--version 17` to pick another.

| Method                                         | Plans                                                                      | Downtime Heroku quotes              | What to know                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Direct (`pg:upgrade`), Heroku's recommendation | All plans                                                                  | About 10 minutes for most databases | Needs Heroku CLI v10.8.0 or later. Followers are upgraded with the leader                            |
| Follower failover                              | All except Essential and Advanced                                          | About 20 to 30 minutes              | Needs maintenance mode. All credentials are rotated, and old followers don't follow the new database |
| Data copy (`pg:copy`)                          | Essential, Standard, Premium and Private databases under 10 GB; not Shield | About 3 minutes per GB              | Copies into a new database                                                                           |

After a follower failover or a data copy, create new followers for the new
database.

On an Essential database the direct upgrade runs at once. Replace
`HEROKU_POSTGRESQL_RED` with your database's attachment name, which
`heroku pg:info` lists:

```bash
heroku update
heroku pg:upgrade:run HEROKU_POSTGRESQL_RED --app my-heroku-app
heroku pg:upgrade:wait HEROKU_POSTGRESQL_RED --app my-heroku-app
```

On Standard and higher, prepare first. Preparing can take several hours and
up to a day while the database keeps serving. The upgrade then runs in the
next maintenance window, or when you start it:

```bash
heroku pg:upgrade:prepare HEROKU_POSTGRESQL_RED --app my-heroku-app
heroku pg:upgrade:wait HEROKU_POSTGRESQL_RED --app my-heroku-app
heroku pg:upgrade:run HEROKU_POSTGRESQL_RED --app my-heroku-app
```

`pg:upgrade:dryrun` checks your schema and data against the new version
before you commit to it. While a direct upgrade runs, Heroku restricts logins
to the database, and suggests maintenance mode so the app doesn't throw
errors in the meantime.

## Move the database to Gregale

Gregale has no one-step import from Heroku Postgres. The path below needs no
connection from your laptop: Heroku makes the backup and gives you a URL to
it, and the Gregale app's release command downloads it and restores
it into a new, empty database before the new version serves.

It suits databases that Heroku PGBackups can back up. Heroku limits
PGBackups to moderately loaded databases up to 20 GB, and it is not
available on Heroku Postgres Advanced. The restored database must also fit
your Gregale plan's pooled PostgreSQL storage: 1 GiB on Hobby, 5 GiB on Pro
and 20 GiB on Scale, or twice that with storage overage on.

### 1. Create the database

```bash
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

This creates a PostgreSQL 18 database and binds it to the app twice:
`DATABASE_URL` for the running app, and `MIGRATION_DATABASE_URL` for the
release command, the login that can create tables.

### 2. Put the PostgreSQL 18 client in the image

`pg_restore` can't read a dump from a newer `pg_dump`, so use the newest
client. On an Alpine image:

```dockerfile
FROM node:22-alpine
RUN apk add --no-cache postgresql18-client curl
WORKDIR /app
COPY . .
CMD ["node", "server.js"]
```

In our test, a Node app built from source without a Dockerfile had no
`psql`, so add a Dockerfile if your app has none.

### 3. Restore in the release command

Gregale runs a Procfile's `release:` line before each new version serves,
as Heroku does. Put the restore in front of your own migrations:

```text
web: node server.js
release: sh release.sh
```

```sh
#!/bin/sh
set -eu
if [ -n "${DUMP_URL:-}" ]; then
  tables=$(psql "$MIGRATION_DATABASE_URL" -X -At -c "select count(*) from pg_tables where schemaname = 'public'")
  if [ "$tables" = 0 ]; then
    curl -fsS -o /tmp/db.dump "$DUMP_URL"
    pg_restore --no-owner --no-acl -d "$MIGRATION_DATABASE_URL" /tmp/db.dump
  fi
fi
npm run migrate
```

The restore runs only while the `public` schema has no tables, so a later
deploy never restores over live data. If `pg_restore` fails, the release
fails and the new version doesn't serve, but any tables it created stay, and
the next release would skip the restore. Start again from an empty database
in that case.

### 4. Stop writes on Heroku and take the backup

Stopping writes first is our advice, not a Heroku requirement: anything
written after the capture is not in the backup. Maintenance mode stops web traffic
but doesn't scale down other dynos, so scale down workers too, and pause
Heroku Scheduler jobs, which still run in maintenance mode, and anything
else that writes to the database. Heroku's maintenance mode is not yet
available for Fir-generation apps, so on Fir stop writes another way, for
example by scaling every process that writes to zero:

```bash
heroku maintenance:on --app my-heroku-app
heroku ps:scale worker=0 --app my-heroku-app
heroku pg:backups:capture --app my-heroku-app
```

The backup is a compressed logical backup that `pg_restore` reads. Heroku
keeps 5 manual backups on Essential plans, 25 on Standard and 50 on Premium
and Enterprise; at the limit, a new capture deletes the oldest.

### 5. Hand the backup URL to Gregale and deploy

`heroku pg:backups:url` prints a public URL to the latest backup that
expires after 60 minutes. Pass it on standard input so the URL stays
out of your shell history, then deploy within the hour:

```bash
printf 'DUMP_URL=%s\n' "$(heroku pg:backups:url --app my-heroku-app)" \
  | gregale env set --app my-api --from-stdin
gregale deploy
```

The release command downloads the backup, restores it, then runs your
migrations.

### 6. Check the data, then remove the URL

Check the restored data through the app before you switch traffic, then
remove the variable:

```bash
gregale env unset --app my-api DUMP_URL
```

Keep the Heroku database until the new one has served real traffic.
[Copy the configuration](/docs/migrate-from-heroku#copy-the-configuration)
and [switch traffic](/docs/migrate-from-heroku#switch-traffic) as the
Heroku migration guide describes.

### What changes on the way

- **Extensions** are created again at the new server's versions. In our
  test, citext went from 1.6 to 1.8 and pgcrypto from 1.3 to 1.4.
- **Owners and grants** are not copied: `--no-owner --no-acl` leaves the
  tables owned by the Gregale database's schema role.
- **Extensions in `heroku_ext`.** Heroku once required extensions to be
  installed in a `heroku_ext` schema; it no longer does, and extensions now
  install in `public` by default. Our test database had no `heroku_ext`. If `\dx` on your
  Heroku database lists extensions in `heroku_ext`, test the restore on an
  empty scratch database first.
- **The app's login changes.** `DATABASE_URL` can read and write rows but
  not change the schema, and goes through a connection pooler in transaction
  mode; see [Managed PostgreSQL](/docs/postgres#connect-an-app).

## Hosted test results

Run on Gregale's production platform on 2026-12-04 between 18:46 and 19:00
UTC, from a Scale account.

**No Heroku database was used.** Heroku stopped creating Postgres 15
databases on November 11, 2026, so the source was a Gregale managed
PostgreSQL 15.20 database standing in for one. It was dumped with
`pg_dump` 18.7 in the same region, not by PGBackups, and the dump was served
from a Gregale bucket through a signed URL that expired after 15 minutes, in
place of `heroku pg:backups:url`. Only a 241 MB database was tested, while
PGBackups takes databases up to 20 GB.

- **Source:** PostgreSQL 15.20, 241 MB: 100,000 users and 1,000,000 orders,
  with citext, pg_trgm and pgcrypto, an enum, an identity column, a
  bigserial, a view and a trigram GIN index.
- **Dump:** `pg_dump -Fc --no-owner --no-acl`, 39,915,512 bytes (about
  40 MB), in 6 seconds.
- **Target:** a new managed PostgreSQL 18.7 database.
- **Release command:** the download took 3 seconds and `pg_restore` 8
  seconds, exit code 0 and nothing on standard error. The whole release task
  took 13.2 seconds, against its 600-second timeout.
- **Identical before and after:** row counts, sums and hashes over both
  tables, the view's rows, both sequence positions, the enum's labels, all 7
  indexes and the migrations table.
- **Changed:** extensions were recreated at the new server's versions
  (citext 1.6 to 1.8, pgcrypto 1.3 to 1.4, pg_trgm 1.6 on both), and the
  tables are owned by the database's schema role.
- **Serving login on the restored database:** it read all 1,000,000 orders
  and the view, and inserted a user and an order, which took ids 100,001
  and 1,000,001, so both sequences continued. A citext column matched an
  upper-case email.

Sources, checked on Heroku Dev Center on December 4, 2026:
[Heroku Postgres 15 deprecation](https://devcenter.heroku.com/changelog-items/3750),
[Heroku Postgres version support](https://devcenter.heroku.com/articles/heroku-postgres-version-support),
[Upgrading the version of a Heroku Postgres database](https://devcenter.heroku.com/articles/upgrading-heroku-postgres-databases),
[Heroku PGBackups](https://devcenter.heroku.com/articles/heroku-postgres-backups),
[Maintenance mode](https://devcenter.heroku.com/articles/maintenance-mode),
[Extensions on Heroku Postgres](https://devcenter.heroku.com/articles/heroku-postgres-extensions-postgis-full-text-search).

## Pricing

Managed PostgreSQL is generally available on Hobby and above. Hobby includes
one database with 1 GiB of storage, Pro three with 5 GiB pooled and Scale
ten with 20 GiB pooled. See [Gregale pricing](/pricing),
[Managed PostgreSQL](/docs/postgres) and
[Heroku alternatives in 2026](/articles/heroku-alternatives).
