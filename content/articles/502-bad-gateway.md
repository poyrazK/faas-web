**502 Bad Gateway means that a server in front of a website asked the site's own app for the
page and got a broken answer, or none.** If you are a visitor, it is not your fault and you
are not blocked: wait a minute and reload. If you run the site, the app is usually down, on
another port, or closing connections too early. The error log of the server in front, often
nginx, names the reason in one line.

| Your situation                                 | Go to                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| You are visiting a site                        | [What a visitor can do](#if-you-are-visiting-the-site)                  |
| Your site gives 502 on every request           | [The app isn't reachable](#1-nothing-answers-where-the-proxy-connects)  |
| 502 comes and goes, often only on form posts   | [Keep-alive timeouts](#3-the-app-closes-idle-connections-first)         |
| 502 on one page, or after sign-in              | [The response headers are too big](#4-the-response-headers-are-too-big) |
| 502 on heavy pages, in bursts                  | [The app dies during the request](#2-the-app-dies-during-the-request)   |
| 502 for a short time after each deploy         | [Requests cut off by a deploy](#6-a-deploy-cuts-off-requests)           |
| You have a log line and want to know the cause | [nginx log lines](#what-each-nginx-log-line-means)                      |

## If you are visiting the site

The problem is between the site's own servers. A 502 doesn't mean that you are blocked: a
block is normally a 403 or a 429 page.

1. **Wait a minute, then reload.** Many 502s last only while the site restarts.
2. **Don't send a payment or a form again** until you have checked for a confirmation email
   or an order. The first one may have gone through.
3. **Try mobile data, or turn off your VPN.** If the page opens there, a proxy on your own
   network causes it. This is rare.
4. **Try another page of the site.** If only one page fails, tell the owner which one.
5. **If it lasts for hours, only the owner can fix it.** On a phone it is the same: clearing
   the cache or installing the browser again doesn't help.

## Find the cause on your own site

**1. See how fast it fails.**

```sh
curl -s -o /dev/null -w '%{http_code} in %{time_total}s\n' https://example.com/
```

In our nginx test, an app that refused or dropped the connection gave a 502 in under 10
milliseconds. An app that never answered gave a
[504 Gateway Timeout](/articles/504-gateway-timeout), after the full time limit. So a fast
502 means a broken connection, not a slow app.

**2. Find who sent it.** The page often says so: nginx prints its name, and Cloudflare shows
a Ray ID. Read the error log of that server, not of the app.

**3. Call the app directly** from the same machine, without the server in front:

```sh
curl -v http://127.0.0.1:3000/
```

If this fails too, fix the app. If it works, fix the proxy settings.

### What each nginx log line means

These are the lines from our own test on nginx 1.31.11. All of them were 502s for the visitor.

- **`connect() failed (111: Connection refused)`**: nothing listens on that address and port.
  [Cause 1](#1-nothing-answers-where-the-proxy-connects).
- **`connect() to unix:/run/app.sock failed (2: No such file or directory)`**: the app didn't
  create its socket, or nginx looks in another place. With `(13: Permission denied)`, nginx
  isn't allowed to open it.
- **`upstream prematurely closed connection while reading response header`**: the app closed
  the connection before it answered. [Cause 2](#2-the-app-dies-during-the-request) if the
  app crashed, [cause 3](#3-the-app-closes-idle-connections-first) if it didn't.
- **`upstream sent too big header`**: [cause 4](#4-the-response-headers-are-too-big).
- **`SSL_do_handshake() failed (… wrong version number)`**: nginx speaks HTTPS and the app
  speaks HTTP. [Cause 5](#5-one-side-speaks-https-and-the-other-http).
- **`no live upstreams`**: every server in the group failed a moment ago, so nginx doesn't
  try any of them for 10 seconds by default. Look for the first error above it.
- **`could not be resolved`**: the name in `proxy_pass` has no address.
- **`upstream sent invalid header`**, or **`"Content-Length" and "Transfer-Encoding" headers
at the same time`**: the app sends broken HTTP. Look at code that writes headers by hand.

If there is a 502 in `access.log` and nothing in `error.log`, the app itself answered 502.
nginx only passed it on. Read the app's log.

## Causes and fixes

### 1. Nothing answers where the proxy connects

The app crashed, is still starting, or listens somewhere else. Check on the server:

```sh
ss -ltnp                 # what listens, and on which address
systemctl status my-app  # or: docker ps -a
```

- **Wrong port.** Hosts often pass the port in the `PORT` variable. Use it.
- **Only local, inside a container.** An app on `127.0.0.1` in a container can't be reached
  from outside it. Listen on `0.0.0.0`.
- **`localhost` is not always `127.0.0.1`.** We started a Node.js 26 server with
  `server.listen(3000, 'localhost')`. It listened only on the IPv6 address `::1`, so nginx
  with `proxy_pass http://127.0.0.1:3000` got "connection refused". Use the same number on
  both sides.

> **On Gregale** (we make it): an app that has scaled to zero doesn't answer 502 while it
> starts. The request waits for the app, and a browser sees a short waking page if that
> takes more than 1.5 seconds. See
> [what browsers see while an app wakes](/docs/scale-to-zero-wake-page).

### 2. The app dies during the request

The process stops while it works on a request, so the connection closes without an answer.
Look in the app's log at the same second for:

- **Out of memory.** The system kills the process, often with
  [exit code 137](/articles/exit-code-137-oomkilled).
- **An error that nobody caught** and that ends the whole process.
- **A worker time limit.** Gunicorn stops a worker that takes longer than 30 seconds by
  default. PHP-FPM has `request_terminate_timeout`.

### 3. The app closes idle connections first

This is the usual cause of 502s that come and go. The proxy keeps connections to the app
open and uses them again. If the app closes an idle one at the moment the proxy sends a
request on it, that request fails.

The app must keep idle connections **longer** than the proxy does. The defaults are often the
wrong way round:

| In front (keeps for)                                  | Your app (keeps for) |
| ----------------------------------------------------- | -------------------- |
| AWS Application Load Balancer: 60 seconds             | Node.js: 5 seconds   |
| nginx: 60 seconds, on by default since version 1.29.7 | Uvicorn: 5 seconds   |
| Caddy: 2 minutes                                      | Gunicorn: 2 seconds  |

**Only form posts fail? This is a strong sign.** We made an app that closes each connection
on its second request. nginx repeated a `GET` on a new connection by itself, and the visitor
saw a 200. A `POST` got a 502, because nginx doesn't repeat a request that could run twice.

```js
// Node.js
server.keepAliveTimeout = 65_000;
```

```sh
gunicorn app:app --worker-class gthread --keep-alive 65
uvicorn app:app --timeout-keep-alive 65
```

Gunicorn's default `sync` worker ignores `--keep-alive`, so choose another worker class.
Behind Caddy, use more than 120 seconds, or lower Caddy's `keepalive`.

**If you just upgraded nginx,** check this first. Older versions opened a new connection for
each request unless you changed it. Since 1.29.7, nginx keeps up to 32 per worker open.

### 4. The response headers are too big

nginx reads the headers into one buffer of 4 or 8 KB. Large cookies, long redirect addresses
and big sign-in tokens don't fit, so the 502 shows up after sign-in. In our test a
40 KB cookie gave a 502, and these lines fixed it:

```nginx
proxy_buffer_size 64k;
proxy_buffers 8 64k;
proxy_busy_buffers_size 64k;
```

Making the cookie smaller is better. An AWS Application Load Balancer refuses more than 32 KB
of response headers, and you can't raise that.

### 5. One side speaks HTTPS and the other HTTP

`proxy_pass https://…` to a plain HTTP port gives a 502, and so does `http://` to an HTTPS
port. Between two processes on one machine, plain HTTP is enough. If you need HTTPS to the
app, check that its certificate is still valid.

### 6. A deploy cuts off requests

The old version stops while it still has requests open. Start the new version first, and move
traffic when it answers its health check. On `SIGTERM`, the old one should refuse new
connections, finish the open requests and then exit. Give it enough time: on an AWS load
balancer that is the deregistration delay.

> **On Gregale:** a new version gets traffic only after it answers its health check.
> See [deployment health checks](/articles/deployment-health-checks).

## Twelve broken answers on a live server

nginx isn't the only server that sits in front of an app. On December 29, 2026 we put small test
apps on Gregale, our hosting platform, and broke their answers on purpose. This is what the caller
got:

| What the app did                             | What the caller got                                             |
| -------------------------------------------- | --------------------------------------------------------------- |
| Closed the connection without an answer      | 502, "the app closed the connection or did not send a response" |
| Reset the connection                         | The same 502                                                    |
| Sent text that isn't HTTP                    | The same 502                                                    |
| Sent a broken header line                    | The same 502                                                    |
| Ended its own process during the request     | The same 502; the request right after it got a 200              |
| Threw an error nobody caught                 | 502, "the app is not accepting connections on its port"         |
| Got the next request while it was restarting | The same 502                                                    |
| Used up its memory                           | 503, `bad_gateway`                                              |
| Took longer than the time limit              | 503, `request_budget_exceeded`, after 30 seconds                |
| Returned a 502 of its own                    | Its own 502, with its own JSON                                  |
| Sent a 40 KB cookie                          | 200. Our nginx sent a 502 for this until we raised its limits   |
| Stopped halfway through the answer           | **200, with half of the answer**                                |

**The last row is the one to remember.** When an answer has already started, no server can turn it
into a 502. If the app sent a `Content-Length`, `curl` noticed that bytes were missing. Without
one, the caller got a 200 and 300 bytes, and nothing looked wrong. So give exports and downloads a
length, or end them with a last line that your client checks for.

**We couldn't cause the keep-alive 502 here.** Node.js closes an idle connection after 5 seconds, so
we sent 198 form posts and 66 `GET` requests, each 4.95 to 5.05 seconds after the one before. All
264 got a 200. Behind your own proxy, [cause 3](#3-the-app-closes-idle-connections-first) still
decides.

## 502, 503, 504 or a Cloudflare code?

| Status                                                               | What happened                                                        |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **[500 Internal Server Error](/articles/500-internal-server-error)** | The app answered, and it had an error                                |
| **502 Bad Gateway**                                                  | The app's answer was broken, or the connection failed                |
| **[503 Service Unavailable](/articles/503-service-unavailable)**     | The server can't take requests now: overload, maintenance or a limit |
| **[504 Gateway Timeout](/articles/504-gateway-timeout)**             | The app took longer than the proxy waits                             |
| **[520](/articles/cloudflare-error-520)**                            | Cloudflare got an empty or strange answer from your server           |
| **[521](/articles/cloudflare-error-521)**                            | Your server refused Cloudflare's connection                          |
| **[522](/articles/cloudflare-error-522)**                            | Cloudflare couldn't connect to your server in time                   |

## 502 on common platforms

- **Cloudflare:** your server sent the 502, or Cloudflare couldn't reach it. Cloudflare also
  replaces the body of a 502 or 504 from your app with its own page, so API clients get HTML
  and not your JSON. Return 503 for a temporary failure if clients need your error body.
- **AWS Application Load Balancer:** the app refused or reset the connection, closed it too
  early, or sent bad headers. For a Lambda target it can be an error, a timeout or a response
  over 1 MB.
- **Vercel:** `NO_RESPONSE_FROM_FUNCTION` means that the function ended without a response.
- **Heroku:** its router sends 503 instead, with H10 for a crashed app and H13 for a closed
  connection.
- **WordPress and PHP:** the process that runs PHP, usually PHP-FPM, is stopped or busy.
  Restart it, then turn off the plugin you changed last.
- **Gregale:** 502 when the app breaks the connection or isn't listening, with a sentence that says
  which of the two it was. 503 when the app ran out of memory or time, with a code in the body and
  in the `X-Faas-Error-Code` header. See [Gregale's error reference](/docs/errors).

On Gregale's paid plans, a 502 that your app returns opens its own issue, apart from your
500s, because the cause is often a service that the app calls. See
[error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues).

If one slow service behind your API takes the rest down with it, see
[API gateway or load balancer under a slow dependency](/articles/api-gateway-vs-load-balancer).
Every other code is in the [HTTP status codes reference](/articles/http-status-codes).

## What we tested

On December 24, 2026 we ran nginx 1.31.11 on a Mac in front of small test servers that failed in 18
different ways: refused, closed, reset, too big, invalid, wrong protocol, no name and others. On
December 29 we ran the twelve failures in the second table on a live Gregale app. On Linux the
refused error has number 111, on macOS 61. We did not test AWS, Caddy, Apache or PHP-FPM. What we
say about them is from their documentation.

Sources, checked on December 24, 2026:
[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-502-bad-gateway),
nginx's [proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) and
[upstream](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#keepalive) modules,
the [AWS Application Load Balancer troubleshooting guide](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html),
[Caddy's reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy),
[Node.js `keepAliveTimeout`](https://nodejs.org/docs/latest-v24.x/api/http.html#serverkeepalivetimeout),
[Gunicorn settings](https://gunicorn.org/reference/settings/),
[Uvicorn settings](https://uvicorn.dev/settings/),
[Cloudflare's 5xx error pages](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/),
[Vercel's error reference](https://vercel.com/docs/errors/NO_RESPONSE_FROM_FUNCTION)
and [Heroku's error codes](https://devcenter.heroku.com/articles/error-codes).
