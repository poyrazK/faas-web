**In Go, `context deadline exceeded` means the clock ran out before the
operation finished.** Check how much time was left when the call started.
Then find the step that used it. A database query can time out before the
database even sees it.

| What you observe                                     | Where to look first       | What to check                                                                          |
| ---------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| The call fails almost immediately                    | Parent context            | Log `time.Until(deadline)` before each attempt. Earlier work may have used the budget. |
| A DNS lookup starts but never finishes in time       | Name resolution           | Check the hostname and resolver from the app’s environment.                            |
| Dialing starts but the connection never opens        | Network                   | Verify the destination, port and route from the caller.                                |
| `WaitCount` and `WaitDuration` climb together        | Database pool             | Look for long transactions or unclosed rows holding connections.                       |
| The request was written but no response byte arrived | Upstream service or proxy | Match the request ID to the server logs and check queue and handler times.             |

For HTTP, [trace the slow step](#find-the-slow-step) with `httptrace`. For SQL,
compare `db.Stats()` before and after the slowdown. Its counters cover the
whole pool, so increases point to contention across requests.

Tools written in Go, including kubectl, Docker, Helm and Terraform, can print
the same message when one of their operations times out.

## The forms it takes

| Message                                                                                                      | Where the deadline came from                                            |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `Get "https://api.example.com/": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` | `http.Client.Timeout` ran out before the response headers arrived       |
| `Get "https://api.example.com/": context deadline exceeded`                                                  | The request context, possibly inherited from the caller                 |
| `rpc error: code = DeadlineExceeded desc = context deadline exceeded`                                        | A gRPC call's deadline                                                  |
| `context deadline exceeded` from `database/sql` or a driver                                                  | The query, or the wait for a free pool connection, outlived the context |

Test for it with `errors.Is(err, context.DeadlineExceeded)`. `context canceled`
is a different error: something called `cancel()` first, often because the
client of your HTTP handler closed the connection.

## Common causes

### 1. The other side is slow

An API, a query or another service takes longer than the deadline allows. Log
how long each call took next to the error. If calls regularly finish just under
the limit, the deadline is reasonable and the dependency needs work: an index,
a cache, or smaller pages of results.

### 2. The connection never opens

A firewall that silently drops packets, a wrong address or a blocked port make
the dial hang until the deadline, so a network problem surfaces as this error
instead of "connection refused". Test the address from the same machine:

```sh
nc -vz -w 5 db.example.com 5432
```

### 3. Waiting for a pooled connection

`database/sql` makes a query wait for a free connection once
`SetMaxOpenConns` is reached, and that wait counts against the context. Rows
that are never closed and long transactions keep connections busy. Growing
`WaitCount` and `WaitDuration` in `db.Stats()` point here.

### 4. One context shared by too much work

A context created once with a timeout, at startup or for a whole batch, keeps
counting across every call that reuses it, so later calls fail immediately.
Retries inside the same context get less time on each attempt. Derive a
deadline for each call from the request's context:

```go
ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
defer cancel()
rows, err := db.QueryContext(ctx, query, id)
```

### 5. The deadline is shorter than the first call needs

A one-second timeout can cover a warm call and still fail the first one, which
also pays for DNS, the TLS handshake, or a cold start of the service being
called. Measure the first call, not only the average.

> **On Gregale:** when the service being called has scaled to zero, service
> wake-ahead shortens that first call. As soon as one service in a project
> starts waking, Gregale starts the services it usually calls. In a production
> test on 17 December 2026, a call to a parked back-end service took 31–61 ms
> with wake-ahead and 227–405 ms without it. See [waking chained services together](/articles/chained-cold-starts-wake-services-together).

## Find the slow step

Suppose a handler has 2 seconds and spends 1.8 seconds on SQL. Even if you
give the next HTTP request a 5-second timeout, a request that inherits the
handler's context has at most 200 ms left. Log the remaining time and attach
the trace before sending `req`.

```go
start := time.Now()
if deadline, ok := req.Context().Deadline(); ok {
	log.Println("context time left", time.Until(deadline))
}
trace := &httptrace.ClientTrace{
	DNSStart: func(httptrace.DNSStartInfo) {
		log.Println("DNS start", time.Since(start))
	},
	DNSDone: func(info httptrace.DNSDoneInfo) {
		log.Println("DNS done", time.Since(start), info.Err)
	},
	ConnectStart: func(_, _ string) {
		log.Println("dial start", time.Since(start))
	},
	ConnectDone: func(_, _ string, err error) {
		log.Println("dial done", time.Since(start), err)
	},
	TLSHandshakeDone: func(_ tls.ConnectionState, err error) {
		log.Println("TLS done", time.Since(start), err)
	},
	GotConn: func(info httptrace.GotConnInfo) {
		log.Println("connection ready", time.Since(start), "reused", info.Reused)
	},
	WroteRequest: func(info httptrace.WroteRequestInfo) {
		log.Println("write done", time.Since(start), info.Err)
	},
	GotFirstResponseByte: func() {
		log.Println("first byte", time.Since(start))
	},
}
req = req.WithContext(httptrace.WithClientTrace(req.Context(), trace))
```

Read these timestamps as elapsed time since `start`. If the write succeeded
at 12 ms and the first byte arrived at 190 ms, 178 ms passed between those
events. If `reused` is true, the client used an existing connection and
can skip DNS, dialing and TLS. The [Go SQL pool statistics](https://pkg.go.dev/database/sql#DBStats)
cover waits that happen outside this HTTP trace.

## Running the app on Gregale

- **Calls between services can include a wake.** A call to a parked Gregale
  service waits while it is restored, then is forwarded. Set client timeouts
  above the wake time plus the handler's own time, or declare a `timeout_ms`
  for the dependency in `x-gregale-service-reliability`; it covers routing, a
  cold wake and forwarding. See how [internal services](/docs/internal-services)
  route calls and [how to allow time for a wake](/docs/internal-services-deadlines-retries#leave-room-for-a-wake).
- **Blocked outbound connections are dropped**, so a Go client waits until its
  deadline. That covers private address ranges, port 25 and ports the app
  hasn't opened. `gregale app APP_ID network blocked --since 24h` lists each
  attempt with the setting that would allow it; Pro and Scale apps can open
  more ports with `gregale app egress-ports add <port>`.
- **Your handler has a request budget:** it must start its response within 30
  seconds by default, or up to the plan's maximum (1 minute on Hobby, 5 on
  Pro, 15 on Scale) with `gregale app APP --request-timeout SECONDS`. Past it,
  the caller gets 503 `request_budget_exceeded`. Keep the handler's own
  deadlines inside that budget so the app can answer with its own error.

Related: [connect ETIMEDOUT](/articles/etimedout), the
[504 Gateway Timeout guide](/articles/504-gateway-timeout), and
[how Gregale reports a 503](/articles/503-service-unavailable#how-gregale-reports-it).

Sources: Go's [`context` package](https://pkg.go.dev/context),
[`net/http` client](https://github.com/golang/go/blob/master/src/net/http/client.go)
and [`net/http/httptrace`](https://pkg.go.dev/net/http/httptrace), checked on
9 December 2026. Both `Get` messages above were reproduced with Go the same
day.
