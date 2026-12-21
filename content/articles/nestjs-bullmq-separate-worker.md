**Give the NestJS worker its own entry point: a `WorkerModule` that
registers the queue and the `@Processor`, started with
`NestFactory.createApplicationContext` and no HTTP listener, plus
`app.enableShutdownHooks()` so a deploy lets the running job finish. Keep
the processor out of the API module, or the API process runs jobs too. With
BullMQ 6, install `ioredis` yourself: it is now an optional peer, and
without it our worker filled a 406 MB log in seconds.**

```ts
// worker.module.ts — queue + processor, no controllers
@Module({
  imports: [
    BullModule.forRoot({ connection: { url: process.env.REDIS_URL } }),
    BullModule.registerQueue({ name: 'email' }),
  ],
  providers: [EmailProcessor], // @Processor('email') class extends WorkerHost
})
export class WorkerModule {}

// worker.ts — no app.listen()
const app = await NestFactory.createApplicationContext(WorkerModule);
app.enableShutdownHooks(); // SIGTERM waits for the active job
```

```bash
npm i @nestjs/bullmq bullmq ioredis   # ioredis is not pulled in by BullMQ 6
node dist/main.js                      # API: registers the queue, adds jobs
node dist/worker.js                    # worker: processes them
```

## What we saw

NestJS 12.7.3 with `@nestjs/bullmq` 12.0.2, BullMQ 6.9.0 and ioredis
6.2.0, on Node 26.5 and Redis 8.4.0, on 20 December 2026. The API module
registered the queue and added jobs from a controller; the worker module
registered the same queue and the processor. `lsof` showed the worker with
no listening socket and three connections to Redis.

| Test                                       | Result                                                               |
| ------------------------------------------ | -------------------------------------------------------------------- |
| Worker started without `ioredis` installed | Error on every queue call; 406 MB of log in seconds; ignored SIGTERM |
| Job fails, `attempts: 3`, exponential 1000 | Attempts 1 s then 2 s apart, then the failed set with its reason     |
| SIGTERM 2 s into an 8 s job, hooks on      | Process exited 6.09 s later, after the job finished                  |
| Same, hooks off                            | Exited in 0.12 s; the job ran again 60 s later on the new worker     |
| Redis `maxmemory-policy allkeys-lru`       | Worker warned three times at start                                   |
| Wrong Redis URL                            | Logged "worker up", retried forever; didn't exit 13 s after SIGTERM  |

The missing-package error comes from a change in BullMQ 6, which lists
`ioredis`, `redis` and `pg` as optional peers:

```text
BullMQ could not load the optional 'ioredis' package. Install it with
`npm install ioredis`...
```

Without shutdown hooks the job stayed active with nobody running it. The
replacement worker picked it up after BullMQ's lock (30 s) expired and its
stalled-job check (every 30 s) ran: 60 s after the kill, with the stalled
counter at 1. The job ran twice. A second stall would have failed it with
"job stalled more than allowable limit".

The eviction warning was:

```text
IMPORTANT! Eviction policy is allkeys-lru. It should be "noeviction"
```

## Why NestJS workers misbehave

### 1. Job data goes through JSON

`queue.add()` stores the data as JSON. A `Date` arrived as a string, a
`Set` and a `Map` as `{}`, a class instance lost its methods, and a
`BigInt` threw "Do not know how to serialize a BigInt" before the job was
added. Pass ids and plain values, and load the rest in the processor.

### 2. Without shutdown hooks, Nest never closes the worker

`@nestjs/bullmq` closes workers in `onModuleDestroy`, which runs only when
shutdown hooks are on. Without them, SIGTERM ends the process mid-job, and
the job runs again a minute later. Write the handler so a second run is
harmless.

### 3. A worker can look healthy and do nothing

With a bad Redis URL the worker still logged that it started. Check job
counts, not process uptime: `queue.getJobCounts()` and `queue.getFailed()`
showed `completed: 2, failed: 1` and the failed job's reason here.

### 4. An evicting Redis can drop jobs

BullMQ stores jobs as keys. Under `allkeys-lru`, a full Redis may evict
them. Use `noeviction`, so a full Redis refuses writes instead.

## Settings that decide the outcome

Checked 20 December 2026, against the [NestJS queues
docs](https://docs.nestjs.com/techniques/queues) and the [BullMQ
docs](https://docs.bullmq.io/):

| Setting                     | Default   | What it does                                   |
| --------------------------- | --------- | ---------------------------------------------- |
| `attempts`                  | 1         | Tries before the job is failed                 |
| `backoff`                   | none      | Wait between tries; exponential doubles        |
| `lockDuration`              | 30,000 ms | How long a worker holds a job without renewing |
| `stalledInterval`           | 30,000 ms | How often stalled jobs are checked             |
| `maxStalledCount`           | 1         | Stalls allowed before the job fails            |
| `concurrency`               | 1         | Jobs one worker runs at once                   |
| `app.enableShutdownHooks()` | off       | Lets Nest close workers on SIGTERM             |

## On Gregale

Deploy the API and the worker as two Compose services from the same image
(in a pnpm workspace, [`pnpm deploy`](/articles/pnpm-deploy-monorepo-package)
packages it).
The API has `ports:` and parks when idle; the worker has no `ports:`, so
Gregale runs it as a background worker that stays up and that requests
never wake. Give the worker one simple start command, such as `node
dist/worker.js`, so the stop signal reaches Node. On a deploy Gregale sends
SIGTERM and waits 15, 30, 60 or 120 seconds on Free, Hobby, Pro and Scale,
so keep the longest job under that or make it resumable.

For Redis, a [Gregale cache](/docs/redis) is in beta on Hobby, Pro and
Scale. Create it with `--eviction-policy noeviction`: the default is
`allkeys-lru`. The cache has no disk persistence, so waiting jobs are lost
if it crashes while running; keep the job's source of truth in Postgres if
that matters. Whether you also need Redis as a cache is a separate question:
[an indexed Postgres read is often enough](/articles/postgres-vs-redis-cache).

Related: [a Node.js API and worker on one platform](/articles/nodejs-api-and-worker), [deploying NestJS with Postgres](/articles/deploy-nestjs-postgres), [BullMQ global concurrency](/articles/bullmq-global-concurrency), [pg-boss vs BullMQ](/articles/pg-boss-vs-bullmq) and [Hangfire with a separate .NET worker](/articles/hangfire-postgresql-separate-worker).

Sources: the NestJS and BullMQ docs linked above and the `@nestjs/bullmq`
12.0.2 source, checked 20 December 2026. Results reproduced locally with
NestJS 12.7.3, BullMQ 6.9.0, ioredis 6.2.0, Redis 8.4.0 and Node 26.5.
