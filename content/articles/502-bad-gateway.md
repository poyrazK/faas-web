**A 502 Bad Gateway means a server in front of your app, such as a proxy, a
load balancer or a CDN, tried to get a response from your app and got a
broken one or none at all.** The app refused the connection, closed it
mid-request, crashed, or sent something the proxy couldn't read. Unlike a
504, the proxy usually didn't wait long: something failed outright. To fix
it, find which hop returned the 502, read that hop's error log, and fix the
connection between it and your app.

The HTTP standard, RFC 9110, defines 502 as a gateway or proxy that
"received an invalid response from an inbound server".

## 502 vs 503 vs 504

| Status                                                           | What happened                               | Typical cause                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| **502 Bad Gateway**                                              | The proxy got no valid response             | The app isn't listening, crashed, closed the connection, or sent a malformed response |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The server can't take the request right now | Overload, maintenance, no healthy backend, or a rate limit                            |
| **[504 Gateway Timeout](/articles/504-gateway-timeout)**         | The proxy waited and gave up                | The app took longer than the proxy's time limit                                       |

## Common causes

### 1. Nothing is listening where the proxy connects

The app crashed, hasn't started yet, or listens on a different port or
address than the proxy expects. A classic one in containers: the app binds to
`127.0.0.1`, which only accepts connections from inside its own container,
so the proxy outside can't reach it. Listen on `0.0.0.0` and on the port the
platform gives you, usually in the `PORT` environment variable.

These 502s are instant, and they happen on every request until the app is
back.

> **On Gregale:** an app that has scaled to zero doesn't answer 502 while it
> starts. A request that arrives while the app is parked waits for the wake and
> gets the app's own response, and a browser opening a page sees a short waking
> page if the wake takes more than 1.5 seconds. See [what browsers see while an app wakes](/docs/scale-to-zero-wake-page).

### 2. The app dies in the middle of a request

The process is killed while handling a request, so the proxy's connection
closes with no response. Look for out-of-memory kills, an uncaught exception
that crashes the process, or a worker killed by its own timeout. They tend to
come in bursts, on the same heavy endpoints.

> **On Gregale:** on paid plans, a 502 your app returns opens its own issue, separate from
> your 500s, because the cause is usually a service it calls. See
> [error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues).

### 3. Keep-alive connections closed under the proxy

This is the most common cause of **intermittent** 502s. The proxy keeps
connections to your app open and reuses them. If your app server closes an
idle connection at the moment the proxy sends a new request on it, the
request fails with a 502. AWS lists exactly this for its Application Load
Balancer: the target's "keep-alive duration … is shorter than the idle
timeout value".

The fix is to make the app keep idle connections open **longer** than the
proxy does. The ALB's idle timeout defaults to 60 seconds, so set your app's
keep-alive above that:

```js
// Node.js
server.keepAliveTimeout = 65_000;
```

```sh
# Gunicorn
gunicorn app:app --keep-alive 65
```

### 4. A response the proxy can't read

Headers that are too large, invalid header values, or a body that doesn't
match its `Content-Length`. The AWS ALB rejects response headers over 32 KB.
nginx logs "upstream sent too big header" when a response's headers don't
fit `proxy_buffer_size`, which is common with large cookies or long
redirect URLs.

### 5. TLS between the proxy and the app

When the proxy connects to your app over HTTPS, an expired or self-signed
certificate or a failed handshake ends in a 502. Cloudflare reports these as
525 and 526 instead.

### 6. Requests cut off by a deploy

During a deploy, an old instance stops while it still has requests in flight.
The ALB lists this as the deregistration delay expiring with a request still
open. Handle `SIGTERM` by refusing new connections and finishing the requests
you already have, and give the platform's drain period enough time.

## Find the cause

1. **Find the hop.** The error page usually says who sent it: Cloudflare's
   shows a Ray ID, and nginx's default page says nginx.
2. **Read that hop's error log.** The proxy knows why it gave up. On nginx,
   the reason is in `error.log`:

   | nginx error log says                                                                 | What it means                                                                   |
   | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
   | `connect() failed (111: Connection refused) while connecting to upstream`            | Nothing listens on that address and port                                        |
   | `upstream prematurely closed connection while reading response header from upstream` | The app closed the connection before answering: crash, kill, or keep-alive race |
   | `upstream sent too big header while reading response header from upstream`           | Response headers bigger than `proxy_buffer_size`                                |
   | `no live upstreams while connecting to upstream`                                     | Every server in the upstream group is marked down                               |

3. **Check the app's logs at the same moment** for crashes,
   [out-of-memory kills](/articles/exit-code-137-oomkilled) and restarts.
4. **Call the app directly**, skipping the proxy, from the proxy's host or
   network: `curl -v http://10.0.0.5:8080/health`. If that fails too, the
   problem is the app; if it works, look at the proxy's configuration.

## 502s on common platforms

| Where                             | What a 502 means there                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **nginx**                         | The reason is in `error.log`; see the table above                                                                                                                                                                                                                                                                                                                                                 |
| **Cloudflare**                    | Cloudflare couldn't reach your server, or your server itself returned 502. More specific failures get their own codes: [520](/articles/cloudflare-error-520) empty or unexpected response, [521](/articles/cloudflare-error-521) connection refused, [522](/articles/cloudflare-error-522) connection timed out, 523 origin unreachable, 525 TLS handshake failed, 526 invalid origin certificate |
| **AWS Application Load Balancer** | Connection reset or refused by the target, target closed it with a request outstanding, malformed response, headers over 32 KB, deregistration delay expired, Lambda target errors, or a TLS handshake failure                                                                                                                                                                                    |
| **Vercel**                        | `NO_RESPONSE_FROM_FUNCTION`: the function finished without returning a response                                                                                                                                                                                                                                                                                                                   |
| **Heroku**                        | Its router uses 503 instead: H10 when the app crashed, H13 when the connection closed without a response                                                                                                                                                                                                                                                                                          |
| **Gregale**                       | Gregale uses 503 instead, with the code `bad_gateway` or `app_unavailable`; see below                                                                                                                                                                                                                                                                                                             |

Cloudflare also replaces the body of any 502 or 504 your own app returns with
its own error page, so a JSON error from your API reaches clients as an HTML
page. If clients need your error body, return 503 for temporary failures:
Cloudflare passes 500 and 503 bodies through.

## How Gregale reports it

When Gregale can't complete a connection to your app, it answers 503 with the
code `bad_gateway`, or `app_unavailable` when it can't reach the selected
instance, in the body and in the `X-Faas-Error-Code` header. Using 503 keeps
the body and request ID intact through Cloudflare. Automation should key on
the code, not on the status: see [Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-502-bad-gateway),
the [AWS Application Load Balancer troubleshooting guide](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html),
[Cloudflare's 5xx error pages](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/),
[Vercel's error reference](https://vercel.com/docs/errors/NO_RESPONSE_FROM_FUNCTION)
and [Heroku's error codes](https://devcenter.heroku.com/articles/error-codes),
checked on 8 December 2026.

If a slow route is behind the 502s, [API gateway or load balancer under a slow dependency](/articles/api-gateway-vs-load-balancer) tests where to put a per-route limit.
