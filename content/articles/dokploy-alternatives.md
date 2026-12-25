**The closest Dokploy alternative on your own server is Coolify: the same idea,
with no paid edition. For less on the server, use Dokku or Kamal. If the server
itself is the problem, you have two ways out: Dokploy now rents you one, from
$19.99 a month, or you can use a platform without servers, such as Gregale (we
make it), Railway, Render, Fly.io or Northflank.** Dokploy is a good tool and is
getting better quickly. Check the list of [recent changes](#check-dokploy-again-first)
before you move, because the thing you miss may be there now.

| What makes you look around                         | Start with                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Single sign-on is only in the Enterprise edition   | [Coolify](#self-hosted-alternatives), where sign-in through Google or another provider is free |
| You don't want to update and secure a server       | [Dokploy Cloud](#what-dokploy-costs) or [a managed platform](#managed-alternatives-no-server)  |
| Builds freeze a small server                       | [Dokploy with a build server](#check-dokploy-again-first), or a managed platform               |
| One server is one point of failure                 | [What high availability covers](#check-dokploy-again-first)                                    |
| You prefer the terminal to a dashboard             | [Dokku or Kamal](#self-hosted-alternatives)                                                    |
| Your apps are quiet, and you pay for a full server | [Gregale](#gregale)                                                                            |
| Many apps that are busy all day                    | [Stay on a server](#when-to-stay-on-dokploy)                                                   |

_Gregale publishes this page. Prices and features come from each vendor's own
pages, checked on December 25, 2026._

## What Dokploy costs

There are now three ways to run it, and older articles mix them up:

| Way to run Dokploy                 | Price                                     | Who has the server                   |
| ---------------------------------- | ----------------------------------------- | ------------------------------------ |
| **Self-hosted**                    | Free                                      | You, and Dokploy runs on it too      |
| **Dokploy Connect**                | From $4.50 a month for each server        | You; Dokploy runs the dashboard      |
| **Dokploy Cloud, server included** | $19.99, $39.99, $79.99 or $159.99 a month | Dokploy creates it in about a minute |

The Cloud sizes go from 1 vCPU, 2 GB of memory and 50 GB of disk to 8 vCPU, 16 GB
and 320 GB. Traffic over the included amount costs $0.03 per GB. A server that you
stop is still billed until you delete it.

Single sign-on, automatic user management, audit logs and limits per app belong to
the Enterprise edition, with a price on request.

## Check Dokploy again first

If you last looked a few months ago, some reasons to leave are gone:

- **Previews are no longer only for GitHub.** Pull request previews still are, but
  you can create a preview from any branch of any Git provider, or from an image
  tag. Each one can have its own empty volumes.
- **High availability is a switch.** With at least two servers in a cluster, an app
  runs in two copies, and a deploy that fails its health check goes back by itself.
  The app can't use volumes. The main server is not covered: when it goes down, so
  does all traffic.
- **Monitoring keeps 30 days** of CPU, memory, disk and network for each server and
  app.
- **Builds can run on another server.** Dokploy says a normal Node.js build takes 1
  to 2 GB of memory and can freeze a small server.
- **AI agents can connect.** There is a built-in MCP server. An assistant that you
  connect works with your own account's rights, so read what it wants to do.

What hasn't changed: on your own server, you install the system updates, watch the
disk and restore the backups. Dokploy can send database backups to S3 storage on a
schedule. Test one restore before you need it.

## Self-hosted alternatives

All of these run on a Linux server that you rent.

| Tool          | Compared with Dokploy                                                             | Price without the server                       |
| ------------- | --------------------------------------------------------------------------------- | ---------------------------------------------- |
| **Coolify**   | Same kind of dashboard. No features behind a license. Several servers over SSH    | Free, or $5 a month for 2 servers in the cloud |
| **Komodo**    | Made for many servers, with a small agent on each one. You bring the Docker setup | Free                                           |
| **CapRover**  | Older and simpler. Also uses Docker Swarm                                         | Free                                           |
| **Dokku**     | No dashboard. One server, and you deploy with `git push`                          | Free                                           |
| **Kamal**     | No dashboard and no server software. It deploys over SSH from your laptop or CI   | Free                                           |
| **Easypanel** | Polished dashboard, closed source                                                 | Free for 3 projects, then from $131.99 a year  |

**Coolify or Dokploy?** Take Coolify if you want every feature without a license, or
a hosted dashboard for several servers: three servers cost $8 a month there, and
$13.50 on Dokploy Connect. Keep Dokploy if you run one app in copies on several
servers, because that is where its Docker Swarm support helps.

Licenses, firewalls and prices per app are compared in more detail in [Coolify
alternatives](/articles/coolify-alternatives).

## Managed alternatives: no server

| Platform       | Lowest paid plan                      | How you pay                                            | Postgres                           | Disk for files |
| -------------- | ------------------------------------- | ------------------------------------------------------ | ---------------------------------- | -------------- |
| **Gregale**    | Gregale Hobby: $10 a month for 5 apps | Memory while the app runs, with 200 GB-RAM-hours in it | One database included              | No             |
| **Railway**    | $5 a month, with $5 of usage          | Memory and CPU that you use                            | From a template, you look after it | Yes            |
| **Render**     | $7 a month for a 512 MB service       | A fixed price per service                              | From $6 a month                    | Yes            |
| **Fly.io**     | $2.19 a month for a 256 MB Machine    | By the second while a Machine runs                     | From $4 a month                    | Yes            |
| **Northflank** | $12 a month for 0.5 vCPU and 1 GB     | By the second                                          | Yes, as an add-on                  | Yes            |

### Gregale

We make this one. You deploy a folder, a Dockerfile or a Git repository, and there
is no server to update. An app pauses about a second after its last request, so
quiet apps use little of the plan. Each pull request gets its own copy of the app,
and new code reaches 1% of visitors first (beta).

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours. It includes one Postgres database that can go back
  to any moment of the last 7 days.
- **Better than Dokploy when:** your apps are idle for most of the day, or nobody on
  the team wants to look after Linux.
- **Watch out for:** it isn't open source and you can't run it yourself. There is no
  lasting local disk, no managed Redis and no Compose file as a unit: each service
  becomes its own app. It has one region, in Canada.

### The others

- **Railway** is the easiest step for a Compose stack with Redis and MySQL, because
  databases are one click and services can have a disk.
- **Render** has the bill that is easiest to predict.
- **Fly.io** has several regions and volumes. You work with a config file and a
  terminal.
- **Northflank** also runs inside your own AWS, Google Cloud or Azure account. That
  is the nearest you get to owning the servers without running them.

## What five small apps cost

Five APIs with 256 MB each, and one small Postgres database.

| Where                     | Quiet: used 3 hours a day    | Busy all day and night   |
| ------------------------- | ---------------------------- | ------------------------ |
| **Dokploy, self-hosted**  | $24 for the server           | $24                      |
| **Dokploy Connect**       | $28.50 with the same server  | $28.50                   |
| **Dokploy Cloud Starter** | $39.99                       | $39.99                   |
| **Fly.io**                | About $6.50                  | $15.23                   |
| **Gregale**               | $10: 116 of 200 GB-RAM-hours | $30 on Pro: 928 of 1,000 |
| **Render**                | $41.30                       | $41.30                   |

The server is a DigitalOcean Droplet with 2 vCPUs and 4 GB, at $24 a month. Other
providers charge less for the same size. The table shows the rule of thumb: **a
server wins when it is busy, and a platform that stops counting wins when it is
quiet.** It leaves out your own time for updates and backups, and on a server that
is often the largest part.

## When to stay on Dokploy

- You run many apps, or a few that are busy all day.
- You depend on Compose files with volumes, or on services that don't speak HTTP.
- Your data must stay on a machine that you control.
- You have someone who does the updates and has tested a restore.

If only the server work bothers you, moving to Dokploy Cloud is a much smaller step
than changing platforms.

## Move one app and compare

1. **Pick an app without files on disk.** In Dokploy, check that it has no volumes.
2. **Copy the environment variables** from the app's Environment tab.
3. **Make a database copy** with `pg_dump --format=custom`, and restore it in the new
   place.
4. **Deploy a test copy** and call the important pages.
5. **Lower the DNS time to 300 seconds** a day before you switch, then change the
   record. Keep the old app for a week.

On Gregale, step 4 is:

```bash
gregale deploy --dry-run                              # what it found, without deploying
gregale deploy --name my-api --secrets-file app.env   # builds from source or your Dockerfile
gregale app health my-api --errors
```

Named volumes need another home first: [move uploads from a Docker volume to object
storage](/docs/migrate-docker-volume-uploads-to-s3).

## What we checked

We read each vendor's pricing page and docs on December 25, 2026, and didn't install
the panels. The cost table is a calculation from list prices. Fly.io's quiet column
assumes that the Machines stop when nobody uses them.

## Related pages

- [Coolify alternatives](/articles/coolify-alternatives)
- [Coolify or Easypanel](/articles/coolify-vs-easypanel)
- [Railway vs Coolify: outgrowing one server](/articles/railway-vs-coolify-outgrowing-one-server)
- [Back up and restore a Docker volume](/articles/docker-volume-backup-restore)

## Sources

[Dokploy pricing](https://dokploy.com/pricing),
[Dokploy editions](https://docs.dokploy.com/docs/core/differences),
[Dokploy managed servers](https://docs.dokploy.com/docs/core/managed-servers),
[Dokploy previews](https://docs.dokploy.com/docs/core/applications/preview-deployments),
[Dokploy high availability](https://docs.dokploy.com/docs/core/applications/high-availability),
[Dokploy monitoring](https://docs.dokploy.com/docs/core/monitoring),
[Dokploy MCP server](https://docs.dokploy.com/docs/core/mcp),
[Coolify pricing](https://coolify.io/pricing),
[Komodo](https://komo.do/docs/intro),
[CapRover](https://caprover.com/),
[Dokku](https://dokku.com/),
[Kamal](https://kamal-deploy.org/),
[Easypanel pricing](https://easypanel.io/pricing),
[Railway pricing](https://railway.com/pricing),
[Render pricing](https://render.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Northflank pricing](https://northflank.com/pricing),
[DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets),
[Gregale pricing](/pricing).
