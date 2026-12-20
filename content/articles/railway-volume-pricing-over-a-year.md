**A Railway volume costs $0.15 per GB-month of space used, so a 5 GB
volume that grows to 17 GB costs about $20 over a year. Backups can cost
more than the volume. Railway bills the data each backup holds that the
volume no longer has, and with the daily, weekly and monthly schedules on,
our model of a Postgres volume that rewrites 0.25 GB a day ran up $21.85
of backups against $19.78 of volume.**

| One year on Railway, from 20 December 2026 prices      | Volume | Backups, all 3 schedules | Backups, daily only | Size after 12 months |
| ------------------------------------------------------ | ------ | ------------------------ | ------------------- | -------------------- |
| Uploads: 5 GB, +2 GB a month, files never change       | $30.61 | $0.00                    | $0.00               | 29 GB                |
| Postgres: 5 GB, +1 GB a month, 0.25 GB rewritten a day | $19.78 | $21.85                   | $2.23               | 17 GB                |
| Postgres, busy: same, 1 GB rewritten a day             | $19.78 | $58.35                   | $8.90               | 17 GB                |

## How we modeled it

We simulated 365 days of a volume in 50 MB blocks. Each day new data was
appended and, for the Postgres cases, a set amount of existing blocks was
rewritten at random. Snapshots followed Railway's schedules: daily kept 6
days, weekly kept 27 days and monthly kept 89 days. Each day we counted
the volume's used space and every block version that a kept snapshot
holds and the live volume doesn't, then priced both at $0.15 per
GB-month.

A real database writes 8 KB pages, and a scattered page write can copy a
larger block underneath, so your daily rewrite in storage blocks may be
bigger than the bytes your app changes.

## Why backups grow

### Copy-on-write keeps what you overwrite

Railway's [backups](https://docs.railway.com/reference/backups) are
incremental and copy-on-write: you pay only for data exclusive to the
backups, at the volume rate. An append-only volume shares everything with
its backups, so they cost nothing. A database that updates rows leaves
old versions in each snapshot until it expires.

### The monthly schedule holds data for 89 days

With all three schedules on, the oldest snapshot can be close to three
months old, holding three months of overwritten data. Daily backups alone
reach back 6 days. Railway turns all three on by default for new database
templates in Pro workspaces.

### Deleting data doesn't stop the charge at once

Space you free on the volume stays billed inside any snapshot that holds
it, until that snapshot expires.

## Other limits worth knowing

Checked 20 December 2026, against Railway's
[volumes](https://docs.railway.com/reference/volumes) and backups
documentation:

- Volumes start at 5 GB on Hobby and 50 GB on Pro, grow live without
  downtime, and can't shrink. Pro can self-serve up to 1 TB.
- About 2 to 3% of a volume holds filesystem metadata, so a new volume
  already uses some space.
- A manual backup is limited to 50% of the volume's size, and a volume
  keeps at most 10 manual backups.
- Redeploying a service with a volume causes a short outage, and a
  service with a volume can't have replicas.
- A logical dump kept outside Railway needs a `pg_dump` at least as new
  as the server; see [pg_dump server version
  mismatch](/articles/pg-dump-server-version-mismatch).

## The same data elsewhere

| Option          | Rate                           | Uploads case, a year      |
| --------------- | ------------------------------ | ------------------------- |
| Railway volume  | $0.15 per GB-month used        | $30.61                    |
| Railway Buckets | $0.015 per GB-month            | $3.06                     |
| Fly.io volume   | $0.15 per GB-month provisioned | $52.20 for 29 GB all year |
| Render disk     | $0.25 per GB-month provisioned | $87.00 for 29 GB all year |

Uploaded files belong in object storage: a tenth of the volume rate on
Railway, and no outage on redeploy. Provisioned disks bill the size you
set, so the comparison assumes you size them for the end of the year.

## On Gregale

On Gregale (we run it), apps have no volumes: files go to object storage,
with 10 GiB included on Hobby and 50 GiB on Pro, then $0.03 per
GiB-month, and data goes to managed Postgres with 7 days of restore
points included. Hobby is $10 a month with one 1 GiB database; Pro is $30
with three databases and 5 GiB.

Related: [Railway alternatives](/articles/railway-alternatives),
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared) and
[Railway vs Coolify when you outgrow one server](/articles/railway-vs-coolify-outgrowing-one-server).

Sources: Railway's volumes, backups and pricing documentation; Fly.io and
Render pricing pages, checked 20 December 2026; the simulation described
above.
