**A read sent to a Postgres replica right after a commit on the primary
usually misses that commit. Streaming replication is asynchronous: the
primary confirms the commit before the replica has replayed it. In our test
on one machine, 969 of 1,000 reads sent to the replica straight after a
write didn't see the new row, even with no other load, and under load the
replica fell up to 626 ms behind. Checking the replica's replay position
first, and reading from the primary when it was behind, brought stale reads
to 0.**

```python
# After the write, on the primary:
lsn = primary.execute("select pg_current_wal_lsn()").fetchone()[0]

# Before the read, on the replica: wait briefly, then fall back
deadline = time.monotonic() + 0.020
while True:
    caught_up = replica.execute(
        "select pg_last_wal_replay_lsn() >= %s::pg_lsn", (lsn,)
    ).fetchone()[0]
    if caught_up or time.monotonic() > deadline:
        break
    time.sleep(0.001)
conn = replica if caught_up else primary
order = conn.execute("select * from orders where id = %s", (order_id,)).fetchone()
```

Keep the LSN in the user's session or a cookie after each write, so the next
request can make the same check.

## What we saw

PostgreSQL 17.12 with one streaming replica on the same machine, 20 December 2026. Each run wrote one order on the primary and then read it from the
replica, 1,000 times. "Under load" means four other connections were
updating 2,000-row batches the whole time.

| Read strategy                               | Load   | Stale reads | Read p50 | Read p95 | Notes                                                              |
| ------------------------------------------- | ------ | ----------- | -------- | -------- | ------------------------------------------------------------------ |
| Replica, no check                           | Idle   | 969         | 0.08 ms  | 0.44 ms  | Row appeared 0.06 ms later at p50, 0.89 ms at worst                |
| Replica, no check                           | Loaded | 983         | 0.07 ms  | 0.10 ms  | Row appeared 9.35 ms later at p95, 83.9 ms at p99, 626 ms at worst |
| Replica after LSN check, primary if > 20 ms | Idle   | 0           | 0.08 ms  | 0.13 ms  | 0 reads fell back to the primary                                   |
| Replica after LSN check, primary if > 20 ms | Loaded | 0           | 6.62 ms  | 21.5 ms  | 356 of 1,000 reads fell back                                       |
| `synchronous_commit = remote_apply`         | Idle   | 0           | 0.03 ms  | 0.06 ms  | Writes p50 0.10 ms, against 0.05 ms async                          |
| `synchronous_commit = remote_apply`         | Loaded | 0           | 0.03 ms  | 0.08 ms  | Writes p95 1.09 ms, against 0.24 ms async                          |

The idle numbers are a worst case for staleness: on one machine the next
query arrives within 0.1 ms, faster than the replica replays. Over a real
network the read takes longer to arrive, but under load the replica falls
much further behind, and the 626 ms worst case is what users notice.

## Why reads go stale

### The primary doesn't wait for the replica

With the default `synchronous_commit = on` and no synchronous standby, a
commit returns once the primary has flushed it. The replica receives the
change afterwards and replays it in its own time. AWS describes its
[RDS read replicas](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html)
the same way: updates are copied asynchronously.

### Lag grows with write volume

The replica replays changes in one process. When the primary writes faster,
or a long query on the replica holds replay back, the gap grows. Our
worst read waited 626 ms, while `pg_stat_replication.replay_lag` read under
0.1 ms a moment later. A single lag sample says little about the slow tail.

### Some reads can't be stale

A page that shows what the user just saved, a balance after a payment, or a
permission change has to reflect the write. Lists, search and dashboards
usually tolerate a few hundred milliseconds.

## Options

| Option                                                | Stale reads      | Cost                                                                      |
| ----------------------------------------------------- | ---------------- | ------------------------------------------------------------------------- |
| Send reads to the replica, no check                   | Yes              | None; fine for lists and reports                                          |
| Read from the primary for a few seconds after a write | Rare             | Primary load; a lag spike longer than the window still leaks              |
| Compare the replica's replay LSN, then fall back      | None in our test | One extra query per write and read; a share of reads moves to the primary |
| `synchronous_commit = remote_apply`                   | None             | Every write waits for the replica; if it stops, writes stop               |
| Read everything from the primary                      | None             | No read scaling                                                           |

Checked 20 December 2026, against each provider's documentation:

| Provider                                                                                               | How replicas get changes              | What the docs say about lag                                  |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------- | ------------------------------------------------------------ |
| [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html) | Asynchronous copy to the read replica | Lag exists and is reported per replica                       |
| [Amazon Aurora](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Replication.html)  | Replicas share the cluster volume     | Usually well under 100 ms, higher during heavy writes        |
| [Supabase](https://supabase.com/docs/guides/platform/read-replicas)                                    | Asynchronous replication              | There is a delay, called replication lag                     |
| [Neon](https://neon.com/docs/introduction/read-replicas)                                               | Replicas read the primary's storage   | No figure; a starting replica is up to date almost instantly |

## Verify it

Run the write-then-read loop against your own primary and replica, with your
real write load running, and count misses:

```sql
-- on the primary, while the load runs
SELECT application_name, replay_lag FROM pg_stat_replication;
```

Count misses in the application, not from `replay_lag` alone: our worst
stale read was far longer than any lag sample we took.

## On Gregale

On Gregale (we run it), a [managed
Postgres](/articles/managed-postgres-pricing-compared) database has no read
replicas: an app reads and writes the same database, so a read always sees
the app's committed writes and none of the code above is needed. The
trade-off is that reads don't scale out to replicas. If your read load needs
replicas, use a provider that offers them and one of the checks above.

Related: [Postgres replication slot lag](/articles/postgres-replication-slot-lag),
[logical replication and DDL](/articles/postgres-logical-replication-ddl) and
[Neon alternatives](/articles/neon-alternatives).

Sources: measurements with PostgreSQL 17.12 and psycopg 3.3 on one machine,
20 December 2026; the provider documentation linked above.

If the replica is there for reports, also [give the reporting tool a login that can only read](/articles/give-reporting-tool-read-only-access-postgres).
