**What a container costs on a per-second platform depends on how long it
stays awake, and the idle timeout decides that more than traffic does. In
our simulation of a month at 5,000 requests a day, a 1-second idle timeout
kept a container awake 48 hours; a 1-minute timeout kept it awake 663
hours, and 5 minutes kept it up all month. With a timeout of minutes, a
container with steady traffic costs about what an always-on one does.**

| Requests a day | Awake hours, 1 s timeout | 1 min | 5 min | 10 min |
| -------------- | ------------------------ | ----- | ----- | ------ |
| 50             | 0.5                      | 25.0  | 114.6 | 208.5  |
| 500            | 5.0                      | 207.4 | 551.0 | 664.3  |
| 5,000          | 48.2                     | 663.1 | 729.9 | 730.0  |
| 50,000         | 341.9                    | 730.0 | 730.0 | 730.0  |

## What we simulated

A 730-hour month of Poisson traffic with three-quarters of requests
between 08:00 and 20:00, each request taking 200 ms. A container wakes on
a request and stops once no request has arrived for the idle timeout. We
added up the hours between waking and stopping, in a short Python script;
the numbers above are from one seeded run on 20 December 2026.

One request every minute, such as an uptime monitor, keeps a container
with a 1-minute or longer timeout awake all month. With a 1-second timeout
it's awake about 14.6 hours.

## Where each platform's idle timeout sits

Checked 20 December 2026:

- **Fly.io:** Fly Proxy stops idle Machines; its [stop loop runs every few
  minutes](https://fly.io/docs/launch/autostop-autostart/). A stopped
  Machine bills only its root filesystem, $0.15 per GB for 30 days. We
  modeled it with the 5-minute column.
- **Railway Serverless:** a service sleeps [5 to 10
  minutes](https://docs.railway.com/reference/app-sleeping) after its last
  outbound packet. Open database connections and framework telemetry keep
  it awake. We used the 10-minute column.
- **Cloudflare Containers:** you set the timeout with
  [`setInactivityTimeout()`](https://developers.cloudflare.com/containers/platform-details/architecture/);
  billing runs per 10 ms while awake. We used 1 minute.
- **Render:** paid instances don't sleep, so a Starter instance is $7
  whatever the traffic.
- **Gregale:** an app pauses about 1 second after its last request, the
  1-second column.

## Cost for one 512 MB container

Checked 20 December 2026, against [Fly.io
pricing](https://fly.io/docs/about/pricing/), Railway's
[pricing](https://docs.railway.com/reference/pricing/plans), Cloudflare's
[Containers pricing](https://developers.cloudflare.com/containers/pricing/)
and [Render pricing](https://render.com/pricing). Each request uses 20 ms
of CPU.

| Requests a day | Fly, shared-cpu-1x 512 MB | Railway Hobby | Cloudflare basic, 1 GiB | Render Starter | Gregale Hobby |
| -------------- | ------------------------- | ------------- | ----------------------- | -------------- | ------------- |
| 50             | $0.71                     | $5.00         | $5.00                   | $7.00          | $10.00        |
| 500            | $2.82                     | $5.00         | $6.80                   | $7.00          | $10.00        |
| 5,000          | $3.69                     | $5.02         | $11.36                  | $7.00          | $10.00        |
| 50,000         | $3.69                     | $5.23         | $12.19                  | $7.00          | $10.00        |

The Railway and Cloudflare figures include their $5 monthly minimums:
Railway Hobby's $5 covers $5 of usage, and Containers need the $5 Workers
Paid plan. Cloudflare has no 512 MB size, so we used basic, 1 GiB with a
quarter vCPU and 4 GB of disk.

For a single container with steady traffic, Fly with autostop is the
lowest here. The picture changes with more containers.

## Five containers at the same traffic

| Requests a day, each | Fly    | Railway Hobby | Cloudflare | Render | Gregale Hobby |
| -------------------- | ------ | ------------- | ---------- | ------ | ------------- |
| 500                  | $14.11 | $22.76        | $15.10     | $35.00 | $10.00        |
| 5,000                | $18.45 | $25.11        | $37.91     | $35.00 | $10.00        |

Gregale's Hobby plan covers 5 apps and 200 GB-RAM-hours. At 5,000
requests a day, five 512 MB apps use 120.5 GB-RAM-hours, inside the plan.

## How to lower your own duty cycle

- **Check what wakes it.** Uptime monitors, health checks from other
  services and crawlers count as traffic.
- **Close idle connections and timers.** Railway counts an open database
  connection as activity, and a timer that does work every few seconds
  keeps a container busy on any platform.
- **Move periodic work to a scheduler.** A cron that wakes the app once
  an hour costs far less than a loop that keeps it awake.
- **Count open sockets.** A connected WebSocket client keeps a container
  awake. [WebSocket vs HTTP latency](/articles/websocket-vs-http-latency)
  covers when a socket is worth that.

The hours are half of the bill. The other half is how much memory you set, and
one rare route often decides that. [Move it to its own
app](/articles/move-memory-heavy-route-to-own-app) and the rest can be smaller.

## On Gregale

On Gregale (we run it), a container deploys from its Dockerfile or image
and pauses about a second after its last request, as long as it uses at
most 10 ms of CPU and sends at most 512 bytes in that second. Paused time
isn't billed. Hobby is $10 a month for 5 apps with 512 MB each and 200
GB-RAM-hours; extra hours are $0.05 per GB-hour.

Related: [scale-to-zero pricing compared](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out),
[Docker hosting compared by price and storage](/articles/deploy-docker-container-scale-to-zero-no-rewrite) and
[what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle).

Sources: Fly.io's autostop and pricing documentation; Railway's Serverless
and pricing documentation; Cloudflare's Containers pricing and
architecture documentation; Render's pricing page, checked 20 December
2026; the simulation described above.

On set memory against used memory, see [why we bill the memory you set](/articles/why-we-bill-plan-memory-not-measured-memory).
