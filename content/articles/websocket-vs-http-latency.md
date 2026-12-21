**A WebSocket isn't faster than HTTP for a request and its reply when both
use a connection that's already open. In our test, both took one round trip:
43.4 ms p50 over WebSocket and 44.1 ms over a reused HTTPS connection, at a
simulated 40 ms round trip. The difference is in what happens without an
open connection, and in who can send first. A new HTTPS connection cost
89.5 ms. Reconnecting a WebSocket and sending one message cost 131.1 ms.
Only the WebSocket lets the server push without being asked.**

## What we saw

Node 26.5 for the server and the client, `ws` 8.23.4 on the server, undici
7 for HTTPS, TLS 1.3 with a P-256 certificate, a 204-byte JSON reply. A
local proxy added 20 ms to every packet in each direction, a 40 ms round
trip. 200 samples each, 20 December 2026:

| Pattern                               | p50 at 40 ms RTT | p95 at 40 ms RTT | p50, no added delay | Round trips |
| ------------------------------------- | ---------------- | ---------------- | ------------------- | ----------- |
| HTTPS on a reused connection          | 44.1 ms          | 46.1 ms          | 4.1 ms              | 1           |
| WebSocket on an open socket           | 43.4 ms          | 44.7 ms          | 3.3 ms              | 1           |
| HTTPS on a new connection             | 89.5 ms          | 95.0 ms          | 10.1 ms             | 2           |
| WebSocket reconnect only              | 91.6 ms          | 94.9 ms          | 10.2 ms             | 2           |
| WebSocket reconnect, then one message | 131.1 ms         | 134.5 ms         | 13.5 ms             | 3           |

Our proxy delayed data, not the TCP handshake, so the "new connection"
rows are missing one round trip a real network adds. Over a real 40 ms
path, expect about 130 ms for a new HTTPS request and about 170 ms for a
WebSocket reconnect plus a message. That's a calculation, not a
measurement.

## Why the numbers line up this way

### Warm, both are one round trip

A request on a reused HTTPS connection and a message on an open WebSocket
both cost one trip there and back. With no added delay, the WebSocket was
about 0.8 ms faster at p50, the cost of HTTP headers and parsing. At any
real distance that is noise next to the round trip.

### Cold, the WebSocket pays one more

A new HTTPS request needs TLS and then the request. A WebSocket needs TLS,
then the HTTP upgrade, then the message. If your client opens a socket for
one exchange and closes it, it is slower than plain HTTPS.

### Who sends first is the real difference

With HTTP, the server can only answer. An update the server has, such as a
new chat message or a price change, waits for the client's next poll: on
average half the polling interval, plus half a round trip for the reply.
Over an open WebSocket it arrives after half a round trip, about 20 ms on
our path. Calculated for the same 40 ms round trip:

| How the client learns of an update | Average delay | Worst case |
| ---------------------------------- | ------------- | ---------- |
| WebSocket or SSE push              | 20 ms         | 20 ms      |
| Long polling                       | 20 ms         | 60 ms      |
| Poll every 1 s                     | 520 ms        | 1,020 ms   |
| Poll every 5 s                     | 2,520 ms      | 5,020 ms   |

Long polling's worst case is an update that lands while the client is
sending its next request. Polling faster closes the gap but multiplies
requests: a 1 s poll from 1,000 idle clients is 86.4 million requests a
day that mostly return nothing.

## Choosing

| Interaction                                                         | Use                               |
| ------------------------------------------------------------------- | --------------------------------- |
| Client asks, server answers, a few times a minute                   | HTTPS with keep-alive             |
| Server pushes updates the client didn't ask for                     | WebSocket, or SSE if one-way      |
| Many small client messages a second, such as a cursor or game input | WebSocket                         |
| Mobile clients that drop off networks often                         | HTTPS, or a WebSocket with resume |

HTTP wins more often than it looks. It works through every proxy and cache,
retries cleanly, and needs no reconnect logic. Before you move a
request-response API to WebSockets for speed, check that your HTTP client
actually reuses connections. Most of the gap people measure is a new TLS
handshake per request.

## Reproduce it

Run a server with an HTTPS route and a WebSocket endpoint on the same port.
Put a proxy in front that delays each chunk by half your target round trip.
Then time 200 requests per pattern with the same payload, keeping the
connection open for the warm rows and creating a new agent or socket for
the cold rows. Report p50 and p95, not the mean: a single slow handshake
moves the mean.

## On Gregale

On Gregale (we run it), an app can terminate WebSockets itself with
`gregale app <slug> --websocket-enabled`, and the open socket keeps the
instance running. For
sockets that sit idle most of the time, [managed
realtime](/articles/websockets-sse-scale-to-zero), in beta on paid plans,
holds the client connections at the edge while the app stays parked, and
wakes it when a client sends. Either way a reconnect costs the handshakes
in the table above, so clients should resume an existing session rather
than reconnecting for each message.

Related: [WebSocket vs SSE vs polling for chat](/articles/websocket-vs-sse-vs-polling-chat),
[WebSocket connection failed](/articles/websocket-connection-failed) and
[Socket.IO connection state recovery](/articles/socket-io-connection-state-recovery).

Sources: measurements on one machine with the versions above, 20 December 2026.
