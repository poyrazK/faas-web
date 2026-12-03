**If a Vercel cron route times out while building a report, let it
submit a job and return.** Keep Next.js and the cron expression on
Vercel. A separate worker generates the report and records where to
find it. A `202 Accepted` with a run ID is a receipt, not an export.

Gregale publishes this guide. The example moves one nightly CSV
export, not the rest of the application.

## Check what timed out

[Vercel Cron Jobs](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)
invoke a function on the production deployment. The function's
configured duration still applies; if the work is short and the timeout
was simply set too low, [configure the duration](https://vercel.com/docs/functions/configuring-functions/duration)
first. For new all-Vercel projects, compare
[Vercel Schedules](https://vercel.com/docs/schedules), Queues and
Workflows before adding another host. This pattern is for existing
apps that want to move only the execution of a slow or portable job.

## What stays where

| Where                   | What it does                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Vercel                  | Calls `GET /api/cron` at 02:00 UTC. The route checks `CRON_SECRET`, computes yesterday's UTC date, and asks for that export.        |
| Gregale API             | Commits an export row with a unique report window and returns the run ID. Repeated submissions return the same ID.                  |
| Separate Gregale worker | Picks up the accepted row, renders the CSV, and records the result and SHA-256. A status endpoint reports when it is actually done. |

The trigger should wait only for durable acceptance. If the request
fails or returns an unexpected receipt, surface the failure rather
than reporting success. If the HTTP response is lost after the
database commit, a repeat for the same window should return the
existing run ID. Alert on missed windows or jobs that stay accepted
too long, not just failures in the cron route.

## Make one export per scheduled window

Use a unique database key, not an in-memory lock. This example has
one report, so `window_date` is unique. For several reports or tenants,
scope the key to the report and tenant as well. The example runs daily
and uses the previous UTC day. For a replay after midnight or a
historical backfill, pass the intended window through a separate
authenticated operation; recomputing yesterday would select another
export.

The included worker claims one queued row and commits the tiny
synthetic file and completion marker together. It stores the file in
PostgreSQL only to keep the demo small. For real reports, use object
storage, a deterministic object key and a recoverable lease. Do
not keep a large export inside an open SQL transaction.

## Run the example

[Download the source](/examples/vercel-cron-background-export.zip). The same files are on GitHub as [gregale-dev/vercel-cron-background-export](https://github.com/gregale-dev/vercel-cron-background-export).
Copy the route and cron configuration into your Next.js app. Keep
the Gregale invocation credential and export key in server-only
environment variables. The backend deploys separately with managed
PostgreSQL. The README shows the local dry run and a
[Gregale command cron](/docs/crons) for executing the worker
outside the request. Command crons are a preview and need app tasks;
verify availability for your app.

Trigger the route twice for the same window. Check that both receipts
name one run ID and the file is unavailable at first. Run the worker,
then download the CSV and compare its checksum to the completed run.

## What we verified

The Next.js route built locally. With real local PostgreSQL, two
handoffs returned one run ID; the worker produced the expected file
and a second run found no pending export.

The same handoff code called a private Gregale Scale app over HTTPS.
Both requests returned the same ID and the download was unavailable
before the work ran. A manually fired Gregale command cron completed
the export; we downloaded the exact three CSV lines and matched
their SHA-256 to the completion record. The test cron was disabled
afterwards. We did not register a Vercel production schedule.
