**Two services can call each other privately without a VPC, a service mesh or
Kubernetes, if the platform gives each one an internal name and checks who is
calling.** On Gregale (we run it) you list the services in a Compose file.
Only the one that publishes a port gets a public address. The others answer at
`http://<name>.internal:10081`, sleep when nobody calls them, and wake for the
next call. Pull-request previews can't reach your production services unless you
allow it.

| Question                             | With a VPC you run                        | On Gregale                              |
| ------------------------------------ | ----------------------------------------- | --------------------------------------- |
| How does one service find another?   | Private DNS, or an internal load balancer | A name in the project                   |
| Who may call it?                     | Security groups, plus tokens or mTLS      | A list of callers, checked on each call |
| Can it be reached from the internet? | Depends on subnets and routes             | Only if it publishes a port             |
| What does an idle service cost?      | The server and the load balancer          | Nothing for running time                |

## Set it up

```yaml
# compose.yaml
x-gregale-service-policy: project

services:
  api:
    build: ./api
    ports: ['8080:8080']
    depends_on: [billing]
    environment:
      BILLING_URL: http://billing:8080
  billing:
    build: ./billing
    x-gregale-allow-callers: [api]
```

```sh
gregale deploy --diff    # shows the plan and changes nothing
gregale deploy
```

The address in `BILLING_URL` still works on your laptop with
`docker compose up`. When you deploy, Gregale replaces it with the internal
one. In our test the plan said so:

```text
Public on the internet:
  - b15front             https://b15front.gregale.app (needs an API key)
Warnings:
  - b15front: BACK_URL calls b15back; imported with b15back.svc.gregale:10081
    as its address
```

## Decide who may call what

Start with the three settings that prevent most accidents:

- **`x-gregale-service-policy: project`** is the default for new projects.
  Services in the project may call each other, and calls from your other
  projects get a `403`.
- **`x-gregale-allow-callers`** narrows that to named services. An empty list
  refuses every internal call.
- **`x-gregale-allow-call-scopes`** narrows it to methods and paths, so the
  web app can `GET /v1/invoices` but can't call `/v1/refunds`.

A call that isn't allowed is refused before the target wakes. A mistake in one
service can't keep another one awake and running up time.

Your service still has to check the user. The platform tells you _which
service_ called, not whether this customer may see that invoice.

## Plan for the first call after a quiet period

If both services are asleep, a visitor waits for the first to wake and then
for the second. Gregale starts the second one while the first is still waking.
That is on by default inside a project. We measured the difference in
production on December 17, 2026, three times each way:

| Time for                    | Wake-ahead on  | Wake-ahead off |
| --------------------------- | -------------- | -------------- |
| The internal call           | 31 to 61 ms    | 227 to 405 ms  |
| The visitor's whole request | 0.70 to 0.76 s | 0.89 to 1.10 s |

Give each call a time limit as well, so a slow service can't hold up the one
that called it:

```yaml
services:
  api:
    x-gregale-service-reliability:
      billing:
        timeout_ms: 1500
        max_attempts: 2
        retry_budget_percent: 10
```

Retry only calls that are safe to repeat. Charging a card is not one of them,
unless you send an idempotency key.

## Keep previews away from production

A pull-request preview runs code that nobody has reviewed. It gets its own
copies of the project's services and can't call the production ones: the call
returns `403 preview_production_dependency_denied`. If a service really is
safe to share, such as a read-only catalog, you can allow that one.

## What we tested

On December 22, 2026 we deployed two Node.js 24 services from a Compose file
like the one above.

- The first internal call after a deploy took 441 ms and the next three 19 to
  27 ms, measured in the calling service.
- The internal service's public address answered `404`. It had never been
  given one.
- While the internal service had no release online yet, the caller got a clear
  `503` within 27 to 118 ms and didn't hang.

On December 26, 2026 we added a third service that wasn't on the list of callers. Its call
got a `403` with "target does not allow this service caller" in 13 to 16 ms, while the
allowed service got its answer in 9 to 25 ms. We tested previews separately, in
[preview environments for a Docker Compose app](/articles/docker-compose-pr-preview-environments).

## When you do want a VPC

- **Your services must reach a private database at AWS or Google.** Private
  peering needs a network on both sides.
- **You need several regions with your own routing rules.**
- **An auditor asks for network diagrams and flow logs.** A VPC gives you
  both.
- **You already run Kubernetes.** Its network policies and a mesh such as
  Istio cover the same ground, and moving adds work.

Other hosts have private networks between services too, including Render,
Railway and Fly.io. When you compare, ask who may call a service by default,
whether previews are kept apart, and whether an idle internal service still
costs money.

## Check it before launch

1. Open the internal service's public address. You should get a 404.
2. Call it from a service that isn't on the list and expect a `403`.
3. Leave both alone for an hour, then time the first request.

## Sources

Gregale facts come from the runs above, [Internal
services](/docs/internal-services),
[Service wake-ahead](/docs/service-wake-ahead) and
[Preview environments](/docs/preview-environments). Checked December 26, 2026.

## Related

- [Deploy a Docker Compose app to production](/articles/deploy-docker-compose-app-to-production)
- [Preview environments for every pull request](/articles/preview-environments)
- [Services that talk to each other, on Gregale](/solutions/multi-service-networking)
- [Let only one service call your internal API](/articles/let-only-one-service-call-internal-api)
