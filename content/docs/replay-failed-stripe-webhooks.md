# Replay one failed Stripe webhook without repeating its database write

When Gregale has already accepted a Stripe event, replay the failed
delivery from Gregale rather than resending it from Stripe. To keep replay
from applying the same change twice, write the event ID and its database
side effect in one transaction. An HTTP failure does not mean the first
attempt left your database untouched.

Gregale's [durable webhook endpoint](inbound-webhooks.md) acknowledges
acceptance with `202` after storing the event. That is not proof the
handler ran successfully. Stripe resending the same event to the same
endpoint gets the original receipt. Replaying the failed Gregale invocation
creates a separate invocation that calls the handler again.

## Make the replay safe before you run it

For a database-only change, give the event receipt a unique key and put
the receipt and the business write in the **same PostgreSQL transaction**:

```sql
INSERT INTO stripe_replay_receipts (event_id, body_hash)
VALUES ($1, $2)
ON CONFLICT (event_id) DO NOTHING
RETURNING event_id;
```

Only run the business write when that statement returns a row. Roll back
both writes if either fails. If the transaction committed but the response
was lost, the next delivery finds the receipt and skips the write. Return
success on a known duplicate so it can leave the retry queue.

Check the trusted delivery source before reading Gregale's event metadata.
A generic invocation replay has source `replay`, not `inbound_webhook`.
The fixture lets that recovery path acknowledge only a previously committed
event with the same payload hash. A replay cannot create a new fulfillment
record. Recovery for events that never committed needs a separate trusted
path; this example covers the ambiguous failure **after** commit.
Stripe documents [duplicate Event IDs and distinct Events for the same
object](https://docs.stripe.com/webhooks#handle-duplicate-events). If you
use Stripe Connect, include the source account and environment in your
idempotency namespace. Where separate events represent the same business
operation, use that operation's own key too. A database transaction does
not make email, external fulfillment or another API call safe to repeat.
Use an outbox and the receiving system's idempotency mechanism.

## Try it on a disposable Gregale app

[Download the starter](/examples/stripe-webhook-replay.zip) and run from the
extracted directory in Bash. Use a disposable workspace with inbound
webhooks, invocation replay and managed PostgreSQL enabled. The hosted test
uses the Scale plan. No Stripe account or payment is used. You need the
[Gregale CLI](install.md), Python 3, `jq`, `openssl` and `curl` 7.82+.

Export a Gregale API key for the test workspace as `GREGALE_TOKEN`.
The [Invocations API](/docs/api/invocations) requires deployment-write access
and configured MFA for this replay. The same parent invocation returns the
same recovery child on repeated requests while that child is retained. Your
handler still must tolerate repeated delivery.

From the extracted directory, start the drill with a region available to
your test workspace. It needs a free managed database slot.

```bash
bash run-demo.sh us-east-2
```

The script creates a fresh disposable database and a protected app, then
records the IDs returned at creation. It attaches separate
[runtime and migration bindings](postgres.md#connect-an-app) and deploys
the fixture. An exit handler attempts cleanup on success, failure, or
interruption. It only deletes resources whose recorded IDs still match;
if cleanup needs a retry, it prints those IDs and exits with an error.
Normal database deletion preserves the recovery window. If the network
fails before a create call returns an ID, inspect the printed candidate
name before deciding whether manual cleanup is needed.

The script uses a locally generated signing secret, registers a disposable
inbound endpoint, and attempts to remove that endpoint when the smoke check exits. It never sends
your Gregale API key to Stripe. It checks three things:

| Step | What the script checks |
| --- | --- |
| First delivery | The handler commits one synthetic fulfillment record, returns the injected error, and the invocation reaches the dead-letter queue. |
| Provider resend | Gregale returns the original receipt as a duplicate and leaves the original invocation dead-lettered. |
| Gregale replay | A separate invocation replay completes. The original remains dead-lettered, and the database still has exactly one fulfillment record. |

The script uses the original receipt ID as the invocation ID and calls
`POST /v1/invocations/{id}/replay`. It polls the separate replay invocation
that Gregale returns. This is the single-invocation replay API, not the
dead-letter ledger command `gregale dlq replay`. Do not use both on the same
event. In a real incident,
fix the cause, inspect what the original attempt did, and replay one event
first. If Stripe never got a successful acceptance from Gregale, check the
original Stripe delivery before assuming a Gregale dead letter exists.

**Verified on Gregale:** The first delivery entered `dead_letter` after
committing one effect. A resend returned the same receipt. The replay
finished with two handler deliveries and exactly one effect in managed
PostgreSQL 17. The event and the effect were synthetic. This checks repeat delivery of one
Event ID, not two distinct Stripe events for the same order.

If cleanup is incomplete, match the printed app slug to its recorded ID
with `gregale app get`. Delete only that app with
`gregale app delete APP --delete-bindings`, then use the recorded database
ID with `gregale postgres delete DATABASE_ID`. Do not purge the database or
reuse the synthetic signing secret in a registered Stripe destination.
