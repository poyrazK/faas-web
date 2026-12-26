**Gregale scales an app between a minimum and a maximum number of instances
on the targets you declare: requests per second, CPU, in-flight requests or
queue backlog per instance.** A schedule raises the minimum during the hours
you know are busy, in your own time zone, so the first request of the
morning does not wait for a wake. Everything goes in a `scaling` block in
`gregale.yaml`, and the minimum can be 0, so the app still parks when it is
quiet. Autoscaling targets are in beta. This page shows the setup, what a
production run showed, and how Render, Koyeb, Railway, Heroku and Fly.io
compare.

## Declare the policy

```yaml
# gregale.yaml
scaling:
  min_instances: 0
  max_instances: 3
  targets:
    - metric: rps
      value: 20
    - metric: cpu
      value: 70
  timezone: Europe/Istanbul
  schedules:
    - cron: '0 8 * * 1-5'
      duration: 12h
      min_instances: 1
```

Each target says how much load **one instance** should carry: here, 20
requests a second or 70% CPU, whichever needs more instances. There is no
rule to write and no stabilization window to choose; you declare the
signals and Gregale combines them.

| Target                | Means, per instance        | Good for                                           |
| --------------------- | -------------------------- | -------------------------------------------------- |
| `concurrent_requests` | Requests in flight         | Most request apps                                  |
| `rps`                 | Requests per second        | Steady traffic with a predictable cost per request |
| `cpu`                 | Highest CPU percent        | CPU-bound work                                     |
| `queue_depth`         | Backlog in Gregale's queue | Job and worker apps                                |
| `queue_lag`           | Backlog still on a broker  | Kafka, NATS, Redis Streams and SQS consumers       |
| `custom`              | A number your app pushes   | Backlogs only your app can see                     |

Scaling on broker lag and pushed metrics has its own page:
[scale workers on queue backlog or Kafka lag](/articles/autoscale-from-zero-kafka-lag-custom-metrics).

The schedule reads: from 08:00 on weekdays, keep 1 instance warm for 12
hours. Outside the window the app falls back to `min_instances`, here 0, so
it parks overnight and at the weekend.

- A window is a cron time plus a duration (1 minute to 7 days), so one that
  crosses midnight needs nothing special.
- The cron runs in `timezone`, any IANA zone, so 08:00 stays 08:00 across
  daylight saving.
- Schedules only raise the floor. Overlapping windows take the highest
  `min_instances`, and the targets still scale above it on a busy day.
- A scheduled instance is billed like any running instance, whether or not
  traffic arrives.

`gregale deploy --dry-run` shows the policy that will be applied, with the
defaults filled in. The server checks it against your plan and applies all
of it at once.

## Verified on Gregale, December 8, 2026

The test used a Node.js function with the policy above, but with a 5-minute
window starting at 12:44 Istanbul time.

- **Dry run.** The plan showed the policy with the defaults Gregale adds: a
  scale-out cooldown of 5 seconds and a scale-in cooldown of 60 seconds.

```text
scaling_policy {} → {"max_instances":3,"targets":[…],"scale_out_cooldown_s":5,
  "scale_in_cooldown_s":60,"timezone":"Europe/Istanbul",
  "schedules":[{"cron":"44 12 * * *","duration_s":300,"min_instances":1}]}
```

- **Warm window.** At 12:46, `gregale app instances` showed an instance
  that had started at 12:44:00 exactly, with no request: the schedule
  started it.
- **End of the window.** Checking every 10 seconds, the scheduled instance
  was gone at 12:49:03, three seconds after the window closed.
- **Where to read it.** `gregale app <app> --json` shows the policy under
  `scaling_policy`. The plain `gregale app` view still prints an older
  per-app field, `autoscale target rps: disabled`, which does not reflect
  the policy.

The test did not send enough traffic to scale out on `rps` or `cpu`. For a
load test, see how the targets behave with your own traffic before you rely
on a maximum.

## When it scales back down

By default Gregale waits at least 5 seconds between scale-out steps and 60
seconds between scale-in steps, and scale-down is deliberately slower still: an app that scales on `concurrent_requests`, `cpu` or a queue
signal parks an instance only when that instance has been idle for the
plan's idle timeout. Holding an instance a little too long costs money;
parking a busy one costs requests.

## How other hosts autoscale

Checked on each host's own pages on December 8, 2026:

| Host    | Autoscaling signals                                                                                | Availability                                                     |
| ------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Gregale | Requests per second, CPU, in-flight requests, queue backlog, broker lag, custom metrics; schedules | Up to the plan's instances per app (1 on Free); minimum can be 0 |
| Render  | Target CPU and/or memory utilization                                                               | Professional workspaces and higher; not on free instances        |
| Koyeb   | CPU (averaged over 5 minutes), memory, requests per second, concurrent connections                 | Per service                                                      |
| Railway | Vertical autoscaling up to the service's limits; horizontal replicas are set by hand               | Vertical scaling is on by default                                |
| Heroku  | Manual dyno formation; autoscaling                                                                 | Autoscaling "for some dyno tiers"                                |
| Fly.io  | `fly-autoscaler`, an app you deploy, scales Machines on Prometheus metrics or Temporal workflows   | You run and pay for the autoscaler app                           |

None of these scaling pages describe a scheduled minimum like Gregale's
warm windows.

## Limits

| Plan  | Instances per app | Idle timeout |
| ----- | ----------------: | -----------: |
| Free  |                 1 |     1 minute |
| Hobby |                 2 |     1 minute |
| Pro   |                 5 |    5 minutes |
| Scale |                20 |   10 minutes |

- `max_instances` cannot exceed the plan's instances per app, and a
  schedule's `min_instances` counts toward the plan's minimum-instance
  entitlement.
- One instance takes up to 80 requests at once before Gregale starts
  another; past the maximum, requests wait in a short queue or get 429,
  as the policy's `concurrency_overflow` says.
- `p99_latency_ms` targets are refused with a 422 that points at
  `concurrent_requests`.

## Sources

Gregale facts come from the production run above and the
[scaling policy docs](/docs/scaling-policy). Other hosts, checked December 8,
2026:
[Render scaling](https://render.com/docs/scaling),
[Koyeb autoscaling](https://www.koyeb.com/docs/run-and-scale/autoscaling),
[Railway scaling](https://docs.railway.com/reference/scaling),
[Heroku scaling](https://devcenter.heroku.com/articles/scaling),
[Fly.io autoscale based on metrics](https://fly.io/docs/launch/autoscale-by-metric/).

For what changes for your visitors, with a before and after run, see [autoscaling on Gregale](/features/autoscaling).
