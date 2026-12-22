**Pick RabbitMQ to hand out work, Kafka to keep a history that new subscribers
can read from the start, and Redis Streams for a short history when you already
run Redis. If customers pay for the stream, the question is what happens to a
subscriber that was away. In our test Kafka and Redis both let it continue
where it stopped. But when we trimmed the Redis stream to save memory, the slow
subscriber lost 14,700 events and got no error.**

| Our test, 20,000 events                | Kafka 4.4.0       | Redis 8.4.0 Streams                |
| -------------------------------------- | ----------------- | ---------------------------------- |
| Slow subscriber's backlog              | 19,800 waiting    | 19,700 waiting, 100 not confirmed  |
| Subscriber added after the fact        | Read all 20,000   | Read all 20,000                    |
| Replay from the start                  | All 20,000        | All 20,000                         |
| Backlog after `kill -9` of the server  | Not tested        | Kept, with the append-only file on |
| Old events removed before they're read | By age or size    | **By length: 14,700 lost**         |
| Storage per 250-byte event, one copy   | 263 bytes on disk | 310 bytes of memory, 285 on disk   |

## What we tested

On 22 December 2026 we published 20,000 order events of about 250 bytes to one
Kafka broker and one Redis server on a laptop. A fast subscriber read
everything. A slow one read 200 events and fell behind. Then we added a third
subscriber and reset the first one to the beginning. One run each. It shows
behavior, not speed. We didn't run RabbitMQ; what we say about it comes from its
documentation for version 4.4.

## The difference that matters

### A queue forgets, a log remembers

A RabbitMQ queue deletes a message when a consumer confirms it. That is right
for work: resize this image, send that email. It can't help a customer who asks
for last Tuesday's events.

Kafka and Redis Streams keep the events and remember a position for each
subscriber. Reading doesn't remove anything, so ten subscribers share one copy.

RabbitMQ has **streams** too, an append-only log beside its queues, with
replay from a point in time. If you run RabbitMQ already, look at those before
you add Kafka. Quorum queues are for work: they are copied between nodes, and by
default a message is dropped or sent to a dead-letter queue after 20 failed
deliveries.

### How each one deletes

This is where a paying customer gets hurt.

- **Kafka** deletes by age, seven days by default, or by size. A subscriber
  that is away longer than that misses events.
- **Redis** keeps a stream forever, in memory, until you trim it. Most guides
  trim by length: `XADD orders MAXLEN 5000 ...`. The limit counts events, not
  readers. A busy day removes events that someone hasn't read.
- **RabbitMQ streams** have no limit by default. You set an age or a size.

In Redis, trim by age instead, and check who is behind first:

```bash
redis-cli XINFO GROUPS orders          # lag and pending for each subscriber
redis-cli XTRIM orders MINID '~' "$(( ($(date +%s) - 7*86400) * 1000 ))"
```

### What the server must survive

Redis Streams are only as safe as Redis's settings. We ran with the append-only
file on, and the backlog and positions survived a `kill -9`. With only the
default snapshots, the last minutes of events can be missing. Copies to a
replica are made in the background, so a failover can lose the newest events as
well. Kafka can wait for several brokers to have an event before it confirms.
That's the reason to run three of them.

## Storage for seven days

At one million 250-byte events a day:

|                       | One copy | Three copies |
| --------------------- | -------- | ------------ |
| Kafka, on disk        | 1.8 GB   | 5.5 GB       |
| Redis Streams, memory | 2.2 GB   | 6.5 GB       |

Small either way. At 100 million a day, Redis needs 217 GB of memory for one
copy, and Kafka needs 184 GB of disk. That's where Redis stops making sense.

## What managed versions cost

List prices on 22 December 2026:

| Service                | Starts at                                                |
| ---------------------- | -------------------------------------------------------- |
| CloudAMQP, RabbitMQ    | $50 a month for one node, $297 for three                 |
| Confluent Cloud, Kafka | Basic from $0 plus usage; Standard about $385 a month    |
| Amazon MSK, Kafka      | $447 a month for three m7g.large brokers, before storage |
| Upstash, Redis         | $0.20 per 100,000 commands plus $0.25 per GB             |

With Upstash, count the commands. One event with two subscribers is at least
one write, two reads and two confirmations, unless you read in batches.

## Which to pick

| Your stream                                             | Pick                       |
| ------------------------------------------------------- | -------------------------- |
| Jobs that one worker handles once                       | RabbitMQ, or a plain queue |
| Customers subscribe, fall behind and ask for a replay   | Kafka                      |
| The same, with a few subscribers and a day of history   | Redis Streams              |
| You run RabbitMQ and now need history                   | RabbitMQ streams           |
| Up to a few thousand events a minute, Postgres in place | A Postgres table           |

The last row is common for a paid event feed. An `events` table with an
increasing ID and a page of "events after ID X" gives each customer a replay,
and the position is theirs to keep. No broker needed.

If workers must share a topic like a queue, Kafka's share groups do that. The
4.1 docs still called them a preview; the 4.4 docs don't.

## Verify it

Stop one subscriber for longer than a weekend's worth of events. Start it again
and compare the IDs it reads with the IDs you sent. Then restart the broker
with `kill -9` and compare again. Do this with your real retention settings,
because they decide the result.

## On Gregale

Gregale (we run it) isn't a Kafka or RabbitMQ host, and a consumer that polls
all day doesn't suit an app that sleeps between requests. What fits is the edge
of such a system: an API that customers call to read events, or a service that
receives them over HTTP, writes them to Postgres and sleeps. Run the broker on
a managed service and the consumers on machines that stay on.

Related: [scaling workers on Kafka
lag](/articles/autoscale-from-zero-kafka-lag-custom-metrics), [a queue in
Postgres with LISTEN and NOTIFY](/articles/postgres-listen-notify-queue) and
[SQS FIFO or standard](/articles/sqs-fifo-vs-standard).

Sources: our measurements; [Kafka's
design](https://kafka.apache.org/44/design/design/); RabbitMQ
[streams](https://www.rabbitmq.com/docs/streams) and [quorum
queues](https://www.rabbitmq.com/docs/quorum-queues); Redis
[Streams](https://redis.io/docs/latest/develop/data-types/streams/) and
[persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/);
prices from [CloudAMQP](https://www.cloudamqp.com/plans/),
[Confluent](https://www.confluent.io/pricing/), [Amazon
MSK](https://aws.amazon.com/msk/pricing/) and
[Upstash](https://upstash.com/pricing/redis).
