**Use Redis pub/sub when a missed message doesn't matter, such as a live
cursor or a "something changed, refetch" signal. Use a Redis stream with a
consumer group when every message must be handled, such as a job, an email
or an audit record. Pub/sub sends each message only to the clients
subscribed at that moment and keeps nothing. A stream keeps the message
until consumers acknowledge it, and lets another consumer take over the
messages a crashed one held.**

```python
# Pub/sub: fire and forget
r.publish("notify", payload)

# Stream: kept until acknowledged
r.xgroup_create("notify", "mailer", id="$", mkstream=True)  # once
r.xadd("notify", {"n": n}, maxlen=100_000, approximate=True)

while True:
    resp = r.xreadgroup("mailer", "worker-1", {"notify": ">"}, count=50, block=5000)
    for _stream, entries in resp or []:
        for entry_id, fields in entries:
            handle(fields)
            r.xack("notify", "mailer", entry_id)

# Another worker takes over entries idle for more than 60 s
r.xautoclaim("notify", "mailer", "worker-2", min_idle_time=60_000, start_id="0-0")
```

## What we saw

Redis 8.4.0 with redis-py 8.2.1, on 20 December 2026, on an instance with
8 MB of memory, `allkeys-lru` eviction and no persistence. A publisher
sent 100 messages at 10 per second. The reader went offline from second 3
to second 8, as a deploy or a dropped connection would take it.

| Setup                                      | Received   | Missed   |
| ------------------------------------------ | ---------- | -------- |
| Pub/sub                                    | 52 of 100  | 25 to 72 |
| Stream + consumer group, `MAXLEN` 10,000   | 100 of 100 | none     |
| Stream + consumer group, exact `MAXLEN` 20 | 72 of 100  | 25 to 52 |

The pub/sub subscriber lost everything published while it was gone. The
stream kept those messages and handed them over when the consumer came
back, with nothing left pending. With a cap of 20 entries, the stream
trimmed the oldest unread messages before the consumer returned: a cap
smaller than your longest outage loses messages too.

Three more tests:

| Test                                                                | Result                                                                                                                  |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Consumer read 4 entries, acknowledged 1, then "crashed"             | `XPENDING` showed 3 held by `worker-1`; `XAUTOCLAIM` by `worker-2` after 2.2 s returned all 3, each now delivered twice |
| Pub/sub subscriber that never reads, 64 KiB messages                | Redis disconnected it after about 37.5 MiB; `client_output_buffer_limit_disconnections` went to 1                       |
| Stream of 2,000 entries, then 20,000 cache keys under `allkeys-lru` | The whole stream key was evicted; `evicted_keys` 13,373                                                                 |

The slow subscriber shows pub/sub's other way of losing messages: Redis
buffers output for a subscriber that falls behind, up to the
`client-output-buffer-limit pubsub` setting (32 MB hard limit by default),
and then drops the connection. The eviction test shows that a stream is
only as durable as the instance holding it.

## Why messages get lost

### 1. Pub/sub keeps nothing

Redis's docs describe pub/sub as at-most-once: a message reaches the
subscribers connected when it is published, or nobody. A subscriber that
is restarting, reconnecting or not yet started misses it, and there is no
way to ask for it again.

### 2. A stream without a consumer group is just a log

Plain `XREAD` keeps no position for you: a reader that restarts with `$`
skips everything added while it was gone. A consumer group remembers it:
`XREADGROUP` with `>` gives each entry to one consumer, and the entry
stays in the pending list until `XACK`.

### 3. Crashed consumers hold messages

Entries read and not acknowledged stay pending under the consumer that
read them. Nobody else gets them until a consumer claims them with
`XAUTOCLAIM` or `XCLAIM`. Run a claim on a timer, and make the handler
idempotent: a claimed entry is delivered again.

### 4. Trimming and eviction delete unread entries

`MAXLEN` trims by count, whether or not a group has read the entries. An
LRU eviction policy can remove the whole stream key when memory fills. Size
the cap for your longest outage, and use `noeviction` on an instance that
holds streams.

## Pub/sub vs streams

Checked 20 December 2026, against Redis's pub/sub and streams docs:

| Question                    | Pub/sub                          | Stream with a consumer group     |
| --------------------------- | -------------------------------- | -------------------------------- |
| Delivery                    | At most once                     | At least once, with `XACK`       |
| Subscriber offline          | Messages lost                    | Read on return                   |
| Each message goes to        | Every subscriber                 | One consumer per group           |
| Fan-out to several services | Built in                         | One consumer group per service   |
| Consumer crash              | Messages lost                    | Pending; claim with `XAUTOCLAIM` |
| History                     | None                             | Kept up to `MAXLEN` or `MINID`   |
| Slow reader                 | Disconnected at the buffer limit | Reads at its own pace            |

## On Gregale

Redis-compatible caches are in beta on Hobby, Pro and Scale, and both
pub/sub and streams work; a connection with a pub/sub subscription keeps
the cache running. Create the cache with `--eviction-policy noeviction`
when it holds streams, so the default `allkeys-lru` policy can't evict
them, and size `--memory` (32 to 512 MB) for your longest backlog. The
cache has no disk persistence or replica: entries survive parking, but a
crash while it runs loses them. When a stream holds work you can't redo,
keep the source of truth in PostgreSQL, for example with a
[transactional outbox](/articles/transactional-outbox-postgres).

Related: [Redis-compatible caches that scale to zero](/articles/redis-compatible-cache-scale-to-zero),
[why Postgres LISTEN/NOTIFY can't be your queue](/articles/postgres-listen-notify-queue),
[GraphQL subscriptions across replicas](/articles/graphql-subscriptions-multiple-replicas)
and [Django Channels across replicas](/articles/django-channels-redis-multiple-replicas).

Sources: Redis's [pub/sub docs](https://redis.io/docs/latest/develop/pubsub/),
[streams docs](https://redis.io/docs/latest/develop/data-types/streams/)
and [XAUTOCLAIM reference](https://redis.io/docs/latest/commands/xautoclaim/),
checked 20 December 2026. Results reproduced locally with Redis 8.4.0 and
redis-py 8.2.1.
