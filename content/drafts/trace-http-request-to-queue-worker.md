# Trace an HTTP request through a background queue with OpenTelemetry

> **Draft. Not for publication.** The queue and tracing APIs are mocked in the local tests. The Scale test workspace reported both capabilities disabled at preflight, so no hosted queue, lease, or trace lookup was exercised. Publish only after the exact starter completes the hosted drill.

An API returns `202 Accepted` for an export. A minute later, someone asks why it hasn't finished. The API access log tells you when the request returned, not whether the worker started or retried. Pass the request's [W3C trace context](https://www.w3.org/TR/trace-context/) into the queue, then look up the HTTP request and the worker's invocation by the same trace ID. That lets you investigate the original request without searching every service for a customer identifier.

## Pass the context when you enqueue

Gregale supplies a request-scoped `traceparent` to the handler and a canonical `X-Gregale-Trace-Id` to the handler and the HTTP caller. Use the inbound header on the current request. The boot or wake environment variable `TRACEPARENT` isn't refreshed for every request on a warm instance.

In the starter, `POST /exports` sends one synthetic export to a named queue. It forwards only `traceparent` for tracing. With OpenTelemetry instrumentation, inject the active producer span's context on the enqueue HTTP call instead; the trace ID stays the same while the parent span ID can change. Don't forward the caller's authorization, cookies, baggage, or request body to the control plane.

The producer passes three different identifiers through the drill:

| Identifier          | What it answers                                              |
| ------------------- | ------------------------------------------------------------ |
| Canonical trace ID  | Which HTTP and queue events belong to this trace?            |
| `X-Faas-Request-Id` | Which incoming HTTP request did I actually submit?           |
| Queue invocation ID | Which accepted queue item did the worker lease and complete? |

A random synthetic export marker lets the test check that it leased its own message. It is not a trace ID, and a trace ID is not an idempotency key: a single trace can legitimately enqueue more than one item.

## Follow one failed attempt and one successful attempt

Start with the runnable starter's [setup and verification](../../examples/trace-http-request-to-queue-worker/README.md). It uses a private producer on Gregale and a worker process you run from your terminal. Use new disposable resources on a workspace with queue and trace lookup access. This is not a procedure for leasing real customer jobs.

The worker checks the exact queue invocation ID, synthetic marker, and trace context before touching either lease. It deliberately nacks attempt one, records a short retry delay, then gets a new lease for attempt two. The second attempt computes a fixed CSV checksum and acknowledges the lease. There is no external write. In production, put an idempotency check around real writes and callbacks: a successful side effect and a successful queue ack are separate events.

Then look up `GET /v1/account/traces/{trace_id}` (or use `gregale debug trace <trace-id>` if your installed CLI exposes it). A passing hosted drill requires both a retained match for the exact original HTTP request and the exact queue invocation under that trace. The invocation must be `completed` with two attempts and preserve the trace context. A `202`, a successful ack, or an application log with a printed ID doesn't prove the trace joined.

## Read queue time separately from worker time

- **Enqueue to latest claim:** `started_at - created_at`. After a retry, this includes the first attempt and any retry delay, not just initial queue wait.
- **Latest claim to completion:** `completed_at - started_at`. This is the latest lease-to-completion interval, not just CPU time in your handler.
- **Queue lifetime:** `completed_at - created_at`.

Gregale's trace projection keeps the latest claim time, not a timestamp for every earlier lease. Don't subtract these values to invent a first-attempt duration. This drill proves platform correlation without an external collector; instrument and export worker child spans separately if you need timings for each stage inside the worker.

See [trace propagation](/docs/trace-propagation) for the context contract and [pull queue leases](/docs/queue-pull-leases) for lease expiry and acknowledgements.
