**A 499 means the client closed the connection before the server answered.**
It isn't a standard HTTP status: nginx invented it for its logs, and no client
ever receives a 499, because by the time nginx records it the client is gone.
Usually something gave up waiting: a browser tab that navigated away, a
client or load balancer timeout, a health check with a short limit. To fix
499s, find who closed the connection and why, which is most often a response
that took longer than that client was willing to wait.

The time each client waited is the best clue. Log it, then count the 499s by
duration:

```sh
awk '$(NF-2)==499 {split($(NF-1),t,"="); printf "%.0f s\n", t[2]}' /var/log/nginx/access.log |
  sort | uniq -c | sort -rn | head
```

| What the count shows                          | What it means                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| Most of them at one value, such as 10 or 60 s | A timeout in a client, load balancer or CDN. That number is its setting |
| Spread over many values                       | People closing tabs and moving on. Usually normal                       |
| Almost all under a second                     | Search-as-you-type, prefetching or a health check with a short limit    |
| One endpoint makes up most of the list        | That endpoint is slow. Start there                                      |

The command expects the [`timed` log format](#4-a-slow-endpoint) below, which
adds the request time to each line.

nginx's source names it `NGX_HTTP_CLIENT_CLOSED_REQUEST`. It's a client-side
event, but a burst of 499s is often a server problem: slow responses make
clients give up.

## 499 vs 408 vs 504

| Status                        | Who gave up                                            | Who sees it            |
| ----------------------------- | ------------------------------------------------------ | ---------------------- |
| **499 Client Closed Request** | The client, before the server answered                 | Only the server's logs |
| **408 Request Timeout**       | The server, waiting for the client to send the request | The client             |
| **504 Gateway Timeout**       | A proxy, waiting for the app behind it                 | The client             |

When a proxy in front of nginx times out, both happen: the client gets the
proxy's 504 (or Cloudflare's 524), and nginx logs a 499, because the proxy is
nginx's client.

## Common causes

### 1. A timeout in front of nginx

A load balancer, CDN or another proxy closes its connection to nginx when its
own timeout runs out: Cloudflare after 125 seconds without a response, an AWS
Application Load Balancer after its idle timeout. If the 499s in your log all
have about the same request time, that number is the timeout of whatever sits
in front. See the [504 Gateway Timeout guide](/articles/504-gateway-timeout)
for each platform's limit.

### 2. A client-side timeout

HTTP clients give up on their own schedule: `fetch` with an `AbortController`,
an axios `timeout`, Python's `requests` with `timeout=`, a mobile app's
default. Health checks are a common source: a probe with a short timeout
against a slow endpoint logs a 499 every time it runs.

### 3. Users who leave

A user who closes the tab, clicks a link before the page loads, or types a new
search while the old one is running ends the request. Search-as-you-type and
prefetching produce many 499s that need no fixing.

### 4. A slow endpoint

When one endpoint takes long enough that clients routinely give up, the 499s
point at that endpoint. Add the request time to nginx's access log to see it:

```nginx
log_format timed '$remote_addr "$request" $status '
                 'rt=$request_time urt=$upstream_response_time';
access_log /var/log/nginx/access.log timed;
```

For a 499, `$request_time` is how long the client waited before it left,
and `$upstream_response_time` how long nginx had been waiting for the app.

## What each server and platform means by 499

| Where you see it                 | What it means there                                                                                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| nginx, ingress-nginx, OpenResty  | The client closed the connection first                                                                               |
| Cloudflare logs and analytics    | The visitor's side closed it before the request was complete. No 499 is sent to anyone                               |
| Traefik                          | The request was canceled by the client. Traefik writes "Client Closed Request"                                       |
| Kong and other gateways on nginx | Same as nginx, seen from the gateway: the API's caller gave up, not Kong                                             |
| Apigee                           | The caller left before the proxy's own timeouts, 57 seconds on the router and 55 on the message processor by default |
| Google Cloud and Vertex AI APIs  | `CANCELLED`: the call was canceled, typically by the caller. Here you can receive it, as an error from the API       |
| ASP.NET Core                     | `StatusCodes.Status499ClientClosedRequest`, a constant that apps set in their own logs                               |
| AWS Application Load Balancer    | It has its own number for this: 460                                                                                  |

### Cloudflare 499

A low, steady rate is normal. When it rises, compare the 499s with completed
requests to the same path and time window in Instant Logs or a Logpush export:

- **`OriginResponseDurationMs` is up:** the origin got slower, and visitors stop
  waiting. Fix the endpoint.
