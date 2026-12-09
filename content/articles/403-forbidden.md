**A 403 Forbidden means the server understood the request and refuses to
serve it.** Unlike a 401, logging in again won't help: either you are
signed in and lack permission, or the server blocks the request for another
reason, such as your IP address, your country, a firewall rule or the file
permissions on the server. To fix it, find which layer sent the 403, then
check that layer's rule, permission or log.

The HTTP standard, RFC 9110, says a 403 means the server "understood the
request but refuses to fulfill it". If the request carried credentials, the
server considers them insufficient.

## 403 vs 401 vs 404

| Status               | Meaning                              | Will signing in help?                        |
| -------------------- | ------------------------------------ | -------------------------------------------- |
| **401 Unauthorized** | No valid credentials were sent       | Yes: send valid credentials                  |
| **403 Forbidden**    | The request is refused               | No: the credentials or client aren't allowed |
| **404 Not Found**    | Nothing here, or the server hides it | No                                           |

A server may answer 404 instead of 403 to hide that a resource exists. See
[401 vs 403](/articles/401-vs-403) for which one an API should send.

## Common causes

### 1. File permissions or a missing index file (nginx, Apache)

A web server sends 403 when it can't read the file it should serve, or when
the URL is a directory with no index file and directory listing is off. nginx
says which in its error log:

| nginx error log says                                               | What it means                                                     |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `directory index of "/var/www/html/" is forbidden`                 | No `index.html` (or the file named in `index`) in that directory  |
| `open() "/var/www/html/index.html" failed (13: Permission denied)` | The nginx worker's user can't read the file or a parent directory |

Every directory on the path needs execute permission for the server's user,
and the file needs read permission. On Apache, also check `Require` lines
and `.htaccess` files for a `Require all denied` or a deny rule.

### 2. A firewall, WAF or bot protection

A web application firewall that matches the request, an IP allowlist, a
blocked country or a bot check sends 403. Cloudflare shows its own page for
these, such as error 1020 "Access denied" or "Sorry, you have been blocked".
The page names a Ray ID that the site owner can look up in Cloudflare's
security events.

### 3. The credentials lack permission

The token is valid but its role or scope doesn't cover this action: a
read-only API key used to write, a user opening another user's data. OAuth's
bearer token standard, RFC 6750, uses 403 with `insufficient_scope` for
exactly this.

### 4. A missing CSRF token

Django refuses a form POST without a valid CSRF token with "403 Forbidden:
CSRF verification failed". Check that the form includes the token and that
the request comes from an origin listed in `CSRF_TRUSTED_ORIGINS`.

### 5. Object storage (S3)

S3 answers 403 `AccessDenied` when a bucket policy or IAM policy doesn't
allow the request, when a pre-signed URL has expired, and also for an object
that **doesn't exist** if the caller lacks `s3:ListBucket` on the bucket. A
403 for a key you are sure is there can be a typo in the key.

## Find the cause

1. **Find the layer.** The error page usually shows who sent it: Cloudflare
   adds a Ray ID, nginx's default page says nginx, and an API usually returns
   a JSON body with an error code.
2. **Read that layer's log or rule.** The web server's error log, the WAF's
   security events, or the API's audit log says which rule or permission
   refused the request.
3. **Compare with a request that works.** Same URL from another network,
   another account or another tool tells you whether the block is about the
   client, the user or the request.

If you are a visitor, not the site's owner: a VPN, a corporate proxy or a
browser extension can trigger a block. Try without them, and clear the
site's cookies. If it still happens, only the site's owner can fix it.

## 403s on Gregale

On your app's traffic, Gregale sends 403 only for an edge rule you set on the
app, with a code in the body and in the `X-Faas-Error-Code` header:

| Code                 | Sent when                                                      |
| -------------------- | -------------------------------------------------------------- |
| `ip_denied`          | An `ip` edge rule refused the client's IP address              |
| `geo_denied`         | A `geo` edge rule refused the client's country                 |
| `waf_blocked`        | A blocking `waf` rule matched the request                      |
| `penalty_box`        | The client is in a penalty box; the response has `Retry-After` |
| `challenge_required` | A `challenge` rule applied to a request that isn't a page load |

`gregale edge rule list --app my-api` shows which rules apply to the app; see
[edge rules](/docs/edge-rules). To see what a `waf` rule matched and stop false positives, see
[OWASP WAF without code](/articles/add-owasp-waf-to-api-without-code). For `challenge_required`, see
[block scrapers without a CAPTCHA](/articles/block-scrapers-without-captcha-proof-of-work). A 403 your own app sends is passed through
unchanged. Gregale's API also uses 403 for plan limits, such as
`plan_limit_apps`; the body carries the limit and your current count, as
listed in [Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-403-forbidden),
[RFC 6750](https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1),
[nginx's ngx_http_index_module documentation](https://nginx.org/en/docs/http/ngx_http_index_module.html),
[Cloudflare's 1xxx error reference](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/),
[Django's CSRF documentation](https://docs.djangoproject.com/en/stable/ref/csrf/) and
[Amazon S3's GetObject reference](https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html),
checked on 8 December 2026.
