**`context deadline exceeded` is the message of Go's `context.DeadlineExceeded`
error: the deadline attached to a piece of work passed before the work
finished.** The deadline came from `context.WithTimeout`,
`context.WithDeadline`, an `http.Client` `Timeout`, or a library that sets one
for you. The error only says that time ran out, not which step was slow. Find
the step that used the time (name lookup, connecting, waiting for a database
connection, or waiting for the response), then fix that step or give the
deadline room for it.

Tools written in Go, such as kubectl, Docker, Helm and Terraform, print the
same text for the same reason: one of their network calls ran out of time.

## The forms it takes

| Message                                                                                                      | Where the deadline came from                                            |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `Get "https://api.example.com/": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` | `http.Client.Timeout` ran out before the response headers arrived       |
| `Get "https://api.example.com/": context deadline exceeded`                                                  | The request's context, from `http.NewRequestWithContext`                |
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

## Find the slow step

`net/http/httptrace` reports when each phase of a request finished:

```go
start := time.Now()
trace := &httptrace.ClientTrace{
	DNSDone:              func(httptrace.DNSDoneInfo) { log.Println("dns", time.Since(start)) },
	ConnectDone:          func(_, _ string, err error) { log.Println("connect", time.Since(start), err) },
	TLSHandshakeDone:     func(tls.ConnectionState, error) { log.Println("tls", time.Since(start)) },
	GotFirstResponseByte: func() { log.Println("first byte", time.Since(start)) },
}
req = req.WithContext(httptrace.WithClientTrace(req.Context(), trace))
```

If the log stops before `connect`, the problem is the name lookup or the
network. If it connects and never reaches `first byte`, the server is slow.
`ctx.Deadline()` tells you how much time the context had left when the call
started.

## Running the app on Gregale

- **Calls between services can include a wake.** A call to a parked Gregale
  service waits while it is restored, then is forwarded. Set client timeouts
  above the wake time plus the handler's own time, or declare a `timeout_ms`
  for the dependency in `x-gregale-service-reliability`; it covers routing, a
  cold wake and forwarding. See [internal services](/docs/internal-services).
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
