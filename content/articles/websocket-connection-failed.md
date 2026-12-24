**`WebSocket connection to 'wss://…' failed` means the socket never opened.**
Your JavaScript only gets close code `1006`, but Chrome's console gives the
reason after the word `failed`. Find that text in the list below. The most
common one, `Unexpected response code: 200`, means a proxy such as nginx didn't
pass the upgrade request on. If you only use the app, try another network and
turn off your VPN and ad blocker.

## Read the reason in the console

We made each of these fail in Chrome 159 on December 24, 2026. The page's
own code saw only an empty error and, nearly always, close code `1006`.

**The server answered, but refused the upgrade:**

- **`Unexpected response code: 200`:** a proxy removed the upgrade headers.
  [Fix the proxy](#1-the-proxy-doesnt-pass-the-upgrade).
- **`Unexpected response code: 404`:** wrong path, or no WebSocket server there.
  [Check the path](#2-wrong-path-or-no-websocket-server).
- **`Unexpected response code: 400`:** a Socket.IO session on another server, or
  missing headers. [Socket.IO](#3-socketio-on-several-servers).
- **`Unexpected response code: 403`:** the server refused the page's origin.
  [Origin and login](#4-the-server-refuses-the-origin-or-login).
- **`HTTP Authentication failed; no valid credentials available`:** the server
  answered `401`. [Origin and login](#4-the-server-refuses-the-origin-or-login).
- **`Unexpected response code: 502`** (or `503`, `504`): the proxy can't reach
  your app. Start the app, or correct the address in the proxy.
- **`Unexpected response code: 301`:** the server redirects, and browsers don't
  follow that for WebSockets. Use the final URL, with `wss://`.
- **`'Sec-WebSocket-Protocol' header …`:** client and server disagree on the
  subprotocol. Send one that the server supports, or none.

**The connection failed before that:**

- **`net::ERR_CONNECTION_REFUSED`:** nothing listens on that port. See
  [ECONNREFUSED](/articles/econnrefused).
- **`net::ERR_NAME_NOT_RESOLVED`:** the hostname is wrong. See
  [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved).
- **`net::ERR_SSL_PROTOCOL_ERROR`:** `wss://` to a port without TLS. Use `ws://`
  locally, or the TLS port.
- **`net::ERR_CERT_AUTHORITY_INVALID`:** the certificate isn't trusted. See
  [how to fix it](/articles/err-cert-authority-invalid).
- **`Connection closed before receiving a handshake response`:** the server
  crashed or cut the connection. Read its log.
- **`WebSocket opening handshake timed out`:** the server accepted and never
  answered, for 4 minutes. See [stuck on connecting](#6-it-stays-on-connecting).

**The browser stopped it:**

- **`Mixed Content: … insecure WebSocket endpoint`:** a `ws://` URL on an
  `https://` page. [Use wss](#5-a-ws-url-on-an-https-page).
- **`violates the following Content Security Policy directive`:** add
  `wss://your-host` to the page's `connect-src`.

If it did open first, the console says nothing. Go to
[it opens, then closes](#it-opens-then-closes).

In Firefox and Safari, open the network panel, filter by `WS` and read the
status of the request. `101` means the connection worked.

## Test it without the browser

This sends the same handshake from a terminal:

```sh
curl --http1.1 -i -N \
  -H "Connection: Upgrade" -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  https://example.com/ws
```

The first line should be `HTTP/1.1 101 Switching Protocols`. Run it twice: once
against your public address, and once on the server against the app itself, such
as `http://127.0.0.1:8000/ws`. **If the app answers 101 and the public address
doesn't, the proxy between them is the cause.**

## Causes and fixes

### 1. The proxy doesn't pass the upgrade

`Upgrade` and `Connection` are headers for one hop, so a proxy removes them
unless you say otherwise. Your app then sees a normal page request and answers
`200` or `404`. In nginx:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    location /ws {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;   # the default since nginx 1.29.7
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
    }
}
```

The `map` goes in the `http` block. We tested nginx 1.31 without the two
`proxy_set_header` lines: still `200`, so a newer nginx doesn't fix this for
you.

### 2. Wrong path, or no WebSocket server

Check the path, including a prefix that the proxy adds or removes. For
Socket.IO it's `/socket.io/`. Some hosts and serverless functions can't hold a
WebSocket at all, and answer with a normal page.

### 3. Socket.IO on several servers

Socket.IO starts with ordinary requests and upgrades later. With several
instances behind a load balancer, those requests reach different ones, which
answer `400` with `Session ID unknown`. Turn on sticky sessions, or skip that
phase with `transports: ['websocket']`. With the second option, clients on
networks that block WebSockets have no fallback.

### 4. The server refuses the origin or login

Browsers send the page's `Origin` with the request, and many servers accept only
origins on their own list. CORS headers change nothing here. Add your site's
exact origin to the server's list, such as `https://app.example.com`. For
logins, check that the cookie is valid for the socket's host. Tokens in a URL
end up in logs, so send a short-lived one in the first message instead.

### 5. A ws:// URL on an HTTPS page

Chrome blocks it before it sends anything and throws a `SecurityError`. The one
exception we found is your own computer: `ws://127.0.0.1` worked from an
`https://` page. Build the URL from the page:

```js
const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
const socket = new WebSocket(`${scheme}://${location.host}/ws`);
```

### 6. It stays on "connecting"

No error and no `open` means the server took the connection and never answered,
or an earlier attempt is still stuck. Chrome gave up after 4 minutes. A browser opens WebSockets to one address
one at a time: in our test, a second socket to a healthy path waited behind a
stuck one. Close a socket that hasn't opened after about 10 seconds, then retry.

## It opens, then closes

Log the code, because it tells you who closed it:

```js
socket.addEventListener('close', (e) => console.log(e.code, e.reason, e.wasClean));
```

| Code   | Meaning                                   | What to do                                         |
| ------ | ----------------------------------------- | -------------------------------------------------- |
| `1000` | Closed normally                           | Nothing                                            |
| `1001` | The server is stopping, or the tab closed | Reconnect                                          |
| `1006` | Cut without a goodbye                     | An idle timeout, a crash or the network. See below |
| `1008` | The server's rules were broken            | Read `e.reason`: often a login or a rate limit     |
| `1009` | A message was too big                     | Send less, or raise the server's limit             |
| `1011` | An error in the server                    | Read the server's log                              |
| `1012` | The server is restarting                  | Reconnect after a short random wait                |

**The same time every time**, such as 60 seconds, is an idle timeout. nginx
closes a quiet socket after 60 seconds. With the limit set to 3 seconds, our
quiet socket closed with `1006` after 3.2 seconds, and one whose server sent a
ping each second stayed open. Send a small message more often than the shortest
limit, and always reconnect:

```js
function connect() {
  const socket = new WebSocket(url);
  const heartbeat = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send('{"type":"ping"}');
  }, 30_000);
  socket.addEventListener('close', () => {
    clearInterval(heartbeat);
    setTimeout(connect, 1_000 + Math.random() * 4_000);
  });
}
```

Every deploy also replaces the process that holds the sockets, so all clients
reconnect at once. The random wait spreads them out.

### Idle limits on hosting platforms

Checked on December 18, 2026.

| Platform         | What closes a WebSocket                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Heroku           | 55 seconds with no data in either direction (logged as `H15` or `H28`)                    |
| Google Cloud Run | The service's request timeout: 5 minutes by default, at most 60 minutes                   |
| Railway          | No idle or duration limit for WebSockets; deploys and network issues still drop them      |
| Fly.io           | Fly Proxy doesn't close idle WebSockets; restarts, autostop and deploys do                |
| Cloudflare proxy | A period with no data in either direction; Enterprise accounts can ask for a custom value |
| nginx            | `proxy_read_timeout`, 60 seconds by default                                               |
| Gregale          | About 100 seconds with no frames; up to 24 hours while it carries traffic                 |

## If you only use the app

A message such as "Your network might be blocking WebSockets" usually means a
filter between you and the site.

1. Try your phone's hotspot. If it works there, your network blocks it: ask its
   administrator to allow WebSockets to that site on port 443.
2. Turn off the VPN, proxy and ad blocker, then reload.
3. In your antivirus, turn off HTTPS or web scanning for one test.
4. If it fails on every network, the site has the problem. Tell its owner what
   the console says.

## Serving WebSockets on Gregale

On Gregale (we make it), your app serves WebSockets after you turn them on:

```sh
gregale app my-api --websocket-enabled
```

- **Send a heartbeat at least every 60 seconds.** The public edge closes a
  socket with no frames for about 100 seconds.
- **An open socket keeps the app running and billed.** For long, quiet
  connections, [managed realtime](/docs/realtime) (beta) holds the client's
  socket while the app sleeps.
- **Calls between your own services** keep upgrades too. A target app without
  WebSockets turned on answers `501`. See [networking](/docs/networking).

Related: [WebSockets and SSE with scale to zero](/articles/websockets-sse-scale-to-zero),
[keep FastAPI WebSockets working across redeploys](/articles/fastapi-websocket-reconnect-after-redeploy),
[which platforms keep WebSockets open while scaled to zero](/articles/websockets-scale-to-zero-platforms-compared).

Sources, checked on December 24, 2026 unless noted:
[RFC 6455](https://www.rfc-editor.org/rfc/rfc6455), MDN on
[close codes](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code),
nginx on [WebSocket proxying](https://nginx.org/en/docs/http/websocket.html) and
[`proxy_http_version`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_http_version),
and Socket.IO on [multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/).
Platform limits, checked on December 18:
[Heroku](https://devcenter.heroku.com/articles/http-routing),
[Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets),
[Railway](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Fly.io](https://fly.io/learn/websockets-workers-cron/) and
[Cloudflare](https://developers.cloudflare.com/network/websockets/). We didn't
test Firefox, Safari or Socket.IO for this page.
