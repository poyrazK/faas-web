**For sending webhooks to customers, use Cloud Tasks: you choose the address, the
rate and the retries for each customer. Use Pub/Sub when your own services need
a copy of the same event. In our model, one shared stream without a rate per
customer made 13,674 delivery attempts for 3,000 events. A queue for each
customer made 6,004, and a slow customer refused 3 requests instead of 3,676.**

| Question                        | Cloud Tasks                          | Pub/Sub push                    |
| ------------------------------- | ------------------------------------ | ------------------------------- |
| Who picks the destination?      | The sender, for each task            | The subscription                |
| Rate per destination            | Yes, on the queue                    | No, it adapts to failures       |
| Send later                      | Up to 30 days ahead                  | No                              |
| Several receivers for one event | One task for each                    | One subscription for each       |
| Send old events again           | No                                   | Up to 31 days, if you keep them |
| Largest message                 | 1 MB                                 | 10 MB                           |
| Longest answer time             | 30 minutes                           | 10 minutes                      |
| Delivered twice?                | Rarely, but yes                      | Yes                             |
| Price                           | $0.40 per million calls and attempts | $40 per TiB, in and out         |

From Google's documentation and price pages on 22 December 2026.

## What we modeled

A thousand events for each of three customers, all sent at once:

- **A** accepts everything.
- **B** accepts five requests a second and answers 429 above that.
- **C** is down for the first ten minutes.

Retries wait 10 seconds, then double up to 600. This is a Python model of the
two designs, not a test of Google's services. Both services slow down on their
own when they see errors, so real numbers will be better than the worst row
here.

| Design                           | Attempts | Refused by B | A finished | B finished | C finished |
| -------------------------------- | -------- | ------------ | ---------- | ---------- | ---------- |
| A queue per customer, 5/s each   | 6,004    | 3            | 200 s      | 200 s      | 864 s      |
| One stream, no rate per customer | 13,674   | 3,676        | 10 s       | 558 s      | 1,181 s    |
| One shared queue at 5/s          | 4,436    | 0            | **886 s**  | 887 s      | 887 s      |

## Why a queue per customer wins

### One customer's trouble stays theirs

Look at the last row. A shared queue made the fewest attempts, and healthy
customer A waited almost 15 minutes because of the other two. Pub/Sub's own
backoff has the same effect: Google's docs say that push backoff applies to all
messages in a subscription. With one subscription for all customers, C's outage
slows A.

So the choice is per-customer queues in Cloud Tasks, or a subscription per
customer in Pub/Sub. The defaults allow 1,000 queues per region and 10,000
subscriptions per project. With more customers than that, give the big ones
their own and spread the rest over a few shared queues.

```bash
gcloud tasks queues create webhooks-acme \
  --location=us-central1 \
  --max-dispatches-per-second=5 \
  --max-concurrent-dispatches=5 \
  --max-attempts=12 \
  --min-backoff=10s \
  --max-backoff=3600s
```

### Someone must own "give up"

Cloud Tasks stops after the attempts or the time you set, and then the task is
gone. Google's comparison lists a dead-letter queue only for Pub/Sub, so with
Cloud Tasks your handler should record each failure.
Pub/Sub can move a message to a dead-letter topic after 5 to 100 attempts, and
Google calls that count approximate.

Whichever you use, keep your own table of deliveries: event, customer, last
status, attempts. Support will ask you "did you send it?", and neither service
answers that.

### Call your sender, not the customer

Point the task at a small service of yours that signs the request and calls the
customer. Then the secret stays with you, you can log the answer, and a slow
customer can't hold a task for 30 minutes. Return an error from that service to
make Cloud Tasks try again.

## When Pub/Sub is right

Say analytics also wants every event. With Cloud Tasks the app must create a
second task, and a third when the next team asks. With Pub/Sub the app
publishes once and each team adds a subscription. A team that finds a bug can go
back to an earlier time and read again.

Many products use both: Pub/Sub between their own services, and one subscriber
that turns events into Cloud Tasks for customers.

## What a million events cost

For events of 4 KB, before free usage:

| Receivers | Cloud Tasks | Pub/Sub |
| --------- | ----------- | ------- |
| 1         | $0.80       | $0.30   |
| 3         | $2.40       | $0.60   |

Cloud Tasks charges for creating a task and for every attempt, so retries cost
the same as deliveries. Pub/Sub charges for bytes, with at least 1 KB per
request. The first million operations and the first 10 GiB are free each month.
At this size neither bill matters. The service that makes the calls costs more.

## Which to pick

| Your situation                                    | Pick                                     |
| ------------------------------------------------- | ---------------------------------------- |
| Webhooks to customers, each with their own limits | Cloud Tasks, a queue per customer        |
| A call that must happen in three days             | Cloud Tasks                              |
| Several internal services need the same event     | Pub/Sub                                  |
| You want to replay last week                      | Pub/Sub with retention                   |
| Webhooks are your product's main feature          | A webhook service with a customer portal |

## Verify it

Run a receiver that answers 429 above five requests a second, and one that
answers 503 for ten minutes. Send both a thousand events next to a healthy one.
Check how long the healthy one waits, then send the same event ID twice and
confirm that your receiver acts once.

## On Gregale

Gregale (we run it) can host both ends. A sender app sleeps until a task or a
push request calls it. Gregale also has outbound webhooks of its own, in beta on
paid plans, which sign, retry and record each delivery. If you're deep in
Google Cloud and need a rate for every customer, Cloud Tasks gives you more
control than our beta does today.

Related: [signed deployment webhooks with
retries](/articles/send-signed-deployment-webhooks-with-retries), [QStash
pricing for webhook delivery](/articles/upstash-qstash-pricing) and [GitHub
webhook redelivery](/articles/github-webhook-redelivery-idempotency).

Sources: our model; Google on [Cloud Tasks and
Pub/Sub](https://docs.cloud.google.com/tasks/docs/comp-pub-sub), [queue
settings](https://docs.cloud.google.com/tasks/docs/configuring-queues),
[duplicates](https://docs.cloud.google.com/tasks/docs/common-pitfalls), [push
delivery](https://docs.cloud.google.com/pubsub/docs/push), [failed
messages](https://docs.cloud.google.com/pubsub/docs/dead-letter-topics), [Cloud
Tasks pricing](https://cloud.google.com/tasks/pricing) and [Pub/Sub
pricing](https://cloud.google.com/pubsub/pricing).
