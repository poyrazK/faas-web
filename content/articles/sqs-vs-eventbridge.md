**Use SQS when one service has work to do and must not lose it. Use EventBridge
when several services need to know that something happened, or when you want to
send last week's events again. Most systems end up with both: a bus that routes
events, and one queue per service that holds them. Since September 2026 there
are two kinds of custom bus, and the new one gives up on a failed delivery
after five minutes unless you change that.**

| Question                       | SQS                            | EventBridge, new custom bus        | EventBridge, classic custom bus |
| ------------------------------ | ------------------------------ | ---------------------------------- | ------------------------------- |
| Who gets an event?             | One consumer                   | Every subscriber whose filter fits | Every rule that matches         |
| Consumer is down for two hours | Events wait, up to 14 days     | **Retries stop after 300 seconds** | Retries for 24 hours            |
| Order                          | FIFO queues only               | FIFO subscribers, per event group  | None                            |
| Send old events again          | No, handled events are deleted | Yes, 1 to 365 days back            | Yes, if you added an archive    |
| Price in us-east-1             | $0.40 per million requests     | $0.18 per GB in, $0.05 per GB out  | $1.00 per million events        |

We read the AWS docs and list prices on 22 December 2026. Retry limits are the
defaults; you can change them on both buses.

## What we compared

One event, `order.paid`, about 2 KB. Two services need it: inventory reserves
stock, analytics counts revenue. Then inventory stops for two hours. We worked
through what each setup does from AWS's documentation and priced a million
orders. We didn't run this on AWS.

## Why the outage decides it

### SQS alone

The app writes to an inventory queue. For two hours nothing reads it, and the
events wait. The default is four days and the maximum 14. When inventory
returns, it works through the backlog.

The weak spot is the second service. Analytics needs its own queue, so the app
must write to both, and if it crashes between the two writes, one service never
hears about the order.

### EventBridge calling the service directly

The app sends one event and the bus delivers it to both. Now the retry rules
matter. The classic bus tries for 24 hours and up to 185 times, so a two-hour
outage is fine. The new bus stops after **5 attempts or 300 seconds** by
default. After that the event goes to the queue you named for failures. If you
named none, that delivery is over.

You aren't stuck, because the new bus keeps every event for at least a day. A
new subscriber can start from the time the outage began. But somebody has to
notice and do it.

### EventBridge with a queue per service

This is the setup we'd build. The bus delivers to two SQS queues, which are
almost always up. Inventory's queue holds two hours of orders, and analytics
doesn't notice anything:

```bash
aws eventsv2 create-subscriber \
  --name inventory-orders \
  --event-bus-arn "$BUS_ARN" \
  --invoke-configuration '{"TargetArn":"'"$INVENTORY_QUEUE_ARN"'","RoleArn":"'"$DELIVERY_ROLE_ARN"'"}' \
  --on-failure-configuration '{"Arn":"'"$FAILED_QUEUE_ARN"'"}'
```

Add a filter so inventory gets only `order.paid`.

## Sending old events again

You find a bug: analytics counted refunds as sales for a week.

- **SQS** can't help. Handled events are gone, unless you saved them yourself.
- **The new bus** has no replay command. You create a subscriber with a start
  time in the past and, if you like, an end time. Events it reads from history
  are marked `REPLAY`, so the consumer can tell.
- **The classic bus** replays from an archive that you must have set up
  earlier. Order isn't kept, and replayed events are billed again.

Before any replay, make sure the consumer can handle an event twice. Point the
replay at analytics only. Sending old `order.paid` events to inventory would
reserve the stock again.

## Order on the new bus has a catch

FIFO subscribers deliver in order inside an event group, such as one order. But
AWS says that a failed delivery holds up **every** group for that subscriber,
not only the one that failed. For strict order per customer with many
customers, let the bus deliver to a FIFO queue. There, a stuck event blocks only
its own group.

## What a million orders cost

| Setup                          | Bus   | Queues | Total |
| ------------------------------ | ----- | ------ | ----- |
| One SQS queue, one service     | none  | $1.20  | $1.20 |
| Two queues, app writes to both | none  | $2.40  | $2.40 |
| Classic bus and two queues     | $1.00 | $2.40  | $3.40 |
| New bus and two queues         | $0.56 | $2.40  | $2.96 |

We counted three SQS requests per event without batching, and no free tier. The
new bus charges by size: at 20 KB per event it would cost $5.60 here, against
$1.00 for the classic bus. For large events, send a link to the data.

## Which to pick

| Your situation                               | Pick                                 |
| -------------------------------------------- | ------------------------------------ |
| Background jobs for one service              | SQS                                  |
| Two or more services react to the same event | EventBridge with a queue per service |
| You may need to send old events again        | The new custom bus                   |
| Events from AWS services or partner products | EventBridge                          |
| Simple fan-out without filters on content    | SNS with SQS queues                  |
| Order per customer                           | A FIFO queue, with or without a bus  |

If you already use the classic bus and it works, there's no rush. AWS says it
remains available and that both can run side by side.

## Verify it

Turn one consumer off for longer than the retry limit. Send ten events, turn it
on again and count what arrives. Then replay an hour of events to a test
subscriber and check that nothing outside it changed. Do both before you need
them.

## On Gregale

If your app runs on Gregale (we run it), an event can reach it as an HTTPS
request: the app wakes, checks the signature, stores the event ID in Postgres
and answers. That suits a consumer that is quiet most of the day. Remember the
300-second default if the sender is a new EventBridge bus. If all your services
run on AWS, EventBridge with Lambda or SQS is the shorter path.

Related: [SQS FIFO or standard](/articles/sqs-fifo-vs-standard), [webhooks that
are stored before they're handled](/articles/durable-inbound-webhooks-scale-to-zero)
and [event-driven apps on Gregale](/docs/event-driven).

Sources: AWS on [the new custom
bus](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-what-is.html),
[subscribers and
retries](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-subscribers.html),
[replaying](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-replay.html),
[order](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-ordering.html),
[moving from the classic
bus](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-migrate.html),
[EventBridge pricing](https://aws.amazon.com/eventbridge/pricing/) and [SQS
pricing](https://aws.amazon.com/sqs/pricing/).
