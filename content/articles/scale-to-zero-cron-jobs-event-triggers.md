**You can run a job every hour or every night without a server that waits for it.** On Gregale
you give a schedule to a page of the app you already have. When the time comes, Gregale wakes
the app, calls the page, and lets the app sleep again.

We ran several jobs in production on December 26, 2026, and made some of them fail on purpose:

| Job                                    | What happened                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| Every 4 minutes, app asleep in between | 4 of 4 runs worked. The app slept again after each one                         |
| Every minute                           | Started one second after the minute and took 43 to 100 ms                      |
| A job that always fails                | Each run was marked as failed, with the app's own error text. An alert arrived |
| A job that takes 90 seconds            | Stopped after 30 seconds and marked as a timeout                               |
| A visitor who called the job's page    | Got a `404`, also with a faked header                                          |

## Schedule a job

Put the work behind a page of your app:

```js
app.post('/jobs/nightly', async (req, res) => {
  if (req.get('x-faas-invocation-source') !== 'cron') return res.sendStatus(404);
  await sendDailyReport();
  res.json({ ok: true });
});
```

Then give it a time:

```sh
gregale cron create --app my-api --schedule "0 3 * * *" \
  --path /jobs/nightly --timezone Europe/Istanbul
gregale cron next --app my-api
gregale cron run CRON_ID --wait
```

`next` shows the coming runs, so you see a wrong schedule before the night it matters. `run`
starts the job now.

The first line in the code keeps other people out. Gregale sets that header itself and removes
it from every request that comes from outside. We sent a request with the header by hand, and
the app still saw nothing of it.

You can also keep the schedule in your repository. Then a deploy sets it:

```yaml
triggers:
  - kind: cron
    app: my-api
    schedule: '0 3 * * *'
    path: /jobs/nightly
    timezone: Europe/Istanbul
    skip_if_running: true
```

## When a job fails

A job that nobody watches is the one that stops for three weeks. Look at the past runs:

```sh
gregale cron runs CRON_ID
```

Ours showed `failed` and the text `mail server refused the login`, which is what our app had
answered. Gregale does not repeat a failed run. The next one starts at its normal time. If a
job must succeed, let it pick up the work that the last run left, or
[add your own retries](/articles/why-cron-job-did-not-run#retry-only-what-can-succeed).

So that you hear about it, add an alert:

```sh
printf '%s\n' "$ALERT_SECRET" | gregale alert create --app my-api --name "nightly report failed" \
  --metric failed_invocations --failure-source cron --cron CRON_ID \
  --comparison gte --threshold 1 --window-spec 5m \
  --webhook-url https://example.com/hooks/gregale --webhook-secret-stdin
```

Our job had already failed four times when we made the rule. The message came 15 seconds later.
Email and Slack work too. A job that never starts sends no error, so for the important ones
also [set an alert for silence](/articles/alert-when-cron-job-stops-running).

## Slow jobs

A page has 30 seconds to answer. Ours needed 90, so Gregale ended the run and marked it as a
timeout. The code in your app may still be running at that moment. With `skip_if_running` a new
run doesn't start while the last one is busy: our slow job then ran every second minute instead
of every minute.

For work that takes minutes or hours, use a [job](/docs/jobs). The schedule stays the same, and
the 30 seconds don't apply.

## Run something once, later

"Send a reminder 30 minutes after sign-up" is not a schedule. It is one task with a time. This
is in beta, on the paid plans:

```sh
gregale delayed-task add --app my-api --delay 30m \
  --path /internal/send-reminder \
  --payload '{"invoice_id":"inv_123"}' \
  --idempotency-key reminder-inv-123
```

The last line protects you when your own code sends the same thing twice. On December 22 we sent
one task twice with the same key, and the app got one call. The time can be up to 365 days away.

One app can also tell another one that something happened, with `gregale event send`. The
message waits until the other app has accepted it. [Event-driven apps](/docs/event-driven)
explains both.

## What it costs

There is no price per run. You pay for the time your app is awake, and a nightly job that takes
a minute is almost nothing. A job every minute keeps the app awake for most of the day, so
choose the longest pause that works for you.

| Plan  | Jobs per app | Jobs per account | Shortest pause |
| ----- | -----------: | ---------------: | -------------- |
| Free  |            1 |                1 | One hour       |
| Hobby |            5 |               10 | One minute     |
| Pro   |           20 |               50 | One minute     |
| Scale |          100 |              500 | One minute     |

Hobby is $10 a month, Pro $30 and Scale $99. See [pricing](/pricing).

## How other platforms run a schedule

| Platform    | How it works                                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Gregale** | Calls a page of your app, or runs a command (in preview). Any time zone, once a minute at most                          |
| **Render**  | A cron job is a service of its own. $1 a month at least for each one, and a run may take 12 hours                       |
| **Railway** | Starts a service that has to end by itself. Times are in UTC, at least 5 minutes apart. Skips a run while one is active |

Checked on December 26, 2026: [Render](https://render.com/docs/cronjobs),
[Railway](https://docs.railway.com/cron-jobs). We compared more of them in
[cron job hosting](/articles/run-script-on-schedule-cron-hosting-compared).

Choose something else if you need a job more often than once a minute. A worker with a loop does
that. If the job only cleans up old rows, the database can do it alone with `pg_cron`.

## Related

- [Run code when a file is uploaded](/articles/run-code-on-file-upload-bucket-trigger)
- [Why a cron job did not run](/articles/why-cron-job-did-not-run)
- [Stop two runs from overlapping](/articles/prevent-overlapping-cron-jobs)
- [Background jobs in FastAPI with Postgres](/articles/fastapi-background-jobs-postgres)
- [Scale on a Kafka backlog](/articles/autoscale-from-zero-kafka-lag-custom-metrics)
- [Turn uploaded PDF invoices into rows](/articles/build-pdf-intake-extract-data-llm)
- [Why a Postgres never sleeps](/articles/why-postgres-never-scales-to-zero)
- [Every cron setting](/docs/crons)
