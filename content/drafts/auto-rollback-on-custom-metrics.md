# Automatically roll back a deployment using custom metrics

> **Draft. Not for publication.** The synthetic checkout works locally. The hosted run stopped when Gregale's documented release-gate endpoint returned `404 no such API route`. The disposable app was removed. No hosted gate evaluation or rollback was verified.

Your checkout endpoint can return 200 even when it never records an order. An
HTTP health check sees a healthy release. To catch that kind of regression,
measure the business outcome and use that signal as a release gate.

## Check the outcome, not just the response

The runnable checkout fixture has two versions. Both acknowledge a synthetic
order with HTTP 200. A separate lookup asks for that same order ID. In v1 it
exists. In v2 the acknowledgement is identical but the order is missing. The
demo stores orders in process memory and is not an example of durable checkout.

The test client publishes `demo_checkout_recorded` as 1 when it confirms the
order and 0 when the order is missing. A real integration should measure the
result after the database write commits. Count a missing result explicitly:
a metric that goes silent is not a metric that reports zero.

## Set a gate on the app's custom metric

On a workspace where the [release-gate API](/docs/api/deployments) and custom
metrics are available, create a `custom_metric` gate for the app using
`demo_checkout_recorded`, comparison `below`, threshold `0.5` and a minimum
of three samples. These are drill settings, not production checkout policy.

[Gregale release gates](/docs/releases#release-gates) evaluate the average of
the series over the relevant window. Missing or insufficient samples can leave
a gate unjudged. In history mode it counts exported samples, so three successful
metric writes do not prove that three samples were evaluated. The metric is
app-wide, not a per-revision sample. At low
canary percentages, a healthy v1 can mask v2, so this drill deliberately uses
the post-release watch in a disposable app. Keep normal progressive rollout
and application safeguards for real production traffic.

## Verify why the release changed

In the draft fixture at `examples/custom-metric-release-gate`, the tester
deploys v1, confirms one successful synthetic order, and deploys v2 with the
post-release rollback policy enabled. It then continues verifying checkout
outcomes and publishing the metric while the broken release serves.

A passing run needs all three pieces of evidence:

1. The stable hostname serves v2, and checkout still returns 200 while the
   separate lookup finds no order.
2. The exact v2 deployment records `abort_post_release_gate` with a failed
   `checkout-recorded` gate, a metric average below the threshold, and at least
   three judged samples. A decision that says rollback was skipped is not a pass.
3. The same hostname serves v1 again and a fresh checkout records its order.
   The tester never calls rollback.

Use the [canary deployment guide](/articles/canary-deploys) for the separate
case where errors, crashes or latency already tell you that a release is bad.
