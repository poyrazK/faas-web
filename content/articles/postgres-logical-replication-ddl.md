**Postgres logical replication copies row changes, not schema changes, and
through PostgreSQL 18 it doesn't keep sequences in step either.** Every
`ALTER TABLE` and `CREATE TABLE` has to be run on both sides by you, in an
order that never leaves the subscriber missing a column the publisher
sends. Add things on the subscriber first; remove them on the publisher
first. Before a cutover, move each sequence past the highest id the tables
hold, or the first insert on the new primary fails with a duplicate key.

The order that keeps replication running:

| Change                 | Do it on                                               |
| ---------------------- | ------------------------------------------------------ |
| Add a column           | Subscriber first, then publisher                       |
| Add a table            | Subscriber, publisher, then `REFRESH PUBLICATION`      |
| Drop a column          | Publisher first, wait until caught up, then subscriber |
| Rename a column        | Add the new one, copy, switch the app, drop the old    |
| Change a column's type | Widen on the subscriber first; never narrow it first   |

## What we saw

Two PostgreSQL 16.15 clusters on 20 December 2026: a publisher with
`CREATE PUBLICATION shop_pub FOR ALL TABLES` and a subscriber with the same
`orders` table. The initial copy brought over 1,000 of 1,000 rows.

**A column added on the publisher only.** The next insert stopped
replication. The subscriber's apply worker logged this, exited and retried
about every 5 seconds:

```text
ERROR:  logical replication target relation "public.orders" is missing replicated column: "coupon"
```

`pg_stat_subscription_stats.apply_error_count` climbed to 11 while nothing
was applied. Adding the column on the subscriber let it catch up, including
the row that had been stuck. Renaming a column on the publisher alone failed
the same way, naming the new column.

**A column dropped on the subscriber first.** That stalled replication too.
Dropping it on the publisher afterwards did _not_ unstick it: the changes
already queued still carried the column. We had to add it back on the
subscriber, let it catch up, and then drop it.

**A table created on the publisher.** With `FOR ALL TABLES`, its first
insert blocked replication of _every_ table until the subscriber had it:

```text
ERROR:  logical replication target relation "public.refunds" does not exist
```

After `CREATE TABLE refunds` on the subscriber, other tables flowed again,
but `refunds` itself stayed empty until
`ALTER SUBSCRIPTION shop_sub REFRESH PUBLICATION`, which copied its row.

**A table without a primary key.** An `UPDATE` failed on the publisher
itself, not the subscriber:

```text
ERROR:  cannot update table "audit_log" because it does not have a replica identity and publishes updates
HINT:  To enable updating the table, set REPLICA IDENTITY using ALTER TABLE.
```

**Sequences.** The subscriber's `orders_id_seq` was still at 1 after 1,005
rows had been replicated. The first insert there failed:

```text
ERROR:  duplicate key value violates unique constraint "orders_pkey"
DETAIL:  Key (id)=(1) already exists.
```

Copying `last_value` from the publisher's sequence wasn't enough either.
Some rows had been inserted with explicit ids (`OVERRIDING SYSTEM VALUE`),
so the publisher's sequence said 1,001 while `max(id)` was 2,003. A
sequence set to 1,001 works until it reaches 2,000. Use whichever is
higher.

## A read-only cutover, rehearsed

These steps took the subscriber to a primary with every row and no
duplicate ids:

```sql
-- 1. publisher: stop writes, end existing sessions
ALTER DATABASE shop SET default_transaction_read_only = on;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
WHERE datname = 'shop' AND pid <> pg_backend_pid();

-- 2. publisher and subscriber: wait until these match
SELECT pg_current_wal_lsn();                                   -- publisher
SELECT latest_end_lsn FROM pg_stat_subscription;               -- subscriber

-- 3. subscriber: sequences past the highest id
SELECT setval('orders_id_seq', greatest(<publisher last_value>, (SELECT max(id) FROM orders)));

-- 4. subscriber: detach from the old primary
DROP SUBSCRIPTION shop_sub;
```

After step 1, writes on the publisher failed with `cannot execute INSERT in
a read-only transaction`, which is how you know the app is really stopped.
The LSNs matched, row counts matched on all three tables, and a
`pg_dump --schema-only` diff of both databases showed one difference: the
`REPLICA IDENTITY FULL` we had set on the publisher. `DROP SUBSCRIPTION`
also dropped the replication slot on the publisher; check
`pg_replication_slots` afterwards, because a slot left behind keeps WAL
forever ([replication slot lag](/articles/postgres-replication-slot-lag)).

## PostgreSQL 19 and sequences

PostgreSQL 19's docs add `ALTER SUBSCRIPTION … REFRESH SEQUENCES`, which
re-synchronizes sequences the subscription already knows about, and only
when the publisher runs 19 or later. Our test ran 16, where it doesn't
exist. On 18 and older, set the sequences yourself as in step 3.

## On Gregale

Gregale's managed databases run PostgreSQL 15 to 18. Gregale never hands
out an administrator login, and custom roles never get the replication
privilege, so you can't point a logical replication subscriber at a managed
database. Gregale documents moving a database in with
`pg_dump`: attach a `migration` credential and restore through
`gregale postgres connect`. A dump carries the sequences' values, but the
read-only window, the row counts and the schema diff above still apply to
the switch. For schema changes after the move, rehearse them on a branch
first:

```sh
gregale postgres branch orders pr-42 --ttl 1d
```

Related: [replication slot lag](/articles/postgres-replication-slot-lag),
[rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy),
[duplicate key violates unique constraint](/articles/postgres-duplicate-key-violates-unique-constraint)
and [restore a single table](/articles/pg-restore-single-table).

Sources: PostgreSQL's [logical replication restrictions](https://www.postgresql.org/docs/current/logical-replication-restrictions.html)
(version 19), [ALTER SUBSCRIPTION](https://www.postgresql.org/docs/current/sql-altersubscription.html)
and [replica identity](https://www.postgresql.org/docs/current/sql-altertable.html#SQL-ALTERTABLE-REPLICA-IDENTITY)
docs, checked 20 December 2026. Errors, counts and the cutover reproduced
locally with two PostgreSQL 16.15 clusters.
