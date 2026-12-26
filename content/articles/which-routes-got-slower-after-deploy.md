**Compare each route with the same route on the previous version, not the whole
app with yesterday.** One slow route disappears in an average. Gregale (we make
it) does this comparison after every deployment without any setup. When we
released a version with one slow route and one failing route, it listed both by
name about a minute after our test traffic ended, and it had already put the old
version back by itself. The feature is in beta on Hobby, Pro and Scale.

```sh
gregale debug regressions my-api
```

This is what it showed in our run, shortened:

| Route           | Problem | Before | After  | Requests affected |
| --------------- | ------- | ------ | ------ | ----------------- |
| `GET /checkout` | errors  | 0%     | 21.88% | 35                |
| `GET /search`   | latency | 10 ms  | 270 ms | 160               |

The times are p95: 95 out of 100 requests were faster than that.

## Why the average hides it

Say your app gets 10,000 requests an hour, and 200 of them are searches. A new
version makes search 27 times slower, from 10 ms to 270 ms. The average for the
whole app goes up by about 5 ms. Nobody looks at a chart and sees that.

Comparing with yesterday doesn't work well either. Monday is different from
Sunday, and a campaign changes everything. The previous **version**, on the same
route, is the fair comparison.

## What counts as slower

Gregale checks every five minutes. It reports a route only when there is enough
proof, so one slow request never raises an alarm:

| Kind    | Reported when                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| Latency | p95 is at least 1.2 times the old one, over at least 100 slower requests                                         |
| Errors  | Server errors rose by 5 percentage points and at least doubled, with 10 failures and 50 requests on each version |

This also tells you when it **won't** help. A route that gets 20 requests a day
doesn't reach these numbers. For routes like that, test the new version yourself
[before any user gets it](/articles/test-new-version-in-production-before-users).

## Find out why

1. **Look at the request.** `gregale debug requests list my-api` shows recent
   requests with their status and time.
2. **Check the `SUSPECTED` column.** If your app sends traces, it names the
   database, cache or other service that is the likely cause. Without traces the
   column is empty, as it was in our run.
3. **Read the change.** You know the route and the version, so the difference
   between the two versions is usually short.

The usual reasons are few: a query without an index, a call to another service
inside a loop, a cache that is no longer used, or a bigger response.

## Mark it, or go back

Tell your team that someone is working on it:

```sh
gregale debug regressions ack my-api --release <deployment-id> --route 'GET /search'
```

To go back, check first which version is live right now:

```sh
gregale release traffic status my-api
gregale debug regressions rollback my-api --yes --to <deployment-id>
```

**Don't skip the first command.** We did, and it cost us a version. Gregale had
already rolled our bad version back by itself. We then ran the rollback command
as well, without `--to`, and it moved production one version further back than we
wanted. Without `--yes` the command changes nothing, so you can try it safely.

## Do I need to roll back myself?

Often not. A new version gets 1% of the traffic first and moves up only while it
is healthy. After it reaches 100%, Gregale watches it for another 30 minutes. In
our run it asked for the rollback 15 seconds after the test traffic ended, and
the old version was back three seconds later. The reason it recorded was "5xx
regression (candidate 5.7%, stable 0.0%)".

The slow route alone is a different matter. A small slowdown may be fine if the
route now does more, and that is a decision for you. The list stays available
after a rollback, so you can still see what was wrong with the bad version.

## Get a message

You can have Gregale call your own system when a route gets worse or recovers,
using the `debug.regression.detected` and `debug.regression.resolved` events. The
[webhook guide](/docs/route-regression-webhooks) has the format. To watch from a
terminal during a release:

```sh
gregale debug regressions watch my-api
```

## What we tested

We ran this on production on December 23, 2026, with a small Node.js 24 app. We
sent 160 requests to each of the two routes on the old version, then the same to
a new version with a 250 ms delay in `/search` and an error in about one of four
`/checkout` requests. The new version got all the traffic at 09:59:49 UTC, and
the list was there when we looked at 10:01:34.

We sent the new version straight to 100% to see the comparison. With the normal
1% start, far fewer requests would have failed. We tested `ack` and `rollback`,
and didn't test the webhook events.

## How the options compare

| Option                      | What it compares                          | Good to know                                         |
| --------------------------- | ----------------------------------------- | ---------------------------------------------------- |
| `gregale debug regressions` | Each route with the version before it     | Beta; nothing to install; for apps on Gregale        |
| Sentry release health       | Crash-free sessions and users per release | Strong for browser and mobile apps; needs its SDK    |
| Tracing tools               | Every step inside a request               | Shows the slow query; needs setup in each service    |
| Load test before release    | Your numbers for the same test            | Catches it before users do; only the routes you test |

Checked on December 23, 2026.

**Choose Sentry when** the slow or broken part may be in the browser or in a
mobile app. A server only sees the requests that reach it.

## Check it yourself

1. Add a 250 ms delay to one route in a test app.
2. Send at least 150 requests to that route on the old version.
3. Release the delayed version and send the same again.
4. Wait up to five minutes and run `gregale debug regressions`.
5. Mark it with `gregale debug regressions resolve`, and check that it leaves
   the list.

## Sources

Gregale facts come from the run above and
[the regression guide](/docs/debug-regressions). Others, checked December 23,
2026: [Sentry release health](https://docs.sentry.io/product/releases/health/).

## Related

- [Debugging a release on Gregale, with a real run](/features/release-debugging)
- [Know that your fix worked in production](/articles/know-that-your-fix-worked-in-production)
- [Compare a load test with your last good run](/articles/load-test-ci-compare-with-baseline)
- [Canary deployments with automatic rollback](/articles/canary-deploys)
- [See what changed between two releases](/articles/see-what-changed-between-two-releases)
