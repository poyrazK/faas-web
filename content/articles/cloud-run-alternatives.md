**The best Google Cloud Run alternative depends on what pushed you to look. If it's the
parts around the container (Cloud SQL, Artifact Registry, IAM), pick Render, Railway or
Gregale, which bundle them. If it's the cloud, the closest match on Azure is Azure
Container Apps and on AWS it's Amazon ECS Express Mode. For persistent disks, Fly.io.
For your own Kubernetes cluster or several clouds, Northflank. If only the bill or a
timeout annoys you, a Cloud Run setting often fixes it without a move.**

| What you ran into                                                      | Start with                                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Too many Google Cloud products for one API and a database              | [Render](#render), [Railway](#railway) or [Gregale](#gregale)                |
| Your company is moving to AWS                                          | [Amazon ECS Express Mode](#amazon-ecs-express-mode)                          |
| Your company is moving to Azure, and you want to keep scale to zero    | [Azure Container Apps](#azure-container-apps)                                |
| Files have to survive a restart                                        | [Fly.io](#flyio), or Render with a disk                                      |
| A customer wants the app in their own cloud account                    | [Northflank](#northflank)                                                    |
| A bill you can predict to the dollar                                   | [Render](#render) or [DigitalOcean App Platform](#digitalocean-app-platform) |
| A bad release reaches everyone before you notice                       | [Gregale](#gregale), or Cloud Run with Cloud Deploy                          |
| Cold starts, a 504 after 5 minutes, or CPU that stops after a response | [Fix it on Cloud Run first](#problems-you-can-fix-without-leaving)           |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 25, 2026; the team prices on January 1, 2027._

## Problems you can fix without leaving

Check these first. Each is a setting, and each is a common reason people search for
another host:

- **The first request after a quiet period is slow.** Set minimum instances to 1. With
  request-based billing, an idle minimum instance costs much less than an active one:
  Google charges $0.0000025 per vCPU-second while it is idle against $0.000024 while it
  works.
- **Work stops when the response is sent.** By default the container only gets CPU during
  requests. Switch the service to instance-based billing, or move the work to a Cloud
  Run job. A job task can run for up to 7 days.
- **Requests die after 5 minutes.** That is the default timeout, and you can raise it to
  60 minutes. [Cloud Run timeout](/articles/cloud-run-timeout-limit) shows what a 504
  leaves running.
- **A queue consumer needs a web server it doesn't use.** Worker pools run containers
  that pull work and have no public address.
- **Two requests share one small container.** Lower the concurrency setting;
  [what to set it to](/articles/cloud-run-concurrency-setting) has our numbers under load.

### When to stay on Cloud Run

Stay if your data and permissions already live in Google Cloud, if you need many
regions, or if your traffic fits the free allowance: 180,000 vCPU-seconds, 360,000
GiB-seconds and 2 million requests a month. An API that is busy for two hours a day on
1 vCPU uses 216,000 vCPU-seconds, so it goes over by less than a dollar. Google also offers GPUs
that scale to zero, which most hosts here don't have.

## Why teams leave

- **The container is the small part.** A normal API also needs Cloud SQL, Artifact
  Registry, Secret Manager, a build trigger and IAM roles that connect them. Each one is
  good. Together they are a system somebody has to know.
- **The database never sleeps.** The service scales to zero, but a Cloud SQL instance
  bills around the clock, so an idle product still has a bill.
- **The spending limit covers one service.** A normal Google Cloud budget only sends alerts.
  A spend cap budget can pause Cloud Run at an amount you choose, but Cloud SQL isn't on
  its list, so the database keeps billing.
- **Releases need another product.** Cloud Run can split traffic between revisions by
  hand. Phased releases need Cloud Deploy, set up on its own.

## We ran Google's own Cloud Run image somewhere else

Every guide says that a Cloud Run container is portable. On December 28, 2026 we checked it with
the image that Google uses in its own quickstart, `us-docker.pkg.dev/cloudrun/container/hello`.
We deployed it to Gregale, our own platform, without changing or rebuilding it:

| Step                                  | Result                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------- |
| Deploy with the image name alone      | Refused: "Image digest required". The message has the command that finds it |
| Deploy with `@sha256:…` added         | Live in 20.5 seconds. It found port 8080 by itself                          |
| Open the page                         | 200, and the page said that it doesn't seem to be running on Cloud Run      |
| First request after it slept, 5 times | 0.59 to 0.62 s, against 0.46 to 0.48 s when it was awake                    |

- **The container is the easy part, and it does move.** It listens on `PORT` and keeps nothing on
  disk, which is what Cloud Run asks of every image.
- **What it knew about Google was gone.** The page noticed at once. In your app that is the
  service account, the Cloud SQL socket and the `K_SERVICE` variable. The
  [list below](#what-changes-when-you-move-a-cloud-run-service) has all six.
- **Sleeping cost 0.13 seconds here,** because the app is restored from a memory snapshot and
  doesn't start again. The restore itself took 38 ms on the server. We measured from Turkey, and
  0.3 seconds of every request was opening the connection to Canada.
- **This image starts in a moment on any host.** Do the same test with your own image, because an
  app that needs ten seconds to start is where hosts differ.

To repeat it, first ask for the digest, then use it in the deploy:

```bash
docker buildx imagetools inspect us-docker.pkg.dev/cloudrun/container/hello
gregale deploy --name hello --image us-docker.pkg.dev/cloudrun/container/hello@sha256:<digest>
gregale app hello --no-require-authn   # let everyone open it
```

## The same container on AWS or Azure

If the cloud is the reason, look for the service that does the same job:

|                      | Google Cloud Run                                          | Azure Container Apps                                          | Amazon ECS Express Mode                                              |
| -------------------- | --------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| You give it          | An image or source                                        | An image or source                                            | An image and two IAM roles                                           |
| You get              | A URL, HTTPS, autoscaling                                 | A URL, HTTPS, autoscaling                                     | A URL, a load balancer with HTTPS, autoscaling                       |
| Scale to zero        | Yes                                                       | Yes, with `minReplicas` at 0                                  | Not for web traffic: tasks on Fargate keep running                   |
| Free every month     | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2M requests    | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2M requests        | None for the service; you pay for Fargate and the load balancer      |
| vCPU-second in use   | $0.000024                                                 | $0.000024 in East US                                          | Fargate rates                                                        |
| Longest HTTP request | 60 minutes                                                | 4 minutes                                                     | Set on the load balancer                                             |
| Batch jobs           | Cloud Run jobs                                            | Container Apps jobs                                           | A separate ECS task you start or schedule                            |
| Good next read       | [Cloud Run pricing](https://cloud.google.com/run/pricing) | [Leaving Azure Container Apps](#leaving-azure-container-apps) | [AWS App Runner alternatives](/articles/aws-app-runner-alternatives) |

AWS had a closer match in App Runner, but it stopped taking new customers on April 30, 2026. AWS Lambda also scales to zero and can run a container image, but your code has to
fit Lambda's event model instead of listening on a port.

## At a glance

| Platform                      | Free option                                                                 | Lowest paid option                                                        | How compute is billed                                                    | Idle apps                                                               |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle             | Render: $7 a month, 512 MB, always on                                     | Monthly price per instance, plus a workspace plan                        | Only free web services spin down; waking takes about a minute           |
| **Railway**                   | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                          | By the second: $10 per GB of memory and $20 per vCPU a month             | Free services sleep; the Serverless setting sleeps a service when quiet |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | By memory and time, CPU included, only while an instance runs            | Pauses about a second after its last request and stops billing          |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | By the second while a Machine runs                                       | Machines can stop or suspend when idle and start on the next request    |
| **Azure Container Apps**      | The same monthly allowance as Cloud Run                                     | No plan: pay per use                                                      | By the second for vCPU and memory, at a lower rate while a replica idles | Scales to zero with `minReplicas` at 0                                  |
| **Amazon ECS Express Mode**   | None                                                                        | Fargate task plus a share of a load balancer                              | By the second for the tasks that run                                     | Keeps at least one task running by default                              |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour              | Sandbox services are always on                                          |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | Monthly rate per service, prorated by the second                         | Services bill at their monthly rate; only jobs bill just while they run |

## What five people pay for an API, a worker and Postgres

Google charges nothing per person: access is part of Google Cloud IAM, which is free. The bill is in what
runs all month. A worker that waits for jobs needs a worker pool or a service that stays on, and Cloud
SQL is billed for every hour:

| Platform          | How it adds up                                                                                                          | A month         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------- |
| **Google Cloud**  | API in the free amount, a worker pool with 1 vCPU and 512 MiB at $11.61, `db-f1-micro` at $7.67, 10 GB of disk at $1.70 | About $21       |
| **Google Cloud**  | The same with `db-g1-small`, 1.7 GiB of memory, at $25.55                                                               | About $39       |
| **Railway**       | Pro at $20 with $20 of usage in it, unlimited seats                                                                     | From $20        |
| **DigitalOcean**  | Two containers at $5 and Postgres at $15                                                                                | $25             |
| **Gregale Pro**   | One price for up to 50 members, with the database awake up to about 10 hours a day                                      | $30             |
| **Render**        | Pro workspace at $25, two instances at $7, Postgres at $6                                                               | $45 and storage |
| **Gregale Scale** | The same with a database that is busy day and night                                                                     | $99             |

Google's price list is hard to beat, but read the small print: its two shared-core database sizes are not
covered by the Cloud SQL SLA. The cost that isn't in this table is the time one of the five spends on
IAM roles, the network to the database and the release pipeline. That time is what the bundled hosts sell.

## The alternatives

### Render

Swaps metering for a price list. A web service is $7 a month for 512 MB, Render Postgres
starts at $6, and background workers and cron jobs are service types in the same
dashboard. Render builds from Git, so there is no registry to manage.

- **Better than Cloud Run when:** you want to know the bill in advance, and one dashboard
  for the app, worker, cron and database.
- **Watch out for:** paid services don't scale to zero, there are five regions, and
  traffic past 5 GB a month on a Hobby workspace is $0.15 per GB.

### Railway

A canvas where you drop a repository and a Postgres, Redis, MySQL or MongoDB next to
it, already connected. Billing follows the memory and CPU each service uses. Like Cloud
Run with instance-based billing, a service bills while it is up, unless you turn on
Serverless.

- **Better than Cloud Run when:** the project is several services and databases, and
  nobody wants to write Terraform for it.
- **Watch out for:** four regions, and traffic at $0.05 per GB.

### Fly.io

Runs your image as a small virtual machine with a real disk. Cloud Run can mount a Cloud
Storage bucket as a folder, but that has no file locking, so SQLite and most databases
can't live on it. A Fly.io volume works like a normal disk. Machines can stop when idle and
start on the next request.

- **Better than Cloud Run when:** you run SQLite, a game server or anything that isn't
  plain HTTP.
- **Watch out for:** six regions from early 2027, when Fly.io
  [closes the other 11](/articles/flyio-alternatives#if-your-flyio-region-is-closing).
  A volume lives on one server, so copies are up to you.

### Azure Container Apps

The nearest service to Cloud Run in another big cloud, down to the size of the free
allowance. It adds KEDA scaling rules, so a queue length can start replicas, and Dapr for
calls between services.

- **Better than Cloud Run when:** the company runs on Azure, or you want to scale on
  events from Azure Service Bus or Kafka.
- **Watch out for:** a request can last 4 minutes at most, and an environment, a registry
  and a database are still separate things to set up.

### Amazon ECS Express Mode

You hand over an image and two IAM roles, and AWS creates a Fargate service, a load
balancer with HTTPS, scaling and logs. Everything lands in your account, where you can
change it later. There is no extra charge for the mode itself.

- **Better than Cloud Run when:** the app has to sit next to other things in AWS.
- **Watch out for:** it doesn't scale to zero. You pay for a running task and the load
  balancer at night too.

### Northflank

Services, jobs and databases on Northflank's cloud, or inside a cluster in your own AWS,
Google Cloud or Azure account. That makes it the one choice here that lets you leave Cloud
Run without leaving your Google Cloud contract.

- **Better than Cloud Run when:** you need the same setup in more than one cloud.
- **Watch out for:** the free Sandbox asks for a payment method, and in your own cloud you
  also pay that cloud's bill.

### DigitalOcean App Platform

A service is $5 a month with 512 MiB of memory and 50 GiB of traffic. You can deploy from
Git or a registry, and cron jobs and a $7 development database live in the same app.

- **Better than Cloud Run when:** the traffic is steady and you want the smallest flat
  bill.
- **Watch out for:** no scale to zero and no disk that lasts.

### Gregale

Gregale runs the same image or repository, with the parts you'd wire up on Google Cloud
already there: managed PostgreSQL, secrets, crons, custom domains, object storage and a
preview environment for each pull request. An app instance is a Firecracker microVM that
pauses about a second after its last request. Each release goes to 1% of traffic, then
10%, 50% and 100%, and rolls back on its own if 5xx errors rise (in beta).

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, and teammates cost nothing extra. Pro covers 25
  apps with 1 GB each and 1,000 GB-RAM-hours, with a database that can be awake about 10 hours a day;
  Scale keeps one awake day and night. The spend cap you set covers the whole account, database
  included. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Cloud Run when:** a small team wants the API, the database and safe
  releases in one place, and still wants idle time to cost nothing.
- **Watch out for:** one region, near Montreal, no GPUs and no VPC. Requests can last 1
  minute on Hobby, 5 on Pro and 15 on Scale, against 60 on Cloud Run. The free allowance
  is much smaller than Google's.

## What changes when you move a Cloud Run service

The image runs almost anywhere. These are the parts that don't come along:

1. **The listener.** It must bind `0.0.0.0` and read `PORT`. Cloud Run already required
   both, so most images pass.
2. **Google credentials.** On Cloud Run the service account is just there, through the
   metadata server. Elsewhere, client libraries for Cloud Storage or Pub/Sub need a key or
   workload identity federation. Search your code for `google-cloud-` packages.
3. **The Cloud SQL connection.** The `/cloudsql/...` socket only exists on Google Cloud.
   Use a normal host and port, or move the database.
4. **Variables Google sets.** `K_SERVICE` and `K_REVISION` will be empty.
5. **Request length.** Find your slowest endpoint and compare it with the new host's limit
   before you move.
6. **Cloud Scheduler and Pub/Sub push.** They call a URL, so they keep working. Update the
   address, and check how the new host verifies the caller.

In [our test](#we-ran-googles-own-cloud-run-image-somewhere-else) the first point needed no work
and the fourth was visible at once. Then run both side by side: deploy, send a copy of real requests to the new address, and
switch the DNS record when the answers match.

## Leaving Azure Container Apps

Check two things first, because they need no move:

- **Cold starts.** `az containerapp update` with `--min-replicas 1` keeps one replica
  ready. With 0.25 vCPU and 0.5 GiB that costs about $4 a month after the free
  allowance, as long as the replica is idle. A smaller image, in a registry in the
  same region, helps as well.
- **Another service in Azure.** App Service runs one website or API on a plan with a
  fixed price and no scale to zero. Azure Kubernetes Service gives you the Kubernetes
  API that Container Apps hides.

Stay if your replicas follow a queue through KEDA, or if the app signs in to other
Azure services with a managed identity. People mostly leave because a request ends
after 240 seconds, and because one app needs a resource group, an environment, a
registry and an identity.

| On Container Apps                 | On the new host                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `targetPort`                      | Most hosts set `PORT`. Read it, and listen on 0.0.0.0                             |
| Image in Azure Container Registry | Give the host a pull token, or build from Git                                     |
| Key Vault references              | Copy the values. References don't work outside Azure                              |
| Managed identity                  | A key or connection string for each Azure service you still call                  |
| KEDA scale rules                  | Only scaling on requests carries over. A queue reader becomes an always-on worker |
| Dapr sidecar                      | Call the service or the broker from your code                                     |
| Container Apps jobs               | Cloud Run jobs, or cron jobs on Render and Railway                                |

## Moving from Cloud Run to Gregale

Gregale can run the image Cloud Run already uses, so your build doesn't change. The first
command checks the image without deploying it:

```bash
gregale deploy check --image us-central1-docker.pkg.dev/my-project/api/server@sha256:<digest>
gregale deploy --name my-api \
  --image us-central1-docker.pkg.dev/my-project/api/server@sha256:<digest> \
  --secrets-file cloudrun.env
rm cloudrun.env
```

[Migrate from Google Cloud Run](/docs/migrate-from-cloud-run) shows how to export the
variables into that file and how to store credentials for a private registry.
[Container compatibility](/docs/container-compatibility) lists what an image needs, and
[Gregale vs Google Cloud Run](/vs/cloud-run) compares the two in depth.

Coming from App Engine?
[App Engine or Cloud Run for a Python app](/articles/app-engine-vs-cloud-run-python) maps
each `app.yaml` setting.

## Sources

Checked against each vendor's own pages on December 25, 2026:
[Google Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout),
[Cloud Run jobs](https://docs.cloud.google.com/run/docs/create-jobs),
[Cloud Run worker pools](https://docs.cloud.google.com/run/docs/deploy-worker-pools),
[Cloud Run bucket mounts](https://docs.cloud.google.com/run/docs/configuring/services/cloud-storage-volume-mounts),
[Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract),
[Google Cloud spend cap budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps),
[Cloud Run traffic migration](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Azure Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/),
[Azure Container Apps ingress](https://learn.microsoft.com/en-us/azure/container-apps/ingress-overview),
[Amazon ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Northflank pricing](https://northflank.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Gregale pricing](/pricing).
Google's [worker pool](https://cloud.google.com/run/pricing) and
[Cloud SQL prices](https://cloud.google.com/sql/pricing) are for Iowa, for a month of 730 hours, after
the free amount.
The hello image ran on Gregale's production servers on December 28, 2026.
