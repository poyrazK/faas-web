**A load test catches more in CI when it compares each run with a saved one,
and not only with a fixed limit.** A limit such as "p95 under 250 ms" stays
green while an endpoint gets nine times slower, as long as it stays under 250.
In our test that is exactly what happened: p95 went from 0.5 to 5 ms, the fixed
limit passed and the comparison failed the build. `gregale test` (we make it)
does this from one file, on your machine or in CI, without an account.

| Version of the app       | p95, three runs       | Limit of 250 ms | Compared with the baseline |
| ------------------------ | --------------------- | --------------- | -------------------------- |
| Baseline                 | 0.53 / 0.80 / 0.77 ms | Pass            | Saved                      |
| Same code, run again     | 0.49 / 0.47 / 0.61 ms | Pass            | Pass                       |
| Lookup without its index | 4.93 / 5.16 / 4.93 ms | Pass            | **Fail**, all three        |

## Describe what a user does

The test is a short journey, not one URL. This one lists a category, takes an ID
from the answer and opens that product:

```yaml
version: 1
scenarios:
  browse:
    project: shop
    source: .
    local:
      command: [node, server.mjs]
      readiness: { path: /health, status: 200, timeout: 10s }
    requests:
      - name: list-category
        method: GET
        path: /products?category=cat-42
        expect: { status: 200, json: { '/count': 100 } }
        capture: { id: '/items/3/id' }
    checks:
      - name: open-product
        method: GET
        path: /products/${steps.list-category.id}
        expect: { status: 200, json: { '/category': Cat-42 } }
    load:
      workload: browse-v1
      vus: 5
      iterations: 1000
      thresholds: { p95: 250ms, error_rate: 0 }
      regression: { p95_percent: 100 }
suites:
  smoke:
    scenarios:
      - { scenario: browse, engine: local }
```

Save it as `gregale-test.yaml`. The tool starts your app, waits until it is
ready, sends the traffic and stops the app. Every answer is checked, so a fast
`200` with the wrong content counts as an error.

## Save a baseline, then compare

```sh
gregale test --scenario browse --engine local --load --repeat 3 \
  --report baseline.json

gregale test --scenario browse --engine local --load --repeat 3 \
  --baseline baseline.json --report current.json
```

The second command exits with 1 if any run is worse than its limit. It checks
the whole journey and each step on its own, so a slow step can't hide behind a
fast one. The message names the step:

```text
performance baseline failed: step list-category p95_ms 5.16617
exceeds 1.06908 (baseline 0.534542)
```

It also refuses to compare two different tests. If you change the requests,
record a new baseline.

## Pick a limit that doesn't cry wolf

The default limit is 10% slower. For our test that was too strict. We ran the
**same code** again and two of three runs failed, because the laptop was busy
and the answers took under a millisecond. At that speed, 10% is less than a
tenth of a millisecond.

With `p95_percent: 100` the same code passed three times out of three, and the
real slowdown still failed three times out of three. What to choose:

| Your endpoint's p95 | Start with | Why                                  |
| ------------------- | ---------- | ------------------------------------ |
| Under 5 ms          | 100%       | Noise is as large as the answer      |
| 5 to 50 ms          | 30% to 50% | A shared CI machine varies this much |
| Over 50 ms          | 10% to 20% | A change this size is usually real   |

These are suggestions to start from; we measured only the first row. Run the same
code five times, look at the spread, and set the limit above it.

## Put it in GitHub Actions

```sh
gregale test ci init --manifest gregale-test.yaml --suite smoke --load
```

This writes a workflow and a budget file. Pushes to `main` save the baseline.
Pull requests run the same test and compare with it, and the result appears in
the job summary. The workflow needs no Gregale account or secret, because the
app runs on the CI machine. Three details:

- The first pull request has nothing to compare with, so it passes. Push to
  `main` once first.
- A baseline older than 30 days fails the check. That stops you from comparing
  with a run nobody remembers.
- The budget file it writes only checks that the tests passed. Add your latency
  limits to it.

## What we tested

We ran this on December 22, 2026, with a Node.js 24 app that holds 60,000
products in memory, on an M3 Pro laptop that was busy with other work. Each run
made 1,000 journeys, or 2,000 requests, with five users at once. The slow
version filtered the whole list where the first one used an index. That is a
mistake a code review can easily miss, because it returns the right answer.

We generated the workflow and read it, but didn't run it on GitHub. A run on
one machine finds slow code. It doesn't tell you how many users production can
take, because the network, the database and scaling are all missing.

## How the options compare

| Option           | Compares with an earlier run        | Good to know                                     |
| ---------------- | ----------------------------------- | ------------------------------------------------ |
| `gregale test`   | Yes, built in                       | Beta; up to 50 users at once in a local run      |
| k6               | Fixed limits; you store and compare | Open source, very capable, scripts in JavaScript |
| Timing in a test | If you write it                     | Fine for one function, noisy for a whole request |

Checked on December 22, 2026.

**Choose k6 when:**

- **You need thousands of users at once**, or load from several regions.
- **Your team already has k6 scripts.** Its thresholds make a run fail too.
  Keep them and add a comparison step.
- **You test WebSockets or browsers.**
  [Our WebSocket guide uses k6](/articles/websocket-load-test-k6).

## Check it yourself

1. Write a journey with at least two steps, and check something in each answer.
2. Save a baseline with `--repeat 3`.
3. Run the same code again. If it fails, your limit is too strict.
4. Make something slow on purpose, such as a removed index. It should fail.
5. Generate the workflow and push to `main` before you open a pull request.

## Sources

Gregale facts come from the run above and the
[load test guide](/docs/scenario-tests-load). Others, checked December 22, 2026:
[k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/).

## Related

- [Load test WebSockets with k6](/articles/websocket-load-test-k6)
- [Compare CPU profiles from two releases](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs)
- [Send a release to 5% of users first](/articles/canary-deploys)
- [See which routes got slower after a release](/articles/which-routes-got-slower-after-deploy)
