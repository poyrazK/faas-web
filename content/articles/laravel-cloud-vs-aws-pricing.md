**At list prices, Laravel Cloud costs less than building the same Laravel
stack yourself on AWS: about $73 a month against $128 for a small SaaS app
with a quiet night, and $235 against $301 for an app that runs around the
clock. The gap at low load comes from scale to zero and from the pieces
Laravel Cloud doesn't bill separately: the load balancer, public IP
addresses and log storage. AWS closes the gap with 1- or 3-year commitments,
which we didn't price.**

| Monthly, Dec 2026                     | Laravel Cloud (Growth plan) | AWS us-east-1, on demand |
| ------------------------------------- | --------------------------- | ------------------------ |
| Small SaaS: quiet nights and weekends | $73.30                      | $127.70                  |
| Steady: 3 web replicas, workers 24/7  | $234.50                     | $301.42                  |

## What we modeled

On 21 December 2026 we took the two worked examples from [Laravel Cloud's
pricing documentation](https://cloud.laravel.com/docs/pricing), added the
$20 Growth plan fee (both use autoscaling or Pro compute) and subtracted
the $5 monthly usage credit every plan includes. Then we priced the closest
AWS setup we could build from ECS on Fargate, an Application Load Balancer,
RDS for MySQL, ElastiCache for Valkey, SQS and CloudWatch Logs, at us-east-1
on-demand prices that day. Laravel Cloud doesn't publish vCPU counts for its
Flex sizes, so we matched memory and used 1 vCPU per web task.

| Small SaaS            | Laravel Cloud                                  | AWS                                              |
| --------------------- | ---------------------------------------------- | ------------------------------------------------ |
| Web                   | Flex 2 GB, 365 h + 73 h autoscaled: $15.65     | Fargate 1 vCPU, 2 GB, always on + 73 h: $39.64   |
| Load balancer and IPs | Included                                       | ALB with 2 public IPv4: $24.89; task IPv4: $7.30 |
| Database              | MySQL Flex 2 GB, 672 h cap, 20 GB: $28.40      | RDS db.t4g.small, single-AZ, 20 GB: $25.66       |
| Cache                 | Valkey 1 GB, 365 h: $13.04                     | ElastiCache Valkey cache.t4g.small: $18.69       |
| Queue                 | Managed queue, ~40 worker-hours, 1M ops: $1.22 | SQS (free tier) and a 0.25 vCPU worker: $9.01    |
| Logs                  | Included                                       | CloudWatch, 5 GB: $2.50                          |
| Plan                  | $20, less $5 credit                            | None                                             |

In the steady example Laravel Cloud runs three Pro 4 GB replicas at
$0.04762 an hour, capped at 672 hours a month, against Fargate's $0.05826
for 1 vCPU and 4 GB over all 730 hours. Its MySQL Pro 4 GB with 40 GB of
storage and Valkey 2.5 GB cost $100 together; RDS db.t4g.medium with the
same storage and ElastiCache cache.t4g.medium cost $90.

## Why the small app costs more on AWS

### Nothing on the AWS side sleeps

Laravel Cloud's Flex compute and caches scale to zero and wake on the next
request, so the small app's web tier bills 438 hours. An ECS service can
scale to zero on a schedule, but then it doesn't answer at night; to keep
it reachable, Fargate runs 730 hours.

### Fixed lines add up before traffic

An ALB costs $16.43 a month before any traffic, two of its public IPv4
addresses add $7.30, and each Fargate task with a public IP adds $3.65.
Running tasks in private subnets instead needs a NAT gateway, which costs
more. On Laravel Cloud those are in the compute price.

### The queue worker

Laravel Cloud's managed queue starts workers while jobs are waiting and
stops them when the queue drains, so 1 million jobs cost about $1.22. On
AWS, SQS is free at that volume, but the worker that polls it runs all
month.

## When AWS comes out ahead

- **Commitments:** Compute Savings Plans and RDS or ElastiCache reserved
  nodes cut the largest AWS lines for a 1- or 3-year term.
- **Larger steady fleets:** Laravel Cloud's per-hour rates are close to
  AWS's, so the fixed AWS lines matter less as the app grows.
- **What you already run:** if the VPC, load balancer and log pipeline
  exist for other services, the AWS side only adds the app's own lines.
- **Region and network control:** VPC peering, PrivateLink and every AWS
  Region; Laravel Cloud offers nine regions.

## Verify it

```bash
# Your current AWS lines for a Laravel app, by service, last month
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE
```

Put the ELB, VPC (public IPv4) and CloudWatch lines next to the compute and
database lines: those are what a platform folds in.

## On Gregale

On Gregale (we run it), a Laravel app deploys from source with its queue
worker as a second service and a managed Postgres database; there is no
MySQL. Apps pause about a second after their last request and paused time
isn't billed, a cron can call your scheduler route every minute on paid
plans, and Pro is $30 a month for 25 apps with 1,000 GB-RAM-hours. It runs
in one region, Beauharnois, Canada.

Related: [host a Laravel app with a queue worker and database](/articles/host-laravel-app-queue-worker-database),
[what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle) and
[PaaS or CaaS for a container team](/articles/paas-vs-caas-container-teams).

Sources: Laravel Cloud pricing page and pricing documentation; AWS price
list for ECS on Fargate, Elastic Load Balancing, RDS, ElastiCache, SQS,
CloudWatch and VPC public IPv4 in us-east-1, checked 21 December 2026; the
cost model described above.
