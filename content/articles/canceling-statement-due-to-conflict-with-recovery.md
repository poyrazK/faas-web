**PostgreSQL's `canceling statement due to conflict with recovery` error means
a query on a read replica (a hot standby) was stopped so the replica could
keep replaying changes from the primary.** The primary removed rows or took a
lock that the replica's query still needed. The replica waits for the query,
up to `max_standby_streaming_delay` (30 seconds by default), and then cancels
it. The query itself did nothing wrong, so running it again often works.

```text
ERROR:  canceling statement due to conflict with recovery
DETAIL:  User query might have needed to see row versions that must be removed.
```

On the replica, these show how often it happens and why:

```sql
SHOW max_standby_streaming_delay;
SHOW hot_standby_feedback;
SELECT datname, confl_snapshot, confl_lock
FROM pg_stat_database_conflicts
WHERE datname = current_database();
```

`confl_snapshot` counts queries cancelled because rows they could see were
removed. `confl_lock` counts queries cancelled because the primary needed an
exclusive lock on a table they were reading.

## What we saw

We ran a PostgreSQL 16.15 primary with a streaming replica,
`max_standby_streaming_delay = 2s`, on 19 December 2026:

| Test                                       | On the primary                                                                                                     | Replica query result                                                                                        | Counter              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | -------------------- |
| Snapshot conflict                          | `DELETE` half of 200,000 rows, then `VACUUM`, while a repeatable-read transaction on the replica was counting them | Cancelled after about 2 s, `DETAIL: User query might have needed to see row versions that must be removed.` | `confl_snapshot = 1` |
| Lock conflict                              | `DROP TABLE` while a replica transaction had read the table                                                        | Cancelled, `DETAIL: User was holding a relation lock for too long.`                                         | `confl_lock = 1`     |
| Snapshot test, `hot_standby_feedback = on` | Same `DELETE` and `VACUUM`                                                                                         | Not cancelled; both counts returned 200,000                                                                 | —                    |

With feedback on, the primary's `VACUUM VERBOSE` reported `100000 are dead
but not yet removable`: the primary kept the deleted rows because the replica
said a query still needed them. About 11 seconds after the replica query
ended, the next `VACUUM` removed all 100,000. The replica reports its oldest
transaction at each status interval (`wal_receiver_status_interval`, 10
seconds by default), so the primary learns late that rows are free.

## Common causes

### 1. VACUUM removed rows a long replica query could still see

Updates and deletes on the primary leave old row versions behind. `VACUUM`,
including autovacuum, removes them once no transaction on the primary needs
them. The primary doesn't know about queries on the replica, so the cleanup
arrives in the WAL and conflicts with any replica query whose snapshot can
still see those rows. Long reports and analytics queries on busy tables are
the usual victims. PostgreSQL's docs add that the same cleanup can conflict
with queries reading the affected page even when the removed data isn't
visible to them.

### 2. DDL or an explicit lock on the primary

`ACCESS EXCLUSIVE` locks taken on the primary, by `LOCK`, `DROP TABLE`,
`TRUNCATE` and many forms of `ALTER TABLE`, are replayed on the replica and
conflict with any replica query reading that table. Migrations that run
while replicas serve reports produce bursts of these.

### 3. The replica's query is longer than the replay delay allows

`max_standby_streaming_delay` is not a per-query timeout. It's the total
time the replica may spend applying WAL it has received before it cancels
whatever is in the way. A replica that already fell behind has less of that
budget left, so even shorter queries get cancelled during busy periods.

## Fix it

Each fix trades something. Checked 19 December 2026:

| Option                                                        | What it fixes                                                                                           | What it costs                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Retry the query in a new transaction                          | Any occasional cancellation; PostgreSQL's docs note a cancelled query "may well succeed" when run again | Nothing, if the query is cheap to rerun                                                             |
| Raise `max_standby_streaming_delay` (or `-1` to wait forever) | Snapshot and lock conflicts, up to the new limit                                                        | Replication lag: the replica stops applying changes while it waits, so other readers see older data |
| `hot_standby_feedback = on` on the replica                    | Snapshot conflicts from `VACUUM`                                                                        | Dead rows stay on the primary while replica queries run, which can bloat tables                     |
| A separate replica for long reports                           | Keeps the trade-offs above off the replica that serves the app                                          | Another server                                                                                      |

Managed services expose the same settings:

| Service                         | What it documents                                                                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Amazon RDS for PostgreSQL       | Raise `max_standby_streaming_delay` or `max_standby_archive_delay`, or turn on `hot_standby_feedback`, which is off by default and can bloat the primary |
| Google Cloud SQL for PostgreSQL | `hot_standby_feedback` and `max_standby_streaming_delay` are in its list of supported flags                                                              |

## Measure lag correctly first

Before raising delays, check whether the replica is actually behind. On the
primary:

```sql
SELECT application_name, replay_lag,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes_behind
FROM pg_stat_replication;
```

In our run that showed a replay lag of 0.5 ms and 0 bytes behind, while the
popular replica-side check `now() - pg_last_xact_replay_timestamp()` showed
4.6 seconds. The second number measures time since the last replayed
transaction, so it grows whenever the primary is idle, not only when the
replica lags.

## On Gregale

Gregale's [managed PostgreSQL](/docs/postgres) gives read-only code its own
credential, so reads can use a separate URL from writes:

```sh
gregale postgres attach orders my-api --access read_only --env READ_DATABASE_URL
```

For long reports, a [branch](/docs/postgres-branches) is another option. It's
a full, writable copy of the database made from the source's current state.
Because it's its own database and not a standby replaying the primary's WAL,
queries on it can't be cancelled by recovery conflicts. The data is as of the
moment you branched, so it fits reports and exports, not reads that must see
the latest write.

```sh
gregale postgres branch orders orders-report --ttl 2h
```

Related: [Postgres idle in transaction](/articles/postgres-idle-in-transaction),
[current transaction is aborted](/articles/current-transaction-is-aborted),
[Postgres CREATE INDEX CONCURRENTLY](/articles/postgres-create-index-concurrently) and
[Prisma P1017: server has closed the connection](/articles/prisma-p1017-server-has-closed-the-connection).

Sources: PostgreSQL's [hot standby](https://www.postgresql.org/docs/current/hot-standby.html),
[replication settings](https://www.postgresql.org/docs/current/runtime-config-replication.html)
and [statistics views](https://www.postgresql.org/docs/current/monitoring-stats.html),
AWS's [RDS conflict with recovery](https://repost.aws/knowledge-center/rds-postgresql-error-conflict-recovery)
article and Google Cloud's [Cloud SQL flags](https://cloud.google.com/sql/docs/postgres/flags),
checked 19 December 2026. Errors reproduced locally with a PostgreSQL 16.15
primary and streaming replica.
