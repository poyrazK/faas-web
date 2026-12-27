**With one command, nobody can flood your API any more.** You say how many requests one address
may send. Whoever sends more gets a `429` from Gregale, before the request reaches your app. You
don't change your code, and you don't release anything.

We set a limit of 5 requests a second on December 26, 2026 and then behaved badly:

| What we did                                       | What came back                                                        |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| 100 requests in 2.5 seconds, all from one address | 29 were answered, 71 got `429`. The app never saw those 71            |
| One request a second afterwards                   | 10 of 10 were answered                                                |
| Five requests over the limit while the app slept  | `429` five times. The app kept sleeping, so they cost no running time |

## Set the limit

```bash
gregale edge rule create --app my-api --kind throttle \
  --match-host @app --match-path '/api/**' \
  --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20
```

- **5 a second** is the pace somebody can keep up all day.
- **20 at once** is the reserve for a page that sends a few requests together. That is why 29
  got through in our test: 20 from the reserve, and the rest at 5 a second.
- **`'/api/**'`** covers `/api` and everything below it. `'/**'` covers the whole app.
- **`@app`** covers every address of your app, your own domains too.

The limit counts for the whole app, however many copies of it run. It is counted across every gateway that serves
it. Somebody with an IPv6 connection can't get around it with a new address, because a whole
/64 network counts as one.

## What the caller sees

The answer is a [`429`](/articles/429-too-many-requests) with the code `rate_limited`. It also says
when to try again:

```text
retry-after: 1
x-routeratelimit-limit: 20
x-routeratelimit-remaining: 0
x-routeratelimit-reset: 1
```

`X-RouteRateLimit-Limit` and the others come with every answer on that path, so a good client can
slow down in time.

## Try it before it counts

Are you unsure whether 5 is right? Let the rule only watch at first:

```bash
gregale edge rule create --app my-api --kind throttle --mode log \
  --match-host @app --match-path '/api/**' \
  --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20

gregale edge rule events --app my-api --outcome logged   # who would have been stopped
gregale edge rule review --app my-api                    # rules that look ready
```

If you see only strangers in the list, and none of your own customers, switch the rule to
`enforce`.

Think of an office: many people can share one address there. If you have business customers,
give each of them [their own limit](/articles/per-tenant-api-rate-limiting-without-redis)
instead.

[gregale-dev/edge-waf-rate-limit-starter](https://github.com/gregale-dev/edge-waf-rate-limit-starter)
is a small API with limits, a firewall and cache rules to play with.

## Limit by something other than IP

| `--throttle-key-by` | One bucket per                                   |
| ------------------- | ------------------------------------------------ |
| `ip`                | client IP (IPv6 by /64)                          |
| `api_key`           | API key                                          |
| `consumer_id`       | API consumer, across its rotated keys            |
| `jwt_subject`       | JWT `sub`                                        |
| `country`           | client country                                   |
| `composite`         | up to 4 fields, such as `ip` and `header:<name>` |
| `none`              | the whole route (every caller shares one bucket) |

**For a login page, count only the wrong passwords.** Then somebody who guesses is stopped after a
few tries, and people who type theirs correctly notice nothing:

```json
{
  "kind": "throttle",
  "match_host": "@app",
  "match_path": "/login",
  "action": {
    "requests_per_second": 0.1,
    "burst": 5,
    "key_by": "composite",
    "key_fields": ["ip", "header:x-username"],
    "count_statuses": [401]
  }
}
```

With `count_statuses: [401]`, only responses with status 401 use a token:
five wrong passwords for one username from one IP, then one try every 10
seconds. We tested this one in [limit failed logins](/articles/limit-failed-login-attempts).

## How other platforms compare

| Platform             | A limit per address, without code                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Gregale**          | One rule per address, API key, signed-in user or a mix. On every plan                                           |
| **Vercel**           | Yes, in its firewall: 1 rule on Hobby and 40 on Pro. On Pro you pay for the requests that the rule lets through |
| **Google Cloud Run** | With Cloud Armor, which needs a load balancer in front of the service                                           |
| **Render**           | Protects against big attacks on its network. For limits per caller it tells you to add them in your app         |
| **Railway**          | Nothing built in. Its team points to the `X-Real-IP` header, so that your app can count                         |
| **Fly.io**           | Its team says that nothing is built in                                                                          |

Checked on December 26, 2026:
[Vercel](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
[Google Cloud Armor](https://docs.cloud.google.com/armor/docs/rate-limiting-overview),
[Render](https://render.com/articles/how-render-handles-ddos-attacks),
[Railway's forum](https://station.railway.com/questions/ips-and-rate-limiting-bab48b5c),
[Fly.io's forum](https://community.fly.io/t/is-it-possible-to-block-ips-if-they-send-to-many-requests/11576).

## What it costs

Nothing extra. Edge rules are in beta on every plan, Free included. Each plan has a highest
limit, and a throttle rule can only tighten what your plan allows:

| Plan  | Monthly | Throttle rules per app | Max rate (requests/s) | Max burst | Buckets per rule |
| ----- | ------: | ---------------------: | --------------------: | --------: | ---------------: |
| Free  |      $0 |                      1 |                     5 |        20 |              100 |
| Hobby |     $10 |                      5 |                    20 |       100 |            1,000 |
| Pro   |     $30 |                     25 |                   100 |       500 |            5,000 |
| Scale |     $99 |                    100 |                   500 |     2,000 |           10,000 |

"Buckets per rule" is how many different callers one rule can tell apart at the same time.

## Related

- [Limit failed logins](/articles/limit-failed-login-attempts)
- [A separate limit for each customer](/articles/per-tenant-api-rate-limiting-without-redis)
- [What a 429 means, and what a client should do](/articles/429-too-many-requests)
- [Put a password in front of an app](/articles/password-protect-app-basic-auth-ip-allowlist)
- [Docs: throttle rules](/docs/edge-rules#throttle) and [pricing](/pricing)
