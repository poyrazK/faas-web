**For a chat product where people send a few messages and then sit idle,
use SSE to receive and plain POSTs to send, or a WebSocket if the client
already has reconnect code. Both cost under 2 KB per idle user per hour.
The difference is recovery: SSE reconnected by itself and replayed what it
missed through `Last-Event-ID`, while a WebSocket with no reconnect code
lost every message after a dropped connection. Skip short polling: it
added a second of delay and 100 times the idle traffic.**

```js
// Server-Sent Events: the browser reconnects and sends Last-Event-ID
res.writeHead(200, { 'content-type': 'text/event-stream' });
res.write('retry: 2000\n\n');
for (const m of history.after(req.headers['last-event-id'])) {
  res.write(`id: ${m.id}\ndata: ${JSON.stringify(m)}\n\n`);
}
```

```js
// WebSocket: reconnect yourself and ask for what you missed
function connect() {
  const ws = new WebSocket(`${url}?after=${lastId}`);
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    lastId = m.id;
    show(m);
  };
  ws.onclose = () => setTimeout(connect, 1000); // add jitter in production
}
```

## What we saw

A Node 26.5 server (`http` and `ws` 8.23.4) with Node clients using the
built-in `WebSocket`, `EventSource` and `fetch`, over loopback, on 20
December 2026. A sender posted 20 messages, 300 ms apart. After the tenth,
the server destroyed every open connection, as a proxy restart or a deploy
would.

| Transport                          | Received | Delay p50 | Worst delay | Recovery                                |
| ---------------------------------- | -------- | --------- | ----------- | --------------------------------------- |
| WebSocket, no reconnect code       | 10/20    | 2.8 ms    | —           | None: everything after the drop lost    |
| WebSocket, app reconnect after 1 s | 20/20    | 2.5 ms    | 1.0 s       | Reconnected with `?after=` and replayed |
| SSE (`retry: 2000`)                | 20/20    | 3.6 ms    | 2.0 s       | Browser API reconnected and replayed    |
| Long polling (25 s hold)           | 20/20    | 2.8 ms    | 12.7 ms     | Next request picked up                  |
| Short polling every 2 s            | 20/20    | 1.1 s     | 2.0 s       | Next poll picked up                     |

The WebSocket API has no reconnect. When the connection closed, the client
simply stopped receiving. SSE's `EventSource` reconnected after the
`retry` interval and sent the last id it had seen, so the server could
replay the gap; the 2-second worst case is that interval. In Node 26,
`EventSource` needed the `--experimental-eventsource` flag; browsers have
it built in.

Then we measured an idle user for 120 seconds, counting the bytes the
application layer sent and received (headers and frames, without TLS and
TCP overhead):

| Transport               | Idle traffic                              | Per idle user per hour |
| ----------------------- | ----------------------------------------- | ---------------------- |
| WebSocket, ping 30 s    | Upgrade once, then about 8 bytes per ping | ~960 B                 |
| SSE, comment every 15 s | Headers once, then 6 bytes per heartbeat  | ~1.4 KB                |
| Long polling, 25 s      | About 180 bytes per request cycle         | ~26 KB                 |
| Short polling, 5 s      | About 180 bytes per poll                  | ~128 KB                |

Browsers send much larger headers than our Node clients (cookies, user
agent), which multiplies the polling numbers and barely changes the other
two.

## Why chat messages go missing

### 1. Every connection eventually drops

Deploys, proxies, phones switching networks and laptops sleeping all close
connections. Each message needs an id, and the client must ask for what
came after the last id it saw.

### 2. The server needs history to replay

Reconnect alone isn't enough: the server has to keep recent messages per
conversation, in the database or a bounded buffer, and answer "after id
X".

### 3. Heartbeats keep middleboxes from closing quiet connections

Proxies close connections that carry nothing for a while. A WebSocket ping
or an SSE comment line every 15–30 seconds keeps the connection open for
very few bytes.

## Choosing a transport

Checked 20 December 2026, against the [WHATWG server-sent events
spec](https://html.spec.whatwg.org/multipage/server-sent-events.html) and
[RFC 6455](https://www.rfc-editor.org/rfc/rfc6455):

| Need                                     | Transport                  |
| ---------------------------------------- | -------------------------- |
| Receive messages, send occasionally      | SSE plus POST              |
| Typing indicators, frequent client sends | WebSocket                  |
| Clients behind proxies that buffer       | Long polling as a fallback |
| Very few users, simplest code            | Long polling               |
| Binary data from the client              | WebSocket                  |

## On Gregale

When your app serves the WebSocket or SSE stream itself, Gregale counts the
open connection as an in-flight request, so the app stays running, and
billed, while any user is connected. The edge closes a WebSocket that
carries no frames for about 100 seconds, so ping at least every 60
seconds.

For a chat that is idle most of the time, [managed
realtime](/docs/realtime), in beta on every paid plan, holds the WebSocket
or SSE connection instead, and answers heartbeats without calling your app.
Messages that clients send arrive as `POST` callbacks that wake the app,
and the app publishes to a channel with the SDK, the API or `gregale
realtime publish`, then parks again after its idle timeout.

Related: [WebSockets and SSE with scale to zero](/articles/websockets-sse-scale-to-zero), [Socket.IO connection state recovery](/articles/socket-io-connection-state-recovery), [reconnecting a FastAPI WebSocket after a redeploy](/articles/fastapi-websocket-reconnect-after-redeploy), [why a WebSocket connection fails](/articles/websocket-connection-failed) and [Laravel Reverb in production](/articles/laravel-reverb-production-deploy).

Sources: the WHATWG spec and RFC linked above, and the [MDN EventSource
reference](https://developer.mozilla.org/en-US/docs/Web/API/EventSource),
checked 20 December 2026. Results reproduced locally with Node 26.5 and
`ws` 8.23.4.

We built one with WebSockets and measured it: [a live support chat that sleeps when it is quiet](/articles/build-live-support-chat-scale-to-zero).
