Use a per-route execution budget when one API endpoint needs more time than
another. Set a short budget for search and leave a longer one for a bounded
report, without increasing the timeout for the rest of the app. On Gregale,
you can change that budget at the edge without a new deployment.

[Download the runnable drill](/examples/route-request-budgets.zip). The same files are on GitHub as [gregale-dev/per-route-request-timeout](https://github.com/gregale-dev/per-route-request-timeout).
It gives two endpoints the same two seconds of synthetic work before sending
response headers. With different budgets, one fails and the other completes.

## 1. Set a time budget for each route

```sh
gregale edge rule create --app my-api --kind budget --match-host @app \
  --match-path /search --match-method GET --budget-ms 1000

gregale edge rule create --app my-api --kind budget --match-host @app \
  --match-path /report --match-method GET --budget-ms 4000
```

These are test thresholds, not recommended production settings. Choose
production limits from your own latency and capacity goals. Gregale still
enforces your plan's maximum, and an upstream proxy or client can give up
sooner. See [edge budgets](/docs/edge-rules#budget) for the difference between
the execution budget and a total deadline that includes more of the request
path. A curl timer is not the gateway's execution budget.

## 2. Tell a budget failure from another timeout

Request each endpoint and inspect the response body as well as the status.
On the tested path, the expired Gregale budget returns HTTP 503 with
`request_budget_exceeded`. A generic 504 does not establish that this rule
fired; check your proxy, the app, and [Gregale's error reference](/docs/errors).
[504 Gateway Timeout](/articles/504-gateway-timeout) shows how to find which
hop timed out and lists the limit at each common proxy and platform.

The drill proves the distinction with a baseline: both endpoints return the
app's own JSON before the rules are set. With a one-second search budget,
search returns the platform error while report still returns its JSON.
Then the drill changes just the search rule:

```sh
gregale edge rule update SEARCH_RULE_ID --app my-api --kind budget --budget-ms 4000
```

Search and report must both return app-owned 200 responses at that point.
The script checks that the original deployment remains at 100% traffic.
It doesn't call a rollback or deploy a replacement.

## 3. Keep background work out of the request

A bigger budget can make sense for a bounded, synchronous response. It does
not prove that the server stops its work when the request times out. Don't
blindly retry a timed-out request that could already have written data.
If the work should finish after a client disconnects, schedule it as a
[background job](/docs/jobs) and expose a separate status endpoint.

To run the drill, install the [Gregale CLI](/docs/install), Bash, curl, jq
and OpenSSL. Export a test workspace key as `GREGALE_TOKEN`, extract the ZIP
and run `bash run-demo.sh`. It creates one disposable public test app, uses
synthetic data only, and verifies app removal on exit.

A time limit protects visitors from a slow route. To notice that a route is
getting slower before the limit is reached, [compare each release with a saved
load test](/articles/load-test-ci-compare-with-baseline).

## How other platforms compare

| Platform            | Setting a request time limit for one route                                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**         | A `budget` edge rule sets a time budget for a route and method and can be changed without a new deployment; a request past it gets `503 request_budget_exceeded`, and the plan's maximum still applies                 |
| **Heroku**          | The router ends a request after 30 seconds, and the timeout can't be configured; a streaming response gets 30 seconds for its first byte, then a rolling 55-second window                                              |
| **Render**          | Web services let an HTTP response take up to 100 minutes                                                                                                                                                               |
| **Vercel**          | `maxDuration` can be set per function in `vercel.json` or in code, up to 300 seconds on Hobby and 800 on Pro and Enterprise (1,800 in beta); past it the function returns `504 FUNCTION_INVOCATION_TIMEOUT`            |
| **AWS API Gateway** | REST APIs take an integration timeout from 50 milliseconds to 29 seconds; Regional and private APIs can raise it, which AWS says might require a lower Region-level throttle quota; HTTP APIs allow at most 30 seconds |
| **Cloudflare**      | The proxy waits 125 seconds for the origin before answering `524`; only Enterprise zones can change that                                                                                                               |
| **Netlify**         | Synchronous functions run for at most 60 seconds, and the limit can't be configured                                                                                                                                    |

Checked against each vendor's public documentation on December 4, 2026:
[Heroku request timeout](https://devcenter.heroku.com/articles/request-timeout),
[Render on 30-second timeouts](https://render.com/articles/why-does-my-render-app-time-out-after-30-seconds),
[Vercel Functions limits](https://vercel.com/docs/functions/limitations),
[Vercel maximum duration](https://vercel.com/docs/functions/configuring-functions/duration),
[API Gateway REST API quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html),
[API Gateway HTTP API quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html),
[Cloudflare connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/),
[Netlify Functions configuration](https://docs.netlify.com/build/functions/configuration/).
Gregale: [Budget rules](/docs/edge-rules#budget).
