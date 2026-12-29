**A 413 means the request body is bigger than a server on the way will
accept.** The upload, form or JSON body went past a size limit at one of the
hops: the CDN, the reverse proxy, the platform or the app's framework. Each
has its own limit, and the smallest one wins. Find which hop sent the 413,
raise its limit, or send large files straight to object storage instead of
through your app.

RFC 9110 now calls 413 **Content Too Large**. Older names for the same status
are "Payload Too Large" and "Request Entity Too Large", which is the text
nginx still shows.

## Find which server refused it

Look at the response itself first. This is the same status from nginx and from
Express behind that nginx, in our own test:

```text
HTTP/1.1 413 Request Entity Too Large        HTTP/1.1 413 Payload Too Large
Server: nginx/1.31.11                        Server: nginx/1.31.11
Content-Type: text/html                      X-Powered-By: Express

<h1>413 Request Entity Too Large</h1>        request entity too large
```

| What you see                              | Who sent it                                            |
| ----------------------------------------- | ------------------------------------------------------ |
| An HTML page with `nginx` in the footer   | nginx, or an ingress controller built on it            |
| The plain text `request entity too large` | Express or another Node.js body parser                 |
| Your app's own error format               | Your framework                                         |
| Nothing in the app's or proxy's log       | Something further out: the CDN or the hosting platform |

The `Server` header alone can mislead you: a proxy puts its own name on
responses it only passed along. To be sure, send the same request to the hop
behind it. This finds the size where it starts to fail:

```sh
for mb in 1 2 5 10 25 50 100; do
  head -c "${mb}000000" /dev/zero |
    curl -s -o /dev/null -w "$mb MB: %{http_code}\n" --data-binary @- https://example.com/upload
done
```

The size often names the hop: about 100 KB is Express, 1 MB is nginx, 4.5 MB is
Vercel, 100 MB is Cloudflare.

## Common limits

| Where                                                  | Default limit                                                        | Setting                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **nginx**                                              | 1 MB                                                                 | `client_max_body_size`                                                                 |
| **Apache**                                             | 1 GiB (since 2.4.54)                                                 | `LimitRequestBody`                                                                     |
| **IIS**                                                | 28.6 MB (30,000,000 bytes)                                           | `maxAllowedContentLength`                                                              |
| **ASP.NET Core** (Kestrel)                             | 28.6 MB (30,000,000 bytes)                                           | `MaxRequestBodySize`                                                                   |
| **Express** (`express.json()`, `express.urlencoded()`) | 100 KB                                                               | `limit` option                                                                         |
| **Next.js** Server Actions                             | 1 MB                                                                 | `serverActions.bodySizeLimit`                                                          |
| **Flask**                                              | None for the body, 500 KB for each form field that isn't a file      | `MAX_CONTENT_LENGTH`, `MAX_FORM_MEMORY_SIZE`                                           |
| **Cloudflare**                                         | 100 MB on Free and Pro, 200 MB on Business, up to 5 GB on Enterprise | Plan-dependent                                                                         |
| **Vercel Functions**                                   | 4.5 MB                                                               | Fixed; see [Vercel payload too large](/articles/fix-vercel-function-payload-too-large) |
| **AWS Lambda** (synchronous)                           | 6 MB                                                                 | Fixed                                                                                  |
| **AWS API Gateway**                                    | 10 MB                                                                | Fixed                                                                                  |
| **AWS load balancer in front of Lambda**               | 1 MB                                                                 | Fixed                                                                                  |
| **Google Cloud Run**                                   | 32 MiB over HTTP/1, none over HTTP/2                                 | Serve HTTP/2 end to end                                                                |

Some frameworks refuse large bodies without a 413. Django raises
`RequestDataTooBig` past `DATA_UPLOAD_MAX_MEMORY_SIZE` (2.5 MB) and answers 400.
PHP leaves `$_POST` and `$_FILES` empty past `post_max_size` (8 MB by default),
and a file over `upload_max_filesize` (2 MB) arrives with an error code instead
of its content.

## Fix it on each hop

### nginx

nginx logs `client intended to send too large body` and returns 413. Raise
the limit in the `http`, `server` or `location` block that handles uploads,
then reload with `sudo nginx -t && sudo systemctl reload nginx`:

```nginx
location /upload {
    client_max_body_size 50m;
    proxy_pass http://app;
}
```

If the change has no effect, look for a second `client_max_body_size` closer to
the route, or a second nginx in front: `sudo nginx -T | grep -n client_max_body_size`
prints every one that's loaded.

### Kubernetes ingress

With the ingress-nginx controller, set the limit on the Ingress:

```yaml
metadata:
  annotations:
    nginx.ingress.kubernetes.io/proxy-body-size: 50m
```

That controller stopped getting releases, including security fixes, in March 2026. If you're moving off it, check the body limit of its replacement before you
switch, or uploads that worked will start failing.

### IIS and ASP.NET Core

