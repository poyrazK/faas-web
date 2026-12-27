**When your app is asleep and takes a while to start, your visitors see a short "waking up" page
instead of an empty window.** It turns into your app by itself. You don't build it, and you don't
switch it on.

Most visitors never see it. A sleeping app on Gregale usually continues from a saved copy of its
memory, and that takes a fraction of a second. We measured both cases on December 26, 2026, with
a shop that needs 6 seconds to start:

| Who came, and when                                              | What they got                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------- |
| A visitor, while the shop slept                                 | The shop, after 0.6 to 0.8 seconds                                  |
| A visitor, right after we had changed a variable (a full start) | After 2 seconds the waking page, then the shop as soon as it was up |
| A script (`curl`) in the same moment                            | No page. It waited 7 seconds and got the real answer                |

## What the visitor sees

1. Somebody opens your address while the app sleeps.
2. Gregale wakes the app. If that takes less than 1.5 seconds, they simply see your app.
3. If it takes longer, they see "Waking up your app…". The page looks again about every second.
4. When your app answers, it appears in the same window, at the same address. Nobody has to
   press reload.

## Your API never gets that page

Only a browser that opens a page gets it. Everybody else waits for the real answer:

- calls from your own pages (`fetch()`)
- API clients, `curl` and webhooks
- forms that are being sent (`POST`)

So a program that expects JSON never has to deal with a page.

Search engines and caches don't keep it either. It says `Cache-Control: no-store` and
`X-Robots-Tag: noindex, nofollow, noarchive`. If you test your site by script, look for the header
`x-faas-wake-page: 1` to tell it from your own page.

## How did my app wake up?

Every answer says so:

```bash
curl -sI https://my-app.gregale.app/ | grep -i x-faas-wake
```

| Header                  | Meaning                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `x-faas-wake: hot`      | It was already running                                      |
| `x-faas-wake: restored` | It continued from its saved memory. This is the normal case |
| `x-faas-wake: cold`     | It started from the beginning                               |

A start from the beginning happens after you change a variable, for example. The next time, it
has a saved copy again. `gregale app wake-timeline my-app` shows each step, and whether a visitor
saw the page.

## If nobody should ever wait

Keep one copy awake. You can keep an instance running on any paid plan, and it costs the same as
any other running time:

```bash
gregale app my-app --min 1   # always keep 1 instance warm
gregale app my-app --min 0   # let it sleep again
```

Or only during your office hours:
[keep it awake on a schedule](/docs/scale-to-zero-keep-warm).

## How other platforms compare

| Platform                 | Somebody opens an app that is asleep                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Gregale**              | Usually the app itself in well under a second. After 1.5 seconds, a waking page that turns into the app              |
| **Render (free)**        | A loading page, for about one minute                                                                                 |
| **Railway (serverless)** | A short wait. Railway says that the first request may get a `502 Bad Gateway`                                        |
| **Fly.io**               | A wait without a page: a few hundred milliseconds for a suspended machine, about 2 seconds or more for a stopped one |

Our own benchmark measures only the part inside the platform:
100 snapshot restores of a 256 MiB app took 95 ms at the median and 138 ms at p95. The times in
the first table are from a laptop, with the internet in between.

Checked on December 26, 2026:
[Render](https://render.com/docs/free),
[Railway](https://docs.railway.com/deployments/serverless),
[Fly.io](https://docs.fly.io/launch/autostop-autostart).

## What it costs

Nothing. The waking page is part of every plan, Free included. While your app sleeps, it uses no
running time. Hobby is $10 a month, Pro $30 and Scale $99. See [pricing](/pricing).

## Related

- [Let an app sleep without slow first visits](/articles/scale-to-zero-without-cold-starts)
- [Wake several services at the same time](/articles/chained-cold-starts-wake-services-together)
- [Why an app doesn't fall asleep](/articles/why-app-not-scaling-to-zero)
- [Docs: the waking page](/docs/scale-to-zero-wake-page) and
  [make the first request faster](/docs/scale-to-zero-faster-wakes)
