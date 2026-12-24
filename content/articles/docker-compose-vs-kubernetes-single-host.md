**On one server, Docker Compose is enough until you need deploys without
errors, a second machine, or containers that restart when they stop
answering. In our test, Compose's default deploy (stop the old container,
start the new one) failed 28% of requests during a 20-second window because
the new build took 3 seconds to boot. Starting the new copy first, waiting
for its health check and then switching the proxy failed none. Single-node
Kubernetes does that by default, but its control plane needs 2 GB of RAM
before your app starts.**

| One web app, one worker, Postgres | Docker Compose                                              | Kubernetes on one node (k3s)                          |
| --------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------- |
| Config for our app                | 33 lines, 3 services                                        | 117 lines, 8 objects                                  |
| Deploy of a new image             | Stops, then recreates the container                         | Rolling update gated on the readiness probe           |
| Unhealthy container               | Keeps running; restart policies act on exit                 | Liveness probe restarts it                            |
| Second server                     | Not supported; a new tool (Swarm, a load balancer, scripts) | Add a node                                            |
| Overhead                          | Docker daemon                                               | k3s server minimum: 2 cores, 2 GB RAM                 |
| Day-two work                      | Docker and OS updates                                       | Plus Kubernetes minor upgrades, ingress, cert-manager |

## What we tested

On 21 December 2026 we wrote the same app both ways: a web service, a
worker and Postgres. `docker compose config` accepted the 33-line Compose
file, and `kubectl create --dry-run=client` accepted the 117-line set of
Kubernetes objects (Secret, StatefulSet with a volume claim, two Services,
two Deployments, Ingress, PodDisruptionBudget).

Docker wasn't available on our test machine that day, so we reproduced the
two deploy styles with Node processes behind nginx and sent 50 requests a
second for 20 seconds with k6. The new version took 3 seconds to start
listening.

| Deploy style                                                                            | Requests | Failed      |
| --------------------------------------------------------------------------------------- | -------- | ----------- |
| Recreate: stop the old process, start the new one on the same port                      | 1,001    | 276 (27.6%) |
| Start the new one on a second port, wait for `/healthz`, reload nginx, stop the old one | 1,001    | 0           |

Successful requests had the same p95 (22 ms) in both runs; the cost of the
first style is the gap, about 5 seconds at our boot time.

## Why Compose runs out on one host

### `up` recreates in place

When an image or configuration changes, [`docker compose
up`](https://docs.docker.com/reference/cli/docker/compose/up/) stops and
recreates the affected containers. Nothing is listening during the new
container's boot, so a proxy in front returns errors. You can script a
second copy and a proxy switch, or use a plugin that does it, but that is
the piece Kubernetes' Deployment already contains.

### Health checks don't restart anything

A Compose `healthcheck` sets a container's status and lets `depends_on:
condition: service_healthy` order startup. Docker's [restart
policies](https://docs.docker.com/engine/containers/start-containers-automatically/)
(`on-failure`, `always`, `unless-stopped`) act when the container exits. A
process that hangs while staying alive keeps its place until you restart
it. A Kubernetes liveness probe restarts it.

### The second server is a different tool

Compose has no idea of more than one machine. Moving to two means Swarm,
Kubernetes or your own load balancer and deploy script, and the database
then needs a home that isn't a local volume.

## Why Kubernetes on one node is still a lot

k3s, the small distribution, asks for [2 cores and 2 GB of
RAM](https://docs.k3s.io/installation/requirements) for its server before
any workload. You also take on an ingress controller, certificates, a
storage class and a minor version upgrade path. On one node you still have
one point of failure: a rolling update protects deploys, not the machine.

## Which to pick

- **Stay on Compose:** one server, deploys during quiet hours or behind a
  script that starts the new copy first, and backups of the Postgres volume
  you have restored at least once.
- **Move to Kubernetes:** you will add a second node within the year, or
  you need rolling deploys, liveness restarts and resource limits enforced
  for several teams.
- **Move to a platform:** you want the rolling deploys and restarts without
  owning the node at all.

## Verify it

```bash
# Measure your own gap: request the app every 100 ms during a deploy
while true; do curl -s -o /dev/null -w '%{http_code}\n' https://app.example.com/; sleep 0.1; done &
docker compose pull web && docker compose up -d web
kill %1
```

Any line that isn't `200` is a request your users would have seen fail.

## On Gregale

On Gregale (we run it), you deploy the same Compose file: services with
`ports:` get a URL, a service without `ports:` runs as a background worker,
and each new release starts and passes its checks before it takes traffic,
as a canary for production apps. There is no server to manage and no
persistent volumes: the `postgres` service in the file becomes a managed
database, created and bound by the deploy, included from Hobby ($10 a
month).

Related: [deploy a Docker Compose app to production](/articles/deploy-docker-compose-app-to-production),
[Docker volume backup and restore](/articles/docker-volume-backup-restore),
[Argo CD vs Flux](/articles/argo-cd-vs-flux),
[Docker Swarm alternatives without Kubernetes](/articles/docker-swarm-alternatives-without-kubernetes) and
[Coolify or Easypanel on your own server](/articles/coolify-vs-easypanel), or
[Docker hosting compared by price and storage](/articles/deploy-docker-container-scale-to-zero-no-rewrite).

Sources: Docker Compose `up` reference, Compose file reference and Docker
restart policy documentation; k3s requirements; Kubernetes documentation,
checked 21 December 2026; the tests described above.
