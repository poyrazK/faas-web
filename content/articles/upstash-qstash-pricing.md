**QStash charges $1 per 100,000 messages, and it counts every delivery attempt
to every address as a message. So 100,000 events cost $1 with one receiver,
$3.30 with three receivers and 10% retries, and $6 when one of the three is down
and gets all four attempts. A failing receiver costs more than a healthy one.
The next plan, $180 a month, pays off only above 18 million messages.**

| 100,000 events a month | No retries | 2% retried once | 10% retried once | 50% retried once |
| ---------------------- | ---------- | --------------- | ---------------- | ---------------- |
| 1 receiver             | $1.00      | $1.02           | $1.10            | $1.50            |
| 3 receivers            | $3.00      | $3.06           | $3.30            | $4.50            |
| 5 receivers            | $5.00      | $5.10           | $5.50            | $7.50            |

With three receivers and one of them down for the whole month, it's $6.00:
200,000 good deliveries and 400,000 failed attempts. Pay-as-you-go prices are
from Upstash's page on 22 December 2026.

## How the count works

The formula is short:

```text
messages = events × receivers × average attempts
cost     = messages ÷ 100,000 × $1
```

- **Publishing** isn't counted on its own. The delivery is the message.
- **A retry** is one more message. The default is 3 retries, so a receiver that
  never answers costs 4 messages for each event.
- **A URL group** sends one event to several addresses and counts one message
  for each.
- **A schedule** counts one message each time it fires.

## What we measured

On 22 December 2026 we ran Upstash's local development server, version 2.44.2
of the CLI, and published 1,000 messages to an endpoint that failed the first
attempt for 5% of them. It received **1,050 requests**: 1,000 first attempts and
50 retries, each 13 to 17 seconds after the failure. That matches the formula
and the documented first delay of about 12 seconds. One run, on a laptop. We
didn't compare it with an invoice.

## What decides the bill

### A receiver that stays down

With one healthy receiver, 100,000 events cost $1. With one dead receiver, they
cost $4 and nothing arrives. The default waits between attempts grow quickly:
about 12 seconds, 2.5 minutes, 30 minutes, 6 hours, then a day at most. Three
retries cover a 30-minute outage, not a night.

Raise the number for deliveries that matter and lower it for those that don't:

```bash
curl -X POST "https://qstash.upstash.io/v2/publish/https://hooks.example.com/in" \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Upstash-Retries: 5" \
  -H "Upstash-Deduplication-Id: evt_8841-cust_12" \
  -d '{"event":"invoice.paid","id":"evt_8841"}'
```

After a customer's address has failed for a day, switch it off in your own
database and tell them. That saves more than any plan change.

### Large payloads

Pay as you go lists 50 GB of bandwidth a month and messages up to 10 MB. At
4 KB per event, 300,000 deliveries use 1.2 GB. At 200 KB they use 60 GB, which
is over the limit. Upstash calls it a soft limit and says it contacts you about
an upgrade. Send an ID and a link rather than the whole object.

### The production add-on

The Prod Pack adds an uptime SLA, encryption at rest, SOC 2 and metrics export
for **$200 a month**. For a webhook service with paying customers, that is the
real price step: $3 of messages and $200 for the add-on.

## Plans side by side

|                             | Free   | Pay as you go  | Fixed 1M     | Fixed 10M    |
| --------------------------- | ------ | -------------- | ------------ | ------------ |
| Price                       | $0     | $1 per 100,000 | $180 a month | $420 a month |
| Messages a day              | 1,000  | No limit       | 1 million    | 10 million   |
| Deliveries at the same time | 10     | 100            | 200          | 1,000        |
| Longest delay               | 7 days | 1 year         | No limit     | No limit     |
| Failed messages kept        | 3 days | 7 days         | 30 days      | 3 months     |

"Deliveries at the same time" is the row to check before price. If your
receivers take 2 seconds to answer, 100 at a time is 50 deliveries a second. A
burst of 300,000 then needs 100 minutes. Nothing is lost, but the last customer
waits.

## Is it the right tool?

QStash fits when you publish from serverless functions and want no queue to
run. It signs its requests, limits the rate per address and keeps failures for
review. What it doesn't give you is a page where your customers see their
deliveries and send one again. Services built for customer webhooks, such as
Svix or Hookdeck, sell that part.

If you already run on Google Cloud, Cloud Tasks charges $0.40 per million
operations with the first million free, and lets you create a queue for each
customer. The same 330,000 deliveries fit in the free amount.

## Verify it

Publish 1,000 events to your test receivers and make a known share fail. Compare
the count in the QStash console with your receiver's log and with the formula.
Then take one receiver down for an hour and read the count again.

## On Gregale

The receiver is often the larger cost. On Gregale (we run it) an app that
handles deliveries sleeps between them and is billed for the seconds it is
awake, within Hobby's 200 GB-RAM-hours for $10 a month. Gregale also has signed
outbound webhooks with retries and a delivery log, in beta on paid plans. If
you only need delayed calls to a URL and have no other use for a platform,
QStash alone is simpler.

Related: [Cloud Tasks or Pub/Sub for
webhooks](/articles/cloud-tasks-vs-pubsub-webhooks), [delayed tasks without
Redis](/articles/delayed-tasks-without-redis-scale-to-zero) and [signed webhooks
with retries](/articles/send-signed-deployment-webhooks-with-retries).

Sources: our measurements; Upstash on [QStash
pricing](https://upstash.com/pricing/qstash),
[retries](https://upstash.com/docs/qstash/features/retry), [URL
groups](https://upstash.com/docs/qstash/features/url-groups) and [failed
messages](https://upstash.com/docs/qstash/features/dlq); [Cloud Tasks
pricing](https://cloud.google.com/tasks/pricing).
