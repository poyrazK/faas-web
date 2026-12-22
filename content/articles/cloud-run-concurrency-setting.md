**Set Cloud Run's concurrency to the number of requests one instance can
work on before something inside it queues, usually your database pool size,
not the default of 80. In our test of one 1-vCPU instance with a pool of 10
connections, concurrency 10 served 480 requests a second at a p95 of 25 ms.
Concurrency 80 served no more, but its p95 was 183 ms because 70 requests
waited for a connection. Concurrency 1 cost 5.5 times as much compute per
request.**

| Concurrency cap | Requests/s | p50    | p95    | p99      | Wait for a DB connection | Compute per million requests |
| --------------- | ---------- | ------ | ------ | -------- | ------------------------ | ---------------------------- |
| 1               | 88         | 11 ms  | 12 ms  | 18 ms    | 0 ms                     | $0.29                        |
| 5               | 418        | 12 ms  | 14 ms  | 19 ms    | 0 ms                     | $0.06                        |
| 10              | 480        | 20 ms  | 25 ms  | 28 ms    | 0 ms                     | $0.05                        |
| 20              | 483        | 41 ms  | 43 ms  | 44 ms    | 7 ms                     | $0.05                        |
| 80 (default)    | 468        | 169 ms | 183 ms | 193 ms   | 128 ms                   | $0.05                        |
| 160             | 470        | 334 ms | 362 ms | 1,912 ms | 269 ms                   | $0.05                        |

## What we tested

On 21 December 2026 we ran one Node process as a stand-in for one 1-vCPU
instance. Each request used 2 ms of CPU and held one of 10 pool connections
for an 8 ms query. A cap on in-flight requests played the role of Cloud
Run's concurrency setting: over the cap, the instance answered 429 at once,
where Cloud Run would route the request to another instance. k6 kept as
many requests in flight as the cap for 15 seconds per run. We ran it on a
laptop, not on Cloud Run, so read the shape, not the exact milliseconds.

The compute column applies Cloud Run's request-based prices for 1 vCPU and
512 MiB ($0.000024 per vCPU-second and $0.0000025 per GiB-second) to the
measured throughput. Add $0.40 per million requests on top for every row.

At fixed arrival rates the same picture held. At 450 requests a second, a
cap of 10 kept p95 at 18 ms with 0.1% of requests sent elsewhere; a cap of
80 accepted everything with a p95 of 60 ms. At 540 a second, past what one
instance can do, the cap-10 instance turned away 10.8% and kept p50 at
24 ms, while the cap-80 instance still turned away 13.8% and its p50 rose
to 178 ms.

## Why the default isn't the answer

### Throughput stops at the CPU

This instance topped out near 480 requests a second because each one needs
2 ms of CPU. Above a cap of about 10, extra requests can only wait. Cloud
Run's own [concurrency
docs](https://cloud.google.com/run/docs/about-concurrency) say the same: if
CPU is already high, it may send fewer requests than the cap and start
instances instead.

### The queue moves inside your app

A cap higher than your connection pool doesn't make the database faster. At
80, 70 requests at a time sat in the pool's queue for an average of
128 ms. Latency grows with the cap while throughput stays flat, and the
autoscaler sees a busy instance rather than a full one.

### Raising the pool moves the problem to Postgres

Cloud Run starts up to 100 instances per revision by default. At 10
connections each, that is 1,000 possible connections against a database
whose default `max_connections` is 100. Size the three together:

```text
max instances × pool size per instance ≤ database connection limit − headroom
concurrency per instance ≈ pool size (for request handlers that query once)
```

### Concurrency 1 pays for idle CPU

At 1, the instance spent most of each request waiting on the query, so it
served 88 requests a second instead of 480 and each request carried 5.5
times as much billed compute. Use it only for code that can't handle
parallel requests.

## Verify it

```bash
gcloud run services update api --concurrency 10 --max-instances 8
# then, with your own load tool, hold a fixed arrival rate and compare
# p95 at the current and new settings before keeping the change
```

Watch the request latency and container instance count metrics during the
test: if instances rise while CPU stays low, the cap is below what your
code can handle; if latency rises while instances don't, it is above.

## On Gregale

On Gregale (we run it), a `concurrent_requests` target in `gregale.yaml`
sets how many in-flight requests one instance should carry (80 in the
default policy), and `--max-concurrency` caps how many instances run at
once, which bounds instances × pool size against your database. With
`--concurrency-overflow queue`, requests that arrive while every instance
is at its limit wait at the gateway, up to `--max-queue-depth` and
`--max-queue-wait`, rather than inside your connection pool.

Related: [Cloud Run timeout limits](/articles/cloud-run-timeout-limit),
[Cloud Run's maximum request size](/articles/cloud-run-max-request-size),
[k6 vs Locust](/articles/k6-vs-locust) for load tests,
[App Engine or Cloud Run for a Python app](/articles/app-engine-vs-cloud-run-python) and
[API gateway or load balancer under a slow dependency](/articles/api-gateway-vs-load-balancer).

Sources: Cloud Run concurrency, maximum instances, CPU and pricing
documentation, checked 21 December 2026; the load test described above.
