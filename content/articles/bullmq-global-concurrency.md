**BullMQ's `concurrency` option limits one Worker, so every replica you add
raises the total.** To cap all workers together, for example at an upstream
API's limit of 5 requests in flight, set a global concurrency on the queue.
It is stored in Redis and every worker obeys it.

```js
import { Queue, Worker } from 'bullmq';

const queue = new Queue('sync', { connection });
await queue.setGlobalConcurrency(5); // all workers together

new Worker('sync', callUpstream, { connection, concurrency: 5 }); // per process
```

`queue.removeGlobalConcurrency()` removes the cap. For a limit per time
window rather than in flight, use the Worker's `limiter: { max, duration }`,
which BullMQ also enforces across workers.

## What we saw

BullMQ 6.9.0 and Redis 8.4.0 on 20 December 2026. A mock upstream allowed 5
calls in flight, took 100 ms per call and answered 429 above 5. Each replica
was a separate process with a Worker at concurrency 5. We added 300 jobs at
once with `addBulk`, one attempt each.

| Replicas | Global concurrency | Peak in flight | Over the quota | Done in |
| -------- | ------------------ | -------------- | -------------- | ------- |
| 1        | none               | 5              | 0              | 6.5 s   |
| 2        | none               | 10             | 158            | 3.3 s   |
| 4        | none               | 20             | 277            | 1.7 s   |
| 2 or 4   | 5                  | 5              | 0              | 6.5 s   |

To count over-quota calls, the upstream accepted everything in this run.
When it returned 429 instead, 290 of the 300 jobs failed with 2 replicas,
and the same 290 with 4.

With the cap, 2 or 4 replicas finished in the same 6.5 s as one: 300 calls
of 100 ms at 5 at a time take at least 6 s, whatever the worker count. Jobs
waited a median 3.2 s and at the 95th percentile 6.0 s.

## Why the upstream still sees too many requests

### 1. The limit is on the Worker, not the queue

`new Worker(name, fn, { concurrency: 5 })` is per process. Autoscaling, a
second region or a rolling deploy that briefly runs old and new workers
together all multiply it.

### 2. A job makes more than one upstream call

Concurrency counts jobs. A job that fans out to three requests uses three
upstream slots. Lower the cap or split the job.

### 3. Retries arrive in a burst

When the upstream rejects many jobs at once and they retry with the same
fixed delay, they come back together. Use exponential backoff and let the
global cap pace them.

### 4. Other clients share the same quota

If another service or a cron job calls the same upstream, the BullMQ cap
only covers your share. Set it to what's left.

## Global concurrency or a rate limiter

Checked 20 December 2026, against BullMQ's docs:

| Upstream limit                   | BullMQ option                                     |
| -------------------------------- | ------------------------------------------------- |
| N requests in flight             | `queue.setGlobalConcurrency(N)`                   |
| N requests per time window       | Worker `limiter: { max: N, duration: ms }`        |
| Limit per customer or API key    | Group per key in BullMQ Pro, or one queue per key |
| Upstream tells you when to retry | `Worker.RateLimitError` with the wait it gave     |

## On Gregale

Run workers as a Compose service without `ports:`; Gregale runs it as a
background service. Global concurrency lives in Redis, so it holds while
more worker instances run during a deploy. Redis-compatible caches are in
beta on Hobby, Pro and Scale; create the cache with
`--eviction-policy noeviction`, as BullMQ requires. If the limit is your
own API's, Gregale can enforce it at the edge instead; see
[per-tenant API rate limiting](/articles/per-tenant-api-rate-limiting-without-redis).

Related: [BullMQ job deduplication](/articles/bullmq-job-deduplication),
[429 Too Many Requests](/articles/429-too-many-requests),
[pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq) and
[a Node.js API and worker](/articles/nodejs-api-and-worker).

Sources: BullMQ's [global concurrency](https://docs.bullmq.io/guide/queues/global-concurrency),
[concurrency](https://docs.bullmq.io/guide/workers/concurrency) and
[rate limiting](https://docs.bullmq.io/guide/rate-limiting) guides, checked
20 December 2026. Numbers reproduced locally with BullMQ 6.9.0 and Redis
8.4.0.
