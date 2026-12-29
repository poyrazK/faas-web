**Put the scheduled handler in an app of its own, set that app to `internal_only`, and let the
platform's scheduler call it.** On Gregale the public address then answers everybody with 403, while
the cron still gets through. You need no shared secret in a header and no list of allowed addresses.
We [checked who gets in and who doesn't](#who-gets-in-and-who-doesnt), and what a run every minute
costs.

This setting applies to the **whole app**. If your API must stay public, put the
cron handler in a separate app. For a scheduler running outside Gregale, use
an authenticated endpoint instead; it isn't a Gregale internal caller.

[Download the runnable drill](/examples/private-cron-endpoint.zip). It runs one
synthetic scheduled task, uses no database or shared cron secret, and removes the
disposable app afterward.

## 1. Make the worker internal before deploying it

Reserve a fresh worker app, then configure its
[public access mode](/docs/auth#app-access-control) before putting the handler
on it:

```sh
gregale app update my-nightly-worker --public-auth internal_only
```

Keep the handler narrow. In the starter, only `POST /nightly` succeeds;
unknown paths get a 404. In a real worker, make retries safe before adding
side effects. Don't copy credentials or real customer data into this example.

## 2. Schedule a POST to the private handler

```sh
gregale cron create --app my-nightly-worker \
  --schedule '0 2 * * *' --timezone UTC --path /nightly
```

That example runs at 02:00 UTC daily. The starter uses a minute cadence
so you don't have to wait until tomorrow. Use a workspace with HTTP crons and
internal-only access enabled. The starter does not create a cron in the main API.

## 3. Verify both sides of the access boundary

First, make an unauthenticated `POST /nightly` to the worker's public hostname.
A DNS error, missing route, or app-generated failure doesn't prove the worker
was private. Check that the platform refused it because internal-only access
is enabled.

Then inspect the scheduler's run history:

```sh
gregale cron runs CRON_ID
```

A configured cron is not a successful run. The starter waits for a real
scheduled run, matches its invocation ID to a completed `POST /nightly` on the
same app, checks the synthetic JSON returned by the handler, and repeats the
anonymous request afterward. It never calls
the manual-run command. This verifies the observed HTTP scheduler path, not
access from every possible internal caller.

Install the [Gregale CLI](/docs/install), Bash, curl, jq and OpenSSL. Export a
test workspace key as `GREGALE_TOKEN`, extract the starter and run
`bash run-demo.sh`. The script creates one disposable app and disables the
demo schedule during cleanup. No changes to your own API or DNS are needed.

## Who gets in, and who doesn't

On December 29, 2026 we set a live app to `internal_only`, gave it a cron that runs every minute, and
called the same `POST /nightly` from different places:

| Answer                   | Caller                                                                           |
| ------------------------ | -------------------------------------------------------------------------------- |
| 403 `insufficient_scope` | Anyone on the internet                                                           |
| 403                      | Anyone who adds headers that look internal; we tried 4                           |
| 403                      | Another app in the same account, at the public address                           |
| **200**                  | Another app in the same account, at `http://my-nightly-worker.svc.gregale:10081` |
| 200, every run           | Gregale's scheduler                                                              |

Row four is the one to know about: `internal_only` means private to your account, not private to
the scheduler. If one of your apps can be made to fetch any address it is given, it can reach this
handler too. Make the handler safe to run twice, and don't let it take instructions from the request.

### What a run every minute costs

The app sleeps between runs and wakes for each one. The handler answered in 40 to 75 ms. Each run was
billed for about 2 seconds, because the app stays awake for a moment after its last request. At 512 MB,
that adds up to these amounts:

| Schedule             | GB-RAM-hours a month |
| -------------------- | -------------------: |
| Every minute         |             about 13 |
| Every 15 minutes     |            about 0.9 |
| Once a night         |       less than 0.01 |
| The app never sleeps |                  371 |

Hobby includes 200 a month.

## How other platforms compare

| Platform                   | Keeping a scheduled endpoint off the public internet                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                | An app set to `internal_only` refuses callers on its public URL, while Gregale's own scheduler can still POST to its handler                                                                        |
| **Vercel**                 | Cron Jobs send a GET to a public path on the production deployment, with `CRON_SECRET` in the `Authorization` header; Schedules, in beta, can also invoke a private function that has no public URL |
| **Google Cloud Scheduler** | Calls an HTTP target with an OIDC or OAuth token for a service account, so the target can require authentication                                                                                    |
| **Render**                 | A cron job runs a command in its own service on the schedule, so there is no endpoint to expose                                                                                                     |
| **Railway**                | A cron service runs its start command on the schedule and exits; no HTTP endpoint is involved                                                                                                       |
| **Heroku**                 | Scheduler runs each job as a one-off dyno, not as an HTTP request                                                                                                                                   |

Checked against each vendor's public documentation on December 6, 2026:
[Vercel: managing cron jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs),
[Vercel Schedules](https://vercel.com/docs/schedules),
[Cloud Scheduler: authentication with HTTP targets](https://cloud.google.com/scheduler/docs/http-target-auth),
[Render cron jobs](https://render.com/docs/cronjobs),
[Railway cron jobs](https://docs.railway.com/reference/cron-jobs),
[Heroku Scheduler](https://devcenter.heroku.com/articles/scheduler).

See [scheduled HTTP crons](/docs/crons) for schedules and timezones, or
[Jobs](/docs/jobs) if your task is a batch process rather than an HTTP handler.

Two jobs that check their caller this way: [a price tracker](/articles/build-price-tracker-cron-postgres) and [a daily report](/articles/build-nightly-report-email-postgres).
