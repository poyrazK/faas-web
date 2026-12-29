**On Gregale you see which pages your visitors open, where they come from and what goes wrong,
without a script on your pages.** Gregale counts each request in front of your app. So it also
works for an API, for bots, and for visitors with an ad blocker. It saves no cookie, no IP address
and no request body.

We tried it on December 26, 2026. We sent 190 visits to a small shop, and we knew exactly what
they were. A few minutes later we asked Gregale:

| Question                                | We sent              | Gregale said                        |
| --------------------------------------- | -------------------- | ----------------------------------- |
| How many came from Hacker News?         | 40                   | `news.ycombinator.com` 40           |
| How many came from Google?              | 23                   | `www.google.com` 23                 |
| How many came from ChatGPT?             | 15                   | `chatgpt.com` 15                    |
| How many requests for an order failed?  | 5 of 50              | `GET /api/orders/{id}` 50, 5 errors |
| Which page is slow?                     | The checkout, 400 ms | `GET /api/checkout`, 402 ms         |
| How many were bots?                     | 12                   | `bot` 12                            |
| How many asked for a page that is gone? | 3                    | `404` 3                             |

Every number was right.

## Ask your questions

```bash
gregale metric requests my-shop --since 24h --by route           # which pages
gregale metric requests my-shop --since 24h --by referrer_host   # from which website
gregale metric requests my-shop --since 24h --by country         # from which country
gregale metric requests my-shop --since 24h --by ua_family       # browser, bot or script
gregale metric requests my-shop --since 24h --by status          # what went wrong
```

There is nothing to install and nothing to deploy. You also find the counts in the dashboard.

## What an answer looks like

This is our shop, by page:

| Page                   | Requests | Errors | Half were faster than | 95% were faster than |
| ---------------------- | -------: | -----: | --------------------: | -------------------: |
| `GET /pricing`         |       51 |      0 |                  6 ms |                10 ms |
| `GET /api/orders/{id}` |       50 |      5 |                  1 ms |                 2 ms |
| `GET /blog/launch`     |       39 |      0 |                  1 ms |                 2 ms |
| `GET /`                |       25 |      0 |                  1 ms |                 1 ms |
| `GET /api/checkout`    |       15 |      0 |                402 ms |               403 ms |

- **Orders are one line.** We opened 50 different orders. Gregale made one row of them,
  `/api/orders/{id}`, so you see at once that every tenth order fails.
- **The slow page stands out.** All other pages take a few milliseconds.
- **One more visit.** `/pricing` shows 51, because we opened it once ourselves before the test.

The times are measured in front of your app. The way over the internet to your visitor isn't in
them.

## What people use it for

- **You're on Hacker News, or somebody shares your page.** `--by referrer_host` says who sends the
  visitors, and `--by route` says which page they read.
- **A customer says that something is broken.** `--by status` shows if it's one customer or all of
  them. Then [find the log lines of that request](/articles/find-logs-for-one-failed-request).
- **Your traffic doubled.** `--by ua_family` shows if they are people. If they aren't,
  [stop the bots](/articles/stop-bot-traffic-cloud-bill-shock).
- **You had a bad hour.** `--since` and `--until` look at exactly that time.

## What it doesn't do

- It counts requests, not people. A page that loads 20 files is 20 requests.
- It knows the website that a visitor came from, but not the exact page there.
- It doesn't keep the history for long: 3 days on Hobby, 7 on Pro and 14 on Scale.
- A visit that another CDN answers in front of Gregale never arrives, so it isn't counted.

If you want visitors, visits and funnels over months, use a web analytics tool as well.

## How other platforms compare

| Platform                     | How it counts          | What you see                                                       | How long                                           |
| ---------------------------- | ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------- |
| **Gregale**                  | In front of the app    | Page, website, country, client and status, with errors and times   | 3, 7 or 14 days                                    |
| **Vercel Web Analytics**     | A script on your pages | Visitors and page views                                            | 50,000 events a month included on Hobby            |
| **Vercel Observability**     | On the platform        | Most numbers need Observability Plus, a paid extra                 | 12 hours on Hobby, 1 day on Pro, 30 days with Plus |
| **Netlify Web Analytics**    | On the platform        | Page views, top pages and places                                   | Up to 30 days                                      |
| **Cloudflare Web Analytics** | A script on your pages | Page, website, country, browser and device                         | We didn't compare it                               |
| **Render**                   | On the platform        | Requests, by host and path. Some parts and response times need Pro | Depends on the plan                                |
| **Railway**                  | On the platform        | Requests by path and status, with a query language                 | We didn't compare it                               |

Checked on December 26, 2026:
[Vercel Web Analytics](https://vercel.com/docs/analytics/limits-and-pricing),
[Vercel Observability](https://vercel.com/docs/observability),
[Netlify Web Analytics](https://docs.netlify.com/manage/monitoring/web-analytics/overview/),
[Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/data-metrics/dimensions),
[Render metrics](https://render.com/docs/service-metrics),
[Railway RailQL](https://docs.railway.com/observability/railql).

## What it costs

It's part of the paid plans, without a price per visit. Hobby costs $10 a month, Pro $30 and Scale
$99. The Free plan keeps no request analytics. See [pricing](/pricing).

## Related

- [Which page uses the most memory and CPU](/articles/find-which-app-endpoint-drives-cloud-bill)
- [Get told about errors without an SDK](/articles/error-tracking-without-sdk-grouped-issues)
- [Send your logs to your own log service](/articles/log-drains-forward-app-logs)
- [Metrics and logs on Gregale](/features/metrics-and-logs) and the [data processing terms](/docs/dpa)
