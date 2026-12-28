**Your website and your API can share one address, and still be two apps that you release on their
own.** Visitors open `my-shop.com`. Everything under `my-shop.com/api/` goes to the API app. On
Gregale that's one rule: no Nginx, no proxy to run, and no CORS errors in the browser.

We tried it on December 26, 2026. We released a new version of the API while people used the site:

| During the release of the API | Requests | Worked | What changed                               |
| ----------------------------- | -------: | -----: | ------------------------------------------ |
| `/api/status`, the API        |      100 |    100 | From version 1 to version 2, in 48 seconds |
| `/`, the website              |      100 |    100 | Nothing. It got no new release             |

## Set it up

You have two apps, `my-shop` and `my-api`. Tell the shop where `/api/` goes:

```bash
gregale edge rule create --app my-shop --kind route \
  --match-host @app --match-path '/api/**' --route-target-slug my-api
```

It worked after half a second in our test, without a release of either app. Check it:

```bash
curl https://my-shop.example.com/api/status   # the API answers
curl https://my-shop.example.com/apiary       # still the shop
```

In your website, use short addresses:

```js
const status = await fetch('/api/status').then((r) => r.json());
```

The browser only sees one website, so it doesn't ask for permission first. That's why there are no
CORS settings, and why cookies of the site also reach the API.

## Things to know

- **The path stays as it is.** The API gets `/api/status`, not `/status`. If your API doesn't know
  the `/api` in front, add a [rewrite rule](/docs/edge-rules#rewrite).
- **The API keeps its own address.** The rule doesn't hide it. If only the shop may call the API,
  [protect the API](/articles/password-protect-app-basic-auth-ip-allowlist) too.
- **The rules of the API count for `/api/`.** A limit or a sign-in check with `@app` on the shop
  doesn't cover the part that goes to the API. Put it on the API, or on the host name itself.
- **Both apps must be yours,** or belong to the same organization. A key for only one app can't
  make this rule.
- **Release in the right order.** Two apps mean two releases. Teach the API the new thing first,
  and then the website. If both must change together, see
  [release several services in order](/articles/atomic-multi-service-releases).

With an API key you can also send the rule as JSON to `POST /v1/apps/my-shop/edge-rules`. The part
that names the target is `"action": { "target_app_slug": "my-api" }`.

## Example: React and FastAPI

Vite's `server.proxy` works only on the development server. It isn't part of the build, so
`/api` returns a 404 or a page of HTML after you deploy. The route rule takes its place:

```bash
gregale deploy --source=worktree --path frontend --name my-web
gregale deploy --source=worktree --path backend --name my-api
gregale edge rule create --app my-web --kind route \
  --match-host @app --match-path '/api/**' --route-target-slug my-api
```

Then check two addresses that don't exist. The first answer should be JSON from FastAPI, the
second a 404 from the frontend:

```bash
curl -i https://my-web.gregale.app/api/absent
curl -i https://my-web.gregale.app/assets/absent.js
```

If you get a page of HTML with a `200`, the frontend's fallback is catching `/api`. We ran this in
Chromium with two apps: the page read JSON from FastAPI without a redirect or a CORS header, and a
new release of the API changed the answer while the frontend stayed as it was.
[Get the starter](https://github.com/gregale-dev/react-fastapi-same-domain)
([ZIP](/examples/react-fastapi-same-domain.zip)).

## When one app is enough

If one person works on a small site, put both into one app. You have one release and nothing to
connect. Two apps are better when the API changes more often than the site, when both use
different languages, or when the API needs more memory.

## How other platforms compare

| Platform       | A website and a separate API on one address                                                |
| -------------- | ------------------------------------------------------------------------------------------ |
| **Gregale**    | One rule, by path. It's outside of both apps and works without a release                   |
| **Vercel**     | A rewrite in `vercel.json` can send `/api/` to another address. The browser doesn't see it |
| **Netlify**    | A line in `_redirects` with the status `200` sends `/api/*` to another address             |
| **CloudFront** | You add the API as a second origin, and a path pattern that leads to it                    |
| **Fly.io**     | Your app answers with a `fly-replay` header that names the other app                       |

Checked on December 26, 2026:
[Vercel rewrites](https://vercel.com/docs/routing/rewrites),
[Netlify rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/),
[CloudFront cache behaviors](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/DownloadDistValuesCacheBehavior.html),
[Fly.io request routing](https://docs.fly.io/networking/dynamic-request-routing).

## Try it on a sample

[Download two small Python apps](/examples/same-origin-frontend-api.zip) with a script that makes
both, adds the rule, releases a new API and cleans up again.

## What it costs

Nothing extra. Route rules are in beta on every plan, Free included. You pay for the running time
of both apps, and each one sleeps on its own. Hobby is $10 a month, Pro $30 and Scale $99. See
[pricing](/pricing).

## Related

- [Fix CORS errors when you need two addresses](/articles/fix-cors-errors-without-changing-backend-code)
- [Wake two sleeping services together](/articles/chained-cold-starts-wake-services-together)
- [Docs: route rules](/docs/edge-rules#route)
