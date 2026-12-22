Run the scheduler and its HTTP worker on the same platform, then keep the worker
off public ingress. On Gregale, set a dedicated app's access to `internal_only`
and schedule a POST to its handler. A caller on the public URL should be refused,
while Gregale's own scheduler can invoke the app.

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
