**To make a workflow wait for a webhook, such as a Stripe payment that
succeeded, a GitHub check that finished or a document that was signed, start
the outside action in a step and give the provider the run ID as metadata.
Then `await wf.waitForEvent(...)`. Your webhook handler verifies the
provider's signature, reads the run ID back and sends the event to that run.
While the run waits, no server, connection or instance waits with it. A
timeout gives you the fallback path.** We tested both paths on Gregale on
December 6, 2026. A paid order was fulfilled 4 seconds after its event
arrived. An unpaid order was cancelled when its 1-minute window ran out.

## The workflow

```js
import { defineWorkflow } from '@gregale/sdk-node/workflows';
import { orders, payments } from './services.js';

export const checkout = defineWorkflow('checkout', async (order, wf) => {
  const intent = await wf.step('create_payment', ({ idempotencyKey }) =>
    payments.createIntent(order, { runId: wf.runId, idempotencyKey })
  );

  const paid = await wf.waitForEvent('payment', {
    event: 'payment_succeeded',
    timeout: order.payWindow ?? '1h',
  });
  if (!paid) {
    await wf.step('cancel_order', () => orders.cancel(order.id));
    return { outcome: 'cancelled', paymentIntent: intent.id };
  }

  await wf.step('fulfil', ({ idempotencyKey }) =>
    orders.fulfil(order.id, paid.payment_intent, idempotencyKey)
  );
  return { outcome: 'paid', paymentIntent: paid.payment_intent };
});
```

With Stripe, `createIntent` puts the run ID where the webhook will carry it
back:

```js
stripe.paymentIntents.create(
  { amount: order.amount, currency: 'usd', metadata: { run_id: runId } },
  { idempotencyKey }
);
```

The step's `idempotencyKey` is `workflow/<run-id>/create_payment` on every
attempt, so a retried step doesn't create a second PaymentIntent.

## The webhook handler

```js
app.post('/webhooks/stripe', async (c) => {
  const event = stripe.webhooks.constructEvent(
    await c.req.text(), // the raw body, as Stripe signed it
    c.req.header('stripe-signature'),
    process.env.STRIPE_WEBHOOK_SECRET
  );
  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object;
    await fetch(`https://api.gregale.dev/v1/workflows/runs/${intent.metadata.run_id}/events`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.GREGALE_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': event.id,
      },
      body: JSON.stringify({
        event_name: 'payment_succeeded',
        payload: { payment_intent: intent.id },
      }),
    });
  }
  return c.json({ received: true });
});
```

Four things this handler gets right:

- **It verifies the signature on the raw body** before trusting anything in
  it. GitHub signs with the `X-Hub-Signature-256` header instead, and other
  providers have their own scheme. Never forward an unverified request to the
  run.
- **It uses the provider's event ID as the `Idempotency-Key`.** Providers
  resend webhooks. Gregale treats a repeat with the same key and body as the
  same event, so a resent webhook doesn't count as a second payment.
- **It answers quickly.** Sending the event is one API call. The fulfilment
  runs in the workflow, not in the webhook request.
- **The Gregale API key stays in your app's secrets.** Don't give it to the
  provider, and don't put it in a URL.

The webhook can arrive before the run reaches its wait, for example when a
customer pays very quickly. Gregale keeps an event sent early, and the wait
returns it as soon as it starts.

## What happens while the run waits

The call that reached `waitForEvent` records the wait and returns. The run's
status is `awaiting_event`. The app pauses about a second later and parks
after its idle timeout, and Gregale doesn't bill for either. When the event
arrives, or the timeout passes, Gregale calls the workflow again: the
recorded `create_payment` result comes back without a new call to Stripe, and
the code after the wait runs.

A wait can last up to 30 days on Hobby, 90 on Pro and 365 on Scale. Each app
holds 100 waiting runs on Hobby, 1,000 on Pro and 10,000 on Scale, besides the
ones running.

## Tested on Gregale, December 6, 2026

The `checkout` workflow above ran in a Hono app. `payments` and `orders` were
stubs that logged each call, and we sent the event with the CLI, which makes
the same API call as the handler:

```bash
gregale workflow events RUN_ID payment_succeeded --payload '{"payment_intent":"pi_o_701"}'
```

**Paid order.** `create_payment` ran at 15:17:15, and the run started
waiting the same second. We sent the event at 15:17:31. `fulfil` ran at 15:17:35, and the run
finished with `{"outcome":"paid","paymentIntent":"pi_o_701"}`.

**Unpaid order** (`"payWindow": "1m"`). The run waited from 15:17:16. At
15:18:16, exactly a minute later, the wait returned `null`, `cancel_order`
ran, and the run finished with `{"outcome":"cancelled","paymentIntent":"pi_o_702"}`.

`create_payment` ran twice in both runs, and `fulfil` twice in the paid one. The platform
returned a 503 for a call after the app had run it, and Gregale called again 5
seconds later. Each repeat carried the same idempotency key. That is
at-least-once delivery, and why every step with a side effect should pass its
key on.

## Without code: a callback step

A step-list workflow in `gregale.yaml` can wait with a `wait_for_callback`
step instead, with a `timeout` and an `on_timeout` handler. Your app completes
it through the callbacks API. For Stripe, Gregale can also complete the
callback straight from a verified Stripe webhook, without waking your app.
See [event-driven workflows](/docs/event-driven#wait-for-a-callback) and
[inbound webhooks](/docs/inbound-webhooks). We didn't test the callback step
for this page.

## How other engines wait for a webhook

Checked on each vendor's pages on December 6, 2026:

| Engine               | How the run waits                             | How the webhook reaches it                                   |
| -------------------- | --------------------------------------------- | ------------------------------------------------------------ |
| Trigger.dev          | `wait.forToken()`                             | The token's API endpoint or its webhook callback URL         |
| Vercel Workflow      | A hook or webhook created in the workflow     | An HTTP request to the webhook's URL, or `resume()` by token |
| Cloudflare Workflows | `step.waitForEvent`, 24 hours by default      | `instance.sendEvent` from a Worker, or the REST API          |
| Gregale              | `waitForEvent`, up to the plan's longest wait | `POST /v1/workflows/runs/{id}/events` from your handler      |

A callback URL that the provider calls directly needs no handler of yours.
Make sure something still checks the provider's signature: Vercel notes that
a hook token "doesn't authenticate the sender".

## Sources

[Trigger.dev wait for token](https://trigger.dev/docs/wait-for-token),
[Vercel Workflow concepts](https://vercel.com/docs/workflows/concepts),
[Cloudflare Workflows events](https://developers.cloudflare.com/workflows/build/events-and-parameters/),
read on December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows),
[event-driven workflows](/docs/event-driven), [plans](/docs/plans).
