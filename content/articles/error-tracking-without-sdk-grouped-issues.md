**Error tracking can start at your host, with no SDK: every time your app
answers with a 5xx, the platform records it, groups it with others like it and
links it to the release that caused it.** Gregale (we run it) does this for
every app on Hobby, Pro and Scale. In our test a broken checkout route became
an issue within seconds. We fixed it, then shipped the same bug again. The
closed issue reopened after 13 seconds, and Gregale rolled the bad release
back 78 seconds after the first failed request. For stack traces, you add a
few lines of code.

| Time     | What happened                                                      |
| -------- | ------------------------------------------------------------------ |
| 14:03:01 | Release 2 returns its first 500 on `GET /checkout`; an issue opens |
| 14:05:06 | Release 3 fixes the route; we close the issue against it           |
| 14:16:22 | Release 5 brings the bug back and test traffic starts              |
| 14:16:35 | The closed issue is open again, counted as a regression            |
| 14:17:40 | Gregale returns all traffic to release 3 by itself                 |

All times are UTC on December 22, 2026.

## See your errors

Nothing to install. List the open issues of an app, then open one:

```sh
gregale debug issue list --app shop
gregale debug issue get ISSUE_ID --app shop
```

```text
HTTP 500 Internal Server Error from the app
  Events:      13, 1 regressions
  Seen:        2026-12-22T14:03:01Z to 2026-12-22T14:16:50Z
  Routes:
    GET /checkout                  13 events

Releases:
  a3a4a8f0-…  9 events, last 2026-12-22T14:16:50Z
  f49e1acd-…  4 events, last 2026-12-22T14:03:11Z
```

Thirteen failures are one line in your list, because they are one problem. The
releases show it came back in the newer one. The same list is on the app's
Issues page in the dashboard.

A 502, 503 or 504 that your app returns gets its own issue, titled "a service
it calls failed". That tells you to look at the database or API behind the
app before you read your own code.

## Add stack traces

The platform sees the answer, not the line that failed. To get the exception,
report it from the place you already handle errors:

```js
import { createIssueReporter } from '@gregale/sdk-node/preview';

const issues = createIssueReporter({
  baseURL: process.env.GREGALE_API_URL,
  app: 'shop',
});

app.use((err, req, res, next) => {
  issues.captureException(err, { request_id: req.get('x-faas-request-id') });
  res.status(500).json({ error: 'Something went wrong' });
});
```

There is no key to store. The reporter uses the identity of the running
instance, which also names its release. When you pass the request ID, the
exception and the 500 become one issue and not two. Python and Go have the same
reporter, and an app that already exports OpenTelemetry can send its
exceptions that way.

Exceptions are grouped by their type and your own stack frames. Line numbers
and library frames are ignored, so a new deploy doesn't split an old issue in
two.

## Close an issue so it can tell you something

```sh
gregale debug issue resolve ISSUE_ID --app shop --release DEPLOYMENT_ID
```

Name the release that has the fix. If the same failure shows up in that
release or a later one, the issue reopens as a regression and an alert can
fire. An old release that is still finishing its last requests doesn't reopen
it.

To stop hearing about something you've decided to live with, ignore it until a
date. It keeps counting:

```sh
gregale debug issue ignore ISSUE_ID --app shop --until 7d
```

## Let the platform act on it

Knowing about a bad release is useful. Not having to be awake for it is
better. After a release takes all traffic, Gregale compares it with the one
before for 30 minutes. This is what it recorded in our test:

```text
5xx regression (candidate 19.0%, stable 0.0%; 12/63 vs 0/92 requests);
rolled back automatically
```

Only one request in five was failing, because the other routes worked. A
health check on `/healthz` passed the whole time. [How a release moves from 1%
to 100% of traffic](/articles/canary-deploys) explains the rules.

## What we tested, and what we didn't

The app was a small Node.js 24 server in production on Gregale. We released
with `--rollout immediate`, so the bad version got all traffic at once. With
the default setting it would have started at 1%.

We used the automatic 5xx issues only. We didn't send exceptions through the
SDK in this run, and the app had no customer keys, so the "customers affected"
column stayed empty. That count only works for requests signed in with a
Gregale API key or tenant credential.

## Limits

| Plan  | Issues per app | Events kept per app | Kept for | Events a minute |
| ----- | -------------: | ------------------: | -------- | --------------: |
| Hobby |            200 |              10,000 | 7 days   |             120 |
| Pro   |          1,000 |              50,000 | 30 days  |             600 |
| Scale |          5,000 |             200,000 | 90 days  |           2,400 |

There is no charge per event. When the store is full, the oldest events go and
new failures are still recorded. The Free plan doesn't include Issues.

## How it compares with an error tracker

| Tool                   | Needs an SDK          | Browser and mobile errors | Price                                                  |
| ---------------------- | --------------------- | ------------------------- | ------------------------------------------------------ |
| Gregale Issues         | Only for stack traces | No                        | Included from Hobby, $10 a month with hosting          |
| Sentry                 | Yes                   | Yes                       | Free for one user, 5,000 errors; Team $29 a month      |
| Rollbar                | Yes                   | Yes                       | Free up to 5,000 occurrences a month; paid plans above |
| Datadog Error Tracking | Yes, or its agent     | Yes                       | From $25 a month for 50,000 errors                     |

Checked on each vendor's own pages on December 22, 2026.

**Keep or choose a separate error tracker when:**

- **Your users' errors happen in the browser or a phone app.** We only see
  what reaches your server.
- **You want session replay, performance traces and errors in one tool.**
  Sentry and Datadog are far ahead there.
- **Your services run on several hosts.** One tracker across all of them is
  easier to work with.

The two also work side by side. Your Sentry SDK runs on Gregale as it does
anywhere.

## Try it on your own app

1. Add a route that throws, and deploy it.
2. Call it three times and run `gregale debug issue list --app your-app`.
3. Remove the route, deploy, and resolve the issue against that release.
4. Put the route back in a test app and check that the issue reopens.

## Sources

Gregale facts come from the run above and the [Issues guide](/docs/issues).
Others, checked December 22, 2026:
[Sentry pricing](https://sentry.io/pricing/),
[Sentry issue states](https://docs.sentry.io/product/issues/states-triage/),
[Rollbar pricing](https://rollbar.com/pricing/),
[Datadog pricing](https://www.datadoghq.com/pricing/?product=error-tracking).

## Related

- [Errors, logs and alerts on Gregale](/features/error-tracking-and-logs)
- [Find why a request failed in production](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs)
- [500 Internal Server Error: find the cause](/articles/500-internal-server-error)
- [Canary deploys that roll back a bad release](/articles/canary-deploys)
- [Send production errors to the right team](/articles/send-production-errors-to-right-team)
