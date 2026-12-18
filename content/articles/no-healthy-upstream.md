**`no healthy upstream` is the body of a 503 from Envoy: the proxy had no
backend it could send your request to.** Envoy is the proxy inside Istio,
Envoy Gateway, Contour, Emissary-ingress, Gloo and Consul's service mesh, so
the message shows up wherever one of them sits in front of your service. The
backend usually isn't broken. It's missing: the proxy's list of backends for
that route is empty, or every entry in it is marked unhealthy.

On Kubernetes, start by checking that the Service has ready pods behind it:

```sh
kubectl get pods -l app=my-api                                     # READY 1/1?
kubectl get endpointslices -l kubernetes.io/service-name=my-api    # any ready endpoints?
```

No ready pods, or an EndpointSlice with no ready endpoints, is the most
common cause. In Istio, ask the caller's sidecar what it sees for that service:

```sh
istioctl proxy-config endpoint deploy/caller --cluster "outbound|80||my-api.default.svc.cluster.local"
```

An empty list or only `UNHEALTHY` entries explains the 503. In the access
log, the same failure carries the response flag `UH`.

## What Envoy means by "no healthy upstream"

Envoy groups the backends of a route into a cluster. For each request it
picks one healthy host from that cluster. When it can't pick any, it answers
503 with the body `no healthy upstream` and logs `UH`, which Envoy's docs
define as "no healthy upstream hosts in upstream cluster".

Envoy has a fallback called the panic threshold, 50% by default. When fewer
than half of a cluster's hosts are healthy, Envoy stops trusting health
status and spreads requests over all hosts, healthy or not. Those requests
then fail differently, often with `upstream connect error or disconnect/reset
before headers` (flag `UF`). So `no healthy upstream` usually means one of
two things:

- **The cluster has no hosts at all.** Nothing to panic over: there is
  nothing to pick.
- **Panic mode is off.** With the threshold at 0%, Envoy never panics and
  returns `no healthy upstream` as soon as every host is unhealthy.

Other flags point elsewhere: `UF` is a failed connection to a host that
exists, `URX` means retries ran out, and `NR` (a 404, not a 503) means no
route matched the request.

## Common causes

### 1. No pod is ready

A Service only sends traffic to pods that are Ready. If every pod is
crashing, still starting, or failing its readiness probe, the Service has no
ready endpoints and Envoy has nothing to pick. Look at the pods first:

```sh
kubectl describe pod my-api-7d9f8c6b5-x2x8q    # Readiness probe failed: ...
kubectl logs deploy/my-api --previous
```

A deployment scaled to zero gives the same result. So does a rollout that
stops every old pod before a new one is ready, such as the `Recreate`
strategy or `maxUnavailable: 100%`.

### 2. The Service selector matches nothing

A typo in `spec.selector`, or pod labels that changed in a new release,
leaves the Service with no endpoints even though the pods are healthy.
Compare them:

```sh
kubectl get svc my-api -o jsonpath='{.spec.selector}'
kubectl get pods --show-labels
```

### 3. An Istio subset matches no pods

A `VirtualService` that routes to a subset, such as `version: v2`, only
reaches pods with that label. If the `DestinationRule` subset's labels match
no running pods, the subset's cluster is empty and every request to it gets
`no healthy upstream`, while the Service as a whole looks fine. Check the
`labels` under each subset against `kubectl get pods --show-labels`.

### 4. Health checks or outlier detection marked every host bad

Envoy can mark hosts unhealthy itself: through active health checks you
configured, or through outlier detection, which ejects a host after a run of
errors (in Istio, `outlierDetection` in a `DestinationRule`). Aggressive
settings, such as ejecting after one 5xx, can empty a small cluster during a
short blip. The proxy's admin endpoint shows each host's state:

```sh
kubectl exec deploy/caller -c istio-proxy -- pilot-agent request GET clusters | grep my-api | grep health_flags
```

`healthy` is fine; `/failed_active_hc` and `/failed_outlier_check` show why a
host was taken out.

### 5. DNS returned no addresses

