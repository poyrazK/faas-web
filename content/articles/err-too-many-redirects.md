**ERR_TOO_MANY_REDIRECTS means the page redirects in a loop, so the browser
gave up: Chrome stops after 20 redirects.** The most common loop is an app
that forces HTTPS behind a proxy or CDN that ends TLS and passes the request
on as plain HTTP: the app never sees HTTPS, so it redirects every request,
forever. Make the app trust the proxy's `X-Forwarded-Proto` header, or turn
one of the two redirects off.

Clearing cookies fixes it for a visitor only when the loop comes from a
cookie (case 4 below); otherwise the fix is on the server.

## Find the loop

Follow the redirects yourself and read each `Location`:

```sh
curl -sIL --max-redirs 10 https://example.com/ | grep -i -E '^(HTTP|location)'
```

| Pattern                                        | Cause                                                      |
| ---------------------------------------------- | ---------------------------------------------------------- |
| Every hop redirects to the same `https://` URL | The app doesn't know the request arrived over HTTPS (1, 2) |
| `www` and the bare domain alternate            | Two rules redirect in opposite directions (3)              |
| `/path` and `/path/` alternate                 | Trailing-slash rules disagree (3)                          |
| A login page redirects to itself               | The session cookie isn't being kept (4)                    |

## Common causes

### 1. Force-HTTPS behind a proxy that ends TLS

A load balancer, reverse proxy or platform terminates HTTPS and passes the
request to the app over HTTP, adding `X-Forwarded-Proto: https`. An app told
to redirect HTTP to HTTPS, but not told to trust that header, sees plain HTTP
every time. Trust the header:

| Framework | Setting                                                                        |
| --------- | ------------------------------------------------------------------------------ |
| Django    | `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`                |
| Express   | `app.set('trust proxy', true)`, then check `req.secure`                        |
| Laravel   | `$middleware->trustProxies(at: '*')` in `bootstrap/app.php`                    |
| Rails     | `config.assume_ssl = true` alongside `config.force_ssl = true`                 |
| FastAPI   | `fastapi run --forwarded-allow-ips="*"` (Uvicorn: `--forwarded-allow-ips="*"`) |

Trust every address (`*` or `true`) only when nothing but your proxy can reach
the app; otherwise list the proxy's addresses.

### 2. Cloudflare's Flexible SSL mode

In **Flexible** mode Cloudflare talks to your server over plain HTTP. If the
server redirects HTTP to HTTPS, the browser comes back through Cloudflare,
which again asks over HTTP, and the loop starts. Set the SSL/TLS mode to
**Full (strict)**, with a valid certificate on the server, or remove the
server's redirect and use Cloudflare's "Always Use HTTPS" instead.

### 3. Two rules that disagree

One layer sends `www.example.com` to `example.com` and another sends it back;
or the framework adds a trailing slash and the proxy strips it. Keep each
canonicalisation in one place.

### 4. A cookie that never sticks

A page that requires a session redirects to the login page, which sets the
session and redirects back, but the browser never stores the cookie: a
`Secure` cookie on an app that thinks it's on HTTP, a `Domain` that doesn't
match, or `SameSite` rules on a cross-site flow. Each round trip starts over.
The browser's developer tools show each `Set-Cookie` and whether it was
blocked.

## Running the app on Gregale

Gregale's edge redirects plain HTTP to HTTPS itself, with a 308, and passes
each request to your app over HTTP with `X-Forwarded-Proto: https`. So the app
doesn't need its own HTTP-to-HTTPS redirect. If it keeps one, it must trust
that header, as in the table above; see [Django on Gregale](/docs/deploy-django#https)
for an example. With a health path set, Gregale's readiness probe catches the
mistake before release: it sends `X-Forwarded-Proto: https` and the app's
public host, and a redirect to the public `https://` URL fails the check.

Point a custom domain straight at Gregale, with Cloudflare's proxy off (DNS
only): with the proxy on, Gregale can't get a certificate for the name. See
[custom domains](/docs/custom-domains).

An [edge redirect rule](/docs/edge-rules) that matches its own target loops
too. You can [remove a bad redirect without redeploying](/articles/undo-bad-redirect-without-redeploying).

Related: [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error) and the
[HTTP status codes reference](/articles/http-status-codes) for 301, 302, 307
and 308.

Sources: Chromium's [redirect limit](https://github.com/chromium/chromium/blob/main/net/url_request/url_request.h)
and [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Cloudflare's [ERR_TOO_MANY_REDIRECTS guide](https://developers.cloudflare.com/ssl/troubleshooting/too-many-redirects/),
the [Django settings reference](https://docs.djangoproject.com/en/5.2/ref/settings/),
[Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html),
[Laravel requests](https://laravel.com/docs/12.x/requests),
[Rails configuration](https://guides.rubyonrails.org/configuring.html) and
[FastAPI behind a proxy](https://fastapi.tiangolo.com/advanced/behind-a-proxy/),
checked on 8 December 2026.
