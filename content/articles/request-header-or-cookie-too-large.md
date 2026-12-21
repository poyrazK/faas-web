**`400 Bad Request: Request Header Or Cookie Too Large` is nginx refusing a
request because one header line, almost always `Cookie`, is bigger than its
buffer.** nginx's default is 8 KB for a single header line. A browser hits it
when a site, or every subdomain sharing its parent domain, has piled up
cookies. As a visitor, clear that site's cookies and reload. As the owner,
find what fills the header. In the browser console on the site:

```javascript
document.cookie
  .split('; ')
  .map((c) => [c.split('=')[0], c.length])
  .sort((a, b) => b[1] - a[1]);
```

That lists the cookies JavaScript can read, largest first. `HttpOnly` cookies
don't appear, so compare the total with the `Cookie` request header in the
network panel. Session cookies that hold a whole token, analytics cookies set
on the parent domain, and many copies of one cookie with different paths are
the usual culprits.

## What servers do with large headers

The same problem shows up with different statuses depending on which server
refuses the request first:

| Server                                           | Limit                                                         | What the client gets                              |
| ------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------- |
| nginx                                            | `large_client_header_buffers 4 8k`: one header line over 8 KB | `400 Request Header Or Cookie Too Large`          |
| Node.js `http`                                   | 16 KiB for all headers together                               | `431 Request Header Fields Too Large`, empty body |
| Heroku router                                    | 8,192 bytes per header line                                   | The request is dropped before it reaches a dyno   |
| AWS Application Load Balancer                    | 16 KB per header, 64 KB for all request headers               | `400`                                             |
| Google global external Application Load Balancer | 60 KiB of request headers                                     | `431` or a reset stream                           |
| Cloudflare proxy                                 | 128 KB for all request headers                                | An error from Cloudflare before your origin       |

Limits checked 18 December 2026. Node 26 answered an 8,000-byte cookie with
`200` and a 17,000-byte cookie with `431 Request Header Fields Too Large` the
same day; `http.maxHeaderSize` reported `16384`.

## Common causes

### 1. The session is stored in the cookie

Signed-cookie sessions and JWT session cookies grow with everything put in
them: roles, profile fields, provider tokens. Browsers cap a single cookie at
about 4 KB, so libraries such as Auth.js split a large session into numbered
chunks (`session-token.0`, `.1`, …). Together they can exceed a proxy's 8 KB
line. Store the session server-side and keep only its ID in the cookie, or
drop the access and refresh tokens from the session payload.

### 2. Cookies on the parent domain

A cookie set for `.example.com` goes to `app.example.com`, `api.example.com`
and every other subdomain. Marketing tools, A/B testing and analytics scripts
on the main site can fill the header for an API that never reads them. Set
cookies on the exact host that needs them, without a `Domain` attribute, and
serve the API from a host that doesn't share the marketing cookies.

### 3. Duplicate cookies with different paths

A cookie set once with `Path=/` and again with `Path=/app` is sent twice. Code
that sets the same name from several routes collects copies. List
`document.cookie` and look for repeated names. Set each cookie with one
explicit `Path=/`.

### 4. A large `Authorization` header

A bearer token with many claims can pass 8 KB without any cookies. Put
permissions behind a lookup instead of inside the token, or raise the limit on
the proxy you run.

### 5. The proxy's limit is lower than the app's

If you run nginx yourself and need larger headers, raise the buffer in the
`http` or `server` block:

```nginx
large_client_header_buffers 4 16k;
```

Raise it only as far as you need: every connection can use these buffers.
For Node, `node --max-http-header-size=32768 server.js` raises the 16 KiB
limit. Every hop between the browser and the app has its own limit, and the
smallest one wins.

## Running behind Gregale

- **A WAF rule may answer first.** With a [WAF rule](/articles/add-owasp-waf-to-api-without-code)
  in `warn` or `block`, a header value over 4 KiB or more than 16 KiB of
  headers counts as a detection (`uninspected-headers`) because Gregale
  doesn't inspect past those sizes. `block` answers `403`, `warn` adds
  `X-WAF-Warning`. A long `Cookie` header made of ordinary-sized cookies is
  measured cookie by cookie and checked, not refused. If your app really
  receives large tokens, keep the rule in `observe` for those paths.
- **Find which layer refused the request.**
  `gregale edge rule events --app my-api --request-id <request-id>` shows what
  the edge rules did with one request. A `431` with an empty body and no edge
  event usually comes from your app's own server, such as Node's 16 KiB limit.
  See [fix WAF false positives](/docs/waf-false-positives).

Related: [400 Bad Request](/articles/400-bad-request),
[413 Request Entity Too Large](/articles/413-request-entity-too-large) for
large bodies, and [fixing CORS errors](/articles/fix-cors-errors-without-changing-backend-code).

Sources: nginx's [`large_client_header_buffers`](https://nginx.org/en/docs/http/ngx_http_core_module.html#large_client_header_buffers),
Node.js [`http.maxHeaderSize`](https://nodejs.org/api/http.html#httpmaxheadersize),
[Heroku HTTP routing](https://devcenter.heroku.com/articles/http-routing),
[AWS Application Load Balancer quotas](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-limits.html),
[Google Cloud load balancing quotas](https://docs.cloud.google.com/load-balancing/docs/quotas),
Cloudflare's [connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/)
and MDN's [`Set-Cookie`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie),
checked 18 December 2026. The Node 26 statuses were reproduced the same day.
