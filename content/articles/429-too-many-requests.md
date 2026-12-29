**429 Too Many Requests means the server got more requests from you, or from your IP
address, than it allows in a period of time. The site is not down, and the block is
temporary.** Stop reloading, wait a few minutes, and try once. If you call an API, wait as
long as the `Retry-After` header says, then send requests more slowly. If a wait doesn't
help, you have probably used up a quota or a spend limit, not a speed limit.

| Who you are                                  | Do this first                                                               |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| You see 429 on a website                     | [Stop, wait, change network](#fix-a-429-on-a-website-you-visit)             |
| Your code gets 429 from an API               | [Read the headers, then retry slowly](#fix-a-429-from-an-api)               |
| The API is Claude, OpenAI, GitHub or Spotify | [Check if waiting helps at all](#429-from-claude-openai-github-and-spotify) |
| Your own site or API sends 429 to good users | [Check how it counts visitors](#your-own-site-sends-429-to-real-visitors)   |

## Fix a 429 on a website you visit

1. **Stop reloading and wait two to five minutes.** Then load the page once. Some sites start
   the clock again with every request. Cloudflare's own help page for this error says that
   repeated tries "may extend the block".
2. **Turn off your VPN, or switch from Wi-Fi to mobile data.** The limit often counts per IP
   address. On a VPN, in an office or at a school, other people use the same address.
3. **Close extra tabs of the same site,** and pause extensions that refresh or scan pages.
4. **On a sign-in page, wait longer.** Sign-in limits are stricter, often 15 minutes or
   more. Don't keep trying passwords.
5. **In an app with a plan, check your usage.** AI chats and APIs send 429 when your plan's
   messages or credits are used up. Reloading doesn't change that.
6. **Still blocked after a day?** Write to the site's owner. Only they can change the limit.

Clearing cookies helps only if the limit is tied to your account or session. It does nothing
for a limit on your IP address.

## How long does a 429 last?

As long as the site decides. There is no standard time.

- **The response has `Retry-After`:** that is the answer, in seconds or as a date.
- **A limit per second or per minute:** it clears by itself in moments.
- **A daily or monthly quota:** it lasts until the quota resets, or until you raise it.
- **Cloudflare's own API:** 1,200 requests in five minutes per user. Go over, and all calls
  fail for the next five minutes.

Does trying again make it worse? It depends on the server. We sent 50 requests a second
for four seconds to an nginx limit of 5 a second with a burst of 20: 40 were answered and 160
got a 429. When we slowed down to 4 a second, 11 of the next 12 were answered. So nginx doesn't punish you for
the refused ones, but other systems do.

## Fix a 429 from an API

### 1. Read the response

| Header                  | Meaning                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `Retry-After: 30`       | Wait 30 seconds before retrying. It can also be a date: `Retry-After: Thu, 24 Dec 2026 12:00:00 GMT` |
| `X-RateLimit-Limit`     | Requests allowed in the window                                                                       |
| `X-RateLimit-Remaining` | Requests left in this window                                                                         |
| `X-RateLimit-Reset`     | When the window resets, often as a Unix timestamp                                                    |

Only `Retry-After` is a standard. The `X-RateLimit-*` names differ between APIs, and some
APIs send 403 for a rate limit, so read the body as well.

### 2. Retry after the right wait

Most HTTP clients don't retry a 429 for you. In our test `fetch` in Node.js and Python's
`urllib` gave up at the first one. When there is no `Retry-After`, double the wait each time
and add some randomness, so that many clients don't all come back at the same moment.

JavaScript:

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
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}
```

Python, with `requests`:

```python
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

session = requests.Session()
retry = Retry(total=5, backoff_factor=1, status_forcelist=[429, 503])
session.mount("https://", HTTPAdapter(max_retries=retry))
response = session.get("https://api.example.com/items")
```

On the command line, `curl --retry 5` does it too. All three waited the two seconds that our
test server asked for.

By default the Python version retries `GET` but not `POST`. A 429 normally means that the
server did nothing, so a retry of a `POST` is safe for the refused call. Send an idempotency
key if the API supports one.

### 3. Send fewer requests

- **Limit how many run at once.** Ten workers that share a key reach the limit ten times
  faster. Put a queue with a fixed number of workers in front.
- **Cache** answers that rarely change, and use `If-None-Match` where the API supports it.
- **Batch.** Many APIs count one bulk request as one.
- **Use webhooks** instead of asking every few seconds.
- **Spread scheduled jobs.** Jobs that all start at `0 * * * *` reach the API in the same
  second. Move them apart by a few minutes.

"Exceeded retry limit, last status: 429 Too Many Requests" means that your client did retry,
several times, and gave up. More retries won't help. Send less, or raise the limit.

## 429 from Claude, OpenAI, GitHub and Spotify

Look at the body before you wait. The same status code can mean "slow down" or "you have
used everything", and only the first one goes away by waiting.

- **Claude API:** your limit refills all the time, so wait for the seconds in `retry-after`.
  A fast rise in traffic can also give a 429 below your limit. If there is no `retry-after`
  and the body has `enforced_spend_limit_reached`, you reached the monthly spend cap. The API
  stays closed until the first day of the next month, or until you ask for a higher limit.
- **Claude Code:** "Request rejected (429)" means that the API provider or a proxy in between
  refused the call. "You've hit your session limit" is your plan's limit, which is a
  different message.
- **OpenAI API:** a rate limit may carry `Retry-After`. `slow_down` means that your traffic
  grew too fast. A hard spend limit also answers 429, and a retry doesn't fix it. If
  `x-should-retry` is `false`, stop.
- **GitHub API:** it answers 403 or 429. Wait until the time in `x-ratelimit-reset` when
  `x-ratelimit-remaining` is 0. For the secondary limit, follow `retry-after`. GitHub warns
  that an integration that keeps calling may be banned.
- **Spotify Web API:** `"reason": "QUOTA_EXCEEDED"` in the body means that a quota is used
  up. Without a `reason` it is a rate limit. Both send `Retry-After`.

When you serve many users with one AI key, one busy user can use up the limit for
everyone. Give each user a daily allowance on your side. See
[fair limits when many customers share one OpenAI key](/articles/openai-api-rate-limits-multi-tenant-fairness).

> **On Gregale** (we make it): the AI gateway (beta, paid plans) refuses a user's call once
> their daily tokens are used, before the provider sees it. In our test, 20 calls sent at
> once stopped exactly at the limit. See
> [token limits for each user](/articles/ai-gateway-token-caps-per-user).

## Your own site sends 429 to real visitors

**First check whose address it counts.** Behind a CDN or a load balancer, every request comes
from the proxy's address, so all visitors share one limit. We sent 12 requests from four
visitors through a proxy, with a limit of 5 a second and a burst of 5. nginx refused six of
them. After we added these two lines, all 12 were answered:

```nginx
set_real_ip_from 10.0.0.0/8;          # the address range of your proxy or CDN
real_ip_header X-Forwarded-For;
```

List only addresses that you control or that your CDN publishes. If you trust everyone, a
bot can invent a new address for each request.

**Then check the burst.** One page view can load 30 files at once. This nginx limit allows
short bursts, answers 429 and says when to come back:

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=5r/s;

server {
  location /api/ {
    limit_req zone=api burst=20 nodelay;
    limit_req_status 429;               # nginx sends 503 without this line
    error_page 429 @limited;
    proxy_pass http://127.0.0.1:3000;
  }
  location @limited {
    add_header Retry-After 1 always;
    default_type application/json;
    return 429 '{"error":"rate_limited"}';
  }
}
```

nginx doesn't add `Retry-After` by itself. Refused requests are in `error.log` as
`limiting requests, excess: 5.210 by zone "api"`.

- **Count per API key or user** where you can, so that people in one office don't share a
  limit.
- **Don't limit Googlebot for long.** Google slows down when it gets 429, and says not to use
  it for longer than one or two days, because pages can drop out of search.
- **On WordPress,** the 429 usually comes from the host, the CDN or a security plugin. Look
  for a limit on `wp-login.php` in each of them.

## 429 or another code?

| What you get                                                     | Meaning                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| **429 Too Many Requests**                                        | **You** send too much. Slow down                                    |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The **server** can't take requests now, whoever sends them          |
| **403 Forbidden**                                                | You are not allowed. Some APIs and firewalls also use it for limits |
| **Cloudflare error 1015**                                        | A Cloudflare rate limit that the site's owner set                   |

## 429s on Gregale

Without a rule, Gregale doesn't limit your app's traffic. A `throttle` edge rule limits a route per IP
address, API key, JWT subject or another key. It answers 429 `rate_limited` before the
request reaches your app, so refused calls don't wake the app or add running time. This one
allows a burst of 20, then 5 a second for each IP address:

```sh
gregale edge rule create --app my-api --kind throttle \
  --match-host @app --match-path '/api/**' \
  --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20
```

[Rate limit an API per IP without code](/articles/rate-limit-api-per-ip-without-code) covers
limits per key and limits that count only failed sign-ins.

Gregale's own API answers 429 `api_rate_limited` with `Retry-After` above your plan's limit:
600 requests a minute on Free, 1,200 on Hobby, 3,000 on Pro and 6,000 on Scale. See
[edge rules](/docs/edge-rules#throttle) and [Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

## What we tested

On December 24, 2026 we ran the nginx limits above on nginx 1.31.11, and the retry code
against a local server that sent two 429s and then a 200. We used Node.js 26.5, Python 3.13
with `requests`, and curl 8.7.1. The rules of Claude, OpenAI, GitHub, Spotify and Cloudflare
are from their documentation. We did not go over their limits to check them.

Sources, checked on December 24, 2026:
[RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html#section-4),
[RFC 9110 on Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after),
[Claude API rate limits](https://docs.claude.com/en/api/rate-limits),
[Claude Code errors](https://code.claude.com/docs/en/errors),
[OpenAI rate limits](https://developers.openai.com/api/docs/guides/rate-limits),
[GitHub's REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api),
[Spotify rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits),
[Cloudflare on 429](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-429/)
and [on error 1015](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1015/),
[Google on crawl rate](https://developers.google.com/search/docs/crawling-indexing/reduce-crawl-rate)
and [nginx's limit_req module](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html).
