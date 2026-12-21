**`WebSocket connection to 'wss://…' failed` means the browser's upgrade
request didn't get a `101 Switching Protocols` back, or the connection broke
before it opened.** Browsers don't say why, on purpose, so the error event is
empty and the close code is `1006`. The reason is in the network panel and on
the server side. Open the browser's network panel, filter by `WS`, and look
at the status of the failed request:

| Status of the upgrade request | What it means                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `101`, then the socket closes | The handshake worked and something closed it later: an idle timeout, a deploy, the server |
| `200` with an HTML page       | A proxy dropped the `Upgrade` header and the app answered a normal request                |
| `404`                         | Wrong path, or the WebSocket server isn't mounted on this host                            |
| `400`                         | The server rejected the handshake: Socket.IO session, origin check or missing headers     |
| `401` or `403`                | Auth or origin rejected: a cookie or token didn't arrive                                  |
| `502`, `503` or `504`         | The proxy couldn't reach the WebSocket server                                             |
| No request at all             | The browser blocked it before sending: a `ws://` URL on an `https://` page                |

Node 26's built-in `WebSocket` behaved the same way on 18 December 2026. A
server answered the upgrade with an ordinary `200` page, as one does when a
proxy strips the `Upgrade` header. The client got an error event with no
message and then `close code 1006 ""`.

## Common causes

### 1. A `ws://` URL on an HTTPS page

A page served over HTTPS may only open `wss://` sockets. Chrome blocks the
other kind before sending anything and logs a mixed-content error. Build the
URL from the page's own protocol:

```javascript
const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
const socket = new WebSocket(`${scheme}://${location.host}/ws`);
```

### 2. A proxy doesn't forward the upgrade

`Upgrade` and `Connection` are hop-by-hop headers. A reverse proxy drops them
unless it's told to pass them, so the app sees a normal `GET` and answers
`200` or `404`. In nginx:

```nginx
location /ws {
    proxy_pass http://app:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 3600s;
}
```

`proxy_read_timeout` defaults to 60 seconds, so without it nginx closes a
quiet socket after a minute.

### 3. The connection sits idle and a timeout closes it

Load balancers and proxies close connections that carry no data. The socket
opens, works, and closes after a fixed quiet period, often 55, 60 or 100
seconds. Send a ping or a small application heartbeat more often than the
shortest timeout in the path, and reconnect when the socket closes:

```javascript
function connect() {
  const socket = new WebSocket(url);
  const heartbeat = setInterval(() => socket.send('{"type":"ping"}'), 30_000);
  socket.addEventListener('close', () => {
    clearInterval(heartbeat);
    setTimeout(connect, 1_000 + Math.random() * 4_000);
  });
}
```

### 4. A deploy or restart

Every deploy replaces the process that holds the sockets, so every client
disconnects at once. That's expected. Clients need a reconnect with jitter,
like the one above, and the server needs to tolerate the reconnect burst.
Keep per-connection state somewhere the next process can read.

### 5. Socket.IO across several instances

Socket.IO starts with HTTP long-polling and upgrades later. With more than one
instance behind a load balancer, the polling requests land on different
instances, which answer `400` with `Session ID unknown`. Enable sticky
sessions, or connect with `transports: ['websocket']` to skip polling. Use an
adapter, such as Redis, so instances share broadcasts.

### 6. The server checks the origin or auth

Browsers send an `Origin` header with the upgrade, and many servers reject
unknown origins with `403`. CORS headers have no effect on WebSockets; the
server's own origin list decides. Cookies are sent only if they're valid for
the socket's host. Tokens in a query string end up in logs, so prefer a
short-lived token sent in the first message.

## Idle and duration limits on hosting platforms

Checked 18 December 2026.

| Platform         | What closes a WebSocket                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Heroku           | 55 seconds with no data in either direction (logged as `H15` or `H28`)                    |
| Google Cloud Run | The service's request timeout: 5 minutes by default, at most 60 minutes                   |
| Railway          | No idle or duration limit for WebSockets; deploys and network issues still drop them      |
| Fly.io           | Fly Proxy doesn't close idle WebSockets; restarts, autostop and deploys do                |
| Cloudflare proxy | A period with no data in either direction; Enterprise accounts can ask for a custom value |
| nginx            | `proxy_read_timeout`, 60 seconds by default                                               |
| Gregale          | About 100 seconds with no frames; up to 24 hours while it carries traffic                 |

## Serving WebSockets on Gregale

- **Turn on upgrades for the app.** Your app handles WebSockets once they're
  enabled:

  ```sh
  gregale app my-api --websocket-enabled
  ```

- **Heartbeat at least every 60 seconds.** The public edge closes a socket
  that carries no frames for about 100 seconds. A socket that carries traffic
  stays open for up to 24 hours. Reconnect when it closes.
- **An open socket keeps the app running.** It counts as an in-flight request,
  so the instance doesn't park while any socket is open, and the app is
  billed for that time. For long connections with sparse messages, managed
  realtime (beta) holds the client's socket while the app is parked and calls
  your app only when a message arrives. See [Networking](/docs/networking)
  and [managed realtime](/docs/realtime).
- **Calls between your own services** keep WebSocket upgrades too. A target
  app without WebSockets enabled answers them with `501`.

Related: [WebSockets and SSE with scale to zero](/articles/websockets-sse-scale-to-zero),
[keep FastAPI WebSockets working across redeploys](/articles/fastapi-websocket-reconnect-after-redeploy),
and [which platforms keep WebSockets open while scaled to zero](/articles/websockets-scale-to-zero-platforms-compared).

Sources: MDN's [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
and [`CloseEvent.code`](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code),
nginx's [WebSocket proxying](https://nginx.org/en/docs/http/websocket.html),
Socket.IO's [multiple nodes guide](https://socket.io/docs/v4/using-multiple-nodes/),
[Heroku HTTP routing](https://devcenter.heroku.com/articles/http-routing),
[Cloud Run WebSockets](https://docs.cloud.google.com/run/docs/triggering/websockets),
[Railway specs and limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Fly.io on WebSockets](https://fly.io/learn/websockets-workers-cron/) and
[Cloudflare WebSockets](https://developers.cloudflare.com/network/websockets/),
checked 18 December 2026. The empty error and `1006` close were reproduced
with Node 26 the same day.
