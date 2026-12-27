**You can cache an API route on Gregale with one command, without setting up Cloudflare or
Varnish.** Gregale keeps a copy of the answer in front of your app and gives it to the next
visitors. Your app does less work, and it can even stay asleep while people read. Requests
with a login are never served from the cache. The cache is in beta, from the Hobby plan ($10
a month).

We tried it on December 26, 2026 with a product page of a small shop, kept for 30 seconds:

| What we did                                         | What happened                                               |
| --------------------------------------------------- | ----------------------------------------------------------- |
| Sent 224 requests in about a minute                 | 5 reached the app. The cache answered the rest              |
| Left the app alone until it slept, then asked again | The answer came in half a second, and the app stayed asleep |
| Cleared one product by its name                     | The next visitor got a fresh answer from the app            |
| Asked with a login header, then with a cookie       | Both went to the app every time                             |
| Asked for the same page with another `?query`       | It was kept as a separate copy                              |

## The one command

```bash
gregale edge cache GET /products/:id for 30s \
  --stale-while-revalidate 2m --stale-if-error 0s \
  --refresh-only-when-awake --app my-shop
```

In plain words:

- **`for 30s`**: for 30 seconds, everyone gets the same copy.
- **`--stale-while-revalidate 2m`**: for two more minutes, people still get the old copy at
  once, and Gregale fetches a new one in the background.
- **`--refresh-only-when-awake`**: skip that background fetch if the app is asleep. Without
  it, a quiet visit can wake the app just to refresh a copy.
- **`--stale-if-error 0s`**: if the app is failing, don't hide it behind old answers. For a
  catalog you may want the opposite. `5m` keeps the page up for five minutes while you fix
  the app.

You don't change your code for this. Each response says where it came from:

```bash
curl -sI https://my-shop.gregale.app/products/42 | grep -i 'x-faas-cache\|age'
# x-faas-cache: hit
# age: 12
```

## Clear one product when it changes

Waiting 30 seconds is fine for most pages. For a price it may not be. Let your app put a
name on each answer:

```js
app.get('/products/:id', async (req, res) => {
  res.set('Cache-Tag', 'product:' + req.params.id);
  res.json(await findProduct(req.params.id));
});
```

Then clear that name after you save a change:

```bash
gregale edge cache purge my-shop --tag product:42
```

This removes every copy with that name, on every route. You can also clear one path with
`--path '/products/*'`, or the whole app. Visitors never see the `Cache-Tag` header. A new
release clears the old copies for you, so nobody gets last week's version.
[Check that visitors really get the new version](/articles/verify-cdn-cache-refresh-after-deploy)
has a test for your pipeline.

## Why it won't show one customer's data to another

This is the classic mistake with a cache: a signed-in answer is kept, and the next visitor
gets it. Gregale's rules for this are fixed:

- A request with an `Authorization` header or any cookie always goes to your app.
- An answer with `Set-Cookie`, or with `Cache-Control: private` or `no-store`, is never
  kept.
- The host, the path, the full query and the language count, if you ask for the language
  with `--vary-on Accept-Language`.

There is one thing it can't know. If a page shows private data to anyone who has the link,
without a login, don't put a cache rule on it.

## Good to know

- **Only `GET` and `HEAD`**, and answers up to 1 MiB. Put bigger files in object storage.
- **It sits next to your app, in one region.** It takes work off your app. It doesn't bring
  the answer closer to a visitor on another continent, as a worldwide CDN does.
- **Copies live in memory.** They can disappear at any time, and then your app answers.
- **Several first visitors at once can all reach the app.** In our test four did, because
  they arrived before the first answer was ready.
- **Rules per app:** 1 on Hobby, 5 on Pro and 20 on Scale. One rule can cover many pages,
  as `/products/:id` does.
- Answers from the cache count toward your monthly traffic, and use no compute.

## Compared with other ways to cache an API

| Where                         | What you do for a JSON answer                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| **Gregale**                   | One command for each route. You can clear one name or one path                         |
| **Vercel**                    | Send `Cache-Control` with `s-maxage` from the function. You can clear one name         |
| **Railway**                   | Turn on the CDN, then send `max-age` or `s-maxage`. You can't clear a single address   |
| **Render**                    | The page describes caching for files such as images and documents, not for API answers |
| **Google Cloud Run**          | Put a load balancer with Cloud CDN in front of the service                             |
| **Cloudflare, set up by you** | Point your domain there and add a rule, because JSON is not cached by default          |

Checked against each vendor's public documentation on December 26, 2026:
[Vercel](https://vercel.com/docs/caching/cdn-cache),
[Railway](https://docs.railway.com/networking/cdn),
[Render](https://render.com/docs/web-service-caching),
[Cloud Run with Cloud CDN](https://docs.cloud.google.com/cdn/docs/setting-up-cdn-with-serverless),
[Cloudflare](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/).

If your visitors live all over the world and the answers are public, a worldwide CDN such as
Cloudflare's is the better tool.

## Is it worth it for your app?

It helps most when many people ask for the same thing: a catalog, a price list, public
settings, a status page. It does nothing for a dashboard where everyone sees their own data.

To see how long an app can sleep behind the cache, read
[serve cached pages without waking your app](/articles/cache-api-responses-while-app-sleeps).
Every option is in [cache responses](/docs/cache), next to the other
[edge rules](/docs/edge-rules). [How sleeping works](/docs/scale-to-zero) and
[what each plan costs](/pricing) explain the rest.

For a short overview with a measured run, see [the response cache on Gregale](/features/response-cache).
