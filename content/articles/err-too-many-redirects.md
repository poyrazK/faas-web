**ERR_TOO_MANY_REDIRECTS means the page keeps sending the browser to another
address in a loop, so Chrome gave up after 20 redirects.** If you're visiting
the site, press Reload, then clear your cookies and cached files for it. If
it still loops, only the site's owner can fix it. For owners, the usual cause
is an app that forces HTTPS behind a proxy or CDN that already ended HTTPS:
the app never sees a secure request, so it redirects every one.

Each browser words it differently:

| Browser      | Message                                                               |
| ------------ | --------------------------------------------------------------------- |
| Chrome, Edge | "This page isn't working. example.com redirected you too many times." |
| Firefox      | "The page isn't redirecting properly"                                 |
| Safari       | "Too many redirects occurred trying to open…"                         |

## Fix it as a visitor

1. **Press Reload.** Browsers remember permanent redirects. Reload asks the
   server again, while opening the address a second time may not.
2. **Open the page in an Incognito window.** If it works there, something
   saved in your normal profile causes the loop. Go to step 3. If it loops
   there too, the site is broken: tell the owner.
3. **Clear cookies and cached files.** In Chrome, open the menu, choose
   **Delete browsing data**, and select both "Cookies and other site data" and
   "Cached images and files". Cookies alone don't remove a remembered
   redirect. You'll be signed out of websites.
4. **Turn off extensions and the VPN,** starting with extensions that force
   HTTPS or change redirects.

## If it's your site: find the loop

Follow the redirects from the terminal and read each `Location`:

```sh
curl -sIL --max-redirs 10 https://example.com/ | grep -i -E '^(HTTP|location)'
```

