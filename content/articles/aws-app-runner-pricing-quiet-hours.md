**An existing App Runner service with quiet nights pays for memory around
the clock and for vCPU only while it handles requests. Our modelled 1 vCPU,
2 GB service cost $30.04 a month. A nightly and weekend pause saved $6.57
of that. At that size, moving to another platform for price alone takes
years to pay back the migration. Move for App Runner's frozen roadmap, or
for features you need, not for the bill.**

## Can you still use App Runner?

Yes, if you already do. App Runner [stopped accepting new
customers](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)
on 30 April 2026. Existing customers keep using it, including creating new
services, and AWS recommends Amazon ECS Express Mode to everyone else.

## The rates

US East (N. Virginia), from AWS's published price list and [App Runner
pricing](https://aws.amazon.com/apprunner/pricing/), checked 20 December 2026:

| Charge                        | Price                   |
| ----------------------------- | ----------------------- |
| Active instance vCPU          | $0.064 per vCPU-hour    |
| Memory, provisioned or active | $0.007 per GB-hour      |
| Build                         | $0.005 per build-minute |
| Automatic deployments         | $1 per app per month    |

A provisioned instance that isn't handling requests bills memory only.
Billing is per second, with a one-minute minimum vCPU charge each time a
provisioned instance starts processing requests. The default minimum is one
provisioned instance, so the memory meter never stops unless you pause.

## The worked month

These are calculations, not measurements. A 1 vCPU, 2 GB service with one
instance busy 10 hours each weekday and 2 hours each weekend day, a second
instance for 2 peak hours each weekday, and 20 deploys of 4-minute builds.
A month has 730 hours and about 21.74 weekdays.

| Line                           | Arithmetic                | Per month  |
| ------------------------------ | ------------------------- | ---------- |
| Provisioned memory, all month  | 730 h × 2 GB × $0.007     | $10.22     |
| Active vCPU, both instances    | 278.3 h × 1 vCPU × $0.064 | $17.81     |
| Memory for the second instance | 43.5 h × 2 GB × $0.007    | $0.61      |
| Builds                         | 20 × 4 min × $0.005       | $0.40      |
| Automatic deployments          | 1 app                     | $1.00      |
| **Total**                      |                           | **$30.04** |

## Keep, pause or move

### Pause the quiet hours

Pausing on weekday nights and weekends leaves 260.9 provisioned hours, so
memory drops from $10.22 to $3.65: $6.57 saved. A paused service has no
compute, so weekend visitors get nothing until it resumes. Resuming
provisions new capacity and redeploys the current version, and anything in
ephemeral storage is lost.

The pause and resume are two API calls, so any scheduler can run them:
EventBridge Scheduler, a cron job, or a CI workflow on a schedule.

```bash
aws apprunner pause-service --service-arn "$SERVICE_ARN"    # 20:00 weekdays
aws apprunner resume-service --service-arn "$SERVICE_ARN"   # 08:00 weekdays
aws apprunner describe-service --service-arn "$SERVICE_ARN" \
  --query 'Service.Status'                                  # RUNNING or PAUSED
```

Schedule the resume early enough that the first person in the morning
doesn't wait for it, and alert when the status isn't `RUNNING` at 08:15.

### Watch what wakes it at night

Each time an idle provisioned instance starts processing, App Runner bills
at least a minute of vCPU. An outside uptime check every 5 minutes through
the 495 quiet hours is 5,942 activations, up to $6.34 a month, about as
much as the pause saves.

### Sensitivity: a busy service

If the instance handled requests around the clock, active vCPU alone would
be 730 h × $0.064 = $46.72 and the month $58.34. Pausing wouldn't help,
and App Runner's pricing behaves like any always-on container.

### The migration has a price too

Payback in months is migration hours × hourly cost ÷ monthly saving. At 16
hours and $100 an hour, a $1,600 migration takes 53 months to repay even if
the new platform were free. The same migration pays back within a year only
if it saves more than about $135 a month. Count the work: DNS and custom
domains, environment variables and secrets, VPC connectors to RDS, health
checks, and CI.

| Your App Runner service                                     | Do                               |
| ----------------------------------------------------------- | -------------------------------- |
| Small, used only in working hours, nobody needs it at night | Pause on a schedule              |
| Small and quiet at night, but must answer                   | Keep it, remove night-time pings |
| Large bill or needs features App Runner won't get           | Plan a move                      |

## On Gregale

Gregale (we run it) bills apps per GB-RAM-hour only while an instance runs,
and parks the app after an idle timeout instead of keeping memory
provisioned. A request to a parked app waits for the wake. Instances get
one vCPU per GB of RAM, so a 2 GB instance has two, and RAM per app is
1,024 MB on Pro and 2,048 MB on Scale; see [plans](/docs/plans). For the
move itself, follow [migrate an App Runner
service](/articles/migrate-aws-app-runner-service).

Related: [AWS App Runner alternatives](/articles/aws-app-runner-alternatives),
[staging shutdown schedule vs automatic sleep](/articles/staging-shutdown-schedule-vs-auto-sleep)
and [Lambda provisioned concurrency cost](/articles/lambda-provisioned-concurrency-cost).

Sources: AWS's App Runner price list for US East, the [pricing
page](https://aws.amazon.com/apprunner/pricing/), [pausing a
service](https://docs.aws.amazon.com/apprunner/latest/dg/manage-pause.html)
and the availability change linked above, checked 20 December 2026.
