**You can close only the checkout of your shop, and leave the rest open.** On Gregale one command
closes a part of your site in under a second, and one command opens it again. You don't change
your code and you don't deploy. People can still look around and compare prices while you
repair the payment.

We tried it on December 26, 2026, with visitors on the site the whole time:

| Part of the shop                    | While the checkout was closed       |
| ----------------------------------- | ----------------------------------- |
| Home page                           | 90 of 90 visits worked              |
| `/checkout`                         | 37 visits got `503` and our message |
| `/checkout/pay`, the call that pays | Closed too                          |
| `/robots.txt`, for search engines   | Worked                              |
| Time to close, and to open again    | Under one second each               |

## Close it

```bash
gregale edge rule create --app my-shop --kind maintenance \
  --match-host @app --match-path '/checkout/**' \
  --maintenance-retry-after-seconds 120 \
  --maintenance-message 'Checkout is closed for ten minutes. Your cart is safe.' \
  --expires-in 10m
```

- **`'/checkout/**'`** closes `/checkout` and everything below it, also for scripts and phone apps
  that call it directly.
- **`@app`** covers every address of your shop.
- **`--maintenance-retry-after-seconds 120`** tells browsers, apps and search engines when to come
  back.
- **`--expires-in 10m`** is your safety net: the rule ends by itself if you forget it. We tried it
  with one minute, and the checkout was open again after 65 seconds. Leave it out if an early
  opening would be dangerous.

A visitor gets a short answer with your message, as JSON. It isn't a designed page. If your shop
page calls the checkout with a script, let the script show the message nicely.

## Look at it

```bash
curl -si https://my-shop.example.com/checkout | grep -i -E '^HTTP|retry-after|closed'
curl -s -o /dev/null -w '%{http_code}\n' https://my-shop.example.com/
```

The first one says `503` and `retry-after: 120`. The second one says `200`.

## Open it again

```bash
gregale edge rule list --app my-shop
gregale edge rule delete RULE_ID --app my-shop
```

## Before you close a checkout

- **What is already running goes on.** The rule stops new requests. A payment that started a
  second earlier still finishes, and so do your background jobs.
- **Your payment company doesn't know about it.** It keeps sending its messages. Don't close the
  address that receives them, or check afterwards that nothing is missing.
- **Close all doors.** Can people also order through an app or a second address? Then close that
  path too.

## Why `503`, and why not the whole site

`503` with `Retry-After` means "back soon", also to search engines. Google itself
[recommends](https://developers.google.com/search/docs/crawling-indexing/pause-online-business)
to limit what a shop can do instead of taking the whole site down. Leave `robots.txt` open, and
don't answer with `404`.

## How other platforms compare

| Platform              | Closing one part of a site                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Gregale**           | One rule for one path: `503`, your message, a time to come back, and an end time                                  |
| **Heroku**            | Maintenance mode shows one page to all visitors of the whole app. It isn't there yet for the newer Fir generation |
| **Render**            | Maintenance mode is for a whole web service, on paid services                                                     |
| **Vercel**            | A firewall rule can refuse a path. The visitor gets `403 Forbidden`                                               |
| **Cloudflare**        | A firewall rule can refuse a path. Your own answer needs Pro or higher                                            |
| **AWS load balancer** | A rule can send a fixed answer, also `503`, for a path                                                            |

Checked on December 26, 2026:
[Heroku maintenance mode](https://devcenter.heroku.com/articles/maintenance-mode),
[Render maintenance mode](https://render.com/docs/maintenance-mode),
[Vercel custom rules](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules),
[Cloudflare custom rules](https://developers.cloudflare.com/waf/custom-rules/create-dashboard/),
[AWS rule actions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-action-types.html).

## Try it on a sample

[Download the example](/examples/checkout-maintenance-without-taking-website-offline.zip), a tiny
shop with a home page, a price page and a checkout. It uses no payment company.

## What it costs

Nothing extra. Maintenance rules are in beta on every plan, Free included. Refused visits don't
start your app. See [pricing](/pricing).

## Related

- [Refuse a broken release before customers see it](/articles/deployment-health-checks)
- [Keep pages up while the database is down](/articles/public-api-cache-origin-503)
- [Undo a bad redirect](/articles/301-redirects-without-redeploying#undo-a-redirect-that-went-wrong)
- [Docs: maintenance rules](/docs/edge-rules#maintenance)
