**Running Socket.IO on more than one server needs two things: an adapter,
so an event emitted on one server reaches clients connected to the others,
and either sticky sessions or the WebSocket-only transport, so every
request of a session reaches the server that holds it.** Without the
adapter, `io.to(room).emit()` only reaches the clients on the server that
called it, and nothing logs a warning.

```js
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';

const pub = createClient({ url: process.env.REDIS_URL });
const sub = pub.duplicate();
await Promise.all([pub.connect(), sub.connect()]);

const io = new Server(httpServer, { adapter: createAdapter(pub, sub) });
```

```js
// client: skip HTTP long-polling when the load balancer has no sticky sessions
const socket = io('https://my-api.example.com', { transports: ['websocket'] });
```

## What we saw

Socket.IO 4.8.4, `@socket.io/redis-adapter` 8.3.0, node-redis 6.4.0 and
Redis 8.4.0, 20 December 2026. Two servers, A and B. Server A emitted to a
room every 100 ms; client 1 was connected to A and client 2 to B, both in
the room.

| Setup                                            | Client on A | Client on B                    |
| ------------------------------------------------ | ----------- | ------------------------------ |
| No adapter                                       | 39 of 39    | 0                              |
| Redis adapter                                    | 40 of 40    | 40 of 40                       |
| Redis adapter, `CLIENT KILL TYPE pubsub` mid-run | 78 of 78    | 78 of 78                       |
| Redis adapter, Redis stopped for about 3 s       | 98 of 98    | 62 of 98, events 57–92 missing |

Killing the subscriber connections logged `Socket closed unexpectedly` on
both servers; node-redis reconnected and nothing was lost. Stopping Redis
was different: each server logged 10 `ECONNREFUSED` errors, the client on A
got everything because the emit was local, and the client on B lost 36
events for good. Pub/sub doesn't replay.

Behind a round-robin proxy with no sticky sessions:

| Client transports               | Result                                                  |
| ------------------------------- | ------------------------------------------------------- |
| Default (polling, then upgrade) | Never connected: 15 `xhr post error` / transport errors |
| `['websocket']`                 | Connected, 40 of 40 events                              |

A polling request that lands on the wrong server gets
`HTTP 400 {"code":1,"message":"Session ID unknown"}`. The client retries and
keeps hitting the other server half the time, so it never gets through.

## Why clients miss events or can't connect

### 1. No adapter, or each server uses a different Redis

Every server must use the same adapter and the same Redis (and the same
key prefix). Check by emitting to a room from one server with a client on
another.

### 2. Polling without sticky sessions

Socket.IO starts with HTTP long-polling and upgrades to WebSocket. Each
polling request must reach the same server. Either turn on sticky sessions
at the load balancer, or set `transports: ['websocket']` on the client and
accept that clients that can't open a WebSocket won't connect.

### 3. Redis was unreachable for a moment

The pub/sub adapter drops events published while a server is disconnected
from Redis. If clients must not miss events, number them and resync on
reconnect, or use the Redis Streams adapter, which reads from a stream and
can catch up. See [connection state recovery](/articles/socket-io-connection-state-recovery).

### 4. Cross-origin cookies weren't sent

Sticky sessions based on a cookie need the browser to send it. For a
Socket.IO server on another origin, set `withCredentials: true` on the
client and allow credentials in the server's CORS settings.

## Which adapter

Checked 20 December 2026, against Socket.IO's adapter docs:

| Adapter                             | Carries events between servers | Connection state recovery |
| ----------------------------------- | ------------------------------ | ------------------------- |
| Redis (`@socket.io/redis-adapter`)  | Yes, Redis pub/sub             | No                        |
| Redis Streams                       | Yes, a Redis stream            | Yes                       |
| MongoDB                             | Yes                            | Yes, since 0.3.0          |
| Postgres                            | Yes, `LISTEN`/`NOTIFY`         | Work in progress          |
| Cluster (one machine, Node cluster) | Yes, IPC                       | Work in progress          |

## On Gregale

Enable WebSockets with `gregale app my-api --websocket-enabled`. On Hobby,
Pro and Scale an app can run 2, 5 or 20 instances, so a busy Socket.IO app
needs an adapter. Redis-compatible caches are in beta on those plans, and
pub/sub and streams work; a connection with a pub/sub subscription keeps
the cache running. Set `transports: ['websocket']` on clients, or turn on
session affinity (in beta) with `gregale app my-api --session-affinity`.
Affinity is best effort: after a deploy, restart or gateway restart the
client moves to another instance, so a polling session can still be lost
then; the WebSocket transport doesn't depend on it.

Related: [WebSocket connection failed](/articles/websocket-connection-failed),
[Socket.IO connection state recovery](/articles/socket-io-connection-state-recovery),
[WebSockets on scale-to-zero platforms](/articles/websockets-scale-to-zero-platforms-compared)
and [Redis-compatible caches that scale to zero](/articles/redis-compatible-cache-scale-to-zero).

Sources: Socket.IO's [Redis adapter](https://socket.io/docs/v4/redis-adapter/),
[using multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/) and
[adapter](https://socket.io/docs/v4/adapter/) docs, checked 20 December 2026. Behaviour reproduced locally with Socket.IO 4.8.4.
