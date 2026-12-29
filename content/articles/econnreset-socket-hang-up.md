**ECONNRESET means the other side closed the connection abruptly while your
program was still using it. In Node.js, `socket hang up` is the same error
code: the connection closed before a response arrived.** The usual causes are
reusing an idle keep-alive connection the server had just closed, a proxy
that timed out a slow request, and a server that crashed mid-request. Note
when it happens (after idle, at a fixed duration, under load): the timing
points at the cause.

```text
Error: read ECONNRESET                     # Node.js, reading from a socket
Error: socket hang up  (code: 'ECONNRESET')  # Node.js http client
ConnectionResetError: [Errno 104] Connection reset by peer   # Python
```

## When it happens tells you why

| Pattern                                         | Likely cause                                    |
| ----------------------------------------------- | ----------------------------------------------- |
| On the first request after a quiet period       | A reused keep-alive or pooled connection (1, 4) |
| After the same number of seconds every time     | A proxy or load balancer timeout (2)            |
| Together with a restart or crash in server logs | The server process died (3)                     |
| Only when your own code cancels or times out    | The client aborted the request (5)              |

## Common causes

### 1. A keep-alive connection the server already closed

HTTP clients keep connections open to reuse them. If the server closes an idle
connection at the moment the client sends a new request on it, the request
fails with a reset. It's a race, so it looks random. Make the side that
closes idle connections first the client: for a Node server behind a load
balancer, set `server.keepAliveTimeout` longer than the load balancer's idle
timeout. Retry idempotent requests (GET, PUT with the same body) once on
ECONNRESET.

### 2. A proxy or load balancer timeout

A request that runs longer than a proxy's timeout gets its connection closed
by the proxy. The client sees a reset or a hang-up at the same duration every
time, often 30 or 60 seconds. Raise the timeout or move the slow work into a
background job and return early.

### 3. The server process died mid-request

An out-of-memory kill, a crash or a deploy that stops the old process cuts
every open connection. Look for an exit or a kill in the server's logs at the
same time; for memory, see [exit code 137](/articles/exit-code-137-oomkilled).

### 4. Pooled database connections closed while idle

The database, a pooler, a NAT gateway or a firewall closes connections that
sit idle. The pool hands one out later and the first query fails with
ECONNRESET, or with node-postgres's "Connection terminated unexpectedly". Set
the pool's idle timeout below the server's (`idleTimeoutMillis` in
node-postgres), and handle the pool's `error` event: node-postgres emits idle
clients' errors there, and an unhandled one crashes the process.

### 5. The client gave up

Your own code cancelled the request, through `req.destroy()`, an
`AbortController` or a timeout option. Node reports the request it destroyed
as `socket hang up` unless you passed a reason.

## Find the cause

Log `err.code`, the target host, how long the request had been running, and
how long the connection had been idle. Then match the timing to the table
above. On the server side, look for restarts, kills and proxy timeouts at the
same timestamps.

## Running the app on Gregale

Requests to an app on Gregale don't end in a bare reset at a timeout. If your
app doesn't send response headers within the request budget, 30 seconds by
default and up to your plan's maximum, Gregale answers 503 with the code
`request_budget_exceeded`. See [per-route request timeouts](/articles/504-gateway-timeout#give-each-route-its-own-limit)
and the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it).

If an instance is killed for running out of memory, requests in flight on it
fail and Gregale starts a new one. `gregale debug status APP` lists recent
out-of-memory kills.

Connections your app opens itself behave differently on Gregale because of
scale to zero. A paused instance keeps its connections, but an instance
restored from a snapshot gets a copy of every connection that was open when
the snapshot was taken, and those copies are dead. Open database connections
lazily, from a pool that replaces a connection when it fails, rather than once
at startup. See [what breaks when an app scales to zero](/articles/what-breaks-when-app-scales-to-zero#reconnect-after-a-restore).

Related: [ECONNREFUSED](/articles/econnrefused) when the connection never
opens, the [502 guide](/articles/502-bad-gateway) for resets seen by a
proxy, and [ERR_CONNECTION_RESET](/articles/err-connection-reset) for the same
reset seen by a browser.

Sources: Node.js [common system errors](https://nodejs.org/api/errors.html)
and [HTTP documentation](https://nodejs.org/api/http.html), and the
node-postgres [Pool documentation](https://node-postgres.com/apis/pool),
checked on 8 December 2026.
