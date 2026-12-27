**Autoscaling starts more copies of your app when it gets busy and stops them when it is quiet.**
On Gregale you say how much work one copy should do, for example 20 requests a second, and how
many copies there may be. Gregale does the rest. If you allow it, the app goes down to zero at
night. The feature is in beta.

We put load on an app in production on December 26, 2026:

| What one copy should carry  | What we sent                       | What Gregale did                        | Answers                            |
| --------------------------- | ---------------------------------- | --------------------------------------- | ---------------------------------- |
| 5 requests a second         | 16 requests a second               | Started copies 3 and 4 after one second | 640 of 640, half of them in 0.36 s |
| 50% CPU                     | Heavy work, app asleep before      | Four copies within 3 seconds            | 400 of 400, half of them in 0.30 s |
| 4 requests at the same time | 24 people clicking without a pause | From 1 to 4 copies in 2 seconds         | 1,761 in 30 seconds, no errors     |

Two minutes after the last request, three copies were gone and the fourth was asleep.

## Set it up

There are two steps, and the second one is easy to miss. First, describe what you want in
`gregale.yaml`:

```yaml
scaling:
  min_instances: 0
  max_instances: 4
  targets:
    - metric: concurrent_requests
      value: 20
    - metric: cpu
      value: 70
```

Second, raise the app's own limit, and deploy:

```bash
gregale app scale my-api --max-concurrency 4
gregale deploy
```

**A new app may run one copy at a time until you raise that limit.** The number in the file
doesn't change it, and the deploy doesn't warn you. We tried it on a fresh app with only the
file: it stayed at one copy, whatever we sent. One second after we raised the limit and sent
the load again, three more copies started.

## Which signal to choose

| Signal                | It means, for one copy    | Good for                                         |
| --------------------- | ------------------------- | ------------------------------------------------ |
| `concurrent_requests` | Requests at the same time | Most websites and APIs. Start with this one      |
| `rps`                 | Requests per second       | Many short requests that all cost about the same |
| `cpu`                 | Percent of its CPU        | Work that computes, such as images or PDFs       |

You can list several. The app then gets as many copies as the most demanding one asks for. For
workers that read from Kafka or another broker, see
[scaling on a backlog](/articles/autoscale-from-zero-kafka-lag-custom-metrics).

To find your number, send some load to one copy and watch the response time. Take the load at
which it is still good, and subtract a third.

## Be ready before the rush

If you know when people come, start a copy a little earlier. Add this to the `scaling` part:

```yaml
timezone: Europe/Istanbul
schedules:
  - cron: '0 8 * * 1-5'
    duration: 12h
    min_instances: 1
```

On working days one copy runs from 08:00 to 20:00, even with no visitors, so nobody waits for a
wake-up. At night and at the weekend the app sleeps. The time follows your time zone, also when
the clocks change. In a test on December 8 the copy started at the first second of the window,
and it was gone 3 seconds after the end. You pay for that copy like for any other.

## When it goes down again

New copies start quickly, and extra ones stop slowly, on purpose. A copy that stays too long
costs a little money. A copy that is missing costs you visitors. Gregale waits at least 60
seconds between two steps down. A copy also has to be idle first: for one minute on Free and
Hobby, five minutes on Pro and ten on Scale. You can choose a shorter time.

If all copies are busy and the limit is reached, new requests wait in a short queue. When that
is full, they get a `429`. So look at the limit before a big day, and not only at the signal.

## How many copies you can have

| Plan  |       Price | Copies of one app |
| ----- | ----------: | ----------------: |
| Free  |          $0 |                 1 |
| Hobby | $10 a month |                 2 |
| Pro   | $30 a month |                 5 |
| Scale | $99 a month |                20 |

You pay for the time that copies run, for each second. [Pricing](/pricing) has the amounts, and
a [spend cap](/articles/hard-cloud-spend-caps) sets the most a month can cost.

One thing to check in your app: every copy opens its own database connections. Four copies with
ten each are forty. [Connection limits in Postgres](/articles/fix-fastapi-postgres-too-many-connections)
shows how to keep that number low.

## How other hosts scale

| Host        | What it can react to                                                                    | Who can use it                  |
| ----------- | --------------------------------------------------------------------------------------- | ------------------------------- |
| **Gregale** | Requests at the same time, requests per second, CPU, a schedule. Down to zero           | Paid plans                      |
| **Render**  | CPU and memory                                                                          | Pro workspace or higher         |
| **Koyeb**   | CPU, memory, requests per second, open connections and more                             | Per service                     |
| **Railway** | One copy grows up to your plan's limits. You set the number of copies by hand           | Every plan                      |
| **Heroku**  | Has autoscaling for some dyno types                                                     | Performance, Private and Shield |
| **Fly.io**  | Starts and stops Machines with the traffic. For other signals you run a scaler yourself | Everybody                       |

Checked on each host's own pages on December 26, 2026:
[Render](https://render.com/docs/scaling),
[Koyeb](https://www.koyeb.com/docs/run-and-scale/autoscaling),
[Railway](https://docs.railway.com/reference/scaling),
[Heroku](https://devcenter.heroku.com/articles/scaling),
[Fly.io](https://fly.io/docs/launch/autoscale-by-metric/).

## Test your own app

1. Write the `scaling` part, raise the limit and deploy.
2. Send load to a page that does real work. Keep it short.
3. Run `gregale app instances my-api` in a second window and count the copies.
4. Stop the load and check that they go away.

For what your visitors notice, see [autoscaling on Gregale](/features/autoscaling). Every
setting is in the [scaling policy docs](/docs/scaling-policy).
