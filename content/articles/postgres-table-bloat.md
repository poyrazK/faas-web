**PostgreSQL table bloat is space inside a table's files taken by dead row
versions or left free after they were removed. It builds up because an
`UPDATE` writes a new copy of the row and a `DELETE` only marks it, and only
`VACUUM` frees the old copies for reuse.** Plain `VACUUM` (or autovacuum)
makes the space reusable but rarely shrinks the file. To give the disk back
you need a rewrite: `VACUUM FULL`, which locks the table for the whole run,
or the `pg_repack` extension, which mostly doesn't.

Measure it first:

```sql
CREATE EXTENSION IF NOT EXISTS pgstattuple;
SELECT * FROM pgstattuple_approx('events');   -- fast estimate
SELECT pg_size_pretty(pg_table_size('events')) AS heap,
       pg_size_pretty(pg_indexes_size('events')) AS indexes;
SELECT n_live_tup, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables WHERE relname = 'events';
```

## What we saw

We built a 200,000-row table on PostgreSQL 16.15 on 19 December 2026, with
autovacuum off so we could watch each step, then updated every row four
times:

| State                      | Heap   | Indexes | Notes                                                    |
| -------------------------- | ------ | ------- | -------------------------------------------------------- |
| Fresh                      | 47 MB  | 5680 kB | 53 MB in total                                           |
| After 4 full-table updates | 243 MB | 15 MB   | 800,297 dead rows; 19.2% dead, 59.1% free space          |
| After plain `VACUUM`       | 243 MB | —       | 0 dead rows; 79.8% free space; file size unchanged       |
| After 1 more full update   | 243 MB | 17 MB   | the new rows went into the freed space; heap didn't grow |
| After `VACUUM FULL`        | 47 MB  | 5776 kB | took 14.7 s                                              |

Four updates made the table five times its size. `VACUUM` turned the dead
rows into free space without shrinking the file, and the next update reused
that space instead of growing the table: plain `VACUUM` stops bloat from
getting worse. Only `VACUUM FULL` gave the 196 MB back.

`pgstattuple_approx` reported 80.4% free space in 7.7 ms; the exact
`pgstattuple` gave the same 80.4% in 63.9 ms, because it reads every page.
`pgstatindex` showed the primary key's leaf pages at 50.2% density, so the
index was about half empty too.

`VACUUM FULL` has a price. While it ran, a one-row lookup by primary key
from another session waited 14.5 seconds, until the rewrite finished.
`VACUUM FULL` takes an `ACCESS EXCLUSIVE` lock, which conflicts with every
other lock, plain reads included. It also has to wait for that lock. In a
second test, one session had read the table in an open transaction, and
`VACUUM FULL` couldn't start:

```text
        mode         | granted | query
---------------------+---------+----------------------------------------------
 AccessShareLock     | t       | begin; lock table events in access share mode
 AccessExclusiveLock | f       | vacuum full events
```

On a live table, `VACUUM FULL` is an outage for that table. Set
`lock_timeout` in the session first, so a rewrite that can't get its lock
gives up instead of waiting indefinitely.

## Common causes

### 1. Autovacuum can't keep up

Autovacuum starts on a table when its dead rows pass
`autovacuum_vacuum_threshold` plus `autovacuum_vacuum_scale_factor` (20% of
the table by default) and then works at a throttled rate. A big table with
constant updates can outrun it. Lower the scale factor for that table:

```sql
ALTER TABLE events SET (autovacuum_vacuum_scale_factor = 0.02);
```

### 2. Something holds back the cleanup horizon

`VACUUM` can't remove a row version that some open transaction might still
see. A session [idle in transaction](/articles/postgres-idle-in-transaction)
for hours, a long report, an abandoned prepared transaction, or a long
query on a replica with `hot_standby_feedback` on (the setting that
avoids [conflict with recovery](/articles/canceling-statement-due-to-conflict-with-recovery)
cancellations caused by cleanup) all hold the horizon back. Autovacuum runs, and `n_dead_tup` stays high. Check the oldest
transactions:

```sql
SELECT pid, state, xact_start, query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start LIMIT 5;
```

### 3. Updates that rewrite whole rows

Every `UPDATE` writes a full new row version, even when one column
changed. A job that touches every row each night, or a "last seen"
column updated on each request, creates a dead row per update. Update only
rows that changed (`WHERE status IS DISTINCT FROM 'done'`), and keep
frequently updated columns in a narrow table of their own.

### 4. A one-off mass delete or backfill

Deleting half a table or backfilling a column leaves the space reusable
but the file large. If the table won't grow back into that space, a rewrite
is the only way to shrink it.

## Reclaim the space

Checked 19 December 2026:

| Method                   | Shrinks the file?           | Locks                                      | Notes                                                  |
| ------------------------ | --------------------------- | ------------------------------------------ | ------------------------------------------------------ |
| `VACUUM`                 | Only empty pages at the end | Reads and writes continue                  | Run it, or tune autovacuum, before anything else       |
| `VACUUM FULL`            | Yes, to the live data       | `ACCESS EXCLUSIVE` for the whole run       | Needs free disk for a full copy of the table           |
| `CLUSTER`                | Yes, and orders by an index | `ACCESS EXCLUSIVE` for the whole run       | Same cost as `VACUUM FULL`                             |
| `pg_repack` extension    | Yes                         | Brief exclusive locks at the start and end | Needs a primary key or unique index; must be installed |
| `REINDEX … CONCURRENTLY` | Indexes only                | Reads and writes continue                  | For bloated indexes on a table that's fine             |

`VACUUM FULL` and `pg_repack` both write a new copy of the table before
dropping the old one, so they need free disk about the size of the live
data while they run.

## On Gregale

A managed database's size counts toward your plan's pooled PostgreSQL
storage: 1 GiB on Hobby, 5 GiB on Pro and 20 GiB on Scale. At the limit,
writes that would grow a database fail, while reads, deletes and `VACUUM`
keep working, and nothing is suspended or deleted. A bloated table can
reach that limit long before the live data does. See
[usage and limits](/docs/postgres-usage-limits).

To try a `VACUUM FULL` and time how long the table would be locked, run it
on a [branch](/docs/postgres-branches) of the database first:

```sh
gregale postgres branch orders vacuum-test --ttl 1d
```

During an incident, `--live-pressure` reports lock waiters, idle
transactions and the oldest idle-in-transaction age, which is the usual
thing holding back cleanup:

```sh
gregale postgres incident get orders --app checkout --env production --live-pressure --json
```

See [Postgres incident triage](/docs/postgres-incident-triage).

Related: [idle in transaction](/articles/postgres-idle-in-transaction),
[replication slot lag](/articles/postgres-replication-slot-lag),
[statement timeout](/articles/postgres-statement-timeout),
[partitioning an existing table](/articles/partition-existing-postgres-table) and
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared).

Sources: PostgreSQL's [routine vacuuming](https://www.postgresql.org/docs/current/routine-vacuuming.html),
[VACUUM](https://www.postgresql.org/docs/current/sql-vacuum.html),
[explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html),
[autovacuum settings](https://www.postgresql.org/docs/current/runtime-config-autovacuum.html)
and [pgstattuple](https://www.postgresql.org/docs/current/pgstattuple.html)
docs and the [pg_repack](https://reorg.github.io/pg_repack/) docs, checked
19 December 2026. Sizes, timings and locks reproduced locally with
PostgreSQL 16.15.
