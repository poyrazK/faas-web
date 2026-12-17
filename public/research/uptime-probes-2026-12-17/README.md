# How uptime checks affect scale-to-zero compute costs

[Study on Gregale](https://gregale.dev/research/uptime-probes-2026-12-17) · [Summary](summary.json) · [Client log](capture/traffic.csv)

## What did the monitor add?

In our test, a 512 MB FastAPI service on Gregale used **100% more billable compute with a check every 30 seconds** and **10% more with a check every five minutes** than it used without a monitor. Each schedule served the same 15 simulated user requests. We rotated the schedules across three apps and read each five-minute billing window twice.

A monitor that sends a request every 30 seconds can be your busiest client. In this test it sent twice as many requests as the simulated users did. The app was configured to pause between requests. The meter recorded zero wakes from a parked state.

![Fifteen user requests used 15,600 MB-seconds without a monitor, 17,160 with five-minute checks and 31,200 with 30-second checks.](./compute.svg)

## Measured usage and user response time

| Check interval   | Extra requests | MB-seconds | Billed awake seconds | User median (ms) | User p95 (ms) |
| ---------------- | -------------: | ---------: | -------------------: | ---------------: | ------------: |
| No monitor       |              0 |     15,600 |                   30 |            505.4 |         647.8 |
| Every 5 minutes  |              3 |     17,160 |                   33 |            499.2 |         569.3 |
| Every 30 seconds |             30 |     31,200 |                   60 |            495.1 |         544.5 |

The totals include all traffic in each schedule. We measured response times only for the 15 user requests per schedule. All 45 user requests and 33 checks returned HTTP 200 with the expected JSON. With just 15 user requests per group, the nearest-rank p95 equals the slowest user request.

Timing ran from the test client opening a fresh HTTPS request until it read and parsed the response. This includes network and connection overhead. The apps ran in the United States. We did not control the client’s network path or measure regional differences. Every response had `x-faas-wake: hot`. This run cannot establish a cold-start benefit or predict tail latency for a production service.

## What would that cost over 30 days?

If the same 15-minute pattern repeated 2,880 times, billed compute would total **12.188 GB-RAM-hours** without checks, **13.406** with five-minute checks and **24.375** with 30-second checks. These projections assume identical activity and billing behavior throughout the month.

Our Scale account had unused included capacity, so the extra compute cost us **$0 in overage**. If all incremental usage fell above a paid plan’s allowance, the additional compute at the [December 17 overage rate of $0.05 per GB-RAM-hour](https://gregale.dev/docs/plans) would cost about **$0.06** for five-minute checks or **$0.61** for 30-second checks per app over the same period. This excludes subscription fees, network charges and any monitoring service fees.

For a different workload, start with the difference between the two meter totals. Divide the extra MB-seconds by 1,024 and then by 3,600 to get GB-RAM-hours. Multiply by the number of times the measured pattern repeats. Apply your rate only to the portion that exceeds your remaining allowance.

## How to choose an interval

Choose the longest interval that still meets your incident detection target. Tag external checks separately from real traffic. For a webhook or API that must alert within a minute, the faster checks may justify the added usage. For a low-stakes demo, a five-minute check can reduce that overhead. Keep deployment readiness checks in place.

Re-run this test on your own endpoint before budgeting. A health handler that queries a database or calls another service can introduce more work. A probe that overlaps an already active request can introduce less. The [billing guide](https://gregale.dev/docs/billing) explains how Gregale pauses between requests. The [intermittent FastAPI study](https://gregale.dev/research/intermittent-fastapi-cost-2026-11-24) isolates a different variable, the spacing of a fixed request count.

## Test design

On December 17, 2026 we ran three copies of one FastAPI fixture on Gregale Scale from 14:13 to 14:28 UTC. Each app had 512 MB of RAM, 1,000 millicores, concurrency one, zero minimum instances, a 600-second idle timeout and `pause: between_requests`. These are short idle gaps. The longest gap between user requests was 64 seconds, well below the idle timeout. The test measures the effect of external checks with between-request pausing enabled on a resident app.

Each round lasted 300 seconds. We sent user requests to `/sample` at seconds 20, 79, 142, 198 and 262. The checks used `/probe` and began at second 5. Both paths executed the same handler, returned the same small JSON body and set `Cache-Control: no-store`. A five-minute schedule sent one check per round. A 30-second schedule sent ten. The app’s deployment health route was separate.

| Schedule         | Round 1 (MB-seconds) | Round 2 | Round 3 |
| ---------------- | -------------------: | ------: | ------: |
| No monitor       |                5,200 |   5,200 |   5,200 |
| Every 5 minutes  |                5,720 |   5,720 |   5,720 |
| Every 30 seconds |               10,400 |  10,400 |  10,400 |

Apps A, B and C started with no checks, five-minute checks and 30-second checks respectively. Each moved to the next schedule each round, wrapping to the first after the last. We used the total MB-seconds from Gregale’s route activity report for each closed interval. This avoids estimating the bill from response times or nominal RAM. Every interval’s request counts matched the client log and both delayed meter reads agreed.

Gregale ran this study on its own platform. It covers one lightweight Python service and one configuration. It does not compare providers, measure third-party invoices or establish how often another platform sleeps.

## Reproduce the calculation

[Download the complete kit](https://gregale.dev/research/uptime-probes-2026-12-17/reproduction.tar.gz) or view the [source and data on GitHub](https://github.com/gregale-dev/benchmarks/tree/main/uptime-probes-2026-12-17). Extract the archive and run the following command inside the extracted directory with Python 3.11 or later.

```sh
python3 analyze.py --verify
```

The offline verifier checks the schedule, response status, route counts, measurement windows, meter stability and summary. Read the [request log](./capture/traffic.csv), [first](./capture/ledger-1.json), [second](./capture/ledger-2.json) and [third](./capture/ledger-3.json) meter readings, [results](./summary.json) and reproduction notes below. The [chart](./compute.svg) shows metered usage before allowances.

## Collect a new sample

Offline verification uses the standard library only. Live measurements require a Gregale account, CLI access to route activity, three unused app slots and enough compute. Check your allowance first. Use unique names for new disposable apps in your own account. No credentials or private data belong in the fixture. The two synthetic routes will be public.

Deploy the included fixture three times with the same settings listed above. Replace the three uppercase names in these examples with your new slugs. Never target existing apps.

```sh
gregale deploy --path fixture --name APP_A --no-require-authn --wait
gregale deploy --path fixture --name APP_B --no-require-authn --wait
gregale deploy --path fixture --name APP_C --no-require-authn --wait
mkdir fresh
cd fresh
python3 ../run.py APP_A APP_B APP_C
python3 ../meter.py APP_A APP_B APP_C
python3 ../analyze.py --input capture
```

For readings on the original timeline, start the meter command in a second terminal in the same fresh directory once capture/start.txt exists. It can also run after the traffic completes. Use the same slug order both times. Keep the machine awake. Wait for the second read of the final round. Confirm that data are complete before deleting only these three temporary apps through Gregale. Expect different latencies and potentially different usage on another run. The offline --verify option compares the published evidence to the archived summary.
