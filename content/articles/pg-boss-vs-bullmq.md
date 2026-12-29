**Use pg-boss when your data is already in Postgres and a job must commit
with it; use BullMQ when you need jobs picked up in milliseconds at high
rates and can run Redis for it.** In our test BullMQ started jobs in 1 ms
at the median at every rate. pg-boss with its default polling took about a
second and fell behind at 100 jobs a second; tuned, it held 0.2–0.26 s up
to 500 a second, at the cost of 3 rows and about 5 kB of WAL per job in
your database.

pg-boss's strongest feature is the one BullMQ can't offer: creating the job
in the same transaction as the row it is about.

```js
import { PgBoss } from 'pg-boss';

const boss = new PgBoss({ connectionString: process.env.DATABASE_URL });
await boss.start();

const client = await pool.connect();
await client.query('BEGIN');
const { rows } = await client.query('INSERT INTO orders (cents) VALUES ($1) RETURNING id', [500]);
await boss.send(
  'email-receipt',
  { orderId: rows[0].id },
  {
    db: { executeSql: (text, values) => client.query(text, values) },
  }
);
await client.query('COMMIT'); // order and job commit together, or neither does
client.release();
```

With BullMQ, `queue.add` after the commit can be lost in a crash, and
before the commit it can run a job for an order that was rolled back. The
[transactional outbox](/articles/transactional-outbox-postgres) closes that
gap at the cost of a relay.

## What we saw

pg-boss 12.43.0 on PostgreSQL 16.15 and BullMQ 6.9.0 on Redis 8.4.0, both
local, 20 December 2026. 1 KB jobs, 5 ms of work each, 10 seconds at each
rate. Pickup is the time from enqueue to the handler starting.

| Setup                         | 20 jobs/s, p50 / p95 | 100 jobs/s, p50 / p95  | 500 jobs/s, p50 / p95       |
| ----------------------------- | -------------------- | ---------------------- | --------------------------- |
| pg-boss defaults              | 1,052 / 1,949 ms     | 21 s / 38.8 s (behind) | 1,385 of 5,000 done in 60 s |
| pg-boss tuned                 | 260 / 474 ms         | 202 / 414 ms           | 244 / 455 ms                |
| pg-boss tuned + LISTEN/NOTIFY | 5 / 10 ms            | 2 / 4 ms               | 2 / 8 ms                    |
| BullMQ, worker concurrency 40 | 1 / 2 ms             | 1 / 2 ms               | 1 / 2 ms                    |

"Tuned" was `batchSize: 50`, `localConcurrency: 8`,
`pollingIntervalSeconds: 0.5` and fetching again at once when a batch came
back full. The defaults fetch 10 jobs every 2 seconds with 4 handlers.

| Cost per job          | pg-boss tuned | pg-boss + NOTIFY | BullMQ     |
| --------------------- | ------------- | ---------------- | ---------- |
| Postgres transactions | 1.0–1.2       | 12–18            | 0          |
| Postgres rows written | 3             | 3                | 0          |
| WAL                   | ~5 kB         | ~5 kB            | 0          |
| Redis commands        | 0             | 0                | 57–62      |
| Connections held      | 9–11          | 11–12            | Redis only |

The NOTIFY mode is fast because each notification wakes the workers, and
each wake-up is a fetch: 12–18 transactions per job. Through a pooler in
transaction mode it was worse than polling: pg-boss logged
`LISTEN/NOTIFY channel registration was lost` and pickup rose to a 6.1–6.6 s
median. See [LISTEN/NOTIFY as a queue](/articles/postgres-listen-notify-queue)
for why.

Retries of a job that always failed, 3 retries with backoff:

| Library | Attempt times         | Settings                                                     |
| ------- | --------------------- | ------------------------------------------------------------ |
| pg-boss | 0.5, 2.5, 5.5, 11.0 s | `retryLimit: 3, retryDelay: 1, retryBackoff: true`           |
| BullMQ  | 0.0, 1.1, 3.1, 7.2 s  | `attempts: 4, backoff: { type: 'exponential', delay: 1000 }` |

## Where each one hurts

### pg-boss

- **Pickup latency is the polling interval.** Defaults suit background
  work measured in seconds. Lower the interval and raise the batch size
  before you blame Postgres.
- **The jobs table is a hot table.** Every job is an insert and two
  updates, so autovacuum and the archive settings matter at volume. See
  [Postgres table bloat](/articles/postgres-table-bloat).
- **It needs to create its schema.** On first start pg-boss creates its
  tables. A login that may only read and write rows fails with
  `permission denied for database`; install with a login that can create,
  and start the app with `migrate: false`.

### BullMQ

- **Redis is the only copy of the job.** BullMQ needs
  `maxmemory-policy noeviction`, and jobs are as durable as your Redis
  persistence settings.
- **A job can't commit with your data.** Use an outbox, or make the job
  check that its row exists before it acts.
- **Concurrency is per worker.** See
  [BullMQ global concurrency](/articles/bullmq-global-concurrency).

## Which to pick

Checked 20 December 2026, against both projects' READMEs:

| Situation                                              | Pick                                                                                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Jobs must commit or roll back with your data           | pg-boss                                                                                                                           |
| A few jobs a second, no Redis in the stack             | pg-boss                                                                                                                           |
| Sub-second pickup at hundreds of jobs a second         | BullMQ                                                                                                                            |
| Rate limits, deduplication windows, parent-child flows | BullMQ                                                                                                                            |
| Steps that must survive restarts and resume mid-way    | A workflow engine; see [moving a BullMQ flow to a durable workflow](/articles/durable-workflows-nodejs#moving-a-bullmq-flow-over) |

## On Gregale

The default `read_write` login reads and writes rows in the `public` schema
and can't create anything, so a pg-boss that installs itself at startup
fails. Install its tables from the release task with the `migration`
login, using `schema: 'public'`, and start the serving app with
`migrate: false`. We checked this split with a login that can only read and
write rows in `public`: installed in pg-boss's own `pgboss` schema, the app
failed with `permission denied for schema pgboss`; installed in `public`,
it started, sent and worked jobs, also through a pooler in transaction mode
as `read_write` uses. Leave pg-boss's LISTEN/NOTIFY off on that pooled
login.

For BullMQ, Redis-compatible caches are in beta on Hobby, Pro and Scale.
Create one with `--eviction-policy noeviction`. It keeps its data while
parked but has no disk persistence or replica, so it starts empty after a
crash. Either way, run workers as a Compose service without `ports:`.

Related: [BullMQ job deduplication](/articles/bullmq-job-deduplication),
[transactional outbox](/articles/transactional-outbox-postgres),
[Celery retry backoff and jitter](/articles/celery-retry-backoff-jitter) and
[a Node.js API and worker](/articles/nodejs-api-and-worker).

Sources: the [pg-boss](https://github.com/timgit/pg-boss) and
[BullMQ](https://docs.bullmq.io/) docs, checked 20 December 2026. Numbers
reproduced locally with pg-boss 12.43.0, BullMQ 6.9.0, PostgreSQL 16.15,
PgBouncer 1.26.1 and Redis 8.4.0.
