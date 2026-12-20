**A transactional outbox writes the event into a Postgres table in the same
transaction as the order, and a separate relay publishes it afterwards.**
The order and its event then commit together or not at all, so a crash
between "saved the order" and "told the other system" can no longer lose
the event. The price is that the relay can send an event twice, after a
crash between sending and marking it sent, so every consumer must ignore an
event id it has already processed.

The write path:

```sql
BEGIN;
INSERT INTO orders (cents) VALUES (500) RETURNING id;        -- say 42
INSERT INTO outbox (topic, payload) VALUES ('order.placed', '{"order_id": 42}');
COMMIT;
```

The outbox table and the relay's loop:

```sql
CREATE TABLE outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  topic text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (id) WHERE published_at IS NULL;

-- relay, in one transaction per batch
BEGIN;
SELECT id, event_id, payload FROM outbox
WHERE published_at IS NULL ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED;
-- publish each event, then:
UPDATE outbox SET published_at = now() WHERE id = ANY($1);
COMMIT;
```

The consumer, deduplicating by event id:

```sql
INSERT INTO processed (event_id, order_id) VALUES ($1, $2)
ON CONFLICT (event_id) DO NOTHING;
```

## What we saw

PostgreSQL 16.15 and node-postgres 8.23.1, on 20 December 2026. The
"broker" was a second database that recorded every delivery and the
consumer's processed events.

| Step                                                    | Orders | Outbox backlog | Deliveries | Processed |
| ------------------------------------------------------- | ------ | -------------- | ---------- | --------- |
| Relay stopped, 200 orders placed                        | 200    | 200            | 0          | 0         |
| App fails after both inserts, before `COMMIT`           | 200    | 200            | 0          | 0         |
| Relay sends 50 events, crashes before marking them sent | 200    | 200            | 50         | 50        |
| Relay restarts and drains the backlog                   | 200    | 0              | 250        | 200       |

The failed transaction left neither an order nor an event. The relay's
crash released its row locks, so all 200 events were still unpublished when
it restarted, and the 50 it had already sent went out a second time: 250
deliveries, 50 of them duplicates. The consumer's `ON CONFLICT` turned
those into 200 processed events, one per order.

Two relays draining 400 new events at once, in batches of 20 with
`FOR UPDATE SKIP LOCKED`, made exactly 400 deliveries. Neither relay picked
up a row the other had locked.

For comparison, the usual code without an outbox, save the order and then
publish, run with a crash after the commit, left order 1 in the database
and 0 deliveries. Nothing would ever retry that event.

## Where it goes wrong

### 1. The consumer isn't idempotent

The outbox guarantees at-least-once delivery, not exactly once. Record each
event id you process in the same transaction as its effect, with a unique
constraint, and skip ids you've seen.

### 2. The relay publishes outside the order of commits

Ordering by `id` is the order rows were inserted, not the order
transactions committed. A long transaction can commit an earlier id after a
later one was published. If consumers need per-order ordering, include a
version or sequence number per aggregate and let the consumer reject stale
ones.

### 3. The backlog is never cleaned up

Published rows pile up. Delete them in batches by age, or partition the
table by day and drop old partitions. Our cleanup of 600 published rows
took 1.1 ms; a table that has grown to millions needs batches and an index
on `published_at`.

### 4. The relay polls too often or too rarely

A relay that only polls adds up to one polling interval of delay. A
`NOTIFY` in the order's transaction can wake it at once, as long as the
relay still polls as a backstop; [LISTEN/NOTIFY](/articles/postgres-listen-notify-queue)
shows how notifications get lost when the listener is away.

## Outbox or a job queue

Checked 20 December 2026:

| You need to                                   | Use                                          |
| --------------------------------------------- | -------------------------------------------- |
| Tell another service or broker about a change | Outbox + relay                               |
| Run background work in your own app           | A Postgres-backed queue such as pg-boss      |
| Call your own endpoint later, with retries    | The same: the job row commits with the order |

A job library that stores jobs in the same database gives you the outbox
property for free, as long as you enqueue inside the order's transaction.
See [pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq).

## On Gregale

Run the relay as a background service, a Compose service without `ports:`,
which runs all the time. Its batches are single transactions, so `FOR
UPDATE SKIP LOCKED` works through the default pooled `read_write`
credential. If the relay delivers events to one of your own apps as async
invocations (in beta), send the event id as the `Idempotency-Key`: for 24
hours, a second request with the same key returns the original answer with
`Idempotent-Replayed: true` instead of starting another invocation. That
covers duplicates from a relay crash; keep the consumer's own dedupe for
anything older. Point-in-time restore covers the outbox like any other
table.

Related: [idempotency keys for APIs](/articles/api-idempotency-key),
[LISTEN/NOTIFY as a queue](/articles/postgres-listen-notify-queue),
[current transaction is aborted](/articles/current-transaction-is-aborted)
and [distributed locks without Redis](/articles/distributed-lock-without-redis-exclusive-operations).

Sources: PostgreSQL's [SELECT … FOR UPDATE SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)
and [INSERT … ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT)
docs, checked 20 December 2026. Counts reproduced locally with PostgreSQL
16.15 and node-postgres 8.23.1.
