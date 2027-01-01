**Koyeb is joining Mistral AI, and new users can no longer sign up for the
Starter plan.** On February 17, 2026, Koyeb announced a definitive agreement to
join Mistral AI and said new users would only be able to sign up for Pro, Scale
or Enterprise. Its [pricing page](https://www.koyeb.com/pricing) now starts at
Pro, $29 a month plus compute. Organizations already on Starter keep it, and
Koyeb expects the platform to become a core component of Mistral Compute.

| You are                                            | What to do                                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| On Koyeb Starter today                             | Nothing. There's no deadline. [Keep a way out](#already-on-starter-four-things-to-do-now)                                                   |
| New to Koyeb, with a small app                     | [Compare the $29 entry price](#what-a-small-app-costs-a-new-koyeb-user) with the alternatives                                               |
| On Pro, but only using it because Starter was gone | Ask Koyeb whether you can switch; its [docs disagree](#can-you-still-get-the-starter-plan)                                                  |
| Using Koyeb for GPUs or sandboxes                  | [Stay](#who-should-stay-on-koyeb). That's the part Koyeb is investing in                                                                    |
| Leaving                                            | [Move one service](#move-a-koyeb-service-to-gregale) with a dry run first, or [compare hosts](#what-one-api-and-postgres-cost-on-each-host) |

_Gregale publishes this page and competes with Koyeb. We checked every Koyeb
statement on Koyeb's own pages on December 25, 2026._

## What changed

- **February 17, 2026:** Koyeb [announced](https://www.koyeb.com/blog/koyeb-is-joining-mistral-ai-to-build-the-future-of-ai-infrastructure)
  a definitive agreement to join Mistral AI. The post says completion is
  subject to closing conditions, and neither Koyeb's blog nor its
  [changelog](https://www.koyeb.com/changelog) has announced a closing since.
- **New users need a paid plan.** Signing up requires a valid payment method
  and a subscription to Pro, Scale or Enterprise. The pricing page lists Pro
  at $29 a month with $10 of compute included, Scale at $299 with $100
  included, and Enterprise from $1,000. It lists no Starter plan.
- **Existing organizations keep their plan.** The announcement says an
  organization already on a plan sees "nothing will change for you". Koyeb
  keeps billing directly, needs no Mistral account, and says no data moves to
  Mistral for now.
- **The product is narrowing.** Koyeb says it will focus on customers on Pro
  and above and will double down on inference, sandboxes and serverless MCP
  servers as it becomes part of Mistral Compute.
- **Little has been announced since.** On December 25, 2026, Koyeb's latest blog
  post was still the February 17 announcement, and its latest changelog entry was
  dated February 27, 2026.

## Can you still get the Starter plan?

Koyeb's own pages give two answers. The announcement says the Starter plan "will
soon be removed" and new users need Pro, Scale or Enterprise, and the pricing page
doesn't list Starter. But the [pricing FAQ](https://www.koyeb.com/docs/faqs/pricing),
updated in May 2026, still says a Pro or Scale customer can switch to Starter in
**Usage and billing**.

We didn't open a new account to test which one is true. Ask in Koyeb's community
forum or in-app chat before you count on it, because signing up isn't free. Koyeb
places a $29 hold on your card to check it, and then charges Pro for the rest of the
month.

## Already on Starter? Four things to do now

Koyeb says nothing changes for you, and it hasn't announced an end date. A plan
that new customers can't buy can still end later, so prepare while there's no
pressure:

1. **Write down what you run.** `koyeb service list` names your services, and
   `koyeb deployment get DEPLOYMENT_ID -o json` prints a deployment's image or
   repository, instance type, port and variables.
2. **Keep your own copy of the data.** Dump the database with `pg_dump` on a
   schedule, to storage outside Koyeb.
3. **Keep a `Dockerfile` or `Procfile` in the repository.** Then any other host can
   build the same app without Koyeb's settings.
4. **Don't delete the organization.** A new one would start on a paid plan.
   Changing plans may also be one-way, so ask before you try Pro for a month.

Watch Koyeb's changelog and blog for the closing of the Mistral deal. That's when
terms are most likely to change.

## What a small app costs a new Koyeb user

| Item                    | Koyeb, new organization                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Plan                    | Pro, $29 a month, with $10 of compute included                                                                                           |
| One web service, 512 MB | eco-micro (0.25 vCPU) $2.68 a month or micro (0.5 vCPU) $5.36 a month, billed by the second                                              |
| Free Instance           | One per organization: 512 MB, 0.1 vCPU, Frankfurt or Washington, D.C., sleeps after an hour without traffic, not meant for production    |
| PostgreSQL              | Free type: 5 hours of compute a month and 1 GB. Small: $0.04 an hour while it runs, $29.76 a month if it never sleeps, plus $0.50 per GB |
| Spending limit          | None yet: the pricing FAQ says Koyeb is working on one                                                                                   |

So the entry price for a new Koyeb user is $29 a month before anything runs,
and a database that answers queries through the day costs extra once it
outgrows 5 hours of compute a month.

On Gregale, Hobby is $10 a month for 5 apps with 512 MB each, 200
GB-RAM-hours, and one managed PostgreSQL database with 1 GiB of storage and 25
CU-hours of compute a month. The database stops its compute after 2 minutes
idle. Every paid plan has a hard spend cap, so usage past the allowance stops
at a limit you set instead of growing the bill.

## Other hosts for a small app

| Host        | What a small always-on or sleeping app looks like there                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| **Render**  | A fixed monthly price per service; [Render alternatives](/articles/render-alternatives) lists the plans |
| **Railway** | A monthly minimum plus usage; [Railway pricing](/vs/railway) compares it with Gregale                   |
| **Fly.io**  | Machines billed per second, in many regions; [Gregale vs Fly.io](/vs/fly)                               |
| **Gregale** | $10 a month for 5 apps that sleep when idle, with Postgres included, in one region                      |

GPUs and volumes narrow the list fast: DigitalOcean App Platform and Gregale have no volumes,
and only Northflank and Google Cloud Run also list GPUs.

## What one API and Postgres cost on each host

One service with 512 MB that runs all month, and the smallest paid Postgres:

| Host                      | How it adds up                                                                                                      |                       A month |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------: |
| Fly.io                    | Machine at $3.69, Managed Postgres Developer at $4                                                                  |                         $7.69 |
| DigitalOcean App Platform | Service at $5, development database at $7                                                                           |                           $12 |
| Render                    | Service at $7, Postgres at $6                                                                                       |               $13 and storage |
| Gregale                   | Hobby at $10 with Postgres awake about 3 hours a day, Pro at $30 for about 10 hours, Scale at $99 for day and night |               $10, $30 or $99 |
| Railway                   | Hobby at $5 with $5 of usage, which 512 MB all month uses up                                                        |            $5 and the overage |
| Koyeb                     | Pro at $29, which covers the service; Postgres Small is $29.76 if it never sleeps                                   | $29 to about $59, and storage |

Koyeb's compute is one of the lowest here: 1 GB of memory with half a CPU is $5.36 a month on an
eco instance. The plan fee and the database make the difference.

**For a team, compare the plans and not the machines.** Koyeb Pro holds 10 users. Five people with an API, a worker
and a Small Postgres that never sleeps pay $54.12 a month there, before storage. The same setup is $45 on
Render, where a second person needs the $25 workspace, and from $20 on Railway Pro. Fly.io goes the other
way: its plan without a fee holds 3 users, and the next one is $250 a month with $150 of usage in it. Gregale Pro
is $30 for up to 50 people, as long as the database rests for part of the day.

### Northflank or Koyeb?

Both run containers, databases and GPUs. Northflank fits if you want jobs, preview environments
and MySQL, MongoDB or Redis in one place, or if the work has to run in your own AWS, Google Cloud
or Azure account. It has no monthly plan fee. Koyeb fits if you want a GPU or a service that goes
to zero with almost no setup, and $29 a month is fine.

## How to move a service off Koyeb

1. **Write down its settings:** port, health check path, instance size, regions and scaling. The
   latest deployment holds them all: `koyeb deployment get DEPLOYMENT_ID -o json`.
2. **Collect the secret values** from where you first got them. They aren't in that output.
3. **Deploy the same image or repository** on the new host, on its test address.
4. **Copy the database** with `pg_dump`, and compare the row counts of your biggest tables. Stop
   writes for the final copy.
5. **Replace `.koyeb.internal` addresses** with the new host's private names.
6. **Move DNS** and watch errors for a day. Pause the Koyeb service, and delete it a week later.

[Migrate from Koyeb](/docs/migrate-from-koyeb) has the commands for Gregale.

## Who should stay on Koyeb

- **You have an organization on Starter.** It keeps working, and Koyeb has
  not announced an end date for it.
- **You run GPUs.** Koyeb sells serverless GPUs from RTX 4000 to B200;
  Gregale has none.
- **You need several regions or volumes.** Koyeb Pro covers 7 regions and
  NVMe volumes with snapshots. Gregale runs in one region today and has no
  persistent volumes; state goes in [managed PostgreSQL](/docs/postgres) or
  [object storage](/docs/object-storage).
- **You build on Koyeb Sandboxes.** That is the part of the product Koyeb
  says it is investing in.

## Move a Koyeb service to Gregale

Koyeb builds from Git with buildpacks or a `Dockerfile`, sets `PORT`, and
reads configuration from environment variables. Gregale's source builds detect
Node, Python and Go, read a `Procfile`, and build a `Dockerfile` as is, so a
typical Koyeb service moves without code changes. The [Koyeb migration guide](/docs/migrate-from-koyeb)
maps the rest: health checks, workers, the private network and domains.

The test used Koyeb's own [example-fastapi](https://github.com/koyeb/example-fastapi)
repository, unchanged: a `Procfile` that starts Uvicorn on `${PORT:-8000}`, a
`.python-version` of 3.12 and a `requirements.txt`. From the repository:

```bash
gregale deploy --dry-run --name koyeb-move-demo
```

The dry run reported:

```
inferred runtime: app · python · 3.12
inferred start: uvicorn main:app --port ${PORT:-8000} --host 0.0.0.0
```

Export the service's variables from Koyeb into `koyeb.env`, one `KEY=VALUE`
per line, without the `KOYEB_*` variables Koyeb injects ([the migration guide has the
command](/docs/migrate-from-koyeb#copy-the-configuration)), then deploy:

```bash
gregale deploy --name koyeb-move-demo --secrets-file koyeb.env
rm koyeb.env
gregale app koyeb-move-demo --no-require-authn
```

The last command makes the URL public; on Hobby and above an app otherwise
needs a Gregale API key.

**Verified on Gregale, December 5, 2026.** The image built in 36.4 seconds and
the deploy command returned after 58 seconds with the profile
`fastapi 3.12 (port 8000)`. Both variables from `koyeb.env` were delivered as
secrets. `/` returned `{"Hello":"World"}` and `/items/42?q=koyeb` returned
`{"item_id":42,"q":"koyeb"}`. With the idle timeout set to 60 seconds
(`gregale app koyeb-move-demo --idle 60`), a request two minutes after the
last one woke the app from its snapshot (`x-faas-wake: restored`). Measured
from a laptop across the Atlantic, its first byte arrived after 0.59 seconds
in one run and 0.80 seconds in another, against 0.48 to 0.49 seconds while the
app was running. About a third of a second of each was TCP and TLS setup.

## Move the database

Koyeb's databases are PostgreSQL 14 to 17 on port 5432, with a connection
string under Connection Details. Two ways to handle them:

- **Keep the Koyeb database for a while.** A Gregale app connects out on ports
  80 and 443. Pro and Scale apps can open 5432 with
  `gregale app egress-ports add 5432`; on Free and Hobby, plan to move the
  database with the app.
- **Move it with the app.** Add a database and a migration login:

  ```bash
  gregale add postgres --app koyeb-move-demo
  gregale postgres attach koyeb-move-demo-postgres koyeb-move-demo --access migration --env MIGRATION_DATABASE_URL
  ```

  The second command returns before the login is ready, so wait until
  `gregale postgres bindings list koyeb-move-demo-postgres` shows it as `ready`. Then take a dump from your machine with
  `pg_dump -Fc --no-owner --no-acl -f koyeb.dump "$KOYEB_DATABASE_URL"`, put
  it at an HTTPS URL that expires, and restore it in a release command with
  `pg_restore --no-owner --no-acl -d "$MIGRATION_DATABASE_URL"`. The release
  command runs in your app's image, so that image needs the PostgreSQL client
  tools; a [small import app](/docs/postgres-import) does the same without
  touching your image. Gregale restored a 241 MB PostgreSQL 15 database into PostgreSQL 18.7
  this way on December 4, 2026: the download took 3 seconds, the restore 8
  seconds, and the row checksums matched. That run used a database from
  another host, not a Koyeb one.

## Pricing

`gregale deploy --dry-run` shows what Gregale detects before anything is
uploaded. A team takes Pro: $30 a month for 25 apps with 1 GB each, 1,000 GB-RAM-hours and 50 people, with
a database that can be awake about 10 hours a day. Hobby costs $10 a month for 5 apps with 512 MB each
and 200 GB-RAM-hours, and includes one managed PostgreSQL database. Gregale Free covers 1 app with 256 MB
and 20 GB-RAM-hours a month. Compute is billed only while an
instance runs. See [Gregale pricing](/pricing) and [Gregale vs Koyeb](/vs/koyeb).

## Sources

Checked on Koyeb's own pages on December 25, 2026, and the team plans of every host on January 1, 2027:
[Koyeb is joining Mistral AI](https://www.koyeb.com/blog/koyeb-is-joining-mistral-ai-to-build-the-future-of-ai-infrastructure),
[Koyeb pricing](https://www.koyeb.com/pricing),
[Koyeb pricing FAQ](https://www.koyeb.com/docs/faqs/pricing),
[Koyeb Instances](https://www.koyeb.com/docs/reference/instances),
[Koyeb databases](https://www.koyeb.com/docs/databases),
[Koyeb changelog](https://www.koyeb.com/changelog),
[Koyeb blog](https://www.koyeb.com/blog).
