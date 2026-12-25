**Whether you can get it back depends on what your host keeps after a delete, so
look that up today and not on the day it happens.** Some keep nothing. Some keep
a snapshot only if you asked for one. On Gregale (we make it) a deleted database
stays recoverable for seven days, with its data and its history, and one command
brings it back. In our test it was back after about a second, and every row was there.

```sh
gregale postgres recover shop-db
```

## Do this first if it just happened

1. **Stop.** Don't create a new database with the same name, and don't delete
   anything else to "clean up".
2. Look at the host's page for deleted databases, backups and snapshots.
3. Write to support at once, even if the documentation says that nothing is
   kept. AWS says that recovery may be possible for a limited time.
4. Collect other copies: the last dump, a staging copy, a developer's laptop, a
   read replica, the export from last month.
5. Stop the app or show a maintenance page. An app that finds an empty database
   may create new tables and new customers with old numbers.

## What hosts keep after a delete

| Host       | After you delete the database                                         |
| ---------- | --------------------------------------------------------------------- |
| Gregale    | Recoverable for seven days, unless you purge it                       |
| Amazon RDS | A final snapshot and the automatic backups, if you chose to keep them |
| Railway    | The volume can be restored for 48 hours, with a link sent by email    |
| Render     | No backups or snapshots of a deleted database                         |
| Supabase   | Everything is removed with the project, and its backups too           |

Checked on December 23, 2026.

Many people believe that the daily backup covers this. On several hosts the
backups belong to the database. When it goes, they go.

## On Gregale, step by step

A database that an app still uses can't be deleted. The command stops and says
that there are bindings. That alone prevents the most common accident, which is
the wrong name in a terminal.

```sh
gregale postgres delete shop-db
```

You have to type the name. The answer shows until when you can undo it. During
that time the database is stopped, refuses connections, keeps its name, and
counts toward the number of databases in your plan.

After `recover`, connect the app again:

```sh
gregale postgres recover shop-db
gregale postgres attach shop-db shop --env DATABASE_URL --access read_write
```

The app gets a new login, and the data is the same.

`--purge` skips the seven days. Use it only for test databases, and never put it
into a script that takes the name from a variable.

## A deleted table is a different problem

If the database is there and a table or some rows are gone, recovering a deleted
database doesn't help. You need the state from a moment before the mistake. See
[how to undo a bad delete](/articles/undo-bad-delete-postgres-point-in-time-restore).

## Make sure you never need this

- **One copy outside.** Once a week, save a dump with another provider. It also
  helps when an account is locked or a bill wasn't paid.
- **Fewer people who can delete.** Most of the team needs to read the database,
  and nobody needs to delete it.
- **No admin keys in scripts.** A cleanup job for test databases should have a
  key that can't reach production. The same goes for coding agents.
- **Clear names.** `shop-production` and `shop-test` are harder to mix up than
  `db-1` and `db-2`.
- **Practice.** Restore a copy twice a year and count the rows. See
  [how to prove that a backup works](/articles/prove-postgres-backup-restores).

## What we tested

We ran this on production on December 23, 2026, with a test database of 5,000
orders, 1,000 customers and 20,002 products:

- **Delete with an app attached:** refused, with the message that the database
  still has bindings. Nothing was deleted.
- **Delete after removing the three bindings:** done in two seconds. The answer
  named December 30, 2026 as the last day to undo it.
- **The app during that time:** its old login was refused, so its queries
  failed. The database showed as `deleted (recoverable)`.
- **Recover:** the database was `ready` again about a second later. We attached
  it to the app and restarted the app. The first correct answer came about
  16 seconds after we started the recovery.
- **The data:** the same number of rows in all three tables, the same sum of all
  orders, and the same checksum over all customer emails as before. The indexes
  and the `pg_trgm` extension were there too.

We recovered it after seconds and not after six days, and the database was
small.

## Is seven days enough?

It is enough for a mistake that somebody notices. It isn't enough for the
database of an old project that turns out to be needed at the end of the year.
Before you delete one on purpose, save a dump and write down where it is:

```sh
pg_dump "$DATABASE_URL" -Fc -f shop-2026-12-23.dump
```

A dump of a few gigabytes costs cents per month in object storage.

## Check it yourself

1. Find the page of your host that says what happens after a delete. Save the
   link in your runbook.
2. Create a small test database, delete it, and try to get it back.
3. Note who can delete production, people and keys.
4. Look at the date of your newest dump outside the host.
5. Restore that dump somewhere.

## Sources

Gregale facts come from the run above and
[the delete and recover guide](/docs/postgres-delete-recover). Others, checked
December 23, 2026:
[deleting an RDS instance](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_DeleteInstance.html),
[Render Postgres](https://render.com/docs/databases),
[Supabase backups](https://supabase.com/docs/guides/platform/backups),
[Railway volumes](https://docs.railway.com/volumes/reference).

## Related

- [Undo a delete on Gregale: apps, databases, rows and secrets](/features/recover-deleted-data)
- [Undo a bad delete with point-in-time restore](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Prove that your Postgres backup restores](/articles/prove-postgres-backup-restores)
- [Restore a single table](/articles/pg-restore-single-table)
