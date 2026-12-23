**You can run a cron job without a server that waits for it: the platform
keeps the schedule, wakes your app when the job is due and lets it sleep again
afterward.** On Gregale (we run it) a schedule is one command and calls a route
in the app you already have. The same system runs a one-off task at a later
time and passes events between apps, so a small product needs no Redis or
separate queue for them. In our test a scheduled run took 50 ms, and a delayed task
that we created twice by mistake ran once.

| You want to                              | Use                    | Plans                      |
| ---------------------------------------- | ---------------------- | -------------------------- |
| Run a route every hour, night or month   | `gregale cron create`  | All; Free gets one, hourly |
| Run something once, 30 minutes from now  | `gregale delayed-task` | Paid plans, in beta        |
| Tell another app that something happened | `gregale event send`   | Paid plans                 |
| Run a command that needs no web route    | `--command` on a cron  | Paid plans, in preview     |

## Schedule a job

Put the work behind a route, then schedule the route:

```sh
gregale cron create --app my-api --schedule "0 3 * * *" \
  --path /jobs/nightly --timezone Europe/Istanbul
gregale cron next --app my-api
gregale cron run CRON_ID --wait
```

`next` prints the coming run times, so you can check the expression before the
night it matters. `run` starts the job now, through the same path as the
schedule.

Gregale sends a `POST` with `X-Faas-Invocation-Source: cron`. Visitors can't
fake that header: the platform removes it from outside requests. Check it, so
the route does nothing for anyone else:

```js
app.post('/jobs/nightly', async (req, res) => {
  if (req.get('x-faas-invocation-source') !== 'cron') return res.sendStatus(404);
  await sendDailyReport();
  res.json({ ok: true });
});
```

You can keep the schedule in your repository instead. `gregale deploy` then
makes the app's crons match the file:

```yaml
triggers:
  - kind: cron
    app: my-api
    schedule: '0 3 * * *'
    path: /jobs/nightly
    timezone: Europe/Istanbul
    skip_if_running: true
```

Three details save trouble later:

- **Daylight saving.** With `--timezone`, a job at 02:30 still runs once on the
  night that hour is skipped, and once on the night it happens twice.
- **Overlaps.** `skip_if_running` stops a slow run and the next one from
  working at the same time.
- **Time limit.** The route must answer within the app's request time limit.
  Move longer work to a [job](/docs/jobs).

## Run something once, later

A reminder 30 minutes after sign-up isn't a schedule. It's one task with a due
time:

```sh
gregale delayed-task add --app billing --delay 30m \
  --path /internal/send-reminder \
  --payload '{"invoice_id":"inv_123"}' \
  --idempotency-key reminder-inv-123
```

The idempotency key matters when your own code retries. Two calls with the same
key create one task. The due time can be up to 365 days away, and the app
sleeps in between.

## Pass an event to another app

```sh
gregale event send billing --type invoice.created \
  --data '{"invoice_id":"inv_123"}'
```

The event waits in the other app's inbox until that app answers with success,
so the sender doesn't care whether the receiver is awake. Delivery is at least
once: the same event can arrive again after a failure. Store the event ID and
skip the ones you've handled.

Runs that keep failing go to a dead-letter list, kept for at least 30 days on
every plan. `gregale dlq list my-api` shows them.

## Verified on Gregale, December 22, 2026

Two small Node.js 24 apps in production, with a cron set to every minute.

- **Started by hand.** `gregale cron run --wait` returned a finished run that
  took 73 ms.
- **On schedule.** The run due at 14:14:00 UTC started at 14:14:01 and took
  50 ms.
- **Delayed task.** One due at 14:23:37 reached the app within that second.
  We had sent the same command twice with one key. Both calls returned the same
  task ID, and the app received one request.

We didn't test missed schedules, failures or daylight saving in this run.

## What it costs

There's no charge per run. You pay for the time your app is awake, and Hobby
($10 a month) includes 200 GB-RAM-hours. A nightly job that takes a minute uses
almost nothing. A job every minute keeps the app awake for much of the day, so
choose the longest interval that works for you.

| Plan  | Crons per app | Crons per account | Shortest interval |
| ----- | ------------: | ----------------: | ----------------- |
| Free  |             1 |                 1 | One hour          |
| Hobby |             5 |                10 | One minute        |
| Pro   |            20 |                50 | One minute        |
| Scale |           100 |               500 | One minute        |

## When something else fits better

- **You need more often than once a minute.** Run a loop in a worker that
  stays on.
- **Many programs read the same stream of events, or replay last week's.**
  Use Kafka or a similar broker.
- **The work belongs to a database.** Cleaning up old rows is often simplest
  with `pg_cron`, next to the data.

For how eight hosts handle schedules, see [cron job hosting
compared](/articles/run-script-on-schedule-cron-hosting-compared).

## Check your own job

1. Create the cron and read `gregale cron next`.
2. Run it once with `gregale cron run CRON_ID --wait`.
3. Make the route fail on purpose and find the run in `gregale cron runs`.
4. Set an alert for the job that would hurt most if it stopped.

## Sources

Gregale facts come from the run above, [Crons](/docs/crons),
[Event-driven workloads](/docs/event-driven) and [pricing](/pricing). Checked
December 22, 2026.

## Related

- [Run code when a file is uploaded](/articles/run-code-on-file-upload-bucket-trigger)
- [FastAPI background jobs with Postgres](/articles/fastapi-background-jobs-postgres)
- [Scale to zero on Kafka lag](/articles/autoscale-from-zero-kafka-lag-custom-metrics)
- [Turn uploaded PDF invoices into database rows](/articles/build-pdf-intake-extract-data-llm)
- [Why a Postgres never scales to zero](/articles/why-postgres-never-scales-to-zero)
