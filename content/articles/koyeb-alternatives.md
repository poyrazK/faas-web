**The best Koyeb alternative depends on what you run there. For an API with Postgres at
a lower fixed price, pick Render or DigitalOcean. For the same small virtual machines with
disks, Fly.io. For GPUs or your own cloud account, Northflank. For containers that scale
to zero, Google Cloud Run, or Gregale if you want the database in the same plan. If you
already have a Koyeb organization and it works, nothing forces you to move: Koyeb is
joining Mistral AI, not closing.**

| What you run on Koyeb                                 | Start with                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A small API and Postgres, and $29 a month is too much | [Render](#render), [DigitalOcean App Platform](#digitalocean-app-platform) or [Gregale](#gregale) |
| An API that sleeps most of the day                    | [Gregale](#gregale) or [Google Cloud Run](#google-cloud-run)                                      |
| Services with volumes, or in several regions          | [Fly.io](#flyio)                                                                                  |
| GPU inference                                         | [Northflank](#northflank) or [Google Cloud Run](#google-cloud-run), or stay                       |
| Several databases next to the app                     | [Railway](#railway)                                                                               |
| You don't want to depend on another platform's plans  | [Coolify or Kamal](#coolify-and-kamal-self-hosted) on your own server                             |
| Containers behind Cloudflare Workers                  | [Cloudflare Containers](#cloudflare-containers)                                                   |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 25, 2026._

## Is Koyeb shutting down?

No. On February 17, 2026 Koyeb announced an agreement to join Mistral AI. It says the
platform will keep operating and is expected to become a core component of Mistral
Compute. What changed is who can start:

- **New accounts pay from the first day.** They choose Pro at $29 a month with $10 of
  compute included, Scale at $299, or Enterprise. The Starter plan isn't offered to them.
- **Existing organizations keep their plan,** Starter included.
- **The focus is AI work.** Koyeb names inference, sandboxes and MCP servers as the parts it will
  invest in, and customers on Pro and above as the ones it builds for.

[What changed on Koyeb's plans](/articles/koyeb-mistral-starter-plan-removed) has the
dates and the exact wording.

### When to stay on Koyeb

Stay if you use its GPUs, which start at $0.50 an hour for an RTX 4000 and stop billing at
zero. Stay if you need Tokyo, Singapore, Paris, Frankfurt, Washington or San Francisco
from one account, or if you're on Starter and the free service covers you. Compute itself
is also priced low: 1 GB of memory with half a CPU is $5.36 a month on an eco instance.

## Why teams leave

- **The $29 floor.** One small service uses less than the $10 of included compute, and the
  plan still costs $29.
- **Postgres is a jump.** The free database gets 5 hours of compute a month and sleeps
  after 5 minutes. The next size is $0.04 an hour, which is $29.76 if it stays awake all
  month, plus $0.50 per GB.
- **No spending limit yet.** Koyeb's pricing FAQ says it is working on one.
- **Rollbacks are a button.** Going back to an earlier version is quick, but a person has
  to notice the errors first.

## Questions to ask before you replace Koyeb

1. **Does anything need a GPU or a volume?** That narrows the list fast: DigitalOcean App
   Platform and Gregale have no volumes, and only Northflank and Cloud Run list GPUs here.
2. **How often is it idle?** With sleep turned on, Koyeb bills nothing for an idle
   service. A host with fixed prices turns that into a monthly line for each service.
3. **How fast must it wake?** Koyeb quotes about 200 ms for Light Sleep, in public
   preview, and 1 to 5 seconds for Deep Sleep. Measure the new host with your own image.
4. **Where are your users?** Count the regions you really use. Most small apps use one.
5. **What calls what?** Addresses that end in `.koyeb.internal` stop working, so list them.

## What one API and Postgres cost a new account

One service with 512 MB that runs all month, and the smallest paid Postgres:

| Host                      | How it adds up                                                                     |                       A month |
| ------------------------- | ---------------------------------------------------------------------------------- | ----------------------------: |
| Fly.io                    | Machine at $3.69, Managed Postgres Developer at $4                                 |                         $7.69 |
| DigitalOcean App Platform | Service at $5, development database at $7                                          |                           $12 |
| Render                    | Service at $7, Postgres at $6                                                      |               $13 and storage |
| Gregale                   | Hobby at $10 with Postgres included; $18.54 if the app is awake all month          |                 $10 to $18.54 |
| Railway                   | Hobby at $5 with $5 of usage; 512 MB all month uses that up, then CPU and Postgres |            $5 and the overage |
| Koyeb                     | Pro at $29, which covers the service; Postgres Small is $29.76 if it never sleeps  | $29 to about $59, and storage |

If you only compare the service, Koyeb is one of the lowest here. The plan and the
database make the difference.

## Northflank or Koyeb?

These two get compared a lot because both run containers, databases and GPUs. **Pick
Northflank if** you want jobs, preview environments and databases such as MySQL, MongoDB
and Redis in one place, or if the workload has to run in your own AWS, Google Cloud or
Azure account. It has no monthly plan fee and no charge for members. **Pick Koyeb if** you want
a GPU or a service that goes to zero between requests with almost no setup. Northflank gives
you more settings and asks for more time; Koyeb asks for $29 and less of it.

If you're choosing a standard for several teams, weigh the roadmaps too. Koyeb's now
belongs to Mistral Compute.

## At a glance

| Platform                      | Free option                                                                 | Lowest paid option                                                              | Scale to zero                              | Disks             | GPUs                    |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------ | ----------------- | ----------------------- |
| **Koyeb**                     | One 512 MB service per organization; new accounts need a paid plan          | Koyeb Pro: $29 a month with $10 of compute                                      | Yes, Light or Deep Sleep                   | On Pro            | Yes, from $0.50 an hour |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle             | Render: $7 a month, 512 MB, always on                                           | Free services only                         | Yes               | None listed             |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                         | Machines stop or suspend                   | Yes               | None listed             |
| **Railway**                   | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                                | With the Serverless setting                | Yes               | None listed             |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                                    | Services keep running                      | Yes               | Yes                     |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                            | Yes                                        | Bucket mounts     | Yes                     |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps                                           | Yes, about a second after the last request | No                | None listed             |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                        | No                                         | No                | None listed             |
| **Cloudflare Containers**     | None: needs Workers Paid                                                    | Workers Paid: $5 a month, including 25 GiB-hours of memory and 375 vCPU-minutes | Yes, after a timeout you set               | No                | None listed             |
| **Coolify, Kamal**            | Free and open source on your own server                                     | Coolify Cloud: $5 a month for 2 servers                                         | No: the server keeps running               | The server's disk | If the server has one   |

## The alternatives

### Render

The plain choice for a web service with a database: a fixed price for each, no plan fee on
a Hobby workspace, and workers and cron jobs as their own service types.

- **Better than Koyeb when:** Postgres is awake all day. Render's smallest is $6 a month,
  against $29.76.
- **Watch out for:** paid services never sleep, and traffic past 5 GB a month costs $0.15
  per GB, where Koyeb asks $0.04.

### Fly.io

Koyeb and Fly.io both start your container as a small virtual machine, so the app itself
moves well. You get volumes, private networking and direct control over each Machine.

- **Better than Koyeb when:** you want a disk without a $29 plan, or full control of where
  each copy runs.
- **Watch out for:** by the end of March 2027 Fly.io has six regions. If you're moving to
  gain regions, [read which ones close](/articles/flyio-alternatives#if-your-flyio-region-is-closing).

### Northflank

Runs services, jobs, databases and GPUs on its own cloud or in yours. The Sandbox is
always on and covers up to $20 of resources a month, which is enough to rebuild a small
Koyeb project and compare.

- **Better than Koyeb when:** you need more kinds of database, or your own account.
- **Watch out for:** the Sandbox needs a payment method, and running services bill while
  idle.

### Google Cloud Run

Containers that scale to zero, with a monthly allowance many small APIs never leave, and
NVIDIA L4 and RTX PRO 6000 GPUs.

- **Better than Koyeb when:** you want 40 or more regions, or you already use Google
  Cloud.
- **Watch out for:** there is no database in the box. Cloud SQL is a separate product that
  bills all month.

### Gregale

Also Firecracker microVMs and also scale to zero, but the unit is an app with its
database, not a service with add-ons. An app pauses about a second after its last request
and there is no sleep timer to tune. Our tests restored a parked app from its snapshot in
56 to 83 ms on the server. Each release starts at 1% of traffic, grows to 10%, 50% and
100%, and goes back by itself if 5xx errors rise (in beta). Every pull request gets its own
preview environment, on every plan.

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours, with one managed Postgres database included. Usage past
  the allowance stops at a spend cap you set.
- **Better than Koyeb when:** you run a few small APIs with Postgres and want one bill
  that has a ceiling.
- **Watch out for:** one region, near Montreal. No GPUs and no local disk. If you need
  Tokyo or an H100, this isn't it.

### Railway

Postgres, Redis, MySQL and MongoDB start with a click next to your services, and the
bill follows the memory and CPU they use.

- **Better than Koyeb when:** a project is mostly databases and small services.
- **Watch out for:** a container that stays up is billed all month: about $10 for each GB
  of memory.

### DigitalOcean App Platform

A $5 container and a $7 development database, with 50 GiB of traffic included, on the same
account as DigitalOcean's servers and storage.

- **Better than Koyeb when:** the app is always on and you want the bill to be the same
  each month.
- **Watch out for:** no scale to zero, so ten quiet services are ten times $5.

### Cloudflare Containers

A container that a Cloudflare Worker starts when a request arrives and that sleeps after a
timeout. Memory and disk bill by the size you pick while it runs, CPU by what it uses.

- **Better than Koyeb when:** your traffic already goes through Workers.
- **Watch out for:** you write the Worker in front of it, and the database is elsewhere.

### Coolify and Kamal (self-hosted)

Coolify is an open-source dashboard for apps and databases on servers you rent. Kamal,
from 37signals, deploys Docker containers over SSH with no dashboard at all. Coolify Cloud
runs the dashboard for you at $5 a month for 2 servers.

- **Better than Koyeb when:** you never want to read another "we're joining" post.
- **Watch out for:** updates, backups and broken disks are your job.

## How to move a service off Koyeb

1. **Write down the service's settings:** port, health check path, instance size, regions
   and scaling limits. The service's latest deployment holds them all:
   `koyeb deployment get DEPLOYMENT_ID -o json`
   ([commands](/docs/migrate-from-koyeb#translate-the-service-settings)).
2. **Save the variables.** Secret values don't come back in that output, so collect those
   from wherever you first got them.
3. **Deploy the same image or repository** on the new host, on its test address.
4. **Copy the database** with `pg_dump` into a new one, and count the rows in your biggest
   tables on both sides. For the final copy, stop writes for those minutes.
5. **Replace `.koyeb.internal` addresses** with the new host's private names.
6. **Move DNS,** watch errors for a day, then pause the Koyeb service. Delete it a week
   later.

## Moving from Koyeb to Gregale

The same Dockerfile or repository deploys, and the port comes from `PORT` or from
`hosting.port` in `gregale.yaml`:

```bash
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file koyeb.env   # one KEY=VALUE per line
rm koyeb.env
gregale add postgres --app my-api
```

[Migrate from Koyeb](/docs/migrate-from-koyeb) has the command that exports your variables
into `koyeb.env`, [Container compatibility](/docs/container-compatibility) lists what an
image needs, and [Gregale vs Koyeb](/vs/koyeb) compares the two in detail.

## Sources

Checked against each vendor's own pages on December 25, 2026:
[Koyeb pricing](https://www.koyeb.com/pricing),
[Koyeb is joining Mistral AI](https://www.koyeb.com/blog/koyeb-is-joining-mistral-ai-to-build-the-future-of-ai-infrastructure),
[Koyeb instances](https://www.koyeb.com/docs/reference/instances),
[Koyeb regions](https://www.koyeb.com/docs/reference/regions),
[Koyeb scale to zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero),
[Koyeb databases](https://www.koyeb.com/docs/databases),
[Render pricing](https://render.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Northflank pricing](https://northflank.com/pricing),
[Google Cloud Run pricing](https://cloud.google.com/run/pricing),
[Railway pricing](https://railway.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Cloudflare Containers pricing](https://developers.cloudflare.com/containers/pricing/),
[Coolify pricing](https://coolify.io/pricing),
[Kamal](https://kamal-deploy.org/),
[Gregale pricing](/pricing).
