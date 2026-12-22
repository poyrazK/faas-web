**A 429 Too Many Requests means you sent more requests than the server allows
in a period of time: you hit a rate limit.** It is not an error in the
request itself; the same request will work later. To fix it, wait as long as
the `Retry-After` header says, then send requests more slowly: back off
exponentially, cap how many run at once, and cache or batch what you can.

RFC 6585 defines 429 as "the user has sent too many requests in a given
amount of time ('rate limiting')", and lets the response say how long to wait
in `Retry-After`.

## Read the response before retrying

Rate-limited APIs tell you how long to wait and how much you have left:

| Header                  | Meaning                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `Retry-After: 30`       | Wait 30 seconds before retrying. It can also be a date: `Retry-After: Tue, 08 Dec 2026 12:00:00 GMT` |
| `X-RateLimit-Limit`     | Requests allowed in the window                                                                       |
| `X-RateLimit-Remaining` | Requests left in this window                                                                         |
| `X-RateLimit-Reset`     | When the window resets, often as a Unix timestamp                                                    |

The `X-RateLimit-*` names aren't standard, so check each API's docs: GitHub
uses `x-ratelimit-*`, and an IETF draft proposes `RateLimit` and
`RateLimit-Policy` without the `X-`. Some APIs also send 403 for a rate limit:
GitHub answers 403 or 429 when you go past its primary rate limit.

## Retry the right way

Honour `Retry-After` when it's there. When it isn't, back off exponentially
with jitter, so many clients that failed together don't retry together:

```js
async function fetchWithRetry(url, options = {}, attempts = 5) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, options);
    if (response.status !== 429 || attempt === attempts - 1) return response;
    const header = response.headers.get('retry-after');
    const seconds = Number(header);
    const waitMs = header
      ? Number.isFinite(seconds)
        ? seconds * 1000
        : Math.max(0, Date.parse(header) - Date.now())
      : Math.min(30_000, 2 ** attempt * 500) * (0.5 + Math.random() / 2);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}
```

A client message such as "exceeded retry limit, last status: 429 Too Many
Requests" means the client already retried and gave up. Retrying harder won't
help; send fewer requests.

## Send fewer requests

- **Cap concurrency.** Ten parallel workers each hitting the API hit its
  limit ten times faster. Use a queue with a fixed number of workers.
- **Cache** responses that don't change often, and send conditional requests
  (`If-None-Match`) where the API supports them.
- **Batch.** Many APIs have bulk endpoints that count one request for many
  items.
- **Use webhooks instead of polling** when the API offers them.
- **Spread scheduled jobs.** Cron jobs that all start at `0 * * * *` hit
  shared APIs at the same moment; offset them by a few minutes.

If the 429 comes from OpenAI, Anthropic or another model provider, one busy
user may be using up everyone's limit. Give each user a daily allowance before
the call leaves your side.

> **On Gregale:** the AI gateway (beta, paid plans) refuses a user's call once
> their daily tokens are used, before the provider sees it. In our test, 20
> calls sent at once stopped exactly at the limit. See
> [token limits for each user](/articles/ai-gateway-token-caps-per-user).

## Sending 429 from your own API

Send 429, not 503, when a client goes past its limit: 429 tells the client
that its own request rate is the problem. Include `Retry-After`, and count per
API key or user rather than per IP address where you can, so clients behind
one office or mobile network don't share a limit. nginx's `limit_req` answers
503 by default; set `limit_req_status 429;`. A token bucket, which refills at
a steady rate and allows short bursts, is the usual algorithm.

## 429 vs 503

| Status                                                           | Means                                                            |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| **429 Too Many Requests**                                        | **You** are sending too much; slow down                          |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The **server** can't take requests right now, whoever sends them |

## 429s on Gregale

A `throttle` edge rule rate-limits a route per IP address, API key, JWT
subject or another key, and answers 429 `rate_limited` when a client's bucket
is empty. Responses on the route carry `X-RouteRateLimit-Limit`,
`X-RouteRateLimit-Remaining`, `X-RouteRateLimit-Reset` and
`X-RouteRateLimit-Policy`. This limits each IP address to a burst of 20
requests, then 5 a second:

```sh
gregale edge rule create --app my-api --kind throttle \
  --match-host @app --match-path '/api/**' \
  --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20
```

The request is refused before it reaches your app, so it doesn't wake the app
or add running time. [Rate limit an API per IP without
code](/articles/rate-limit-api-per-ip-without-code) covers per-key limits and
counting only failed sign-ins.

Without a `throttle` rule, Gregale doesn't rate-limit your app's traffic.
Gregale's own API answers 429 `api_rate_limited` with `Retry-After` past your
plan's per-minute limit: 600 requests a minute on Free, 1,200 on Hobby, 3,000
on Pro and 6,000 on Scale. See [edge rules](/docs/edge-rules#throttle) and
[Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html#section-4),
[RFC 9110 on Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after),
[GitHub's REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
and [nginx's limit_req module](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html),
checked on 8 December 2026.