| Pattern                                        | Cause                                                                                                                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every hop redirects to the same `https://` URL | The app doesn't know the request arrived over HTTPS ([1](#1-force-https-behind-a-proxy-that-ends-tls), [2](#2-cloudflares-ssl-mode), [3](#3-wordpress-behind-a-proxy)) |
| `http://` and `https://` alternate             | One layer forces HTTPS and another forces HTTP ([2](#2-cloudflares-ssl-mode))                                                                                          |
| `www` and the bare domain alternate            | Two rules redirect in opposite directions ([4](#4-two-rules-that-disagree))                                                                                            |
| `/path` and `/path/` alternate                 | Trailing-slash rules disagree ([4](#4-two-rules-that-disagree))                                                                                                        |
| A login page redirects to itself               | The session cookie isn't being kept ([5](#5-a-cookie-that-never-sticks))                                                                                               |
| curl gets the page, the browser loops          | A cookie, or a redirect the browser saved ([after the fix](#fixed-it-but-still-see-the-error))                                                                         |

### 1. Force-HTTPS behind a proxy that ends TLS

A load balancer, reverse proxy or platform ends HTTPS and passes the request to
the app over HTTP, adding `X-Forwarded-Proto: https`. An app told to redirect
HTTP to HTTPS, but not told to trust that header, sees plain HTTP every time.
Trust the header:

| Framework | Setting                                                                        |
| --------- | ------------------------------------------------------------------------------ |
| Django    | `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`                |
| Express   | `app.set('trust proxy', true)`, then check `req.secure`                        |
| Laravel   | `$middleware->trustProxies(at: '*')` in `bootstrap/app.php`                    |
| Rails     | `config.assume_ssl = true` alongside `config.force_ssl = true`                 |
| FastAPI   | `fastapi run --forwarded-allow-ips="*"` (Uvicorn: `--forwarded-allow-ips="*"`) |

Trust every address (`*` or `true`) only when nothing but your proxy can reach
the app; otherwise list the proxy's addresses.

If nginx is your proxy, check that it sends the header at all:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

If nginx or Apache sits behind the proxy and does the redirect itself, test the
header instead of the connection:

```nginx
if ($http_x_forwarded_proto = "http") {
    return 301 https://example.com$request_uri;
}
```

```apache
# .htaccess
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteCond %{HTTP:X-Forwarded-Proto} !=https
RewriteRule ^ https://example.com%{REQUEST_URI} [R=301,L]
```

### 2. Cloudflare's SSL mode

| Mode in Cloudflare           | Loops when your server… |
| ---------------------------- | ----------------------- |
| Flexible                     | redirects HTTP to HTTPS |
| Full or Full (strict)        | redirects HTTPS to HTTP |
| Any, with "Always Use HTTPS" | redirects HTTPS to HTTP |

In Flexible mode Cloudflare talks to your server over plain HTTP, so the
server's redirect to HTTPS never ends. Put a valid certificate on the server
and set the mode to **Full (strict)**, or remove the server's redirect.
Cloudflare picks a mode by itself on zones that use Automatic SSL/TLS, so look
at the mode that is set now, not the one you remember.

### 3. WordPress behind a proxy

Set both addresses to the same `https://` URL and tell WordPress when the
visitor used HTTPS. In `wp-config.php`, above the line that says to stop
editing:

```php
define( 'WP_HOME', 'https://example.com' );
define( 'WP_SITEURL', 'https://example.com' );

if ( isset( $_SERVER['HTTP_X_FORWARDED_PROTO'] )
    && strpos( $_SERVER['HTTP_X_FORWARDED_PROTO'], 'https' ) !== false ) {
    $_SERVER['HTTPS'] = 'on';
}
```

If it still loops, rename the folder of any plugin that forces HTTPS or
manages redirects. That switches the plugin off without the admin page.

### 4. Two rules that disagree

One layer sends `www.example.com` to `example.com` and another sends it back,
or the framework adds a trailing slash and the proxy strips it. Pick one
address, and keep the rule in one place:

```nginx
server {
    listen 443 ssl;
    server_name www.example.com;
    # ssl_certificate and ssl_certificate_key for this name
    return 301 https://example.com$request_uri;
}
```

### 5. A cookie that never sticks

A page that needs a session redirects to the login page, which sets the session
and redirects back, but the browser never stores the cookie: a `Secure` cookie
on an app that thinks it's on HTTP, a `Domain` that doesn't match, or
`SameSite` rules on a cross-site flow. The browser's developer tools show each
`Set-Cookie` and whether it was blocked.

## Fixed it, but still see the error?

Your browser may be replaying the old redirect from its cache. Browsers may
store `301` and `308` responses that say nothing about caching, but not `302`
and `307`:

| Loop used    | Requests Chrome sent | Opening the address again after the server was fixed |
| ------------ | -------------------- | ---------------------------------------------------- |
| `301`, `308` | 2                    | **Same error, and nothing reached the server**       |
| `302`, `307` | 20                   | Loaded                                               |

- **On your machine:** press Reload, or clear cached files. Clearing cookies
  alone didn't help in our test.
- **For your visitors:** send `Cache-Control: no-store` or `max-age=0` on a new
  redirect until you're sure of it. Chrome then asked the server each time.
- **At a CDN:** purge the cached redirect there too.

## What we tested

On December 24, 2026 we built these loops on a Mac with nginx 1.31, Apache
2.4.66 and a small Node.js app, and opened them in Chrome 159.

| Setup behind an HTTPS proxy                               | Result                  |
| --------------------------------------------------------- | ----------------------- |
| App forces HTTPS and ignores `X-Forwarded-Proto`          | Loop, 20 requests       |
| App forces HTTPS and trusts the header                    | Page loaded, 1 request  |
| App trusts the header, but nginx doesn't send it          | Loop, 20 requests       |
| The nginx and Apache rules above, with the header `https` | `200`, no redirect      |
| The same rules, with the header `http`                    | One `301` to `https://` |

Other clients give up at different points, which changes what your logs show:
curl followed 50 redirects (exit code 47), wget and Node.js `fetch` 20, and
Python's `urllib` stopped after 9 requests. We didn't test Cloudflare or
WordPress ourselves; those sections follow their documentation.

## Running the app on Gregale

Gregale (we make it) redirects plain HTTP to HTTPS at the edge, with a 308, and
passes each request to your app over HTTP with `X-Forwarded-Proto: https`. So
the app doesn't need its own HTTPS redirect. If it keeps one, it must trust
that header, as in the table above; see
[Django on Gregale](/docs/deploy-django#https) for an example.

With a health path set, the readiness probe catches the mistake before release:
it sends `X-Forwarded-Proto: https` and the app's public host, and a redirect
to the public `https://` URL fails the check.

Point a custom domain straight at Gregale, with Cloudflare's proxy off (DNS
only); see [custom domains](/docs/custom-domains). An
[edge redirect rule](/docs/edge-rules) that matches its own target loops too,
and you can [remove a bad redirect without redeploying](/articles/301-redirects-without-redeploying#undo-a-redirect-that-went-wrong).

Related: [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error),
[ERR_CONNECTION_CLOSED](/articles/err-connection-closed) and the
[HTTP status codes reference](/articles/http-status-codes) for 301, 302, 307
and 308.

Sources, checked on December 24, 2026: Chromium's
[redirect limit](https://github.com/chromium/chromium/blob/main/net/url_request/url_request.h)
and [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Google's [steps for deleting browsing data](https://support.google.com/chrome/answer/2392709),
Cloudflare's [redirect loop guide](https://developers.cloudflare.com/ssl/troubleshooting/too-many-redirects/)
and [encryption modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/),
WordPress on [HTTPS behind a proxy](https://developer.wordpress.org/advanced-administration/security/https/)
and [wp-config.php](https://developer.wordpress.org/advanced-administration/wordpress/wp-config/),
[RFC 9111 on caching](https://www.rfc-editor.org/rfc/rfc9111.html#name-calculating-heuristic-fresh),
the [Django settings reference](https://docs.djangoproject.com/en/5.2/ref/settings/),
[Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html),
[Laravel requests](https://laravel.com/docs/12.x/requests),
[Rails configuration](https://guides.rubyonrails.org/configuring.html) and
[FastAPI behind a proxy](https://fastapi.tiangolo.com/advanced/behind-a-proxy/).
