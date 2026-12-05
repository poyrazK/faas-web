**When a background job keeps failing on Gregale, it lands in the app's
dead-letter ledger with its payload and last error, and once you have fixed
the bug, one command runs it again.** Queue messages, async invocations,
webhook deliveries and event deliveries all end up in the same place, kept for
30 days. In the production run below, a message the handler could not read
was dead-lettered after 5 attempts in 16 seconds, and after a fix it was
replayed and charged on its first attempt.

**[Follow the run](#verified-on-gregale-december-5-2026)**, or jump to
[the commands](#find-inspect-and-replay).

## How a job becomes a dead letter

A queue-triggered function receives one message per call. If it answers with
a 5xx, a 408 or a 429, or raises an exception, the message is retried with
backoff until it runs out of attempts. If it answers with any other 4xx, it is
dead-lettered at once, because sending the same bad input again will not
help. Either way the message moves to the app's dead-letter ledger instead of
disappearing:

| Source      | What lands there                                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invocations | Queue messages, async invocations and routes, inbound webhook deliveries, delayed tasks and event deliveries whose handler failed every attempt or refused its input with a 4xx |
| Triggers    | Kafka, NATS and Redis Streams trigger records that ran out of attempts                                                                                                          |
| Webhooks    | Outbound webhook deliveries that ran out of retries                                                                                                                             |

A replay sends the original payload with its original identity, so a handler
that is idempotent for the first attempt is idempotent for the replay. An
entry is replayed once; if it fails again, the same entry reopens with the new
error and a replay count.

## Verified on Gregale, December 5, 2026

The test scaffolded a queue-triggered Python function with
`gregale add function charge-order --trigger queue --queue orders --lang python`
and gave it a bug: it read `amount_cents`, but a new checkout sends
`"amount": "12.50"`.

```python
config = {"queue": "orders"}


def handler(event, ctx):
    order = event["body"]
    cents = order["amount_cents"]  # bug: the new checkout sends "amount": "12.50"
    print("charged order", order["id"], cents)
    return {"status": 200, "body": {"order": order["id"], "charged_cents": cents}}
```

- **Deploy.** `gregale deploy` found the function, created the app
  `dlq-demo-charge-order` with a push binding on the `orders` queue and
  returned after 172 seconds.
- **Two messages.**
  `gregale queue send dlq-demo-charge-order --queue-name orders --payload '{"id":1,"amount_cents":1250}'`
  completed on its first attempt. The same command with
  `'{"id":2,"amount":"12.50"}'` failed: `gregale invocation get` showed
  `State: dead_letter`, `Attempts: 5`, 16 seconds from send to the last
  attempt, and the last error
  `max_attempts: function returned HTTP 500: {"error": "handler_error", "message": "'amount_cents'", …}`.
- **Inspect.** `gregale dlq list dlq-demo-charge-order` showed one entry with
  source `invocation`, origin `queue` and 5 retries. `gregale dlq get` printed
  the payload `{"id":2,"amount":"12.50"}`, its headers and the full last error.
- **Fix and replay.** The fixed handler reads either field:

```python
from decimal import Decimal


def amount_in_cents(order):
    if "amount_cents" in order:
        return int(order["amount_cents"])
    return int(Decimal(order["amount"]) * 100)  # new checkout: "12.50"
```

The redeploy took 40 seconds. Then
`gregale dlq replay dlq-demo-charge-order d061c189-…` printed
`replayed d061c189-…`. The same invocation now read `State: completed`,
`Attempts: 1`, the logs showed `charged order 2 1250`, and the ledger
entry kept its history with a `REPLAYED` time.

The redeploy started as a health-gated canary at 1% of traffic, and the
replay still ran on an instance of the fixed release. Do not count on that:
replay once the fix serves all traffic, or deploy the fix with
`--rollout immediate`.

## Find, inspect and replay

```bash
gregale dlq list my-api                     # newest first, every source
gregale dlq list my-api --source trigger    # one source
gregale dlq get my-api <event-id>           # payload, headers and the last error
gregale dlq replay my-api <event-id>        # put one entry back to work
gregale dlq replay my-api --all             # replay up to --limit pending entries
gregale dlq purge my-api <event-id>         # delete one entry
```

The dashboard's **Failed events** page lists the dead letters of every app you
can see, and the API has the same operations per app and across the account;
neither was part of this run.

How many attempts a queue gets and how long it waits between them is set on
its binding with `gregale queue setup my-api --max-attempts N --retry-base-seconds N`.

## How other queues handle failed messages

Checked on each vendor's own pages on December 5, 2026:

| Queue             | Default retries                               | Getting failed messages back                                                                       | Dead letters kept                                  |
| ----------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Cloudflare Queues | 3                                             | Configure a dead-letter queue per consumer and run a consumer on it; no replay action is described | 4 days without an active consumer                  |
| AWS SQS           | Set by `maxReceiveCount`                      | Redrive moves messages back to the source queue with a new message ID, up to 500 a second          | Set by the queue's retention                       |
| Upstash QStash    | 3                                             | Retry one, several or all from the dead-letter queue                                               | 3 days on Free, 7 on pay as you go, 30 on Fixed 1M |
| Inngest           | Not compared                                  | Replay re-runs failed runs in a time range after a fix                                             | Follows the plan's event retention                 |
| Gregale           | 5 attempts in this run, set per queue binding | `gregale dlq replay`, one entry or all, with the original payload and identity                     | 30 days                                            |

Render and Heroku leave queues to you: their background-worker guides use
Celery, Sidekiq, BullMQ or RQ on a Redis or Postgres you run, so dead letters
are whatever that library provides.

**Choose another queue when:**

- **You need the queue outside Gregale.** SQS, Cloudflare Queues and QStash
  can be called from anywhere; Gregale's queues feed apps on Gregale.
- **You need dead letters kept longer than 30 days** or exported for audit.
- **You want to edit a message before replaying it.** A Gregale replay sends
  the original payload; fix the handler, or purge the entry and send a
  corrected message.

## Limits

- Dead letters are kept for 30 days, then deleted.
- A replay sends the payload exactly as it was. Handlers must be safe to run
  twice, because a delivery that succeeded but timed out can run again.
- Published events that no subscription matched are recorded but cannot be
  replayed.
- Sending to a queue is an API request: an account makes at most 1,200 a
  minute on Hobby, 3,000 on Pro and 6,000 on Scale, or sends up to 100
  messages in one batch.

## Sources

Gregale facts come from the production run above and `gregale dlq`,
`gregale queue` and `gregale add function` in CLI rc.396. Other queues,
checked December 5, 2026:
[Cloudflare Queues dead letter queues](https://developers.cloudflare.com/queues/configuration/dead-letter-queues/),
[Cloudflare Queues retries](https://developers.cloudflare.com/queues/configuration/batching-retries/),
[AWS SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html),
[AWS SQS redrive](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html),
[Upstash QStash dead letter queue](https://upstash.com/docs/qstash/features/dlq),
[Upstash QStash pricing](https://upstash.com/pricing/qstash),
[Inngest replay](https://www.inngest.com/docs/platform/replay),
[Render background workers](https://render.com/docs/background-workers),
[Heroku background jobs](https://devcenter.heroku.com/articles/background-jobs-queueing).
