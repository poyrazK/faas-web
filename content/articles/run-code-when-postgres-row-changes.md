**To run code when a row changes, record the change in the same transaction as
the row, then deliver it afterward.** That way a rolled-back order sends
nothing, and a saved one is never forgotten because your server restarted at
the wrong moment. On Gregale (we run it) this is part of the Data API: you name
a table, a column and a URL, and write no delivery code. In our test the
webhook reached our app within a second of the change, and only for the change
we had asked about.

| Change to an order         | Webhook sent?                    |
| -------------------------- | -------------------------------- |
| New order inserted         | No, we asked for updates only    |
| Address edited             | No, `status` didn't change       |
| Status `new` to `paid`     | No, we asked for `shipped`       |
| Status `paid` to `shipped` | Yes, 0.3 s after it was recorded |

The Data API is in beta on Hobby, Pro and Scale.

## Set it up

Add the hook with a migration. The first command writes the SQL it needs, and
the second line chooses your table:

```sh
gregale data-api hooks export > migrations/sql/0003_change_hooks.sql
```

```sql
SELECT gregale_hooks.enable('api.orders', exclude => ARRAY['card_last4']);
```

`exclude` keeps a column out of every message. Deploy, turn delivery on, then
say what goes where:

```sh
gregale data-api deploy shop-data
gregale data-api hooks enable shop-data
gregale data-api hooks subscribe shop-data api.orders update \
  --changed status --where status=shipped \
  --webhook https://my-api.gregale.app/hook
```

The last command prints a signing secret once. Save it, so your app can check
that a message really comes from us. Send a sample before you rely on it:

```sh
gregale data-api hooks test shop-data --webhook https://my-api.gregale.app/hook
```

## What your code receives

This is the message our app got, shortened. The sample from `hooks test` has the
same shape and is marked `"test": true`.

```json
{
  "id": "51b7a8f3-7558-42e3-9105-c95866e1bfcc",
  "rule_name": "data_api.change",
  "payload": {
    "data": {
      "type": "api.orders.updated",
      "data": {
        "op": "update",
        "key": { "id": 1 },
        "changed": ["status"],
        "old": { "id": 1, "status": "paid", "item": "mug" },
        "new": { "id": 1, "status": "shipped", "item": "mug" },
        "sequence": 5
      }
    }
  }
}
```

You get the old and the new row, so "tell the customer when it ships" needs no
extra query.

## Three rules for the code that receives it

1. **Expect the same message twice.** Delivery is at least once. Store the `id`
   and skip one you have already handled.
2. **Don't rely on order between messages.** After a failed attempt, an older
   change can arrive later. For one row, compare `sequence` and ignore the
   smaller number.
3. **Answer quickly.** Return `200` and do slow work, such as sending email,
   in a queue or a workflow.

If you need every change of a row handled one at a time, let an app subscribe
to the events with `ordered: true` instead of using a webhook. The
[change hooks guide](/docs/data-api-change-hooks) shows how.

## What happens when something is down

- **Your app is down.** The message is retried. `gregale webhook deliveries`
  lists each attempt.
- **The Data API is asleep.** A change made through the API goes out at once,
  because the API is awake. A change from another program waits until the next
  request wakes it. To put a limit on that wait, add `--drain-every 5m` to
  `hooks enable`. It wakes the API every five minutes, which costs a little
  running time.
- **Nothing is delivered for a long time.** After 100,000 waiting changes, new
  ones aren't recorded, so the table can't fill your disk.
  `gregale data-api hooks status` warns you before that.

## What we tested

We ran this in production on December 22, 2026: a small shop database, a Data
API and a Node.js 24 app that stored every webhook it got. A signed-in user
created an order, edited its address, marked it paid and marked it shipped.

- One webhook arrived, for `shipped`. The database recorded the change at
  15:09:54.62 and our app received it at 15:09:54.88.
- The excluded card number wasn't in it.
- The sample from `hooks test` arrived too, marked as a test.

We didn't test retries after a failure, a large number of changes or
`--drain-every` in this run.

## How the options compare

| Option                 | Can a saved change be missed?                         | Good to know                                       |
| ---------------------- | ----------------------------------------------------- | -------------------------------------------------- |
| Gregale change hooks   | Not below 100,000 waiting; retried until delivered    | Beta; needs the Data API on your database          |
| Supabase webhooks      | The queue is an unlogged table, which a crash empties | Easy to set up; calls a URL from a trigger         |
| `LISTEN` / `NOTIFY`    | Yes, if nobody is listening at that moment            | Built into Postgres; good for live screens         |
| Debezium               | No, it reads the database log                         | Made for Kafka and very large streams; more to run |
| Send it from your code | Yes, if the app stops between saving and sending      | Fine when missing one is harmless                  |

Checked on December 22, 2026.

**Choose another option when:**

- **Your database is somewhere else.** Our hooks need the Data API on a Gregale
  database.
- **You copy every change to a data warehouse.** Use Debezium or a similar
  tool.
- **You only update an open screen.** `LISTEN` and `NOTIFY` or
  [live updates](/articles/websocket-vs-sse-vs-polling-chat) are simpler than a webhook.

## Check it yourself

1. Subscribe to one column of one table and send the test message.
2. Change a different column. Nothing should arrive.
3. Change the right column. One message should arrive.
4. Start a transaction, change the row and roll it back. Nothing should arrive.
5. Return `500` from your app once, and see the retry in
   `gregale webhook deliveries`.

## Sources

Gregale facts come from the run above and the
[change hooks guide](/docs/data-api-change-hooks). Others, checked December 22,
2026:
[Supabase database webhooks](https://supabase.com/docs/guides/database/webhooks),
[pg_net](https://supabase.com/docs/guides/database/extensions/pg_net),
[PostgreSQL NOTIFY](https://www.postgresql.org/docs/current/sql-notify.html),
[Debezium for PostgreSQL](https://debezium.io/documentation/reference/stable/connectors/postgresql.html).

## Related

- [What a webhook is](/articles/what-is-a-webhook)
- [Receive webhooks while your app sleeps](/articles/durable-inbound-webhooks-scale-to-zero)
- [Send signed webhooks with retries](/articles/send-signed-deployment-webhooks-with-retries)
