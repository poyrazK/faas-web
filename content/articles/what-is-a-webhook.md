**A webhook is an HTTP request that one application sends to a URL you give
it when something happens**: a payment succeeds, code is pushed, an order is
placed. Instead of your app asking the other service over and over whether
anything changed, the service tells your app as soon as it does. The URL
that receives it is your webhook endpoint, a small API of your own that the
sender calls.

## How a webhook works

1. **You register a URL.** In the sending service's settings, or through its
   API, you give it your endpoint, for example
   `https://api.example.com/webhooks/payments`, and choose which events you
   want.
2. **Something happens.** The service sends an HTTP request, almost always a
   POST with a JSON body, describing the event.
3. **Your endpoint checks it and answers.** It verifies the signature that
   proves the request came from the sender, records the event, and returns a
   `2xx` status quickly.
4. **Failures are retried, or not.** If your endpoint is down or too slow,
   many senders try again later. Some don't, so it depends on the sender.

A delivery that follows the [Standard Webhooks](#standard-webhooks)
convention looks like this:

```http
POST /webhooks/payments HTTP/1.1
Host: api.example.com
Content-Type: application/json
webhook-id: msg_2KWPBgLlAfxdpx2AI54pPJ85f4W
webhook-timestamp: 1765180800
webhook-signature: v1,K5oZfzN95Z9UVu1EsfQmfVNQhnkZ2pj9o9NDN/H/pI4=

{"type": "invoice.paid", "data": {"id": "in_123", "amount_paid": 2000}}
```

Webhooks are sometimes called HTTP callbacks or reverse APIs: with an API,
your code makes the call; with a webhook, the other service calls you.

Slack and Discord also use the word for the opposite direction. Their
"incoming webhooks" are URLs they give you, and your code posts messages to
them.

## Webhooks vs polling vs WebSockets

|                   | Webhook                            | Polling                              | WebSocket                               |
| ----------------- | ---------------------------------- | ------------------------------------ | --------------------------------------- |
| Who starts it     | The service, when an event happens | Your app, on a timer                 | Your app opens it; both sides then send |
| Delay             | Seconds after the event            | Up to one polling interval           | Near instant while connected            |
| Wasted work       | None: one request per event        | Most requests find nothing new       | A connection held open the whole time   |
| What you must run | A public HTTPS endpoint            | A scheduled job                      | A long-lived connection and reconnects  |
| Good for          | Server-to-server events            | APIs with no webhooks, or a backstop | Live updates to a browser or app        |

Polling still has a place next to webhooks: a daily job that asks for
anything changed catches events that were never delivered.

## Examples of webhooks

| Service     | What it sends                            | Signature header                    | If your endpoint fails                                                                                                      |
| ----------- | ---------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Stripe**  | Payment, subscription and invoice events | `Stripe-Signature`                  | Retries for up to three days in live mode, and three times over a few hours in a sandbox                                    |
| **GitHub**  | Pushes, pull requests, issues, releases  | `X-Hub-Signature-256` (HMAC-SHA256) | No automatic retry: expects a `2xx` within 10 seconds, and you can redeliver deliveries from the past 3 days by hand or API |
| **Shopify** | Orders, products, customers, app events  | `X-Shopify-Hmac-Sha256`             | Expects a response within 5 seconds, then retries up to eight times over four hours                                         |

GitHub also sends a `ping` event as soon as you create a webhook, which is
an easy first test.

## How to receive webhooks safely

**Verify the signature.** Anyone can send a POST to a public URL. The sender
signs each request with a secret you share, usually an HMAC-SHA256 of the
raw request body. Compute the same value and compare it in constant time
before trusting anything in the body. Use the raw bytes as received: a body
parsed to JSON and serialized again won't match. GitHub's header, for
example, is `sha256=` followed by the hex HMAC:

```js
import crypto from 'node:crypto';

function verifyGitHub(rawBody, signatureHeader, secret) {
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const given = Buffer.from(signatureHeader ?? '');
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
}
```

**Reject old requests.** When the signature covers a timestamp, as in Stripe's
and Standard Webhooks' schemes, refuse requests whose timestamp is more than a
few minutes old, so a captured request can't be replayed later.

**Answer fast, work later.** Return `2xx` as soon as the event is verified and
stored, then do the slow work in a queue or background job. Senders give up
quickly: GitHub after 10 seconds, Shopify after 5. A slow handler turns into
timeouts and, at senders that retry, duplicate deliveries.

**Expect duplicates.** A retry after a timeout delivers an event your handler
may already have processed. Store each event's ID and skip IDs you've seen, as
in [handling GitHub webhook redeliveries without running the same job twice](/articles/github-webhook-redelivery-idempotency).
Retries also mean an older event can arrive after a newer one, so check the
object's current state before acting on a stale event.

**Plan for missed events.** If your endpoint was down longer than the
sender's retries, or the sender doesn't retry, events are lost unless you
redeliver them or reconcile with a periodic API call.

## Standard Webhooks

Every sender has its own header names and signing scheme, so every receiver
writes its own verification code. [Standard Webhooks](https://www.standardwebhooks.com/)
is an open specification, version 1.0, for doing it one way. A sender adds
three headers:

| Header              | What it holds                                                           |
| ------------------- | ----------------------------------------------------------------------- |
| `webhook-id`        | A unique message ID, the same on every retry: use it to drop duplicates |
| `webhook-timestamp` | When the message was sent, in Unix seconds                              |
| `webhook-signature` | The signature, for example `v1,` and a base64 HMAC-SHA256               |

The signed content is the ID, the timestamp and the body joined with dots
(`msg_id.timestamp.payload`), so the signature also protects the timestamp
against replays. The project is guided by a technical steering committee with
members from companies including Zapier, Twilio, ngrok, Supabase, Svix and
Kong.

## Test a webhook

Before writing the handler, look at what the sender really sends. Gregale's
free [webhook tester](/tools/webhook-tester) gives you a URL that shows each
request as it arrives, with its headers and body. You can switch its response
to an error to watch the sender retry, and copy a request as a curl command to
replay it against your local server.

## Send a webhook when your data changes

If the event is a change in your own Postgres table, the database can start it.
Then a change made by a script or by hand sends the webhook too: [run code when a
Postgres row changes](/articles/run-code-when-postgres-row-changes).

## Receive webhooks on Gregale

An endpoint has to answer within the sender's timeout, even when your app has
been idle. Gregale's [durable inbound webhooks](/docs/inbound-webhooks)
accept a Stripe or generic signed webhook while your app is
[scaled to zero](/articles/durable-inbound-webhooks-scale-to-zero):
Gregale verifies the signature, queues the event and answers `202` at once,
then wakes the app and delivers it, with retries and a dead-letter queue if
your code fails. To send webhooks from your own app, see
[signed deployment webhooks with retries](/articles/send-signed-deployment-webhooks-with-retries).

Sources: the webhook documentation of
[Stripe](https://docs.stripe.com/webhooks),
[GitHub](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks)
and [Shopify](https://shopify.dev/docs/apps/build/webhooks/troubleshoot), and
the [Standard Webhooks specification](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md),
checked on 8 December 2026.
