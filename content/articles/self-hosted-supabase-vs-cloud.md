**Self-hosting Supabase makes sense when you must control where the data
runs, or when you need a large server and have someone to operate it. It
doesn't save money on a small project: a 4 GB server with daily backups costs
$374.40 a year at our example prices, against $360 for Supabase Pro with 2 GB
of dedicated database compute. You also take over updates, backups,
monitoring and recovery, and you give up branching, point-in-time recovery
from the dashboard, and multiple projects in one Studio.**

| Task                             | Supabase Cloud, Pro          | Self-hosted                                      |
| -------------------------------- | ---------------------------- | ------------------------------------------------ |
| Server, operating system, TLS    | Supabase                     | You                                              |
| Updates to the Supabase services | Supabase                     | You: a tagged release, read the notes, run, test |
| Postgres major upgrades          | Started by you, run by them  | You                                              |
| Database backups                 | Daily, kept 7 days           | You: schedule, off-site copy, retention          |
| Point-in-time recovery           | $100 a month add-on          | You: WAL archiving and restore practice          |
| Uploaded files                   | Not in database backups      | Not in database backups; copy them separately    |
| Monitoring and alerts            | Dashboard and reports        | You                                              |
| Preview branches                 | Included, billed by the hour | Not available                                    |
| Several projects                 | One organization             | One full stack per project                       |
| Support                          | Email support                | Community                                        |

## What we compared

We read Supabase's self-hosting guide and pricing on 22 December 2026 and
priced one year of both options with DigitalOcean servers as the example. We
didn't run the Docker stack for this article. The hours below are
assumptions, shown so that you can change them.

## Why small projects don't save money

Supabase asks for at least 4 GB of memory, 2 CPU cores and 40 GB of SSD, and
recommends 8 GB, 4 cores and 80 GB. About a dozen services share that
machine with your database, so an 8 GB server isn't the same as an 8 GB
managed database.

| One year                            | Self-hosted server, daily backups | Supabase Pro |
| ----------------------------------- | --------------------------------- | ------------ |
| Small: 4 GB server / Small compute  | $374.40                           | $360         |
| Larger: 8 GB server / Large compute | $748.80                           | $1,500       |
| Difference on the larger one        |                                   | $751.20      |

The server prices are DigitalOcean's $24 and $48 Droplets plus 30% for daily
backups. Those are copies of the whole disk, so add off-site database dumps
and file copies.

### One year of operating it

- **Setup:** 16 hours for the server, domain, TLS, SMTP, secrets and first
  restore test.
- **Updates:** 1.5 hours a month, 18 a year.
- **Restore drills:** 2 hours a quarter, 8 a year.
- **Incidents:** 8 hours a year. This one varies most.

That is 50 hours. On the larger setup the $751.20 saved pays $15 for each of
those hours. If your time costs more than that, self-hosting is the more
expensive option, and you'd choose it for control instead.

### Several projects tip it further

Ten small projects on Supabase Pro cost $115 a month: the plan, plus Micro
compute for each, minus the credit. Self-hosted Studio manages one project,
so ten projects mean ten stacks to update.

## Why recovery is the real cost

A managed service hides one question: who restores the database, from what,
and how long does it take? On your own server the answer has to exist before
launch:

1. Archive Postgres WAL and a base backup to storage outside the server's
   provider or region.
2. Copy uploaded files on their own schedule. A database backup holds only
   their metadata.
3. Store the JWT secret, API keys and `.env` file in a password manager.
   Without the old JWT secret every session and API key stops working.
4. Restore everything to a new server once a quarter, and record the time.

## What you give up

Supabase's guide lists features that exist only on its platform: branching,
advanced metrics, managed backups and point-in-time recovery, analytics and
vector buckets, ETL, and the management API. Tools that call the management
API, including some Terraform setups, need another approach.

## Which to pick

- **Self-host** when a contract or law requires your own infrastructure, when
  you run on premises, or when you already operate Postgres and Docker for
  other systems.
- **Stay on Cloud** when Supabase was chosen to avoid that work, when pull
  request previews matter, or when nobody is on call.
- **Consider plain Postgres** if you use only the database. Running a dozen
  services to get one is hard to justify.

## Verify it

Before deciding, install the current release on a test server, restore last
night's production dump into it, and sign in with an existing account. Time
it from the first command. That number is your recovery time, and it belongs
in the decision.

## On Gregale

Gregale (we run it) isn't a host for the self-hosted Supabase stack: that
stack needs persistent volumes, which Gregale doesn't offer. If you're
leaving to reduce the number of services, `gregale data-api move supabase`
copies a project's tables, policies and rows into a [Data
API](/docs/data-api) on managed Postgres, and lists what needs a manual step.
The Data API is in beta, and the platform runs in one region, so it doesn't
solve a data-location requirement elsewhere.

Related: [deploying a Docker Compose app to production](/articles/deploy-docker-compose-app-to-production),
[when a team needs Supabase beyond Postgres](/articles/supabase-vs-postgres) and
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared).

Sources: Supabase [self-hosting](https://supabase.com/docs/guides/self-hosting),
[Docker setup](https://supabase.com/docs/guides/self-hosting/docker),
[backups](https://supabase.com/docs/guides/platform/backups) and
[pricing](https://supabase.com/pricing); [Droplet
pricing](https://www.digitalocean.com/pricing/droplets).
