**You can partition a live Postgres table without copying it: create a
partitioned table for new rows, then attach the old table as one partition
that holds everything before a cutoff.** Writes pause only for a short
rename-and-attach transaction, provided two things are ready first: a unique index that includes the partition key, built
concurrently, and a validated `CHECK` constraint that proves the old rows
fit the range. Old data then ages out as a whole; new data gets a
partition per month. Copying the rows into a new table works too, but it
writes the whole table a second time and needs a way to catch up on the
writes made during the copy.

The preparation, which never blocks writes for long:

```sql
-- the new parent, with its own sequence and partitions from the cutoff on
CREATE SEQUENCE events_p_id_seq AS bigint;
CREATE TABLE events_p (
  id bigint NOT NULL DEFAULT nextval('events_p_id_seq'),
  created_at timestamptz NOT NULL,
  account_id int NOT NULL,
  kind text NOT NULL,
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);
ALTER SEQUENCE events_p_id_seq OWNED BY events_p.id;
CREATE TABLE events_2026_12b PARTITION OF events_p
  FOR VALUES FROM ('2026-12-21 00:00+00') TO ('2027-01-01 00:00+00');
CREATE TABLE events_2027_01 PARTITION OF events_p
  FOR VALUES FROM ('2027-01-01 00:00+00') TO ('2027-02-01 00:00+00');

-- on the old table
CREATE UNIQUE INDEX CONCURRENTLY events_id_created_at_key ON events (id, created_at);
ALTER TABLE events ADD CONSTRAINT events_legacy_range
  CHECK (created_at < '2026-12-21 00:00+00') NOT VALID;
ALTER TABLE events VALIDATE CONSTRAINT events_legacy_range;
```

The switch, in one short transaction:

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE events RENAME TO events_legacy;
ALTER TABLE events_p RENAME TO events;
SELECT setval('events_p_id_seq', (SELECT last_value FROM events_id_seq));
ALTER TABLE events_legacy DROP CONSTRAINT events_pkey;
ALTER TABLE events_legacy ADD CONSTRAINT events_legacy_pkey
  PRIMARY KEY USING INDEX events_id_created_at_key;
ALTER TABLE events ATTACH PARTITION events_legacy
  FOR VALUES FROM (MINVALUE) TO ('2026-12-21 00:00+00');
