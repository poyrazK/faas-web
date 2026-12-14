**Will an HTTP request return in a millisecond after an hour idle?** You
can’t count on it. Gregale can resume an app paused in memory in about a
millisecond. After a longer idle period the app may need to restore a
snapshot from disk or start cold. The client also waits for the connection,
the network and the application.

In a [five-runtime test](/articles/cold-start-times-by-language#compare-latency)
on Gregale, the Go app took **50 ms** to restore. The client received headers
in **460 ms** on the first request after a restore and **312 ms** when the
app was already running. These are separate medians. The client measurement
includes the time spent waiting for the app.

## What happened after 1, 10 and 60 minutes idle?

On December 14, 2026 we deployed a private Go 1.24 HTTP app with 256 MB of
RAM on Gregale Scale. It returned a fixed JSON response without a database.
We used the default 10-minute idle timeout and zero minimum instances.

After an hour, the first authenticated CLI call took **1151 ms** and the
next took **634 ms**. The wake timeline showed a new instance restored
from a snapshot. Gregale recorded **84.6 ms** from the start of the wake
to the end of the restore, and **106.6 ms** from that same start to the
first byte at its proxy. Both intervals are inside Gregale. The CLI timer
covers the full command.

| Wait since previous call | First CLI call | Immediate follow-up | What the platform recorded        |
| ------------------------ | -------------: | ------------------: | --------------------------------- |
| 1 min                    |        1306 ms |              710 ms | Same instance as the priming call |
| 10 min                   |        1015 ms |              686 ms | Same instance as the priming call |
| 60 min                   |        1151 ms |              634 ms | New instance from a snapshot      |

Each cell in the two timing columns represents **one invocation**. The clock
ran from launching a fresh authenticated `gregale invoke` process to receiving
the complete command result for `GET /`. This includes CLI startup,
authentication, network and API overhead. It cannot tell you the public
HTTP time to first byte or predict typical latency.

The client primed the app once, then waited each interval from the end of
the preceding call. We resumed the final timer from the recorded completion
time after the measurement process was interrupted.
Gregale recorded no other calls to this app between pairs.
The same instance handled the one- and ten-minute pairs. A ten-minute timeout
does not guarantee that the very next request will trigger a restore.

[Download the client observations (CSV)](/examples/idle-http.csv) or
[the data with grouped HTTP telemetry (JSON)](/examples/idle-http.json).
The [reproduction kit (ZIP)](/examples/idle-http.zip) includes the Go service,
Python measurement script, results and an offline check. The telemetry
groups requests by minute. The JSON preserves latency bucket upper bounds.
One row lacked a bound, which we left as `null`. These rows cannot tell us
the exact duration of an individual request.

We calculated the two internal intervals from the timestamps of
`wake.boot_started`, `wake.boot_completed` and `wake.proxy_first_byte`.
The proxy event also reported a separate `latency_ms` value of zero.
We could not reconcile that value with the timeline, so we used the event
timestamps throughout.

## How to compare wake time with HTTP latency

1. **Define when the timer stops.** For an interactive API, measure from the
   client starting a request until the response headers arrive. For downloads
   also record when the body finishes.
2. **Control the connection.** Keep the client location, route, response,
   memory and connection policy constant. Record whether DNS, TCP and TLS
   setup are included. Compare the first request with another on a fresh
   connection to the same app.
3. **Verify what woke.** A pause, a disk restore and a cold boot start from
   different states. Check the platform’s wake events. Idle minutes alone
   cannot establish which path a request took.
4. **Repeat before drawing conclusions.** Group similar starts together
   and publish sample counts next to any percentiles. Do not add a
   platform median to a client median or treat their difference as network
   overhead.

For an endpoint you own that answers a public GET, run this command once
after the idle period and again immediately. Each command starts a new
curl process. Check the HTTP status and response type before using its
timing. A preliminary check of the app URL can wake it.

```sh
curl -q -sS --max-time 45 -D - -o /dev/null \
  -w 'status=%{http_code} first_byte_s=%{time_starttransfer} total_s=%{time_total}\n' \
  https://my-api.gregale.app/
```

The [Gregale response header](/docs/scale-to-zero-idle-timeout#check-that-it-works)
`x-faas-wake` reports `hot` for a running instance and `cold` for a fresh
boot. Both a [frozen instance](/docs/scale-to-zero#frozen-instances) resuming
in memory and a snapshot restore can return `restored`. Check the wake
timeline before attributing a timing to a disk restore.
The [curl first-byte metric](https://curl.se/docs/manpage.html#time_starttransfer)
includes connection setup and the time the server spends
preparing its response.

## The three idle states on Gregale

An idle HTTP app normally pauses and stops accruing compute charges about
a second after the last request. The [idle timeout](/docs/scale-to-zero-idle-timeout)
controls when the instance becomes eligible to park or freeze. It defaults
to 1 minute on Free and Hobby, 5 on Pro and 10 on Scale. Nodes that support
freezing can retain an eligible instance in memory before parking it.
The 10-minute retention period applies to that frozen state.

| State      | When                                                     | Memory                   | Next request                                  | Billed |
| ---------- | -------------------------------------------------------- | ------------------------ | --------------------------------------------- | ------ |
| **Paused** | About a second after the last request                    | Kept, paused             | Resumes in about a millisecond, caches intact | No     |
| **Frozen** | At the app's idle timeout, on nodes that enable it       | Kept, paused             | Resumes in a few milliseconds, caches intact  | No     |
| **Parked** | At idle timeout without freezing, or after a freeze ends | None: a snapshot on disk | Restores the snapshot of the running process  | No     |

A reply on a connection the app opened can resume a paused instance.
An app that stays busy with background work keeps running and accruing
compute charges. Pausing and freezing depend on the node and the app’s
[`lifecycle.pause` setting](/docs/scale-to-zero#paused-between-requests).

## What a wake restores

Gregale normally takes a [Firecracker snapshot](/features/firecracker-scale-to-zero)
after your app becomes ready on deploy. Before capture, it sends up to 20
requests to your health check, the root path or a warm-up path you select.
Choose a path that can run repeatedly without side effects. The snapshot
preserves the initialized process, so a restore skips runtime startup.

On Pro and Scale you can opt in to a [warm snapshot](/docs/scale-to-zero#warm-snapshots-opt-in-pro-and-scale)
taken after an instance has served a few requests. An `after_restore` hook
(in beta) can reconnect to a database or refresh state that has gone stale.

If a node has no usable snapshot, the request can trigger a full cold boot.
Gregale prepares a fresh snapshot in the background for later requests.

## How the 100-restore study differs

[Firecracker snapshot restore on SSD](/research/firecracker-snapshot-restore-ssd-2026-09-09)
used a 10-second idle timeout on a single SSD-backed node. In that study,
100 snapshot restores of a 256 MiB app took 95 ms at the median and 138 ms at p95,
with 149 ms at worst. That timer ran between the scheduler's
`wake.boot_started` and `wake.boot_completed` events. It ended before
the client received a response.

[How long is a cold start?](/articles/cold-start-times-by-language) compares
cold boots, restores and client response times for Go, Node.js, Bun, FastAPI
and Spring Boot. The apps in that December 1 test had 512 MB each.

## Which hosts can resume an idle app or restore a snapshot?

Gregale can resume a paused microVM or restore an app snapshot. Fly.io can
resume a suspended Machine. AWS Lambda SnapStart can initialize new
environments from a published version’s snapshot. What gets saved, and
when, matters if your application keeps state in memory.

| Host                                                                                       | What happens while idle                                                                                                                                                           | What the next request can encounter                                                                                 |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [Gregale](/docs/scale-to-zero-idle-timeout)                                                | An idle app can pause in memory, then freeze or park at its configured timeout.                                                                                                   | A resume, snapshot restore or cold boot if the snapshot is unavailable.                                             |
| [Fly.io](https://fly.io/docs/reference/suspend-resume/)                                    | With [autostop](https://fly.io/docs/launch/autostop-autostart/) set to suspend, eligible Machines save their state, including memory.                                             | A suspended Machine can resume from its saved state. A stopped Machine or a discarded snapshot needs a fresh start. |
| [AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html) | Lambda can reuse an environment. [SnapStart](https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html) saves initialized state for supported function versions at publication. | A new environment can restore that initial state. It does not pick up where the last request left off.              |
| [Google Cloud Run](https://docs.cloud.google.com/run/docs/about-instance-autoscaling)      | A service can scale to zero. A [minimum instance count](https://docs.cloud.google.com/run/docs/configuring/min-instances) keeps capacity warm.                                    | Without an available instance a request may wait for container startup.                                             |
| [Railway](https://docs.railway.com/deployments/serverless)                                 | After you deploy with Serverless enabled, services typically sleep after 5 to 10 minutes without outbound traffic.                                                                | Incoming traffic wakes the service. Database or telemetry activity can keep it awake.                               |
| [Render](https://render.com/docs/free)                                                     | A Free web service spins down after 15 minutes without inbound traffic.                                                                                                           | Render estimates about a minute to spin back up.                                                                    |

Gregale publishes this guide. We checked the linked provider documentation
on December 14, 2026. Only Gregale was measured here. For billing and
other providers, see [which platforms scale to zero](/articles/which-hosting-platforms-scale-to-zero).

## When to keep an instance warm anyway

Compare your first request after idle with the response time your users
need. If the delay is too long, Pro and Scale let you keep a minimum number
of instances running. You pay for the time they stay warm.

```bash
gregale app my-api --min 1   # always keep 1 instance warm
gregale app my-api --min 0   # back to scale-to-zero (default)
```

See [How scaling to zero works](/docs/scale-to-zero) for
every setting, and [Gregale pricing](/pricing) for what running time costs.
