**"Send a reminder in three days" doesn't need Redis, a queue or a worker.** On Gregale you
schedule one request to your own app. Gregale keeps it, wakes the app when the time comes,
tries again if it fails, and lets you cancel it. You can schedule up to a year ahead.

We tested it in production on December 26, 2026, with a small Node.js app:

| What we did                                         | What happened                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| Scheduled a reminder one minute ahead               | It arrived 0.4 s after the chosen second                             |
| Scheduled one, then put the app to sleep            | The app was started for it. It arrived 0.7 s after the chosen second |
| Deployed a new version while a reminder was waiting | It arrived 1.5 s late, at the new version                            |
| Made the handler fail                               | Three tries in five seconds, then it was set aside                   |
| Fixed the handler and sent it again                 | It worked, with the original data                                    |
| Cancelled one before its time                       | It never ran                                                         |
| Sent the same request twice with one key            | One reminder, not two                                                |

## What people use it for

- Remind somebody that a trial ends in two days.
- Cancel an order that wasn't paid within 30 minutes.
- Ask for a review a week after delivery.
- Delete an account that was never confirmed.

A timer inside your app can't do this. It is gone after the next deploy, or when the app
goes to sleep. A cron job that looks for due work every minute does the job, but it wakes
your app 1,440 times a day, mostly for nothing.

## Schedule one

From your code, with one HTTP request:

```js
await fetch('https://api.gregale.dev/v1/apps/my-shop/delayed-tasks', {
  method: 'POST',
  headers: {
    authorization: `Bearer ${process.env.GREGALE_TOKEN}`,
    'content-type': 'application/json',
    'idempotency-key': `trial-reminder-${user.id}`,
  },
  body: JSON.stringify({
    scheduled_at: '2027-01-09T09:00:00Z', // or delay_seconds: 1209600
    path: '/reminders',
    payload: { user: user.id, kind: 'trial-ends' },
  }),
});
```

The key in `idempotency-key` protects you from a double click. For 24 hours, a second
request with the same key returns the first reminder. It doesn't create another.

You can give the app a [key of its own](/docs/api-keys) that may only create and cancel these tasks
(`delayed_tasks:write`).

The same from a terminal, which is what we used in the test:

```bash
gregale delayed-task add --app my-shop --delay 20s --path /reminders \
  --payload '{"user":"42"}' --idempotency-key reminder-42
gregale delayed-task list --app my-shop
gregale delayed-task cancel TASK_ID
```

## Receive it

The reminder arrives as a normal `POST` request at the path you chose:

```js
app.post('/reminders', async (req, res) => {
  if (req.get('x-faas-invocation-source') !== 'delayed_task') return res.sendStatus(403);
  const id = req.get('x-faas-invocation-id');
  if (await alreadyDone(id)) return res.sendStatus(200);
  await sendMail(req.body);
  await markDone(id);
  res.sendStatus(200);
});
```

**Save the id of what you have done.** After a network problem a reminder can come twice. The
id stays the same, so you can skip the second one.

## When it fails

If your app answers with a server error, Gregale tries again. By default that is 3 tries on
Hobby, 10 on Pro and 25 on Scale. The first ones come quickly. In our test, all three were
over in five seconds, which is shorter than most outages. To give yourself more time, set
the waiting time when you schedule:

```bash
gregale delayed-task add --app my-shop --delay 1h --path /reminders \
  --max-attempts 3 --retry-base-seconds 60 --retry-max-seconds 600
```

After the last try, the reminder is not lost. It waits in a list of failed work. Fix your
code, deploy, and send it again:

```bash
gregale dlq list my-shop
gregale dlq replay my-shop EVENT_ID
```

We did exactly that. The replayed reminder reached the fixed version half a second later.

## Limits

Delayed tasks are in beta, from the Hobby plan up. Free doesn't have them.

|                              | Hobby  | Pro     | Scale     |
| ---------------------------- | ------ | ------- | --------- |
| Waiting tasks per app        | 100    | 1,000   | 1,000,000 |
| Data you can send with one   | 64 KiB | 256 KiB | 1 MiB     |
| Result kept after it is done | 7 days | 30 days | 90 days   |

The longest wait is 365 days. We asked for a date in 2028 and got a clear refusal. A task
that has already started can't be cancelled, and Gregale says so when you try.

A waiting task costs nothing. You pay for the seconds your app runs when it arrives.

**Need more than one step?** "Wait three days, check the delivery, then ask for a review" is
easier as a [workflow](/articles/durable-code-workflows-scale-to-zero). For work that repeats,
use a [cron schedule](/articles/scale-to-zero-cron-jobs-event-triggers).

## Compared with other ways

| Tool                      | Longest wait                                 | What you run or connect                                 |
| ------------------------- | -------------------------------------------- | ------------------------------------------------------- |
| **Gregale**               | 1 year                                       | Only your app                                           |
| **Amazon SQS**            | 15 minutes                                   | A queue, and something that reads it                    |
| **EventBridge Scheduler** | A one-time schedule at a later date          | An AWS account, a target and permissions                |
| **Google Cloud Tasks**    | 30 days                                      | A queue, and an address it can call                     |
| **Upstash QStash**        | 7 days free, 1 year when you pay per message | A second service that calls your address                |
| **BullMQ or Celery**      | No fixed limit                               | Redis or a similar store, and a worker that always runs |

Checked against each vendor's public documentation on December 26, 2026:
[SQS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-delay-queues.html),
[EventBridge Scheduler](https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html),
[Cloud Tasks](https://docs.cloud.google.com/tasks/docs/quotas),
[QStash](https://upstash.com/docs/qstash/features/delay). QStash counts each try as a
message; see [what retries add to the bill](/articles/upstash-qstash-pricing).

All options, including retries and webhooks when a task ends, are in the
[delayed task documentation](/docs/delayed-tasks). Plans start at $10 a month: see
[pricing](/pricing).