COMMIT;
```

## What we saw

PostgreSQL 16.15 on 20 December 2026, with an `events` table of 1,000,000
rows (100 MB) and a writer inserting one row every 10 ms for the whole run.

The two errors you meet first:

```text
ERROR:  unique constraint on partitioned table must include all partitioning columns
DETAIL:  PRIMARY KEY constraint on table "events_p" lacks column "created_at" which is part of the partition key.
```

```text
ERROR:  multiple primary keys for table "events_legacy" are not allowed
```

The first comes from giving the new table a primary key on `id` alone. The
second from attaching the old table while it still has its own primary key
on `id`. Swapping that key for the `(id, created_at)` index, as above,
fixes both.

| Step                                 | Time       | Lock and effect on writes               |
| ------------------------------------ | ---------- | --------------------------------------- |
| `CREATE UNIQUE INDEX CONCURRENTLY`   | 2.4 s      | Writes continue                         |
| `CHECK … NOT VALID`                  | 0.9 ms     | Brief                                   |
| `VALIDATE CONSTRAINT` (1M rows)      | 34 ms      | Writes continue                         |
| Switch statements, with the `CHECK`  | about 3 ms | `ACCESS EXCLUSIVE` on the table         |
| `COMMIT` of the switch               | 455 ms     | Lock held until the disk flush finishes |
| `ATTACH PARTITION` without a `CHECK` | 717.8 ms   | Scans every row under the lock          |

With the validated constraint, `ATTACH PARTITION` took 0.5 ms because
PostgreSQL could skip scanning the old rows. Without it, the attach alone
took 717.8 ms, all of it holding the lock. The commit's 455 ms was this
busy laptop's disk flush; on a quiet server it's usually far shorter. The
writer made 3,829 inserts
during the run and none failed. Its slowest insert took 159 ms; this busy
laptop showed spikes like that outside the switch too, so don't read that
as the switch's cost.

Rows landed where the bounds say. `2026-12-20 23:59:59.999999+00` went to
`events_legacy`, `2026-12-21 00:00+00` to `events_2026_12b`, and
`2027-01-01 00:00+00` to `events_2027_01`. A row for February, with no
partition yet, failed with `no partition of relation "events" found for row`.

## What can go wrong

### 1. The switch waits behind a long query

We held an 8-second read open on the table and ran the switch. With
`lock_timeout = '3s'`, it failed with `canceling statement due to lock
timeout`, and the whole transaction rolled back: `events` was still the
old table. The writer, though, stalled for 3,000 ms, because its inserts
queued behind the switch's waiting lock. Without a `lock_timeout`, that
stall lasts as long as the long query. Keep the timeout short and retry.

### 2. Dropping the old partition fails later

If the new table takes ids from the old table's identity sequence, dropping
`events_legacy` months later fails:

```text
ERROR:  cannot drop table events_legacy because other objects depend on it
DETAIL:  default value for column id of table events depends on sequence events_id_seq
```

and `ALTER SEQUENCE … OWNED BY` refuses with `cannot change ownership of
identity sequence`. Give the new table its own sequence and move it past
the old one inside the switch, as above. We tested that version too: the
old partition detached and dropped cleanly, and new ids continued.

### 3. Foreign keys and unique constraints

A unique constraint on a partitioned table must include the partition key,
so another table can't reference `events (id)` alone anymore. Find those
foreign keys before you start:

```sql
SELECT conrelid::regclass, conname FROM pg_constraint
WHERE confrelid = 'events'::regclass AND contype = 'f';
```

### 4. No partition for the next month

Inserts fail the moment they pass the last partition's upper bound. Create
partitions ahead of time from a scheduled job, and alert when fewer than
two future months exist.

## Expiring old data: DELETE or DROP

We filled two monthly partitions with 300,000 rows each (33 MB apiece) and
removed one month each way, with the writer still running:

| Method                                           | Time           | WAL written | Space afterwards     |
| ------------------------------------------------ | -------------- | ----------- | -------------------- |
| `DELETE … WHERE created_at` in the month         | 107 ms         | 40 MB       | Still 33 MB          |
| `DETACH PARTITION … CONCURRENTLY` + `DROP TABLE` | 1.9 ms + 18 ms | 104 kB      | Returned to the disk |

The `DELETE` left a 33 MB table of dead rows for vacuum to deal with; see
[table bloat](/articles/postgres-table-bloat). Rows in `events_legacy` age
out the slow way, by `DELETE` in batches, until the whole partition is past
retention and you can detach and drop it.

## On Gregale

Run the preparation and the switch as migrations in the release command,
which runs once per deploy before the new version serves traffic. It uses
the `migration` login, which connects directly, so `SET LOCAL lock_timeout`
and `CREATE INDEX CONCURRENTLY` (in its own migration, outside a
transaction) behave as above. Release commands of one app run one at a time
per environment. Create next month's partition from a [cron](/docs/crons)
that calls an endpoint in your app. If a switch waits on locks, see who
holds them while it happens:

```sh
gregale postgres incident get orders --app api --env production --lock-details
```

Related: [CREATE INDEX CONCURRENTLY](/articles/postgres-create-index-concurrently),
[rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy),
[table bloat](/articles/postgres-table-bloat) and
[statement timeout](/articles/postgres-statement-timeout).

Sources: PostgreSQL's [table partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html),
[ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
and [lock timeout setting](https://www.postgresql.org/docs/current/runtime-config-client.html)
docs, checked 20 December 2026. Timings, errors and row placement
reproduced locally with PostgreSQL 16.15 and node-postgres 8.23.1.
