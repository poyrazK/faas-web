**A 405 Method Not Allowed means the URL exists, but not for the HTTP method
you used**: a `POST` to a route that only takes `GET`, a `DELETE` the API
doesn't support. The server must list the methods it does accept in an
`Allow` header. To fix it, send one of those methods, or add the method to the
route if you own the server.

RFC 9110 requires the `Allow` header on every 405. Read it first:

```sh
$ curl -i -X POST https://api.example.com/reports
HTTP/1.1 405 Method Not Allowed
allow: GET, HEAD
```

## 405 vs 404 vs 501

| Status                     | Meaning                                                         |
| -------------------------- | --------------------------------------------------------------- |
| **405 Method Not Allowed** | The URL exists, but this method isn't supported on it           |
| **404 Not Found**          | Nothing at this URL; some frameworks also use it for a 405 case |
| **501 Not Implemented**    | The server doesn't support this method at all, on any URL       |

## Common causes

### 1. The route is registered for another method

Frameworks match the method as well as the path:

- **Flask** routes answer only `GET` (plus `HEAD` and `OPTIONS`) unless you
  pass `methods`: `@app.route("/reports", methods=["GET", "POST"])`.
- **FastAPI and Starlette** answer a known path with an unknown method with
  405 and an `Allow` header; FastAPI's body is
  `{"detail": "Method Not Allowed"}`.
- **Django** sends 405 from `require_http_methods` and from class-based views
  that don't define a handler for the method.
- **Express** doesn't send 405. A known path with an unhandled method falls
  through to its 404 page, `Cannot POST /reports`. If an Express app answers
  404 for a path you know exists, check the method.

### 2. A redirect turned the POST into a GET

Browsers and many HTTP clients follow a 301 or 302 redirect with `GET`, even
when the original request was a `POST`. A form that posts to
`http://example.com/signup` gets redirected to HTTPS, arrives as a `GET`, and
the POST-only route answers 405. The same happens with a trailing-slash
redirect from `/signup` to `/signup/`. Post to the final URL, or redirect with
307 or 308, which keep the method and body.

### 3. A POST to a static file

nginx serves static files only for `GET` and `HEAD`, and answers anything
else with its "405 Not Allowed" page. This hits a form on a static site that
posts back to its own HTML page, or a `location` that serves a file where the
`POST` was meant for the app. Send the form to the app's endpoint, or proxy
that path to the app.

### 4. A CORS preflight the server doesn't handle

Before a cross-origin request with a JSON body or a custom header, the browser
sends an `OPTIONS` preflight. A server that doesn't answer `OPTIONS` on that
path sends 405, and the browser reports it as a CORS error, not a 405. Use
your framework's CORS middleware, which answers preflights for you.

### 5. An MCP server without a GET stream

In the Model Context Protocol's Streamable HTTP transport, a client may open a
`GET` stream on the MCP endpoint. A server that doesn't offer one must answer
405, and clients treat that as normal. A 405 on `GET /mcp` with working
`POST` calls is not an error.

## Find the cause

1. **Read the `Allow` header.** It lists what the URL accepts.
2. **Check what method actually arrived.** The server's access log shows it.
   A `GET` where you sent a `POST` means a redirect changed it; `curl -v -L`
   shows each hop.
3. **Check the route definition** for the methods it registers.

A client shouldn't retry a 405 with the same method: it fails the same way.

## 405s on Gregale

Gregale passes every method through to your app, and your app's 405 responses
through unchanged: none of Gregale's [edge responses](/docs/edge-rules#responses-from-the-edge)
use 405, so a 405 on a Gregale app comes from your code or framework.

For CORS, a [`cors` edge rule](/docs/edge-rules#cors) answers browser preflights at
the edge with 204 and adds the CORS headers to your app's responses, so the
app needs no `OPTIONS` handler. A preflight answered at the edge also doesn't
wake a sleeping app.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-405-method-not-allowed),
[Flask's quickstart](https://flask.palletsprojects.com/en/stable/quickstart/#http-methods),
Starlette's [routing source](https://github.com/encode/starlette/blob/master/starlette/routing.py),
Express's [finalhandler](https://github.com/pillarjs/finalhandler),
nginx's [static module source](https://github.com/nginx/nginx/blob/master/src/http/modules/ngx_http_static_module.c)
and the [MCP transports specification](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports),
checked on 8 December 2026.
