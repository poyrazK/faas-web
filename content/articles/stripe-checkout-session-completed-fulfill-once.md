**Fulfill a Stripe Checkout order from one function that both the
webhook and your success page call, and make the database refuse a second
fulfillment: a `fulfillments` table keyed by order id, written with
`INSERT … ON CONFLICT DO NOTHING`. Fulfill on `checkout.session.completed`
only when `payment_status` is `paid`, and on
`checkout.session.async_payment_succeeded` for bank debits. Stripe can
deliver the same event more than once, at the same time, and out of
order.**

```sql
create table fulfillments (
  order_id   text primary key references orders,
  source     text not null,              -- 'webhook' or 'success_page'
  created_at timestamptz not null default now()
);
```

```python
def fulfill(conn, order_id, source):
    row = conn.execute(
        "insert into fulfillments (order_id, source) values (%s, %s) "
        "on conflict do nothing returning order_id",
        (order_id, source),
    ).fetchone()
    if row:  # only the first caller gets a row back
        conn.execute("update orders set status = 'paid' where id = %s", (order_id,))
        conn.execute("insert into emails (order_id) values (%s)", (order_id,))
    return bool(row)

def handle(raw_body, signature):
    event = stripe.Webhook.construct_event(raw_body, signature, WEBHOOK_SECRET)
    session = event["data"]["object"]
    order = session["client_reference_id"]
    with psycopg.connect(DSN) as conn, conn.transaction():
        match event["type"]:
            case "checkout.session.completed":
                if session["payment_status"] in ("paid", "no_payment_required"):
                    fulfill(conn, order, "webhook")
                else:  # bank debit: paid later, or not at all
                    conn.execute("update orders set status = 'awaiting_payment' "
                                 "where id = %s and status = 'pending'", (order,))
            case "checkout.session.async_payment_succeeded":
                fulfill(conn, order, "webhook")
            case "checkout.session.async_payment_failed":
                conn.execute("update orders set status = 'payment_failed' "
                             "where id = %s and status in ('pending', 'awaiting_payment')", (order,))
            case "checkout.session.expired":
                conn.execute("update orders set status = 'expired' "
                             "where id = %s and status = 'pending'", (order,))
```

## What we saw

stripe-python 17.2.0 and PostgreSQL 16, on 20 December 2026. We built
`checkout.session.*` events with the fields Stripe documents, signed them
with a local test secret the way Stripe does, and verified each with
`stripe.Webhook.construct_event`. No Stripe account was used.

| Scenario                                                  | Fulfillments | Emails | Order status       |
| --------------------------------------------------------- | ------------ | ------ | ------------------ |
| Same `completed` event 3 times at once, check-then-insert | 3            | 3      | n/a                |
| Same event 3 times at once, `ON CONFLICT DO NOTHING`      | 1            | 1      | `paid`             |
| Webhook and success page at the same moment               | 1            | 1      | `paid`             |
| Bank debit: `completed` with `payment_status` `unpaid`    | 0            | 0      | `awaiting_payment` |
| … customer then lands on the success page                 | 0            | 0      | `awaiting_payment` |
| … then `async_payment_succeeded`                          | 1            | 1      | `paid`             |
| `async_payment_succeeded` delivered before `completed`    | 1            | 1      | `paid`             |
| `async_payment_failed`                                    | 0            | 0      | `payment_failed`   |
| `expired` (customer never paid)                           | 0            | 0      | `expired`          |

The check-then-insert handler looked up the order, found no fulfillment,
and inserted one, and all three concurrent deliveries passed the check
before any of them inserted. The primary key turned the second and third
into no-ops. The out-of-order case stayed `paid` because each status update
only moves forward from the states it expects.

Signature checks:

| Request                                       | `construct_event` raised                                          |
| --------------------------------------------- | ----------------------------------------------------------------- |
| Signature that doesn't match                  | `No signatures found matching the expected signature for payload` |
| Signed 10 minutes before                      | `Timestamp outside the tolerance zone` (default 300 s)            |
| Body parsed and re-serialized before checking | `No signatures found matching the expected signature for payload` |

The last one is the common framework bug: verify against the raw request
bytes, before any JSON parsing.

## Why orders get fulfilled twice, or never

### 1. Stripe delivers events more than once

Stripe's webhook docs say an endpoint can receive the same event more than
once, and retries failed deliveries for up to three days in live mode. A
slow first delivery and its retry can run at the same time, so a check
that reads before it writes lets both through.

### 2. The webhook and the success page race

Stripe's fulfillment guide says the fulfillment function can be called
multiple times, possibly concurrently, for the same Checkout Session, and
that the landing page alone isn't enough: a customer can pay and close the
tab. Calling one idempotent function from both gets fast fulfillment for
customers who return and guaranteed fulfillment for those who don't.

### 3. `completed` doesn't always mean paid

With bank debits and other delayed methods, the session completes with
`payment_status` `unpaid`, and the money arrives, or doesn't, days later as
`async_payment_succeeded` or `async_payment_failed`. Fulfilling on every
`completed` ships goods that were never paid for.

### 4. Events arrive out of order

Stripe doesn't guarantee delivery order. Write status changes as
transitions (`where status = 'pending'`) so a late `completed` can't undo a
`paid`.

## Events to handle

Checked 20 December 2026, against Stripe's Checkout fulfillment guide and
webhooks docs:

| Event                                      | When                       | Do                                    |
| ------------------------------------------ | -------------------------- | ------------------------------------- |
| `checkout.session.completed`               | Customer finished Checkout | Fulfill if `payment_status` is `paid` |
| `checkout.session.async_payment_succeeded` | Delayed payment succeeded  | Fulfill                               |
| `checkout.session.async_payment_failed`    | Delayed payment failed     | Mark failed, tell the customer        |
| `checkout.session.expired`                 | Session expired unpaid     | Release held stock                    |

## On Gregale

Gregale's inbound webhooks (Hobby, Pro and Scale) receive Stripe events
while the app is scaled to zero. Create an endpoint with provider `stripe`
and your `whsec_` secret; Gregale verifies the signature, stores the event
and answers Stripe `202`, then wakes the app and POSTs the payload to your
`delivery_path`. A Stripe retry of the same event is answered as a
duplicate and not delivered twice, and a bad signature gets `400
inbound_webhook_bad_signature`. The `Stripe-Signature` header isn't passed
on, so the app reads the event id from `X-Gregale-Webhook-Event-Id`. A 5xx
from your handler is retried under the app's retry policy, then lands in
dead letters for `gregale dlq replay`. Gregale doesn't deduplicate two
separate events for one session, so keep the primary key above. Details in
the [inbound webhooks docs](/docs/inbound-webhooks).

Related: [Stripe subscription webhooks and access](/articles/stripe-subscription-webhooks-access-sync),
[API idempotency keys](/articles/api-idempotency-key),
[GitHub webhook redelivery and idempotency](/articles/github-webhook-redelivery-idempotency)
and [the transactional outbox in Postgres](/articles/transactional-outbox-postgres).

Sources: Stripe's [Checkout fulfillment guide](https://docs.stripe.com/checkout/fulfillment)
and [webhooks docs](https://docs.stripe.com/webhooks), checked 20 December 2026. Results reproduced locally with stripe-python 17.2.0 and PostgreSQL
16.15, using locally signed test events.

To see this handler inside a whole product, with accounts, API keys and plan limits, read [how to build a paid SaaS backend](/articles/build-paid-saas-backend-stripe-postgres).
