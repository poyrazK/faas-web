**Django answers a POST with `403 Forbidden: CSRF verification failed.
Request aborted.` when its CSRF check rejects the request.** The reason line
under it says which check failed. On a site that works locally and fails
after deploying behind HTTPS, the reason is almost always
`Origin checking failed - https://example.com does not match any trusted
origins.` Django sees plain HTTP because a proxy ended TLS, so the browser's
`https://` origin doesn't match. Tell Django to trust the proxy's
`X-Forwarded-Proto` header:

```python
# settings.py
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
```

Set this only when a proxy you control always sets the header. Otherwise a
client could claim HTTPS by sending it.

| Reason shown on the 403 page                                             | What it means                                                              | Fix                                                                                                             |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Origin checking failed - https://… does not match any trusted origins.` | The `Origin` header is not the scheme and host Django thinks it is serving | Trust the proxy's protocol header, or add the origin to `CSRF_TRUSTED_ORIGINS` when the form is on another host |
| `Referer checking failed - no Referer.`                                  | An HTTPS request arrived with no `Origin` and no `Referer`                 | Remove `Referrer-Policy: no-referrer` or a privacy extension's stripping; send `Origin` from scripts            |
| `CSRF cookie not set.`                                                   | The browser sent no `csrftoken` cookie                                     | Render the form with `{% csrf_token %}`, check `CSRF_COOKIE_SECURE` and `CSRF_COOKIE_DOMAIN`                    |
| `CSRF token missing.`                                                    | The POST had a cookie but no token in the form or the `X-CSRFToken` header | Add `{% csrf_token %}` inside the `<form>`, or send the header from `fetch`                                     |
| `CSRF token from POST incorrect.`                                        | The token doesn't match the cookie                                         | Reload the page: a login rotated the token, or a cached page served an old one                                  |

The reason line only shows with `DEBUG = True`. In production, read it from
the `django.security.csrf` logger, which records every rejection with its
reason as a warning.

## Reproduce it

This script runs Django's CSRF middleware against a POST that comes through
an HTTPS proxy. It was run with Django 6.1.4 on 18 December 2026:

```python
from django.conf import settings
settings.configure(
    ALLOWED_HOSTS=["example.com"], ROOT_URLCONF=__name__, SECRET_KEY="x" * 50,
    MIDDLEWARE=["django.middleware.csrf.CsrfViewMiddleware"],
)
import django; django.setup()
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.test import Client
from django.urls import path

def form(request):
    return HttpResponse(get_token(request))

def submit(request):
    return HttpResponse("ok")

urlpatterns = [path("form", form), path("submit", submit)]

def post(**headers):
    client = Client(enforce_csrf_checks=True)
    token = client.get("/form", HTTP_HOST="example.com", **headers).content.decode()
    return client.post("/submit", {"csrfmiddlewaretoken": token},
                       HTTP_HOST="example.com", **headers).status_code

proxy = {"HTTP_ORIGIN": "https://example.com", "HTTP_X_FORWARDED_PROTO": "https"}
print(post(**proxy))   # 403: Origin checking failed
settings.SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
print(post(**proxy))   # 200
```

The first POST fails even though the token is valid. The browser said the page
came from `https://example.com`, while Django, unaware of the proxy, compared
it with `http://example.com`. After the setting, `request.is_secure()` is
true and the same request passes.

## Common causes

### 1. TLS ends at a proxy and Django doesn't know

Every hosting platform, load balancer and reverse proxy that serves HTTPS for
you passes the request on as plain HTTP. Since Django 4.0 the CSRF check
compares the `Origin` header with the request's own scheme and host, so this
setup fails on the first POST. Set `SECURE_PROXY_SSL_HEADER` to the header
your proxy sets. Leave it unset if nothing in front of the app overwrites
that header.

### 2. The form posts to a different host

A page on `https://www.example.com` posting to `https://api.example.com` sends
an `Origin` that is not the API's own host. List the page's origin, with its
scheme:

```python
CSRF_TRUSTED_ORIGINS = ["https://www.example.com"]
```

Entries need the scheme (`https://`). Since Django 4.0 a bare host is an
error at startup. A leading wildcard such as `https://*.example.com` covers
subdomains.

### 3. The cookie never reaches the browser or comes back

