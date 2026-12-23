**A container team picking between a PaaS and containers as a service
(CaaS) is choosing who owns five jobs: ingress, scaling, patching, rollback
and recovery. Serverless CaaS such as Cloud Run, Azure Container Apps or ECS
on Fargate takes ingress and scaling off your hands but leaves base-image
patching and most of the release process with you. A cluster you run (EKS,
GKE, AKS) hands all five back. A PaaS keeps all five, in exchange for its
limits on networking, regions and runtimes.**

| Job                      | PaaS (source or image deploy)              | Serverless CaaS (Cloud Run, Container Apps, Fargate)              | Kubernetes cluster (EKS, GKE, AKS)          |
| ------------------------ | ------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------- |
| Ingress and TLS          | Platform                                   | Platform for the default URL; you wire a load balancer on Fargate | You: ingress controller, certificates       |
| Scaling                  | Platform, within plan limits               | Platform, on a rule you set                                       | You: HPA, cluster autoscaler, node pools    |
| OS and runtime patching  | Platform for source builds; you for images | You: rebuild the image                                            | You: images and nodes                       |
| Rollback                 | Platform: previous release                 | Revisions or task definitions; you move traffic                   | You: per Deployment, plus config            |
| Recovery from a bad host | Platform                                   | Platform                                                          | Partly you: drains, stuck volumes, capacity |
| Network control          | Least                                      | Medium (VPC attachments)                                          | Most                                        |

## What we compared

On 21 December 2026 we read the deployment, scaling, rollback and upgrade
documentation for Cloud Run, Azure Container Apps, Amazon ECS on Fargate,
EKS, GKE, AKS, DigitalOcean App Platform, Fly.io and Laravel Cloud, and listed which of the five jobs
each leaves with the customer. Related pages on this site go deeper on
several of these: a Cloud Run concurrency test, App Service slots against
Container Apps revisions, and what Kubernetes does when a node fails.

## Where the hours go

### Patching moves to whoever builds the image

On serverless CaaS you deploy an image, and the platform patches the host
but not your base layer. An OS CVE in `debian:bookworm` means a rebuild and
redeploy of every service on your schedule. A source-deploy PaaS typically
rebuilds on its current base when you redeploy, so the job shrinks to "redeploy". With an
image-deploy PaaS you're back to rebuilding.

### Rollback is a traffic move, not a button, on most CaaS

Cloud Run keeps revisions and moves traffic with `update-traffic`;
Container Apps splits traffic by revision weight; ECS rolls back by
deploying the previous task definition. All work, and all need someone to
know which revision was good. A PaaS release history is the same idea
with fewer moving parts. On a cluster, `kubectl rollout undo` covers one
Deployment and none of its ConfigMaps.

### Clusters add a version treadmill

Kubernetes keeps only the [three most recent minor
versions](https://kubernetes.io/releases/) in support, about a year each.
Managed control planes charge $0.60 an hour for extended support on EKS,
GKE's Extended channel and AKS long-term support, against $0.10 standard.
Every upgrade also touches the ingress controller, cert-manager and CSI
drivers you installed.

## A way to price operator time

Count the recurring jobs, estimate hours for each from your own history,
and multiply by a loaded hourly cost:

```text
monthly operator cost = Σ (times per month × hours each) × hourly cost
```

| Example inputs (replace with yours)   | PaaS | Serverless CaaS | Cluster |
| ------------------------------------- | ---- | --------------- | ------- |
| Base image rebuilds per month         | 0    | 1               | 1       |
| Cluster or add-on upgrades per month  | 0    | 0               | 0.5     |
| Rollbacks per month                   | 1    | 1               | 1       |
| Scaling or capacity changes per month | 0    | 0.5             | 1       |

These are example counts, not measurements. A team that already rebuilds
images in CI on every merge pays little for the first row; a team with
one cluster per environment pays the second row several times.

## Which to pick

- **PaaS:** a small team, HTTP services and workers, managed Postgres, and
  no hard requirement for VPC peering, a specific region or custom kernels.
- **Serverless CaaS:** you already build images, need your cloud's IAM and
  private networking, and can own image patching.
- **Cluster:** many services, multiple teams, sidecars, volumes or GPUs, and
  people whose job includes the cluster.

## Verify it

List the last three incidents and the last three releases. For each, write
down which of the five jobs it touched and who did the work. If the same
person did most of them on a CaaS or a cluster, that person's time is the
cost the invoice doesn't show.

## On Gregale

On Gregale (we run it), the five jobs stay with the platform: apps get a
URL and TLS, scale on a policy you set, production releases roll out as a
canary with automatic rollback, and you can deploy from source or from an
image. The limits are the PaaS ones above: one region (Beauharnois,
Canada), no persistent volumes and no connection into your VPC.

Related: [what is a PaaS](/articles/what-is-paas),
[what one container costs on 9 Docker hosts](/articles/deploy-docker-container-scale-to-zero-no-rewrite),
[managed or self-managed Kubernetes](/articles/managed-kubernetes-vs-self-managed-cluster) and
[Container Apps or App Service for one container](/articles/azure-container-apps-vs-app-service).

Sources: Cloud Run rollout and concurrency documentation; Azure Container
Apps traffic splitting and scaling; Amazon ECS on Fargate pricing; EKS,
GKE and AKS pricing; Kubernetes releases, checked 21 December 2026.
