**Rate-limit a SaaS API by the tenant in its verified JWT, not by IP.** On Gregale, a JWT edge rule verifies the token and a throttle rule puts requests with the same `tenant_id` in one bucket. Two tenants behind the same NAT get separate limits. Two users from the same tenant share a limit. The app does not need to deploy Redis or run rate-limit middleware for this route.

## Choose the identity that should share a limit

| Limit              | Use it when                                                        |
| ------------------ | ------------------------------------------------------------------ |
| Per IP             | Request                                                            | What the script checks |
| ---                | ---                                                                |
| Tenant A, caller 1 | 200 from the app                                                   |
| Tenant A, caller 2 | Reaches the same bucket and gets an edge 429 by its second attempt |
| Tenant B           | Still gets 200 from the app                                        |

The last request is the useful check: the first tenant ran out of tokens, not the entire app or its shared client IP. There is no database or runtime dependency to configure. The script tries to delete its own test app on exit.

For an existing API, use your real identity provider rather than the demo signer, match only the intended route, and start with a limit that reflects normal traffic. See [edge rules and throttle limits](/docs/edge-rules#throttle) and [limiting anonymous traffic per IP](/articles/rate-limit-api-per-ip-without-code).
