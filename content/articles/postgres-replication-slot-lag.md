**When `pg_wal` keeps growing past `max_wal_size`, the usual cause is a
replication slot that nobody is reading: PostgreSQL keeps every WAL file
the slot's consumer hasn't confirmed, without limit.** Find the slot by how
much WAL it holds back. Then either get its consumer reading again, or drop
the slot if nothing will ever read it. Set `max_slot_wal_keep_size` so a
stuck slot can't fill the disk again; past that limit PostgreSQL
invalidates the slot instead.

```sql
SELECT slot_name, slot_type, active, wal_status,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
FROM pg_replication_slots
ORDER BY pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) DESC;
```

Drop a slot nothing uses:

```sql
SELECT pg_drop_replication_slot('cdc_orders');
```

## What we saw

PostgreSQL 16.15, 19 December 2026, with `max_wal_size = 128MB` and a
logical slot `cdc_orders` created with the `test_decoding` plugin, the way
a change data capture tool creates one. We wrote about 300 MB of WAL in
three batches each time:

| Setup                                  | `pg_wal` after the writes | Slot status                    |
| -------------------------------------- | ------------------------- | ------------------------------ |
| No slot                                | 128 MB                    | —                              |
| Slot exists, nobody reading            | 384 MB                    | `extended`, 366 MB retained    |
| Changes consumed, then checkpoints     | 304 MB, then shrinking    | `reserved`, 352 bytes retained |
| `max_slot_wal_keep_size = 200MB`, idle | 128 MB                    | `lost`                         |

Without a slot, checkpoints recycled WAL and `pg_wal` stayed at
`max_wal_size`. With an idle slot, nothing was recycled: the slot held 366
MB and would have kept growing with every write. `active = f` was the tell:
no client was connected to the slot.

Reading the changes (`pg_logical_slot_get_changes`) moved the slot forward.
The space came back only at the following checkpoints, not at once: in an
earlier run the retained WAL fell from 367 MB to 12 MB after consuming.

With `max_slot_wal_keep_size = 200MB`, PostgreSQL removed the old WAL and
marked the slot `lost`. The disk was safe, but the consumer couldn't
continue:

```text
ERROR:  can no longer get changes from replication slot "cdc_orders"
DETAIL:  This slot has been invalidated because it exceeded the maximum reserved size.
```

A lost slot has to be dropped and recreated, and the consumer resynced
from a fresh snapshot, because the changes in between are gone.

## Common causes

### 1. A change data capture tool stopped

Debezium, a warehouse sync, an ETL tool or an event pipeline creates a
logical slot and reads from it. If the tool crashes, is paused, loses its
credentials or is deleted without dropping its slot, the slot stays and
keeps holding WAL. `active = f` with a large `retained` value is this case.

### 2. A replica is down or far behind

A physical replica that streams through a slot holds WAL the same way. A
replica that was shut down, or a test replica nobody removed, behaves like
an abandoned CDC slot.

### 3. The consumer is connected but slow

`active = t` with a growing `retained` value means the consumer reads more
slowly than the database writes: a bulk backfill, a slow sink, or one huge
transaction that logical decoding has to process in one go.

### 4. Another source of WAL retention

If no slot holds much, look at `wal_keep_size` (WAL kept for replicas
without slots) and at WAL archiving: when `archive_command` keeps failing,
PostgreSQL keeps the files it couldn't archive. `pg_stat_archiver` shows
the failures.

## What each setting does

Checked 19 December 2026, against PostgreSQL 16's docs:

| Setting                                  | Default   | Effect                                                            |
| ---------------------------------------- | --------- | ----------------------------------------------------------------- |
| `max_wal_size`                           | 1GB       | A soft target for WAL between checkpoints; slots can push past it |
| `max_slot_wal_keep_size`                 | -1 (none) | Caps WAL a slot may hold; past it the slot becomes `lost`         |
| `wal_keep_size`                          | 0         | Extra WAL kept for replicas that don't use slots                  |
| `wal_status` (in `pg_replication_slots`) | —         | `reserved`, `extended`, `unreserved` or `lost`                    |

`unreserved` means the slot's WAL is past `max_slot_wal_keep_size` and will
be removed at the next checkpoint unless the consumer catches up. Alert on
`retained` passing a size you choose, and on `wal_status` leaving
`reserved`, before the disk fills.

## On Gregale

On Gregale's managed PostgreSQL, custom roles can never have the
replication attribute, and creating a replication slot needs it (or
superuser, which is also never available). See
[custom roles](/docs/postgres-custom-roles).

Point-in-time restore keeps its own history: seven days. That history grows
with how much your databases write, not with their size, so rewriting 1 GiB
a day keeps about 7 GiB. Each plan includes restore history equal to its
storage pool: 1 GiB on Hobby, 5 GiB on Pro and 20 GiB on Scale. See
[usage and limits](/docs/postgres-usage-limits) and
[point-in-time restore](/docs/postgres-point-in-time-restore).

Related: [table bloat](/articles/postgres-table-bloat),
[restore a single table](/articles/pg-restore-single-table),
[undo a bad delete with point-in-time restore](/articles/undo-bad-delete-postgres-point-in-time-restore),
[schema changes under logical replication](/articles/postgres-logical-replication-ddl)
and [managed Postgres pricing compared](/articles/managed-postgres-pricing-compared).

Sources: PostgreSQL's [WAL settings](https://www.postgresql.org/docs/current/runtime-config-wal.html),
[replication settings](https://www.postgresql.org/docs/current/runtime-config-replication.html),
[pg_replication_slots](https://www.postgresql.org/docs/current/view-pg-replication-slots.html),
[logical decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
and [replication functions](https://www.postgresql.org/docs/current/functions-admin.html#FUNCTIONS-REPLICATION)
docs, checked 19 December 2026. Sizes, statuses and errors reproduced
locally with PostgreSQL 16.15.
