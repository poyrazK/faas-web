**Subscribe to `deployment.live` to send a signed webhook when an app goes live.** Gregale signs the request, retries temporary failures, and records the outcome of each attempt. An event can enter the delivery queue without reaching the receiver. Look up its delivery ID to tell those apart.

This is the sending side of webhooks. If you're trying to receive events from Stripe or another provider, use the [inbound webhook guide](/articles/durable-inbound-webhooks-scale-to-zero) instead. For the basics of signing, retries and duplicate events, see [what is a webhook?](/articles/what-is-a-webhook)

## 1. Register a receiver and choose an event

Register the HTTPS URL without credentials in the URL, then subscribe that destination to `deployment.live` for the source app. Give each receiver a dedicated signing secret, store it in the receiver's secret manager, and don't log it. This starter asks for the CloudEvents envelope and uses the default retry policy.

The next live deployment on the source app creates an outbound delivery automatically. This example uses that lifecycle event; it doesn't depend on the custom-event outbox endpoint.

## 2. Verify the signature on the exact bytes received

The receiver reads `X-Faas-Webhook-Timestamp`, `X-Faas-Delivery-Id`, and `X-Faas-Webhook-Signature`. Verify HMAC-SHA256 over:

```text
<unix-timestamp>.<delivery-id>.<raw-body>
```

Compare against the hex signature after the `sha256=` prefix using a constant-time comparison. Reject timestamps outside a window you choose, and verify before decoding the JSON. Re-serializing the body can change the signed bytes. The timestamp is for the **attempt**; the delivery ID stays the same across retries. Neither receiving a valid signature nor receiving an HTTP retry makes processing exactly once.

## 3. Watch one temporary failure recover

[Download the stateless Python starter](/examples/signed-outbound-webhooks.zip). Run it only in a disposable Gregale workspace. It creates a public **synthetic** receiver and a separate disposable source app. It registers the receiver's generated HTTPS URL, subscribes the source to `deployment.live`, and deploys the source to trigger the event. It does not contact a customer's endpoint or need a database. Use the [Gregale CLI](/docs/install), Bash, curl, jq, OpenSSL and Python 3. Export a test `GREGALE_TOKEN` that can manage the temporary app, its secrets and its webhooks, then run:

```bash
bash run-demo.sh
```

The fixture checks that an unsigned control request is refused. For the signed event, the receiver verifies the signature on both attempts, deliberately answers 503 the first time, and returns 200 on the automatic retry. Inspect the same delivery's `attempts` endpoint in the [webhooks API](/docs/api/webhooks) to see both outcomes; the ledger does not keep request or response bodies. The fixture uses the attempt header only to trigger the synthetic failure, not as an authentication or deduplication signal. Cleanup removes only the two test apps it created.

## Make production retries safe

Deliveries are at least once: a receiver can commit a write successfully even if the sender never gets its response. After verifying the signature, record the delivery ID durably and apply the side effect in the same transaction where possible. Return a 2xx for a verified duplicate you've already processed. For side effects outside that transaction, use a durable business idempotency key or an outbox of your own. The starter intentionally performs no business writes and does not demonstrate durable deduplication.

## How other platforms compare

| Platform    | Deployment webhooks: signing and retries                                                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale** | `deployment.live` deliveries are signed with HMAC-SHA256 over the timestamp, delivery ID and raw body, retried on temporary failures, and each attempt is recorded under one delivery ID |
| **Vercel**  | Each request carries `x-vercel-signature`, an HMAC-SHA1 of the body; a delivery without a 2xx is retried with exponential backoff for up to 24 hours                                     |
| **Render**  | Webhooks need a Pro plan or higher; each notification carries a `webhook-signature` (Standard Webhooks) and is tried up to 8 times if the endpoint doesn't answer 2xx within 15 seconds  |
| **Heroku**  | App webhooks for `api:release` are signed in `Heroku-Webhook-Hmac-SHA256`; `sync` subscriptions are retried until they succeed or reach a limit, `notify` ones aren't retried            |
| **Railway** | Deployment status webhooks aren't cryptographically signed, so you add a secret header yourself; a failed delivery is retried up to 3 times                                              |

Checked against each vendor's public documentation on December 6, 2026:
[Vercel webhooks](https://vercel.com/docs/webhooks/webhooks-api),
[Render webhooks](https://render.com/docs/webhooks),
[Heroku app webhooks](https://devcenter.heroku.com/articles/app-webhooks),
[Railway webhooks](https://docs.railway.com/observability/webhooks).
Gregale: [Application outbox](/docs/event-driven#application-outbox).

See the [application outbox](/docs/event-driven#application-outbox) for retry behavior and limits.

Building webhooks for your own customers? Compare [Cloud Tasks and Pub/Sub](/articles/cloud-tasks-vs-pubsub-webhooks) for one slow and one failing customer, or see [what QStash charges for retries](/articles/upstash-qstash-pricing).
