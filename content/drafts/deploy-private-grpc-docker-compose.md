# Deploy a private gRPC service with Docker Compose

> **Draft. Not for publication.** The starter's Go tests passed over real loopback TCP. The hosted plan found the expected two services, but the private catalog did not finish building within the wait window, so the native RPCs were not verified on Gregale. Keep unpublished until the exact Compose project proves both calls and private ingress.

To host gRPC between containers on Gregale, keep the gRPC service private and set its Compose protocol to `grpc`. Expose a separate HTTP gateway for browsers or other external clients. The example uses a Go gateway and a catalog that speaks native gRPC over cleartext HTTP/2 (H2C) on the private service mesh. You do not need a public gRPC port or private raw TCP for this setup.

## What to put in Compose

This is the relevant part of the [runnable example](https://github.com/poyrazK/faas-web/tree/main/examples/private-grpc-compose). The full Compose file also sets the Dockerfiles, local address and health check:

```yaml
x-gregale-service-policy: declared
services:
  gateway:
    ports: ['8080:8080']
    x-gregale-access: key
    depends_on: [catalog]
  catalog:
    expose: ['8080']
    x-gregale-app-protocol: grpc
    x-gregale-allow-callers: [gateway]
```

- **Gateway:** Has a public HTTP listener on Gregale that requires a Gregale API key in this demo. The tracked Compose file publishes this port. Putting `127.0.0.1` in that file makes Gregale plan the gateway as internal too. The local test uses a loopback port override without changing the hosted manifest.
- **Catalog:** Declares `expose` but no `ports`, so the project keeps it internal. It admits `gateway` and does not give every project service permission to call it.
- **Binding:** The gateway reads `GREGALE_SERVICE_CATALOG_URL` on Gregale. It converts the injected `http://HOST:PORT` to a gRPC dial target `HOST:PORT`, using the private H2C binding without TLS between the client and its local service proxy. On Docker Compose it reads `CATALOG_GRPC_ADDR=catalog:8080`. Both apps bind to the port in `PORT`, falling back to 8080 locally.
- **Health check:** The catalog checks its own standard gRPC Health service with a short deadline. The gateway's `/healthz` and `/ready` only confirm its HTTP server started. Neither proves that it can reach the catalog.

See [internal service bindings](/docs/internal-services) for caller policies and private HTTPS options. When adding a second client, declare its dependency and grant it explicitly on the catalog. Do not point a browser directly at an internal address.

## Run it locally first

```sh
go test -buildvcs=false ./...
docker compose up --build -d --wait catalog
gateway_id=$(docker compose run --detach --rm --build --publish 127.0.0.1:8080:8080 gateway)
curl --fail-with-body --max-time 25 http://127.0.0.1:8080/demo
docker stop "$gateway_id"
docker compose down --remove-orphans
```

The same expected response applies on Gregale:

```json
{
  "lookup": "catalog:book",
  "updates": ["listed", "in_stock", "reserved"],
  "stream_status": "OK",
  "missing_status": "NotFound"
}
```

That is more evidence than a `200`. The gateway verifies the unary reply, the `NotFound` status from a missing item, all three stream messages in order and successful end-of-stream status. If the catalog cannot be reached, `/demo` responds with 502 rather than returning a canned receipt. The public response is JSON; the streaming RPC is only on the private connection.

## Review a new Gregale project before deploying

Use a disposable Hobby-or-higher workspace with enough space for two apps and two builds. Give the project and its apps a unique prefix. Confirm they do not already exist before you apply. A network or permission error is not proof that a name is unused.

```sh
slug="grpc-demo-$(openssl rand -hex 6)"
gregale deploy --project --project-slug "$slug" --prefix "$slug-" --source=worktree --dry-run
```

Stop unless the plan lists exactly two **new** workloads: a key-protected `gateway` and an internal `catalog` on protocol `grpc`. If the planner shows only one root workload, first check that the root `compose.yaml` and both Dockerfiles were included in the upload. For example, a root `.dockerignore` that keeps Go files but drops Compose turns the source into a single-app plan. The example's ignore file keeps both the project manifest and the Dockerfiles.

After checking the plan:

```sh
gregale deploy --project --project-slug "$slug" --prefix "$slug-" --source=worktree --wait --timeout 10m
gregale project get "$slug" --json
gregale app get "$slug-gateway" --json
gregale app get "$slug-catalog" --json
```

Record the three exact IDs and use the HTTPS URL returned for the gateway, not a guessed domain. Verify that the catalog reports internal ingress and has no public route. The authenticated call below is for the specific confirmed Gregale-hosted gateway only. Do not send the token to custom hosts or follow redirects:

```sh
# Set GATEWAY_URL to the exact platform URL returned for your gateway.
printf 'header = "Authorization: Bearer %s"\n' "$GREGALE_TOKEN" |
  curl --config - --fail-with-body --max-time 25 "${GATEWAY_URL%/}/demo"
```

Compare the complete response with the expected JSON. Also try the gateway without the key and confirm the edge rejects it. The catalog is private because of its ingress settings, not because the gateway needs a key.

Clean up the test apps first, then delete the project metadata. Compare the latest IDs against the receipts before deleting. [Deleting the project alone](/docs/multi-service) does not delete its apps.

## Can clients connect to gRPC directly over the public hostname?

This guide is for **internal gRPC**, not public native gRPC. Public gRPC needs a front door that preserves gRPC trailers. On Gregale's current Cloudflare Tunnel app front, a response can carry the data but lose the final status that ordinary gRPC clients require. See the [public gRPC limitations](/docs/networking#public-grpc). For long internal streams, set client deadlines and implement reconnect or resume if your protocol needs it; this example verifies only a short, finite stream.
