**For a web service, an API and a worker with managed Postgres, DigitalOcean
App Platform and DigitalOcean Kubernetes (DOKS) cost about the same at the
smallest highly available size: $75.15 a month on App Platform, and $63 to
$75 on DOKS before its optional $40 HA control plane. The difference is
work. Our App Platform spec was 35 lines, with rollback of the whole app
built in; Kubernetes needed 117 lines for less, plus an ingress controller,
certificates and version upgrades that you run.**

| Same project, list prices 21 Dec 2026 | App Platform                   | DOKS                                                              |
| ------------------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| Web, 2 containers                     | 2 × $12 (1 vCPU, 1 GiB shared) | Pods on the nodes below                                           |
| API, 2 containers                     | 2 × $12                        | Pods on the nodes below                                           |
| Worker, 1 container                   | $12                            | Pod on the nodes below                                            |
| Nodes                                 | None to manage                 | 2 or 3 × $12 Basic nodes                                          |
| Load balancer                         | Included                       | $12 for the ingress controller's service                          |
| Control plane                         | Included                       | Free; $40 a month for high availability                           |
| Postgres, 1 GiB node                  | $15.15                         | $15.15                                                            |
| **Monthly**                           | **$75.15**                     | **$63.15 to $75.15, or $103.15 to $115.15 with HA control plane** |

## What we built

On 21 December 2026 we wrote the same shop twice: a web service, an API,
a queue worker, a migration that runs before each release, and Postgres.

- **App Platform spec:** 35 lines for web, API, worker, a `PRE_DEPLOY`
  migration job and a managed database. Each service gets `${db.DATABASE_URL}`
  injected.
- **Kubernetes:** 117 lines and 8 objects for only the web service, the
  worker and an in-cluster Postgres (Secret, StatefulSet with a volume
  claim, two Services, two Deployments, Ingress, PodDisruptionBudget).
  `kubectl create --dry-run=client` accepted all 8. They still assume an
  ingress controller, cert-manager and a storage class in the cluster.

Prices come from DigitalOcean's App Platform, Kubernetes, load balancer
and managed database pricing pages. App Platform's shared 1 GiB container
is $12 and includes 150 GiB of outbound transfer; overage is $0.02 per GiB.
A $12 DOKS node includes Droplet transfer pooled across the team.

## Where the work goes

### Upgrades

The Kubernetes project [maintains only the three most recent minor
versions](https://kubernetes.io/releases/) and patches each for about a
year. DOKS [replaces the control plane, then drains and replaces
worker nodes one pool at a
time](https://docs.digitalocean.com/products/kubernetes/how-to/upgrade-cluster/),
evicting pods as your PodDisruptionBudgets allow, and forces an upgrade
once a version reaches end of support. The cluster API is down for a few
minutes during the control plane swap. Your ingress controller and
cert-manager have their own release schedules. On App Platform none of that
is yours.

### Rollback

App Platform [rolls back to any of the ten most recent successful
deployments](https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/),
restoring code, configuration and the app spec for every component at once.
Database data stays as it is. On Kubernetes, `kubectl rollout undo` works
per Deployment, so a release that changed the web service and the API
needs two undos, and Secrets or ConfigMaps you edited aren't versioned with
them.

### Limits that push teams to Kubernetes

App Platform [has no persistent
disk](https://docs.digitalocean.com/products/app-platform/details/limits/),
runs only AMD64 Linux images inside the gVisor sandbox (some system calls
aren't supported), opens no SSH or SMTP ports, and autoscales only on
dedicated instances. If you need a volume, a sidecar, a custom network
policy or a GPU node, those are reasons to take on DOKS.

## Which to pick

- **App Platform:** a few services, managed Postgres, rollback of the whole
  app, and no one on the team who wants to own a cluster.
- **DOKS:** you already run Kubernetes elsewhere, need volumes or sidecars,
  or have enough services that node bin-packing beats per-container prices.
  Budget time for each minor upgrade and keep PodDisruptionBudgets on
  anything with two replicas.

## Verify it

```bash
# App Platform: validate the spec, then deploy it
doctl apps spec validate do-app.yaml
doctl apps create --spec do-app.yaml

# Kubernetes: check manifests offline, then see what an upgrade would hit
kubectl create -f k8s.yaml --dry-run=client -o name
doctl kubernetes cluster get-upgrades shop
```

## On Gregale

On Gregale (we run it), the same three services deploy from one Compose
file: services with `ports:` get a URL, and a service without `ports:` runs
as a background worker. Production releases roll out as a canary with
automatic rollback, and Hobby includes a managed Postgres database. There
are no nodes, no persistent volumes and one region (Beauharnois, Canada),
so the Kubernetes-only cases above don't fit it either.

Related: [DigitalOcean App Platform alternatives](/articles/digitalocean-app-platform-alternatives),
[Docker Compose or Kubernetes on one host](/articles/docker-compose-vs-kubernetes-single-host) and
[managed or self-managed Kubernetes](/articles/managed-kubernetes-vs-self-managed-cluster).

Sources: DigitalOcean App Platform pricing, limits, app spec and
deployment documentation; DigitalOcean Kubernetes pricing, billing and
upgrade documentation; load balancer and managed database pricing;
Kubernetes release documentation, checked 21 December 2026; the manifests
described above.
