**AWS App Runner stopped accepting new customers on April 30, 2026. If you must
stay on AWS, the replacement is Amazon ECS Express Mode. If you want the same
"give it a container, get a URL" service somewhere else, Google Cloud Run is the
closest match. For a flat monthly price, pick Render or DigitalOcean App
Platform. For apps that are quiet most of the day and need a database, pick
Gregale. If you already run on App Runner, nothing breaks today: AWS keeps it
running, and has named no end date.**

| Your situation                                            | Start with                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| The app uses IAM roles, a VPC or RDS                      | [Amazon ECS Express Mode](#amazon-ecs-express-mode)                          |
| You deploy from source code and don't want an image build | [Cloud Run](#google-cloud-run), [Render](#render) or [Gregale](#gregale)     |
| Most of your services are idle most of the time           | [Cloud Run](#google-cloud-run) or [Gregale](#gregale)                        |
| You want the same bill every month                        | [Render](#render) or [DigitalOcean App Platform](#digitalocean-app-platform) |
| Several services, each with its own database              | [Railway](#railway)                                                          |
| Copies of the app on several continents                   | [Fly.io](#flyio)                                                             |
| It has to run in your own AWS account, without ECS        | [Northflank](#northflank)                                                    |
| You run on App Runner and it works                        | [Stay for now](#should-you-leave-app-runner-now), but build images already   |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026; the team prices on January 1, 2027._

## Should you leave App Runner now?

[AWS's notice](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)
says that existing customers can carry on as normal, and can still create new
services. AWS keeps working on security and availability, and plans no new
features. It gives no shutdown date.

So there's no emergency, but don't start anything new on it. Three things are
worth doing this month:

1. **Build a container image.** If App Runner builds from your repository, that is
   the one part that most replacements on AWS don't do for you. A Dockerfile
   in the repository makes every option on this page possible.
2. **Put your own domain in front.** A service that is only reachable at its
   `awsapprunner.com` address can't be moved gradually, because the new service
   has another address.
3. **Write down what else it uses:** the access role (which pulls the image), the
   instance role (which your code uses for S3, SQS and others), the VPC
   connector, and the secrets.

## What App Runner did for you

Each replacement covers a different part of the list. Check the rows you use:

| App Runner feature             | ECS Express Mode         | Cloud Run              | Render                | Gregale                          |
| ------------------------------ | ------------------------ | ---------------------- | --------------------- | -------------------------------- |
| Builds from a Git repository   | No, it needs an image    | Yes                    | Yes                   | Yes                              |
| Costs little while idle        | No, a task always runs   | Yes, scales to zero    | Only the free service | Yes, pauses after about a second |
| HTTPS address without setup    | Yes                      | Yes                    | Yes                   | Yes                              |
| Your code uses an IAM role     | Yes                      | No, Google's own roles | No, access keys       | No, access keys                  |
| Reaches a private RDS database | Yes, same VPC            | Needs a VPN            | No                    | No                               |
| Pause a service by hand        | No button for it         | Not needed             | Yes, suspend          | Not needed                       |
| Background worker without HTTP | Use a normal ECS service | Worker pools           | Yes                   | Yes                              |

## What it costs: one small service

App Runner's price has two parts, and that is what surprises people when they
move. An idle instance pays only for its memory. A busy one also pays for CPU.
For the smallest size, 0.25 vCPU and 0.5 GB, over a 730-hour month in US East:

| Platform                               | Handles requests 30 hours a month            | Busy all month         |
| -------------------------------------- | -------------------------------------------- | ---------------------- |
| **AWS App Runner**                     | $3.04                                        | $14.24                 |
| **Amazon ECS Express Mode**            | $25.44, plus addresses and traffic           | The same $25.44 and up |
| **Google Cloud Run**, 1 vCPU, 0.5 GiB  | $0, inside the free tier                     | About $45              |
| **Render** Starter, 0.5 CPU, 512 MB    | $7                                           | $7                     |
| **DigitalOcean App Platform**, 512 MiB | $5                                           | $5                     |
| **Fly.io** shared-cpu-1x, 512 MB       | Under $1 if it stops when idle               | $3.69                  |
| **Gregale Hobby**, 512 MB              | $10, using 15 of the plan's 200 GB-RAM-hours | $18.54                 |

How the ECS number comes about: a Fargate task of that size is $9.01 a month and
runs whether or not anyone visits, and the load balancer is $16.43 before any
traffic. Each public IPv4 address adds $3.65, and a public load balancer has at
least two. Express Mode's default size is larger, 1 vCPU and 2 GB, which makes the
task $36.04. Up to 25 Express services in one VPC share a load balancer, so the
gap shrinks once you have several.

### For five people: an API, a worker and Postgres

AWS has no price per person, and neither does Google. You pay with the parts that never stop, and a team's
first real system has three of them:

| Where                        | How it adds up                                                                                      | A month                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------- |
| **ECS Express Mode and RDS** | Two Fargate tasks at $9.01, the load balancer at $16.43, an RDS `db.t4g.small` with 20 GB at $25.66 | $60.11, plus addresses and logs |
| **Google Cloud Run**         | API in the free amount, a worker pool at $11.61, the smallest Cloud SQL at $7.67 and its disk       | About $21                       |
| **Railway Pro**              | $20 with that much usage in it, unlimited seats                                                     | From $20                        |
| **DigitalOcean**             | Two containers at $5, Postgres at $15                                                               | $25                             |
| **Gregale Pro**              | One plan for 50 members, database awake up to about 10 hours a day                                  | $30                             |
| **Render**                   | Pro workspace at $25, two instances at $7, Postgres at $6                                           | $45 and storage                 |
| **Gregale Scale**            | One plan for 200 members, database awake day and night                                              | $99                             |

Outside AWS nobody has to write IAM roles or connect a VPC to the database. Inside AWS the bill falls
when you have more services, since they share the load balancer. The RDS price is from our
[Supabase and AWS comparison](/articles/supabase-vs-aws-small-saas).

## If you stay: pause the quiet hours

A service that people use only in working hours can cost less without a move. As
an example, take 1 vCPU and 2 GB, busy 10 hours on weekdays and 2 on weekend
days, with a second instance at peak and 20 deploys a month. At the rates AWS
listed on December 20, 2026, that is $30.04 a month: $17.81 for CPU, $10.83
for memory and $1.40 for builds and automatic deployments.

Pausing it on weekday nights and weekends takes $6.57 off the memory line:

```bash
aws apprunner pause-service --service-arn "$SERVICE_ARN"    # 20:00 weekdays
aws apprunner resume-service --service-arn "$SERVICE_ARN"   # 08:00 weekdays
aws apprunner describe-service --service-arn "$SERVICE_ARN" \
  --query 'Service.Status'                                  # RUNNING or PAUSED
```

- A paused service answers nobody, and files on its local disk are gone when it
  resumes. Start it well before the first person arrives.
- Look for uptime checks at night. They can cost more than the pause saves, as
  [the next section](#what-an-uptime-check-costs) shows.
- Don't move for a small bill alone. Sixteen hours of work at $100 an hour takes
  years to earn back from a $30 service. Move for features App Runner won't get.

### What an uptime check costs

App Runner has a rule that is easy to miss on its
[pricing page](https://aws.amazon.com/apprunner/pricing/): each time an idle instance starts to handle
requests, you pay for at least one minute of CPU. A check every five minutes therefore costs 12 minutes of CPU
an hour, 146 hours a month, even if every answer takes 20 milliseconds.

We measured the same thing on Gregale on December 29, 2026. AWS's own sample image got one request every five
minutes for an hour, and we read the billed time. All 13 checks were answered, most in about a second and the
slowest in 4.4 seconds:

| Where                                              | What one check costs              | A check every 5 minutes, for a month         |
| -------------------------------------------------- | --------------------------------- | -------------------------------------------- |
| **AWS App Runner**, 1 vCPU                         | At least one minute of CPU        | **$9.34**                                    |
| **AWS App Runner**, 0.25 vCPU                      | At least one minute of CPU        | **$2.34**                                    |
| **Gregale**, 512 MB                                | 2.2 seconds of app time, measured | About 3 of Hobby's 200 GB-RAM-hours          |
| **Google Cloud Run**                               | The request, rounded up to 100 ms | Next to nothing                              |
| **ECS Express Mode**, **Render**, **DigitalOcean** | Nothing extra                     | Nothing extra: the app runs all month anyway |

If you pay for CPU although nobody uses the service, look for a monitor first. Checking every 15 minutes
instead of every five cuts this cost to a third.

## At a glance

| Platform                      | Free option                                                 | Lowest paid option                                                        | Deploys from             | Idle apps                                             |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------- |
| **Amazon ECS Express Mode**   | None; new AWS accounts get up to $200 in credits            | About $25 a month for a 0.25 vCPU task and its load balancer              | An image                 | Keep running and billing                              |
| **Google Cloud Run**          | 180,000 vCPU-seconds and 2 million requests a month         | Pay per use                                                               | An image or source       | Scale to zero                                         |
| **Render**                    | One 512 MB web service that sleeps after 15 minutes         | $7 a month                                                                | An image or source       | Paid ones keep running                                |
| **DigitalOcean App Platform** | Static sites only                                           | $5 a month                                                                | An image or source       | Keep running                                          |
| **Railway**                   | $5 of use a month                                           | $5 a month, with $5 of use in it                                          | An image or source       | Sleep if you turn on Serverless                       |
| **Fly.io**                    | $5 of use a month once you add a card                       | $2.19 a month with 256 MB                                                 | An image or a Dockerfile | Can stop or suspend                                   |
| **Northflank**                | 2 services, 2 jobs and 1 database                           | $12 a month with 0.5 vCPU and 1 GB                                        | An image or source       | Keep running                                          |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | An image or source       | Pause about a second after the last request, unbilled |

## The alternatives

### Amazon ECS Express Mode

The option AWS recommends. One command takes a container image and two IAM roles,
and creates a Fargate service, a load balancer with HTTPS, scaling and
monitoring in your own account. New releases go out as a canary by default. There's
no charge for Express Mode itself; you pay for what it creates.

- **Better than App Runner when:** you want the rest of ECS later on, such as
  sidecars, larger sizes or Graviton, without moving again.
- **Watch out for:** no builds from source, no scaling to zero, and more pieces in
  your account to understand when something goes wrong. The deployment
  strategy can't be changed on an Express service.

### Google Cloud Run

The closest to App Runner in how it feels: give it an image or a source folder
and get an address. It bills while requests are being handled and scales to zero
between them. Each month 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million
requests are free.

- **Better than App Runner when:** traffic is uneven, and the app doesn't depend on
  other AWS services.
- **Watch out for:** your data. Queues, buckets and databases that stay on AWS are
  now reached over the internet, with AWS's outbound traffic price on every
  answer. See the
  [Cloud Run alternatives](/articles/cloud-run-alternatives) for its own limits.

### Gregale

We make this one. It builds from a repository, a Dockerfile or an image, and gives
each app an HTTPS address, managed PostgreSQL and a preview environment for every
pull request. Every instance is its own Firecracker microVM. An app pauses about a
second after its last request and wakes from a memory snapshot. A release starts at 1% of traffic and
goes back on its own when 5xx errors rise (beta).

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, with the whole team in the price. Pro covers 25
  apps with 1 GB each and 1,000 GB-RAM-hours. It keeps a database awake about 10 hours a day, and Scale
  does it day and night. Compute is billed by memory and time, CPU included, only while an instance runs,
  up to a hard spend cap you set. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than App Runner when:** you have several small services that sleep a lot,
  and you'd rather not run RDS, a VPC connector and a load balancer for them.
- **Watch out for:** one region today, no IAM roles, no private link to your VPC and
  no lasting local disk. Something that is busy around the clock costs less on
  Render, Fly.io or DigitalOcean.

### Render

Web services, workers, cron jobs and PostgreSQL at fixed prices. It builds from
Git, or runs your image. The smallest paid instance is $7 a month and a
database starts at $6 plus storage.

- **Better than App Runner when:** you want to know the bill in advance, and like
  having the database on the same screen.
- **Watch out for:** nothing between 512 MB at $7 and 2 GB at $25, and paid
  instances never sleep. More in [Render alternatives](/articles/render-alternatives).

### Railway

Draws your services and databases as one connected picture, and meters memory and CPU
separately: $10 per GB and $20 per vCPU for a full month, on top of a $5 plan
that includes $5 of use.

- **Better than App Runner when:** you have a few services that talk to each other and
  want Postgres or Redis beside them in a minute.
- **Watch out for:** a service sleeps only if you turn on Serverless.

### Fly.io

Runs your image as small virtual machines near your users, from $2.19 a month
with 256 MB. They can stop when idle and start on the next request, and they can
have a disk, which App Runner never offered.

- **Better than App Runner when:** you need several regions or a volume.
- **Watch out for:** you look after more yourself, and Fly.io is
  [closing 11 of its 17 regions](https://community.fly.io/t/2027-region-consolidation/29308)
  between January and March 2027.

### DigitalOcean App Platform

A similar product at a flat price: $5 a month for 512 MiB, with 50 GiB of outbound
traffic included, from Git or an image.

- **Better than App Runner when:** a small service is busy all day.
- **Watch out for:** services don't scale to zero unless DigitalOcean lets you
  into its [private preview](https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/).
  See [Gregale vs DigitalOcean App Platform](/vs/digitalocean).

### Northflank

A dashboard for builds, services, jobs and databases that runs in its own cloud
or on a Kubernetes cluster in your AWS account. A 0.5 vCPU, 1 GB service in its
cloud is $12 a month.

- **Better than App Runner when:** the workload has to stay in your account and you
  want one tool for all of it.
- **Watch out for:** in your own account, the cluster and its nodes are on your AWS
  bill as well.

## How to move without downtime

The same steps work for every platform here. AWS describes them for Express Mode:

1. **Deploy the same image to the new place,** with the same variables, and leave App
   Runner running.
2. **Check the health path and the port.** App Runner uses port 8080 unless you
   set another one, and Express Mode uses 80, so set it.
3. **Test on the new address,** including one request that needs the database and
   one that needs an AWS permission. A container that starts proves little.
4. **Add your domain to the new service** and wait for its certificate.
5. **Send a small share of visitors.** Route 53's weighted records can start at 5%.
   Without them, lower the record's TTL a day before and switch it at a quiet
   hour.
6. **Watch errors for a day, then delete the App Runner service.** Pausing it isn't
   enough if you also want its VPC connector gone.

For Express Mode, the first step is one command:

```sh
aws ecs create-express-gateway-service \
  --execution-role-arn arn:aws:iam::123456789012:role/ecsTaskExecutionRole \
  --infrastructure-role-arn arn:aws:iam::123456789012:role/ecsInfrastructureRoleForExpressServices \
  --primary-container '{"image":"123456789012.dkr.ecr.us-east-1.amazonaws.com/my-app:v1","containerPort":8080}' \
  --health-check-path /health \
  --scaling-target '{"minTaskCount":1,"maxTaskCount":4}' \
  --monitor-resources
```

For Gregale, an image that listens on `PORT` runs as it is:

```bash
gregale deploy check --image registry.example.com/team/api@sha256:<digest>
gregale deploy --name my-api --image registry.example.com/team/api@sha256:<digest>
gregale app my-api --no-require-authn
```

The last command opens the address to everyone. Without it, a new app on a paid plan answers only requests with
a Gregale API key.

We tried this with AWS's own App Runner sample, `public.ecr.aws/aws-containers/hello-app-runner`, and changed
nothing in it. It was live in 89 seconds, most of that for copying the 322 MB image, and Gregale read port 8000
from the image. The page still says "Congratulations, your service has successfully deployed on AWS App Runner."

The [App Runner migration walkthrough](/articles/migrate-aws-app-runner-service)
compares the answers of both services before you move any visitors.
[Container compatibility](/docs/container-compatibility) lists what an image needs,
and [Gregale vs AWS](/vs/aws) compares the two directly. On Elastic Beanstalk
instead? See [Elastic Beanstalk alternatives](/articles/elastic-beanstalk-alternatives).

## Sources

Checked against each vendor's own pages on December 24, 2026:
[AWS App Runner availability change](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html),
[AWS App Runner pricing](https://aws.amazon.com/apprunner/pricing/),
[App Runner auto scaling](https://docs.aws.amazon.com/apprunner/latest/dg/manage-autoscaling.html),
[Amazon ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-getting-started.html),
[AWS Fargate pricing](https://aws.amazon.com/fargate/pricing/),
[load balancer pricing](https://aws.amazon.com/elasticloadbalancing/pricing/),
[public IPv4 pricing](https://aws.amazon.com/vpc/pricing/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Northflank pricing](https://northflank.com/pricing),
[Gregale pricing](/pricing). We read the App Runner prices again on December 29. We worked
out the monthly costs from these prices. The test with the sample image ran on Gregale only.
