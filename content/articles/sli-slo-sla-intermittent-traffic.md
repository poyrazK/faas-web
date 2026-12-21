**An SLI is the measurement, an SLO is your internal target for it, and an
SLA is the promise you make to customers, with a remedy when you miss it.
For an API with intermittent traffic, define the SLI per user operation,
not per HTTP request, and add a synthetic probe so that outages with no
traffic still count. In our simulated week, a 40-minute night outage
never showed up in any request-based number, while one user's retries
during a 6-minute day outage spent the whole 99.9% error budget.**

```text
SLI   good operations / valid operations, per 7 days
      (an operation = a user action, counted by its final attempt)
      + probe minutes OK / probe minutes, from an outside check
SLO   99.5% of operations and 99.5% of probe minutes, 7-day window
SLA   99.0% monthly, excluding announced maintenance; credit 10% if missed
```

## What we saw

This section is a calculation on synthetic data, not a production
measurement. On 20 December 2026 we generated one week of traffic for a
small business API (Poisson arrivals, seed 20261220): about 0.55 requests
a minute on weekday working hours, far less in the evening and on
weekends, and 0.01 a minute at night. Clients retried a 503 up to three
times. The week had 2,156 user operations and 2,162 HTTP requests, and
8,317 of its 10,080 minutes (82.5%) had no traffic at all.

We added three incidents:

| Incident                               | Requests affected                      |
| -------------------------------------- | -------------------------------------- |
| Wednesday 03:10–03:50, outage (40 min) | None: nobody called                    |
| Thursday 14:02–14:08, outage (6 min)   | 3 operations, 9 HTTP 503s with retries |
| Saturday 06:00–06:30, maintenance      | None, and announced                    |

The same week gave very different numbers depending on the SLI:

| SLI                                              | Result | Saw the night outage |
| ------------------------------------------------ | ------ | -------------------- |
| Good HTTP requests / all requests                | 99.58% | No                   |
| Good operations (final attempt) / all operations | 99.86% | No                   |
| Good minutes, empty minutes counted as good      | 99.97% | No                   |
| Good minutes, empty minutes left out             | 99.83% | No                   |
| Probe every minute, maintenance left out         | 99.54% | Yes                  |

The error budget at 99.9% was 2.16 bad requests for the week. One
customer pressing a button during the day outage, with three automatic
retries, spent all of it. Counting operations instead of requests stops
retries from tripling the damage. Leaving empty minutes out of a
time-based SLI makes the few busy minutes count more; counting them as
good hides almost everything.

Only an outside probe saw the 40 minutes at night. With probes every 5
minutes, the night outage was 8 failed probes, and the 6-minute day
outage was 1 or 2 depending on where the probes fell.

| SLO for the week | Bad requests allowed | Bad probe minutes allowed |
| ---------------- | -------------------- | ------------------------- |
| 99.9%            | 2.2                  | 10                        |
| 99.5%            | 10.8                 | 50                        |
| 99%              | 21.6                 | 100                       |

## Why request-based SLOs fail at low traffic

### 1. No traffic means no signal

A request-based SLI can only see failures someone ran into. At night,
the first user of the morning finds the outage, and the SLI books it then.

### 2. Small numbers swing

With a few hundred requests a day, one bad minute moves the SLI by tenths
of a percent. Use a 7- or 28-day window, and require a minimum number of
events before an alert fires.

### 3. Retries multiply failures

Count each user action once, by its final attempt, so a client's retry
policy doesn't decide your reliability number.

## SLI, SLO and SLA side by side

Checked 20 December 2026, against Google's [SRE book chapter on service
level objectives](https://sre.google/sre-book/service-level-objectives/)
and [the SRE workbook on implementing
SLOs](https://sre.google/workbook/implementing-slos/):

| Term | What it is                        | Who sees it      | When missed                          |
| ---- | --------------------------------- | ---------------- | ------------------------------------ |
| SLI  | A measured ratio of good to valid | Engineers        | Nothing by itself                    |
| SLO  | A target for an SLI over a window | Team, product    | Stop risky releases, fix reliability |
| SLA  | A contract, usually below the SLO | Customers, legal | Credits or refunds                   |

Set the SLA below the SLO, so the team reacts before the contract is at
risk.

## On Gregale

Gregale's [synthetic checks](/docs/synthetic-checks), on Hobby and above,
request a path on your app every 5, 15 or 60 minutes from outside, through
DNS, TLS, the edge and a wake if the app is parked. The timeout (1 to 30
seconds) includes the wake, so a slow wake counts as a failure if it
exceeds it. Up to 5 checks per app; `gregale alert check status` shows
uptime over 24 hours and 7 days. That gives you the probe half of the SLI
above at 5-minute resolution, not 1-minute.

[Alert presets](/docs/alerts-presets) cover availability, latency and
error rate. A rule on an error rate or latency percentile fires only when
its window holds at least 10 requests; with fewer it reads `unknown` and
stays quiet. For an API like the one above, which saw 9 requests in its
day outage, that is why the probe matters.

Related: [synthetic uptime checks with scale to zero](/articles/synthetic-uptime-checks-scale-to-zero),
[alerting when a cron job stops running](/articles/alert-when-cron-job-stops-running),
[verifying a production deployment](/articles/verify-production-deployment)
and [deployment health checks](/articles/deployment-health-checks).

Sources: the Google SRE book and workbook linked above, checked 20
December 2026. Numbers calculated from a synthetic week of traffic
generated with Python 3.15.
