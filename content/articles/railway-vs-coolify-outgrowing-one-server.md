**On Coolify, growing past one server means running the same app on
several standalone servers behind a load balancer you add yourself.
Coolify's multi-server deployments don't support Compose apps or apps with
persistent storage, and its Docker Swarm support is deprecated. On Railway,
a service scales up on its own to the plan's limit and out by setting
replicas, but a service with a volume can't have replicas. Either way, the
database and uploaded files have to leave the app first.**

| Step past one server        | Coolify                                                     | Railway                                             |
| --------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| Bigger machine              | Resize the server at your provider                          | Automatic, up to the plan's limit per service       |
| More copies of the app      | Multi-server deployment: one instance per attached server   | Replicas: up to 6 on Hobby, 42 on Pro               |
| Traffic across copies       | A load balancer you add, such as Hetzner's at €7.49 a month | Built in; requests spread at random across replicas |
| Compose app                 | Not supported on the Servers page                           | Each service scales on its own                      |
| App with persistent storage | Coolify won't add another server                            | No replicas for a service with a volume             |
| Pull request previews       | Deployed to the primary server only                         | Temporary PR environments                           |

## What moves before you add a server

Coolify's [multi-server
guide](https://coolify.io/docs/knowledge-base/server/multiple-servers)
lists the preparation, checked 20 December 2026:

1. **State out of the containers.** Databases, sessions, queues, caches
   and uploaded files go to shared or external services.
2. **One registry.** Additional servers pull the image the primary server
   built, so every server needs access to the same registry.
3. **Same CPU architecture** on every server, AMD64 or ARM64.
4. **Same proxy type,** Traefik or Caddy, because Coolify reuses the
   primary server's proxy labels.
5. **A load balancer.** Attaching servers gives you more instances, not
   traffic distribution.

The same list applies to Railway replicas, except for the registry and
proxy: a replica can't share a volume, so the files and the database
already have to live in their own services.

## What it costs at two sizes

Checked 20 December 2026, against Hetzner's [Regular Performance
servers](https://www.hetzner.com/cloud/regular-performance/) and [load
balancers](https://www.hetzner.com/cloud/load-balancer/), [Coolify
Cloud](https://coolify.io/pricing/) and Railway's
[plans](https://docs.railway.com/reference/pricing/plans). Hetzner prices
exclude VAT and start from these figures.

| Stage                                | Coolify on Hetzner                                                                | Railway Pro, billed on use                                             |
| ------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| One server: app and Postgres         | CPX22, 2 vCPU and 4 GB, €16.99; Coolify Cloud $5 or self-hosted free              | App 1 GB and 0.5 vCPU, Postgres 2 GB and 0.5 vCPU, 20 GB volume: $53   |
| Two app servers, database on its own | 2 × CPX22 €33.98, CPX32 for Postgres €30.49, LB11 €7.49: €71.96; Coolify Cloud $8 | 2 replicas at 1 GB and 0.5 vCPU, Postgres 4 GB and 1 vCPU, 40 GB: $106 |

Railway bills the memory and CPU a service uses, $10 per GB and $20 per
vCPU a month, and the Pro plan's $20 counts toward it. The figures assume
the averages shown; quieter apps cost less. Hetzner bills the servers
whether they're busy or not, and you run updates, backups and failover.

## Why teams move one way or the other

### Coolify keeps the bill flat and the work yours

Servers cost the same at 5% or 95% load. You choose when to resize,
upgrade Postgres and test restores. Coolify v5 will remove Swarm in favor
of native Compose replicas and its own scaling; until then, the
documented path is standalone servers and a load balancer.

### Railway removes the servers and bills the usage

Scaling up needs no resize, and replicas take a setting. The bill tracks
memory and CPU, so a busy month costs more. Redeploying a service with a
volume causes a few seconds of downtime, which is the price of keeping
state on that service.

## Which to pick

- **Coolify:** steady load, someone on the team happy to run servers,
  and an app already free of local state.
- **Railway:** uneven load, no one to run servers, and services that can
  give up their volumes for replicas.

## On Gregale

On Gregale (we run it), an app scales out by itself: one instance takes up
to 80 requests at once, then Gregale starts another, up to 2 on Hobby, 5
on Pro and 20 on Scale. Apps are stateless, so the database goes to
managed Postgres and files to object storage, the same move both
platforms above require. Each Compose service deploys as its own app.
Pro is $30 a month with 1,000 GB-RAM-hours and 3 databases, in one region,
Beauharnois in Canada.

Related: [Coolify alternatives](/articles/coolify-alternatives),
[Docker Swarm alternatives without Kubernetes](/articles/docker-swarm-alternatives-without-kubernetes) and
[Railway volume pricing over a year](/articles/railway-volume-pricing-over-a-year).

Sources: Coolify's multi-server deployments, Docker Swarm and pricing
pages; Hetzner's cloud server and load balancer pages; Railway's plans,
scaling and volumes documentation, checked 20 December 2026.
