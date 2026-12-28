**To run Hangfire on PostgreSQL with a separate worker, call
`AddHangfire(... UsePostgreSqlStorage ...)` in both the API and a generic
host worker, and call `AddHangfireServer` only in the worker. Both need
the assembly that holds the job classes. Turn on
`UseSlidingInvisibilityTimeout`: with the default settings, a job whose
worker was killed stayed invisible for 30 minutes, and a new worker didn't
pick it up in the 90 seconds we watched.**

```csharp
// Shared by Api and Worker
services.AddHangfire(cfg => cfg.UsePostgreSqlStorage(
    c => c.UseNpgsqlConnection(connectionString),
    new PostgreSqlStorageOptions
    {
        QueuePollInterval = TimeSpan.FromSeconds(15),     // default
        InvisibilityTimeout = TimeSpan.FromMinutes(5),
        UseSlidingInvisibilityTimeout = true,             // default false
        PrepareSchemaIfNecessary = false,                 // schema comes from the release step
    }));

// Worker/Program.cs only
services.AddHangfireServer(o => { o.WorkerCount = 2; o.ShutdownTimeout = TimeSpan.FromSeconds(10); });

// Api: enqueue through DI, not the static RecurringJob class
app.Services.GetRequiredService<IRecurringJobManager>()
   .AddOrUpdate<ReportJobs>("nightly-report", j => j.Nightly(), Cron.Daily());
```

## What we saw

Hangfire 1.8.25 with Hangfire.PostgreSql 1.21.1, on .NET 9 and PostgreSQL
16.15, on 20 December 2026. A class library held `ReportJobs`; the API
enqueued `Slow(name, seconds, CancellationToken.None)` from a POST
endpoint, and the worker ran it with two Hangfire workers.

| Test                                         | Result                                                            |
| -------------------------------------------- | ----------------------------------------------------------------- |
| Static `RecurringJob.AddOrUpdate` in the API | Crash: "Current JobStorage instance has not been initialized yet" |
| Enqueue to start                             | 6.85 s (the worker polls every 15 s by default)                   |
| SIGTERM 5 s into a 30 s job                  | Exited 0.67 s later; job requeued; next worker finished it        |
| SIGKILL 3 s into a job, default options      | Next worker didn't pick it up in 90 s                             |
| Same, sliding timeout and 60 s invisibility  | Picked up 1 s after the worker started; the job ran twice         |
| Worker on a login without `CREATE`, empty DB | `42501: permission denied for database`; process kept running     |
| Idle database load, API and worker           | 7–8 connections; 109 transactions a minute                        |

The static `RecurringJob` class needs the global `JobStorage.Current`,
which wasn't set yet in an API that runs no Hangfire server.
`IRecurringJobManager` from DI resolves the storage itself and works.

SIGTERM went well. The job's `CancellationToken` was cancelled, the
process exited, and the job's `jobqueue` row went back to `fetchedat`
null. A new worker started it again 1.77 s after booting. The job ran from
the start: Hangfire retries a job, it doesn't resume one.

SIGKILL didn't. The `jobqueue` row kept its `fetchedat` time, and with the
default 30-minute invisibility timeout no worker would touch it for half an
hour. With `UseSlidingInvisibilityTimeout` on, a running worker keeps
extending the timeout, so a short timeout is safe; we set 60 seconds and
the new worker took the job 97 s after the original fetch.

Polling has a cost when nothing happens. Over an idle minute, PostgreSQL
counted 64 transactions for the worker alone, 109 with the API, and 328
with a 1-second poll interval.

## Why Hangfire jobs get stuck or run twice

### 1. Killed workers leave jobs fetched

Only a graceful stop requeues a job. A crash, an out-of-memory kill or a
platform kill after the grace period leaves it invisible until the
timeout. Make the timeout short with the sliding option on.

### 2. Every job is at least once

The SIGKILL test ran one job twice. Make jobs idempotent, and pass a
`CancellationToken` so a graceful stop ends them early.

### 3. Schema creation needs DDL rights

`PrepareSchemaIfNecessary` creates the `hangfire` schema at startup, which
an app login without `CREATE` can't do. Once the schema existed and the
login had `USAGE` and DML grants on it, the worker started with the option
on or off.

## Settings that decide the outcome

Checked 20 December 2026, against the [Hangfire
docs](https://docs.hangfire.io/en/latest/) and the [Hangfire.PostgreSql
README](https://github.com/hangfire-postgres/Hangfire.PostgreSql):

| Setting                         | Default    | What it does                               |
| ------------------------------- | ---------- | ------------------------------------------ |
| `QueuePollInterval`             | 15 s       | How often an idle worker checks for jobs   |
| `InvisibilityTimeout`           | 30 min     | How long a fetched job stays hidden        |
| `UseSlidingInvisibilityTimeout` | false      | Running workers keep extending the timeout |
| `PrepareSchemaIfNecessary`      | true       | Creates or upgrades the schema at startup  |
| `EnableLongPolling`             | false      | Waits on `LISTEN` instead of polling       |
| `SchemaName`                    | `hangfire` | Where Hangfire's 12 tables live            |
| `ShutdownTimeout` (server)      | 15 s       | How long a stop waits for running jobs     |

## On Gregale

Deploy the API and the worker as two Compose services. The API has
`ports:` and parks when idle; the worker has no `ports:`, so Gregale runs
it as a background worker that stays up. On a deploy Gregale sends SIGTERM
and waits 15, 30, 60 or 120 seconds on Free, Hobby, Pro and Scale; keep
Hangfire's `ShutdownTimeout` below that.

With managed PostgreSQL, the app's `read_write` login can't create the
`hangfire` schema. Create it in the [release task](/docs/postgres-migrations)
with the `migration` binding, for example by starting a Hangfire storage
with `PrepareSchemaIfNecessary = true` there, and set it to `false` in the
API and worker. The `read_write` URL goes through a transaction-mode
pooler, which doesn't carry `LISTEN`, so leave `EnableLongPolling` off or
bind a [`session` credential](/docs/postgres-connection-pooling) for the
worker. A worker polling every 15 seconds is activity, so the database
stays up while the worker runs rather than suspending after its idle
timeout.

Related: [deploying ASP.NET Core with Docker](/articles/deploy-aspnet-core-docker), [separate migration and app roles](/docs/postgres-migration-role-vs-app-role), [a Postgres LISTEN/NOTIFY queue](/articles/postgres-listen-notify-queue), [retrying failed cron jobs](/articles/why-cron-job-did-not-run#retry-only-what-can-succeed) and [NestJS with a separate BullMQ worker](/articles/nestjs-bullmq-separate-worker).

Sources: the Hangfire docs and Hangfire.PostgreSql README linked above,
checked 20 December 2026. Results reproduced locally with Hangfire 1.8.25,
Hangfire.PostgreSql 1.21.1, .NET 9 and PostgreSQL 16.15.