With `CSRF_COOKIE_SECURE = True`, the browser drops the cookie on plain HTTP,
which is a common failure on a local test server. A `CSRF_COOKIE_DOMAIN` that
doesn't match the site has the same effect. A page served from a cache was
rendered for another visitor, so its token doesn't match this visitor's
cookie. Exclude form pages from full-page caching, or load the token with a
separate request.

### 4. JavaScript sends the POST without the token

`fetch` and `axios` don't add the token for you. Read it from the cookie or a
`{% csrf_token %}` field and send it as `X-CSRFToken`:

```javascript
const token = document.querySelector('[name=csrfmiddlewaretoken]').value;
await fetch('/submit', {
  method: 'POST',
  headers: { 'X-CSRFToken': token },
  body: new FormData(form),
});
```

If the request goes to another origin, also send `credentials: 'include'` so
the cookie travels with it.

### 5. The token was rotated

Logging in rotates the CSRF token. A second tab opened before the login still
holds the old token and fails once. Reloading fixes it; nothing is wrong with
the configuration.

Avoid `@csrf_exempt` as a fix for any of these. It removes the protection
instead of telling Django where the request came from.

## How other platforms handle this

Checked 18 December 2026. All five end TLS before your app, so a Django app on
any of them needs `SECURE_PROXY_SSL_HEADER` or matching trusted origins.

| Platform         | Who ends TLS         | Protocol header your app receives                                               |
| ---------------- | -------------------- | ------------------------------------------------------------------------------- |
| Heroku           | Heroku router        | `X-Forwarded-Proto`; the router does not vouch for values a client already sent |
| Render           | Render load balancer | `X-Forwarded-Proto: https`, set by Render's proxy                               |
| Railway          | Railway edge         | `X-Forwarded-Proto: https` on every request; plain HTTP gets a 301 first        |
| Fly.io           | Fly proxy            | `X-Forwarded-Proto` (`http` or `https`), plus `Fly-Forwarded-Proto`             |
| Google Cloud Run | Google front end     | Requests arrive without TLS; Google says to account for `X-Forwarded-Proto`     |
| Gregale          | Gregale edge         | `X-Forwarded-Proto: https`                                                      |

## Running a Django app on Gregale

- **Gregale ends TLS and sends `X-Forwarded-Proto: https`.** Add
  `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`, and add
  `SECURE_SSL_REDIRECT = True` if you want Django to redirect plain HTTP.
- **Put every host name in `ALLOWED_HOSTS`**, both the default
  `<app>.gregale.app` and any custom domain. The
  [Django guide](/docs/deploy-django) reads it from an environment variable:

  ```bash
  gregale env set --app my-site DJANGO_ALLOWED_HOSTS="my-site.gregale.app,www.example.com"
  ```

- **Health checks arrive over plain HTTP with an internal `Host`.** Answer the
  health path in a middleware placed before `SecurityMiddleware`, as the
  guide shows, so the checks pass the host check and the HTTPS redirect.
- **Find the reason in the logs.** `gregale logs my-site` shows the
  `django.security.csrf` warnings with the reason line from the table above.

Related: [roll back a Django migration](/articles/rollback-code-and-database#django-when-the-rollback-fails-or-does-nothing),
[403 Forbidden](/articles/403-forbidden), and
[fixing CORS errors](/articles/fix-cors-errors-without-changing-backend-code),
which is a different browser check.

Sources: Django's [CSRF reference](https://docs.djangoproject.com/en/stable/ref/csrf/),
[`SECURE_PROXY_SSL_HEADER`](https://docs.djangoproject.com/en/stable/ref/settings/#secure-proxy-ssl-header)
and [`CSRF_TRUSTED_ORIGINS`](https://docs.djangoproject.com/en/stable/ref/settings/#csrf-trusted-origins);
[Heroku HTTP routing](https://devcenter.heroku.com/articles/http-routing),
[Railway specs and limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Fly.io request headers](https://fly.io/docs/networking/request-headers/),
[Cloud Run HTTPS invocation](https://docs.cloud.google.com/run/docs/triggering/https-request)
and a Render staff answer on the
[Render community forum](https://community.render.com/t/setting-network-port-forward-reverse-proxy-manually-fusionauth/8419),
checked 18 December 2026. Every reason line above was reproduced with Django
6.1.4 the same day.
