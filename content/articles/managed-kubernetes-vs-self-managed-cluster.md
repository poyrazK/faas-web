**For a three-node environment, managed Kubernetes costs $0 to $73 a month
more than running the control plane yourself, and in exchange the provider
runs etcd, the API server, their certificates and their upgrades. The
failure behavior inside the cluster doesn't change: with Kubernetes'
defaults, pods on a dead node are only rescheduled about 6 minutes later on
both, and a StatefulSet pod with a volume stays stuck until someone removes
the node. What you buy is the control plane and the version treadmill, not
faster recovery.**

| Control plane for one cluster, Dec 2026 | Monthly fee (730 h)                                                           | Falling behind on versions                             |
| --------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------ |
| Amazon EKS                              | $73                                                                           | Extended support: $438 a month after 14 months         |
| Google GKE                              | $73, covered by $74.40 monthly free credit for one zonal or Autopilot cluster | Extended channel: $438 a month during extended support |
| Azure AKS                               | Free tier $0 (no uptime SLA), Standard $73                                    | Long-term support (Premium tier): $438                 |
| DigitalOcean DOKS                       | $0; $40 for a highly available control plane                                  | Forced upgrade at end of support                       |
| Self-managed (kubeadm)                  | $0, runs on your own nodes                                                    | You upgrade, one minor version at a time               |

## What we compared

On 21 December 2026 we read the control plane pricing for EKS, GKE, AKS and
DOKS, and the Kubernetes documentation for upgrades and node failure, for a
three-node environment running stateless services and one database
StatefulSet. Node prices are the same on both sides of the choice, so the
table above lists only what the managed control plane adds. We didn't kill
nodes for this page; the timings below are Kubernetes' documented defaults.

## What happens when a node dies

| Time after failure  | What Kubernetes does by default                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 0 to 50 s           | The node stops reporting; the controller waits `--node-monitor-grace-period` (50 s) before marking it unhealthy          |
| 50 s to about 6 min | Pods stay bound: every pod gets a toleration for `not-ready` and `unreachable` with `tolerationSeconds=300`              |
| About 6 min         | Deployment pods are evicted and replacements start on the other two nodes, if they have room                             |
| Indefinitely        | StatefulSet pods stay `Terminating`, and their volumes stay attached, until the node returns or is marked out of service |

The last row is the one that surprises teams: Kubernetes [documents
it](https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/)
and expects you to add the `node.kubernetes.io/out-of-service` taint. That
is true on a managed cluster too; the provider may replace the virtual
machine, but your database pod waits until the old node object goes away.

Three nodes also limit headroom. Losing one removes a third of capacity, so
requests and limits on the remaining two decide whether the evicted pods
fit at all.

## Who does what

| Task                                  | Managed                           | Self-managed                                         |
| ------------------------------------- | --------------------------------- | ---------------------------------------------------- |
| etcd quorum and backups               | Provider                          | You: three control-plane members for quorum          |
| API server availability               | Provider (SLA on paid tiers)      | You                                                  |
| Control-plane certificates            | Provider                          | You: kubeadm client certificates expire after 1 year |
| Minor version upgrades                | You start them, or a channel does | You, never skipping a minor version                  |
| Node OS patches                       | Managed node pools or you         | You                                                  |
| Ingress controller, cert-manager, CSI | You                               | You                                                  |
| PodDisruptionBudgets, resource limits | You                               | You                                                  |

## The version treadmill

Kubernetes [maintains the three most recent minor
versions](https://kubernetes.io/releases/) (1.38, 1.37 and 1.36 today) with
about a year of patches each. kubeadm [doesn't support skipping a minor
version](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/),
so a cluster two versions behind needs two upgrades, each draining every
node. Managed services make falling behind expensive instead: EKS moves a
version to [extended support after 14
months](https://aws.amazon.com/eks/pricing/) at $0.60 an hour, six times the
standard fee, and GKE's Extended channel and AKS long-term support charge the
same $0.60.

## Which to pick

- **Managed:** a team without someone who wants to own etcd, any cluster
  that needs an uptime SLA, and anything on a cloud where the fee is small
  next to the nodes.
- **Self-managed:** bare metal or a provider without a managed offering,
  air-gapped sites, or a team that already runs kubeadm, k3s or Talos and
  rehearses etcd restores.
- **Neither:** three nodes running a few stateless services and one
  database may not need Kubernetes at all; a managed platform and a managed
  database remove both the control plane and the node work.

## Verify it

```bash
kubectl get nodes -o wide
kubeadm certs check-expiration          # self-managed only
kubectl get pdb -A                      # every multi-replica app should have one
# after a node fails and won't come back:
kubectl taint nodes NODE node.kubernetes.io/out-of-service=nodeshutdown:NoExecute
```

## On Gregale

On Gregale (we run it), there is no cluster to upgrade: you deploy apps and
managed Postgres, and the platform owns the machines, their upgrades and
where instances run. Production releases roll out as a canary with
automatic rollback. It runs in one region with no persistent volumes, so a
database you need to run yourself in a StatefulSet doesn't move to it.

Related: [Argo CD vs Flux](/articles/argo-cd-vs-flux),
[backend without DevOps](/articles/backend-without-devops),
[DigitalOcean App Platform or DOKS](/articles/digitalocean-app-platform-vs-kubernetes) and
[Docker Compose or Kubernetes on one host](/articles/docker-compose-vs-kubernetes-single-host).

Sources: Amazon EKS pricing and version documentation; GKE pricing; AKS
pricing tiers; DigitalOcean Kubernetes pricing and upgrade documentation;
Kubernetes releases, kubeadm upgrade and certificate, taints and
tolerations, node shutdown and kube-controller-manager reference, checked
21 December 2026.
