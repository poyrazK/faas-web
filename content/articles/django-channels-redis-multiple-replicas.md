**Django Channels needs a shared channel layer once it runs on more than
one replica. The default `InMemoryChannelLayer` only reaches clients
connected to the same process, so a `group_send` on one replica never
reaches the others. Point every replica at the same Redis with
`channels_redis`, and on reconnect send each client the state it missed
from your database: a group message sent while a client is reconnecting
is gone.**

```python
# settings.py
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [os.environ["REDIS_URL"]]},
    }
}
```

```python
# live/consumers.py
class OrdersConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        await self.channel_layer.group_add("orders", self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard("orders", self.channel_name)

    async def receive_json(self, content):
        await self.channel_layer.group_send(
            "orders", {"type": "order.event", "n": content["n"]}
        )

    async def order_event(self, event):
        await self.send_json({"n": event["n"]})
```

## What we saw

Django 6.0.11, Channels 4.3.2, channels-redis 4.3.0 and Daphne 4.2.3 with
Redis 8.4, on 20 December 2026. Two Daphne processes, `a` and `b`, served
the consumer above, with three WebSocket clients on each. A publisher
connected to `a` sent 100 events, one every 100 ms.

| Channel layer             | Clients on `a` | Clients on `b` |
| ------------------------- | -------------- | -------------- |
| `InMemoryChannelLayer`    | 100 of 100     | 0 of 100       |
| `RedisChannelLayer`       | 100 of 100     | 100 of 100     |
| `RedisPubSubChannelLayer` | 100 of 100     | 100 of 100     |

The in-memory layer raised no error. Clients on `b` simply received
nothing, because the group lived in `a`'s memory.

Then we replaced `b` at event 30, as a deploy would: stop it, start a new
process on the same port, and let the clients reconnect every 0.2 seconds.

| How `b` stopped | Clients on `b` received | Missed | Duplicates |
| --------------- | ----------------------- | ------ | ---------- |
| `SIGTERM`       | 95 of 100               | 30–34  | 0          |
| `SIGKILL`       | 94 of 100               | 30–35  | 0          |

Both Redis layers lost the same events: a group message goes only to the
members connected when it is sent. Clients on `a` got all 100.

With `RedisChannelLayer`, the group's sorted set in Redis
(`asgi:group:orders`) held 7 members before the replacement: six clients
and the publisher. It still held 7 right after `b` stopped with `SIGTERM`,
then 10 once the clients reconnected. The three members from the stopped
process stayed in the group, with the group key's expiry at 86,395
seconds. Their inbox key held 70 messages that nobody would read. The
`RedisPubSubChannelLayer` left no group keys behind.

## Why messages go missing with several replicas

### 1. The in-memory layer is per process

`InMemoryChannelLayer` keeps groups in a Python dict. Two replicas, or two
Daphne or Uvicorn workers on one machine, have two separate dicts. Use it
only for tests and single-process development.

### 2. Group sends are fire-and-forget

`group_send` writes to each member's inbox and returns. A client between
connections has no inbox, so events in that window are lost on every
layer. Give each event an id, have the client send the last id it saw when
it reconnects, and send it what it missed from the database in `connect()`.

### 3. Stopped processes stay in groups

With `RedisChannelLayer`, a process that stops without running
`disconnect` for its clients leaves them in the group until
`group_expiry` passes, 86,400 seconds by default. Each `group_send` keeps
writing to their inboxes, which expire 60 seconds after the last message.
The channels-redis README recommends a lower `group_expiry`, but not below
Daphne's `--websocket_timeout`: a member's age counts from when it joined,
so a connection open longer than `group_expiry` silently stops receiving.
If you lower one, lower the other so clients reconnect and rejoin.

### 4. A client is only on one replica

Your load balancer picks a replica per connection. Without a shared layer,
whether a user sees an update depends on which replica they landed on,
which is why the bug looks random.

## Channel layers compared

Checked 20 December 2026, against the Channels docs and the channels-redis
README:

| Layer                     | Across replicas | Status               | Left in Redis after a hard stop |
| ------------------------- | --------------- | -------------------- | ------------------------------- |
| `InMemoryChannelLayer`    | No              | Not for production   | Nothing (no Redis)              |
| `RedisChannelLayer`       | Yes             | The original layer   | Group members and inboxes       |
| `RedisPubSubChannelLayer` | Yes             | Beta, per the README | Nothing in our test             |

## On Gregale

Enable WebSockets with `gregale app my-api --websocket-enabled`. On Hobby,
Pro and Scale an app can run 2, 5 or 20 instances, so an app that may
scale past one needs a Redis channel layer. Redis-compatible caches are in
beta on those plans, and the Lua scripts `RedisChannelLayer` uses, and the
pub/sub `RedisPubSubChannelLayer` uses, both work; a connection with a
pub/sub subscription keeps the cache running. The cache has no disk
persistence, which suits a channel layer: it holds nothing worth keeping.
A deploy replaces instances and sends `SIGTERM` first, so clients reconnect
and the resync above does its job. The public edge closes a WebSocket with
no frames for about 100 seconds, so send a heartbeat more often than that.

Related: [Socket.IO across multiple nodes with Redis](/articles/socket-io-redis-adapter-multiple-nodes),
[FastAPI WebSocket reconnect after a redeploy](/articles/fastapi-websocket-reconnect-after-redeploy),
[GraphQL subscriptions across replicas](/articles/graphql-subscriptions-multiple-replicas)
and [Redis-compatible caches that scale to zero](/articles/redis-compatible-cache-scale-to-zero).

Sources: Django Channels' [channel layers docs](https://channels.readthedocs.io/en/latest/topics/channel_layers.html)
and the [channels-redis README](https://github.com/django/channels_redis),
checked 20 December 2026. Results reproduced locally with Django 6.0.11,
Channels 4.3.2, channels-redis 4.3.0, Daphne 4.2.3 and Redis 8.4.0.
