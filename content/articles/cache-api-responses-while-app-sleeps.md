**A cached page can go out to visitors while the app behind it is asleep, so a
busy public route doesn't have to keep a server running.** The part that often
spoils this is the background refresh: each time a cached copy gets old, the
cache asks the app for a new one and wakes it. On Gregale (we run it) one
option limits refreshes to times when the app is awake anyway. In our test the
app slept for five minutes while a visitor asked for the page every ten
seconds, and every request got an answer.

| Time     | What happened                                         | Answer time |
| -------- | ----------------------------------------------------- | ----------- |
| 15:00:09 | App awake; a fresh copy is stored                     |             |
| 15:00:46 | App has gone to sleep; the edge answers from its copy | 0.48 s      |
| 15:05:35 | Still asleep; the copy is 325 seconds old             | 0.49 s      |
| 15:05:45 | The copy has expired; this request wakes the app      | 0.96 s      |

Most of each answer time is the distance between our laptop and the data
center.

## Add the rule

```sh
gregale edge rule create --app my-api --kind cache \
  --match-host @app --match-path /api/prices --cache-methods GET \
  --cache-max-age-seconds 30 \
  --cache-stale-while-revalidate-seconds 300 \
  --cache-stale-if-error-seconds 0 \
  --cache-refresh-only-when-awake
```

Then set a short idle time, so the app can fall asleep between real requests:

```sh
gregale app scale my-api --idle 30
```

What the numbers mean:

- **For 30 seconds** the copy is fresh. The edge serves it and doesn't call the
  app.
- **For the next 300 seconds** the copy is old but still served. If the app is
  awake, one request refreshes it in the background. If the app is asleep,
  nobody wakes it.
- **After 330 seconds** the copy is gone. The next visitor waits for the app to
  wake.

Answers from the edge don't count as activity, so they don't keep the app
awake. A copy can be fresh for up to an hour and served old for up to 5 more
minutes. Edge rules are in beta on every plan, Free included.

## How old may the answer be?

That is the real decision. With the rule above, a visitor can see prices that
are five and a half minutes old. Add the two numbers together and ask whether
that is acceptable for this route.

| Route                       | A sensible start      |
| --------------------------- | --------------------- |
| Documentation, blog, help   | 1 hour + 5 minutes    |
| Product list, public prices | 5 minutes + 5 minutes |
| Stock levels, live scores   | 10 seconds + 0        |
| Anything about one user     | Don't cache it        |

If a change must show at once, clear the copy when you publish:

```sh
gregale edge cache purge my-api --path /api/prices
```

## What is never cached

A request with a cookie or an `Authorization` header goes to the app. So does
one whose answer sets a cookie, says `private` or `no-store`, or is larger than
1 MB. This protects one user's page from being shown to another. It also means a
page that sends a session cookie to everyone gets no benefit. Take the cookie
off public routes first.

## What it saves

An app is billed for the time it runs, not for each request. One request a
minute is enough to keep an app with a one-minute idle time awake all day.

As an example, take a 512 MB app on a public page with steady traffic. Awake
all month, it uses about 370 GB-hours. That is more than the 200 included in
Hobby at $10. With a copy that lasts 65 minutes, the app wakes about once an
hour for the time it needs plus 30 seconds of idle time. That is a few
GB-hours a month. Your numbers depend on how many routes you can cache.

The app's **Wakes** tab shows what woke it, and names the routes that would gain
most from a rule.

## What we tested

We ran this in production on December 22, 2026, with a Node.js 24 app and the
rule above.

- **A fresh copy** was served with the header `x-faas-cache: hit`.
- **An old copy** was served with `x-faas-cache: stale-while-revalidate`. While
  the app was awake, the next visitor got a new one.
- **Asleep:** the app had no running instance for about five minutes. We sent a
  request about every ten seconds and all were answered from the edge.
- **Two copies:** two gateways each held their own copy for a while, made nine
  seconds apart. Two visitors can briefly see different versions.

We didn't test many different addresses at once, or a copy that is cleared while
the app sleeps.

## How the options compare

| Option                | Refresh can wait until the app is awake | Good to know                                       |
| --------------------- | --------------------------------------- | -------------------------------------------------- |
| Gregale cache rule    | Yes, one option                         | Beta; the copy lives in memory near the app        |
| Cloudflare in front   | No, an old copy triggers a request      | Closer to visitors around the world                |
| Cache inside your app | Not applicable: the app must be awake   | Good for expensive queries, not for sleeping       |
| Static files          | No app needed                           | Best when the content changes only when you deploy |

Checked on December 22, 2026.

**Choose another option when:**

- **Your visitors are far from the app.** A global CDN shortens the distance.
  Our cache doesn't.
- **The page never changes between deploys.** Build it as a static file.
- **Every answer is personal.** Make the wake faster instead.

## Check it yourself

1. Create the rule on one public route.
2. Request it twice. The second answer should have `x-faas-cache: hit`.
3. Wait for the app to sleep. `gregale app instances my-api` should be empty.
4. Request the route again. You should get an answer, and the list should stay
   empty.
5. Send a request with a cookie. It must reach the app.

## Sources

Gregale facts come from the run above and
[Serve cached responses without waking a parked app](/docs/cache-keep-app-parked).
Others, checked December 22, 2026:
[Cloudflare revalidation](https://developers.cloudflare.com/cache/concepts/revalidation/).

## Related

- [The response cache on Gregale: what it saves and what it skips](/features/response-cache)
- [Cache API responses at the edge](/articles/declarative-edge-response-cache)
- [Check that a cache was cleared after a deploy](/articles/verify-cdn-cache-refresh-after-deploy)
- [Scale to zero without slow first requests](/articles/scale-to-zero-without-cold-starts)
- [Build a waitlist page that survives launch day](/articles/build-launch-day-waitlist)
- [Serve images without running your app](/articles/serve-images-without-running-your-app)
