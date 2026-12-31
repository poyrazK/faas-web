**Gregale starts more copies of a worker when work piles up, and stops them when the work
is done. You don't need Kubernetes or KEDA for it.** It can count the jobs in its own
queue, the records that wait in your Kafka, NATS or Redis Streams, or a number that you send
yourself.

Before you choose, know this: more copies only help if they can share the work. We tested two
of the three ways in production on December 31, 2026:

| Where the work waited           | How fast it went                               | How many copies ran                   |
| ------------------------------- | ---------------------------------------------- | ------------------------------------- |
| Gregale's queue, 40 jobs of 4 s | Done in 87 seconds. One worker would need 160  | 3 workers, which did 22, 9 and 9 jobs |
| Gregale's queue, one single job | Started 0.7 seconds after we sent it           | From 0 to 1                           |
| A NATS broker, 1,000 records    | About 1 record a second, with 1 copy or with 5 | From 1 to 5 within 4 seconds          |

The last line surprised us. Gregale counted the backlog correctly and started four more
copies. But a broker trigger gives your app one record at a time and waits for the answer, so
that the order is kept. The new copies had nothing to do, and we paid for them.

## Which one to choose

| Your situation                                        | Use this                                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| You can choose where the jobs go                      | [Gregale's queue](/articles/pull-queue-workers-workload-identity), with `queue_depth`   |
| Records must come from Kafka, NATS or Redis, in order | A broker trigger. Start with one copy                                                   |
| Records come from a broker and take long              | A trigger that only puts each record into Gregale's queue, and workers that do the work |
| Only your database knows how much is waiting          | A number that you send, with `custom`                                                   |
| You know the busy hours                               | [A schedule](/articles/autoscale-requests-per-second-cpu-schedule)                      |

## Way 1: jobs in Gregale's queue

This is the whole file from our test. `target: 10` means that one worker should have about ten
jobs waiting:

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

Then allow the app to have more than one copy. **Without this command it stays at one worker,
whatever the file says:**

```bash
gregale app scale my-worker --max-concurrency 3
gregale deploy
```

We forgot it. `gregale worker scale --max 3` answered "updated", and still one worker did all
the jobs until we ran the command above. `gregale worker status my-worker` shows the real
maximum. A plan has a maximum too: one running worker on Hobby, 3 on Pro and 10 on Scale.

About two minutes after the last job, all three workers were gone.

## Way 2: records in Kafka, NATS or Redis Streams

A trigger reads the broker and calls your app with each record. This is in beta, on Pro and
Scale. `queue_lag` counts what is still waiting on the broker:

```yaml
scaling:
  min_instances: 0
  max_instances: 5
  targets:
    - metric: queue_lag
      value: 100
```

For Kafka, that is the distance between the newest record and the last one your group has
finished, added up over all partitions. `queue_depth` would be the wrong choice here. A trigger
takes only one batch at a time from the broker. With a million records waiting and a batch of
64, `queue_depth` says 64.

One trigger has one batch on its way at a time. Our app needed one second for each record, so it
did one record a second. Five triggers on the same NATS consumer brought us to five a second, but
one copy answered all of them, because a single copy can take many requests at once. If a record
takes long, let the trigger hand it over to a queue and use way 1 for the slow part.

Your app has to handle a record that arrives twice. That is normal with brokers: Gregale tells
the broker that a record is done only after your app has answered with a `2xx`.

We used NATS on a public test server. We didn't test Kafka or Redis Streams for this guide.

## Way 3: a number you send

Sometimes the backlog is a query, such as "orders without an invoice". Send that number once a
minute, also while the app sleeps:

```bash
curl -X PUT https://api.gregale.dev/v1/apps/$APP/custom-metrics/orders_pending \
  -H "Authorization: Bearer $GREGALE_TOKEN" \
  -d '{"value": 1284}'
```

With a target of `100`, 1,284 orders ask for 13 copies, up to your maximum. A number that isn't
renewed expires, so a broken sender doesn't keep copies running for ever. An app can have
`20` names on Hobby, `50` on Pro, and `200` on Scale.

If the work behind the number doesn't reach your app as requests, the copies look idle and stop
after a while. In that case, put the work into a queue.

Sending a number needs an API key, and we didn't create one for this test. This part comes from
the [scaling docs](/docs/scaling-policy).

## When do you still want KEDA?

If you already run Kubernetes, [KEDA](https://keda.sh) is a good answer. It knows far more
sources than Gregale, and it can start one pod for each Kafka partition. The price is a cluster
that somebody has to look after. Without a cluster, a queue and the ten lines above do the same
job.

## Test it with your own work

1. Send 40 small jobs that each wait a few seconds.
2. Run `gregale worker status my-worker` while they are waiting, and count the workers.
3. Look at the log to see whether all copies got work, and not only one.
4. Wait a few minutes and check that the number goes back to zero.

You pay for the time in which copies run, by the second. [Pricing](/pricing) has the amounts,
and [a spend cap](/articles/hard-cloud-spend-caps) sets the most that a month can cost.

## Related

- [Scale on requests per second, CPU or a schedule](/articles/autoscale-requests-per-second-cpu-schedule)
- [RabbitMQ, Kafka or Redis Streams?](/articles/rabbitmq-vs-kafka-vs-redis-streams)
- [Scale to zero without slow starts](/articles/scale-to-zero-without-cold-starts)
- Docs: [scaling](/docs/scaling-policy) and [pull queues](/docs/queue-pull-leases)
