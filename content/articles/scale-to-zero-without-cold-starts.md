**How long did the first HTTPS request take after an idle hour?** A client
on Gregale’s network in Canada received the first byte in **371.1 ms**.
The next request took **89.1 ms**. During that first call, Gregale recorded
a **69.3 ms** snapshot restore. That interval is already part of the
time the client waited.

An app paused in memory can resume in about a millisecond. After an hour
the app in this test had parked. It needed a new instance, and the client
also had to open a connection and wait for the response.

## What happened after 1, 10 and 60 minutes idle?

On December 15, 2026 we ran a private Go HTTP app with 256 MB of RAM,
zero minimum instances and the Scale plan’s default ten-minute idle timeout.
It returned a fixed JSON response without a database. A second Gregale app
in Canada called its HTTPS hostname. We timed each request on that client,
including DNS, TCP, TLS and the wait for the first response byte.

| Minimum idle time | First byte | Next request, first byte | What Gregale recorded          |
| ----------------- | ---------: | -----------------------: | ------------------------------ |
| 1 min             |    76.5 ms |                  19.6 ms | Same instance                  |
| 10 min            |   122.9 ms |                   8.6 ms | Same instance                  |
| 60 min            |   371.1 ms |                  89.1 ms | New instance, snapshot restore |

In the hour-long test, DNS alone took **206.2 ms**. The client finished
writing the request at 225.1 ms, including the DNS lookup and connection
setup. It waited another 146.0 ms for the first byte. The snapshot restore
happened during that wait. The next lookup took 47.0 ms.

These are **single observations**. We primed the app, waited at least one
minute after the pair finished, sent another pair, then repeated the process
with ten minutes and an hour of inactivity. We left the app to idle on its own.
Gregale recorded no intervening requests. The idle timeout sets when an
instance becomes eligible to park or freeze. The wake timeline tells you
what actually happened.

## How much did client location change time to first byte?

In a separate test we deliberately parked the same app before each pair.
The Canadian client made requests from Gregale’s own network near the
[compute infrastructure in Quebec](/docs/subprocessors). The other client
was a Mac in Istanbul, Türkiye. Both called the same HTTPS hostname using
the same Go probe code. We alternated which client went first in each round.

| Client             | First byte after restore | First byte on next request | Platform restore |
| ------------------ | -----------------------: | -------------------------: | ---------------: |
| Canada, on Gregale |                   206 ms |                      30 ms |          81.3 ms |
| Istanbul, Türkiye  |                   843 ms |                     594 ms |          81.0 ms |

Each cell is a **median across 12 trials per client**. Every request used
a fresh HTTP/1.1 connection with TLS 1.3 and HTTP Basic authentication.
All 48 requests in these rounds returned HTTP 200 with the expected JSON. Each first request
triggered a new instance with a confirmed snapshot restore. Each follow-up
went to a running instance.

From starting the call through writing the first request, the client spent
a median of **22 ms in Canada** and **440 ms in Istanbul**. That time
includes connection setup. We kept all observations, including two
Istanbul requests that took over a second. The client timings include the actual
network delay. The clients used different machines and networks, so the
gap between the medians cannot be attributed to distance alone.

[Download the request timings (CSV)](/examples/regional-http.csv) or
[the trials and wake intervals (JSON)](/examples/regional-http.json).
The [reproduction kit (ZIP)](/examples/regional-http.zip) contains the Go
app, probe, data and an offline verifier. Each duration uses a single clock.
The command that started the Canadian probe from Istanbul ran outside
the HTTP timer.

## What did the earlier CLI test measure?

On December 14 we timed a fresh authenticated `gregale invoke` process
for each request. This included launching the CLI, authentication, API
and network work, and receiving the full result. The Canadian HTTPS test
above stopped at the first byte.

| Idle time | First CLI call | Immediate follow-up |
| --------- | -------------: | ------------------: |
| 1 min     |        1306 ms |              710 ms |
| 10 min    |        1015 ms |              686 ms |
| 60 min    |        1151 ms |              634 ms |

One instance served the one- and ten-minute pairs. After an hour the wake
timeline showed a snapshot restore lasting 84.6 ms. The proxy recorded
its first byte 106.6 ms after wake start. We used event timestamps because
a separate proxy latency field read zero. We resumed the final timer from
the previous command’s recorded completion time after a local interruption.
The request logs showed no other calls between pairs.

The original [CLI observations (CSV)](/examples/idle-http.csv),
[grouped HTTP records (JSON)](/examples/idle-http.json) and
[CLI reproduction kit (ZIP)](/examples/idle-http.zip) remain available.
The HTTP records group requests by minute and report latency bucket
upper bounds. One missing bound is marked `null`.

For a separate set of 512 MB apps, [compare five runtimes](/articles/cold-start-times-by-language#compare-latency)
using either platform startup or time to HTTP response headers.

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

A wake doesn't run your startup code again, so values made there repeat. [Test
that your app survives sleep and
wake](/articles/test-app-survives-sleep-and-wake) shows how to find them.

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

How the saved copies can start many times: [why every one of our VMs has the same IP address](/articles/why-every-vm-has-the-same-ip).
