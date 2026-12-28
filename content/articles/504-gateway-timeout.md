**A 504 Gateway Timeout means a server in front of your app, such as a
proxy, a load balancer or a CDN, waited for your app to answer and gave
up.** The app may still be working on the request. To fix it, find which hop
timed out, then make the request faster, raise that hop's limit, or move the
slow work out of the request.

## 502, 503, 504 and 524: what each one tells you

| Status                                                           | Meaning                                                     | Typical cause                                                                         |
| ---------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **[502 Bad Gateway](/articles/502-bad-gateway)**                 | The proxy got no valid response                             | The app crashed, refused the connection or sent a broken response                     |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The server can't take the request now                       | Overload, maintenance, or a platform's own timeout (Heroku sends H12 timeouts as 503) |
| **504 Gateway Timeout**                                          | The proxy waited and gave up                                | The app took longer than the proxy's limit                                            |
| **[Cloudflare 524](/articles/cloudflare-error-524)**             | Cloudflare reached your server, which didn't answer in time | No response within Cloudflare's 125-second proxy read timeout                         |

A 504 doesn't say which proxy timed out. A request can pass through
Cloudflare, a load balancer, nginx and your app's own server, and each has
its own limit.

## Find the hop that timed out

1. **Read the error page.** It usually names its source: Cloudflare's page
   shows a Ray ID, and nginx's default page says nginx. A Cloudflare 502 or
   504 page means Cloudflare couldn't reach your server, or your server
   itself returned the 502 or 504, so check your server's logs as well.
2. **Time the request.** A timeout at a round number points to a default:
   ```sh
   curl -s -o /dev/null -w "%{http_code} after %{time_total}s\n" https://example.com/slow
   ```
   About 60 s points to nginx or an AWS load balancer, 125 s to Cloudflare
   (as a 524) and 300 s to the Vercel or Cloud Run default. A 503 after
   30 s is Heroku's or Gregale's limit.
3. **Check whether the app finished.** If your app logged the request as
   finished after the client got a 504, the app was only slow. If it never
   logged an end, it is stuck, often on a database query or an outgoing call
   with no timeout of its own.

## Timeout limits by platform

| Where                            | Default limit                                   | On timeout                        | Can you raise it?                                                          |
| -------------------------------- | ----------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------- |
| nginx `proxy_pass`               | 60 s between two reads (`proxy_read_timeout`)   | 504                               | Yes                                                                        |
| nginx FastCGI (PHP-FPM)          | 60 s between two reads (`fastcgi_read_timeout`) | 504                               | Yes                                                                        |
| Cloudflare proxy                 | 125 s until the response starts                 | 524                               | Enterprise only, up to 6,000 s                                             |
| AWS Application Load Balancer    | 60 s idle timeout                               | 504                               | Yes, 1 to 4,000 s                                                          |
| AWS API Gateway, REST APIs       | 29 s integration timeout                        | —                                 | Regional and private APIs yes; edge-optimized APIs no                      |
| AWS API Gateway, HTTP APIs       | 30 s at most                                    | —                                 | No                                                                         |
| Vercel Functions (Fluid compute) | 300 s                                           | 504 `FUNCTION_INVOCATION_TIMEOUT` | Up to 800 s on Pro and Enterprise (1,800 s in beta); not on Hobby          |
| Google Cloud Run                 | 300 s                                           | 504                               | Yes, up to 60 minutes                                                      |
| Netlify Functions                | 60 s for synchronous functions                  | —                                 | No                                                                         |
| Heroku                           | 30 s at the router                              | 503, error H12                    | No                                                                         |
| Gregale                          | 30 s for apps                                   | 503 `request_budget_exceeded`     | Yes, per route: up to 60 s on Hobby, 5 minutes on Pro, 15 minutes on Scale |

The limits are from each platform's documentation, checked on 7 December 2026. A dash means the docs don't state the status code.

For one platform in depth, see the [Cloud Run timeout limit](/articles/cloud-run-timeout-limit), [AWS Lambda timeout limit](/articles/aws-lambda-timeout-limit) and [Vercel function timeout](/articles/vercel-function-timeout-limit) guides. Each also covers work that needs longer than one request allows.

## How to fix a 504

### 1. Make the slow request faster

Most 504s are one slow step: a query without an index, a query run once per
row, or an outgoing API call that hangs. Give every outgoing call a timeout
shorter than your proxy's, so the app fails with an error you can read
instead of a 504 from somewhere else.

### 2. Answer now, finish in the background

Work that takes minutes (exports, reports, imports, model calls) doesn't
belong in a request. Accept it, return `202 Accepted` with a job id, and do
the work in a queue or background job. The client polls the job or receives
a webhook when it's done. On Gregale, `gregale invocation run --async` runs
a request this way and can call a webhook on success or failure.

