**Moving an event-driven backend off Lambda is mostly about its triggers,
not its code. SQS, EventBridge, S3 and DynamoDB Streams call your function
for you; most alternatives replace that with an HTTP push from a queue,
a scheduler or a webhook. Check the batch handling first: in our
simulation, an SQS batch size of 100 without partial batch responses ran
the handler 65% more times than needed and dead-lettered 1,700 healthy
messages out of 100,000.**

| SQS batch size | Partial batch response | Handler runs per 100,000 messages | Reruns of messages that had succeeded | Sent to the dead-letter queue |
| -------------- | ---------------------- | --------------------------------- | ------------------------------------- | ----------------------------- |
| 1              | Not needed             | 100,545                           | 0                                     | 7                             |
| 10             | Off                    | 105,580                           | 5,032                                 | 40                            |
| 10             | On                     | 100,545                           | 0                                     | 7                             |
| 100            | Off                    | 165,300                           | 64,755                                | 1,700                         |
| 100            | On                     | 100,545                           | 0                                     | 7                             |

## What we simulated

100,000 messages, each failing 0.5% of the time and passing on retry,
plus 0.01% that always fail. A message goes to the dead-letter queue after
5 receives. Without a partial batch response, one failure returns the
whole batch to the queue, as Lambda does when the handler throws. With
`ReportBatchItemFailures`, only the failed messages return. The script ran
on 20 December 2026.

The healthy messages dead-lettered at batch size 100 were the poison
messages' batch-mates: they came back with them until they ran out of
receives.

## What each trigger becomes

Checked 20 December 2026, against AWS's [Lambda with
SQS](https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html)
documentation and [Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html).

| On AWS                 | What it does for you                                      | Elsewhere                                                                |
| ---------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------ |
| SQS event source       | Polls, batches up to 10,000 (FIFO 10), deletes on success | A queue that pushes to an HTTP endpoint, or a worker that pulls          |
| EventBridge Scheduler  | Invokes on a cron or rate                                 | The platform's cron                                                      |
| S3 event notifications | Invokes on object create or delete                        | The storage provider's notifications, or a webhook from your upload code |
| DynamoDB Streams       | Invokes on item changes                                   | Postgres `LISTEN/NOTIFY` or change data capture                          |
| API Gateway            | HTTP routing and auth                                     | An ordinary HTTP service                                                 |

### Timeouts set the queue settings

Lambda now runs up to 30 minutes, and AWS recommends a queue visibility
timeout of at least six times the function timeout: 3 hours for a
30-minute function. On a push-based queue, the equivalent is the
delivery deadline; on a worker that pulls, it's the lease you set.

## What the alternatives charge

| Platform                          | Compute                                                                  | Events                                                        |
| --------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| AWS Lambda, us-east-1             | $0.0000166667 per GB-second, $0.20 per million requests                  | SQS $0.40 per million requests after 1 million free           |
| Google Cloud Run with Cloud Tasks | $0.000018 per vCPU-second and $0.000002 per GiB-second, instance-based   | Cloud Tasks $0.40 per million operations after 1 million free |
| Cloudflare Workers                | $5 a month, then $0.30 per million requests and $0.02 per million CPU-ms | Cron Triggers and HTTP                                        |
| Vercel Functions                  | Active CPU from $0.128 an hour, memory $0.0106 per GB-hour               | Vercel Queues (beta), $0.60 per million operations            |

For 10 million events a month at 100 ms and 512 MB, Lambda's compute is
$8.33. With batch size 100 and no partial batch responses, our
simulation's 65% extra runs make it $13.78.

## Before you move

- **Turn on partial batch responses** if you stay. It's a setting on the
  event source mapping and a change to the handler's return value.
- **Make handlers safe to repeat.** Every option here delivers at least
  once; key side effects on the message ID.
- **Count the triggers.** A function with an S3 or DynamoDB trigger needs
  a replacement event source before its code can move.

## On Gregale

On Gregale (we run it), event-driven code runs as HTTP apps that scale to
zero. Crons call an app on schedule, every minute at most, and [inbound
webhooks](/articles/durable-inbound-webhooks-scale-to-zero) from Stripe or
any HMAC-signed sender are accepted and verified while the app is asleep,
then delivered with retries when it wakes. A request can run 1 minute on
Hobby, 5 on Pro and 15 on Scale. There's no SQS, S3 or DynamoDB trigger;
those event sources stay on AWS or move to webhooks.

Related: [Gregale vs AWS Lambda](/vs/aws-lambda), [AWS Lambda timeout limit](/articles/aws-lambda-timeout-limit),
[Lambda provisioned concurrency cost](/articles/lambda-provisioned-concurrency-cost),
[TypeScript hosting beyond cloud functions](/articles/typescript-hosting-beyond-cloud-functions) and
[move off AWS Fargate for a small ECS service](/articles/move-off-aws-fargate-small-ecs-service).

Sources: AWS Lambda pricing, quotas and SQS documentation; Amazon SQS
pricing; Google Cloud Run and Cloud Tasks pricing; Cloudflare Workers
pricing; Vercel pricing, checked 20 December 2026; the simulation
described above.

To give several functions one address, see [how to put several functions behind one URL](/articles/several-functions-behind-one-url).
