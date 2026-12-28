**An MCP server behind Nginx usually streams fine with the default proxy
settings. In our test, Nginx 1.31.11 forwarded every progress event as it
arrived, because the official TypeScript and Python SDKs both send
`X-Accel-Buffering: no`. Four setups broke it. With gzip on event streams and
buffering on, Nginx held every event until the tool finished: the first one
reached the client at 5,012 ms instead of 1,006 ms. A second Nginx in front
of the first broke it the same way. A tool that stayed silent past
`proxy_read_timeout` lost its connection at 60 s. Round robin across two
instances returned `404` on every other call.**

A location block that avoids all four:

```nginx
upstream mcp_pool {
  server 10.0.0.11:3000;
  server 10.0.0.12:3000;
}

# Route each session back to the instance that created it.
map $http_mcp_session_id $mcp_backend {
  ~^a-    10.0.0.11:3000;
  ~^b-    10.0.0.12:3000;
  default mcp_pool;
}

server {
  # listen, server_name and TLS as usual
  location /mcp {
    proxy_pass http://$mcp_backend;
    proxy_buffering off;
    gzip off;
    proxy_read_timeout 300s;
  }
}
```

The `map` needs session IDs that name their instance. With the TypeScript
SDK:

```ts
new StreamableHTTPServerTransport({
  sessionIdGenerator: () => `${process.env.INSTANCE}-${randomUUID()}`,
});
```

## What we saw

Our test used the TypeScript SDK 1.32.3 server with one tool. The tool sent
a progress notification every second and returned after 5 s. We called it
directly and through each Nginx setup, three runs each, with Node's `fetch`,
which asks for gzip, on 20 December 2026:

| Path                                                   | First progress event | Result         |
| ------------------------------------------------------ | -------------------- | -------------- |
| Direct to the server                                   | 1,004–1,006 ms       | 5,009–5,012 ms |
| Nginx, default proxy settings                          | 1,006–1,008 ms       | 5,011–5,015 ms |
| Nginx told to ignore `X-Accel-Buffering`               | 1,005–1,008 ms       | 5,011–5,016 ms |
| Nginx in front of Nginx, defaults                      | 1,005–1,007 ms       | 5,011–5,025 ms |
| gzip on `text/event-stream`, header honored            | 1,002–1,005 ms       | 5,010–5,013 ms |
| gzip on `text/event-stream`, header ignored            | 5,012–5,015 ms       | 5,012–5,015 ms |
| Outer Nginx with gzip, inner Nginx default             | 5,013–5,016 ms       | 5,013–5,016 ms |
| Same, inner adds `proxy_pass_header X-Accel-Buffering` | 1,003–1,006 ms       | 5,009–5,011 ms |
| Same, outer drops `text/event-stream` from gzip        | 1,003–1,006 ms       | 5,011–5,013 ms |
| gzip, header ignored, `proxy_buffering off`            | 1,004–1,006 ms       | 5,009–5,013 ms |

Ignoring the header is how Nginx sees a server that doesn't send it, such as
a hand-written SSE endpoint. In the delayed rows all five events arrived
together at the end, so the client saw a 5-second silence and then
everything.

Then we tested idle streams and sessions:

| Test                                                          | Result                                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Tool silent for 70 s, keepalive off, `proxy_read_timeout` 60s | Connection closed at 60,007 ms, no result; Nginx logged `upstream timed out` |
| Same, `proxy_read_timeout 1h`                                 | Result at 70,009 ms                                                          |
| Same tool, SDK default keepalive                              | `: keepalive` at 15, 30, 45 and 60 s; result at 70,006 ms                    |
| Two instances, round robin, 6 calls after `initialize`        | `200, 404, 200, 404, 200, 404` in 3 of 3 sessions                            |
| Two instances, routed by session ID prefix                    | 6 of 6 `200`, sessions created on both instances                             |
| Two instances, `ip_hash`                                      | 6 of 6 `200`, but every session landed on one instance                       |

## Why each setup breaks

### gzip holds events while buffering is on

Proxy buffering on its own didn't delay anything in our runs: Nginx passed
each event on as it read it, even with the SDK's header ignored. Adding gzip
did. With buffering on, the compressed output stayed in Nginx until the
response ended. With buffering off, through the header or
`proxy_buffering off`, it went out after each event. Nginx's default
`gzip_types` is only `text/html`, so this happens when a config adds
`text/event-stream` or uses `gzip_types *`.

