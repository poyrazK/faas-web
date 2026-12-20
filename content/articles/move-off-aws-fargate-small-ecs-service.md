**For a small ECS service, Fargate compute is often the smaller part of the
bill. In our dated us-east-1 model, one task with 0.25 vCPU and 0.5 GB cost
$9.01 a month, while the Application Load Balancer and public IPv4 addresses
in front of it cost $33.22. Moving off Fargate pays when that fixed overhead
dominates and the service doesn't depend on private AWS resources. It
doesn't pay while the task role, a private RDS database or Cloud Map tie it
to the VPC.**

| One small service, us-east-1, 730 hours         | Month      |
| ----------------------------------------------- | ---------- |
| Fargate task, 0.25 vCPU, 0.5 GB, x86            | $9.01      |
| Application Load Balancer, 1 LCU average        | $22.27     |
| 3 public IPv4 addresses (task, ALB in 2 zones)  | $10.95     |
| **Total before logs, images and data transfer** | **$42.23** |

## What the model uses

Rates from the AWS Price List API for US East (N. Virginia), checked 20
December 2026:

- **Fargate, Linux x86:** $0.04048 per vCPU-hour and $0.004445 per
  GB-hour; Arm is $0.03238 and $0.00356.
- **Application Load Balancer:** $0.0225 an hour plus $0.008 per LCU-hour.
- **Public IPv4:** $0.005 per address per hour, in use or idle.

A larger service changes the ratio. Two tasks with 0.5 vCPU and 1 GB each
cost $36.04 a month on x86 or $28.84 on Arm, and the same load balancer and
four addresses bring the total to $72.91 on x86.

## What ties a service to AWS

Map each of these from the task definition and service before you price an
alternative:

| ECS feature                         | What it does                           | Outside AWS                                                             |
| ----------------------------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| Task role                           | Calls S3, SQS or DynamoDB without keys | Access keys stored as secrets, rotated by you                           |
| RDS in private subnets              | Database unreachable from the internet | Public access with TLS and an IP allowlist, a VPN, or move the database |
| Secrets from Secrets Manager or SSM | Injected at task start                 | The new host's secret store                                             |
| Cloud Map or Service Connect        | Services find each other by name       | The platform's private service names                                    |
| EventBridge Scheduler + RunTask     | Scheduled tasks                        | The platform's cron                                                     |
| EFS volume                          | Shared files across tasks              | Object storage                                                          |
| Security group rules                | Who may connect                        | Allowlists on the database and the app                                  |

### The task role is the usual blocker

A task role hands the container short-lived credentials. A host outside AWS
needs long-lived access keys or a federation setup, which moves rotation to
you. If the service makes many AWS calls, count that work in the move.

### A private database decides the network

RDS in private subnets has no public endpoint. Opening it to a platform's
egress addresses, or moving the data to a managed database elsewhere, is a
bigger change than redeploying the container. If you open it to an
allowlist, the new host needs fixed egress addresses; [static outbound IP
cost](/articles/static-outbound-ip-cost-vercel-railway-render) compares
what those cost.

## When moving pays, and when it doesn't

- **Move:** an HTTP service with light or uneven traffic, a public
  database or none, and a bill where the ALB and addresses exceed compute.
- **Stay on ECS:** tasks in a VPC with RDS, ElastiCache or internal
  services; heavy use of task roles; or traffic steady enough that two
  tasks are busy all month.
- **Stay on AWS, with less to run:** AWS points App Runner customers to
  [ECS Express Mode](/articles/aws-app-runner-alternatives), which sets up
  the load balancer and scaling for you; the Fargate, load balancer and
  address charges remain.

## Verify it

In Cost Explorer, group by usage type for a month and compare
`Fargate-vCPU-Hours`, `Fargate-GB-Hours`, `LoadBalancerUsage`, `LCUUsage`
and `PublicIPv4:InUseAddress`. If the last three outweigh the first two,
you're paying more to reach the container than to run it.

## On Gregale

On Gregale (we run it), an HTTP app gets a public URL and TLS with no load
balancer or address charges, and it scales to zero when idle. Pro is $30 a
month for 25 apps with up to 1 GB each, 1,000 GB-RAM-hours and 3 managed
Postgres databases. Gregale doesn't connect into your VPC, so a service that
reads a private RDS database belongs on ECS until that database moves.

Related: [AWS App Runner alternatives](/articles/aws-app-runner-alternatives),
[AWS Lambda alternatives for an event-driven backend](/articles/aws-lambda-alternatives-event-driven) and
[Elastic Beanstalk alternatives](/articles/elastic-beanstalk-alternatives).

Sources: the [AWS Price List API](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/price-changes.html)
offers for Amazon ECS, Elastic Load Balancing and Amazon VPC in US East
(N. Virginia), and AWS's [Fargate pricing](https://aws.amazon.com/fargate/pricing/)
page, checked 20 December 2026; the model described above.
