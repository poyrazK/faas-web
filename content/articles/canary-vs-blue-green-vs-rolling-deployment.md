**Under a fixed capacity limit, a canary deploy needs one spare instance
and exposes the fewest users to a bad release. Blue-green needs double
capacity and sends every user to the new release until something notices.
A rolling deploy needs one spare instance too, but it keeps replacing old
instances while the check waits, so rolling back means starting the old
version again. In our simulation of the same bad release under the same
check, the canary failed 12–14 requests, a rolling deploy 350–369, and
blue-green 440 while running 8 instances instead of 5.**

```yaml
# Kubernetes rolling update that fits one spare instance
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1 # default is 25%
    maxUnavailable: 0 # default is 25%
```

| Strategy                  | Instances at peak (N serving) | Users exposed before the check | Rollback needs              |
| ------------------------- | ----------------------------- | ------------------------------ | --------------------------- |
| Blue-green                | 2N                            | All                            | A traffic switch            |
| Rolling, `maxSurge: 1`    | N + 1                         | A growing share                | Starting old instances      |
| Canary, traffic weighting | N + 1                         | The first step, such as 1%     | A traffic switch            |
| Canary, replica weighting | N + 1                         | 1 / (N + 1)                    | Removing the canary replica |

## What we saw

A synthetic test on one machine on 20 December 2026, with Node 26.5. Four
instances served the current release, each a Node process holding about
110 MB and taking 1.5 seconds to start. The new release failed one in five
requests to its main route but passed its health check, which is how most
regressions get past a deploy. A load generator aimed at 200 requests a
second and reached about 150 on the busy machine. Every strategy used the
same check: every 15 seconds, roll back if the new release answered at
least 20 requests and at least 5% of them failed. Two runs each:

| Strategy                            | Failed requests | Peak instances | Peak memory | Time to recover after the check |
| ----------------------------------- | --------------- | -------------- | ----------- | ------------------------------- |
| Canary, 1% → 10% → 50% → 100%       | 12–14           | 5              | 571–573 MB  | 0.1 s                           |
| Rolling, one new instance every 5 s | 350–369         | 5              | 499–542 MB  | 9.4–10.1 s                      |
| Blue-green, switch all at once      | 440             | 8              | 681–900 MB  | 0.1 s                           |

The check caught the bad release at its first run, 15 seconds in, every
time. What differed was how much traffic the new release had by then: 1%
for the canary, three of four instances for the rolling deploy, and all of
it for blue-green. No strategy dropped a request during the switch itself.

## Why the results differ

### 1. Exposure grows with time before the check

Failures equal traffic share × error rate × time to detect. A real alert
that evaluates every few minutes, rather than every 15 seconds, multiplies
every row of the table, and blue-green and rolling grow fastest.

### 2. Rolling back a rolling deploy is another deploy

The rolling deploy had already stopped three old instances, so recovery
meant starting three again: 9–10 seconds here with a 1.5-second startup,
minutes for an app that takes a minute to boot. Blue-green and the canary
kept the old release running and only moved traffic.

### 3. Without a traffic router, a canary's share is a replica count

Argo Rollouts without traffic management approximates the weight with
replicas: 10% of a 10-replica rollout is one new pod, and an app with four
replicas can't get below 20%. A 1% canary needs a router that splits
requests, such as a service mesh, an ingress controller or the platform's
edge.

## Strategy support by platform

Checked 20 December 2026, against the [Kubernetes Deployment
docs](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/),
[Argo Rollouts canary docs](https://argo-rollouts.readthedocs.io/en/stable/features/canary/),
[Fly.io deploy strategies](https://fly.io/docs/reference/configuration/),
[Render deploys](https://render.com/docs/deploys) and [Cloud Run traffic
migration](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration):

| Platform            | Default                                          | Canary                                                            | Automatic rollback on errors               |
| ------------------- | ------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------ |
| Kubernetes          | Rolling, 25% surge and 25% unavailable           | Not built in                                                      | No; a stalled rollout only reports status  |
| Argo Rollouts       | You choose                                       | Weighted steps with analysis                                      | Yes, from analysis runs                    |
| Fly.io              | Rolling, 33% of Machines down at a time          | One new Machine must pass health checks, then rolling; no volumes | No; a failed health check stops the deploy |
| Render              | Zero-downtime replace, unless a disk is attached | No                                                                | No; a failed health check stops the deploy |
| Cloud Run           | All traffic to the new revision                  | Manual traffic percentages per revision                           | No                                         |
| Gregale (we run it) | Canary for production releases, 1/10/50/100%     | Built in                                                          | Yes, on 5xx, crashes and latency           |

Fly's `canary` and `bluegreen` strategies check health before traffic
moves; they don't split live traffic and compare error rates. Kubernetes
leaves rollback to `kubectl rollout undo` or a higher-level tool.

## On Gregale

A production release of an app that already serves traffic [rolls out as a
canary by default](/docs/rollouts-automatic-canary): 1%, 10%, 50%, then
100%, with each stage moving on once both releases have answered 20
requests with no regression. Gregale splits requests between the two releases
itself, so the 1% step needs only one instance of the new release. [During a
rollout](/docs/rollouts-canary-ladders#capacity-during-a-rollout) the app
may run one instance above its concurrency limit, so the capacity cost is
N + 1 for the length of the rollout. A release that returns more 5xx
responses than the one it replaces goes back automatically; in a
production test on 17 December 2026, a release answering 500 on `/` was
rolled back about 35 seconds after it went live. Quiet apps get probe
requests so the comparison has evidence, billed like other running time.

The default doesn't cover an app's first deploy, PR previews, or worker
and job apps. If you run your own Kubernetes cluster and want analysis
against your own Prometheus queries, Argo Rollouts is the closer fit.

Related: [canary deploys with automatic rollback](/articles/canary-deploys),
[find which deployment caused a 500](/articles/find-which-deployment-caused-a-500),
[renaming a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy)
and [rolling back from GitHub Actions after a failed smoke test](/articles/github-actions-rollback-after-failed-smoke-test).

Sources: the Kubernetes, Argo Rollouts, Fly.io, Render and Cloud Run docs
linked above, and [Gregale's rollout docs](/docs/rollouts), checked 20
December 2026. Simulation run locally with Node 26.5.

With a canary, one person can see both versions. See [how to keep each user on one version](/articles/keep-user-on-one-version-during-canary).

To move visitors by hand, see [gradual releases on Gregale](/features/gradual-releases).
