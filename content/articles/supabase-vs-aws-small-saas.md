**For a small SaaS team without AWS experience, Supabase costs less once
engineering time counts. We priced a 20,000-user app at $131.50 a month on
Supabase Pro with point-in-time recovery, and $121.61 to $216.61 on AWS
depending on the Cognito tier. The larger gap is work: our model assumes 132
hours in the first year on AWS and 30 on Supabase for two people. AWS wins
when someone already runs it, when you need a standby database, or when
customers require a private network.**

| Monthly line, 20,000 monthly users    | AWS, us-east-1                              | Supabase Pro                            |
| ------------------------------------- | ------------------------------------------- | --------------------------------------- |
| Database, 2 GB memory, 20 GB disk     | RDS `db.t4g.small` $23.36, gp3 $2.30        | Small compute $5 after credit, $1.50    |
| Point-in-time recovery                | Included with automated backups             | $100 for 7 days                         |
| User accounts                         | Cognito Essentials $150, or Lite $55        | Included to 100,000                     |
| API, 5 million requests               | API Gateway $5.00, Lambda $0.80             | Data API, no request fee                |
| Files, 100 GB                         | S3 $2.30                                    | Included                                |
| Downloads, 300 GB                     | CloudFront, inside the 1 TB free allowance  | Included if mostly cached               |
| Outbound access from a private subnet | NAT gateway $32.85                          | Not needed                              |
| Plan fee                              | $0                                          | $25                                     |
| **Total**                             | **$216.61**, or **$121.61** on Cognito Lite | **$131.50**, or **$31.50** without PITR |

## What we modeled

Prices are on-demand rates from AWS's public price lists and Supabase's
pricing page, read on 22 December 2026. The app has 20,000 monthly users, a
20 GB database, 100 GB of files, 300 GB of downloads with 240 GB served from
cache, and 5 million API requests of 100 ms at 512 MB. We didn't deploy it.

Left out on both sides: email, logs, monitoring, support plans and tax.
Also left out on AWS: a WebSocket service, because Supabase includes
Realtime and the closest AWS option depends on the design.

## Why the two bills differ

### Login is the largest AWS line

Cognito gives 10,000 monthly users at no charge, then charges $0.015 each on
the Essentials tier, or $0.0055 on Lite, which has older sign-in pages and
fewer login methods. For this app that one choice moves the AWS bill by $95.

### Recovery is the largest Supabase line

RDS automated backups allow a restore to any second in the retention window,
up to 35 days, with backup storage up to the database's size included.
Supabase Pro includes daily backups kept for seven days; point-in-time
recovery is a $100 add-on per project. If losing up to a day of data is
acceptable, Supabase drops to $31.50. If it isn't, AWS holds the advantage
here.

### A standby changes the comparison

An RDS Multi-AZ deployment doubles the database lines to $52.05 a month and
fails over by itself. We found no equivalent option in Supabase's Pro
pricing.

## Why team size matters more than the invoice

These hours are assumptions, listed so you can replace them:

| First year, at $75 an hour | 2 people on AWS | 2 on Supabase | 8 people on AWS | 8 on Supabase |
| -------------------------- | --------------- | ------------- | --------------- | ------------- |
| Setup hours                | 48              | 10            | 72              | 16            |
| Monthly hours              | 7               | 1.7           | 10              | 2.3           |
| Hours in the year          | 132             | 30.4          | 192             | 43.6          |
| Cost of that time          | $9,900          | $2,280        | $14,400         | $3,270        |
| Services for the year      | $2,599          | $1,578        | $2,599          | $1,578        |
| **Total**                  | **$12,499**     | **$3,858**    | **$16,999**     | **$4,848**    |

The AWS hours cover infrastructure code, network and IAM setup, deployment
pipelines, database upgrades and reviewing access as people join. The
Supabase hours cover row-level security policies, migrations and upgrades.

Now replace the assumption: if an engineer on the team already has working
AWS templates, setup may be 10 hours and upkeep 2 hours a month. That is 34
hours, about the same as Supabase, and the decision goes back to features.

## Which to pick

- **Supabase** for two to eight people shipping a first product, where
  Postgres, login, files and live updates are all needed in the first month.
- **AWS** when the team already operates it, has credits to use, needs
  Multi-AZ or private networking, or sells to customers who require it.
- **A mix** works too. Supabase is Postgres, so an AWS service can connect to
  it, and `pg_dump` moves the data if you leave.

## Verify it

Take last month's real numbers: monthly users, database size, download
volume and requests. Put them in the first table. Then ask who will restore
the database at 2 a.m., and have that person do one restore on each
candidate before you commit.

## On Gregale

Gregale (we run it) runs your own API container or function next to a
managed Postgres, which suits a team that wants to write its backend rather
than expose tables to the browser. Pro is $30 a month with 3 databases, 5 GiB
of pooled storage and seven days of restore history included. It isn't a
replacement for this whole table: there is one region, no standby database
and no private connection to an AWS network. A 20 GB database is also beyond
Pro's included storage.

Related: [Lambda or Fargate for batch jobs](/articles/lambda-vs-fargate-batch-jobs-cost),
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared) and
[private object storage without IAM work](/articles/direct-browser-uploads-resumable-multipart-storage).

Sources: AWS price lists for RDS, Cognito, S3, Lambda, API Gateway and VPC,
us-east-1, published by 18 December 2026; [Cognito
pricing](https://aws.amazon.com/cognito/pricing/); [Supabase
pricing](https://supabase.com/pricing).