A cluster that resolves a hostname (Envoy's `STRICT_DNS` or `LOGICAL_DNS`
types, or an Istio `ServiceEntry` with `resolution: DNS`) has no hosts when the
name resolves to nothing. Check the name from inside the proxy's network.

## What other proxies return when no backend is available

Checked 18 December 2026.

| Proxy or platform                      | What the client sees                                                                | Where to look                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Envoy (Istio, Envoy Gateway, Contour…) | 503, body `no healthy upstream`; flag `UH`                                          | Access log, `istioctl proxy-config endpoint`, admin `/clusters` |
| nginx                                  | 502; error log says `no live upstreams while connecting to upstream`                | `error.log`; a group with a single server is never marked down  |
| HAProxy                                | 503, `No server is available to handle this request.`                               | Backend server states in the stats page or runtime API          |
| AWS Application Load Balancer          | If every target fails health checks, it fails open and sends to all of them         | `aws elbv2 describe-target-health` reason codes                 |
| Google Cloud Application Load Balancer | An error; the request log's `statusDetails` is `failed_to_pick_backend`             | Backend health and health-check logs                            |
| Gregale                                | Holds the request while an instance wakes; 503 with an error code if none can serve | `X-Faas-Error-Code` header and `gregale logs`                   |

The AWS fail-open and Envoy's panic mode make the same bet: when every backend
looks bad, the health checks may be the problem, so send traffic anyway.

## No healthy instance on Gregale

Gregale doesn't run Envoy in front of apps, so you won't see this message
from Gregale itself, but an app can still have nothing ready to serve. What
happens then:

- **No instance running is normal.** An app with no instances is parked, not
  down. The gateway holds the request while an instance wakes, then sends it
  on. API clients just wait; a browser navigation gets a short waking page.
  See [scale to zero](/docs/scale-to-zero).
- **An instance failing its readiness probe stops getting requests** but
  isn't restarted, like a Kubernetes pod that isn't Ready. See
  [health checks and restarts](/docs/health-checks).
- **An instance that stops answering is replaced.** After 3 failed liveness
  checks in a row, Gregale destroys it, and the next request starts a fresh
  one. If that happens 3 times within 5 minutes, Gregale parks the app and
  refuses new wakes, with the reason `liveness_exhausted`. Fix the cause,
  deploy, then run `gregale app wake my-api`.
- **When nothing can serve, the error names the reason.** Gregale answers
  503 with an `application/problem+json` body and an `X-Faas-Error-Code`
  header, so the cause survives Cloudflare's error pages:

| Code                        | Meaning                                                                   |
| --------------------------- | ------------------------------------------------------------------------- |
| `app_unavailable`           | The gateway couldn't reach the instance it picked; retry in a few seconds |
| `app_health_unavailable`    | The app's last wake didn't leave a live instance; check the app's logs    |
| `concurrency_queue_timeout` | Every instance was busy and the request's queue wait ran out              |
| `concurrency_queue_full`    | Every instance was busy and the queue was full (429, not 503)             |

`gregale logs my-api` shows what the app printed, and
`gregale logs my-api --latest-failure` the newest failed deployment. To
queue longer or scale out sooner when instances are busy, see
[scaling policy](/docs/scaling-policy). All codes are on the
[errors](/docs/errors) page.

Related: [503 Service Unavailable](/articles/503-service-unavailable),
[502 Bad Gateway](/articles/502-bad-gateway),
[CrashLoopBackOff](/articles/crashloopbackoff) and
[deployment health checks](/articles/deployment-health-checks).

Sources: Envoy's [access log response flags](https://www.envoyproxy.io/docs/envoy/latest/configuration/observability/access_log/usage)
and [panic threshold](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/panic_threshold),
Istio's [DestinationRule reference](https://istio.io/latest/docs/reference/config/networking/destination-rule/),
the AWS [target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html),
Google Cloud's [external Application Load Balancer troubleshooting](https://cloud.google.com/load-balancing/docs/https/troubleshooting-ext-https-lbs)
and the nginx [upstream module](https://nginx.org/en/docs/http/ngx_http_upstream_module.html),
checked 18 December 2026.