IIS answers `404.13` when `Content-Length` is over `maxAllowedContentLength`, and
413 for some requests over `uploadReadAheadSize` (49,152 bytes), typically over
HTTPS with client certificates. Raise the main limit in `web.config`, in bytes:

```xml
<system.webServer>
  <security>
    <requestFiltering>
      <requestLimits maxAllowedContentLength="104857600" />
    </requestFiltering>
  </security>
</system.webServer>
```

ASP.NET Core has its own limit as well. Raise it for one action with
`[RequestSizeLimit(100_000_000)]`, or for the whole server with
`serverOptions.Limits.MaxRequestBodySize`.

### Express

```js
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
```

Express throws `PayloadTooLargeError: request entity too large` past the
limit. For file uploads, use a streaming multipart parser such as `multer` or
`busboy` with its own file size limit, rather than raising the JSON limit. If
you use the older `body-parser` package, the option has the same name.

### Next.js

A Server Action refuses a body over 1 MB with `Body exceeded 1 MB limit`. Set
`bodySizeLimit` under `experimental.serverActions` in `next.config.js`:

```js
module.exports = {
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
};
```

The form encoding counts too, so leave 10 to 20 KB of room above your largest
file. The platform's limit still applies: on Vercel, no setting gets a body past
4.5 MB.

### Apache

```apache
LimitRequestBody 52428800
```

### Cloudflare

The limit depends on the plan, and you can't raise it past the plan's maximum.
Split the upload into parts, or send uploads to a hostname whose DNS record is
set to DNS only, so they don't pass through Cloudflare's proxy.

## docker push and git push

`413 Request Entity Too Large` from `docker push` is the proxy in front of your
own registry refusing a layer. Turn the limit off there, as the registry's own
nginx example does:

```nginx
client_max_body_size 0;
```

`error: RPC failed; HTTP 413` from `git push` is the same thing in front of a
self-hosted Git server. Raise the proxy's limit, or push over SSH, which doesn't
go through it. Changing `http.postBuffer` doesn't help, because it changes how
Git sends the data and not how much the server accepts.

## Don't route big files through your app

Raising every limit along the path makes each request hold a worker for the
whole upload. For files over a few megabytes, let the client upload straight
to object storage:

1. The client asks your API for an upload URL.
2. Your API returns a short-lived signed URL for one object key.
3. The client `PUT`s the file to that URL; your app only receives the key.

This works with S3, R2, Google Cloud Storage and other S3-compatible storage,
and keeps your request bodies small. For very large files, use multipart
uploads, which send the file in parts and can resume. See
[direct and resumable browser uploads](/articles/direct-browser-uploads-resumable-multipart-storage).

## Limit uploads on purpose

A body limit is also a protection: without one, a single client can send
gigabytes and tie up memory or disk. Set a low default and raise it only on
routes that take uploads. Check `Content-Length` early and refuse before
reading the body, so a too-large request costs you almost nothing.

## 413s on Gregale

A `limit` edge rule caps the request body on a route, and the gateway answers
413 `request_too_large` past the cap. A request whose `Content-Length` is over
the cap is refused before any of its body is read, so it never reaches your
app:

```sh
gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path /avatar --match-method POST --limit-max-body-bytes 65536
```

`max_body_bytes` can be 1 byte to 25 MiB, and an app with streaming turned on
can allow up to 100 MiB. A `validate` rule also sends 413 for a body past its
size limit. [Per-route upload size limits](/articles/per-route-upload-size-limits)
shows one limit per endpoint; for large files, Gregale's
[object storage](/docs/object-storage) has signed upload URLs and multipart
uploads.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-413-content-too-large),
[nginx's client_max_body_size](https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size),
[Apache's LimitRequestBody](https://httpd.apache.org/docs/2.4/mod/core.html#limitrequestbody),
[IIS request limits](https://learn.microsoft.com/en-us/iis/configuration/system.webserver/security/requestfiltering/requestlimits/),
[IIS status codes](https://learn.microsoft.com/en-us/troubleshoot/developer/webapps/iis/health-diagnostic-performance/http-status-code),
[client certificates and `uploadReadAheadSize`](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/certauth),
[Kestrel's options](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel/options),
[Express's body parsers](https://expressjs.com/en/api.html#express.json),
[Next.js Server Actions](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions),
[Flask's configuration](https://flask.palletsprojects.com/en/stable/config/),
[ingress-nginx annotations](https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/)
and its [retirement notice](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/),
[Cloudflare's upload limits](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-413/),
[Vercel's function limits](https://vercel.com/docs/functions/limitations),
quotas for [AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html),
[API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html),
[load balancers with Lambda](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/lambda-functions.html)
and [Cloud Run](https://docs.cloud.google.com/run/quotas),
the [registry's nginx example](https://distribution.github.io/distribution/recipes/nginx/) and
[Django's settings](https://docs.djangoproject.com/en/stable/ref/settings/#data-upload-max-memory-size),
checked on 25 December 2026.
