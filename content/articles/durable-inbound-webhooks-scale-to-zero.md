**Put something in front of your app that is always awake, checks the signature and keeps the
event until your app has handled it.** On Gregale that is built in. You give Stripe an
address from Gregale. It answers Stripe at once, wakes your app and tries again if your code
fails.

We tested it in production on December 26, 2026, with a function that marks orders as paid:

| What we did                                      | What happened                                               |
| ------------------------------------------------ | ----------------------------------------------------------- |
| Sent a signed payment event while the app slept  | Accepted in 0.35 s. The function had it 0.4 s after sending |
| Sent the same event again                        | Accepted as a duplicate, and not delivered twice            |
| Sent a forged signature, then one 10 minutes old | Both `400`. The function never ran                          |
| Broke the function for 25 seconds                | 5 tries failed. The 6th worked, 34 s after the event        |
| Broke it for 4 minutes                           | Delivered on the 9th try, after 4 min 23 s                  |
| Sent 40 events at once                           | 40 accepted, 40 delivered, no duplicates                    |
| Called the function's own address from outside   | `401`                                                       |

## What Stripe already does, and what it doesn't

Stripe tries again by itself, for up to three days. So one short outage doesn't lose a
payment. The trouble starts elsewhere:

- **Your code is slow, not down.** Stripe stops waiting, counts it as a failure and sends the
  event again while your first run is still working.
- **You get an event twice** and ship the order twice.
- **A bug fails every event for an hour.** The next try may come hours later, and the
  customer waits.

A receiver in front of your app takes care of the first two. For the third, it tries again
within seconds, not hours.

## Set it up in a function

You need the Hobby plan or higher. The function goes into `functions/payments/handler.js`. We
used two senders, Stripe and our own warehouse:

```js
export const config = {
  webhooks: [
    { name: 'stripe', provider: 'stripe', signingSecretEnv: 'STRIPE_WEBHOOK_SECRET' },
    { name: 'warehouse', provider: 'generic', signingSecretEnv: 'WAREHOUSE_WEBHOOK_SECRET' },
  ],
};

export async function handler(event) {
  if (event.headers['x-faas-invocation-source'] !== 'inbound_webhook') {
    return { status: 403, body: { error: 'not a webhook delivery' } };
  }
  const id = event.headers['x-gregale-webhook-event-id'];
  await markPaid(id, event.body.data.object); // throw here and Gregale tries again
  return { status: 200, body: { ok: true } };
}
```

Put the secrets into a file that you don't commit, deploy, and copy the address that the
deploy prints into Stripe:

```bash
gregale deploy --secrets-file .env.production
```

You don't check Stripe's signature in your code. Gregale did that before it accepted the
event, and nobody outside can set the `x-faas-invocation-source` header. The header is how
your code knows that the event is real.

Not using functions? A normal app works too. Create the address with
`POST /v1/apps/{app}/inbound-webhooks` and name the path that should get the events. The
[webhook documentation](/docs/inbound-webhooks) has the full request.

## Change the waiting time before you rely on it

This is the part we would not skip. Each plan has a number of tries: 3 on Hobby, 10 on Pro
and 25 on Scale. By default the first tries come quickly, after about 1, 5 and 10 seconds. On
Hobby that means all three are over in about 5 seconds, which is shorter than many restarts.

A `gregale.yaml` next to the function spreads them out:

```yaml
retry_policy:
  max_attempts: 3
  base_seconds: 15
  max_seconds: 60
```

We tried exactly this. The function was broken for 40 seconds, and the tries came after 0, 15
and 46 seconds. The third one worked. Use a bigger `base_seconds` if your app can be away for
longer. Deploy this setting from the function's own folder. A deploy of several functions
together refused it in our test.

If all tries fail, the event is kept for at least 30 days. `gregale invocation list` shows
it with its error, so you know which orders to repair.

## Make it safe to run twice

Gregale drops an event with an ID it has already seen. Your code can still run twice, for
example if it saves the order and then crashes before it answers. So store the event ID in
the same database transaction as the change:

```sql
insert into handled_events (id) values ($1) on conflict do nothing;
```

If that inserts nothing, the work is done already, and you can answer `200`.
[Our guide to GitHub's repeated deliveries](/articles/github-webhook-redelivery-idempotency)
goes through this step by step.

## Which senders work

`stripe`, `github`, `shopify`, and everything that follows the Standard Webhooks format, such
as Svix. For your own systems there is `generic`. The sender signs the time, the event ID,
the type and the body with a shared secret, and Gregale checks all of it. A request older
than 5 minutes is refused.

## Limits

- **Events per minute:** 1,200 on Hobby, 3,000 on Pro and 6,000 on Scale. Past that the
  sender gets `429` and tries again later. (The number for Free is 60, but receiving webhooks
  starts with Hobby.)
- **The answer is always the same.** The sender gets `202` before your code runs. If a sender
  needs an answer that your code computes, let it call your app directly.
- **Events can arrive in another order** than they happened, which is also true for Stripe
  itself.

## What others offer

| Option            | What you get                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**       | Part of the platform that runs your app. Checks the signature, drops duplicates, wakes the app, tries again                       |
| **Stripe alone**  | Tries again for up to three days, with longer and longer breaks                                                                   |
| **Hookdeck**      | A separate service in front of any host. Up to 50 automatic tries per event, and strong tools to route, change and search events  |
| **Vercel Queues** | A queue in beta on all plans. You write the function that checks the signature and puts the event in the queue, and the one after |
| **Render Free**   | No receiver. A free service sleeps after 15 minutes and takes about one minute to come back, while the sender waits               |

If you receive events for apps on several clouds, or need to change them on the way, Hookdeck
fits better.

Checked against each vendor's public documentation on December 26, 2026:
[Stripe](https://docs.stripe.com/webhooks), [Hookdeck](https://hookdeck.com/docs/retries),
[Vercel Queues](https://vercel.com/docs/queues), [Render](https://render.com/docs/free).

## Next steps

- [Start from our Stripe example](https://github.com/gregale-dev/durable-stripe-webhooks).
- [Host a Shopify app that does not lose an order](/solutions/shopify-apps).
- [Send webhooks to your own customers](/articles/send-signed-deployment-webhooks-with-retries).
- [Run code when a row in Postgres changes](/articles/run-code-when-postgres-row-changes).
- [Webhooks and workflows on Gregale](/features/durable-webhooks-and-workflows), and
  [what each plan includes](/pricing).