> **On Gregale:** for incoming webhooks, the platform can answer the sender
> itself. A durable webhook endpoint checks the signature (Stripe, GitHub,
> Shopify, Standard Webhooks or your own HMAC), stores the event, answers
> `202 Accepted` and then delivers it to your app, retrying failed deliveries.
> In a production test on 17 December 2026, a signed GitHub delivery to a
> parked app was accepted in 0.32 seconds. See [durable webhooks while scaled to zero](/articles/durable-inbound-webhooks-scale-to-zero).

### 3. Send the response sooner

Some limits stop counting once the response starts. Cloudflare's 125 seconds
and Gregale's request budget run until the first response bytes or headers,
and nginx's `proxy_read_timeout` measures the gap between two reads, not the
whole response. Streaming progress, or sending headers early, keeps those
hops waiting. Platforms that cap the total run time, such as Vercel and Cloud
Run, still stop the request at their limit.

### 4. Raise the limit you control

Raise the limit on the hop that timed out, and keep every outer hop's limit
longer than the one behind it. Otherwise the outer hop gives up first:
behind Cloudflare's 125 seconds, an nginx limit of 300 seconds still fails at 125.

nginx:

```nginx
location /reports/ {
    proxy_pass http://app;
    proxy_read_timeout 300s;
}
```

AWS Application Load Balancer:

```sh
aws elbv2 modify-load-balancer-attributes --load-balancer-arn "$ALB_ARN" \
  --attributes Key=idle_timeout.timeout_seconds,Value=300
```

Google Cloud Run:

```sh
gcloud run services update my-service --timeout=900
```

Vercel, in `vercel.json`:

```json
{ "functions": { "api/report.js": { "maxDuration": 300 } } }
```

Gregale, for one route, with a [budget edge rule](/docs/edge-rules#budget):

```sh
gregale edge rule create --app my-api --kind budget --match-host @app \
  --match-path /report --match-method GET --budget-ms 120000
```

If a route got slow after a release, a test can catch the next one: [load test
in CI against a saved baseline](/articles/load-test-ci-compare-with-baseline).

### 5. Make retries safe

After a 504 the client doesn't know whether the work happened, and the app
may finish it after the proxy gave up; Cloud Run, for one, notes that a
closed connection doesn't stop the container. Clients and users retry, so a
request that charges, sends or creates something should carry an idempotency
key, and the app should do the work once per key.

To see what your customers get when a service you call becomes slow, [make it
slow on purpose in a test copy](/articles/test-app-when-dependency-fails). In
our test, one version of a shop kept them waiting for 20 seconds, and the other
answered in 1.2.

## Give each route its own limit

A search should fail fast, and a report may take a minute. One limit for the whole app can't do
both. On Gregale, two rules at the edge do, without a new deployment:

```sh
gregale edge rule create --app my-api --kind budget --match-host @app \
  --match-path /search --match-method GET --budget-ms 1000
gregale edge rule create --app my-api --kind budget --match-host @app \
  --match-path /report --match-method GET --budget-ms 4000
```

In our test, both routes did two seconds of work. Search answered `503 request_budget_exceeded`, and
report returned its JSON. After `gregale edge rule update` raised the search budget to 4,000 ms, both
returned 200 from the same deployment. The [runnable test](/examples/route-request-budgets.zip) is
also on [GitHub](https://github.com/gregale-dev/per-route-request-timeout).

On Vercel, `maxDuration` does this per function. On nginx, set `proxy_read_timeout` in one `location`.
Heroku and Netlify have one fixed limit. Either way, the server may go on working after the
caller got the error, so don't repeat a request that writes data without an idempotency key.

## How Gregale reports timeouts

Gregale doesn't send its own timeouts as 504. When a request runs past its
budget before the app sends response headers, the caller gets 503 with the
code `request_budget_exceeded` and an `X-Faas-Error-Code` header, so you can
tell a Gregale timeout from a 504 your app or another proxy returned. The
default budget for apps is 30 seconds. A budget edge rule sets a longer or
shorter one [per route](#give-each-route-its-own-limit), up to the plan's maximum.
[Gregale's error reference](/docs/errors) has the other codes.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's [502 and 504](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-502-504/)
and [524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/)
pages, the [nginx proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout),
the AWS Application Load Balancer and API Gateway quota docs, Vercel's function
duration docs, Google's [Cloud Run request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout)
page, Netlify's functions docs and Heroku's [error codes](https://devcenter.heroku.com/articles/error-codes#h12-request-timeout),
checked on 7 December 2026.
