**To redeploy a Celery worker while a job is running, let the old worker
drain on SIGTERM, keep the broker outside the worker, and make the job safe
to run again.** Then test a handoff using a real task. A green deployment
only tells you the new worker started. It doesn't tell you what happened
to work the old one had already picked up.

Gregale publishes this guide. The example uses a non-HTTP worker with an
external Redis broker. The local test results and the Gregale deployment
preflight are separate below.

## Give the old worker time to finish

Celery treats SIGTERM as a warm shutdown unless you remap it. Use the
Dockerfile's exec form so Celery, not a shell that may swallow the signal,
receives it. On Gregale, run this as a worker, not a web app with a fake
HTTP health route. The fixture uses a 60-second shutdown budget in
`gregale.yaml`; check the applicable limits for your worker.

A grace period helps with routine deploys, not machine failures or jobs
that run longer than the budget. Configure late acknowledgments only for
idempotent tasks, and decide how to handle an abruptly lost worker process.
Celery can acknowledge a task when a prefork child exits even with late
acks; `task_reject_on_worker_lost` changes that behavior and can cause
repeated redelivery if a task always crashes. See the
[Celery shutdown guide](https://docs.celeryq.dev/en/stable/userguide/workers.html)
and [acknowledgment settings](https://docs.celeryq.dev/en/v5.6.3/userguide/configuration.html#task-reject-on-worker-lost).
With Redis, make the visibility timeout longer than normal task runtime;
a timeout that is too short can redeliver a job that is still running.

## Test the handoff with a real job

Clone [the Celery worker drill](https://github.com/gregale-dev/celery-worker-drain).
Or [download the ZIP](/examples/celery-worker-drain.zip). It has a tiny producer, a worker, and a test that reads a synthetic receipt
directly from Redis. Use a disposable Redis instance, not your production
queue. Gregale does not provide a generally available managed Redis add-on.
Check [outbound TCP rules](/docs/networking) before connecting an external
TLS broker. Use the same queue namespace and broker on both worker versions.

1. Deploy v1 and enqueue a slow job. Wait until the receipt status records an
   attempt by v1.
2. Deploy v2. Compare timestamped logs to confirm v1 began shutting down
   while the job was still running. If the job finished before the handoff
   started, the drill did not exercise a drain.
3. Read the receipt. A warm drain should finish on v1 with one attempt and
   one write. If the job is redelivered, there may be multiple attempts,
   but still only one write. Submit a new job and verify v2 processes it.

```bash
job=$(python drill.py submit --seconds 90)
python drill.py status "$job" --wait-for started
# Deploy the prepared v2 worker after v1 starts the job.
python drill.py status "$job" --wait-for finished
```

Store the idempotency record in the same durable transaction as the side
effect it protects. The example writes a receipt atomically in Redis. It
does not make a separate payment, email, or database update atomic.

## What we verified

With real Redis and local Celery processes, SIGTERM let v1 finish the
in-flight task once, and v2 picked up the next task. When a prefork child
exited after committing the receipt but before it could acknowledge the
task, Celery redelivered it. The retried task and a separately submitted
duplicate still produced one write.

The Gregale Scale CLI preflight accepted the worker-mode deploy plan without
creating an app. It did not run the build or a hosted handoff. The local test
does not establish how long Gregale takes to replace the worker, whether a
job drains within that budget, or how it recovers after the entire VM goes
away.

If you're deciding whether you need a persistent worker in the first place,
start with [FastAPI background jobs and Postgres](/articles/fastapi-background-jobs-postgres).
