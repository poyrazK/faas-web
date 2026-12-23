**To find why requests fail in production, work in this order: see which route
and release fail, save the evidence before you change anything, fix it or go
back, then prove that the errors stopped.** Gregale (we run it) has a command
for each step, and none of them needs an agent in your app. In our test it
grouped the failures into one issue and returned traffic to the previous
release 78 seconds after the first error. When logs aren't enough, you can keep
the memory of the failing instance and open it in a separate copy.

| Step                   | Command                                   | Status                |
| ---------------------- | ----------------------------------------- | --------------------- |
| What is failing?       | `gregale debug issue list --app shop`     | Hobby and above       |
| Save the evidence      | `gregale debug start --app shop`          | Available             |
| Go back                | Automatic, or `gregale rollback shop`     | All plans             |
| Did it work?           | `gregale debug verify --incident-dir DIR` | Available             |
| Look inside the memory | Crash snapshots                           | Pro, Scale; preview   |
| Which code got slower? | `gregale debug capture diff`              | Hobby and up; preview |

## 1. Find the route and the release

```sh
gregale debug issue list --app shop
gregale debug issue get ISSUE_ID --app shop
```

The issue lists the failing routes, how often each failed, and every release it
happened in. Two answers come from that alone:

- **Only the newest release has it.** Go back first and debug afterward.
- **Several releases have it.** Going back won't help. Look at what changed
  around the app: a database, an API key, a service it calls.

## 2. Save the evidence before you touch anything

```sh
gregale debug start --app shop
```

This writes a folder with the failing route, the releases that served it, a
real failed request when one was kept, and the error counts so far. Those
counts are what you compare with later. If you restart or redeploy first,
they're harder to get back.

## 3. Go back, or let the platform do it

`gregale rollback shop` returns to the previous release without a rebuild.
Often you don't have to. For 30 minutes after a release takes all traffic,
Gregale compares it with the one before and goes back by itself if errors
clearly rise. This is the record from our test:

```text
after the rollout completed: 5xx regression (candidate 19.0%, stable 0.0%;
12/63 vs 0/92 requests); rolled back automatically
```

## 4. Prove that the errors stopped

"It looks fine now" often means nobody has called the broken route yet. Ask
for a verdict from real traffic:

```sh
gregale debug verify --incident-dir DIR --wait 10m
```

| Verdict       | Meaning                                                        | Exit code |
| ------------- | -------------------------------------------------------------- | --------: |
| Recovered     | At least 50 requests since the change, under 5% of them failed |         0 |
| Still failing | At least five more 5xx on that route                           |         1 |
| Inconclusive  | Too little traffic, or the change isn't complete               |         2 |

The exit code lets a script or a CI job wait for the answer. Treat
"inconclusive" as "not yet": send the route some traffic and run it again with
`--resume-latest`.

This is the end of the report from our test, about six minutes after the fixed
release took over:

```text
recovered
  Before   241/241 5xx (100.00%), sampled 2026-12-22T14:27:00Z
  Latest   0/197 5xx (0.00%), sampled 2026-12-22T14:35:00Z
  Window   2026-12-22T14:30:00Z to 2026-12-22T14:35:00Z (5 minutes)
```

It takes that long because the check waits for a full five minutes of traffic
on the new release. The exit code was 0.

## When logs can't explain it

Some failures leave nothing useful in the logs: a deadlock, a cache that grew
too large, an object in a state you thought was impossible.

**Crash snapshots** (preview, Pro and Scale) keep the memory of an instance
when it returns its first 5xx. You turn them on for an app. Gregale takes at
most one at a time and none within `10` minutes of the last, so an error storm
doesn't slow the app down. If you open one before it's finished, you get
`409 crash_capture_not_ready`; try again shortly.

You can then open the snapshot as a separate copy of the app, with its own
one-time access token. It starts from the captured memory, so you look at the
process as it was when it failed, and visitors don't notice. The copy has your
app's secrets, so treat access to it like access to production.

**Profile comparison** (preview, Hobby and above) answers a different question:
which function uses more CPU or memory than it did in the last release?

```sh
gregale debug capture diff shop CAPTURE_ID --base EARLIER_CAPTURE_ID --type heap
```

It compares two captures of `cpu`, `heap`, `stacks`, `block`, or `mutex`, and
puts the largest growth first. If the two weren't taken for the same length of
time, it says so.

## What we tested, and what we didn't

On December 22, 2026 we deployed a Node.js 24 app to production with a
`/checkout` route that threw an error. We checked the issue, the automatic
rollback and the verdict. We released with `--rollout immediate`, which gives a
bad version all traffic at once; by default it would have started at 1%. We
didn't test crash snapshots or profile comparison in this run.

## How it compares

| Tool                        | Good at                                         | You add                       |
| --------------------------- | ----------------------------------------------- | ----------------------------- |
| Gregale                     | Failures tied to a release; memory of a failure | Nothing for 5xx issues        |
| Sentry                      | Stack traces, browser and mobile errors, replay | An SDK                        |
| Datadog Continuous Profiler | Always-on profiles across a large fleet         | A tracing library and agent   |
| Grafana Pyroscope           | Open-source profiles you can host yourself      | An agent or SDK, and a server |

**Use a dedicated tool** when you need errors from browsers and phones, months
of history, or one view of services on several hosts. They work with apps on
Gregale too.

## Sources

Gregale facts come from the run above and the guides on
[capturing an incident](/docs/debug-capture),
[verifying a fix](/docs/debug-verify) and [Issues](/docs/issues). Others,
checked December 22, 2026:
[Sentry](https://sentry.io/pricing/),
[Grafana Pyroscope](https://grafana.com/docs/pyroscope/latest/),
[Datadog Continuous Profiler](https://docs.datadoghq.com/profiler/).

## Related

- [Error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues)
- [Canary deploys that roll back a bad release](/articles/canary-deploys)
- [Trace requests and SQL without code changes](/articles/zero-code-otel-sql-regression-tracing)
- [Know that your fix worked in production](/articles/know-that-your-fix-worked-in-production)
- [See which routes got slower after a release](/articles/which-routes-got-slower-after-deploy)
