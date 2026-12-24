**Which DigitalOcean App Platform alternative fits depends on what you're
missing. For a service that needs a disk or more regions, look at Fly.io. For
the same style of platform with a free web service, Render. For paying by use,
Railway or Google Cloud Run. For apps that sleep most of the day with a database
included, Gregale. For several apps on one Droplet you already pay for, Coolify.
If one small service runs all day and $5 a month is fine, stay: few platforms
beat that.**

| What App Platform doesn't give you                     | Start with                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| A disk that survives a deploy                          | [Fly.io](#flyio), [Railway](#railway) or [Render](#render)    |
| A backend that costs nothing while nobody uses it      | [Gregale](#gregale) or [Google Cloud Run](#google-cloud-run)  |
| Autoscaling on CPU below $29 a month per container     | [Google Cloud Run](#google-cloud-run)                         |
| A bigger or highly available standard PostgreSQL       | [Render](#render) or [Heroku](#heroku)                        |
| One app in several regions                             | [Fly.io](#flyio)                                              |
| Cron jobs more often than every 15 minutes             | [Render](#render) or [Gregale](#gregale), from its Hobby plan |
| Running in your own AWS, Google Cloud or Azure account | [Northflank](#northflank)                                     |
| One fixed bill for ten small apps                      | [Coolify on a Droplet](#coolify-on-a-droplet)                 |
| A release that undoes itself when errors rise          | [Gregale](#gregale)                                           |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026._

## The limits people run into

- **Files disappear.** App Platform has
  [no persistent disk](https://docs.digitalocean.com/products/app-platform/details/limits/).
  Whatever the app writes is gone after the next deploy, and a container that
  fills its 4 GiB is replaced. Uploads have to go to Spaces.
- **CPU autoscaling needs a dedicated CPU.** Those containers start at $29 a month.
  Scaling on the number of requests works on shared CPUs too.
- **Standard PostgreSQL is shrinking.** DigitalOcean is
  [changing its database plans](https://docs.digitalocean.com/release-notes/upcoming/dbaas-plan-changes/):
  new standard clusters stop at 4 GiB of memory and can't have standby or
  read-only nodes. As of December 11 this applied to a small group of accounts, and
  it will reach all of them. High availability then means the Advanced Edition,
  from $130 a month. Clusters you already have aren't affected.
- **Idle services still cost money.** Scale to Zero is only in private preview: you ask
  Support for it, it covers
  [web services only](https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/),
  and a sleeping service bills at 10% of its price.
- **There's no free backend.** The free tier is for up to three static sites.
- **Each app lives in one region,** out of 12.
- **Only AMD64 images run.** An image built on an Apple silicon Mac fails unless you
  build it with `--platform linux/amd64`.
- **Cron jobs run every 15 minutes at most.**

### When to stay

Stay if your databases, Spaces buckets and Droplets are already there: the app
reaches them over a private network, and it's all one bill. Stay for the
price as well. A $5 service with 50 GiB of traffic included, or $10 with 1 GiB of
memory, is hard to beat for something that is busy all day. If the disk is your only
problem, moving the files to Spaces is less work than moving the app.

## At a glance

| Platform                      | Free backend                                                | Lowest paid option                    | Disk that survives a deploy | Apps nobody uses                                   |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------- | --------------------------- | -------------------------------------------------- |
| **DigitalOcean App Platform** | No, static sites only                                       | $5 a month for 512 MiB                | No                          | Billed in full; Scale to Zero is by request        |
| **Fly.io**                    | $5 of use a month once you add a card                       | $2.19 a month for 256 MB              | Yes                         | Can stop, and start on the next request            |
| **Render**                    | One 512 MB service that sleeps after 15 minutes             | $7 a month for 512 MB                 | Yes, on paid services       | Billed in full on paid services                    |
| **Railway**                   | $5 of use a month                                           | $5 a month, with $5 of use in it      | Yes                         | Sleep if you turn on Serverless                    |
| **Google Cloud Run**          | 180,000 vCPU-seconds and 2 million requests a month         | Pay per use                           | No                          | Scale to zero                                      |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month | Gregale Hobby: $10 a month for 5 apps | No                          | Pause after about a second, and stop billing       |
| **Heroku**                    | No                                                          | $5 a month, sleeps after 30 minutes   | No                          | Billed in full, except Eco dynos that sleep        |
| **Northflank**                | 2 services, 2 jobs and 1 database                           | $12 a month for 0.5 vCPU and 1 GB     | Yes                         | Billed until you scale them to zero                |
| **Coolify on a Droplet**      | The software is free, the Droplet isn't                     | The price of the Droplet              | Yes                         | Cost nothing extra on a server you already pay for |

## What you'd pay elsewhere

A common setup: one web service with 1 GiB of memory, one worker with 512 MB, and
the smallest regular PostgreSQL plan. All of it runs all month.

| Platform                      | Web service              | Worker |    Database |      Total |
| ----------------------------- | ------------------------ | -----: | ----------: | ---------: |
| **DigitalOcean App Platform** | $10                      |     $5 | $15 (1 GiB) |    **$30** |
| **Fly.io**                    | $6.70                    |  $3.69 | $4 (256 MB) | **$14.39** |
| **Render**                    | $25 (2 GB; no 1 GB size) |     $7 |       $6.30 | **$38.30** |
| **Heroku**                    | $50                      |     $7 |          $5 |    **$62** |

The databases differ in size, so read the last column as a starting point. On
Railway, 1.5 GB of memory in use all month is $15, with CPU, the database and its
volume on top. We left Gregale out on purpose. Hobby stops at 512 MB per
app, and three things that never sleep are the wrong job for it.

Turn it around, and the order changes. Five APIs with 512 MB, each used about three
hours a day, cost $25 on App Platform. On Gregale they need about 232
GB-RAM-hours: $11.58 on the $10 plan, with a database included.

## The alternatives

### Fly.io

The usual choice when you need what App Platform leaves out: volumes, several
regions, private networking between small virtual machines. A machine with
512 MB is $3.69 a month, and it can stop when idle.

- **Better than App Platform when:** the app writes files, or its users are on
  different continents.
- **Watch out for:** a config file and a command line instead of a dashboard, and
  [fewer regions in 2027](https://community.fly.io/t/2027-region-consolidation/29308).
  A volume belongs to one machine, so copies and backups are your job.

### Render

The most familiar move: services, workers, crons, static sites and PostgreSQL,
connected to Git. Free web services exist, and sleep after 15 minutes. Cron jobs take
any cron expression, from $1 a month each. A service can have a disk, which then
limits it to one copy.

- **Better than App Platform when:** you want a disk or a free test service without
  learning anything new.
- **Watch out for:** prices step from $7 for 512 MB to $25 for 2 GB, and a second team
  member means a $25 workspace.

### Railway

Memory and CPU by the second, so an app that needs 700 MB pays for 700 MB.
Volumes, Postgres, MySQL, Redis and MongoDB are one click away.

- **Better than App Platform when:** your services are small or uneven, and you'd
  like the databases beside them.
- **Watch out for:** you run those databases yourself, from a template. There's no
  equal of a managed cluster with a support team behind it.

### Google Cloud Run

Bills while a request is handled and scales from zero to hundreds of copies. It
starts from the same Dockerfile and runs in more than 40 regions. Each month
180,000 vCPU-seconds and 2 million requests are free.

- **Better than App Platform when:** traffic comes in bursts, or you need fast scaling
  on ordinary CPUs.
- **Watch out for:** PostgreSQL is a separate product, Cloud SQL, that runs and bills
  all the time. Workers need worker pools.

### Gregale

We make this one. An app pauses about a second after its last request and wakes
from a memory snapshot, on every plan, so a quiet app uses little of it.
Managed PostgreSQL is part of the Hobby plan, each pull request gets a preview
environment, and a release starts at 1% of traffic and goes back on its own when
5xx errors rise (beta).

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours. Compute is billed by memory and time, CPU
  included, only while an instance runs, up to a hard spend cap you set.
- **Better than App Platform when:** you have several APIs, webhooks or internal tools
  that are used now and then.
- **Watch out for:** the same missing disk as App Platform, one region, and no private
  network to your Droplets. It isn't built for static sites. A service that is busy all
  day costs $18.54 here and $5 on App Platform.

### Heroku

Every kind of add-on, and the same Git workflow. A Basic dyno is $7 a month for 0.5
GB. Managed PostgreSQL starts at $5 and grows a long way.

- **Better than App Platform when:** you depend on an add-on or need larger standard
  databases.
- **Watch out for:** 1 GB of memory costs $50 a month, there's no free plan, and
  Heroku's [December 2026 update](https://www.heroku.com/blog/an-update-on-heroku/)
  limits new Enterprise contracts.

### Northflank

Builds, services, jobs and databases by the second, either in its cloud or on
Kubernetes in your own cloud account.

- **Better than App Platform when:** you like App Platform but need Kubernetes
  underneath, or your own cloud account.
- **Watch out for:** more to set up. If you only want Kubernetes, compare
  [App Platform or DOKS](/articles/digitalocean-app-platform-vs-kubernetes) first.

### Coolify on a Droplet

An open-source dashboard that gives a Droplet Git deploys, certificates and
databases. You keep DigitalOcean, and pay for one server instead of each service.
Coolify itself is free to run; its hosted dashboard is $5 a month for 2 servers.

- **Better than App Platform when:** you have many small apps and somebody who
  doesn't mind updates and backups.
- **Watch out for:** when the Droplet is down, everything on it is. The
  [Coolify alternatives](/articles/coolify-alternatives) page covers similar tools.

Koyeb, a common suggestion in older lists, now asks new accounts for its
$29 Pro plan; see [what changed](/articles/koyeb-mistral-starter-plan-removed).

## What to check before you move

Your app spec is the list of what you use. Export it first:

```sh
doctl apps list
doctl apps spec get APP_ID > app.yaml
```

| In your app spec                          | What to look for on the new platform                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------- |
| `envs` with `type: SECRET`                | The export has them encrypted. Collect the real values before you delete anything |
| `${db.DATABASE_URL}` and other references | These only work on App Platform. Replace them with real addresses                 |
| `jobs` with `PRE_DEPLOY`                  | A release command, or database migrations won't run                               |
| `jobs` with `SCHEDULED`                   | A cron feature, and its time zone                                                 |
| `workers`                                 | A service type without HTTP. Some platforms stop anything that gets no requests   |
| `ingress` rules, such as `/api`           | Path routing across services. Many platforms give each service its own domain     |
| `static_sites`                            | Leave them where they are; they're free                                           |
| A `dev` database                          | Copy it with `pg_dump` and `pg_restore`                                           |

Then deploy to the new platform, test it on its own address, and move the domain last.
A managed database can stay on DigitalOcean while the app moves: add the new
platform's outbound address to its trusted sources, and expect every query to
take longer.

### Moving to Gregale

Gregale builds the same repository or Dockerfile and sets `PORT`.
[Migrate from DigitalOcean App Platform](/docs/migrate-from-digitalocean) maps every
field of the app spec, and [Gregale vs DigitalOcean](/vs/digitalocean) compares the two
directly.

```bash
gregale deploy check
gregale deploy
```

## Sources

Checked against each vendor's own pages on December 24, 2026:
[App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[App Platform limits](https://docs.digitalocean.com/products/app-platform/details/limits/),
[App Platform availability](https://docs.digitalocean.com/products/app-platform/details/availability/),
[Scale to Zero](https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/),
[App Platform jobs](https://docs.digitalocean.com/products/app-platform/how-to/manage-jobs/),
[DigitalOcean PostgreSQL pricing](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/)
and [plan changes](https://docs.digitalocean.com/release-notes/upcoming/dbaas-plan-changes/),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Heroku pricing](https://www.heroku.com/pricing/),
[Northflank pricing](https://northflank.com/pricing),
[Coolify pricing](https://coolify.io/pricing),
[Koyeb pricing](https://www.koyeb.com/pricing),
[Gregale pricing](/pricing).
