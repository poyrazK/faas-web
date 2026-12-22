**Use a standard SQS queue unless two events for the same customer must be
handled in order. If they must, use a FIFO queue with the customer ID as the
message group, and know the price: each customer's events are handled one after
another. If the real problem is one customer flooding the queue, add a message
group ID to a standard queue instead. In our model that cut the wait for other
customers from 220 seconds to under one.**

|                                                | Standard         | Standard with fair queues | FIFO                                  |
| ---------------------------------------------- | ---------------- | ------------------------- | ------------------------------------- |
| Order                                          | Best effort      | Best effort               | Strict inside a message group         |
| Duplicates                                     | Possible         | Possible                  | Removed if resent within 5 minutes    |
| Throughput                                     | Nearly unlimited | Nearly unlimited          | 300 calls a second, more if turned on |
| Price per million requests, us-east-1          | $0.40            | $0.50                     | $0.50                                 |
| Quiet customers' median wait in our model      | 220 s            | 0.7 s                     | 0 s                                   |
| Busy customer's 5,000 events done in our model | After 500 s      | After 536 s               | **After 5,000 s**                     |

Prices are AWS list prices for US East (N. Virginia), read on 22 December 2026.
The first million requests each month are free.

## What we modeled

On 22 December 2026 we simulated one queue and ten workers that each need one
second per event. One customer adds 5,000 events at once. Twenty other
customers each send one event every 30 seconds for ten minutes. We compared the
three queue types on how long an event waits before a worker starts it. This is
a Python model of the documented rules, not a test on AWS, and it leaves out
network time and duplicates.

## Why the difference is so large

### A FIFO group is a queue of one

SQS keeps order by handing out a group's next events only after the earlier
ones are deleted. With the customer ID as the group, one customer can never use
more than one worker at a time, or one batch of up to 10. That is why the quiet
customers waited for nothing, and why 5,000 events took 5,000 seconds while
nine workers sat idle.

Two things help. Use a smaller group, such as the order or the account, because
events from different orders rarely need order between them. And handle a batch
of ten in one go when the work allows it.

### One bad event blocks its group

If an event keeps failing, the rest of that customer's events wait behind it.
With a 30-second visibility timeout and five attempts, that is about two and a
half minutes. After that a dead-letter queue takes the event out, and the next
ones run without it. AWS warns about this: don't add a dead-letter queue to a
FIFO queue if a missing event would break the ones after it.

### Fair queues solve the busy customer, not the order

Set `MessageGroupId` on a **standard** queue and SQS treats it as a customer
label. When one customer holds a large share of the events being worked on, SQS
hands out other customers' events first:

```python
sqs.send_message(
    QueueUrl=queue_url,              # a standard queue, no .fifo suffix
    MessageBody=json.dumps(event),
    MessageGroupId=event["customer_id"],
)
```

It doesn't order anything. The same field on a FIFO queue does.

## You still need to handle duplicates

FIFO removes a **send** that repeats within five minutes. It can't know that
your worker charged a card and crashed before deleting the event. That event
comes back when its visibility timeout ends. Record the event ID in the same
transaction as the work:

```sql
insert into handled_events (event_id) values ($1)
on conflict do nothing
returning event_id;
```

No row returned means it was done already. This also covers a producer that
retries after ten minutes, outside the five-minute window.

Often a version number removes the need for FIFO as well. If each event carries
the account's version, the consumer can skip anything older than what it has:

```sql
update accounts set plan = $2, version = $3
where id = $1 and version < $3;
```

This works when each event holds the full new state. It doesn't work for "add 5
credits".

## Which to pick

| Your events                                           | Pick                                       |
| ----------------------------------------------------- | ------------------------------------------ |
| Emails, thumbnails, exports, one-off jobs             | Standard                                   |
| Many customers, sometimes one sends a flood           | Standard with fair queues                  |
| State changes that carry a version or a timestamp     | Standard, and skip old versions            |
| Balance changes, or steps that depend on the last one | FIFO, grouped by account                   |
| One strict order for everything                       | FIFO with one group, at one worker's speed |

## What it costs

Each event needs about three requests: send, receive, delete. A million events
come to $1.20 on standard and $1.50 on FIFO or with fair queues. Sending,
receiving and deleting in batches of ten brings that to $0.12 and $0.15. The
queue is rarely the cost that decides this. The workers are.

## Verify it

Send 1,000 events for one test customer and 10 for another, mixed together.
Compare the age of the second customer's events when they are handled. Then make
one event fail on purpose and watch what waits behind it. Last, kill a worker
after it does the work and before it deletes the event, and check that the
effect happened once.

## On Gregale

A Gregale app (we run it) can use SQS like any other client, but a worker that
polls all day keeps an app awake, so a small always-on worker or Lambda suits a
steady queue better. For events that arrive over HTTP, such as Stripe or GitHub
webhooks, the app can sleep until one comes, store it in Postgres with its ID
and answer. If your queue is on AWS and so are its consumers, keep both there.

Related: [pull a queue from workers without stored
keys](/articles/pull-queue-workers-workload-identity), [what an idle queue
worker costs](/articles/queue-worker-cost-when-idle) and [SQS or
EventBridge](/articles/sqs-vs-eventbridge).

Sources: our model; AWS on [queue
types](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-queue-types.html),
[FIFO delivery
logic](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-understanding-logic.html),
[fair
queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fair-queues.html),
[dead-letter
queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
and [SQS pricing](https://aws.amazon.com/sqs/pricing/).
