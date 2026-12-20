**Cloudflare error 524, "a timeout occurred", means Cloudflare connected to your
origin server, but the origin didn't send an HTTP response within 125
seconds.** That's Cloudflare's default Proxy Read Timeout. The connection
worked; the request took too long, because of a slow query, a long export or
an overloaded server. Make the request finish sooner, start the response
before the work is done, or move the long work off the request.

A visitor can't fix a 524. Retrying later can work if the server was only busy;
otherwise only the site's owner or host can change it.

## 524 compared with nearby errors

| Error                                 | What timed out or failed                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| [522](/articles/cloudflare-error-522) | Opening the connection to the origin (19 seconds)                                 |
| **524**                               | The origin's response, after the connection opened (125 seconds)                  |
| [520](/articles/cloudflare-error-520) | The origin answered with something Cloudflare couldn't use                        |
| [504](/articles/504-gateway-timeout)  | A proxy or load balancer between Cloudflare and the app, which sent its own error |

A 524 also appears when Cloudflare couldn't finish sending the request to the
origin within its 30-second Proxy Write Timeout, which can't be changed. A
large upload to a slow origin can hit it.

## Fixes

### 1. Return quickly and do the work in the background

Accept the request, start the work in a background job, and return
`202 Accepted` with a job ID. The client checks a status URL until the job is
done. Cloudflare recommends this status polling for large HTTP processes, and
it keeps working however long the job takes.

> **On Gregale:** if the slow request is a webhook, Gregale can answer it for
> your app. A durable webhook endpoint verifies the sender's signature, stores
> the event and returns `202 Accepted` at once, then wakes the app and delivers
> the event, so the sender never waits on your handler. See [durable webhooks while scaled to zero](/articles/durable-inbound-webhooks-scale-to-zero).

### 2. Start the response sooner

The 125 seconds count until the origin starts answering. Sending headers early
and streaming progress, for example as server-sent events, keeps the request
inside the limit as long as data keeps flowing.

### 3. Find out what's slow

Log each request's duration at the origin (nginx's `$request_time`, for
example) and look at the slowest paths: a missing index, an unbounded query,
an external call without a timeout, or a server short of CPU or memory.

### 4. Bypass or raise Cloudflare's limit

Long requests that must stay synchronous, such as large exports, can go
through a subdomain whose DNS record isn't proxied (DNS only). On an
Enterprise plan, the Proxy Read Timeout can be raised up to 6,000 seconds, for
a whole zone through the zone settings API or for cacheable content with a
Cache Rule.

### 5. Keep the origin's own limits shorter

Set the timeouts behind Cloudflare (nginx, the app server, the app's database
calls) below 125 seconds, so the origin ends a slow request with its own,
more specific error before Cloudflare gives up.

## Running the app on Gregale

- **Gregale's request budget ends slow requests first.** An app must start its
  response within 30 seconds by default, or up to the plan's maximum (1 minute
  on Hobby, 5 on Pro, 15 on Scale) with
  `gregale app APP --request-timeout SECONDS`. Past it, the caller gets 503
  `request_budget_exceeded`, which names the limit and the observed time.
- **Quiet connections close after about 100 seconds** at Gregale's public edge.
  For a long response, send headers early and a heartbeat, such as an SSE
  comment line, at least every 60 seconds; see
  [long-lived streams](/docs/networking#long-lived-streams).
- **For long work, don't hold the request open.**
  `gregale invocation run --async` runs a request in the background and can
  call a webhook when it succeeds or fails, and the
  [504 guide](/articles/504-gateway-timeout) shows the 202-and-poll pattern.
- **Point custom domains straight at Gregale.** If a proxied (orange-cloud)
  Cloudflare record answers for the domain, Gregale can't obtain its
  certificate. See [custom domains](/docs/custom-domains).

If the 524 comes from an n8n Cloud webhook, n8n's own 100-second limit applies;
see [fixing an n8n Cloud webhook timeout](/articles/fix-n8n-cloud-webhook-timeout-524).

Related: the [HTTP status codes reference](/articles/http-status-codes) and
[499 Client Closed Request](/articles/499-client-closed-request).

Sources: Cloudflare's [error 524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/)
and [connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/)
documentation, checked on 9 December 2026.
