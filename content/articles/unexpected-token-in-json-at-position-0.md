**`Unexpected token '<', "<!DOCTYPE "... is not valid JSON` means your code
called `JSON.parse` or `response.json()` on an HTML page.** The `<` is the
first character of `<!DOCTYPE html>` or `<html>`. Older browsers and Node
versions word the same error as `Unexpected token < in JSON at position 0`.
The JSON code is fine. The request reached something that answered with a web
page: a 404 page, an error page, a login page, or your own app's `index.html`.
Look at what came back before parsing it:

```javascript
const res = await fetch('/api/users');
const body = await res.text();
const type = res.headers.get('content-type') ?? '';
if (!res.ok || !type.includes('application/json')) {
  throw new Error(`${res.status} ${type} from ${res.url}: ${body.slice(0, 200)}`);
}
const users = JSON.parse(body);
```

Then check the response's status, its final URL and its first 200 characters.
Together they usually name the cause. From a terminal, `curl -i` on the same
URL shows the status and headers above the body.

| What came back                                 | Likely cause                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `200` with your app's own `index.html`         | A single-page app fallback answered a path your API doesn't have   |
| `404` with an HTML page                        | The URL is wrong, often a relative path or a missing `/api` prefix |
| `200` with a login page, and `res.url` changed | The request was redirected to sign in and `fetch` followed it      |
| `500` with a framework's error page            | The API crashed and its debug page answered                        |
| `502`, `503` or `504` with a proxy's page      | The proxy in front couldn't reach the API in time                  |
| `204`, or an empty body                        | Nothing to parse: the error says `Unexpected end of JSON input`    |

## The forms it takes

Node 26 printed these on 18 December 2026. Chrome uses the same V8 wording:

```text
Unexpected token '<', "<!DOCTYPE "... is not valid JSON
Unexpected token '<', "<html><bod"... is not valid JSON
Unexpected token 'I', "Internal S"... is not valid JSON
Unexpected token 'e', "error code: 502" is not valid JSON
Unexpected end of JSON input
```

Firefox says `JSON.parse: unexpected character at line 1 column 1 of the JSON
data`, and Safari says `JSON Parse error: Unrecognized token '<'`. The quoted
text in the V8 message is the start of the body, so `"Internal S"` is a
plain-text `Internal Server Error` page, not HTML.

## Common causes

### 1. A single-page app fallback answered

Static hosts and dev servers that serve a single-page app return `index.html`
for any path that isn't a file. That lets client-side routing work, and it
also answers `/api/users` with your app's HTML and a `200`. It happens when the
API runs somewhere else and nothing routes `/api` to it. In development, point
the dev server's proxy at the API:

```javascript
// vite.config.js
export default {
  server: { proxy: { '/api': 'http://localhost:8000' } },
};
```

In production, either route `/api` to the backend on the same domain or call
the API by its full URL.

### 2. The URL is relative to the wrong place

`fetch('api/users')`, without the leading slash, resolves against the current
page. On `/dashboard/` it requests `/dashboard/api/users`, which only exists as
an HTML 404 page or as the fallback above. Use `/api/users`, or build the URL
from one base setting such as `import.meta.env.VITE_API_URL`.

### 3. A login redirect

An expired session makes the API redirect to a sign-in page. `fetch` follows
the redirect and returns the sign-in page's HTML with status `200`. Compare
`res.url` with the URL you requested. A better long-term fix is for the API to
answer unauthenticated requests with `401` and JSON, and keep redirects for
page navigations.

### 4. The API crashed and an error page answered

A framework in debug mode returns an HTML error page for an exception. Read
the server's log for the same request. The JSON error is only a symptom of
the `500` behind it.

### 5. A proxy or CDN answered instead of the API

When the API is down, slow or unreachable, the server in front answers with
its own page. nginx sends an HTML `502 Bad Gateway`. A CDN sends its own error
page. The fix belongs on the API side: see
[502 Bad Gateway](/articles/502-bad-gateway) and
[504 Gateway Timeout](/articles/504-gateway-timeout).

## Who answers with HTML instead of your API

Checked 18 December 2026.

| Platform or server               | When it sends HTML to a JSON request                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Cloudflare Pages                 | A project with no top-level `404.html` is treated as a single-page app: unmatched paths get the root page |
| Cloudflare Workers static assets | `not_found_handling = "single-page-application"` returns `index.html` with `200` for unmatched paths      |
| Heroku                           | Router errors such as the 30-second timeout return an HTML error page with `503`                          |
| nginx                            | Its default `502`, `503` and `504` pages are HTML                                                         |
| Vite dev server                  | Paths that aren't files fall back to `index.html` unless `server.proxy` sends them to an API              |
| Gregale                          | Its own errors are `application/problem+json`; see below                                                  |

## Calling an API on Gregale

- **`fetch()` never gets the waking page.** When a parked app is starting,
  Gregale shows a "Waking up your app…" page only to a browser opening a page:
  a `GET` that accepts HTML and is a page navigation. `fetch()` and XHR calls,
  other methods and API clients wait for the wake and get your app's
  response. See [what browsers see while an app wakes](/docs/scale-to-zero-wake-page).
- **Gregale's own errors are JSON.** When Gregale can't reach your app in
  time, it answers `503` with an `application/problem+json` body and an
  `X-Faas-Error-Code` header, so a client can check `res.headers.get('x-faas-error-code')`
  instead of parsing a page.
- **A `502` or `504` from your own app loses its body.** Cloudflare, in front
  of Gregale, replaces it with its own page. On the free Cloudflare front
  that is the plain text `error code: 502`, which `JSON.parse` reports as
  `Unexpected token 'e', "error code: 502"...`. Return `503` with your own JSON
  body when you want clients to read it. See [Errors](/docs/errors).
- **Serve the frontend and the API from one domain** so `/api` never falls
  through to `index.html`: [host a frontend and API on the same domain](/articles/host-frontend-and-api-on-same-domain).

Related: [fixing CORS errors](/articles/fix-cors-errors-without-changing-backend-code),
[404 Not Found](/articles/404-not-found), and
[500 Internal Server Error](/articles/500-internal-server-error).

Sources: MDN's [`Response.json()`](https://developer.mozilla.org/en-US/docs/Web/API/Response/json)
and [`JSON.parse()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse),
Cloudflare's [Pages serving rules](https://developers.cloudflare.com/pages/configuration/serving-pages/)
and [Workers single-page application routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/),
Heroku's [error pages](https://devcenter.heroku.com/articles/error-pages),
and Vite's [`server.proxy`](https://vite.dev/config/server-options#server-proxy),
checked 18 December 2026. The V8 messages were reproduced with Node 26 the same day.
