**Postgres `LISTEN`/`NOTIFY` can wake your workers, but it can't be the
queue.** A notification goes only to sessions that are listening when it's
sent. PostgreSQL doesn't store it for later, so a worker that is restarting,
reconnecting or behind a transaction-mode pooler misses it for good. Keep
the jobs in a table, use `NOTIFY` as the doorbell, and have every worker
read the table when it starts and after each reconnect.

The pattern, with the job row and the notification in one transaction:

```sql
BEGIN;
INSERT INTO jobs (kind, payload) VALUES ('send_receipt', '{"order_id": 42}');
NOTIFY jobs;  -- delivered only if this transaction commits
COMMIT;
```

```js
// worker: listen, then catch up from the table on connect and on every ping
await client.query('LISTEN jobs');
client.on('notification', () => drain());
await drain(); // anything sent while this worker wasn't listening

async function drain() {
  const { rows } = await client.query(
    `UPDATE jobs SET started_at = now()
     WHERE id IN (SELECT id FROM jobs WHERE started_at IS NULL
                  ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED)
     RETURNING id, kind, payload`
  );
  for (const job of rows) await run(job);
}
```

## What we saw

PostgreSQL 16.15, PgBouncer 1.26.1, Node.js 26 and node-postgres 8.23.1,
on 20 December 2026. A sender sent 10 notifications, one every 100 ms, to
listeners connected three ways:

| Listener connected through    | Notifications received |
| ----------------------------- | ---------------------- |
| Directly to PostgreSQL        | 10 of 10               |
| PgBouncer in session mode     | 10 of 10               |
| PgBouncer in transaction mode | 0 of 10                |

The transaction-mode listener got no error. Its `LISTEN` ran on whichever
server connection PgBouncer lent it for that one statement, and the
connection went back to the pool. Notifications went to that server
connection, which no client was reading.

Then we dropped a direct listener for 0.8 seconds while the sender wrote
20 events, 100 ms apart, each as a row in an `events` table plus a
`NOTIFY`. The listener reconnected on its own and received 12 of the 20:
ids 7 to 14 were sent while it was away and never arrived. A catch-up
query on reconnect, `SELECT … FROM events WHERE id > 6`, returned all 8
missing rows. The table was the record; the notifications were only hints.

Three more behaviors from the same setup:

- A `NOTIFY` inside a transaction that rolled back was never delivered. One
  inside a transaction that committed arrived only after `COMMIT`: 0
  notifications before it, 1 after.
- Three identical notifications and one different one, sent in one
  transaction, arrived as two: `same` and `other`. PostgreSQL folds
  duplicates with the same channel and payload within a transaction.
- An 8,000-byte payload failed with `ERROR: payload string too long`; 7,999
  bytes went through. Send an id and look the row up instead of sending the
  data.

## When notifications get lost

### 1. The listener isn't connected

A deploy, a crash, a network blip or a pool recycling its connections all
leave a gap. Anything sent during the gap is gone, and nothing tells the
listener what it missed. A catch-up read from a table on every connect is
the only fix.

### 2. A transaction-mode pooler

PgBouncer in transaction mode, and poolers that work the same way, hand out
server connections per transaction. `LISTEN` doesn't survive the
transaction, so the listener hears nothing and sees no error. Listeners
need a session-mode pool or a direct connection.

### 3. The listener is inside a long transaction

PostgreSQL holds notifications until the receiving session is between
transactions. A worker that keeps a transaction open while it processes a
job receives the next notification only when that transaction ends.

### 4. The process is parked or scaled to zero

A scale-to-zero app isn't running while idle, so it isn't listening. A
process that should react to notifications has to run all the time.

## Table plus NOTIFY, or a job library

Checked 20 December 2026:

| Approach                           | Survives a disconnected worker | Retries and backoff | Extra system |
| ---------------------------------- | ------------------------------ | ------------------- | ------------ |
| `NOTIFY` with the data in payload  | No                             | Write them yourself | None         |
| Jobs table + `NOTIFY` as a wake-up | Yes, via catch-up reads        | Write them yourself | None         |
| pg-boss (Postgres)                 | Yes                            | Built in            | None         |
| BullMQ (Redis)                     | Yes                            | Built in            | Redis        |

If you need retries, delays and dead letters, a library that already uses
a table is less work than writing them. [pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq)
measures both, including pg-boss's own `LISTEN`/`NOTIFY` wake-ups. If the
event has to be published to another system after a commit, use a
[transactional outbox](/articles/transactional-outbox-postgres). If many
subscribers read the same events, compare [RabbitMQ, Kafka and Redis
Streams](/articles/rabbitmq-vs-kafka-vs-redis-streams).

## On Gregale

The default `read_write` credential of a managed database goes through a
connection pooler in transaction mode, and Gregale's docs list `LISTEN` and
`NOTIFY` among what doesn't work through it. Bind a `session` credential
for the process that listens:

```sh
gregale postgres attach orders my-worker --access session --env SESSION_DATABASE_URL
```

It connects directly, with the same privileges as `read_write`. A
`session` login allows at most 42 connections across all instances and
refuses more with `too many connections for role`, so give the listener its
own small pool. Run the listener as a background service, a Compose
service without `ports:`, which runs all the time; a web app parks when
idle and stops listening. See [connection pooling](/docs/postgres-connection-pooling).

Related: [transactional outbox](/articles/transactional-outbox-postgres),
[pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq),
[idle in transaction](/articles/postgres-idle-in-transaction) and
[a Node.js API and worker](/articles/nodejs-api-and-worker).

Sources: PostgreSQL's [NOTIFY](https://www.postgresql.org/docs/current/sql-notify.html)
and [LISTEN](https://www.postgresql.org/docs/current/sql-listen.html) docs
and PgBouncer's [features](https://www.pgbouncer.org/features.html) page,
checked 20 December 2026. Counts, gaps and errors reproduced locally with
PostgreSQL 16.15, PgBouncer 1.26.1 and node-postgres 8.23.1.
