**Gregale turns every HTTP 5xx your app returns into a grouped issue, with no
SDK, DSN or separate error-tracking service.** Failures are grouped by route
and followed across deployments: you can resolve an issue in the release that
fixed it, and if a later release brings the failure back, the issue reopens
as a regression. Hobby includes 200 issues and 10,000 retained events per app.
In the production run below, failures showed up as issues within 5 seconds,
and a bug that a later deploy brought back reopened 3 seconds after its first
failure.

**[See what was recorded](#verified-on-gregale-december-5-2026)**, then read
[what the automatic path leaves out](#what-it-records-and-what-it-does-not).

## What it records and what it does not

The gateway in front of your app sees every response. Each one with a status
from 500 to 599 becomes an event with the method, route, status, the
deployment that served it and the request ID. Events with the same method,
route and status are one issue, and IDs in the path are folded together, so
`GET /orders/42` and `GET /orders/7` land in one issue titled
`HTTP 500 Internal Server Error on GET /orders/{id}`. Nothing is added to your
code or your image, so this works for any language and any framework.

What the gateway cannot see is inside your process: the exception type, its
message and its stack trace. Those are in your app's runtime logs, and the
request ID on each event finds the right lines. Responses below 500 are not
recorded, and neither is an exception your code catches and turns into a 200
or a 4xx.

To group by exception and stack instead of by route, report exceptions from
your code as well: the Gregale SDKs for Node, Python and Go include an
exception reporter, and an OpenTelemetry exporter can send exceptions as OTLP
JSON. Both need a reporting token for the deployment. The run below used only
the automatic 5xx path.

## Verified on Gregale, December 5, 2026

The test app, `issues-demo`, was FastAPI with two bugs: `/orders/{order_id}`
raised `KeyError` for an unknown order, and `/report` divided by zero.

```python
@app.get("/orders/{order_id}")
def get_order(order_id: int):
    return ORDERS[order_id]  # KeyError -> 500 for an unknown id


@app.get("/report")
def report():
    paid = 0
    return {"average_cents": 1999 // paid}  # ZeroDivisionError -> 500
```

- **First failures.** After `gregale deploy` (41 seconds), seven requests
  returned two 200s and five 500s: three on `/orders/42` and `/orders/7`, two
  on `/report`. Each failure reached its issue 0.3 to 4.7 seconds after the
  request. `gregale debug issue list --app issues-demo` showed two open issues:
  `HTTP 500 Internal Server Error on GET /orders/{id}` with 3 events and
  `HTTP 500 Internal Server Error on GET /report` with 2.
- **From an issue to the traceback.** `gregale debug issue get` listed the
  events, each with its request ID and deployment. With `--json`, an event
  carried `request_id`, `route` (`GET /orders/{id}`), `http_status` (500) and
  `source_kind` (`http`). `gregale logs issues-demo --request <id>` returned
  the request (`status=500`, `latency=8ms`, with its deployment and trace ID),
  and `gregale logs issues-demo --level error` showed the tracebacks:
  `KeyError: 42` and
  `ZeroDivisionError: integer division or modulo by zero`.
- **Resolve in a release.** A second deploy fixed both bugs (an unknown order
  now returns 404) and took 44 seconds with `--rollout immediate`. Then
  `gregale debug issue resolve <issue> --app issues-demo --release <deployment>`
  resolved each issue in that deployment. The 404s it now returned created no
  issue.
- **Regression.** A third deploy brought the `/report` bug back: a refactor
  averaged over a list of paid orders that was empty. Its first 500 arrived at
  15:25:07; at 15:25:10 the issue was open again with `1 regressions`, and its
  activity read `regressed` with the third deployment's ID. The issue's release
  list showed 3 events in the third deployment and 2 in the first.
- **Compare two releases.**
  `gregale debug issue compare-releases --app issues-demo --baseline <second> --candidate <third>`
  printed:

```text
Baseline 082d3a3d-…: 3 observed requests, 0 HTTP 5xx (0.00%); 0 issue events, 0 groups, 0 new, 0 regressed.
Candidate f2002287-…: 3 observed requests, 3 HTTP 5xx (100.00%); 3 issue events, 1 groups, 0 new, 1 regressed.
Observed HTTP 5xx rate delta: +100.00 percentage points. Retained observations; traffic exposure and coverage may differ.
```

## Triage from the terminal or the dashboard

The app's **Issues** page in the dashboard and `gregale debug issue` work on
the same issues:

```bash
gregale debug issue list --app my-api --state open
gregale debug issue list --app my-api --assignee unassigned
gregale debug issue assign ISSUE_ID --app my-api --assignee ACCOUNT_ID
gregale debug issue resolve ISSUE_ID --app my-api --release FIXED_DEPLOYMENT_ID
gregale debug issue ignore ISSUE_ID --app my-api --until 2026-12-12T00:00:00Z
gregale debug issue merge SOURCE_ISSUE_ID --app my-api --target DESTINATION_ISSUE_ID
```

An issue keeps its identity across deployments, so the release list shows
where it started and where it stopped. Beyond the commands above, issues can
be assigned to owners automatically by route or exception type, send a
webhook when they are new, regress or pass an event-frequency threshold, and
link to GitHub or Linear tickets. Those were not part of this run.

## What it costs

Issues are part of every paid plan, with no per-event price. Past a limit,
new events are refused rather than billed.

| Plan  |       Price | Issues per app | Retained events per app | Events per minute per app | Retention |
| ----- | ----------: | -------------: | ----------------------: | ------------------------: | --------: |
| Hobby | $10 a month |            200 |                  10,000 |                       120 |    7 days |
| Pro   | $30 a month |          1,000 |                  50,000 |                       600 |   30 days |
| Scale | $99 a month |          5,000 |                 200,000 |                     2,400 |   90 days |

Gregale Free has no issues. Resolved and ignored issues still count toward
the issues-per-app limit, because their history is kept; deleting an issue
frees its slot. A burst of identical 5xx responses may be stored as one event
with a count, and the limits count stored events.

## How other tools and hosts compare

Checked on each vendor's own pages on December 5, 2026:

| Tool        | Free plan                                                | Cheapest paid plan                                                                                 | Needs an SDK in your app        |
| ----------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------- |
| Sentry      | Developer: 5,000 errors a month, 1 user, 30-day lookback | Team: $26 a month billed annually or $29 monthly, 50,000 errors, up to 90 days                     | Yes                             |
| Honeybadger | Developer: 5,000 errors a month, 1 user, 15 days         | Team: $26 a month, 50,000 errors, 90 days                                                          | Yes                             |
| Rollbar     | 5,000 occurrences a month, 30 days                       | Essentials, price not listed on its pricing page                                                   | Yes                             |
| Gregale     | None: issues start at Hobby                              | Included in Hobby ($10 a month, which also hosts the apps): 10,000 retained events per app, 7 days | No for 5xx; optional for stacks |

Among hosts, none of the others groups errors for you:

- **Render** and **Railway** let you filter logs by level (`@level:error` on
  Railway); neither groups errors into issues.
- **Heroku** lists error tracking as add-ons, such as BugSnag, Raygun,
  Honeybadger, Airbrake and Rollbar.
- **Fly.io** used to provision Sentry projects for its organizations; it no
  longer does, and its docs send you to sign up with Sentry directly and add
  the SDK.
- **Vercel**'s observability docs cover logs, traces and metrics on all plans,
  and describe no grouping of errors into issues.

**Choose a dedicated error tracker when:**

- **You need browser or mobile errors.** Gregale records what your server
  apps return; Sentry and its peers also instrument front ends and mobile
  apps, with session replays.
- **Your apps are not all on Gregale.** Issues cover apps hosted here.
- **You need longer history or more volume.** Gregale keeps 7 to 90 days, and
  at most 5,000 issues and 200,000 events per app on Scale.
- **You alert on rates relative to traffic.** Gregale's frequency alerts count
  events in a window; they do not compare against request volume or detect
  anomalies.

## Limits

- Only responses from 500 to 599 are recorded automatically. A failure your
  code catches and answers with another status needs the SDK reporter.
- An automatic event has no exception type, message or stack; read the
  traceback in the runtime logs by request ID.
- The same incident can show up twice, once from the 5xx and once from an
  exception your code reports, because they are separate sources.
- Events travel through bounded in-memory queues, so a gateway restart during
  an incident can lose some.
- Exception text you report is stored after known secret patterns are
  redacted; reports never include request bodies, headers, cookies or
  environment variables.

## Sources

Gregale facts come from the production run above, `gregale debug issue` in
CLI rc.396 and the plan limits. Other tools and hosts, checked December 5,
2026:
[Sentry pricing](https://sentry.io/pricing/),
[Honeybadger plans](https://www.honeybadger.io/plans/),
[Rollbar pricing](https://rollbar.com/pricing/),
[Render logging](https://render.com/docs/logging),
[Railway logs](https://docs.railway.com/guides/logs),
[Heroku error and exception add-ons](https://elements.heroku.com/addons/categories/errors-exceptions),
[Sentry on Fly.io](https://fly.io/docs/reference/sentry/),
[Vercel observability](https://vercel.com/docs/observability).
