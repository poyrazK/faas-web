**Gregale can tell your own systems when a release goes live, and when one fails.** It sends a
signed message to an address of yours about a second later. If your side is down, Gregale tries
again by itself, up to seven times over several hours.

Use it to post in a team chat, to start tests after a release, or to keep a list of releases for
an audit.

We tried it on December 26, 2026, with a receiver of our own:

| What happened                                     | What we got                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| A release went live                               | `deployment.live` after 1.1 seconds, with a correct signature                |
| Our receiver answered `503`                       | A second try by itself, 26 seconds later. It worked                          |
| Our receiver had the wrong key and answered `401` | Gregale stopped at once. After we fixed the key, one command sent it again   |
| A release crashed at the start                    | `deployment.failed` with the reason and a hint. The old version kept running |

## Set it up

```bash
gregale webhook create --app my-api \
  --target-url https://hooks.example.com/gregale \
  --event deployment.live --event deployment.failed
```

The command prints a signing key **once**. Save it in the secrets of your receiver. The key is how
you know that a message is really from Gregale.

Do you want the news of all your apps in one place, also of apps that you make later? Then use
[one webhook for the whole account](/docs/account-release-webhooks).

## Check the signature

Three headers belong together: `X-Faas-Webhook-Timestamp`, `X-Faas-Delivery-Id` and
`X-Faas-Webhook-Signature`. This is the check that our receiver used:

```js
import crypto from 'node:crypto';

function verify(rawBody, headers, secret) {
  const ts = headers['x-faas-webhook-timestamp'];
  const id = headers['x-faas-delivery-id'];
  const want = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${id}.`)
    .update(rawBody)
    .digest('hex');
  const got = String(headers['x-faas-webhook-signature'] || '').replace(/^sha256=/, '');
  const fresh = Math.abs(Date.now() / 1000 - Number(ts)) < 300; // not older than 5 minutes
  return (
    fresh &&
    got.length === want.length &&
    crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))
  );
}
```

- **Use the body exactly as it arrived.** If you read the JSON and write it again, the bytes
  change and the check fails.
- **Refuse old messages.** Otherwise somebody could record one and send it again.
- The Go, Node.js and Python SDKs
  [have this check built in](/docs/webhook-receiver-verification).

## What your answer means

| You answer                             | Gregale                                                          |
| -------------------------------------- | ---------------------------------------------------------------- |
| `2xx` within 10 seconds                | Is happy                                                         |
| `408`, `429`, `5xx`, or nothing at all | Tries again after about 30 s, 2 min, 10 min, 20 min, 1 h and 6 h |
| Any other `4xx`, or a redirect         | Stops, and keeps the message as `dead`                           |

Look at what was sent, and send a dead message again:

```bash
gregale webhook deliveries --app my-api WEBHOOK_ID
gregale webhook retry --app my-api WEBHOOK_ID DELIVERY_ID
```

Finished messages stay in the list for 90 days.

## The same message can come twice

Delivery is at least once. Your receiver may save something and then lose the connection before it
can answer. Gregale can't know that, and sends the message again. Every try has the same
`X-Faas-Delivery-Id`. Save that ID together with what you do, and when an ID comes back, just
answer `200`.

## Try it on a sample

[Download the example](/examples/signed-outbound-webhooks.zip). It makes a receiver and a small
app, answers the first message with `503`, and shows how the second try arrives. It stores
nothing, so it does not demonstrate durable deduplication. For a quick look without any code, send
the messages to our free [webhook tester](/tools/webhook-tester).

## How other platforms compare

| Platform    | Signature                                             | If your side is down                                    |
| ----------- | ----------------------------------------------------- | ------------------------------------------------------- |
| **Gregale** | Yes, over the time, the ID and the body               | Up to 7 tries. You can send a dead one again            |
| **Vercel**  | Yes, HMAC-SHA1 over the body                          | Tries for up to 24 hours, then the message is gone      |
| **Render**  | Yes, HMAC-SHA256                                      | Up to 8 tries                                           |
| **Heroku**  | Yes, HMAC-SHA256                                      | Tries for up to 72 hours, if you chose the `sync` level |
| **Netlify** | Optional, as a signed web token                       | We didn't find it in the docs                           |
| **Railway** | No signature. You can add a secret header of your own | Up to 3 more tries                                      |

Checked on December 26, 2026:
[Vercel webhooks](https://vercel.com/docs/webhooks/webhooks-api),
[Render webhooks](https://render.com/docs/webhooks),
[Heroku app webhooks](https://devcenter.heroku.com/articles/app-webhooks),
[Netlify deploy notifications](https://docs.netlify.com/deploy/deploy-notifications/),
[Railway webhooks](https://docs.railway.com/observability/webhooks).

## What it costs

There is no price per message. Outbound webhooks are in beta on the paid plans:

| Plan  | Monthly | Webhooks per app | Webhooks per account |
| ----- | ------: | ---------------: | -------------------: |
| Hobby |     $10 |                3 |                   10 |
| Pro   |     $30 |               10 |                   30 |
| Scale |     $99 |               25 |                  100 |

See [pricing](/pricing).

## Related

- [Receive webhooks from Stripe or GitHub](/articles/durable-inbound-webhooks-scale-to-zero)
- [What is a webhook?](/articles/what-is-a-webhook)
- [Refuse a broken release before customers see it](/articles/deployment-health-checks)
- [Docs: outbound webhooks](/docs/webhooks)
