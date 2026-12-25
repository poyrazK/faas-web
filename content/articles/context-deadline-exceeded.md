**`context deadline exceeded` means a Go program stopped waiting: the time
limit on an operation ran out before the operation finished.** Docker, kubectl,
Helm, Prometheus, Terraform and Temporal are written in Go, so they all print
it, and the message rarely says what was slow. Find your tool in the table,
check that it can reach the server it was calling, and raise the timeout only
when the work really needs longer.

| Where you see it                                       | What ran out of time                                                                | Start with                                                                    |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `docker pull`, `docker login`                          | The Docker daemon's request to the registry                                         | [Call the registry from the daemon's machine](#docker-pull-and-docker-login)  |
| `helm install`, `helm upgrade`                         | `--timeout`, 5 minutes by default                                                   | [Find the pod or hook that isn't ready](#helm-and-kubectl)                    |
| Kubernetes "Readiness probe failed" events             | The probe's `timeoutSeconds`, 1 second by default                                   | [Time the health endpoint](#kubernetes-probes)                                |
| The Prometheus targets page                            | `scrape_timeout`, 10 seconds by default                                             | [Time the `/metrics` page](#prometheus-scrapes)                               |
| A Temporal client or worker                            | A gRPC request to the Temporal Service                                              | [Check the service's health](#temporal-and-other-grpc-clients)                |
| Your own Go service                                    | A `context.WithTimeout`, an `http.Client.Timeout`, or a deadline set by your caller | [Trace the slow step](#find-the-slow-step-in-go)                              |
| "failed to get load code assist response" in an editor | A request to Google's Code Assist backend                                           | [Check your network, then Google's side](#google-antigravity-and-code-assist) |

## Fix it in the tool that printed it

### docker pull and docker login

```text
Error response from daemon: Get "https://registry-1.docker.io/v2/": context deadline exceeded (Client.Timeout exceeded while awaiting headers)
```

The Docker daemon makes this request, not your shell. Call the registry from
the machine the daemon runs on:

```sh
curl -sS -m 10 -o /dev/null -w '%{http_code}\n' https://registry-1.docker.io/v2/
docker info | grep -i proxy
```

`401` is the healthy answer: the registry is reachable and wants a login. If
`curl` times out too, the problem is DNS, a firewall or a missing proxy. If
`curl` works and Docker doesn't, the usual reason is a proxy that only your
shell knows about. Set it for the daemon in `/etc/docker/daemon.json`, then
restart Docker:

```json
{
  "proxies": {
    "http-proxy": "http://proxy.example.com:3128",
    "https-proxy": "http://proxy.example.com:3128",
    "no-proxy": "127.0.0.0/8,.internal.example.com"
  }
}
```

### Helm and kubectl

Helm waits up to `--timeout`, 5 minutes by default, for hooks to finish and,
with `--wait`, for resources to become ready. The deadline is where Helm gave
up. The cause is a pod that never became ready or a hook job that never ended:

```sh
kubectl get pods -n my-namespace
kubectl get events -n my-namespace --sort-by=.lastTimestamp | tail -20
kubectl describe pod POD -n my-namespace
```

Fix what the events name, such as an image that can't be pulled or a failing
probe. If everything is healthy and only slow, for example a first pull of a
large image, give it longer: `helm upgrade my-app ./chart --install --wait --timeout 10m`.

When a plain `kubectl get` shows the error, `kubectl` can't reach the API
server. Run `kubectl cluster-info` and check the address, your VPN and the
firewall in between.

### Kubernetes probes

```text
Readiness probe failed: Get "http://10.0.3.7:8080/healthz": context deadline exceeded (Client.Timeout exceeded while awaiting headers)
```

The app didn't answer within the probe's `timeoutSeconds`, which is 1 second
unless you set it. Time the endpoint from inside the cluster while it's under
load. A health check that queries a database is slow whenever the database is,
so keep the liveness check free of dependencies. A startup probe gives an app
that boots slowly its own allowance:

```yaml
startupProbe:
  httpGet: { path: /healthz, port: 8080 }
  periodSeconds: 5
  failureThreshold: 30 # up to 150 seconds to start
readinessProbe:
  httpGet: { path: /readyz, port: 8080 }
  timeoutSeconds: 3
```

Probes that fail only under load often point at a CPU limit that's too low:
the app is waiting for CPU time, not for the network.

### Prometheus scrapes

A target listed as down with this error took longer than `scrape_timeout`.
Time the page from the Prometheus machine:

```sh
curl -s -o /dev/null -m 30 -w '%{http_code} %{time_total}s %{size_download} bytes\n' http://TARGET:9100/metrics
```

A page that takes 12 seconds needs fewer metrics, or its own limit in that
job. The timeout can't be longer than the scrape interval, so raise both:

```yaml
scrape_configs:
  - job_name: slow-exporter
    scrape_interval: 60s
    scrape_timeout: 30s
    static_configs:
      - targets: ['exporter.internal:9100']
```

`scrape_duration_seconds` shows which targets are getting close to the limit
before they fail. A `curl` that also hangs is a network or firewall problem,
and a longer timeout won't fix it.

### Temporal and other gRPC clients

In gRPC the message reads `rpc error: code = DeadlineExceeded desc = context
deadline exceeded`. For a self-hosted Temporal Service, check its health first:

```sh
temporal operator cluster health --address 127.0.0.1:7233
```

Temporal's own checklist then covers the clocks on both machines, the server
name and certificates in the client's settings, and the service's
`resource_exhausted` metrics.

A deadline error doesn't prove that nothing happened. gRPC's definition says
the code can be returned even when the operation completed, so make a call
safe to repeat before you retry it.

### Google Antigravity and Code Assist

`failed to get load code assist response: context deadline exceeded` comes
from the editor or its command-line tool, not from your code. After sign-in,
it asks Google's Code Assist backend, under `googleapis.com`, what your
account can use, and that request timed out. Check that your VPN, proxy or
firewall allows `*.googleapis.com`, and try another network. If it fails
everywhere, look on
[Google's developer forum](https://discuss.ai.google.dev/), where people have
[reported the same request failing](https://discuss.ai.google.dev/t/bug-macos-27-0-antigravity-2-19-1-desktop-ide-and-cli-fail-with-loadcodeassist-eof-after-successful-authentication/187290)
after a sign-in that worked.

## The forms it takes in Go

| Message                                                                                                      | Where the deadline came from                                            |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `Get "https://api.example.com/": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` | `http.Client.Timeout` ran out before the response headers arrived       |
| `Get "https://api.example.com/": context deadline exceeded`                                                  | The request context, possibly inherited from the caller                 |
| `rpc error: code = DeadlineExceeded desc = context deadline exceeded`                                        | A gRPC call's deadline                                                  |
| `context deadline exceeded` from `database/sql` or a driver                                                  | The query, or the wait for a free pool connection, outlived the context |

Test for it with `errors.Is(err, context.DeadlineExceeded)`. In our test it
matched both HTTP forms, and a timeout while the response body was being read. `context canceled` is a different error: something called
`cancel()` first, often because the client of your HTTP handler closed the
connection.

## Common causes in your own Go code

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

## Find the slow step in Go

What you see before the error tells you where to look:

| What you observe                                     | Where to look first       | What to check                                                                          |
| ---------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| The call fails almost immediately                    | Parent context            | Log `time.Until(deadline)` before each attempt. Earlier work may have used the budget. |
| A DNS lookup starts but never finishes in time       | Name resolution           | Check the hostname and resolver from the app’s environment.                            |
| Dialing starts but the connection never opens        | Network                   | Verify the destination, port and route from the caller.                                |
| `WaitCount` and `WaitDuration` climb together        | Database pool             | Look for long transactions or unclosed rows holding connections.                       |
| The request was written but no response byte arrived | Upstream service or proxy | Match the request ID to the server logs and check queue and handler times.             |

For HTTP, trace the slow step with `httptrace`. For SQL,
compare `db.Stats()` before and after the slowdown. Its counters cover the
whole pool, so increases point to contention across requests.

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

Sources: Docker's [daemon proxy settings](https://docs.docker.com/engine/daemon/proxy/),
[`helm upgrade`](https://helm.sh/docs/helm/helm_upgrade/),
Kubernetes' [probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/),
[Prometheus's configuration](https://prometheus.io/docs/prometheus/latest/configuration/configuration/),
Temporal's [deadline exceeded page](https://docs.temporal.io/troubleshooting/deadline-exceeded-error)
and [gRPC's status codes](https://github.com/googleapis/googleapis/blob/master/google/rpc/code.proto),
checked on 25 December 2026, and Go's [`context` package](https://pkg.go.dev/context),
[`net/http` client](https://github.com/golang/go/blob/master/src/net/http/client.go)
and [`net/http/httptrace`](https://pkg.go.dev/net/http/httptrace), checked on
9 December 2026. Both Go `Get` messages and the `errors.Is` results were
reproduced on 25 December 2026.
