**Use a load balancer to spread traffic across healthy copies of your
service, and an API gateway when you need per-client rules in front of it:
API keys, quotas, JWT checks and request validation. Either one needs a
per-route concurrency limit for slow dependencies. In our test, a slow
reports endpoint dragged a fast orders endpoint from a 7 ms p95 to 30-second
timeouts; a gateway timeout alone didn't help, and a limit of 3 concurrent
reports kept orders at an 8 ms p95.**

| Slow dependency test, 200 orders/s + 20 reports/s | Orders served  | Orders p95     | Reports served           |
| ------------------------------------------------- | -------------- | -------------- | ------------------------ |
| Healthy backend                                   | 4,001 of 4,001 | 7 ms           | 401 of 401               |
| Reports slow, no protection                       | 1,184 of 2,394 | 30 s (timeout) | 120 of 255               |
| Reports slow, 1 s gateway timeout on `/reports`   | 790 of 2,360   | 30 s (timeout) | 0 of 401                 |
| Reports slow, at most 3 in flight on `/reports`   | 4,001 of 4,001 | 8 ms           | 21 of 401 (rest got 429) |
| Reports slow, at most 6 in flight                 | 4,000 of 4,000 | 7 ms           | 42 of 400                |
| Reports slow, limit 3 and a 1 s timeout           | 4,000 of 4,000 | 99 ms          | 0 of 400                 |

## What we tested

On 21 December 2026 we put nginx in front of a Node backend with one shared
pool of 10 database connections. `/orders` held a connection for 5 ms.
`/reports` held one for 50 ms when healthy and 3 seconds when we made it
slow. k6 sent 200 orders and 20 reports a second for 20 seconds, with a
30-second client timeout. "Served" means a 2xx response; in the unprotected
runs k6 also dropped up to 1,751 scheduled requests because every virtual
user was stuck waiting.

## Why the timeout made it worse

A gateway timeout ends the client's wait, not the backend's work. After
nginx gave up on a report at 1 second, the backend still held its pool
connection for the full 3 seconds, and the next report arrived to take
another. Orders queued behind them. Limiting `/reports` to a few requests in
flight at the gateway capped how many connections it could ever hold, so
orders always found one free.

Adding the 1-second timeout to the limit freed the gateway's slot early
while the backend was still busy, so more reports got in and orders' p95
rose to 99 ms. Set route timeouts above the slow path's real duration, or
cancel the backend work when the client goes away.

## Where each job belongs

| Job                          | Load balancer                                                                                                                                 | API gateway                                  | Your service              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------- |
| Health checks and failover   | Yes                                                                                                                                           | Usually delegates to a load balancer         | Expose a real `/healthz`  |
| TLS                          | Yes                                                                                                                                           | Yes                                          | No                        |
| Browser login                | AWS ALB can [run OIDC or Cognito login](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/listener-authenticate-users.html) | Possible, but built for tokens               | Sessions                  |
| API keys, per-client quotas  | No                                                                                                                                            | Yes (API Gateway REST APIs have usage plans) | Business rules            |
| JWT validation               | No                                                                                                                                            | Yes                                          | Authorization decisions   |
| Retries                      | Only for failed connections                                                                                                                   | Only for idempotent calls                    | With idempotency keys     |
| Per-route concurrency limits | nginx, Envoy and HAProxy yes; AWS ALB no                                                                                                      | Rate limits; not always concurrency          | Bulkheads, separate pools |
| Metrics per route            | Status and latency                                                                                                                            | Status, latency, per client                  | Business outcomes         |

AWS's own guide [suggests REST
APIs](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html)
when you need API keys, per-client throttling, request validation or WAF,
and HTTP APIs when you don't. HTTP APIs time out integrations at 30 seconds.

## What it costs at three traffic levels

At AWS us-east-1 list prices, an Application Load Balancer for a small API
(2 requests a second) costs $23.96 a month with its two public IPv4
addresses, and an HTTP API $5.26. At 50 requests a second it is $32.13
against $131.40, and at 500 a second $107.82 against $1,212.60. The
break-even is around 24 million requests a month; [the cost
page](/articles/api-gateway-vs-alb-cost) shows the calculation.

## Verify it

```nginx
# nginx: cap a slow route so it can't take every backend connection
limit_conn_zone $server_name zone=reports:1m;
limit_conn_status 429;
server {
  server_name api;               # the zone key must not be empty
  location /reports { limit_conn reports 3; proxy_pass http://app; }
}
```

Then make the route slow in staging and watch the other routes' p95.

## On Gregale

On Gregale (we run it), edge rules give every app the gateway jobs from the
table above: a `throttle` rule is a token bucket per route, IP, country, API
key or consumer ID, a `validate` rule checks requests against JSON Schema,
and both answer at the edge without waking the app, on every plan. JWT and
IP rules start on Hobby. Per-route concurrency inside the app is still
yours.

Related: [502 Bad Gateway](/articles/502-bad-gateway),
[API Gateway or ALB by cost](/articles/api-gateway-vs-alb-cost) and
[Cloud Run's concurrency setting under load](/articles/cloud-run-concurrency-setting).

Sources: Amazon API Gateway pricing, HTTP and REST API comparison and
quotas; Elastic Load Balancing pricing and ALB authentication
documentation, checked 21 December 2026; the load test described above.
