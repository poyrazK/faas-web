**During a Postgres failover, writes fail until the standby is promoted, and
an error on a write doesn't mean it wasn't saved. In our test on one machine,
writes failed for 0.24 seconds when the standby was promoted at once and for
10.3 seconds when promotion waited 10 seconds. With a synchronous standby, one
write that returned an error was already on the new primary: retrying it
without a key would have stored it twice. Give each write an idempotency key,
retry with the same key, and let a unique constraint drop the duplicate.**

```python
import time, uuid, psycopg

DSN = ("host=db-a,db-b port=5432,5432 dbname=app user=app "
       "target_session_attrs=read-write connect_timeout=2")

def record_payment(order_id, amount_cents):
    key = uuid.uuid4()  # one key per payment, reused on every retry
    deadline = time.monotonic() + 30
    while True:
        try:
            with psycopg.connect(DSN, autocommit=True) as conn:
                conn.execute(
                    "insert into payments (key, order_id, amount_cents) "
                    "values (%s, %s, %s) on conflict (key) do nothing",
                    (key, order_id, amount_cents),
                )
            return key
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.1)
```

`target_session_attrs=read-write` makes the driver skip a host that is still
a standby, so the same connection string works before and after promotion.
With a managed provider that moves one hostname to the new primary, keep a
single host and the same retry.

## What we saw

PostgreSQL 17.12, a primary and a streaming standby on one machine, 20
December 2026. One writer inserted a row every 5 ms through the two-host
connection string above, retrying after 100 ms; three other connections kept
updating rows. After 8 seconds we killed the primary with
`pg_ctl stop -m immediate` and promoted the standby.

| Run                                                | Failed writes | Longest gap between saved writes | Saved writes lost | Notes                                                     |
| -------------------------------------------------- | ------------- | -------------------------------- | ----------------- | --------------------------------------------------------- |
| Asynchronous standby, promoted at once (2 runs)    | 2             | 0.24–0.26 s                      | 0                 | Neither failed write had been committed                   |
| Asynchronous standby, promoted after 10 s          | 84            | 10.28 s                          | 0                 | Every retry in those 10 s failed                          |
| Synchronous standby, promoted at once              | 2             | 0.32 s                           | 0                 | 1 failed write was already on the new primary             |
| Synchronous standby, setting copied to the standby | —             | Never resumed                    | —                 | Every write on the promoted node waited and didn't return |

With the synchronous standby, 693 writes were saved in the 8 seconds before
the crash, against 1,042–1,054 with the asynchronous one: each commit waited
for the standby to confirm it.

## Why failovers lose or repeat writes

### Downtime is mostly detection

Promotion took about a tenth of a second; nearly all of the 10.28-second gap
was the wait before it. Providers wait on purpose, so a short network blip
doesn't swap databases: Render fails over after the primary has been
unavailable for 30 seconds, and AWS gives 60–120 seconds as the usual RDS
Multi-AZ failover time. Your retry window has to cover that, or the request
should fail with a clear error instead of piling up.

### An error doesn't tell you whether the write committed

If the primary dies after it commits but before the reply reaches the
client, the client gets a connection error for a write that happened. With
the synchronous standby, the commit had reached the standby, so the row
survived promotion while the client saw a failure. A retry that inserts a new
row creates a duplicate payment; a retry with the same key and
`on conflict (key) do nothing` found the row and moved on. For updates, store
the key in the same transaction and check it first.

### An asynchronous standby can miss the last commits

Our standby was under a millisecond behind on the same machine, so no saved
write was lost. Across zones and under write load the gap is wider: in our
[replica lag test](/articles/postgres-replica-lag-read-after-write) a replica
fell up to 626 ms behind. Writes acknowledged in that window are gone after a
failover. Render's documentation says the same of its asynchronous standby:
an automatic failover can lose a small number of the most recent writes.

### A copied setting can hang every write after promotion

`pg_basebackup` copies the primary's `postgresql.conf`. With
`synchronous_standby_names = '*'` copied over, the promoted standby waited
for a standby of its own, and every write hung with no error and no timeout.
Clearing the setting on the standby and reloading before promotion fixed it.
A synchronous primary also stops accepting writes when its only standby
stops, for the same reason.

## Failover by provider

Checked 20 December 2026, against each provider's documentation:

| Provider                                                                                                              | Standby                                           | Failover time in the docs                          | Recent writes on failover                       |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| [Render Postgres with HA](https://render.com/docs/postgresql-high-availability)                                       | Asynchronous standby in another zone, same region | After 30 s unavailable, then a few seconds         | A small number of the latest writes can be lost |
| [Amazon RDS Multi-AZ instance](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html) | Synchronous standby in another zone               | Typically 60–120 s                                 | Replicated synchronously before commit returns  |
| [Neon](https://neon.com/docs/introduction/high-availability)                                                          | No standby compute; storage spread across zones   | Compute restarts in a few seconds to a few minutes | Kept in storage spread across zones             |
| Gregale                                                                                                               | None; one zone                                    | No high-availability promise                       | Kept; unavailable until the zone recovers       |

## Verify it

Run the same drill against a staging copy before you rely on failover: log
every key your writer was told succeeded, kill the primary, then count them
on the new primary.

```sql
-- on the new primary, with the keys the app logged as saved
SELECT count(*) FROM payments WHERE key = ANY(%(saved_keys)s);
```

Compare that count with the number of keys, and check the keys of failed
writes too: any found there were saved despite the error.

## On Gregale

On Gregale (we run it), [managed
Postgres](/articles/managed-postgres-pricing-compared) runs each database in
one zone with no standby, and makes no high-availability promise. A zone
outage keeps committed writes, but the database is unavailable until the zone
recovers. Point-in-time restore with `restore --switch` and the 7-day
`gregale postgres recover` cover bad data and mistaken deletes, not a zone
failure. The retry-with-key code above still applies: a restore switch has
under a minute of downtime, and a database that suspended when idle takes a
moment to start. If you need automatic failover across zones, use a provider
with a standby.

Related: [replica lag and read-after-write](/articles/postgres-replica-lag-read-after-write),
[Postgres replication slot lag](/articles/postgres-replication-slot-lag) and
[Neon alternatives](/articles/neon-alternatives).

Sources: measurements with PostgreSQL 17.12 and psycopg 3.3 on one machine,
20 December 2026; the provider documentation linked above; the
[libpq connection parameters](https://www.postgresql.org/docs/current/libpq-connect.html).
