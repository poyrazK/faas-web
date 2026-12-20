**Socket.IO's connection state recovery restores a client's id, rooms and
missed events after a short disconnect, but only if the server still has
the session.** That rules out the Redis pub/sub adapter, which can't store
packets, and any server process that was replaced without saving its
sessions first. Check `socket.recovered` on every connection and keep a
resync path for when it is `false`.

```js
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-streams-adapter';
import { createClient } from 'redis';

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

const io = new Server(httpServer, {
  adapter: createAdapter(redis), // stores sessions and packets in a stream
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000,
    skipMiddlewares: true,
  },
});

io.on('connection', (socket) => {
  if (!socket.recovered) {
    socket.join('orders'); // a new session: set it up from scratch
  }
});

// Save sessions before the process exits, so another one can restore them
process.on('SIGTERM', () => io.close(() => process.exit(0)));
```

On the client, ask for what you missed when recovery didn't happen:

```js
socket.on('connect', () => {
  if (!socket.recovered) socket.emit('resync', { since: lastSeq });
});
```

## What we saw

Socket.IO 4.8.4 on Node, 20 December 2026. The server sent a numbered
event to room `orders` every 100 ms. The client used the WebSocket
transport and reconnected after a fixed delay. We dropped the connection by
closing the client's engine, or replaced the server process.

| Adapter and event                                           | Recovered               | Socket id | Events missed             |
| ----------------------------------------------------------- | ----------------------- | --------- | ------------------------- |
| In-memory, 1 s network drop                                 | yes                     | same      | 0                         |
| In-memory, `maxDisconnectionDuration: 2000`, 4 s drop       | no                      | new       | 41                        |
| In-memory, server process replaced                          | no                      | new       | 10 (21 with `io.close()`) |
| Redis adapter 8.3.0 (pub/sub), 1 s drop                     | no                      | new       | 10, no warning            |
| Redis Streams adapter 0.3.1, 1 s drop                       | yes                     | same      | 0                         |
| Streams adapter, process replaced, default `SIGTERM`        | no                      | new       | 20                        |
| Streams adapter, process replaced, `SIGTERM` → `io.close()` | yes, in the new process | same      | 0                         |

In every case where recovery failed, the client's resync request filled
the gap from the last number it had seen.

The last two rows are the deploy case. Node's default `SIGTERM` handling
exits without disconnecting anyone, so the server never saved the
sessions. Closing the server first saved them to the Redis stream, and the
new process restored the same socket id, its rooms and every event the
client missed.

## Why recovery didn't happen

### 1. The adapter can't store packets

The Redis pub/sub adapter forwards events between servers and keeps
nothing, so it can't restore missed packets. Socket.IO's docs list which
adapters support recovery. Enabling recovery with an unsupported adapter
logs nothing; `socket.recovered` is just always `false`.

### 2. The disconnect was longer than `maxDisconnectionDuration`

The default in the docs' example is 2 minutes. A laptop that slept for an
hour starts a new session, so the resync path is not optional.

### 3. The process holding the sessions went away

With the in-memory adapter, sessions live in one process. A deploy, a crash
or a scale-in loses them. With a store-backed adapter, they survive only if
the process closes its sockets before it exits.

### 4. The client reconnected to a different server with polling

The HTTP long-polling transport needs every request of a session to reach
the same server. See
[Socket.IO with the Redis adapter on several nodes](/articles/socket-io-redis-adapter-multiple-nodes).

## Adapters that support recovery

Checked 20 December 2026, against Socket.IO's connection state recovery
docs:

| Adapter                            | Recovery         |
| ---------------------------------- | ---------------- |
| In-memory (default)                | Yes, one process |
| Redis (`@socket.io/redis-adapter`) | No               |
| Redis Streams                      | Yes              |
| MongoDB                            | Yes, since 0.3.0 |
| Postgres                           | Work in progress |
| Cluster                            | Work in progress |

## On Gregale

Enable WebSockets with `gregale app my-api --websocket-enabled`. A deploy
replaces instances, so with the in-memory adapter every client starts a new
session. Use the Redis Streams adapter with a Redis-compatible cache (in
beta on Hobby, Pro and Scale; streams work), and close the server on
`SIGTERM`: Gregale sends it and waits for the plan's grace period (15, 30,
60 or 120 seconds on Free, Hobby, Pro and Scale) before it stops the
instance. The cache has no disk persistence, so a cache crash also forces
a resync. The public edge closes a WebSocket with no frames for about 100
seconds; Socket.IO's default ping every 25 seconds keeps it open.

Related: [WebSocket connection failed](/articles/websocket-connection-failed),
[FastAPI WebSocket reconnect after a redeploy](/articles/fastapi-websocket-reconnect-after-redeploy),
[WebSockets on scale-to-zero platforms](/articles/websockets-scale-to-zero-platforms-compared)
and [Socket.IO with the Redis adapter on several nodes](/articles/socket-io-redis-adapter-multiple-nodes).

Sources: Socket.IO's [connection state recovery](https://socket.io/docs/v4/connection-state-recovery)
and [Redis Streams adapter](https://socket.io/docs/v4/redis-streams-adapter/)
docs, checked 20 December 2026. Behaviour reproduced locally with Socket.IO
4.8.4, `@socket.io/redis-adapter` 8.3.0, `@socket.io/redis-streams-adapter`
0.3.1 and Redis 8.4.0.
