**These two aren't rivals. OpenTelemetry collects traces, metrics and logs, and
Datadog stores and shows them. If you may change vendors, instrument your code
with OpenTelemetry and send the data to Datadog. In our test, moving to another
vendor then took two environment variables and no code. Dashboards and alerts
don't move that way, and you should plan for those.**

| What you would have to change | OpenTelemetry in the code | Datadog's own library            |
| ----------------------------- | ------------------------- | -------------------------------- |
| Code for your own spans       | Nothing                   | Nothing if you used the OTel API |
| Start command and packages    | Nothing                   | Replace the library              |
| Address and key               | Two variables             | New setup                        |
| Agent on each server          | Your Collector stays      | Remove it, install another       |
| Dashboards                    | Build again               | Build again                      |
| Alerts and on-call rules      | Build again               | Build again                      |
| Old data                      | Stays with the old vendor | Stays with the old vendor        |

## What we tested

On 22 December 2026 we wrote a small Flask app with one custom span, using only the
OpenTelemetry API. We ran it three times without touching the code:

1. With OpenTelemetry's launcher, sending to a stand-in for vendor A.
2. The same, sending to a stand-in for vendor B. We changed
   `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS`.
3. With Datadog's launcher, `ddtrace-run`, and `DD_TRACE_OTEL_ENABLED=true`, sending
   to a stand-in for the Datadog agent.

Our custom span arrived each time. The receivers were small local programs and not
real vendor accounts. So this shows that the data arrives, not how it looks in each
product.

## The part you can keep

Write your own spans with the OpenTelemetry API, whatever you use today:

```python
from opentelemetry import trace

tracer = trace.get_tracer("shop")

def charge(order):
    with tracer.start_as_current_span("charge-card") as span:
        span.set_attribute("order.id", order.id)
        return payments.charge(order)
```

The API is separate from the part that sends the data. Datadog's own libraries
accept these spans as well. So you can keep Datadog's library now and still avoid
its API in your code.

To switch, change where the data goes:

```bash
OTEL_SERVICE_NAME=shop
OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp.vendor.example
OTEL_EXPORTER_OTLP_HEADERS=api-key=...
```

With several services, send everything to your own Collector and set the vendor
there. Then you change one place. The Collector can also send to two vendors at
once for a few weeks, which is the safest way to compare them.

## The part you can't keep

### Dashboards and alerts

Each vendor has its own query language. Your charts, alerts, service targets and
on-call rules have to be built again. For most teams this is the largest part of a
move. Count them before you decide, and leave out those nobody has opened in three
months.

### Datadog features that need Datadog's library

Traces, logs, metrics and the links between them work with plain OpenTelemetry.
According to Datadog's compatibility page, these need Datadog's own library or its
version of the OpenTelemetry one, which is still in preview:

- Continuous Profiler
- Live Debugger and Dynamic Instrumentation
- App and API Protection, and Code Security
- Data Streams Monitoring

If you use one of them each week, that is a good reason to stay with Datadog's
library. You give up some freedom and get something for it.

### Names

OpenTelemetry has fixed names for common fields, such as
`http.response.status_code`. Use them, and don't add a vendor's prefix to your own
attributes. Otherwise you change queries twice.

## What it costs

Datadog's list prices with yearly billing are $15 per server a month for
infrastructure (Pro) and $31 for APM. Each APM server includes 150 GB of ingested
spans and 1 million indexed ones.

An example with four servers, 20 requests a second and 10 spans of 500 bytes each:

| Part                                     | Calculation                         | A month  |
| ---------------------------------------- | ----------------------------------- | -------- |
| Infrastructure and APM                   | 4 × ($15 + $31)                     | $184     |
| Span data, about 260 GB                  | Under the 600 GB included           | $0       |
| Indexed spans, 5% of 518 million         | 26 million, less 4 million, × $1.70 | $37      |
| **Total before logs and custom metrics** |                                     | **$221** |

Metrics from your own code count as custom metrics. Pro includes 100 per server,
and each further 100 cost $5. A tag with many values, such as a customer ID, creates
one metric per value. That's how bills grow by surprise.

OpenTelemetry costs nothing as software, but the data still needs a home. Grafana
Cloud Pro starts at $19 a month plus usage and Honeycomb Pro at $150. If you host it
yourself, you pay with your time.

## Which to pick

| Your case                            | Pick                                      |
| ------------------------------------ | ----------------------------------------- |
| New app, vendor not decided          | OpenTelemetry to any vendor               |
| Happy with Datadog, no plan to leave | Datadog's library, OTel API for own spans |
| You need its profiler or debugger    | Datadog's library                         |
| You leave within a year              | OpenTelemetry through a Collector         |
| One small app                        | Error tracking and logs may be enough     |

## Verify it

Before you sign or renew, do a small version of the move. Point one service at a
second vendor's trial through the Collector. Find the same slow request in both,
build your most important dashboard again and trigger one alert. Note the hours.
Multiply them by the number of dashboards and alerts you still use.

## On Gregale

Gregale (we run it) uses the open side of this. Turn tracing on and it can forward
an app's traces to an OTLP address of your choice, a Datadog or Grafana endpoint for
example. It doesn't replace Datadog: you can't install Datadog's host agent there,
because you don't manage the servers. If your team depends on that agent, use
servers of your own.

Related: [OpenTelemetry sampling that keeps
errors](/articles/opentelemetry-sampling-strategy), [find slow SQL with zero-code
tracing](/articles/zero-code-otel-sql-regression-tracing) and [trace
propagation](/docs/trace-propagation).

Sources: our test; Datadog on
[OpenTelemetry](https://docs.datadoghq.com/opentelemetry/),
[compatibility](https://docs.datadoghq.com/opentelemetry/compatibility/),
[prices](https://www.datadoghq.com/pricing/list/) and [custom
metrics](https://docs.datadoghq.com/account_management/billing/custom_metrics/);
[Honeycomb](https://www.honeycomb.io/pricing) and
[Grafana](https://grafana.com/pricing/) prices. Checked 22 December 2026.