### The outer proxy never sees the header

Nginx doesn't pass `X-Accel-...` headers from the upstream to its client by
default. In a chain, such as an edge Nginx in front of an app's Nginx or an
ingress controller, the outer one treats the stream as a normal response and
buffers it. Either pass the header on with `proxy_pass_header` or turn
buffering off on the outer proxy too.

### Silent streams hit `proxy_read_timeout`

The timeout counts time between two reads from the upstream, not the whole
response, and defaults to 60 s. Both official SDKs send a keepalive every
15 s, which resets it. A server with keepalive turned off, or a custom
one that writes nothing while a tool runs, loses the call at 60 s.

### Sessions live in one process

The `Mcp-Session-Id` the server returns from `initialize` points at state
held by that process. The MCP specification has a server answer `404` for a
session it no longer holds, and the client must then start over with a new
`initialize`. Round robin sends every other request to the instance that
never saw the session. `ip_hash` keeps sessions together, but every client
behind one NAT lands on the same instance.

A browser client that never receives the session ID at all has a different
problem: CORS, covered in [MCP Streamable HTTP CORS and session ID
errors](/articles/host-typescript-mcp-server-oauth-scale-to-zero#it-works-in-claude-code-and-fails-in-the-browser).

## Verify the fix

Call a tool that sends progress, ask for compression the way real clients
do, and timestamp each line:

```bash
curl -sN --compressed -X POST https://mcp.example.com/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -H "mcp-session-id: $SID" -H 'mcp-protocol-version: 2025-11-25' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"slow","arguments":{},"_meta":{"progressToken":1}}}' \
  | while IFS= read -r line; do printf '%s %s\n' "$(date +%T)" "$line"; done
```

Progress lines should arrive one per step, not all in the last second.
Without `--compressed`, curl doesn't ask for gzip and hides the gzip case.
Undo any change by removing the directive and reloading with
`nginx -s reload`.

## Defaults that matter

Checked 20 December 2026, against the Nginx [proxy
module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) and [gzip
module](https://nginx.org/en/docs/http/ngx_http_gzip_module.html) docs and
the source of the [TypeScript
SDK](https://github.com/modelcontextprotocol/typescript-sdk) 1.32.3 and the
[Python SDK](https://github.com/modelcontextprotocol/python-sdk) 2.4.0:

| Setting                         | Default                                       | Effect on an MCP stream                            |
| ------------------------------- | --------------------------------------------- | -------------------------------------------------- |
| `proxy_buffering`               | `on`                                          | Delayed events only together with gzip in our test |
| Upstream `X-Accel-Buffering`    | Honored                                       | `no` turns buffering off for that response         |
| `X-Accel-...` headers to client | Not passed                                    | A second proxy doesn't see the upstream's `no`     |
| `proxy_read_timeout`            | 60 s between reads                            | Closes streams that stay silent longer             |
| `gzip_types`                    | `text/html` only                              | Event streams are compressed only if you add them  |
| TypeScript SDK SSE responses    | `X-Accel-Buffering: no`, keepalive every 15 s | Safe behind one Nginx with defaults                |
| Python SDK SSE responses        | Same, through `sse-starlette`                 | Safe behind one Nginx with defaults                |

## On Gregale

On Gregale (we run it), there's no Nginx to configure: [MCP
hosting](/articles/mcp-server-hosting) runs the server as an app at `/mcp`,
and `gregale mcp server deploy` turns response streaming on and raises the
request timeout to 300 s (60 s on Hobby, up to 900 s on Scale). Before a new
version takes traffic, Gregale connects to it as an MCP client and lists its
tools; if that fails, the previous version keeps serving. Session state is
still yours: if you allow more than one instance, keep the server stateless
or store sessions outside the process.

Related: [MCP Streamable HTTP CORS and session ID
errors](/articles/host-typescript-mcp-server-oauth-scale-to-zero#it-works-in-claude-code-and-fails-in-the-browser), [MCP tools/list
timeouts after a deploy](/articles/monitor-mcp-server-readiness-tool-drift#when-a-tool-call-is-cut-off)
and [what an MCP server is](/articles/what-is-an-mcp-server).

Sources: measurements with Nginx 1.31.11, the MCP TypeScript SDK 1.32.3 and
Node 26.5 on one machine, 20 December 2026; the [MCP transports
specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).
