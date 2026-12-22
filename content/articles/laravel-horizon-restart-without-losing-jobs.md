**Restart Horizon with `php artisan horizon:terminate` (or a plain
`SIGTERM`), which lets running jobs finish, and give it longer to stop than
your slowest job's `timeout`. Keep `retry_after` longer than that timeout,
and charge customers with an idempotency key, because a killed job runs
again from the start.** If the platform kills Horizon before a job ends,
the job comes back after `retry_after` (90 seconds by default) and repeats
everything it did before the kill.

```php
// config/horizon.php
'defaults' => [
    'supervisor-1' => [
        'connection' => 'redis',
        'queue' => ['default'],
        'tries' => 3,
        'timeout' => 60,          // kill a stuck job after 60 s
    ],
],

// config/queue.php
'redis' => [
    'driver' => 'redis',
    'retry_after' => 90,          // must be longer than 'timeout' above
],
```

```php
// app/Jobs/ChargeInvoice.php
public function handle(Payments $payments): void
{
    // Same key on every attempt, so a retried job can't charge twice
    $payments->charge($this->invoice, idempotencyKey: "invoice-{$this->invoice->id}");
    $this->invoice->markPaid();
}
```

```bash
php artisan horizon:terminate   # in your deploy, then start Horizon again
```

## What we saw

Laravel 13.48 with Horizon 5.52, predis and Redis 8.4, PHP 8.6, on 20
December 2026. A `ChargeInvoice` job logged a charge, worked for 20
seconds, then logged that it was done. We stopped Horizon 5 seconds into
the job in different ways.

| How Horizon stopped                                     | `tries` | Result                                                       |
| ------------------------------------------------------- | ------- | ------------------------------------------------------------ |
| `horizon:terminate`                                     | 1       | Exited 17.4 s later; job finished; charged once              |
| `SIGTERM`, 30 s to stop                                 | 1       | Exited 17.2 s later; job finished; charged once              |
| `SIGTERM`, killed after 10 s                            | 1       | Charged once, never finished; in `failed_jobs` at about 90 s |
| `SIGTERM`, killed after 10 s                            | 3       | Charged at 1.1 s and again at 90.5 s; finished at 110.5 s    |
| Killed, with an idempotency key at the payment provider | 3       | Second attempt replayed the first charge; charged once       |

`SIGTERM` to the Horizon master behaved like `horizon:terminate`: it
waited for the job. The trouble starts when the platform's wait is shorter
than the job. The killed job stayed reserved in Redis until `retry_after`
passed, then ran again from the top, charging a second time.

With `tries` at 1, Horizon's default, nothing was charged twice, but the
job was marked failed with the customer charged and the invoice not
marked paid. Retrying it from the failed jobs list would charge again.

We also set `retry_after` to 10 seconds, shorter than the 20-second job,
with two worker processes:

| `tries` | Result                                                                                     |
| ------- | ------------------------------------------------------------------------------------------ |
| 3       | A second attempt started at 13.2 s while the first still ran; both finished; charged twice |
| 1       | The job finished, and was also recorded as failed                                          |

The failed record read:

```text
Illuminate\Queue\MaxAttemptsExceededException: App\Jobs\ChargeInvoice has
been attempted too many times.
```

A job that succeeded and a "failed" job for the same invoice is a
confusing pair to find in production. Laravel's queue docs warn about this:
the worker `timeout` should be several seconds shorter than `retry_after`.

One trap in testing: PHP's `sleep()` returns early when the process gets a
signal. In our first run, the 20-second `sleep()` ended 4.7 seconds in, the
moment `SIGTERM` arrived, so the job "finished" instantly. Simulate work
with a loop, or real I/O, when you test shutdowns.

## Why jobs are lost or repeated on restart

### 1. The platform kills Horizon before the job ends

Horizon waits for running jobs, but your process manager or container
platform has its own stop timeout. When that runs out first, the job is
killed mid-way and retried after `retry_after`.

### 2. `retry_after` is shorter than the job

Redis queues hand a reserved job to another worker once `retry_after`
passes, whether or not the first worker is still running it. Keep it longer
than `timeout`, and `timeout` longer than the job really takes.

### 3. The side effect isn't idempotent

A retry runs `handle()` again from the start. Pass an idempotency key to
the payment API, or record the charge in your database in the same
transaction as the state change and check it first.

### 4. Old code keeps running

Without `horizon:terminate` in the deploy, Horizon keeps the code it loaded
at start. New jobs run against old classes until something restarts it.

## Settings that decide the outcome

Checked 20 December 2026, against the Laravel 13 Horizon and queue docs:

| Setting                        | Default | Keep it                                    |
| ------------------------------ | ------- | ------------------------------------------ |
| `timeout` (Horizon supervisor) | 60 s    | Above the longest normal job               |
| `retry_after` (`queue.php`)    | 90 s    | Several seconds above `timeout`            |
| `tries` (Horizon supervisor)   | 1       | Above 1 only with idempotent jobs          |
| `fast_termination`             | `false` | `false` if the deploy should wait for jobs |
| Platform stop timeout          | varies  | Above `timeout`                            |

## On Gregale

Run Horizon as a Compose service without `ports:`, which Gregale runs as a
background service that stays up, with `php artisan horizon` as its single
start command so the stop signal reaches it. Gregale sends `SIGTERM` and
waits before it kills the process: 15, 30, 60 or 120 seconds on Free,
Hobby, Pro and Scale, which is also the most `stop_grace_period` can be set
to. On Hobby, a job that runs longer than 30 seconds can be killed by a
deploy, so make it idempotent. Redis-compatible caches (in beta on
Hobby, Pro and Scale) can hold the queue; use `--eviction-policy
noeviction` so queued jobs aren't evicted when the cache fills.

Related: [hosting a Laravel app with a queue worker](/articles/host-laravel-app-queue-worker-database),
[API idempotency keys](/articles/api-idempotency-key),
[Symfony Messenger failed messages](/articles/symfony-messenger-retry-failed-messages)
[Laravel Octane vs PHP-FPM](/articles/laravel-octane-vs-php-fpm)
and [retrying a failed workflow step](/articles/retry-failed-workflow-step).

Sources: Laravel's [Horizon docs](https://laravel.com/docs/13.x/horizon)
and [queue docs](https://laravel.com/docs/13.x/queues), checked 20 December 2026. Results reproduced locally with Laravel 13.48.0, Horizon 5.52.0,
PHP 8.6.0 and Redis 8.4.0.
