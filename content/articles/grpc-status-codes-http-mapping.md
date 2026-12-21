**There are two mappings, one for each direction, and they don't round-trip.**
A gRPC status turned into JSON over HTTP, by grpc-gateway, Connect or a
transcoding proxy, follows the `google.rpc.Code` table: `NOT_FOUND` becomes
404, `UNAVAILABLE` 503, `UNAUTHENTICATED` 401. A plain HTTP error that a gRPC
client receives from a proxy follows the gRPC spec's much shorter table, in
which a 404 becomes `UNIMPLEMENTED` and a 429, 502, 503 or 504 all become
`UNAVAILABLE`, the one code clients retry.

On the wire, a real gRPC error isn't an HTTP error at all. It is an HTTP/2
200 with the status in a trailer:

```text
$ curl -si --http2-prior-knowledge -H 'content-type: application/grpc' \
    --data-binary @req.bin http://127.0.0.1:50061/demo.Fail/Do
HTTP/2 200
content-type: application/grpc
grpc-status: 5
grpc-message: demo failure NotFound
```

The response had no body and no separate trailers block: an error with no
messages is sent "Trailers-Only", with the status in the headers.

## gRPC status to HTTP

Measured with grpc-gateway v2.35.0's `runtime.HTTPError`, which generated
gateway handlers call, on 20 December 2026. Connect's protocol table,
checked the same day, gives the same HTTP status for all 16 codes.

| Code | Name                  | HTTP | Typical meaning                              |
| ---- | --------------------- | ---- | -------------------------------------------- |
| 1    | `CANCELLED`           | 499  | The client gave up                           |
| 2    | `UNKNOWN`             | 500  | An error with no better code                 |
| 3    | `INVALID_ARGUMENT`    | 400  | Bad input, whatever the system state         |
| 4    | `DEADLINE_EXCEEDED`   | 504  | Ran out of time; it may still have happened  |
| 5    | `NOT_FOUND`           | 404  | The thing doesn't exist                      |
| 6    | `ALREADY_EXISTS`      | 409  | Create of something that exists              |
| 7    | `PERMISSION_DENIED`   | 403  | Known caller, not allowed                    |
| 8    | `RESOURCE_EXHAUSTED`  | 429  | Quota or rate limit                          |
| 9    | `FAILED_PRECONDITION` | 400  | Not in a state to do this; don't retry as is |
| 10   | `ABORTED`             | 409  | Concurrency conflict; retry the transaction  |
| 11   | `OUT_OF_RANGE`        | 400  | Past the end, such as a page past the last   |
| 12   | `UNIMPLEMENTED`       | 501  | Method not implemented or not enabled        |
| 13   | `INTERNAL`            | 500  | A broken invariant                           |
| 14   | `UNAVAILABLE`         | 503  | Try again; the one code safe to retry        |
| 15   | `DATA_LOSS`           | 500  | Unrecoverable data loss or corruption        |
| 16   | `UNAUTHENTICATED`     | 401  | No valid credentials                         |

grpc-gateway's JSON body carries the numeric code:
`{"code":5,"message":"demo failure NotFound"}`. Connect's carries
it as a lowercase string, `{"code":"not_found",…}`.

## HTTP to gRPC status

When a gRPC client gets an HTTP response without `grpc-status`, usually an
HTML error page from a load balancer or proxy, it makes up a status from
the HTTP code. We pointed a grpc-go 1.86.0 client, with a retry policy for
`UNAVAILABLE` and 4 attempts, at a server that returned each code:

| HTTP from the proxy | Client sees         | Retried |
| ------------------- | ------------------- | ------- |
| 400                 | `INTERNAL`          | No      |
| 401                 | `UNAUTHENTICATED`   | No      |
| 403                 | `PERMISSION_DENIED` | No      |
| 404                 | `UNIMPLEMENTED`     | No      |
| 429                 | `UNAVAILABLE`       | 4 times |
| 500                 | `UNKNOWN`           | No      |
| 502, 503, 504       | `UNAVAILABLE`       | 4 times |

After the last attempt the error read
`max retries exhausted: failed after 4 attempts: rpc error: code = Unavailable desc = …`.
Against the real gRPC server, every code arrived as itself and only
`UNAVAILABLE` was retried.

## Where this goes wrong

### 1. A gateway timeout is retried as if nothing happened

A proxy's 504 becomes `UNAVAILABLE`, and the client retries it. The
server may have finished the first call. Make non-idempotent methods safe
to repeat with a request id, or leave them out of the retry policy.

### 2. A 404 from a proxy looks like a missing method

`UNIMPLEMENTED` from a client usually means a wrong path, a proxy route
that doesn't exist, or a proxy that speaks HTTP/1.1 only. Check the URL
and that the proxy forwards HTTP/2.

### 3. Errors without trailers

A proxy that drops HTTP/2 trailers delivers the response without
`grpc-status`, and clients fail the call even when the server succeeded.

### 4. Returning `UNKNOWN` or `INTERNAL` for everything

Clients and dashboards can only act on the code. Return `INVALID_ARGUMENT`
or `FAILED_PRECONDITION` for caller errors so they aren't paged as server
errors, and `UNAVAILABLE` only when a retry can succeed.

## On Gregale

Deploy a gRPC server with `--app-protocol grpc`; it listens with HTTP/2
without TLS (h2c) on `$PORT`, and Gregale ends TLS at its edge. gRPC needs
the Hobby plan or above, and gRPC-Web requests are not translated. Your
app's own statuses and trailers pass through unchanged. When Gregale
itself refuses a call, for a missing token, a rate limit, a timed-out wake
or maintenance, the client gets a gRPC status rather than an HTML page,
with the reason in `grpc-message`. That mapping is Gregale's own and
differs from the spec table above:

| Gregale refusal (HTTP) | gRPC status          |
| ---------------------- | -------------------- |
| 401                    | `UNAUTHENTICATED`    |
| 404, 410               | `NOT_FOUND`          |
| 408, 504               | `DEADLINE_EXCEEDED`  |
| 413, 431, 429          | `RESOURCE_EXHAUSTED` |
| 502, 503               | `UNAVAILABLE`        |

So a rate-limited call is not retried by an `UNAVAILABLE`-only retry
policy. Streams end after about 15 minutes, and a stream with no messages
for about 100 seconds is closed at the edge; send a no-op message at least
every 60 seconds.

Related: [where to host a gRPC API](/articles/where-to-host-grpc-api),
[HTTP status codes](/articles/http-status-codes),
[504 Gateway Timeout](/articles/504-gateway-timeout) and
[499 Client Closed Request](/articles/499-client-closed-request).

Sources: gRPC's [status codes](https://grpc.io/docs/guides/status-codes/)
and [HTTP to gRPC status mapping](https://github.com/grpc/grpc/blob/master/doc/http-grpc-status-mapping.md),
[grpc-gateway](https://github.com/grpc-ecosystem/grpc-gateway) and the
[Connect protocol](https://connectrpc.com/docs/protocol), checked 20
December 2026. Mappings reproduced locally with grpc-go 1.86.0 and
grpc-gateway v2.35.0.
