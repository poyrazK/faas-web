**For high-volume calls between your own services, choose gRPC for the
contract, not for speed you haven't measured. In our Node test, plain
HTTP/1.1 JSON handled 24–26k lookups a second over warm connections,
against 7.8–9.8k for gRPC, although the protobuf message was 2.6 times
smaller. gRPC wins on a typed schema shared by every language, deadlines,
and streaming. Measure your own stack before you switch for throughput.**

```proto
syntax = "proto3";
package customers.v1;

service Customers {
  rpc GetCustomer(GetCustomerRequest) returns (Customer);
}
message GetCustomerRequest { string id = 1; }
message Customer {
  string id = 1;
  string email = 2;
  int64 balance_cents = 3;
  repeated Item recent_items = 4;
}
message Item { string sku = 1; int32 qty = 2; int64 price_cents = 3; }
```

```js
// Node: keep field names as written, on both sides
const def = protoLoader.loadSync('customers.proto', { keepCase: true, longs: String });
```

## What we saw

`@grpc/grpc-js` 1.14.7 with `@grpc/proto-loader` 0.8.1 over HTTP/2
without TLS, against `node:http` with HTTP/1.1 and JSON, both on Node 26.5,
on 20 December 2026. Client and servers ran on one machine over loopback.
The call looked up a customer with 10 fields, 3 tags and 10 recent items:
665 bytes as JSON, 250 bytes as protobuf.

| Test                                            | REST, HTTP/1.1 JSON      | gRPC                      |
| ----------------------------------------------- | ------------------------ | ------------------------- |
| Warm connections, 32 concurrent (3 runs)        | 23,900–25,600 req/s      | 7,800–9,800 req/s         |
| Same, p50 / p99                                 | 0.9–1.0 ms / 4.9–8.5 ms  | 2.6–3.1 ms / 10.8–16.3 ms |
| One at a time                                   | 5,621 req/s, p99 0.93 ms | 2,871 req/s, p99 1.68 ms  |
| New connection per call, 32 concurrent (2 runs) | 5,200–7,200 req/s        | 1,570–1,660 req/s         |
| Message size                                    | 665 bytes                | 250 bytes                 |

Encoding alone didn't explain the gap. Per message, JSON encoded in 0.8 µs
and decoded in 2.4 µs; protobufjs 8.8.1 encoded in 2.1 µs and decoded in
1.7–1.9 µs, a few microseconds against calls that took milliseconds. Most
of the gap came from the rest of the call path in grpc-js. Creating a new
gRPC client per call was the worst case of all, at about 18 ms p50, so
reuse one channel per process.

We didn't measure Go, Java or .NET, whose gRPC stacks are different code;
the ranking there may differ.

The most expensive problem wasn't speed. proto-loader converts field names
to camelCase by default, so our check of `recent_items` threw "Cannot read
properties of undefined". Worse, protobufjs given a snake_case object
without `keepCase` dropped `balance_cents` and `recent_items` without an
error and sent a 69-byte message. Set `keepCase: true` on every side, and
test that a round trip keeps every field.

## Why gRPC is chosen, and when it backfires

### 1. The contract is the benefit

One `.proto` file generates clients for every language, and a removed
field is a compile error rather than a runtime `undefined`. REST gets
close with OpenAPI and generated clients.

### 2. Deadlines and streaming are built in

A gRPC call carries its deadline to the server, and streaming RPCs suit
feeds and long jobs. With REST you add timeouts per hop yourself.

### 3. Browsers and proxies need extra work

Browsers can't speak gRPC directly; gRPC-Web needs a translating proxy.
Every proxy on the path must pass HTTP/2 trailers, or clients lose the
final `grpc-status`.

## Side by side

Checked 20 December 2026, against the [gRPC
docs](https://grpc.io/docs/what-is-grpc/core-concepts/) and the [grpc-js
README](https://github.com/grpc/grpc-node/tree/master/packages/grpc-js):

| Criterion       | REST with JSON             | gRPC                                   |
| --------------- | -------------------------- | -------------------------------------- |
| Schema          | OpenAPI, optional          | `.proto`, required                     |
| Payload         | Text, readable with `curl` | Binary, needs `grpcurl` and the schema |
| Streaming       | SSE, WebSocket             | Client, server and bidirectional       |
| Deadlines       | Per-hop timeouts you add   | Propagated with the call               |
| Browsers        | Direct                     | Through gRPC-Web                       |
| Node throughput | Higher in our test         | Lower in our test                      |

## On Gregale

An app serves gRPC when deployed with `--app-protocol grpc`, or
`x-gregale-app-protocol: grpc` in Compose, listening on `$PORT` with h2c.
Gregale ends TLS at its edge, and unary and streaming calls work; gRPC
needs Hobby or above. Between Compose services, a bare `host:port` in
`environment:` that names a sibling is rewritten to its private address, so a
plaintext gRPC channel reaches it without TLS setup. A streaming RPC
between services ends after about 15 minutes, so clients should reconnect
and resume. A call to a parked service wakes it. See
[networking](/docs/networking) and [calls between Compose
services](/docs/compose-service-calls).

Related: [where to host a gRPC API](/articles/where-to-host-grpc-api), [why one gRPC replica gets all the traffic](/articles/grpc-load-balancing), [gRPC status codes and HTTP mapping](/articles/grpc-status-codes-http-mapping), [private microservice networking without a VPC](/articles/private-microservice-networking-no-vpc), [chained cold starts](/articles/chained-cold-starts-wake-services-together) and [GraphQL rate limiting by query cost](/articles/graphql-rate-limiting-query-cost).

Sources: the gRPC docs and grpc-js README linked above, checked 20
December 2026. Results reproduced locally with `@grpc/grpc-js` 1.14.7,
`@grpc/proto-loader` 0.8.1, protobufjs 8.8.1 and Node 26.5.
