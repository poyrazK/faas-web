**The best Northflank alternative depends on whether your apps must run in your own
cloud account. If they must, compare Porter and Qovery. If not, a simpler host is
usually enough: Render for a fixed monthly price, Railway for quick projects,
Fly.io for several regions, Google Cloud Run for billing per request, and Gregale for
releases that roll themselves back and apps that stop billing when idle. If you use
Northflank's own-cloud setup, GPUs and database add-ons together, staying is often
the better choice.**

| If you need…                                                         | Start with                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| Your own AWS, Google Cloud or Azure account, billed by app size      | [Porter](#porter)                                       |
| A deploy tool on a Kubernetes cluster you already run                | [Qovery](#qovery)                                       |
| A fixed monthly price per service                                    | [Render](#render)                                       |
| A quick start with several databases                                 | [Railway](#railway)                                     |
| Users on several continents                                          | [Fly.io](#flyio)                                        |
| Billing per request, next to other Google Cloud services             | [Google Cloud Run](#google-cloud-run)                   |
| GPUs that scale to zero                                              | [Koyeb](#koyeb)                                         |
| A low fixed price for one small service                              | [DigitalOcean App Platform](#digitalocean-app-platform) |
| Gradual releases, automatic rollback and idle apps that stop billing | [Gregale](#gregale)                                     |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026; the team prices on January 1, 2027._

## Why teams leave Northflank

- **They don't need Kubernetes.** Northflank runs on it, in its own cloud or in
  yours. Projects, add-ons, pipelines and templates help a platform team. For two
  APIs and a database they are extra things to learn.
- **Compute stays on.** Services are billed by the second while they run.
  [Autoscaling](https://northflank.com/docs/v1/application/scale/autoscale-deployments)
  adds and removes copies between a minimum and a maximum that you set. An API
  that is quiet at night still bills all night.
- **Canary releases move by hand.** You create a strategy, attach it to the service,
  and raise the traffic yourself. Their docs say that rollouts
  "[do not advance automatically](https://northflank.com/docs/v1/application/release/canary-rollouts)".
- **Your own cloud costs extra.** Northflank charges $0.02083 per vCPU-hour for every
  node in your cluster, used or not. Your cloud provider's bill comes on top.
- **The security incident of October 30, 2026.** See the next section.

## If the October 30 incident is your reason

**Rotate your keys first, then decide about the host.** Moving away or deleting the
project doesn't cancel a key that someone already copied.

What Northflank [reported](https://northflank.com/blog/incident-report-october-30-security-incident):
an attacker used an unknown vulnerability in one part of its API, read and decrypted
stored customer secrets, and copied 1.8% of the secret values on the platform.
Northflank fixed the vulnerability the same day and asked every user to treat all
secrets as exposed. It found no evidence of access to customer workloads or their
data. The misuse that customers have reported so far involved AI provider keys.

1. **Make new keys at each provider** (AI, GitHub, payments, email, database) and
   delete the old ones there. Changing the value only in Northflank is not enough.
2. **Read each provider's usage and access log** from October 30 until the day you
   rotated.
3. **Change database passwords,** then restart the apps that use them.
4. **Ask the next host the same questions,** including us: can a stored value be read
   back, is there a log of changes, and how quickly can you replace a key everywhere?

### How we answer those questions

We tried it on Gregale on December 29, 2026, with one key shared by four live apps:

| Question                           | What we saw                                                                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| How long does a key change take?   | One command. The first app used the new key after 2.1 seconds, all four after 4.2                                                       |
| Can a stored value be read back?   | No. The CLI shows names, versions, dates and a hash. But whoever may deploy code to an app can make the app print its keys, on any host |
| Is there a log?                    | Yes. Every set, link and rotation has an entry with the time, the key's name and the account, without the value                         |
| Does the old value stay somewhere? | Yes, for 30 days, so that you can undo a mistake. After a leak, destroy it with one more command                                        |

```bash
gregale secret-group create ai-keys
printf 'AI_API_KEY=%s\n' "$AI_API_KEY" | gregale secret-group set ai-keys --from-stdin
gregale secret-group link ai-keys --app api
gregale secret-group link ai-keys --app worker

# the day you have to change it everywhere
printf 'AI_API_KEY=%s\n' "$NEW_KEY" | gregale secret-group rotate ai-keys --from-stdin --restart
gregale secret-group version purge ai-keys AI_API_KEY --yes
```

Don't leave out `--restart`. Without it, a running app keeps the old key until its next
start, and the command tells you which apps those are. More about this in
[secret groups](/docs/secret-groups).

## Which alternatives run in your own cloud account?

This is the main reason to pick Northflank, and most hosts on this page can't do it.
Four tools can:

| Tool             | Clouds                                              | Its fee, on top of your cloud bill                                   | Limits of the free option                                          |
| ---------------- | --------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Northflank**   | AWS, Google Cloud, Azure, Oracle, CoreWeave, Nebius | $0.02083 per node vCPU-hour, about $15 a month; memory is not billed | 1 cluster up to 12 vCPU and 48 GB; 2 services, 2 jobs, 1 database  |
| **Porter**       | AWS, Google Cloud, Azure                            | $13 per vCPU and $6 per GB of memory a month, for what apps request  | No free plan listed                                                |
| **Qovery**       | AWS, Google Cloud, Azure, Scaleway, or your cluster | Starter $299 a month, billed yearly                                  | 1 cluster you run, 3 users, 1,000 deployment minutes a month       |
| **Encore Cloud** | AWS, Google Cloud                                   | $49 per member, $99 per environment and $2.50 per resource a month   | 2 development environments on Encore's cloud, none in your account |

**An example.** Your cluster has three nodes with 4 vCPU and 16 GB each. Your apps
request 8 vCPU and 16 GB of it. The tool costs, before the cloud bill:

- **Northflank:** about $180 a month for 12 node vCPUs. A cluster of this size also fits
  the free Sandbox, if 2 services, 2 jobs and 1 database are enough.
- **Porter:** $200 a month for the 8 vCPU and 16 GB requested.
- **Qovery:** $299 a month on Starter, whatever the size of the nodes.

Porter's fee follows what your apps request, so it falls when the nodes are mostly
empty. Northflank's fee follows the nodes, so it is better when they are well used.
Qovery's fee stays the same when the cluster grows. Encore is different: it reads the
infrastructure from your code, so the app must be written with Encore's SDK.

Railway, Render, Fly.io, Koyeb, DigitalOcean App Platform and Gregale run your app on
their own infrastructure.

### When to stay on Northflank

Stay if you need two or more of these in one tool: your own cloud account in one of
six providers, GPUs, managed MySQL, MongoDB and Redis next to PostgreSQL, or one of
the 17 regions of its own cloud. Its free Sandbox also stays on and never sleeps,
which most hosts don't offer. If your cluster setup works, a move takes time and may
save little.

## At a glance

| Platform                      | Free option                                                                   | Lowest paid option                                                        | How compute is billed                                                     | Idle apps                                                    |
| ----------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Northflank**, to compare    | Northflank Sandbox: 2 services, 2 jobs and 1 database; needs a payment method | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Keep running and billing                                     |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                   | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | By memory and time, CPU included, only while an instance runs             | Pause about a second after the last request and stop billing |
| **Railway**                   | Railway Free: $5 of usage a month, for small apps that can sleep              | Railway Hobby: $5 a month, including $5 of usage                          | By the second: $10 per GB of memory and $20 per vCPU a month              | Keep running unless you turn on Serverless                   |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle               | Render Starter: $7 a month, 512 MB, always on                             | Monthly price per instance, plus a workspace plan                         | Only free web services spin down                             |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card   | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | By the second while a Machine runs                                        | Machines can stop or suspend and start on the next request   |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month      | No plan: pay per use                                                      | While starting, shutting down or handling a request, rounded up to 100 ms | Scale to zero; minimum instances are billed while idle       |
| **Koyeb**                     | None for new accounts without Pro                                             | Koyeb Pro: $29 a month, $10 of compute included                           | By the second                                                             | Can scale to zero                                            |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                              | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate                          |

### Databases, releases and regions

| Platform                      | Managed databases                                   | A new version takes traffic                                | Regions                       |
| ----------------------------- | --------------------------------------------------- | ---------------------------------------------------------- | ----------------------------- |
| **Northflank**, to compare    | PostgreSQL, MySQL, MongoDB, Redis                   | At once, or by a canary you move by hand                   | 17, or your own cloud account |
| **Gregale**                   | PostgreSQL, on Hobby and above                      | At 1%, 10%, 50%, then 100%, with automatic rollback (beta) | 1: Beauharnois, Canada        |
| **Railway**                   | Templates for PostgreSQL, MySQL, MongoDB and Redis  | All at once, after the health check                        | 4                             |
| **Render**                    | PostgreSQL and a Redis-compatible store             | All at once, when healthy                                  | 5                             |
| **Fly.io**                    | PostgreSQL                                          | Replaces Machines; a canary checks one new Machine first   | 6 from 2027                   |
| **Google Cloud Run**          | Cloud SQL, a separate product                       | You can shift traffic by hand, or with Cloud Deploy        | More than 40                  |
| **Koyeb**                     | PostgreSQL                                          | When the new deployment is healthy                         | 7 on Pro                      |
| **DigitalOcean App Platform** | PostgreSQL and others, or a $7 development database | All at once; you can go back to one of the last ten        | 10                            |

## What the same app costs

One service with 512 MB of memory that never sleeps, for a full month:

| Platform                      | A month                                                               |
| ----------------------------- | --------------------------------------------------------------------- |
| **Fly.io**                    | $3.69 (shared-cpu-1x, 512 MB)                                         |
| **DigitalOcean App Platform** | $5                                                                    |
| **Railway Hobby**             | $5 of memory, plus CPU at $20 per vCPU; the $5 plan includes $5 of it |
| **Northflank**                | $5.40 (0.2 vCPU and 512 MB)                                           |
| **Render**                    | $7                                                                    |
| **Gregale Hobby**             | $18.54: the $10 plan, plus 171 GB-RAM-hours over its allowance        |

Northflank is already a low-cost place for one small service that is busy all day,
so price alone is a weak reason to move. It changes when you have several apps that
are quiet for part of the day. Five such apps, each awake for three hours a day, use
about 232 GB-RAM-hours on Gregale: the $10 plan plus $1.58 over its allowance. On
Northflank the same five cost $27 a month, because they never stop.

### The plan that five people need

Northflank doesn't count people, on any plan. Some tools on this page do, and then the seat costs more
than the server. Five developers with an API, a worker and Postgres, always on:

| Platform          | Who can join                                                              | A month                                           |
| ----------------- | ------------------------------------------------------------------------- | ------------------------------------------------- |
| **Railway**       | Everybody, on Pro                                                         | From $20, with $20 of usage in it                 |
| **Northflank**    | Everybody                                                                 | $23.97: two services at $5.40, Postgres at $13.17 |
| **DigitalOcean**  | Everybody                                                                 | $25                                               |
| **Gregale Pro**   | 50 members                                                                | $30, database awake up to about 10 hours a day    |
| **Render**        | Everybody, on the Pro workspace                                           | $45 and storage                                   |
| **Koyeb**         | 10 users on Pro                                                           | $54.12 before storage                             |
| **Gregale Scale** | 200 members                                                               | $99, database awake day and night                 |
| **Fly.io**        | 3 users on Developer, everybody on Team                                   | $250, with $150 of usage in it                    |
| **Qovery**        | 3 users on Free and Starter, 10 on Growth; people who only look count too | $899 billed yearly, plus your cloud bill          |

Porter's price page lists no charge per person: $13 per vCPU and $6 per GB of memory, next to the bill from
your cloud. If the team needs its own cloud account, Northflank and Porter are the two to compare. If it
doesn't, [the same stack with staging](/articles/team-hosting-cost-api-worker-postgres) shows the rest of the sum.

## The alternatives

### Porter

Runs your apps in your own AWS, Google Cloud or Azure account, from a dashboard that
feels like Heroku. It creates and looks after the Kubernetes cluster. You pay for
what your apps request, so empty space on a node is free of Porter's fee. Preview
environments, jobs and autoscaling are included. If you stop paying, your cluster
keeps running and only the management layer goes away.

- **Better than Northflank when:** you want a simpler dashboard on your own cloud, and
  your apps use only part of the nodes.
- **Watch out for:** Porter's price never includes the cloud bill. Add the nodes, load
  balancer and disks of the cluster before you compare.

### Qovery

Deploys apps, databases, Helm charts and Terraform modules to a cluster in your
account. It can create the cluster or use one you already have. The Free plan works
with one Kubernetes cluster that you run.

- **Better than Northflank when:** you already run Kubernetes and want previews and a
  deploy tool on top, without a new cluster.
- **Watch out for:** the step from Free to Starter is $299 a month, billed yearly.
  Paid plans also count deployment minutes, at $0.16 for each extra one.

### Render

A fixed monthly price per instance, with no meter to watch. A Starter instance is $7 a
month for 512 MB and 0.5 CPU. Managed PostgreSQL, background workers, crons and
preview environments come in the same dashboard.

- **Better than Northflank when:** you want a bill you know in advance and nothing to
  configure around clusters. [Render alternatives](/articles/render-alternatives) covers
  its limits.

### Railway

You connect a repository, add a database from a template, and see both on one canvas.
Usage is billed by the second, like Northflank, and Hobby starts at $5 a month with $5
of usage included.

- **Better than Northflank when:** one or two people build a project quickly and want
  MySQL, MongoDB or Redis next to the app without cluster settings.
- **Watch out for:** four regions, and no option to run in your own cloud account. See
  [Railway alternatives](/articles/railway-alternatives).

### Fly.io

Firecracker microVMs, called Machines, in the six regions that stay after Fly.io
[closes the other 11](/articles/flyio-alternatives#if-your-flyio-region-is-closing) by the
end of March 2027. A shared-cpu-1x Machine is $2.19 a
month with 256 MB while it runs. Machines can stop or suspend when idle, and volumes
keep data on local disks.

- **Better than Northflank when:** your users are on several continents and you want to
  place each Machine yourself.
- **Watch out for:** more is up to you, in `fly.toml` and the command line.

### Google Cloud Run

Runs containers and bills them while they handle requests. An idle service costs
nothing. Databases, queues and networks are separate Google Cloud products that you
connect.

- **Better than Northflank when:** you wanted your own Google Cloud account mainly for
  billing and access rules. Cloud Run already lives in it, with no cluster to run.

### Koyeb

Containers and GPUs that can scale to zero, in 7 regions on Pro. New accounts start on
Pro at $29 a month with $10 of compute included. Koyeb is [joining Mistral
AI](/articles/koyeb-mistral-starter-plan-removed), so ask about its plans before you
depend on it.

- **Better than Northflank when:** you want a GPU that costs nothing between requests,
  without a cluster.

### DigitalOcean App Platform

A fixed monthly rate per service, from $5 a month for 1 shared vCPU and 512 MiB, with a
$7 development database.

- **Better than Northflank when:** your servers and data are already at DigitalOcean and
  you want one bill.

### Gregale

This is our platform. You run `gregale deploy` in a repository or give it an image, and
the app runs in its own Firecracker microVM. There is no cluster, node or pipeline to
set up. Three things are different from Northflank:

- **Releases move by themselves.** Each production release goes to 1%, 10%, 50% and then
  100% of traffic. If 5xx errors rise, it goes back to the old version. You don't create
  a strategy or watch a dashboard. This is in beta.
- **Idle apps stop billing** about a second after the last request, and wake on the next
  one. Every paid plan has a spend cap that is on from the start.
- **Coding agents get limits.** An agent can deploy with its own key, and you decide what
  needs [a person's approval](/articles/ai-agent-production-approval).

Every pull request gets a preview environment on every plan. Managed PostgreSQL and
object storage connect to an app with one command each.

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, people included. Pro covers 25 apps with 1 GB each
  and 1,000 GB-RAM-hours, with a database that can be awake about 10 hours a day. Scale is the plan for
  one that is busy around the clock. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Northflank when:** you have a few APIs that are quiet part of the day, no
  platform team, and want safe releases without building a pipeline.
- **Watch out for:** one region, no GPUs, no local persistent disk, no managed MySQL,
  MongoDB or Redis, and no way to run in your own cloud account. If you need any of
  those, pick another tool from this page.

### We released a bug on purpose

A small API on Gregale got 10 requests a second. We then released a version with a typo that broke
its only useful route. The start page still worked, so every health check was green. We did it twice
on December 29, 2026, and touched nothing after the release:

| How the bug was released                        | Failed requests                      | How it ended                                          |
| ----------------------------------------------- | ------------------------------------ | ----------------------------------------------------- |
| The default: a small share of the traffic first | 65 of about 1,200 in those 2 minutes | Rolled back by itself 2 minutes after the first error |
| To everyone at once, with automatic rollback    | 749, every single request            | Rolled back by itself after 75 seconds                |

The second row is what a release looks like on a host that switches all traffic at once, and that is
the good case. Without an automatic rollback, the errors go on until somebody notices. On Northflank
you can build the first row too, but you raise the traffic share by hand.

The gradual release has a limit you should know: the broken version stayed up longer, because a
small share of the traffic needs more time to prove that something is wrong.

## How to try one before you move

1. **Pick one service without a disk.** Leave the rest on Northflank.
2. **Export its variables and remove the `NF_` ones.** They don't exist on another host.
   Use the new keys if you rotated them.
3. **Deploy the same image.** Northflank builds a normal container image, so you can
   often skip the build step in the test.
4. **Break something on purpose.** Release a version that returns errors, and time how
   long it takes until users get the old one again. [Our own result](#we-released-a-bug-on-purpose)
   is above.
5. **Compare one full week of cost,** with egress and disks. For your own cloud, add the
   provider's bill.
6. **Move the database last.** A dump and restore needs a pause in writes. Keep the old
   database until you have checked the new one.

### Moving a service to Gregale

```bash
# northflank.env: the exported secret group as KEY=VALUE lines, without NF_*
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file northflank.env
rm northflank.env
gregale add postgres --app my-api
```

If you want to run the image that Northflank built, use
`gregale deploy --name my-api --image registry.example.com/team/api@sha256:DIGEST`.
Secrets are encrypted and can't be read back later, so keep your own copy in a password
manager. Volumes don't move: put files in object storage.
[Migrate from Northflank](/docs/migrate-from-northflank) maps every setting, and
[Gregale vs Northflank](/vs/northflank) compares the two in detail.

## Sources

Checked against each vendor's own pages on December 24, 2026:
[Northflank pricing](https://northflank.com/pricing),
[Northflank cloud regions](https://northflank.com/cloud/northflank),
[Northflank autoscaling](https://northflank.com/docs/v1/application/scale/autoscale-deployments),
[Northflank canary rollouts](https://northflank.com/docs/v1/application/release/canary-rollouts),
[Northflank incident report](https://northflank.com/blog/incident-report-october-30-security-incident),
[Porter pricing](https://www.porter.run/pricing),
[Qovery pricing](https://www.qovery.com/pricing),
[Encore pricing](https://encore.dev/pricing),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Railway regions](https://docs.railway.com/deployments/regions),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io regions](https://fly.io/docs/reference/regions/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Koyeb pricing](https://www.koyeb.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Gregale pricing](/pricing).
Costs are for a 720-hour month, except Gregale and the fixed plans, which we took from
their monthly prices.
