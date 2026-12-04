**No. Heroku isn’t shutting down, and it hasn’t announced an end date for the
platform. On February 6, 2026 it moved to a sustaining engineering model,
focused on stability, security, reliability and support rather than new
features. Customers who pay by card kept the same prices and service, and
existing enterprise contracts continue, but new customers can no longer sign
one. The deadline that does reach running apps is the Heroku-22 stack: since
November 1, 2026 some of its builds fail on purpose, and from May 1, 2027 an
app on it can’t be deployed at all.**

_Gregale publishes this page. Heroku’s facts come from its own pages, checked
on December 4, 2026:
[An Update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/),
the [Heroku-22 end-of-life FAQ](https://help.heroku.com/NQNCQTEJ/heroku-22-end-of-life-faq),
[Heroku stacks](https://devcenter.heroku.com/articles/stack), the
[Dev Center changelog](https://devcenter.heroku.com/changelog) and
[Heroku pricing](https://www.heroku.com/pricing). Gregale’s come from its
[plans page](/docs/plans), and its numbers from a test we ran on December 4._

## What changed in February 2026

On February 6, 2026, Heroku published
[An Update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/). It
said Heroku is moving to a sustaining engineering model focused on
“stability, security, reliability, and support.”

| Who or what                  | What Heroku said                                                                |
| ---------------------------- | ------------------------------------------------------------------------------- |
| New features                 | No longer the focus: the model is about running what exists                     |
| Card customers, new and old  | No changes to pricing, billing, service or day-to-day usage                     |
| Existing enterprise accounts | Subscriptions and support contracts continue to be honored                      |
| New enterprise customers     | Enterprise Account contracts are no longer offered                              |
| Shutting down                | The post names no end date, and Heroku hadn’t announced one by December 4, 2026 |

Heroku still ships updates. In the month to December 3, 2026 its changelog
made Node.js 26 and Python 3.15 the default versions and updated the
Heroku-22, Heroku-24 and Heroku-26 stacks.

## The Heroku-22 deadline

Heroku-22 is the stack built on Ubuntu 22.04. Heroku deprecated it on May 20,
2026, and is phasing out its builds:

| Date             | What happens to an app on Heroku-22                                         |
| ---------------- | --------------------------------------------------------------------------- |
| November 1, 2026 | The first build of each app in every 30 days fails with a deprecation error |
| February 1, 2027 | The first build in every 7 days fails                                       |
| April 1, 2027    | The first build in every 24 hours fails                                     |
| April 30, 2027   | End of life: no more security updates, and only limited support             |
| May 1, 2027      | No more builds at all, including Review Apps and Heroku CI                  |

An app already running on Heroku-22 keeps running after these dates, and
config vars, scaling, restarts and one-off dynos keep working. What stops is
deploying new code, and Heroku says the May 1 date has no exceptions.

To stay on Heroku, move the app to a newer stack: Heroku-24 is the default
and is supported through April 2029, and Heroku-26 through April 2031.
`heroku stack:set heroku-24 -a your-app` sets the stack for the next build,
and the next deploy rebuilds the app on it. Test that build first, since a
newer Ubuntu can change system libraries your dependencies link against.

## Should you move off Heroku?

- **Stay if the app is stable and on Heroku-24 or Heroku-26.** Sustaining
  engineering means Heroku keeps it running and patched. If what you need
  exists on Heroku today, nothing in the February update forces a move.
- **Plan a move if you need an enterprise contract.** New customers can no
  longer sign one, so a company coming to Heroku now can only pay by card.
- **Compare hosts if you’re stuck on Heroku-22.** Moving to a newer stack
  means testing a rebuild either way, so it’s a natural point to check what
  the same app would cost and do elsewhere.
- **Compare hosts if you’re waiting on new features.** Heroku has said it
  is focusing on stability rather than new features, so don’t plan around
  ones it doesn’t have today.

Heroku’s card prices didn’t change with the update. Every process is a dyno
billed by the month: Basic is $7 for 0.5 GB and stays up, Standard-1X is $25,
and the smallest Heroku Postgres plan, Essential-0, is $5. A web dyno and a
worker on Basic plus Essential-0 is $19 a month, and $55 on Standard-1X. Our
[Heroku alternatives](/articles/heroku-alternatives) page compares the
platforms teams move to, and [Is Heroku free?](/articles/is-heroku-free)
covers the cheapest Heroku plans.

## Where Gregale fits

Gregale reads a Heroku `Procfile` as it is: `web:` is the start command and
`release:` runs before the new version takes traffic. On December 4, 2026 we
deployed Heroku’s own sample app,
[heroku/node-js-getting-started](https://github.com/heroku/node-js-getting-started),
with `gregale deploy` and no changes. Gregale found the `web` command in the
`Procfile`, picked Node.js 22 from the `engines` field in `package.json`, and
served the app 88 seconds after the deploy started, build included.
It ran on a 512 MB instance:

- **Parked and woken, 6 runs:** the snapshot restored in 56 to 83 ms, and
  the first byte of the response left 169 to 200 ms after the request
  reached Gregale, by the app’s wake timeline. From a laptop in Istanbul, a
  parked app sent its first byte in 0.62 to 0.68 seconds, against 0.47 to
  0.49 seconds once it was running.
- **Cold boot, 3 runs:** 0.66 to 0.74 seconds from a fresh boot of the
  microVM to the app’s first passing readiness check.

The Hobby plan is $10 a month for 5 apps with 512 MB each, 200 GB-RAM-hours,
and 1 managed Postgres database with 1 GiB of storage and 25 CU-hours of
compute. An app parks after 1 minute idle and holds no memory while parked,
so the GB-RAM-hours go to the time it runs. A worker that runs all month
uses them the whole time, so even a 256 MB worker takes most of the 200.

Some Heroku pieces don’t carry over one for one. Apps that switch production
settings on Heroku’s `DYNO` variable, as Heroku’s Python sample app does, need
a variable of your own instead. Gregale has no managed Redis, so keep an
external one, and Heroku Scheduler becomes a Gregale cron. A new release
of an app that already serves traffic goes out to 1% of requests first and
rolls back on its own if it returns errors, where on Heroku a rollback is a
command you run. Every paid plan also starts with a monthly spend cap.

To move an app, our [Heroku migration guide](/docs/migrate-from-heroku) maps
each Heroku piece to Gregale’s and covers config vars and copying Heroku
Postgres, and [Gregale vs Heroku](/vs/heroku) compares the two side by side.

## What we verified

Heroku’s blog post, Heroku-22 FAQ, stacks page, changelog and pricing page on
December 4, 2026. We didn’t run an app on Heroku for this page. Gregale’s
plans are from its plans page that day, and the numbers from our own test
of Heroku’s sample app, after which we deleted the test app.
