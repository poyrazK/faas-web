# Replay a failed Stripe webhook without processing an order twice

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

Create
a new protected app and stop unless the API returns HTTP 201. Save the app
ID from the create response rather than looking up and adopting an existing
app. The app and database names share a random suffix.

```bash
set -euo pipefail
: "${GREGALE_TOKEN:?Export a Gregale API key for this test workspace}"
APP="inbound-drill-$(openssl rand -hex 8)"
DB="$APP-db"
RECEIPTS="$(mktemp -d)"
g() { gregale --non-interactive --json "$@"; }
CREATE_STATUS="$(curl -q -sS --max-time 30 --config - \
  -o "$RECEIPTS/app.json" -w '%{http_code}' \
  --json "$(jq -nc --arg slug "$APP" '{slug:$slug,type:"app",require_authn:true}')" \
  https://api.gregale.dev/v1/apps <<EOF
header = "Authorization: Bearer $GREGALE_TOKEN"
EOF
)"
test "$CREATE_STATUS" = 201
GREGALE_TEST_APP_ID="$(jq -er --arg slug "$APP" '
  select(.slug == $slug and .require_authn == true) | .id
' "$RECEIPTS/app.json")"
export GREGALE_TEST_APP_ID
same_app() { g app get "$APP" | jq -e --arg id "$GREGALE_TEST_APP_ID" '.id == $id' >/dev/null; }
DB_ID="$(g postgres create "$DB" --region us-east-2 --postgres-major 17 \
  --class development --scale-to-zero | jq -er --arg name "$DB" 'select(.name == $name) | .id')"
g postgres get "$DB_ID"
```

Choose a region available to the test workspace. Wait until the database
reports `state: ready` before attaching separate
[runtime and migration bindings](postgres.md#connect-an-app). The release
command creates the tables using the migration binding. The app uses the
narrower runtime binding. The injected failure is for this demo only.

```bash
g postgres get "$DB_ID" | jq -e '.state == "ready"'
same_app
g postgres attach "$DB_ID" "$APP" --env DATABASE_URL --access read_write
g postgres attach "$DB_ID" "$APP" --env MIGRATION_DATABASE_URL --access migration
g env set --app "$APP" REPLAY_DEMO_FAIL_AFTER_COMMIT=1
same_app
g deploy --name "$APP" --path . --source=worktree --require-authn \
  --rollout immediate --wait --yes > "$RECEIPTS/deploy.json"
jq -e --arg id "$GREGALE_TEST_APP_ID" '.app_id == $id and .status == "live"' "$RECEIPTS/deploy.json"
python3 smoke.py "$APP" --confirm-disposable
```

The script uses a locally generated signing secret, registers a disposable
inbound endpoint, and removes that endpoint on normal exit. It never sends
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

Delete only the app and database created by the drill when done. The
normal database deletion leaves its standard recovery window.

```bash
same_app
gregale app delete "$APP" --delete-bindings
gregale postgres delete "$DB_ID"
```

Do not reuse the synthetic signing secret in a registered Stripe destination.
