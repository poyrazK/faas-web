**A fixed `jobId` deduplicates BullMQ jobs for as long as a job with that id
exists, including finished and failed jobs you haven't removed, and it does
so silently.** If you want "one at a time" or "at most once per window", use
the `deduplication` option instead: it frees the key when the job finishes
or fails, or after a time-to-live, and it emits a `deduplicated` event when
it drops a job.

```js
import { Queue } from 'bullmq';

const queue = new Queue('imports', { connection });

// Simple mode: drop new jobs while one with this id is waiting or running
await queue.add('import', { account: 42 }, { deduplication: { id: 'import-acct-42' } });

// Throttle mode: at most one job per id every 2 seconds
await queue.add('import', { account: 42 }, { deduplication: { id: 'import-acct-42', ttl: 2000 } });

// Debounce mode: keep only the latest job, run it once things go quiet
await queue.add(
  'import',
  { account: 42, rev: 3 },
  {
    delay: 1000,
    deduplication: { id: 'import-acct-42', ttl: 1000, extend: true, replace: true },
  }
);
```

## What we saw

BullMQ 6.9.0 and Redis 8.4.0 on 20 December 2026. One worker with
concurrency 1 and 300 ms jobs. Each test added three revisions of the same
import, `rev1`, `rev2` while `rev1` was queued or running, and `rev3` after
`rev1` had finished.

| Options                                                     | Jobs that ran    | What happened to the others                          |
| ----------------------------------------------------------- | ---------------- | ---------------------------------------------------- |
| None                                                        | rev1, rev2, rev3 | Every add runs                                       |
| `jobId`, finished jobs kept (the default)                   | rev1             | rev2 and rev3 returned rev1's id; no event, no error |
| `jobId` + `removeOnComplete: true`                          | rev1, rev3       | rev2 dropped silently                                |
| `jobId`, rev1 failed and was kept                           | none after rev1  | rev2 returned the failed job's id and never ran      |
| `deduplication: { id }` (simple)                            | rev1, rev3       | rev2 dropped, 1 `deduplicated` event                 |
| Simple, rev1 failed                                         | rev2             | A failure frees the key                              |
| Throttle, `ttl: 2000`                                       | rev1, rev3       | rev2 at 0.8 s dropped even though rev1 had finished  |
| Debounce, `delay` + `extend` + `replace`, adds 300 ms apart | rev3             | rev1 and rev2 replaced, 2 `deduplicated` events      |
| `keepLastIfActive`, rev2 and rev3 added while rev1 ran      | rev1, then rev3  | rev2 replaced by rev3                                |

The `jobId` rows are the surprise. `queue.add` returns a job with the same
id and no hint that nothing new was queued. With the default settings,
which keep finished jobs, that id stays taken until the job is removed, so a
nightly import with a fixed id runs once and then never again.

## Why a job didn't run

### 1. A finished or failed job still holds the `jobId`

`jobId` is a primary key, not a lock. Remove finished jobs
(`removeOnComplete`, `removeOnFail`) or build the id from what makes the
work unique, such as `import-acct-42-2026-12-20`.

### 2. The throttle window was still open

Throttle mode keeps the key for the full `ttl`, whether or not the job has
finished. Our rev2 was dropped 0.8 s after rev1, after rev1 had completed.
Use simple mode if "while one is running" is what you mean.

### 3. Debounce kept replacing the job

With `extend` and `replace`, each new add resets the delay and swaps in the
new data. A stream of adds closer together than the delay never runs at
all until it stops.

### 4. Redis evicted the keys

BullMQ needs `maxmemory-policy noeviction`. Under any other policy, a full
Redis can evict a job or a deduplication key, and the next add runs a
duplicate. BullMQ logs a warning at startup when the policy is wrong.

## Which mode to use

Checked 20 December 2026, against BullMQ's deduplication guide:

| You want                              | Use                                                 |
| ------------------------------------- | --------------------------------------------------- |
| Never run the same logical job twice  | `jobId` from the job's identity, keep finished jobs |
| One running or queued at a time       | `deduplication: { id }`                             |
| At most one per time window           | `deduplication: { id, ttl }`                        |
| Only the latest of a burst            | Debounce: `delay`, `ttl`, `extend`, `replace`       |
| Latest after the current one finishes | `keepLastIfActive`                                  |

None of these make the work itself idempotent. A job that is retried after
a worker crash runs again with the same id; guard side effects with the job
id, for example a unique constraint on it in your database.

## On Gregale

Redis-compatible caches are in beta on Hobby, Pro and Scale. Create one
for BullMQ with `--eviction-policy noeviction`, since the default is
`allkeys-lru`, and bind it to the app (`gregale redis bind jobs --app web`
sets `REDIS_URL`). The cache keeps its data while it is parked, but it has
no disk persistence or replica: if it crashes while running, it starts
empty. Keep the record of what must happen in Postgres and treat the queue
as delivery. Run the worker as a Compose service without `ports:`, which
Gregale runs as a background service.

Related: [BullMQ global concurrency](/articles/bullmq-global-concurrency),
[pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq),
[idempotency keys for APIs](/articles/api-idempotency-key) and
[a Node.js API and worker](/articles/nodejs-api-and-worker).

Sources: BullMQ's [deduplication](https://docs.bullmq.io/guide/jobs/deduplication),
[job ids](https://docs.bullmq.io/guide/jobs/job-ids) and
[going to production](https://docs.bullmq.io/guide/going-to-production)
guides, checked 20 December 2026. Behaviour reproduced locally with BullMQ
6.9.0 and Redis 8.4.0.
