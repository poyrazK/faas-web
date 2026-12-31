**You can run a queue worker on Gregale without RabbitMQ, SQS or a web server in the worker.**
Gregale has a queue. Your worker asks it for a job, does the job and says "done". When nothing
is waiting, no worker runs. Queues and workers are in beta, on Hobby and higher.

We ran a small Node.js worker in production on December 31, 2026, and made things go wrong:

| What happened                                                       | What we did                                         |
| ------------------------------------------------------------------- | --------------------------------------------------- |
| It started 0.7 seconds later                                        | Sent one job while no worker was running            |
| A new process ran within a second and did the same job as attempt 2 | Stopped the process in the middle of a job          |
| The job came back, and attempt 2 worked                             | Threw an error in the handler                       |
| Done once. The SDK renewed the limit while the job ran              | Gave it a 15-second job with a 10-second time limit |
| None there                                                          | Looked for a password or key in the worker          |
| 3 workers did them in 87 seconds, each job once                     | Sent 40 jobs of 4 seconds each                      |

## Set it up

The worker is a loop with no HTTP server:

```js
import { consumeQueue } from '@gregale/sdk-node/queues/runtime';

consumeQueue(
  { app: 'my-worker', queue: 'my-jobs', concurrency: 1 },
  async (message, { signal }) => {
    await resizeImage(message.payload, { signal });
  }
);
```

If the function ends, the job is done. If it throws, the job comes back later. For Python there
is `consume_queue` in `gregale.queue_consumer`, and Go has `Client.ConsumeQueue`. The paths need
an SDK newer than 0.1.15; we used 0.1.18.

`gregale.yaml` connects the worker to the queue:

```yaml
schema_version: 1
worker:
  drain_timeout: 30s
  scale:
    min: 0
    max: 3
    metric: queue_depth
    target: 10
queue_bindings:
  - name: jobs
    queue_name: my-jobs
    max_concurrency: 3
```

```bash
gregale deploy --name my-worker
gregale app scale my-worker --max-concurrency 3
gregale queue send --app my-worker --queue-name my-jobs --payload '{"image":"cat.png"}'
gregale logs my-worker --follow
```

Our deploy took 47 seconds. **Don't skip the second command.** A new app may run one copy, and
`max: 3` in the file doesn't change that. We missed it at first, and one worker did everything.
See [how workers scale with the backlog](/articles/autoscale-from-zero-kafka-lag-custom-metrics).

## Why there is no key in the worker

A worker usually needs a password for its queue, and passwords end up in images and old
settings. Here, the worker asks the machine it runs on for a token that is valid for a short
time and only for `gregale:queues`. The SDK does that for you.

The token has a second use. According to our docs, only the production version of the worker can
take jobs with it, and a staging or preview version gets a `401`. So a branch that nobody has
reviewed can't take real jobs. We didn't test that part. Staging can't use this kind of queue
yet: there, use one that [calls your app](/docs/event-driven).

A worker outside Gregale needs an API key with the `queues:consume` scope.

## What happens when a worker stops

**It crashes.** The job goes back to the queue and another process gets it, as in our test.

**You deploy a new version.** The old worker gets `SIGTERM`, takes no new jobs and may finish
the one it has, for up to `drain_timeout`.

**It hangs.** Nobody renews the time limit, so the job goes to another worker. After too many
attempts it lands in a list of failed jobs with the reason `queue_lease_attempts_exhausted`.
`gregale queue dlq` shows that list.

In all three cases, **a job can run twice.** Think of a worker that charges a card and crashes
before it says "done". Save the job's id with the result, and check it first. That is true for
SQS and RabbitMQ as well.

## The limits

- One call takes up to `100` messages or `8 MiB`, and waits up to `20` seconds for work.
- An account can have `64` calls waiting at the same time.
- A job is hidden from other workers for 30 seconds unless you change it. The SDK renews that
  every ten seconds.
- One worker can run on Hobby, 3 on Pro and 10 on Scale.

You can also use plain HTTP from any language: ask for a lease, then answer with `ack`, `nack` or
`extend`. The [pull queue docs](/docs/queue-pull-leases) have each call.

## When something else fits better

- **You already use Postgres and have few jobs.** A table is enough:
  [an API and a worker with a Postgres queue](/articles/nodejs-api-and-worker).
- **Other systems read the same events.** Then you want a broker:
  [RabbitMQ, Kafka or Redis Streams](/articles/rabbitmq-vs-kafka-vs-redis-streams).
- **You are happy with SQS.** Stay there. See
  [whether you need a FIFO queue](/articles/sqs-fifo-vs-standard).
- **The job has several steps** that must not be lost. Look at
  [background jobs with FastAPI and Postgres](/articles/fastapi-background-jobs-postgres).

You pay for the seconds in which a worker runs. A queue without jobs keeps no worker awake.
[Pricing](/pricing) lists the plans, and we compared
[what an idle worker costs](/articles/queue-worker-cost-when-idle) on other hosts.
