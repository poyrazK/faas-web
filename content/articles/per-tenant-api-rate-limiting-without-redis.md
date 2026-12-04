**Rate-limit a SaaS API by the tenant in its verified JWT, not by IP.** On Gregale, a JWT edge rule verifies the token and a throttle rule puts requests with the same `tenant_id` in one bucket. Two tenants behind the same NAT get separate limits. Two users from the same tenant share a limit. The app does not need to deploy Redis or run rate-limit middleware for this route.

## Choose the identity that should share a limit

| Limit      | Use it when                                                              |
| ---------- | ------------------------------------------------------------------------ |
| Per IP     | Requests are anonymous and a rough abuse limit is enough.                |
| Per user   | Every signed-in user should have a separate bucket.                      |
| Per tenant | All users and sessions of one workspace should draw from the same quota. |

Use a claim your trusted issuer sets from verified membership. Do not key quotas on a client-supplied tenant header. Keep the application's own permissions checks: a rate limit does not decide which tenant's records a user can read.

## Set two rules on the same API path

First, configure a JWT rule for the route. Set the exact issuer, its HTTPS JWKS URL, the expected audience for this API, and the signing algorithm. Match the same host, path and methods in both rules. A missing or invalid token gets 401.

Then add a throttle rule with this action:

```json
{
  "key_by": "jwt_claim",
  "jwt_claim_name": "tenant_id",
  "missing_key_policy": "reject",
  "requests_per_second": 0.02,
  "burst": 2
}
```

With the CLI, the two rules look like this. Replace the issuer, JWKS URL, audience, host and path with your own:

```bash
gregale edge rule create --app "$APP" --kind jwt --name "Verify API tokens" \
  --match-host @app --match-path /api/report --match-method GET --priority 10 \
  --jwt-issuer "$ISSUER" --jwt-jwks-url "$ISSUER/.well-known/jwks.json" \
  --jwt-algorithm RS256 --jwt-audience "$AUDIENCE"

gregale edge rule create --app "$APP" --kind throttle --name "Per-tenant quota" \
  --match-host @app --match-path /api/report --match-method GET --priority 20 \
  --throttle-key-by jwt_claim --throttle-jwt-claim tenant_id \
  --throttle-missing-key-policy reject \
  --throttle-requests-per-second 0.02 --throttle-burst 2
```

This deliberately tight test policy configures a burst of two and replenishes one token every 50 seconds. Choose values that suit your workload and stay within your plan. `missing_key_policy: reject` returns 401 if the required identity is unavailable rather than pooling unkeyed callers together. A request whose bucket has no token gets HTTP 429. Inspect the [rate-limit response headers](/docs/edge-rules#throttle) to see the policy and refill information.

On an existing app, list its rules first. Gregale evaluates the lowest priority number first, and the first matching rule of each kind applies on that path. If a broad per-IP throttle would also match, give the specific tenant throttle a lower priority number so it takes precedence. Confirm both rules cover the intended host and route. See [which rule applies](/docs/edge-rules#which-rule-applies).

Watch bucket cardinality. If a rule reaches its bucket cap, callers beyond the cap share an overflow bucket. The tenant buckets do not reserve independent app capacity or override shared platform limits.

## How other platforms compare

| Platform                 | Rate-limiting by tenant or user instead of by IP                                                                                                                                                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**              | A `jwt` edge rule verifies the token and a `throttle` rule keyed on a claim such as `tenant_id` gives each tenant one bucket, answering `429` when it's empty; the JWT rule requires Hobby or above                                                                                                   |
| **Cloudflare**           | Rate limiting rules count by IP on Free and Pro, and also by IP with NAT support on Business; counting by header, cookie or JSON field needs Enterprise with Advanced Rate Limiting, and counting by a JWT claim such as `sub` needs JWT validation, part of the paid API Shield add-on on Enterprise |
| **Vercel**               | WAF rate limiting counts by IP or JA4 digest on Hobby and Pro; counting by a request header needs Enterprise or a Priority project on Pro, and Hobby projects get one rate-limiting rule                                                                                                              |
| **AWS API Gateway**      | REST API usage plans throttle and cap requests per API key on a best-effort basis, and AWS says not to use API keys for authentication; HTTP APIs have no per-client rate limiting                                                                                                                    |
| **Kong**                 | The Rate Limiting plugin counts per Consumer when an authentication plugin is configured, otherwise per client IP, and answers `429`; counters live in each node's memory, in Kong's data store or in Redis                                                                                           |
| **Azure API Management** | The `rate-limit-by-key` policy counts by any key, usually built with a policy expression, and answers `429`; it is not available in the Consumption tier, and Microsoft notes rate limiting is never completely accurate                                                                              |

Checked against each vendor's public documentation on December 4, 2026:
[Cloudflare rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/),
[Cloudflare JWT validation](https://developers.cloudflare.com/api-shield/security/jwt-validation/),
[Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
[API Gateway usage plans](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html),
[API Gateway HTTP and REST APIs compared](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html),
[Kong Rate Limiting plugin](https://developer.konghq.com/plugins/rate-limiting/),
[Azure API Management rate-limit-by-key](https://learn.microsoft.com/en-us/azure/api-management/rate-limit-by-key-policy).
Gregale: [Throttle rules](/docs/edge-rules#throttle).

## Run it against a disposable Gregale app

[Download the stateless Python starter](/examples/per-tenant-rate-limit.zip). The JWT rule requires Gregale Hobby or above. You need Bash, curl, jq, OpenSSL, Python 3 and the [Gregale CLI](/docs/install), logged in to an isolated test workspace with `gregale login`. Then run:

```bash
bash run-demo.sh
```

The starter deploys a synthetic report route and a public JWKS endpoint. The report route is public until the JWT rule is installed, so never put real data in this demo. It signs short-lived test tokens locally and uploads only the verifier's public key. All requests come from the same client.

| Request                  | What the script checks                                   |
| ------------------------ | -------------------------------------------------------- |
| Tenant A, caller 1       | Gets an app 200, then an edge 429 within three requests. |
| Tenant A, fresh caller 2 | Gets an edge 429 on its first request.                   |
| Tenant B                 | Still gets an app 200 on its first request.              |

The key check is the first request from the second user in tenant A. If each user had an independent bucket, that user would still have quota. The demo doesn't repeat that request until it gets a 429: the first response must show the tenant's already exhausted limit. No Redis, database, or additional runtime dependency is required. Cleanup attempts to delete only the exact app the script created and verifies that it is gone.

We ran the starter against a disposable Gregale app with CLI `v0.1.18-rc.390` on December 4, 2026. Tenant A's first caller got two 200s and then an edge 429. A second tenant A caller got 429 on its very first request, and tenant B still got 200. The script then deleted the app and confirmed it was gone.

For an existing API, use your real identity provider rather than the demo signer, match only the intended route, and start with a limit that reflects normal traffic. See [edge rules and throttle limits](/docs/edge-rules#throttle) and [limiting anonymous traffic per IP](/articles/rate-limit-api-per-ip-without-code).
