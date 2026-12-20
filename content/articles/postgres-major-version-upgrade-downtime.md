**A Postgres major version upgrade stops writes for as long as the method
needs: the whole dump and restore, the `pg_upgrade` run, or only the
cutover when a logical replica catches up. Upgrading a 255 MB database from
PostgreSQL 16 to 17 on one machine, writes stopped for 4.3–4.9 seconds with
dump and restore, 2.7 seconds with `pg_upgrade --link`, and 15 ms with
logical replication. The replica way had one trap: sequences don't
replicate, so the first insert on 17 failed with a duplicate key until we
moved them forward.**

```sql
-- On 16 (wal_level = logical): publish every table
CREATE PUBLICATION upg FOR ALL TABLES;

-- On 17, after loading the schema with pg_dump --schema-only:
CREATE SUBSCRIPTION upg_sub
  CONNECTION 'host=old-db dbname=shop user=replicator'
  PUBLICATION upg;

-- Cutover: stop writes, wait until 17 has the last LSN from 16,
-- then move each sequence past the source's value before switching the app
SELECT setval('orders_id_seq', <last_value on 16> + 1000);
```

## What we saw

PostgreSQL 16.15 to 17.12 on one machine, 20 December 2026. The database
held 2 million orders and 100,000 customers with two indexes, 255 MB in all.
For the logical replication run, a writer inserted an order every 2 ms the
whole time.

| Method                                 | Writes stopped for | What took the time                             | Notes                                                              |
| -------------------------------------- | ------------------ | ---------------------------------------------- | ------------------------------------------------------------------ |
| `pg_dump` 17 and `psql`, one job       | 4.94 s             | Dump 1.37 s, restore 3.57 s                    | Grows with data size                                               |
| `pg_dump -Fd -j4` and `pg_restore -j4` | 4.25 s             | Dump 1.27 s, restore 2.98 s                    | Parallel jobs help most with many large tables                     |
| `pg_upgrade --link`                    | 2.68 s             | Stop 0.14 s, `pg_upgrade` 2.29 s, start 0.14 s | Statistics not carried over; `vacuumdb --analyze-in-stages` 0.51 s |
| Logical replication, then cutover      | 15 ms              | Initial copy 6.63 s ran while writes continued | 0 failed writes; 5,179 writes during the test                      |

During the logical copy, the slot on 16 stayed 12,640 bytes behind. Once
writes paused, 17 caught up in 4 ms.

## Why each method takes the time it does

### Dump and restore copies every row twice

Writes have to stop before the dump starts, or rows written during it are
lost, and they stay stopped until the restore and its index builds finish.
Use `pg_dump` from the newer version. It is the most portable method and the
only one that works across machines without replication access, but its
downtime grows with the data.

### pg_upgrade --link reuses the data files

`pg_upgrade --check` reported "Clusters are compatible" first. With `--link`
the new cluster hard-links the old data files instead of copying them, so the
run took 2.29 seconds and depends far less on data size than a copy does. Two catches from its own
output: optimizer statistics are not transferred, so plans can be poor until
`ANALYZE` runs, and once the new cluster has started, the old one can't be
safely started. Take a backup first: in link mode, rolling back means
restoring it. PostgreSQL 18's `pg_upgrade` keeps optimizer statistics, though
not extended statistics.

### Logical replication moves downtime to the cutover

The subscriber copies the tables while the old database keeps serving, then
streams changes. At cutover you only wait for the last few changes. What
doesn't come across:

- **Sequences.** Rows arrive with their IDs, but the sequence on 17 stayed at
  1. The first insert after cutover failed with `duplicate key value violates
unique constraint "orders_pkey"`. Setting each sequence to the source's
     last value plus 1,000 fixed it.
- **Schema changes.** DDL doesn't replicate; load the schema first and freeze
  migrations until cutover.

A way back: before cutover we also subscribed 16 to 17 with
`copy_data = false, origin = none`. All 1,182 orders written to 17 after the
switch reached 16, and both ended with 2,005,179 orders.

## Upgrades by provider

Checked 20 December 2026, against each provider's documentation:

| Provider                                                                                                                                | Built-in major upgrade                                 | Downtime the docs describe                                     |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_UpgradeDBInstance.PostgreSQL.MajorVersion.html) | In place                                               | Engine upgrades require downtime                               |
| [RDS Blue/Green Deployments](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html)               | Upgraded copy kept in sync by replication, then switch | Switchover typically under a minute                            |
| [Supabase](https://supabase.com/docs/guides/platform/upgrading)                                                                         | New instance, data upgraded with `pg_upgrade`          | Project offline for the upgrade; time depends on database size |
| Gregale                                                                                                                                 | Major version chosen at creation, 15 to 18             | Move to a newer major with dump and restore                    |

## Verify it

Rehearse on a copy with production's size before you pick a method:

```sh
pg_upgrade --check -b /old/bin -B /new/bin -d /old/data -D /new/data
```

After any method, compare row counts and a sum per large table on both
sides, check every sequence against its table's largest ID, and run
`vacuumdb --all --analyze-in-stages` if statistics didn't come across.

## On Gregale

On Gregale (we run it), you choose a database's PostgreSQL major version,
15 to 18, when you create it with `gregale postgres create --postgres-major`.
To move an existing database to a newer major, create a database at that
version and restore a dump into it from your app's release command, where the
schema-owning migration credentials are available. Our [Heroku Postgres 15
migration guide](/articles/heroku-postgres-15-eol-migration-guide) walks
through that release-command restore, tested on a 241 MB database. Writes
stop for the dump and restore, as in the first rows above, so plan the
window by database size.

Related: [Postgres failover and retries](/articles/postgres-failover-retries-lost-writes),
[logical replication and DDL](/articles/postgres-logical-replication-ddl) and
[restore one table with pg_restore](/articles/pg-restore-single-table).

Sources: measurements with PostgreSQL 16.15 and 17.12 on one machine, 20
December 2026; the [PostgreSQL 18 release
notes](https://www.postgresql.org/docs/18/release-18.html) and [logical
replication
restrictions](https://www.postgresql.org/docs/current/logical-replication-restrictions.html);
the provider documentation linked above.
