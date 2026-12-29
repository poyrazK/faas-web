**The maximum Cloud Run request timeout is 60 minutes (3,600 seconds), and the
default is 5 minutes. A Cloud Run job task defaults to 10 minutes and can run
for up to 7 days.** When a request reaches its limit, Cloud Run returns HTTP
504 and closes the connection, but your container keeps running. Check whether
the work finished before you retry a request that writes data.

```bash
gcloud run services update my-service --timeout=3600
gcloud run jobs update my-job --task-timeout=24h
```

If calls still stop early after that, the limit is somewhere else: the caller,
a proxy in front, or your application server. The next table finds it.

_Gregale publishes this page. Google’s limits come from its own docs, checked
on December 25, 2026: [request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout),
[task timeout](https://docs.cloud.google.com/run/docs/configuring/task-timeout),
[quotas](https://docs.cloud.google.com/run/quotas),
[container contract](https://docs.cloud.google.com/run/docs/reference/container-contract),
[WebSockets](https://docs.cloud.google.com/run/docs/triggering/websockets) and
[troubleshooting](https://docs.cloud.google.com/run/docs/troubleshooting).
Gregale’s limits come from its [plans page](/docs/plans)._

## Which timeout fired?

| What you see                                              | What it usually means                             | Next step                                                                 |
| --------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------- |
| 504 at 300 seconds                                        | The service still has the 5-minute default        | [Raise the service timeout](#how-to-change-the-request-timeout)           |
| 504 after 15 to 30 seconds, nothing in the Cloud Run logs | A proxy or gateway in front gave up first         | [Check what sits in front](#load-balancers-api-gateway-and-other-proxies) |
| 503 before the timeout, `WORKER TIMEOUT` in the logs      | Your application server stopped the request       | [Change the server’s timeout](#check-the-servers-own-timeout)             |
| A scheduled or queued call fails at 30 minutes            | Cloud Scheduler, Cloud Tasks or Workflows gave up | [Look up the caller’s limit](#cloud-run-timeout-limits), then use a job   |
| A WebSocket or stream closes at the same age every time   | The request timeout also covers open connections  | [Reconnect in the client](#websockets-and-streaming)                      |
| A job task ends with a `SIGTERM`                          | The task timeout, or maintenance on a GPU task    | [Set the task timeout](#cloud-run-job-timeout) and save progress          |
| A new revision never becomes ready                        | The startup probe ran out of time                 | [Give the container longer to start](#startup-timeout)                    |

To check the first two rows, list the 504s Cloud Run logged:

```bash
gcloud logging read \
  'resource.type="cloud_run_revision"
   log_id("run.googleapis.com/requests")
   httpRequest.status=504' \
  --limit 20 --format 'value(timestamp, httpRequest.latency, textPayload)'
```

Compare `httpRequest.latency` with the timeout of the revision that served
the request, which you can read with:

```bash
gcloud run services describe my-service \
  --format 'value(spec.template.spec.timeoutSeconds)'
```

- **Latency at or just above the timeout:** Cloud Run ended the request. The
  log line says it “has reached the maximum request timeout”.
- **Latency below the timeout, without that message:** your container, or a
  sidecar proxy, returned the 504 itself. Look in the application logs.
- **No log entry at all:** the client got its 504 from something in front of
  Cloud Run.

## Cloud Run timeout limits

| What                                                | Default    | Maximum                                          |
| --------------------------------------------------- | ---------- | ------------------------------------------------ |
| Service request (HTTP, gRPC, WebSocket)             | 5 minutes  | 60 minutes                                       |
| Job task, per attempt                               | 10 minutes | 168 hours (7 days); 12 hours with GPUs (preview) |
| Job execution                                       | None       | No limit; it ends when every task is done        |
| Container startup                                   | 4 minutes  | 10 minutes; 30 minutes with GPUs                 |
| Idle outbound connection to your VPC                | 10 minutes | Fixed                                            |
| Idle outbound connection to the internet            | 20 minutes | Fixed                                            |
| Application Load Balancer in front (serverless NEG) | 60 minutes | 60 minutes; it can’t be changed                  |
| Pub/Sub push to a service (acknowledgment)          | 10 seconds | 10 minutes                                       |
| Cloud Scheduler HTTP target                         | 3 minutes  | 30 minutes                                       |
| Cloud Tasks HTTP target                             | 10 minutes | 30 minutes                                       |
| Workflows HTTP request, synchronous                 | 5 minutes  | 30 minutes                                       |

The shortest limit on the path wins. When Pub/Sub, Eventarc, Cloud Scheduler,
Cloud Tasks or Workflows calls your service, its own timeout applies, so a
Cloud Scheduler job stops waiting after 30 minutes even if the service allows 60.

Work that needs more than 60 minutes has to
[move out of the request](#when-the-work-needs-more-than-60-minutes).

The two idle limits matter for long jobs. A query that runs for 15 minutes
without sending a byte back can lose its connection to a database in your VPC
after 10. Turn on TCP keepalive in the database client, or split the query.

## How to change the request timeout

This sets a 20-minute timeout. `--timeout` takes seconds or a duration such as
`20m`:

```bash
gcloud run services update my-service --timeout=20m
```

Pass the same flag to `gcloud run deploy` to set it with a release. In service
YAML, it’s `timeoutSeconds`:

```yaml
apiVersion: serving.knative.dev/v1
kind: Service
metadata:
  name: my-service
spec:
  template:
    spec:
      timeoutSeconds: 1200
      containers:
        - image: IMAGE_URL
```

In Terraform’s `google_cloud_run_v2_service`, set `timeout = "1200s"` inside
`template`.

In the console, open the service, click the **Scaling** tab, and under
**Requests** enter 1 to 3,600 seconds in **Request timeout**. Then click
**View diff & redeploy** and **Deploy changes**. Each change creates a new
revision, so requests already running on the old revision keep the old limit.

### Check the server’s own timeout

Cloud Run’s limit doesn’t change the one inside your framework. Google’s
troubleshooting page names two that end requests early with a 503:

- **Gunicorn** stops a worker that is silent for more than 30 seconds and logs
  `[CRITICAL] WORKER TIMEOUT`. Google’s Python guide starts it with
  `--timeout 0` on Cloud Run, which turns the check off.
- **Node.js** needs `server.setTimeout` changed, depending on the version.
  `server.setTimeout(0)` means no limit.

[How many Gunicorn workers to run](/articles/gunicorn-workers) covers workers,
threads and that timeout together.

## What happens at the timeout

Cloud Run closes the connection and returns `504`. The container isn’t
stopped: the handler can go on working on the abandoned request while the
instance serves others. Google suggests a timeout above the longest request you
expect, or a handler that tracks the time left and returns early.

For timeouts over 15 minutes, Google recommends retries and handlers that are
safe to repeat. The longer a request runs, the more likely the connection is
lost, and a retried request may reach a different instance. For work that
writes data, store an idempotency key with the result, so the second attempt
returns the first answer and doesn’t do the work twice.

[504 Gateway Timeout](/articles/504-gateway-timeout) covers the same error
behind nginx, load balancers and CDNs.

## Load balancers, API Gateway and other proxies

An Application Load Balancer reaches Cloud Run through a serverless network
endpoint group (NEG). For those backends the timeout is 60 minutes and you
can’t change it. If you try to set one, Google Cloud answers:

```text
Timeout sec is not supported for a backend service with Serverless network
endpoint groups.
```

You don’t need it. Set the timeout on the Cloud Run service, and the load
balancer waits that long. The familiar 30-second backend timeout belongs to
other backend types.

API Gateway, Cloudflare, Apigee and your HTTP client each have their own
deadline. A client with a 30-second timeout still gives up at 30 seconds after
you raise Cloud Run to 20 minutes, so set them from the outside in: the client
waits longest, then the proxy, then Cloud Run, then your calls to other
services.

## Cloud Run job timeout

Jobs have a **task timeout**, not a request timeout. It’s 10 minutes by
default, and it applies to each attempt of each task:

```bash
gcloud run jobs update my-job --task-timeout=24h --max-retries=3
```

- **The maximum is 168 hours (7 days).** Tasks with GPUs stop at 12 hours, and
  Google labels long GPU jobs a preview.
- **An execution has no timeout of its own.** It ends when all its tasks are
  done.
- **The timeout isn’t a promise.** Google moves ordinary tasks to another host
  during maintenance, but it can’t move GPU tasks, so it stops them. It says
  to expect a multi-hour GPU task to be interrupted at least once.
- **You get about 10 seconds.** Cloud Run sends `SIGTERM` before it ends a
  task. Catch it, write a checkpoint, and let the retry continue from there.

Google recommends retries for all jobs, and above all for long tasks.

## Startup timeout

A container that loads a large model can hit a different limit before it serves
its first request. A new service has 4 minutes to start listening, because Cloud
Run adds a TCP startup probe with a 240-second timeout. You can extend that to
600 seconds, or 1,800 with GPUs, by configuring the probe yourself:

```bash
gcloud run services update my-service \
  --startup-probe tcpSocket.port=8080,periodSeconds=10,failureThreshold=60
```

That gives the container the full 600 seconds: 60 tries, 10 seconds apart. The
request timeout doesn’t extend this. The failure reads “The user provided
container failed to start and listen on port defined by PORT=8080 environment
variable within the allocated timeout”, and the usual cause is an app that
listens on another port or on `127.0.0.1`. If only the first requests after a deploy
fail with 504, Google suggests a minimum of one instance and startup CPU boost.

## WebSockets and streaming

A WebSocket connection is a long HTTP request, so the request timeout ends it:
after 5 minutes by default and 60 minutes at most, even if your server sets no
limit. Server-sent events and gRPC streams work the same way. Google’s advice
for WebSockets:

- **Raise the timeout** to the longest you want a connection to stay open.
- **Reconnect in the client**, with a library such as `reconnecting-websocket`
  or Socket.IO’s disconnect handling, and resume from the last event received.
- **Turn on session affinity** so a client tends to reconnect to the same
  instance. It’s best effort, so share state between instances anyway.

An instance with any open WebSocket counts as active, so it’s billed for as
long as connections stay open.

## Do you pay for the whole timeout?

You pay for the time the request takes, not for the timeout you set. With
request-based billing, the default, Cloud Run charges while an instance starts,
handles requests and shuts down, rounded up to 100 ms. Requests that run at the
same time on one instance share that time.

So a request that runs the full hour bills the full hour. At the us-central1
rates of $0.000024 per vCPU-second and $0.0000025 per GiB-second, an hour with
1 vCPU and 512 MiB is about 9 cents, before the monthly free tier of 180,000
vCPU-seconds, 360,000 GiB-seconds and 2 million requests.

A high timeout does make a stuck request more expensive, because nothing stops
it sooner. Set it just above your longest real request.

## When the work needs more than 60 minutes

- **Cloud Run jobs.** A task can run for up to 7 days, and a job can split its
  work across many tasks. Jobs always use instance-based billing.
- **Cloud Tasks.** If you can split the work, queue smaller calls that finish
  within the 30-minute limit per attempt.
- **Workflows with callbacks.** For a step that runs longer than 30 minutes,
  Google suggests a Cloud Run job or a callback endpoint.
- **Cloud Run instances**, in preview since August 2026, run a single
  long-lived instance for up to 7 days.

If an API starts the work, don’t make the client wait for it. Start the job,
return `202` with an ID, and let the client ask for the result:

```python
from flask import Flask, jsonify
from google.cloud import run_v2

app = Flask(__name__)
JOB = "projects/PROJECT/locations/us-central1/jobs/export"

@app.post("/exports")
def start_export():
    operation = run_v2.JobsClient().run_job(name=JOB)
    execution = operation.metadata.name.split("/")[-1]
    return jsonify(id=execution, status="running"), 202
```

The service account needs permission to run the job.
[The Vercel timeout guide](/articles/vercel-function-timeout-limit) shows the
same pattern on another platform, and
[the AWS Lambda timeout guide](/articles/aws-lambda-timeout-limit) covers
Lambda’s 30-minute limit.

## Where Gregale fits

Cloud Run allows more time than Gregale does. The longest request timeout you can set on Gregale is
30 seconds on Free, 1 minute on Hobby, 5 minutes on Pro and 15 minutes on Scale, and the default is
30 seconds on every plan. If your problem is a request or a job that needs more time, stay on Cloud
Run. If you’re leaving Cloud Run for other reasons, [Cloud Run
alternatives](/articles/cloud-run-alternatives) compares seven platforms on free tiers, idle billing
and Postgres.

### What we saw when requests ran long

On December 29, 2026 we held requests open on a small Node.js app on Gregale.
First with the 30-second default, then with
`gregale app update my-app --request-timeout 900`:

| Request                                   | Limit      | Result                                                  |
| ----------------------------------------- | ---------- | ------------------------------------------------------- |
| Silent for 20 seconds, then an answer     | 30 seconds | 200                                                     |
| Silent for 45 seconds                     | 30 seconds | 503 after 30.5 seconds, `request_budget_exceeded`       |
| Silent for 1, 2 and 5 minutes             | 15 minutes | 200 each time                                           |
| A line every 10 seconds, for 1 minute     | 30 seconds | 200, complete: the limit is for the start of the answer |
| A line every 20 seconds, for 14.5 minutes | 15 minutes | 200, complete                                           |
| A line every 20 seconds, for 17 minutes   | 15 minutes | **Cut after 15 minutes, still a 200**                   |

Two of these apply to long requests on any host:

- **A stream that is cut can look finished.** The last request ended with a
  200 and without an error in `curl`. End your streams with a last line, such as `DONE`,
  and treat an answer without it as incomplete.
- **Work after the timeout isn’t safe.** Google says the container may go on with
  the request, but with [request-based billing](https://docs.cloud.google.com/run/docs/configuring/billing-settings)
  it gets CPU only while it handles requests. On Gregale the app pauses about a second after
  its last request: our 45-second export finished only after another request had woken
  the app. Move work that has to finish out of the request, or set
  `lifecycle.pause: when_idle`.

### Open connections

Open connections are where Gregale works differently. Its
[managed realtime service](/features/realtime-scale-to-zero) holds the client’s
WebSocket or SSE connection at the edge, so a client can stay connected for
hours while your app is parked, and the app isn’t billed for the open
connection. It isn’t on Gregale Free; Hobby, at $10 a month, allows 200
concurrent connections per account, Pro 1,000 and Scale 5,000. See
[realtime](/docs/realtime) and
[WebSocket hosting that scales to zero](/articles/websockets-scale-to-zero-platforms-compared).

## What we verified

We read every Cloud Run limit on this page in Google’s docs on December 25, 2026. Billing and prices were checked on December 3, 2026. Gunicorn’s default
comes from its [worker timeout setting](https://gunicorn.org/reference/settings/#timeout).
We didn’t run a 60-minute request or a 7-day job for this page. Gregale’s limits
are from its plans page, and the long requests in the last table ran on Gregale on December 29, 2026.

Two nearby limits: [Cloud Run’s concurrency setting under
load](/articles/cloud-run-concurrency-setting) measures how queueing turns into
timeouts, and [Cloud Run’s 32 MiB request size](/articles/cloud-run-max-request-size)
stops large uploads first.
