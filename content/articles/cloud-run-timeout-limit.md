**Cloud Run gives a service request 5 minutes by default and up to 60 minutes
(3,600 seconds).** When that limit expires, Cloud Run returns HTTP 504 and
closes the connection. The handler can keep working. Check whether it already
finished before retrying a request that writes data.

## Which timeout fired?

Check the service configuration with `gcloud run services describe my-service --format export`.
Find `timeoutSeconds` and compare it with the duration in the request log
for the revision that served the request.

| Symptom                                                     | First check                                         | Next step                                                                                                                |
| ----------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A 504 arrives at 300 seconds                                | Does the serving revision use the 5-minute default? | Check the handler logs, then [change the service timeout](#how-to-change-the-timeout) if the work can finish in an hour. |
| The caller gives up at 30 seconds on a 5-minute service     | Did the app keep processing after the caller left?  | Compare the client and proxy deadlines with the application server’s worker timeout.                                     |
| A scheduled call fails at 30 minutes on a 60-minute service | Check the scheduler’s attempt deadline.             | Have the endpoint start a job and return a job ID.                                                                       |
| An open WebSocket closes at the same interval each time     | Compare connection age with the service timeout.    | [Reconnect the client](#websockets-on-cloud-run) and resume from the last received event.                                |

For example, a client with a 30-second timeout will still give up at 30
seconds if you raise the Cloud Run timeout from 5 to 20 minutes. A client
timeout alone can’t tell you whether Cloud Run returned a 504.

_Gregale publishes this page. We used Google’s documentation on
[request timeout](https://cloud.google.com/run/docs/configuring/request-timeout),
[WebSockets](https://cloud.google.com/run/docs/triggering/websockets),
[job task timeout](https://cloud.google.com/run/docs/configuring/task-timeout),
[billing settings](https://cloud.google.com/run/docs/configuring/billing-settings)
and [pricing](https://cloud.google.com/run/pricing). Gregale’s limits come
from its [plans page](/docs/plans)._

## Cloud Run timeout limits

| What                                       | Default    | Maximum                                   |
| ------------------------------------------ | ---------- | ----------------------------------------- |
| Service request (HTTP, gRPC, WebSocket)    | 5 minutes  | 60 minutes                                |
| Job task, per attempt                      | 10 minutes | 168 hours (7 days); 12 hours with GPUs    |
| Job execution                              | None       | No limit; it ends when every task is done |
| Pub/Sub push to a service (acknowledgment) | 10 seconds | 10 minutes                                |
| Cloud Scheduler HTTP target                | 3 minutes  | 30 minutes                                |
| Cloud Tasks HTTP target                    | 10 minutes | 30 minutes                                |
| Workflows HTTP request, synchronous        | 5 minutes  | 30 minutes                                |

When Pub/Sub, Eventarc, Cloud Scheduler, Cloud Tasks or Workflows calls your
service, its own timeout applies, so a Cloud Scheduler job stops waiting after
30 minutes even if the service allows 60.

## How to change the timeout

This sets the timeout to the 60-minute maximum. For 20 minutes, use
`--timeout=20m`.

```bash
gcloud run services update my-service --timeout=3600
```

You can pass the same `--timeout` flag to `gcloud run deploy`, set
`timeoutSeconds` in the service YAML, or enter a value from 1 to 3,600 seconds
under **Requests → Request timeout** when you edit the service in the console.
Each change creates a new revision.

Check your server too. Gunicorn, for example, kills a sync worker that stays
silent for more than 30 seconds by default. Look for `WORKER TIMEOUT` in
the logs before adjusting the worker setting.

## What happens at the timeout

Cloud Run closes the connection and returns `504`. The container keeps
running, and the handler may go on working on the abandoned request while it
serves others. Google suggests setting the timeout above the longest request
you expect, or tracking the time left in your handler so it can clean up and
return early.
[504 Gateway Timeout](/articles/504-gateway-timeout) covers the same error
behind nginx, load balancers and CDNs, and how to tell which one timed out.

For timeouts over 15 minutes, Google recommends retries and handlers that are
safe to repeat: the longer a request runs, the more likely the connection is
lost, and a retried request may reach a different instance.

## WebSockets on Cloud Run

A WebSocket connection is a long HTTP request, so the request timeout ends it:
after 5 minutes by default and 60 minutes at most, even if your server sets no
limit. Google’s advice:

- **Raise the timeout** to the longest you want a connection to stay open.
- **Reconnect in the client**, with a library such as `reconnecting-websocket`
  or Socket.IO’s disconnect handling.
- **Turn on session affinity** so a client tends to reconnect to the same
  instance. It’s best effort, so share state between instances anyway.

An instance with any open WebSocket counts as active, so it’s billed as
instance-based billing for as long as connections stay open. One container can
hold up to 1,000 concurrent requests, so raise the concurrency setting if your
server can handle it.

## Do you pay for the whole timeout?

With request-based billing, the default, Cloud Run charges while an instance
starts, handles requests and shuts down, rounded up to 100 ms; requests that
run at the same time on one instance share that time. So a request that runs
the full hour bills the full hour. At the us-central1 rates of $0.000024 per
vCPU-second and $0.0000025 per GiB-second, an hour with 1 vCPU and 512 MiB is
about 9 cents, before the free tier of 180,000 vCPU-seconds, 360,000
GiB-seconds and 2 million requests a month.

## When the work needs more than 60 minutes

- **Cloud Run jobs.** A task can run for up to 7 days, and a job can split
  its work across many tasks. Google recommends turning on retries,
  especially for long tasks. Jobs always use instance-based billing.
- **Cloud Tasks.** If you can split the work, queue smaller calls that
  finish within the 30-minute limit per attempt.
- **Workflows with callbacks.** For a workflow step that runs longer than 30
  minutes, Google suggests a Cloud Run job or a callback endpoint.
- **Cloud Run instances**, in preview since August 2026, run a single
  long-lived instance for up to 7 days.

If an API starts the work, don’t make the client wait for it: return `202`
with a job ID and let the client poll. [The Vercel timeout
guide](/articles/vercel-function-timeout-limit) shows the pattern, and
[the AWS Lambda timeout guide](/articles/aws-lambda-timeout-limit) covers
Lambda's 30-minute limit.

## Where Gregale fits

Cloud Run allows more time than Gregale does. Gregale’s HTTP request timeouts
are 30 seconds on Free, 1 minute on Hobby, 5 minutes on Pro and 15 minutes on
Scale, and its jobs run each task for up to 5 minutes on Hobby, 30 minutes on
Pro and 1 hour on Scale. If your problem is a request or a job that needs more
time, stay on Cloud Run. If you are leaving Cloud Run for other reasons,
[Cloud Run alternatives](/articles/cloud-run-alternatives) compares seven
platforms on free tiers, idle billing and Postgres.

Gregale’s [managed realtime service](/features/realtime-scale-to-zero)
holds the client’s WebSocket or SSE connection at the edge, so a client can
stay connected for hours while your app is parked, and the app isn’t billed
for the open connection. It isn’t on Gregale Free; Hobby, at $10 a month,
allows 200 concurrent connections per account, Pro 1,000 and Scale 5,000. See
[realtime](/docs/realtime) and
[WebSocket hosting that scales to zero](/articles/websockets-scale-to-zero-platforms-compared).

## What we verified

We checked Cloud Run’s request, WebSocket and job task limits in Google’s
docs on December 13, 2026. Billing and prices were checked
on December 3, 2026. Gunicorn’s default comes from its
[worker timeout setting](https://gunicorn.org/reference/settings/#timeout).
We did not run a 60-minute Cloud Run request for this page. Gregale’s limits
are from its plans page and plan limits table on the same date.

Timeouts often start as queueing: [Cloud Run's concurrency setting under load](/articles/cloud-run-concurrency-setting) measures how the cap moves latency.

Large uploads hit another limit first: [Cloud Run's 32 MiB request
size](/articles/cloud-run-max-request-size).
