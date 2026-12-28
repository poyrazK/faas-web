**Keep one row per Stripe subscription, not per customer, and ignore any
`customer.subscription.*` event older than the one you already applied.
Grant access when any of the customer's subscriptions is in a status you
allow (`active`, `trialing`, and `past_due` if you give a grace period).
Stripe doesn't deliver events in order, so a handler that just stores "the
latest status" for a customer can lock out someone who is paying.**

```sql
create table subscriptions (
  id             text primary key,   -- sub_...
  customer_id    text not null,
  status         text not null,
  event_created  bigint not null     -- created time of the last event applied
);
```

```python
UPSERT = """
insert into subscriptions (id, customer_id, status, event_created)
values (%s, %s, %s, %s)
on conflict (id) do update
  set status = excluded.status, event_created = excluded.event_created
  where subscriptions.event_created <= excluded.event_created
"""

def on_subscription_event(conn, event):
    sub = event["data"]["object"]
    conn.execute(UPSERT, (sub["id"], sub["customer"], sub["status"], event["created"]))

def has_access(conn, customer_id):
    return conn.execute(
        "select exists (select 1 from subscriptions where customer_id = %s "
        "and status in ('active', 'trialing', 'past_due'))",
        (customer_id,),
    ).fetchone()[0]
```

## What we saw

On 20 December 2026 we replayed one customer's subscription history
through three handlers, in every possible delivery order. The five events,
in the order Stripe would generate them:

| `created` | Event                           | Subscription | Status       |
| --------- | ------------------------------- | ------------ | ------------ |
| 100       | `customer.subscription.created` | `sub_A`      | `incomplete` |
| 101       | `customer.subscription.updated` | `sub_A`      | `active`     |
| 200       | `customer.subscription.updated` | `sub_A`      | `past_due`   |
| 300       | `customer.subscription.deleted` | `sub_A`      | `canceled`   |
| 400       | `customer.subscription.created` | `sub_B`      | `active`     |

The first subscription's renewal failed and it was canceled; the customer
then subscribed again. The right final answer is "has access", through
`sub_B`.

| Handler                                                        | Wrong final access, all 120 orders |
| -------------------------------------------------------------- | ---------------------------------- |
| One status per customer, last delivery wins                    | 48 of 120                          |
| One row per subscription, ignore older events (in memory)      | 0 of 120                           |
| Same, as the PostgreSQL upsert above                           | 0 of 120                           |
| One row per subscription, refetch it from Stripe on each event | 0 of 120                           |

One delivery order the naive handler got wrong: `A created`, `A past_due`,
`A active`, `B created active`, `A deleted`. The cancellation of the old
subscription arrived last, overwrote the customer's status with
`canceled`, and locked out a customer with an active subscription.

One case the guard doesn't settle: two updates to one subscription with
the same `created` second. The guard stored whichever arrived last, so a
`past_due` and an `active` written in the same second could end either
way. `created` has a resolution of one second, so it is not a strict
order. Refetching the subscription from Stripe settles it.

## Why access drifts from Stripe

### 1. Events arrive out of order

Stripe's webhook docs say it doesn't guarantee delivery in the order
events are generated, and retries a failed delivery later. A retry of an
old event can land after newer ones.

### 2. A customer can have more than one subscription

Cancel and resubscribe, upgrade by creating a new subscription, or two
products: the customer now has several subscriptions. Storing one status
per customer lets the old subscription's events overwrite the new one's.

### 3. Status is the source of truth, not the event type

`customer.subscription.updated` covers renewals, plan changes, payment
failures and recoveries. Read `status` from the object rather than
inferring it from which event arrived.

### 4. Ties and missed events

Events in the same second, and an event your endpoint never processed,
leave a stale row. Calling `stripe.Subscription.retrieve(id)` in the
handler and storing what it returns removes both problems at the cost of
one API call per event.

## Statuses and events

Checked 20 December 2026, against Stripe's subscription webhooks docs:

| Status               | Meaning                                             | Typical access |
| -------------------- | --------------------------------------------------- | -------------- |
| `trialing`           | In a free trial                                     | Yes            |
| `active`             | Paid and current                                    | Yes            |
| `past_due`           | Latest invoice's payment failed or wasn't attempted | Your choice    |
| `incomplete`         | First payment must succeed within 23 hours          | No             |
| `incomplete_expired` | First payment didn't succeed within 23 hours        | No             |
| `unpaid`             | Retries ran out and your settings chose `unpaid`    | No, per Stripe |
| `canceled`           | Canceled; a terminal state                          | No             |
| `paused`             | Trial ended without a payment method, set to pause  | No             |

Stripe also suggests `invoice.paid` as the point to provision, when the
subscription is `active`, and sends
`entitlements.active_entitlement_summary.updated` if you use its
entitlements feature.

## On Gregale

Gregale's inbound webhooks (Hobby, Pro and Scale) receive Stripe events
while the app is scaled to zero. Gregale verifies the signature, stores
the event and answers Stripe `202`, then wakes the app and POSTs the
payload to your `delivery_path`; a Stripe retry of the same event is
answered as a duplicate and not delivered again. A 5xx from your handler
is retried under the app's retry policy and then goes to dead letters,
where `gregale dlq replay` sends it again later. A replay is an old event
arriving late, which is exactly what the `event_created` guard is for.
Details in the [inbound webhooks docs](/docs/inbound-webhooks).

Related: [fulfilling a Stripe Checkout order once](/articles/stripe-checkout-session-completed-fulfill-once),
[GitHub webhook redelivery and idempotency](/articles/github-webhook-redelivery-idempotency),
[API idempotency keys](/articles/api-idempotency-key)
and [retrying failed cron jobs](/articles/why-cron-job-did-not-run#retry-only-what-can-succeed).

Sources: Stripe's [subscription webhooks docs](https://docs.stripe.com/billing/subscriptions/webhooks)
and [webhooks docs](https://docs.stripe.com/webhooks), checked 20 December 2026. Results from a local replay of synthetic events; the upsert was run
against PostgreSQL 16.15.

For the parts around it, such as sign-up, API keys and plan limits, see [how to build a paid SaaS backend](/articles/build-paid-saas-backend-stripe-postgres).
