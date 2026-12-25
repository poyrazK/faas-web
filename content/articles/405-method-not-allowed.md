**A 405 Method Not Allowed means the URL exists, but not for the HTTP method
you used**: a `POST` to a route that only takes `GET`, a `DELETE` the API
doesn't support, or a `GET` from a browser to a route that only takes `POST`.
Send a method the URL accepts, or add the method to the route if you own the
server. The `Allow` header on the response lists what it accepts:

```sh
$ curl -i -X POST https://api.example.com/reports
HTTP/1.1 405 Method Not Allowed
allow: GET, HEAD
```

| What you did                                            | Most likely cause                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Opened an API URL in the browser                        | The address bar always sends `GET`, and the route takes `POST`                        |
| Sent a `POST`, but the log shows a `GET`                | [A redirect changed the method](#2-a-redirect-turned-the-post-into-a-get)             |
| `{"detail":"Method Not Allowed"}`                       | [FastAPI or Starlette](#fastapi-detailmethod-not-allowed)                             |
| Works in `curl`, fails in the browser with a CORS error | [The `OPTIONS` preflight isn't handled](#4-a-cors-preflight-the-server-doesnt-handle) |
| An HTML page that says "405 Not Allowed" and `nginx`    | [A `POST` to a static file](#3-a-post-to-a-static-file)                               |
| Your uptime monitor reports 405 and the page works      | The monitor sends `HEAD`, and the route only takes `GET`                              |

## FastAPI: `{"detail":"Method Not Allowed"}`

FastAPI sends this body when the path matches a route and the method doesn't.
We ran the usual mistakes against FastAPI 0.168 and Starlette 1.11 on 25
December 2026:

| Request                                                          | Result                                     |
| ---------------------------------------------------------------- | ------------------------------------------ |
| `GET /items` in a browser, route is `@app.post("/items")`        | 405, `allow: POST`                         |
| `POST /users/search`, only `@app.get("/users/{id}")` exists      | 405, `allow: GET`: `{id}` matched `search` |
| `POST /api/items`, `StaticFiles` mounted at `/` before the route | 405, `allow: GET, HEAD`                    |
| `POST /items`, the route is `/api/items`, `StaticFiles` at `/`   | 405, not 404                               |
| `HEAD /reports`, route is `@app.get("/reports")`                 | 405, `allow: GET`                          |
| `OPTIONS /items` from a browser, no CORS middleware              | 405, `allow: POST`                         |
| `DELETE /things`, with separate `GET` and `POST` functions       | 405, `allow: GET`: `POST` isn't listed     |

The last row is worth knowing: with one function per method, the `Allow` header
names only the first match, so check the code or `/docs` before you trust it.

**You opened a `POST` route in the browser.** This is the most common one. Try
it from the interactive page at `/docs`, or with `curl`:

```sh
curl -X POST http://127.0.0.1:8000/items -H 'content-type: application/json' -d '{"name":"mug"}'
```

**Static files catch the request.** A mount at `/` answers every path that no
earlier route matched, and it only accepts `GET` and `HEAD`. Register the API
first and the mount last. A wrong prefix still gives 405 instead of 404, so
compare the full path too, including what `include_router(prefix=...)` adds:

```python
app = FastAPI()
app.include_router(api_router, prefix="/api")          # first
app.mount("/", StaticFiles(directory="dist", html=True))  # last
```

**A frontend on another origin calls the API.** Add the CORS middleware, and
the preflight returns 200:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],
    allow_methods=["*"],
    allow_headers=["*"],
)
```

**A health check or uptime monitor sends `HEAD`.** `@app.get` doesn't add
`HEAD`. Accept both on that route:

```python
@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    return {"ok": True}
```

**It works locally and fails after you deploy.** Look at the method in the
server's log. If it shows `GET` where you sent `POST`, the client called
`http://` and the platform redirected it to `https://`. Use the `https://` URL
in the client.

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
  405 and an `Allow` header. See [the FastAPI section](#fastapi-detailmethod-not-allowed).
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

We sent a `POST` with a body through each kind of redirect:

| Client                          | After a 301 or 302           | After a 307 or 308   |
| ------------------------------- | ---------------------------- | -------------------- |
| `fetch` in Node.js              | `GET`, no body               | `POST` with the body |
| Python `requests`               | `GET`, no body               | `POST` with the body |
| `httpx` with `follow_redirects` | `GET`, no body               | `POST` with the body |
| `curl -L -d ...`                | `GET`, no body               | `POST` with the body |
| `curl -L -X POST -d ...`        | `POST`, **without the body** | `POST` with the body |

The last row explains some confusing tests: `-X POST` forces the method on
every hop, so `curl` gets past the 405 that your app's client hits.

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

1. **Read the `Allow` header.** It lists what the URL accepts. RFC 9110 requires
   it on every 405.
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
checked on 8 December 2026. FastAPI's guides to [static files](https://fastapi.tiangolo.com/tutorial/static-files/)
and [CORS](https://fastapi.tiangolo.com/tutorial/cors/) were checked on 25
December 2026, when we ran the FastAPI and redirect tests.
