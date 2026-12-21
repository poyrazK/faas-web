**On scale-to-zero microVM hosts, two workloads with the exact same monthly request count can produce drastically different bills depending on whether traffic arrives in bursts or spaced every 30 seconds.** Most platforms wait several idle minutes before suspending or stopping an instance—meaning one request every minute or two keeps the VM billed for all `730` hours of the month—whereas between-request RAM pausing stops billing roughly `1` second after each request ends.

_Every Gregale benchmark below comes from the reproducible `2026-11-24` and `2026-11-25` research publications (`intermittent-fastapi-cost-2026-11-24` and `paas-intermittent-api-cost-model-2026-11-25`). Competitor sleep timers and pricing were checked against vendor docs on December 9, 2026._

## Measured effect: burst vs spread traffic on a 256 MB FastAPI app

In Gregale's reproducible FastAPI idle-billing run (`public/research/intermittent-fastapi-cost-2026-11-24/summary.json`), the exact same `8` requests (`256 MB` FastAPI container) ran in two timing patterns:

| Pattern (`8` total requests)                                | Awake ledger seconds | Memory-seconds (`MB-s`) | Compute (`GB-RAM-h`) | Billed compute relative to spread |
| ----------------------------------------------------------- | -------------------: | ----------------------: | -------------------: | --------------------------------: |
| **Spread** (`2` windows of `4` requests spaced `30s` apart) |                `14s` |            `3,696 MB-s` |           `0.001003` |                 Baseline (`100%`) |
| **Burst** (`2` windows of `4` requests back-to-back)        |                 `8s` |            `2,112 MB-s` |           `0.000573` |       **42.86% lower** (`-42.9%`) |

**Why it happened:** Each isolated request keeps the VM running briefly until the ~1-second post-request pause check observes no in-flight work (`<= 10 ms` CPU and `<= 512 bytes` network in that second). Packing `4` requests into one active second shares a single pause transition instead of paying four separate ~`1.75s` awake-plus-tail intervals.

## Compare idle timers: Fly.io suspend vs Koyeb light sleep vs Unikraft vs Gregale

| Platform                                          | Mechanism & idle threshold before billing stops                                                             | State preserved while paused / sleeping                                                                  | Wake latency on next request                                  | When `1 req / 30s` (`24/7`) stays asleep vs awake                                                                                    |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale** (`pause: between_requests` / default) | Pauses microVM in RAM **~1s** after last request (`frozen` until idle timeout, then disk snapshot at `10m`) | Full RAM, warm interpreter & caches intact during pause (`<= 1 ms` resume)                               | **~1 ms** from pause; `< 350 ms` p95 target from SSD snapshot | **Sleeps between every request:** `42.58` billed hours/mo (`21.624 GB-RAM-h` inside Hobby's `200 GB-RAM-h`, `$10/mo` incl. Postgres) |
| **Fly.io** (Machines autostop / suspend)          | Fly Proxy autostop/suspend loop runs every **several minutes**                                              | `suspend` snapshots memory (root filesystem billed at `$0.15`/GB-mo); `stop` tears down RAM              | Few hundred `ms` (suspended) to `2s+` (stopped)               | **Never sleeps:** stays running all `730 h/mo`                                                                                       |
| **Koyeb** (Light Sleep / Deep Sleep)              | Standard instances wait **5 minutes** idle by default (`Free` waits `1h`; Pro+ can adjust cooldown)         | **Light sleep** (~200ms wake via snapshot/eBPF); **Deep sleep** tears down container (`1–5s` cold start) | `~200 ms` (light sleep); `1–5s` (deep sleep)                  | **Never sleeps:** stays running all `730 h/mo` under default 5-minute threshold                                                      |
| **Unikraft Cloud**                                | Explicit per-service `cooldown` window (`scale_to_zero.cooldown_time_ms`)                                   | Stateful microVM snapshot preserves memory & caches on disk                                              | Sub-50ms–millisecond range from stateful snapshot             | **Sleeps between requests** when `cooldown_time_ms` is set under `30s` (e.g. `1000–5000 ms`)                                         |
| **Railway** (Serverless)                          | Sleeps **5 to 10 minutes** after last outbound packet                                                       | Container stops; database remains separate                                                               | Cold start on wake                                            | **Never sleeps:** `1 req / 30s` resets the idle clock continuously                                                                   |

## Scenario comparison: `1 req / 30s` 24/7 (`87,600 req/mo` with Postgres)

From `paas-intermittent-api-cost-model-2026-11-25/summary.json` (512 MB app + managed PostgreSQL, evenly spaced `1 req / 30s` = `87,600 req/mo`):

- **Gregale Hobby (`$10.00/mo`):** Bills `42.58` active hours (`21.624 GB-RAM-h` out of `200 GB-RAM-h` included + managed Postgres included).
- **Railway Hobby Serverless (`$10.50/mo`):** Never reaches 5-minute sleep threshold; runs all `730.0 h/mo` (`$5` base + compute/Postgres overage).
- **Render Starter + Basic Postgres (`$13.00/mo`):** Paid Render instances do not auto-sleep (`$7` service + `$6` Postgres).

## Limits (including when pause-in-RAM does NOT win)

- **Sustained high-throughput workloads (Scenario 4 caveat):** When traffic arrives faster than every `2` seconds without idle gaps (for example, sustained `2 req/s` 24/7), pause-in-RAM never triggers—flat always-on tiers on Fly.io (`$2.19/mo` 256 MB Machine), Railway, or Render beat metered GB-RAM-hour billing on raw unit compute price.
- **Node rollout & app opt-outs:** Between-request pausing is enabled per node. Apps that run background timers or heartbeats and declare `lifecycle.pause: never` (or workers, jobs, and `min_instances >= 1`) stay running through their idle timeout.
- **Always-on dependencies:** Adding a self-hosted sidecar proxy that holds persistent timers prevents your app from sitting below the idle threshold (`10 ms` CPU / `512 bytes` network per second).

## Sources

Reproducible datasets and verification scripts (`analyze.py --verify`): [Intermittent FastAPI Cost Study (2026-11-24)](/research/intermittent-fastapi-cost-2026-11-24) and [PaaS Intermittent API Cost Model (2026-11-25)](/research/paas-intermittent-api-cost-model-2026-11-25). Docs: [How scaling to zero works](/docs/scale-to-zero) and [Scale-to-zero pricing compared](/articles/scale-to-zero-pricing-compared). External docs checked December 9, 2026: [Fly.io autostop/autostart](https://fly.io/docs/reference/fly-proxy-autostop-autostart/), [Koyeb scale-to-zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero), and [Unikraft Cloud scale-to-zero](https://unikraft.com/docs/features/scale-to-zero).
