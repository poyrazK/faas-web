**A gRPC client opens one connection and keeps it, so a normal load balancer
sends all its calls to one replica. In our test, one replica of three got all 627
calls. Adding replicas later changed nothing. You need something that spreads
calls, not connections: a proxy that understands gRPC, or `round_robin` in the
client.**

| One client, three replicas                | Calls per replica |
| ----------------------------------------- | ----------------- |
| Through a TCP load balancer               | 0 / 627 / 0       |
| Same, with three client connections       | 419 / 0 / 210     |
| Client default, all three addresses known | 917 / 0 / 0       |
| Client with `round_robin`                 | 304 / 305 / 305   |
| Through nginx with `grpc_pass`            | 202 / 201 / 201   |
| TCP, server closes connections after 3 s  | 352 / 371 / 220   |

## What we tested

On 22 December 2026 we ran three copies of a small gRPC server on a laptop, with
Python's grpcio 1.86, and counted the calls each one handled. The TCP load balancer
passes each new connection to a replica, as a Kubernetes Service does. The gRPC
proxy was nginx 1.31.

It wasn't a Kubernetes cluster, and each row is one short run. The totals differ
because the runs did. Look at how the calls are shared out.

## Why it happens

HTTP/1 clients open many connections, so a balancer that spreads connections also
spreads requests. gRPC uses HTTP/2, which carries many calls over one connection.
The balancer makes one decision, at the start, and it holds until the connection
closes.

That explains three things that people see:

- **Scaling out doesn't help.** We started with one replica and added two after six
  seconds. Over the full 24 seconds, all 2,314 calls stayed on the first.
- **One replica is hot, the others idle.** Autoscaling sees the average and may add
  even more idle replicas.
- **A restart seems to fix it.** Clients connect again and land somewhere else. The
  problem comes back.

More connections aren't a real fix either. With three, one of our replicas still
got nothing.

## Three ways to fix it

### 1. A proxy that understands gRPC

The proxy accepts the connection and chooses a replica for every call. Clients stay
as they are.

```nginx
upstream grpc_app {
    server app-1:50051;
    server app-2:50051;
    server app-3:50051;
}
server {
    listen 8080;
    http2 on;
    location / { grpc_pass grpc://grpc_app; }
}
```

In Kubernetes this is a service mesh or a gateway that supports gRPC. It is one
more thing in the path, but it works for clients in every language, and for those
you don't control.

### 2. `round_robin` in the client

The client connects to all replicas and takes turns:

```python
import json, grpc

channel = grpc.insecure_channel(
    "dns:///shop-headless.default.svc.cluster.local:50051",
    options=[("grpc.service_config", json.dumps(
        {"loadBalancingConfig": [{"round_robin": {}}]}
    ))],
)
```

It needs a name that returns every replica's address. In Kubernetes that is a
headless Service, with `clusterIP: None`. With a normal Service the client sees one
address, and `round_robin` has nothing to choose from.

The default policy, `pick_first`, uses the first address that answers. Even with
three addresses, one replica got all 917 calls.

New replicas are the weak point. The client asks DNS again mostly when a connection
breaks. So combine this with the next setting.

### 3. Limit how long a connection lives

The server can close connections after a while, and clients connect again:

```python
server = grpc.server(pool, options=[
    ("grpc.max_connection_age_ms", 300_000),
    ("grpc.max_connection_age_grace_ms", 30_000),
])
```

Running calls get the grace time to finish. We saw no errors in our test. But on
its own this isn't load balancing: with a single client, one replica did all the
work for three seconds, then another. With many clients it evens out. Use it to let
new replicas join, with minutes instead of seconds.

## Which to pick

| Your case                              | Pick                                     |
| -------------------------------------- | ---------------------------------------- |
| You control the clients, few languages | `round_robin` and a connection age limit |
| Many languages, or outside clients     | A gRPC-aware proxy                       |
| You already run a service mesh         | Use it, change nothing else              |
| Hundreds of clients, small calls       | A connection age limit may be enough     |
| Long streams                           | A proxy, and a limit on stream length    |

A stream is one call. No balancer can move it while it is open. If streams last for
hours, end them from time to time and let clients reconnect.

If you don't need streaming or a shared schema, plain HTTP avoids the whole
problem.

## Verify it

Let each replica send its name as response metadata, then count from **one**
channel:

```python
from collections import Counter

seen = Counter()
for _ in range(300):
    _, call = stub.GetItem.with_call(request)
    seen[dict(call.initial_metadata())["replica"]] += 1
print(seen)
```

Then add a replica while it runs and see how long it takes to get its share. A test
that opens a new connection for each call hides the problem.

## On Gregale

Gregale (we run it) hosts gRPC services on paid plans and puts its own proxy in
front of the instances, so your client needs only one address. One instance takes
up to 80 calls at once before another starts. We haven't measured how evenly one
client's calls are shared between several instances there, so run the count above if
that matters to you. Streams end after about 15 minutes, so clients must reconnect. If your streams run for hours, or you
already have a service mesh, Kubernetes or an always-on server is the better place.

Related: [where to host a gRPC API](/articles/where-to-host-grpc-api), [gRPC vs REST
for internal services](/articles/grpc-vs-rest-internal-services) and [gRPC status
codes](/articles/grpc-status-codes-http-mapping).

Sources: our test; gRPC on [load
balancing](https://grpc.io/blog/grpc-load-balancing/),
[performance](https://grpc.io/docs/guides/performance/) and [name
resolution](https://grpc.io/docs/guides/custom-name-resolution/); [gRPC on
Kubernetes](https://kubernetes.io/blog/2018/11/07/grpc-load-balancing-on-kubernetes-without-tears/);
[nginx gRPC module](https://nginx.org/en/docs/http/ngx_http_grpc_module.html).
Checked 22 December 2026.
