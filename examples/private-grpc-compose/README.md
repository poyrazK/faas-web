# Private gRPC with Docker Compose

An HTTP gateway calls an internal Go gRPC catalog with a unary request and a finite server stream. The gateway also checks a missing item returns gRPC `NotFound`; it fails the probe if the stream does not finish with success. The probe returns JSON, not public gRPC. The [draft walkthrough](../../content/drafts/deploy-private-grpc-docker-compose.md) covers a fresh hosted deploy and cleanup.

## Run the test

With Go 1.25+:

```sh
go mod verify
go test -buildvcs=false -count=1 -v ./...
```

The test starts an actual gRPC listener on loopback TCP, configures the gateway with an injected-style H2C binding, and checks the entire HTTP JSON receipt. It then shuts down the catalog and requires 502 on the next probe. It also verifies that an HTTPS binding is not silently downgraded.

## Run both containers

```sh
docker compose up --build -d --wait catalog
gateway_id=$(docker compose run --detach --rm --build --publish 127.0.0.1:8080:8080 gateway)
curl --fail-with-body --max-time 25 http://127.0.0.1:8080/demo
docker stop "$gateway_id"
docker compose down --remove-orphans
```

The catalog listens only inside the Compose network; it has no host port. The local `compose run` command publishes the gateway only on loopback; don't add `--service-ports` or start the gateway via plain `compose up` on a shared machine. On Gregale, the corresponding HTTP listener is key-protected and the gRPC catalog is internal. A Compose dry run should find both workloads. If it sees only one root workload, check the manifest and the context ignore rules before deploying.

The current draft makes no claim about direct native gRPC to a public Gregale URL, private HTTPS, cross-project traffic, or streaming during a rollout.
