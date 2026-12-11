**A 404 Not Found means the server has nothing at that URL, or won't say
whether it does.** For a site's owner the usual causes are a page that moved
without a redirect, a single-page app route the server doesn't know, a
case or trailing-slash mismatch, a file that never made it into the deploy,
or an API route that isn't registered. Find which one, then add the redirect,
the fallback, the file or the route.

RFC 9110 says a 404 doesn't tell whether the missing resource is gone for
good or for now; 410 Gone is for a resource the server knows has been removed
permanently. A 404 is also cacheable by default, so a browser or CDN can keep
serving a 404 for a while after you fix the page.

## 404 vs 410 vs 403

| Status            | Meaning                                  | What to do                                   |
| ----------------- | ---------------------------------------- | -------------------------------------------- |
| **404 Not Found** | Nothing here now, or the server hides it | Fix the link, the route or the deploy        |
| **410 Gone**      | It existed and was removed for good      | Nothing, if the removal was intended         |
| **403 Forbidden** | It may exist, but the request is refused | See [403 Forbidden](/articles/403-forbidden) |

Some servers answer 404 instead of 403 on purpose, so they don't reveal that a
private resource exists. S3 does this the other way round: without
`s3:ListBucket` permission, a missing object gets 403.

## Common causes

### 1. A page moved without a redirect

Renaming a page or changing the URL structure leaves old links, bookmarks and
search results pointing at nothing. Redirect each old URL to its new one with
a 301:

```nginx
location = /old-pricing {
    return 301 /pricing;
}
```

Search engines then move the old page's ranking to the new URL. If a page
was removed and nothing replaces it, let it return 404 or 410 instead of
redirecting somewhere unrelated.

### 2. A single-page app route on reload

A React, Vue or Svelte app with client-side routing works when you click from
the home page to `/dashboard`, then gets a 404 when you reload `/dashboard`.
The browser asks the server for `/dashboard`, and the server has no such
file. Send unknown paths to `index.html` so the app's router takes over:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Keep real 404s for API paths and static assets, or a missing script returns
HTML with a 200 and fails in a confusing way. A page that says "not found"
with a 200 status is what Google calls a soft 404, and it is left out of
search results.

### 3. Case or a trailing slash

Linux file systems are case-sensitive: `About.html` and `about.html` are two
files. A link that works on macOS or Windows during development can 404 on a
Linux server. Some servers and frameworks also treat `/docs` and `/docs/` as
different URLs. Pick one form, link to it everywhere, and redirect the other.

### 4. The file isn't in the deploy

The build wrote to `dist/` but the server serves `build/`, a file is in
`.gitignore`, or the build step didn't run. In Django, static files aren't
served by the app when `DEBUG` is off: run `collectstatic` and serve them with
WhiteNoise, a web server or object storage. List what the server actually
has before changing code.

### 5. An API route that isn't registered, or a prefix that's stripped

A route the framework doesn't know gets a 404. Express answers an unmatched
request with a 404 page that says `Cannot GET /path`, and it does the same for
a known path with the wrong method, where other frameworks send
[405](/articles/405-method-not-allowed). Behind nginx, check the `proxy_pass`
line too: with a URI in it, nginx replaces the matched `location` prefix, so

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:3000/;
}
```

sends `/api/users` to the app as `/users`. Without the trailing `/` after the
port, the app gets `/api/users`.

## Find the cause

1. **Find who answered.** A framework's 404 page, a JSON body or an nginx
   page shows which layer didn't find the path. `curl -i` shows the headers.
2. **Check the path the app received.** The app's access log shows whether
   the request arrived with the path you expect, or with a prefix removed or
   added by a proxy.
3. **Check what was deployed.** List the build output or the routes the app
   registered.

For SEO, Google removes URLs that return 4xx from its index. Google's
guidance is that 404s for pages that no longer exist, or never did, are a
normal part of the web and don't harm a site. A page that should exist needs
fixing or a redirect.

## 404s on Gregale

Gregale passes your app's 404 responses through unchanged. Gregale sends its
own 404 only for a host no app is routed to, such as a misspelled app name or
a deleted app, with the code `not_found` in the body and the
`X-Faas-Error-Code` header:

```sh
$ curl -i https://no-such-app.gregale.app/
HTTP/2 404
content-type: application/problem+json
x-faas-error-code: not_found

{"type":"about:blank","title":"No such app","status":404,"code":"not_found",
 "detail":"no app is routed to \"no-such-app.gregale.app\""}
```

A 404 without that header came from your app: check its routes and what the
deploy contains. For a custom domain, `gregale domain list` shows whether the
domain is attached and verified; see [custom domains](/docs/custom-domains).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-404-not-found),
[nginx's core module](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files)
and [proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass)
documentation, Express's [finalhandler](https://github.com/pillarjs/finalhandler),
[MDN's 404 reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/404)
and Google's [HTTP status codes and network errors](https://developers.google.com/search/docs/crawling-indexing/http-network-errors)
and [crawl errors](https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors#soft-404-errors) pages,
checked on 8 December 2026.
