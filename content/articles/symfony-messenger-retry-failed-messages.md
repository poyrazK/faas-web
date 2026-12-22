**After a bad release, Symfony Messenger retries each failing message a few
times and then moves it to the failure transport, where it waits for you.
Ship the fix first, then list the failures with `messenger:failed:show`,
delete the ones that should never run with `messenger:failed:remove`, and
replay the rest with `messenger:failed:retry`. Check `messenger:stats`
again a few seconds later: a retry that fails again goes straight back into
the failure transport, even though the command reported success.**

```yaml
# config/packages/messenger.yaml
framework:
  messenger:
    failure_transport: failed
    transports:
      async:
        dsn: '%env(MESSENGER_TRANSPORT_DSN)%'
        retry_strategy:
          max_retries: 3
          delay: 1000 # ms before the first retry
          multiplier: 2 # then 2 s, then 4 s
      failed: 'doctrine://default?queue_name=failed'
    routing:
      'App\Message\SyncInvoice': async
```

```bash
php bin/console messenger:stats                    # how many failed
php bin/console messenger:failed:show              # ids, classes, errors
php bin/console messenger:failed:show 14 -vv       # one message, with the error class
php bin/console messenger:failed:remove 15 --force # one that should never run
php bin/console messenger:failed:retry --force     # replay the rest, after the fix
php bin/console messenger:stats                    # run again a few seconds later
```

## What we saw

Symfony Messenger 8.2.2 with the Doctrine transport on PostgreSQL 16 and
PHP 8.6, on 20 December 2026, with the default retry strategy. We
dispatched 10 `SyncInvoice` messages and deployed a bad release that
broke the invoice export.

| Messages                                                   | Attempts (seconds after dispatch) | Ended                     |
| ---------------------------------------------------------- | --------------------------------- | ------------------------- |
| 5 ordinary invoices                                        | 1                                 | Handled                   |
| 2 that got a 503 from the billing API twice                | 0.20, 2.29, 5.19                  | Handled on the 3rd try    |
| 2 exports hit by the bad release                           | 0.22, 1.27, 4.17, 8.19            | Failure transport         |
| 1 voided invoice (`UnrecoverableMessageHandlingException`) | 1                                 | Failure transport at once |

The worker logged retry delays of about 1, 2 and 4 seconds (917–1091 ms,
2020–2197 ms, 3762–3817 ms, from the 10% jitter), and picked each retry up
on its next check of the table. After the fourth attempt it logged:

```text
[critical] Error thrown while handling message App\Message\SyncInvoice.
Removing from transport after 3 retries. Error: "Handling
"App\Message\SyncInvoice" failed: Call to a member function taxId() on null"
[info] Rejected message App\Message\SyncInvoice will be sent to the failure
transport Symfony\Component\Messenger\Bridge\Doctrine\Transport\DoctrineTransport.
```

The voided invoice was removed "after 0 retries": throwing
`UnrecoverableMessageHandlingException` skips the retry strategy.
`messenger:stats` then showed `async` 0 and `failed` 3, and
`messenger:failed:show` listed each one with its id, class, failure time
and error: "Call to a member function taxId() on null" twice, and "invoice
8 was voided".

Recovery, in order:

| Step                                        | Result                                                 |
| ------------------------------------------- | ------------------------------------------------------ |
| `failed:remove 15 --force` (the voided one) | Deleted; 2 left                                        |
| Deploy the fix                              | Nothing replays by itself                              |
| `failed:retry --force`                      | Both handled on the first try; `failed` 0 and stayed 0 |

Then we repeated the test and ran `failed:retry --force` before deploying
the fix. The command printed the same success message:

```text
[OK] All failed messages have been handled or removed!
```

`messenger:stats` showed `failed` 0 straight away. About a second later it
showed 2 again: each message had failed again and been sent back to the
failure transport with a 1-second retry delay, its retry count one higher.
The `[OK]` line means the command worked through the list, not that the
messages succeeded.

## Why messages pile up in the failure transport

### 1. The bug fails every attempt

A transient error (a 503, a timeout) usually clears within the retries. A
bug in the release fails all four attempts the same way, about 7 seconds
apart in total with the defaults, so every message it touches lands in the
failure transport. To tell which you have, run `messenger:failed:show
<id> -vv` and read the error class: here, `Error` for the null call, where
the 503s were `RuntimeException`.

### 2. Retrying before the fix

`failed:retry` handles the messages in the console process by default, with
the code installed where you run it. Run it from the fixed release, or the
messages fail again and go back where they were. Add `--redispatch` to send
them to their original transport for the workers to handle instead.

### 3. Workers still run the old code

`messenger:consume` is a long-running process that loaded its code when it
started. A deploy that doesn't restart workers leaves them on the broken
release; `messenger:stop-workers` asks them to exit after their current
message, so your process manager starts them again.

### 4. Messages that should never run again

A voided invoice, a deleted account or a duplicate should be removed, not
retried. `failed:remove` takes ids, or `--class-filter` for a whole class.

## Settings that decide the outcome

Checked 20 December 2026, against the Symfony Messenger docs and the 8.2
source:

| Setting                      | Default | What it does                                        |
| ---------------------------- | ------- | --------------------------------------------------- |
| `retry_strategy.max_retries` | 3       | Retries before the failure transport                |
| `retry_strategy.delay`       | 1000 ms | Wait before the first retry                         |
| `retry_strategy.multiplier`  | 2       | Each later wait doubles                             |
| `retry_strategy.max_delay`   | 0       | Cap on the wait; 0 means no cap                     |
| `retry_strategy.jitter`      | 0.1     | Random spread on each wait                          |
| `failure_transport`          | none    | Without one, failed messages are dropped            |
| `failed:retry --redispatch`  | off     | Off handles in the console; on sends to the workers |

## On Gregale

Run the worker as a Compose service without `ports:`, which Gregale keeps
running as a background service, with `php bin/console messenger:consume
async --time-limit=3600` as its single start command so the stop signal
reaches it. Each deploy replaces the worker, so it loads the new code. On a
deploy Gregale sends the stop signal and waits 15, 30, 60 or 120 seconds
on Free, Hobby, Pro and Scale before it kills the process. The Doctrine
transport hands a message killed mid-way to a worker again only after
`redeliver_timeout` (3600 seconds by default), and the handler then starts
from the top, so keep handlers idempotent.

With managed PostgreSQL, the Doctrine transport uses `LISTEN` by default,
which doesn't work through the pooled `read_write` connection. Set
`use_notify: false` under the transport's `options:` so workers poll the
table instead (every second by default), or bind a
[`session` credential](/docs/postgres-connection-pooling) for the worker.

Related: [a production Dockerfile for Symfony](/articles/symfony-docker-production),
[hosting a Laravel app with a queue worker](/articles/host-laravel-app-queue-worker-database),
[restarting Laravel Horizon without losing jobs](/articles/laravel-horizon-restart-without-losing-jobs),
[retrying a failed workflow step](/articles/retry-failed-workflow-step)
and [the transactional outbox in Postgres](/articles/transactional-outbox-postgres).

Sources: Symfony's [Messenger docs](https://symfony.com/doc/current/messenger.html)
and the `symfony/messenger` and `symfony/doctrine-messenger` 8.2.2 source,
checked 20 December 2026. Results reproduced locally with Symfony Messenger
8.2.2, PostgreSQL 16.15 and PHP 8.6.0.
