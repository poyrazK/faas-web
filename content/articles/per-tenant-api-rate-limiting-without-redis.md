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

This deliberately tight test policy configures a burst of two and replenishes one token every 50 seconds. Choose values that suit your workload and stay within your plan. `missing_key_policy: reject` returns 401 if the required identity is unavailable rather than pooling unkeyed callers together. A request whose bucket has no token gets HTTP 429. Inspect the [rate-limit response headers](/docs/edge-rules#throttle) to see the policy and refill information.

Watch bucket cardinality. If a rule reaches its bucket cap, callers beyond the cap share an overflow bucket. The tenant buckets do not reserve independent app capacity or override shared platform limits.

## Run it against a disposable Gregale app

[Download the stateless Python starter](/examples/per-tenant-rate-limit.zip). With Bash, curl, jq, OpenSSL, Python 3 and the [Gregale CLI](/docs/install), set `GREGALE_TOKEN` for an isolated test workspace and run:

```bash
bash run-demo.sh
```

The starter deploys one small app with a synthetic report route and a public JWKS endpoint. It signs short-lived test tokens locally and uploads only the verifier's public key. The test uses two tenant A subjects and one tenant B subject from the same client:

| Request            | What the script checks                                             |
| ------------------ | ------------------------------------------------------------------ |
| Tenant A, caller 1 | 200 from the app                                                   |
| Tenant A, caller 2 | Reaches the same bucket and gets an edge 429 by its second attempt |
| Tenant B           | Still gets 200 from the app                                        |

In the Gregale run, the three calls returned 200, 429, and 200. Tenant A ran out of tokens, not the entire app or its shared client IP. There is no database or additional runtime dependency to configure. The script tries to delete its own test app on exit and verifies whether it is gone.

For an existing API, use your real identity provider rather than the demo signer, match only the intended route, and start with a limit that reflects normal traffic. See [edge rules and throttle limits](/docs/edge-rules#throttle) and [limiting anonymous traffic per IP](/articles/rate-limit-api-per-ip-without-code).
