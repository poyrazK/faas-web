**Kamal gives a Rails team zero-downtime deploys and a quick rollback on its own
servers, for the price of the server. What it doesn't do is look after that
server. System updates, database backups, disk space and alerts stay with you.
Choose it if someone on the team will do that work every month. If nobody will, a
managed host costs less in the end.**

| Task                               | With Kamal                       | With a managed host   |
| ---------------------------------- | -------------------------------- | --------------------- |
| Build and ship a new version       | `kamal deploy`                   | Push or one command   |
| Switch traffic without a gap       | Kamal's proxy                    | Included              |
| HTTPS certificate                  | Automatic, for one server        | Included              |
| Go back to the last version        | `kamal rollback VERSION`         | Included              |
| Sidekiq or another worker          | A second role on the same server | A second paid service |
| System updates and reboots         | You                              | Included              |
| Database backups and restore tests | You                              | Usually included      |
| Alerts when it's down              | You                              | Often included        |

## What we compared

On 22 December 2026 we wrote a configuration for a Rails app with Sidekiq and
Redis and checked it with `kamal config` in Kamal 2.13.0, which accepted it. The
rest comes from Kamal's documentation. We did not deploy to a real server, and we
did not time a rollback. The steps below tell you how to time your own.

## The configuration

```yaml
# config/deploy.yml
service: shop
image: acme/shop

servers:
  web:
    - 203.0.113.10
  job:
    hosts:
      - 203.0.113.10
    cmd: bundle exec sidekiq

proxy:
  ssl: true
  host: shop.example.com
  healthcheck:
    path: /up

registry:
  server: ghcr.io
  username: acme
  password:
    - KAMAL_REGISTRY_PASSWORD

builder:
  arch: amd64

env:
  clear:
    REDIS_URL: redis://shop-redis:6379/0
  secret:
    - RAILS_MASTER_KEY
    - DATABASE_URL

accessories:
  redis:
    image: redis:8.4
    host: 203.0.113.10
    cmd: redis-server --appendonly yes --maxmemory-policy noeviction
    directories:
      - data:/data
```

You need a server you can reach over SSH, a registry for the image, a DNS name
that points to the server, and Docker on your own machine. Rails already creates
the Dockerfile and the `/up` route.

The first time, run `kamal setup`. It installs Docker on the server, builds the
image, pushes it and starts everything. After that, `kamal deploy` is enough.

## What happens in a deploy, and in a rollback

### Deploy

Kamal starts a new container next to the old one, named after your Git commit. The
proxy asks `/up` once a second. When it gets a 200, traffic moves to the new
container and the old one stops. If `/up` never answers, the old version keeps
serving.

For a moment both versions run at once. So the server needs memory for two copies
of the web process, and a migration must not break the old code.

### Rollback

```bash
kamal app containers -q      # shows the versions still on the server
kamal rollback GIT_SHA
```

The image is already on the server, so nothing is downloaded. It brings back the
code and not the data: a migration that ran stays as it is.

Old versions don't stay forever. One page of the docs says that Kamal keeps the
last five containers, another says that it removes them after three days. Look at
the list before you count on a version.

### Accessories are not part of a deploy

Redis, or Postgres if you run it this way, isn't touched by `kamal deploy`. That
protects it, but a new Redis version is a manual step with a short stop. Its data
sits in one folder on one disk. If the server is lost, so is the folder, unless
you copy it somewhere else.

## The work that stays with you

Kamal connects as `root` by default. Plan for these from the first day:

1. **Updates.** Turn on automatic security updates and choose a time for reboots.
   With one server, a reboot is downtime.
2. **Firewall.** Leave open only 22, 80 and 443, and limit 22 if you can. Check
   from outside that Redis and Postgres don't answer.
3. **Backups.** Use a managed database, or dump yours every day to another
   provider and restore it once a month.
4. **Disk.** Images and logs fill it. Set an alert at 80%.
5. **Alerts.** Have a service outside the server request `/up` every minute.
6. **Access.** More than one person needs the SSH key and the secrets.

If each of these takes you 15 minutes a month, that is an hour and a half. Compare
it with the price difference to a managed host.

## What it costs

A DigitalOcean Droplet with 2 GB of memory is $12 a month and one with 4 GB and two
CPUs $24. Rails, Sidekiq and Redis fit in the first if traffic is small. Leave
room for the second web container during a deploy. Container storage in GitHub's
registry is free at the moment. Add backups and a second server if you can't
accept downtime, plus a load balancer, because Kamal's own certificate handling
covers one server.

## Which to pick

- **Kamal:** steady traffic, several apps on one server, always-on Sidekiq, and
  someone who likes to run Linux.
- **A managed host:** nobody on call, or an app whose downtime costs more than
  the server does.
- **Both:** app servers with Kamal and the database with a managed provider. For
  many teams that removes the riskiest task on the list.

## Verify it

Before launch, deploy a version with a visible change. Then run
`time kamal rollback GIT_SHA` while a second terminal requests the site once a
second. Write down the time and count the failed requests. Next, reboot the server
and check that everything comes back without your help.

## On Gregale

Gregale (we run it) is on the managed side: it builds your Rails Dockerfile, runs
migrations as a release step, keeps earlier versions for a rollback and includes a
Postgres database, from $10 a month. It pauses idle apps, so it doesn't suit
Sidekiq or Solid Queue, which must run all the time. For Rails with steady
background jobs, Kamal is the better choice of the two.

Related: [deploy Rails with Postgres](/articles/deploy-rails-postgres), [Solid
Queue vs Sidekiq](/articles/solid-queue-vs-sidekiq) and [Coolify
alternatives](/articles/coolify-alternatives).

Sources: Kamal on [installation](https://kamal-deploy.org/docs/installation/),
[the proxy](https://kamal-deploy.org/docs/configuration/proxy/),
[rollback](https://kamal-deploy.org/docs/commands/rollback/),
[pruning](https://kamal-deploy.org/docs/commands/prune/) and
[accessories](https://kamal-deploy.org/docs/configuration/accessories/); [Droplet
prices](https://www.digitalocean.com/pricing/droplets); [GitHub
Packages](https://docs.github.com/en/billing/concepts/product-billing/github-packages).
Checked 22 December 2026.
