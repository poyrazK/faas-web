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

See [scheduled HTTP crons](/docs/crons) for schedules and timezones, or
[Jobs](/docs/jobs) if your task is a batch process rather than an HTTP handler.
