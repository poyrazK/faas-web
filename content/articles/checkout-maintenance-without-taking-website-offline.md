To put only checkout in maintenance mode, return **HTTP 503 with `Retry-After`** on the checkout route and leave the rest of the website online. On Gregale, a hostname-and-path edge rule can do that without a code change or a redeploy. Your customers can still browse pricing and docs while you work on checkout.

[Download the runnable example](/examples/checkout-maintenance-without-taking-website-offline.zip)

## 1. Decide what needs to pause

Start with the smallest scope. This demo pauses exactly `/checkout` while `/pricing` and `/robots.txt` keep serving. It uses no payment provider and does not process orders.

On a real app, the checkout page, order submission API, and any background jobs may be separate. Inventory every entry point that must stop accepting new orders, and test its path and method. A browser page alone might not block a client calling the API directly. An edge rule does not stop work already in flight, cancel a worker, or prevent an external service from charging a customer. Handle those separately if your maintenance needs it.

Google recommends limiting functionality instead of taking the entire site down for a temporary interruption. Keep normal pages and `robots.txt` reachable rather than replacing them with a maintenance response, a 404, or a `noindex` tag. See [Google Search Central’s temporary-closure guidance](https://developers.google.com/search/docs/crawling-indexing/pause-online-business).

## 2. Add an expiring edge rule

From the example directory, deploy once with the [Gregale CLI](/docs/install). Use a fresh test app.

```bash
APP='replace-with-a-new-demo-app'
gregale deploy --name "$APP" --source=worktree
HOST='replace-with-the-host-printed-by-deploy'
gregale --json release traffic status "$APP"
```

Record the serving deployment UUID. Before changing anything, make sure `/checkout`, `/pricing`, and `/robots.txt` all return 200. Then add the [maintenance edge rule](/docs/edge-rules#maintenance):

```bash
gregale edge rule create --app "$APP" --kind maintenance \
  --match-host "$HOST" --match-path /checkout \
  --maintenance-retry-after-seconds 120 \
  --maintenance-message 'Checkout is briefly paused. Please try again in 2 minutes.' \
  --expires-in 10m
```

Save the returned rule ID. The rule matches the named hostname. If the same checkout is reachable through a second hostname or another route, plan for that address explicitly. `Retry-After: 120` is a hint to retry in 120 seconds, not the timespan of the rule or a promise that checkout is back at that time. The expiration is a separate backstop; choose it deliberately, especially if reopening early would be unsafe.

## 3. Verify the pause, then reopen checkout

Request all three paths. Use the application's usual request authorization if the test app is private.

```bash
curl -sS -D - -o /dev/null "https://$HOST/checkout"
curl -sS -D - -o /dev/null "https://$HOST/pricing"
curl -sS -D - -o /dev/null "https://$HOST/robots.txt"
```

Checkout should return **503** with **`Retry-After: 120`**. The other two should still return **200**. This edge rule sends a problem response with the configured message; it does not replace your page with a styled HTML screen. If your store needs one, build that experience separately and keep the temporary HTTP status correct.

When it's safe to reopen, remove only the rule you created:

```bash
gregale edge rule delete RULE_ID --app "$APP"
curl -sS -D - -o /dev/null "https://$HOST/checkout"
gregale --json release traffic status "$APP"
```

Confirm checkout is back to 200, the other paths still work, and the serving deployment UUID hasn't changed.

## How other platforms compare

| Platform                          | Pausing one route with a maintenance response                                                                                                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                       | A `maintenance` edge rule on a hostname and path answers `503` with `Retry-After` and your message, and can expire on its own; other paths keep serving, with no code change or redeploy  |
| **Heroku**                        | Maintenance mode serves a static maintenance page to every visitor of the app, not to one route, and is not yet available for Fir-generation apps                                         |
| **Render**                        | Maintenance mode, for paid web services only, answers every request to the service with `503` and your maintenance page                                                                   |
| **Cloudflare**                    | A WAF custom rule can match a path and block it; on Pro plans and above the block can carry a custom HTML, text, JSON or XML response with a status code from 400 to 499 (403 by default) |
| **Vercel**                        | WAF custom rules, on all plans, can match a request path and deny it; a rule takes effect immediately and doesn't need a redeploy                                                         |
| **AWS Application Load Balancer** | A listener rule's fixed-response action returns a 2XX, 4XX or 5XX status code and an optional message instead of forwarding the request to a target                                       |

Checked against each vendor's public documentation on December 4, 2026:
[Heroku maintenance mode](https://devcenter.heroku.com/articles/maintenance-mode),
[Render maintenance mode](https://render.com/docs/maintenance-mode),
[Cloudflare WAF custom rules](https://developers.cloudflare.com/waf/custom-rules/create-dashboard/),
[Vercel WAF custom rules](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules),
[AWS listener rule actions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-action-types.html).
Gregale: [Maintenance rules](/docs/edge-rules#maintenance).

## Hosted test results

On one disposable private Gregale app on Scale, authenticated GETs returned:

| Path          | Before | During maintenance      | After removing the rule |
| ------------- | ------ | ----------------------- | ----------------------- |
| `/checkout`   | 200    | 503, `Retry-After: 120` | 200                     |
| `/pricing`    | 200    | 200, unchanged body     | 200, unchanged body     |
| `/robots.txt` | 200    | 200, unchanged body     | 200, unchanged body     |

The same deployment UUID stayed at 100% traffic throughout. We removed the rule deliberately and verified checkout recovered. We did not test expiration by waiting, a payment workflow, anonymous ingress, or indexing.

For deployment-related changes rather than a short operational pause, see [how to verify the release serving production](/articles/verify-production-deployment).