- **`CacheCacheStatus` moved from `hit` to `miss`:** the same pages now come
  from your origin. Check what changed in the cache rules.
- **`EdgeColoCode` shows one location:** compare its rate with other locations
  before you contact Cloudflare, and send them 10 to 20 Ray IDs.

If Cloudflare itself gives up waiting for your origin, the visitor gets a
[524](/articles/cloudflare-error-524), and the 499 is in your nginx log.

### Google Cloud and Vertex AI 499 CANCELLED

Google's API error codes map `CANCELLED` to HTTP 499. The usual reason is a
deadline in your own client or SDK that's shorter than the call takes, for
example a long model response read without streaming. Raise the client's timeout,
or stream the response so data arrives before the deadline.

## See it happen

We put nginx in front of an endpoint that takes 2.5 seconds and called it with
`curl -m 1`, which gives up after one second. We also put a second nginx in
front with a one-second `proxy_read_timeout`:

```text
"GET /slow HTTP/1.1" 499 rt=1.003 urt=1.003      curl gave up
"GET /slow HTTP/1.1" 499 rt=1.019 urt=1.019      the nginx in front gave up; its own client got a 504
"GET /keep HTTP/1.1" 200 rt=2.501 urt=2.501      same as the first, with proxy_ignore_client_abort on
```

The two 499 lines look the same, so the log can't tell you which client left.
Its address can: if it's your load balancer's, look at the load balancer's
timeout. The third line shows the side effect of `proxy_ignore_client_abort`: the
app finishes its work, and the 499 disappears from the log even though the
client is gone.

## What to do about it

- **Make the response faster**, or start sending it sooner: stream the
  response, or send headers early.
- **Move long work out of the request.** Answer `202 Accepted` with a job ID
  and let the client poll or receive a webhook. See
  [fixing an n8n Cloud webhook timeout](/articles/fix-n8n-cloud-webhook-timeout-524)
  for the pattern end to end.
- **Raise the timeout of whoever gives up**, if the work really needs that
  long.
- **Decide what happens to the work.** By default nginx closes the connection
  to the app when the client leaves. `proxy_ignore_client_abort on;` keeps it
  open so the app can finish. Apps can also notice the client left: in Go,
  `r.Context()` is canceled when the client's connection closes.
- **Make writes safe to repeat.** A 499 on a `POST` doesn't tell you whether the
  app saved anything, and the client will probably try again. Accept an
  [idempotency key](/articles/api-idempotency-key) on payments and orders.

nginx's error log records these as "client prematurely closed connection",
at the `info` level, so you only see them with `error_log ... info`.

Other proxies have their own code for the same event: an AWS Application Load
Balancer logs 460 when the client closed the connection before its idle
timeout ran out.

## 499s on Gregale

Gregale's gateway records a request the client abandoned before your app
answered as 499 in your app's request metrics, a client error. Without that,
it would count as a 200 with the whole wait as its latency, and make error
rates and latency look wrong. If the client leaves while your app is waking
from sleep, the wake keeps going, and the next request finds the app ready.

Gregale also has its own limit: a request that runs 30 seconds by default
without your app sending response headers gets 503 `request_budget_exceeded`,
so a client waiting longer than that gets an answer with a code rather than
giving up. You can change the limit per route; see
[per-route request timeouts](/articles/504-gateway-timeout#give-each-route-its-own-limit).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: nginx's [request header](https://github.com/nginx/nginx/blob/master/src/http/ngx_http_request.h)
and [upstream module](https://github.com/nginx/nginx/blob/master/src/http/ngx_http_upstream.c)
source, the nginx [proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_ignore_client_abort)
and [log module](https://nginx.org/en/docs/http/ngx_http_log_module.html)
documentation, the [AWS Application Load Balancer troubleshooting guide](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html),
Go's [net/http documentation](https://pkg.go.dev/net/http#Request.Context),
[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-408-request-timeout),
[Cloudflare's 499 page](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-499/),
Traefik's [proxy source](https://github.com/traefik/traefik/blob/master/pkg/proxy/httputil/proxy.go),
[Apigee's 499 playbook](https://docs.apigee.com/api-platform/troubleshoot/runtime/499-client-closed-connection),
Google's [status codes](https://github.com/googleapis/googleapis/blob/master/google/rpc/code.proto)
and [Vertex AI errors](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/api-errors),
and [ASP.NET Core's status codes](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.http.statuscodes.status499clientclosedrequest),
checked on 25 December 2026. The log lines are from our own test with nginx
1.31.11 the same day.
