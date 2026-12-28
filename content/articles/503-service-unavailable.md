**A 503 Service Unavailable means the server can't handle the request right
now, but expects to later.** The HTTP standard, RFC 9110, gives two reasons:
"temporary overload or scheduled maintenance". In practice a 503 also comes
from a proxy or load balancer with no healthy app behind it (Envoy's
[no healthy upstream](/articles/no-healthy-upstream)), from a rate
limiter, and from platforms that use 503 for most of their own errors. To fix
it, find which layer sent the 503 and why it had nothing to serve with; to
handle it as a client, wait and retry.

A server may add a `Retry-After` header to a 503 saying how long the outage
is expected to last. Clients should respect it.

## 503 vs 502 vs 504 vs 429

| Status                                                       | What happened                              | Retry?                                           |
| ------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------ |
| **503 Service Unavailable**                                  | The server is temporarily unable to serve  | Yes, after `Retry-After` or with backoff         |
| **[502 Bad Gateway](/articles/502-bad-gateway)**             | A proxy got no valid response from the app | Usually, once or twice; repeated 502s need a fix |
| **[504 Gateway Timeout](/articles/504-gateway-timeout)**     | A proxy waited for the app and gave up     | Only if the request is safe to repeat            |
| **[429 Too Many Requests](/articles/429-too-many-requests)** | This client sent too many requests         | Yes, after `Retry-After`                         |

## Common causes

### 1. No healthy app behind the proxy

The load balancer or proxy has nowhere to send the request: every instance
failed its health check, none has started yet, or none is registered. The AWS
Application Load Balancer returns 503 when a target group has "no registered
targets" or all of them are unused. A Kubernetes Service whose pods aren't
ready ends the same way at the ingress.

Check the health check first. A check that calls the database or another
service can mark every instance unhealthy at once when that dependency has a
blip, taking the whole app offline. Keep the health check cheap, and give a
slow-starting app enough startup time before checks count.

### 2. Overload or a capacity limit

The app or the platform is at its limit: every worker is busy, a request
queue is full, or the service has reached its maximum number of instances.
Google Cloud Run, for example, returns 503 when a service has "probably
reached its maximum container instance limit", and can return one when an
instance runs out of memory.

Raise the limit if the traffic is real, make the slow requests faster, and
move long work to a background job so it doesn't hold workers.

### 3. A rate limiter that answers 503

nginx's `limit_req` and `limit_conn` reject excess requests with **503 by
default**, which looks like an outage to clients and monitoring. Change it to
429 so clients know they should slow down:

```nginx
limit_req_status 429;
limit_conn_status 429;
```

### 4. Maintenance mode

A planned 503 is the correct answer during maintenance. Send it with
`Retry-After` and keep it short. Google treats 5xx responses as temporary: its
crawlers slow down, and already indexed pages stay in the index unless the
errors persist, when they are eventually dropped. A maintenance page served
with status 200 risks getting indexed in place of your content.

```nginx
location / {
    add_header Retry-After 600 always;
    return 503;
}
```

### 5. The platform's own errors

Some platforms send most of their own failures as 503. Heroku's router
returns 503 for all of these, with the code in the router log:

| Heroku code | Meaning                            |
| ----------- | ---------------------------------- |
| H10         | App crashed                        |
| H12         | Request timeout (30 seconds)       |
| H13         | Connection closed without response |
| H14         | No web dynos running               |
| H20         | App boot timeout                   |

## Find the cause

1. **Read the response.** A `Retry-After` header, an error code in the body
   or a platform header names the layer and often the reason. On Heroku the
   router log line carries `code=H12` and the like.
2. **Check instance health** in the load balancer or platform console: how
   many instances are healthy, and since when.
3. **Check capacity:** instance count against its maximum, CPU and memory,
   queue length and worker usage at the time of the errors.
4. **Check recent changes.** A deploy whose new instances never pass their
   health check, a lower instance limit, or a new rate limit rule are the
   usual suspects.

## Retry a 503 correctly

A 503 says "later", so retrying is right, but every client retrying at once
keeps the service down. Honor `Retry-After`, back off exponentially with
jitter, cap the number of attempts, and only retry requests that are safe to
repeat or carry an idempotency key:

```js
async function fetchWithRetry(url, init = {}, attempts = 4) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.status !== 503 || attempt === attempts - 1) return res;
    const header = Number(res.headers.get('retry-after'));
    const backoff = Math.min(30, 2 ** attempt) * (0.5 + Math.random() / 2);
    const seconds = Number.isFinite(header) && header > 0 ? header : backoff;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
}
```

You can also cause a 503 on purpose, in a copy of your app, and check that
nothing is saved by mistake: [see what your app does when another service
fails](/articles/test-app-when-dependency-fails).

## How Gregale reports it

Gregale sends its own failures as 503, each with a stable code in the body
and in the `X-Faas-Error-Code` header, so automation can tell them apart:

| Code                      | Meaning                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `request_budget_exceeded` | The request ran past its time budget, 30 seconds by default, before the app sent headers |
| `bad_gateway`             | Gregale couldn't complete a connection to the app                                        |
| `app_unavailable`         | The gateway couldn't reach the selected app instance                                     |
| `app_health_unavailable`  | The app's last wake didn't leave a live instance                                         |

Gregale uses 503 rather than 502 or 504 because Cloudflare replaces 502 and
504 bodies with its own page, while 503 bodies pass through with the code and
request ID. A request to a parked app normally isn't a 503: Gregale holds it
while the app wakes and answers it then. See [Gregale's error reference](/docs/errors) for
every code, and [per-route request timeouts](/articles/504-gateway-timeout#give-each-route-its-own-limit)
to change the budget for one route.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable),
the [AWS Application Load Balancer troubleshooting guide](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html),
[Cloud Run troubleshooting](https://docs.cloud.google.com/run/docs/troubleshooting),
the nginx [limit_req](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
and [limit_conn](https://nginx.org/en/docs/http/ngx_http_limit_conn_module.html)
modules, Google's [HTTP status codes and network errors](https://developers.google.com/search/docs/crawling-indexing/http-network-errors)
and [Heroku's error codes](https://devcenter.heroku.com/articles/error-codes),
checked on 8 December 2026.
