**An uptime check doesn't have to keep a scale-to-zero API awake.** On Gregale,
a check every five minutes cost our quiet test app 2 to 4 seconds of running
time each, because the app is paused about a second after it answers and paused
time isn't billed. That is roughly 2.5 to 5 GB-hours a month for a 512 MB app,
against about 366 for the same app kept running. Two things can spoil it: an app
that tells Gregale not to pause it, and a monitor pointed at the one address
that answers "ok" without asking your app. We tested both on December 30, 2026.

## What a check every five minutes costs

Three copies of the same small Node.js app, 512 MB each, with a built-in check
every five minutes and no other visitors:

| Billed running time     | App settings                               | Over a month       |
| ----------------------- | ------------------------------------------ | ------------------ |
| **About 2 s per check** | Defaults, 10-minute idle timeout           | About 2.5 GB-hours |
| **About 4 s per check** | Defaults, 60-second idle timeout           | About 5 GB-hours   |
| **All the time**        | `pause: when_idle`, 10-minute idle timeout | About 366 GB-hours |

The first two ran for 70 minutes and 14 checks. The third was billed for 720 of
the 732 seconds we watched it. The monthly figures carry those rates over 30
days.

The idle timeout matters less than you'd expect. A default app doesn't wait for
it: with nothing left to do, it's paused in memory about a second after the
request, and the next check wakes it in place. All 32 checks on the first two
apps came back `200`. The slowest took 617 ms, and the 95th percentile was 147
and 292 ms.

## When a check does keep the app running

An app is only paused if it is really idle: at most 10 ms of CPU and 512 bytes
of traffic in the second after a request. These keep it running, and billed,
until the idle timeout:

- `pause: when_idle` or `pause: never` in `gregale.yaml`
- a timer, heartbeat or background thread that keeps the app busy
- a minimum number of instances (`--min 1`), which is meant to stay up

Pausing is also switched on per server. On a server without it, any app keeps
running until its idle timeout.

For such an app, the check interval against the idle timeout decides the bill.
With the plan's full memory and no other traffic, one check costs roughly:

| Every 5 min               | Every 15 min | Every 60 min | Plan (memory, idle timeout) |
| ------------------------- | ------------ | ------------ | --------------------------- |
| ~73 GB-h                  | ~24 GB-h     | ~6 GB-h      | Hobby (512 MB, 60 s)        |
| ~726 GB-h (always warm)   | ~242 GB-h    | ~60 GB-h     | Pro (1,024 MB, 300 s)       |
| ~1,446 GB-h (always warm) | ~964 GB-h    | ~241 GB-h    | Scale (2,048 MB, 600 s)     |

When you create a check that runs more often than the idle timeout, the command
warns that the app will run and be billed around the clock. That's true for the
apps in this table. For one that pauses, it overstates the cost a lot. To see
which kind you have, run `gregale usage` twice, an hour apart. A 512 MB app that
never pauses adds about half a GB-hour every hour.

## The health path that says "ok" for a broken app

We made a fourth app return `500` on every path and asked it for its health
page from outside:

```text
GET /           500  {"error":"planted"}
GET /healthz    200  {"status":"ok","source":"edge"}
```

The second answer never reached the app. Gregale answers an app's health path
at the edge, from the last wake it knows about, so that outside monitors don't
wake sleeping apps. It's good for your bill, but a monitor like UptimeRobot or
Better Stack pointed at `/healthz` reports a broken app as healthy. The response
header `x-faas-health-source: edge` tells you which answer you got.

Three ways to get the real one:

- **Watch another path.** Point the outside monitor at a page that does real
  work, such as `/api/status`, with `GET`. Some monitors send `HEAD` by default, and
  the edge answers a `HEAD /` for a sleeping app too, unless you turn on
  `--head-wakes`.
- **Send health checks to the app.** On Pro and Scale, run
  `gregale app update my-api --health-path-wakes`. After that, our `/healthz`
  returned the app's own `500`.
- **Use a built-in check.** Gregale's own checks always go to the app. On the
  same broken app, ours reported `FAIL status 500` for `/healthz`, and an
  outside request seconds later still got `200`.

## Set up a built-in check

Built-in checks are in beta, on Hobby and above, and reach accounts one by one,
so they may not be on for yours yet. Each app can have up to five.

```sh
gregale alert check create --app shop --name health --path /healthz
gregale alert check create --app shop --name home --path / --method HEAD \
  --expect-status 200 --every-minutes 15
gregale alert check status --app shop CHECK_ID
```

A check sends `GET` or `HEAD` every 5, 15 or 60 minutes through DNS, TLS and the
public edge, like a visitor would. It passes on any `2xx`, or on the one status
you name with `--expect-status`. We used that to confirm that a page that needs
a login still answers `401`. Redirects aren't followed. A failed run is labelled
`status`, `timeout`, `dns`, `connect`, `tls` or `other`, and runs are kept for
seven days.

After three failed runs in a row, Gregale emails the app's owner, at most once a
day. To alert sooner or somewhere else, add a rule on
`synthetic_check_consecutive_failures` or on the check's 95th percentile
latency, and give it a webhook. [Alerts](/docs/alerts) has the commands.

Checks are ordinary requests. They show up in your logs and analytics as
`Gregale-Synthetics/1` and count toward error rates and availability targets, so
on a quiet app they can be most of the traffic.

## Pick an interval

- **Every 5 minutes** for anything customers use. With the defaults that's a
  few GB-hours a month for a 512 MB app, and more with more memory.
- **Every 15 or 60 minutes** for an app that must keep running between requests
  but may still park when nobody needs it.
- **On purpose, to stay warm:** if you want no wakes at all, don't use a check
  for it. Keep an instance up with [`--min 1`](/docs/scale-to-zero-keep-warm),
  which says what you mean and shows up in your settings.

## When an outside monitor fits better

Built-in checks run from one place and ask for one address. Use Checkly, Better
Stack or Datadog Synthetics if you need checks from several regions, clicks
through a browser, or an answer when Gregale itself is unreachable. A check that
runs on the platform it watches can't tell you that the platform is down, so for
anything important, run one of each.

## Sources

Results come from our production test on December 30, 2026; the apps were deleted
afterwards. Limits come from the docs: [Synthetic checks](/docs/synthetic-checks),
[Health checks](/docs/health-checks),
[How scaling to zero works](/docs/scale-to-zero) and
[Cost controls](/docs/cost-controls). Plan prices are on the
[pricing page](/pricing).
