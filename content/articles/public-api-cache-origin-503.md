**Your public pages can stay up while your database is down.** Gregale keeps a copy of an answer
and shows it to the next visitors. If your app can't make a new one, visitors still get the last
good copy for up to five more minutes.

We tried it on December 26, 2026. A small shop app needs a database for every page. We saved
copies of `/prices`, left `/stock` alone, and took the database away for 77 seconds:

| While the database was down | `/prices`, with a copy | `/stock`, without a copy |
| --------------------------- | ---------------------- | ------------------------ |
| Visits                      | 38                     | 15                       |
| Got the page                | **38**                 | **0**, all `503`         |
| Age of the page             | At most 75 seconds     |                          |
| After the database was back | New page within 2 s    | Worked at once           |

## Turn it on

```bash
gregale edge cache GET /prices for 15s --app my-shop \
  --stale-while-revalidate 5m --stale-if-error 5m
```

In plain words:

- **`for 15s`**: for 15 seconds, everybody gets the same copy. The app isn't asked.
- **`--stale-while-revalidate 5m`**: after that, visitors still get the copy at once, and Gregale
  asks the app for a new one in the background. **This is the part that carried us through the
  outage.** The app answered `503` in the background, so the good copy stayed.
- **`--stale-if-error 5m`**: a second net for the case that the app can't be started at all.

The first time can be up to one hour, and each of the other two up to five minutes. Choose times
that fit the page: a price list can be a few minutes old, a stock count maybe not.

## One setting makes the difference

We also tried the outage without `--stale-while-revalidate`, with a copy that was good for 30
seconds. As soon as the copy ran out, visitors got the app's `503`. The reason: the app was
running, and `503` was its real answer. `--stale-if-error` alone doesn't replace an answer of a
running app.

| Setting                         | A short outage                | A longer outage                           |
| ------------------------------- | ----------------------------- | ----------------------------------------- |
| Copy only                       | Page stays up while it's good | `503` when the copy runs out              |
| Copy + `stale-while-revalidate` | Page stays up                 | Page stays up for the copy's time + 5 min |
| No rule                         | `503`                         | `503`                                     |

## Check that it works

```bash
curl -s -o /dev/null -D - https://my-shop.example.com/prices | grep -i -E '^HTTP|x-faas-cache|^age'
```

| `x-faas-cache`           | Meaning                                                  |
| ------------------------ | -------------------------------------------------------- |
| `hit`                    | A copy that is still good                                |
| `stale-while-revalidate` | An older copy. A new one is being made in the background |
| Not there                | The answer came from your app                            |

`age` is the age of the copy in seconds.

When you change a price, don't wait for the copy to run out:

```bash
gregale edge cache purge my-shop --path /prices
```

## What isn't saved

- Requests with a cookie or an `Authorization` header always go to the app, so nobody sees
  another customer's page.
- Answers with `Set-Cookie`, `Cache-Control: private` or `no-store` aren't saved, and neither are
  answers over 1 MiB.
- Only `GET` and `HEAD`. An order is never answered from a copy.
- If there is no copy yet, there is nothing to show. A new release also starts with empty copies.

## Try it yourself

[Download the example](/examples/api-edge-scenarios.zip) and open its `stale-cache` folder. It is
the harder test, without `stale-while-revalidate`: it shows how the app's own `503` reaches a
client, and how you see that the app is back.

## How other platforms compare

| Platform              | The app answers with an error                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale**           | `stale-while-revalidate` keeps showing the copy, up to 5 minutes past its time. `stale-if-error` is only for an app that can't start |
| **Vercel**            | `stale-if-error` in `Cache-Control` shows the old copy for a `500`, a network failure or a DNS error                                 |
| **Cloudflare**        | `stale-if-error` shows the old copy for `500`, `502`, `503` and `504`, unless Always Online is on                                    |
| **Amazon CloudFront** | Knows both settings, from your app's `Cache-Control` header                                                                          |
| **Netlify**           | Has `stale-while-revalidate`, set in a header by your code                                                                           |
| **Render**            | Saves static files for paid web services, and knows both settings                                                                    |

On the others, your app sends a header. On Gregale it's a rule outside your code, and the time is
at most five minutes. If you need an old copy for hours, a CDN such as Cloudflare or CloudFront
in front of the app fits better.

Checked on December 26, 2026:
[Vercel cache headers](https://vercel.com/docs/caching/cache-control-headers),
[Cloudflare cache control](https://developers.cloudflare.com/cache/concepts/cache-control/),
[CloudFront expiration](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html),
[Netlify caching](https://docs.netlify.com/build/caching/caching-overview/),
[Render web service caching](https://render.com/docs/web-service-caching).

## What it costs

Saved copies are in beta on Hobby ($10 a month), Pro ($30) and Scale ($99). There is no price per
copy or per request. An answer from a copy doesn't use running time. See [pricing](/pricing).

## Related

- [Answer from a saved copy while the app sleeps](/articles/cache-api-responses-while-app-sleeps)
- [Set how long each page is saved](/articles/declarative-edge-response-cache)
- [What a 503 means, and how clients should retry](/articles/503-service-unavailable)
- [Docs: response cache](/docs/cache)
