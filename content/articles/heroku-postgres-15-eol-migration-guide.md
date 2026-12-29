**Heroku starts forced upgrades of PostgreSQL 15 databases on
January 28, 2027, and starts restricting access to the remaining ones and deleting them
on February 28, 2027.** Upgrade it yourself before January 28, so you choose
the hour of the downtime. On an Essential database that is one command,
`heroku pg:upgrade:run`. If you were planning to leave Heroku anyway, copy the
database into version 18 on the new host and skip the upgrade.

## Which way out?

| Your situation                                     | Do this                                                                   | Downtime, per Heroku or our test                                |
| -------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Essential plan, staying on Heroku                  | [Direct upgrade](#upgrade-in-place-on-heroku) with `pg:upgrade:run`       | About 10 minutes for most databases                             |
| Standard, Premium, Private or Shield, staying      | Direct upgrade: prepare, dry run, run                                     | About 10 minutes for most databases                             |
| Same, and you want to test the upgraded copy first | [Follower failover](#test-on-a-follower-first)                            | 20 to 30 minutes for most databases                             |
| Under 10 GB, and you want a new database           | `heroku pg:copy` into a new one                                           | About 3 minutes per GB                                          |
| Leaving Heroku                                     | [Restore a PGBackups dump](#move-the-database-to-gregale) on the new host | The time of the final copy; 241 MB took 13.2 seconds to restore |

Check what you run first. The version is in the output:

```sh
heroku pg:info --app my-heroku-app
```

## The dates

| What                                   | Date                                 | What happens                                                               |
| -------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| Postgres 15: new databases             | November 11, 2026                    | Can't be created anymore. Forks and followers of existing ones still work. |
| Postgres 15: forced upgrades           | **January 28, 2027**                 | Heroku starts upgrading the remaining databases                            |
| Postgres 15: end of life               | **February 28, 2027**                | Heroku starts restricting access and deleting what is left                 |
| Valkey 7: new instances                | December 19, 2026                    | Can't be created anymore                                                   |
| Valkey 7: forced upgrades, end of life | January 19 and **February 19, 2027** | The same steps for Heroku Key-Value Store                                  |
| Heroku-22 stack                        | May 1, 2027                          | Builds on this stack stop                                                  |

An older app can be affected by all three, so check the stack with
`heroku stack` and the cache with `heroku redis:info` in the same sitting.

## Upgrade in place on Heroku

**Essential plans.** The command starts at once and access is restricted while
it runs. Name the target version, because the default is the newest one:

```sh
heroku pg:backups:capture --app my-heroku-app
heroku maintenance:on --app my-heroku-app
heroku pg:upgrade:run DATABASE_URL --version 17 --app my-heroku-app
heroku pg:upgrade:wait DATABASE_URL --app my-heroku-app
heroku maintenance:off --app my-heroku-app
```

**Standard, Premium, Private and Shield plans.** Prepare first. That can take up
to a day and doesn't interrupt anything:

```sh
heroku pg:upgrade:prepare DATABASE_URL --version 17 --app my-heroku-app
heroku pg:upgrade:wait DATABASE_URL --app my-heroku-app     # until it is prepared
heroku pg:upgrade:dryrun DATABASE_URL --app my-heroku-app
heroku pg:upgrade:run DATABASE_URL --app my-heroku-app      # at an hour you choose
```

A prepared upgrade also runs by itself in the next maintenance window.
`pg:upgrade:cancel` stops it before that.

There is no command that goes back to 15. Keep the backup from before the
upgrade, or on the larger plans a fork, until the app has run on the new version
for a few days.

### Test on a follower first

Create a follower, let it catch up, and run `pg:upgrade:run` on the follower. It
stops following and becomes a separate database on the new version. Point a
staging app at it. For the real switch, turn on maintenance mode, repeat this
with a fresh follower and run `heroku pg:promote`. This method isn't available
on Essential or Advanced plans.

### What to test

- **Extensions.** Compare `select extname, extversion from pg_extension` with
  the versions on the new major.
- **Slow queries.** A new planner can choose another plan. Heroku runs
  `ANALYZE` after the upgrade; run your heaviest pages once more anyway.
- **Client tools.** An old `pg_dump` refuses a newer server. Update the tools in
  your backup scripts and CI
  ([server version mismatch](/articles/pg-dump-server-version-mismatch)).

## Move the database to Gregale

_Gregale publishes this page. This part describes our own service._

PGBackups writes the format that `pg_restore` reads, and hands it out as a
signed link. A small import app on Gregale downloads it and restores it, so the
data never passes through your laptop:

```sh
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations

heroku pg:backups:capture --app my-heroku-app
heroku pg:backups:url --app my-heroku-app     # a public link, valid for 60 minutes
```

Then follow [Move an existing PostgreSQL database to Gregale](/docs/postgres-import)
with that link as `DUMP_URL`. It gives you the import app as a download, runs
the restore in one transaction and prints each table's row count. Do it once as
a rehearsal, and once more with Heroku in maintenance mode.

Three things to know before you start:

- **The restore runs in a release command.** Only there does an app receive the
  `migration` login that may create tables.
  `gregale postgres connect --access migration` refuses to hand it to a laptop,
  and the normal `DATABASE_URL` login answers `permission denied for schema
public`.
- **PGBackups has limits.** Heroku recommends it up to 20 GB and doesn't support
  it on Postgres Advanced. Above that, or on Advanced, take your own `pg_dump`.
  Gregale's largest plan holds 20 GiB.
- **A new app is private.** On Hobby and above it asks for a Gregale API key
  until `gregale.yaml` says `access: public`.

The [Heroku migration guide](/docs/migrate-from-heroku) covers the rest: config
vars, worker dynos, Scheduler, DNS and the way back.

## Verified on Gregale, December 4, 2026

Heroku no longer creates version 15 databases, so we used one of our own as the
source: PostgreSQL 15.20 with 1,100,000 rows in 241 MB, the extensions
`citext`, `pg_trgm` and `pgcrypto`, an enum, a view, identity and `bigserial`
sequences and seven indexes. The target was PostgreSQL 18.7.

| Step                                | Result                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `pg_dump -Fc --no-owner --no-acl`   | 6 seconds, 39,915,512 bytes                                               |
| Download inside the release command | 3 seconds                                                                 |
| `pg_restore`                        | 8 seconds, no errors. The whole release command took 13.2s.               |
| Row counts and checksums            | Equal on both sides: 100,000 users and 1,000,000 orders                   |
| Extensions                          | Newer versions installed: `citext` 1.6 to 1.8, `pgcrypto` 1.3 to 1.4      |
| First new rows from the app         | `users.id = 100001` and `orders.id = 1000001`, so the sequences continued |

We didn't test a live Heroku database, a Heroku backup link, or anything larger
than 241 MB in that run. On December 25 the import app copied 878 MB in 30
seconds between two Gregale databases.

## Pricing and limits on Gregale

- Managed PostgreSQL starts on Hobby (`$10`/mo) with one database of 1 GiB.
  Pro (`$30`/mo) includes three that share 5 GiB, and Scale (`$99`/mo) ten that
  share 20 GiB. All have seven days of point-in-time restore. The Free plan has no
  managed database.
- A deleted database counts toward your plan's limit for seven days, unless you
  purge it. Leave a free slot if you plan to keep a second copy.
- For Heroku Key-Value Store there is a
  [Redis-compatible cache](/docs/redis), in beta, from Hobby up and with 512 MB
  at most. Move larger or critical Valkey data to a dedicated Redis host.
- Apps run in one region today, in Beauharnois, Canada.

Comparing hosts first? See [Heroku alternatives](/articles/heroku-alternatives).

## Sources

Checked on December 25, 2026:
[Postgres 15 deprecation](https://devcenter.heroku.com/changelog-items/3750),
[Valkey 7 deprecation](https://devcenter.heroku.com/changelog-items/3794),
[upgrading a Heroku Postgres version](https://devcenter.heroku.com/articles/upgrading-heroku-postgres-databases)
and [PGBackups](https://devcenter.heroku.com/articles/heroku-postgres-backups).
The Heroku-22 date comes from
[its changelog entry](https://devcenter.heroku.com/changelog-items/3705).
