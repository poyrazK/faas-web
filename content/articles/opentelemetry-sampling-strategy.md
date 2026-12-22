**To keep rare errors, decide after the trace is finished, not when it starts.
In our test, keeping a random 5% at the start saved 4 of 24 errors and none of 48
slow requests. Deciding at the end in the OpenTelemetry Collector saved all of
them, with nearly the same number of traces and 29 MB more memory.**

| 24,000 traces, 24 errors, 48 slow | Random 5% at the start (head) | Errors, slow ones and 5% (tail) |
| --------------------------------- | ----------------------------- | ------------------------------- |
| Traces kept                       | 1,224                         | 1,298                           |
| Errors kept                       | 4 of 24                       | **24 of 24**                    |
| Requests over 1 second kept       | 0 of 48                       | **48 of 48**                    |
| Peak Collector memory             | 179 MB                        | 208 MB                          |

## What we tested

On 22 December 2026 we sent the same traffic twice through the OpenTelemetry
Collector (contrib build 0.167.0) on a laptop: 24,000 traces of four spans each, at
800 traces a second. One in 1,000 had an error and two in 1,000 took longer than a
second. The first run used the probabilistic sampler, the second the tail sampler.

The traces were made by a script and were short. Your memory use depends on how
large and how long yours are.

## Why head sampling loses errors

Head sampling makes its choice at the first span. At that moment nobody knows
whether the request will fail. So an error has the same 5% chance as a health
check.

With 24 errors you expect to keep about one. We kept four, by luck. For one
customer's failed payment, the likely result is no trace at all.

Head sampling is still useful. It is one setting, needs no memory, and also saves
the work of creating and sending spans. It works well for totals and typical
timings, not for finding one bad request.

## The setup that keeps them

```yaml
processors:
  tail_sampling:
    decision_wait: 10s
    num_traces: 50000
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow
        type: latency
        latency: { threshold_ms: 1000 }
      - name: normal
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, tail_sampling, batch]
      exporters: [otlp]
```

A trace is kept if any policy says yes. The three together mean: all errors,
everything over a second, and 5% of the rest, so you know what normal looks like.

Your apps must send everything to the Collector. If they already sample at 5%, the
Collector never sees the other 95%. The SDK's default, `parentbased_always_on`, is
right for this.

### Set the wait and the size together

The Collector holds each trace until `decision_wait` is over. Then it decides.
`num_traces` is how many it can hold. If more arrive, the oldest are dropped, and
your error may be one of them:

```text
traces a second × decision_wait = traces held
800 × 10 s = 8,000            below 50,000, fine
6,000 × 10 s = 60,000         too many: raise num_traces or shorten the wait
```

With the defaults, 30 seconds and 50,000 traces, the limit is about 1,660 traces a
second. Make the wait longer than your slowest normal request, or late spans are
missing when the decision is made.

### One trace, one Collector

All spans of a trace have to reach the same Collector. With two of them behind a
normal load balancer, each sees half of the trace. The one that got only healthy
spans may throw its half away.

Put a first layer of Collectors in front that uses the load-balancing exporter with
`routing_key: traceID`. For most small teams, one Collector is enough and saves
this step. If it restarts, you lose the traces it was holding.

### What counts as an error

`status_code: ERROR` finds spans that your code or library marked as failed. An
HTTP 404 usually isn't. A request that returns 200 with an error in the body isn't
either. Mark those yourself:

```python
span.set_status(Status(StatusCode.ERROR, "payment declined"))
```

## Which to pick

| Your case                                 | Pick                                      |
| ----------------------------------------- | ----------------------------------------- |
| Fewer than about 50 traces a second       | Keep everything                           |
| You need trends, not single requests      | Head sampling                             |
| You look for rare errors or slow requests | Tail sampling                             |
| Creating spans itself costs too much      | Head sampling, plus error logs            |
| Very high traffic                         | Head to 20–50%, then tail on what is left |

The last row loses some errors again. It is a compromise, so write it down for the
person who will look for a missing trace.

Count requests and errors with metrics, not from sampled traces. After sampling,
our error rate would look like 1.8% and not 0.1%.

## Verify it

Send 1,000 normal requests and three that fail to a test environment. Wait longer
than `decision_wait` and search for the three. All must be there, with all their
spans. Then send twice your peak traffic and watch the Collector's own metrics for
traces dropped too early.

## On Gregale

Gregale (we run it) records traces for an app when you turn tracing on in
`gregale.yaml`. On busy routes it keeps the first 30 traced requests per route,
method and status each minute, plus separate samples of errors, so rare failures
aren't left to chance. It can also forward traces to an OTLP address. If you want
rules of your own, such as every request over a second, point it at a Collector you
run elsewhere. That Collector holds traces in memory and must stay on, so it doesn't
fit a platform that pauses idle apps.

Related: [OpenTelemetry vs Datadog](/articles/opentelemetry-vs-datadog), [find slow
SQL with zero-code tracing](/articles/zero-code-otel-sql-regression-tracing) and
[trace propagation](/docs/trace-propagation).

Sources: our test; OpenTelemetry on
[sampling](https://opentelemetry.io/docs/concepts/sampling/), [scaling the
Collector](https://opentelemetry.io/docs/collector/scaling/) and [SDK
settings](https://opentelemetry.io/docs/languages/sdk-configuration/general/); the
[tail
sampling](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md)
and
[probabilistic](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/probabilisticsamplerprocessor/README.md)
processors. Checked 22 December 2026.
