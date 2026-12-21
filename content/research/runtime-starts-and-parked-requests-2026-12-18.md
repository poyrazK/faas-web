## The first request after parking

**The first request took longer in all 32 pairs. The median difference was 149 ms.** We explicitly parked a small server on Gregale, requested a seven-byte response, confirmed that the server was running and requested the same response again. Each request opened a new HTTPS connection.

Gregale ran and funded this test on its own US infrastructure. We used a single remote client and one app with 512 MB and one vCPU. Measurements were collected on December 17, 2026 UTC. We also measured 100 new server processes on a Mac to answer a different question. How soon can each example serve a request when it has to start from scratch?

![Each horizontal line connects two requests to one server. The first request after parking took longer in all 32 pairs. Two exceeded 1.6 seconds.](/research/runtime-starts-and-parked-requests-2026-12-18/pairs.svg)

| Server  | First after parking | Next while running | Median paired difference | First request range |
| ------- | ------------------: | -----------------: | -----------------------: | ------------------: |
| Node.js |              675 ms |             487 ms |                   192 ms |          641–680 ms |
| Python  |              653 ms |             488 ms |                   164 ms |        638–1,786 ms |
| Go      |              633 ms |             494 ms |                   139 ms |        607–1,646 ms |
| Rust    |              627 ms |             492 ms |                   142 ms |          608–643 ms |

The parked and running times are medians from eight pairs per server. We subtracted the second time from the first **within each pair** before taking the median difference. That value can differ from the difference between the two column medians. [Download all 32 pairs](/research/runtime-starts-and-parked-requests-2026-12-18/hosted.csv).

## Did the same process come back?

Each example creates a marker once at startup and returns it in a header. The first response after parking preserved the previous marker in 28 of 32 pairs. The two slowest requests, 1,786 ms for Python and 1,646 ms for Go, both had a changed marker. Two other requests had changed markers and finished below 660 ms.

We retained all four observations. A restored snapshot can preserve a marker, and a changed marker alone cannot establish the cause. Both responses within every pair had matching markers. **The measurements capture the wait a client experienced.** They do not isolate snapshot restoration, a fresh microVM boot or a specific network event.

## A fresh process on a local machine

We launched a new process for each trial and waited for it to report its listening port. We then requested the same seven-byte body over loopback HTTP. Both timers started immediately before creating the child process.

| Local example  | Median time to report a listener | Median time to receive the full body |
| -------------- | -------------------------------: | -----------------------------------: |
| Node.js 26.5.0 |                          45.9 ms |                              48.3 ms |
| Python 3.15.0  |                          35.1 ms |                              35.7 ms |
| Go 1.26.11     |                           4.7 ms |                               5.1 ms |
| Rust 1.90.0    |                           2.6 ms |                               3.0 ms |

These are 25 launches per example on one Apple silicon Mac with normal operating system caches. Each round included all four examples in shuffled order following one unmeasured run per server. We compiled Go and Rust before measuring. Each launch included interpreter or executable startup, imports and listener setup. Time to the full body also includes the local client request and response.

Node.js, Python and Go used their standard HTTP libraries. The Rust sample is a small blocking TCP responder for these requests. It implements much less HTTP behavior than a production framework. The results describe these four programs. They cannot establish a language ranking for production services.

[Download the 100 local starts](/research/runtime-starts-and-parked-requests-2026-12-18/local.csv) or check [the environment and randomization seed](/research/runtime-starts-and-parked-requests-2026-12-18/local.json).

## How to reproduce the measurements

Use the [pinned source, Dockerfiles and collection scripts](https://github.com/gregale-dev/runtime-starts/tree/382d9df31007d76390066490762dd14c19d38354). Run the analysis from the repository root with Python 3.10 or newer.

```sh
git clone https://github.com/gregale-dev/runtime-starts.git
cd runtime-starts
git checkout --detach 382d9df31007d76390066490762dd14c19d38354
python3 analyze.py data
```

The analysis reads the raw files and regenerates the chart, combined pairs and [summary data](/research/runtime-starts-and-parked-requests-2026-12-18/summary.json). Recomputing these results requires no hosted app.

We deployed Node.js, Python, Go and Rust sequentially to one disposable app. Warm snapshots were disabled and the minimum instance count was zero. For each revision, we sent one unmeasured request. We then repeated these steps eight times.

1. Explicitly park the app. Verify a parked row for this deployment and zero resident instances.
2. Start the client timer, open a fresh HTTPS connection and request `/sample`. Stop after reading the entire HTTP 200 body.
3. Verify that one instance of the same deployment is running. Repeat the timed request on a new connection.
4. Verify the body and record both durations and the marker comparisons. Exclude the CLI calls from the timers.

The test used explicit parking. It did not measure automatic idle timing. Network conditions, deployment order and the client’s location could affect the results. With eight pairs per server, we report ranges and medians and make no tail-latency guarantee. Avoid subtracting a local process time from a hosted request time. The hardware, software and network paths differ.

For a separate experiment using platform boot and restore events, see [cold-start times by language](/articles/cold-start-times-by-language).
